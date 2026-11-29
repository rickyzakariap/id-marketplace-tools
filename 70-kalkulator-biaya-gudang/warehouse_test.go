package main

import (
	"bytes"
	"encoding/csv"
	"encoding/json"
	"math"
	"strings"
	"testing"
)

func TestAnalyzeDefault(t *testing.T) {
	report, err := Analyze(defaultConfig())
	if err != nil {
		t.Fatalf("Analyze() error = %v", err)
	}

	checks := []struct {
		name string
		got  int64
		want int64
	}{
		{"Rent", report.Rent, 6000000},
		{"FixedMonthly", report.FixedMonthly, 10050000},
		{"InboundCost", report.InboundCost, 240000},
		{"OutboundCost", report.OutboundCost, 1440000},
		{"HandlingCost", report.HandlingCost, 1680000},
		{"TotalMonthly", report.TotalMonthly, 11730000},
		{"CostPerM2", report.CostPerM2, 209375},
		{"CostPerOrder", report.CostPerOrder, 9775},
		{"StoragePerUnitMonth", report.StoragePerUnitMonth, 670},
		{"StoragePerUnitDay", report.StoragePerUnitDay, 22},
		{"HandlingPerOrder", report.HandlingPerOrder, 1400},
		{"CartonPositions", report.CartonPositions, 180},
		{"CapacityCartons", report.CapacityCartons, 900},
		{"CapacityUnits", report.CapacityUnits, 21600},
		{"CartonsStored", report.CartonsStored, 625},
		{"ThirdPartyTotal", report.ThirdPartyTotal, 9360000},
		{"ThirdPartyPerOrder", report.ThirdPartyPerOrder, 7800},
		{"Difference", report.Difference, 2370000},
		{"BreakEvenOrders", int64(report.BreakEvenOrders), 1577},
	}
	for _, check := range checks {
		if check.got != check.want {
			t.Errorf("%s = %d, want %d", check.name, check.got, check.want)
		}
	}

	floatChecks := []struct {
		name string
		got  float64
		want float64
	}{
		{"CartonFootprintM2", report.CartonFootprintM2, 0.2},
		{"CartonVolumeLiters", report.CartonVolumeLiters, 80},
		{"UsableAreaM2", report.UsableAreaM2, 36},
		{"AreaNeededM2", report.AreaNeededM2, 33.3333},
		{"FreeAreaM2", report.FreeAreaM2, 14.6667},
		{"UtilizationPct", report.UtilizationPct, 69.4444},
	}
	for _, check := range floatChecks {
		if math.Abs(check.got-check.want) > 0.001 {
			t.Errorf("%s = %v, want %v", check.name, check.got, check.want)
		}
	}

	if report.SpaceStatus != SpaceEnough {
		t.Errorf("SpaceStatus = %q, want %q", report.SpaceStatus, SpaceEnough)
	}
	if report.Cheaper != CheaperThirdParty {
		t.Errorf("Cheaper = %q, want %q", report.Cheaper, CheaperThirdParty)
	}
	if !report.HasThirdParty {
		t.Error("HasThirdParty = false, want true")
	}
	if !report.BreakEvenPossible {
		t.Error("BreakEvenPossible = false, want true")
	}
	if report.BreakEvenReached {
		t.Error("BreakEvenReached = true, want false")
	}
}

func TestAnalyzeCases(t *testing.T) {
	tests := []struct {
		name               string
		mutate             func(*Config)
		wantTotal          int64
		wantCostPerOrder   int64
		wantStorageMonth   int64
		wantUtilization    float64
		wantSpaceStatus    string
		wantCheaper        string
		wantDifference     int64
		wantThirdParty     int64
		wantBreakEven      int
		wantBreakEvenOK    bool
		wantBreakEvenMatch bool
		wantHasThirdParty  bool
	}{
		{
			name:               "sewa lebih tinggi",
			mutate:             func(c *Config) { c.RentPerM2 = 200000 },
			wantTotal:          15330000,
			wantCostPerOrder:   12775,
			wantStorageMonth:   910,
			wantUtilization:    69.4444,
			wantSpaceStatus:    SpaceEnough,
			wantCheaper:        CheaperThirdParty,
			wantDifference:     5970000,
			wantThirdParty:     9360000,
			wantBreakEven:      2148,
			wantBreakEvenOK:    true,
			wantBreakEvenMatch: false,
			wantHasThirdParty:  true,
		},
		{
			name:               "tanpa staf gudang",
			mutate:             func(c *Config) { c.StaffCost = 0 },
			wantTotal:          8930000,
			wantCostPerOrder:   7442,
			wantStorageMonth:   483,
			wantUtilization:    69.4444,
			wantSpaceStatus:    SpaceEnough,
			wantCheaper:        CheaperOwn,
			wantDifference:     -430000,
			wantThirdParty:     9360000,
			wantBreakEven:      1132,
			wantBreakEvenOK:    true,
			wantBreakEvenMatch: true,
			wantHasThirdParty:  true,
		},
		{
			name:               "stok melebihi kapasitas",
			mutate:             func(c *Config) { c.AverageStock = 22000 },
			wantTotal:          11730000,
			wantCostPerOrder:   9775,
			wantStorageMonth:   457,
			wantUtilization:    101.8889,
			wantSpaceStatus:    SpaceOver,
			wantCheaper:        CheaperThirdParty,
			wantDifference:     2370000,
			wantThirdParty:     9360000,
			wantBreakEven:      1577,
			wantBreakEvenOK:    true,
			wantBreakEvenMatch: false,
			wantHasThirdParty:  true,
		},
		{
			name:               "3PL tanpa biaya karton",
			mutate:             func(c *Config) { c.ThirdPartyPerCarton = 0 },
			wantTotal:          11730000,
			wantCostPerOrder:   9775,
			wantStorageMonth:   670,
			wantUtilization:    69.4444,
			wantSpaceStatus:    SpaceEnough,
			wantCheaper:        CheaperThirdParty,
			wantDifference:     2730000,
			wantThirdParty:     9000000,
			wantBreakEven:      1634,
			wantBreakEvenOK:    true,
			wantBreakEvenMatch: false,
			wantHasThirdParty:  true,
		},
		{
			name: "3PL belum diisi",
			mutate: func(c *Config) {
				c.ThirdPartyPerOrder = 0
				c.ThirdPartyPerCarton = 0
			},
			wantTotal:          11730000,
			wantCostPerOrder:   9775,
			wantStorageMonth:   670,
			wantUtilization:    69.4444,
			wantSpaceStatus:    SpaceEnough,
			wantCheaper:        CheaperUnset,
			wantDifference:     0,
			wantThirdParty:     0,
			wantBreakEven:      0,
			wantBreakEvenOK:    false,
			wantBreakEvenMatch: false,
			wantHasThirdParty:  false,
		},
		{
			name: "3PL lebih mahal",
			mutate: func(c *Config) {
				c.ThirdPartyPerOrder = 12000
				c.ThirdPartyPerCarton = 5000
			},
			wantTotal:          11730000,
			wantCostPerOrder:   9775,
			wantStorageMonth:   670,
			wantUtilization:    69.4444,
			wantSpaceStatus:    SpaceEnough,
			wantCheaper:        CheaperOwn,
			wantDifference:     -3270000,
			wantThirdParty:     15000000,
			wantBreakEven:      898,
			wantBreakEvenOK:    true,
			wantBreakEvenMatch: true,
			wantHasThirdParty:  true,
		},
		{
			name:               "biaya keluar lebih tinggi dari 3PL",
			mutate:             func(c *Config) { c.OutboundCostPerOrder = 8000 },
			wantTotal:          19890000,
			wantCostPerOrder:   16575,
			wantStorageMonth:   670,
			wantUtilization:    69.4444,
			wantSpaceStatus:    SpaceEnough,
			wantCheaper:        CheaperThirdParty,
			wantDifference:     10530000,
			wantThirdParty:     9360000,
			wantBreakEven:      0,
			wantBreakEvenOK:    false,
			wantBreakEvenMatch: false,
			wantHasThirdParty:  true,
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			config := defaultConfig()
			test.mutate(&config)
			report, err := Analyze(config)
			if err != nil {
				t.Fatalf("Analyze() error = %v", err)
			}
			if report.TotalMonthly != test.wantTotal {
				t.Errorf("TotalMonthly = %d, want %d", report.TotalMonthly, test.wantTotal)
			}
			if report.CostPerOrder != test.wantCostPerOrder {
				t.Errorf("CostPerOrder = %d, want %d",
					report.CostPerOrder, test.wantCostPerOrder)
			}
			if report.StoragePerUnitMonth != test.wantStorageMonth {
				t.Errorf("StoragePerUnitMonth = %d, want %d",
					report.StoragePerUnitMonth, test.wantStorageMonth)
			}
			if math.Abs(report.UtilizationPct-test.wantUtilization) > 0.001 {
				t.Errorf("UtilizationPct = %v, want %v",
					report.UtilizationPct, test.wantUtilization)
			}
			if report.SpaceStatus != test.wantSpaceStatus {
				t.Errorf("SpaceStatus = %q, want %q",
					report.SpaceStatus, test.wantSpaceStatus)
			}
			if report.Cheaper != test.wantCheaper {
				t.Errorf("Cheaper = %q, want %q", report.Cheaper, test.wantCheaper)
			}
			if report.Difference != test.wantDifference {
				t.Errorf("Difference = %d, want %d",
					report.Difference, test.wantDifference)
			}
			if report.ThirdPartyTotal != test.wantThirdParty {
				t.Errorf("ThirdPartyTotal = %d, want %d",
					report.ThirdPartyTotal, test.wantThirdParty)
			}
			if report.BreakEvenOrders != test.wantBreakEven {
				t.Errorf("BreakEvenOrders = %d, want %d",
					report.BreakEvenOrders, test.wantBreakEven)
			}
			if report.BreakEvenPossible != test.wantBreakEvenOK {
				t.Errorf("BreakEvenPossible = %v, want %v",
					report.BreakEvenPossible, test.wantBreakEvenOK)
			}
			if report.BreakEvenReached != test.wantBreakEvenMatch {
				t.Errorf("BreakEvenReached = %v, want %v",
					report.BreakEvenReached, test.wantBreakEvenMatch)
			}
			if report.HasThirdParty != test.wantHasThirdParty {
				t.Errorf("HasThirdParty = %v, want %v",
					report.HasThirdParty, test.wantHasThirdParty)
			}
		})
	}
}

func TestConfigValidate(t *testing.T) {
	if err := defaultConfig().Validate(); err != nil {
		t.Fatalf("default config should be valid, got %v", err)
	}

	tests := []struct {
		name   string
		mutate func(*Config)
	}{
		{"luas nol", func(c *Config) { c.AreaM2 = 0 }},
		{"luas terlalu besar", func(c *Config) { c.AreaM2 = maxArea + 1 }},
		{"sewa negatif", func(c *Config) { c.RentPerM2 = -1 }},
		{"service negatif", func(c *Config) { c.ServiceCost = -1 }},
		{"gaji negatif", func(c *Config) { c.StaffCost = -1 }},
		{"peralatan negatif", func(c *Config) { c.EquipmentCost = -1 }},
		{"biaya lain negatif", func(c *Config) { c.OtherCost = -1 }},
		{"isi karton nol", func(c *Config) { c.UnitsPerCarton = 0 }},
		{"isi karton terlalu besar", func(c *Config) { c.UnitsPerCarton = maxUnitsPerCarton + 1 }},
		{"panjang karton nol", func(c *Config) { c.CartonLengthCM = 0 }},
		{"lebar karton nol", func(c *Config) { c.CartonWidthCM = 0 }},
		{"tinggi karton nol", func(c *Config) { c.CartonHeightCM = 0 }},
		{"tumpukan nol", func(c *Config) { c.StackHeight = 0 }},
		{"lorong terlalu besar", func(c *Config) { c.AislePct = maxAisle + 1 }},
		{"stok nol", func(c *Config) { c.AverageStock = 0 }},
		{"pesanan nol", func(c *Config) { c.OrdersPerMonth = 0 }},
		{"karton masuk negatif", func(c *Config) { c.InboundCartons = -1 }},
		{"biaya masuk negatif", func(c *Config) { c.InboundCostPerCarton = -1 }},
		{"biaya keluar negatif", func(c *Config) { c.OutboundCostPerOrder = -1 }},
		{"3PL pesanan negatif", func(c *Config) { c.ThirdPartyPerOrder = -1 }},
		{"3PL karton negatif", func(c *Config) { c.ThirdPartyPerCarton = -1 }},
		{"pesanan terlalu besar", func(c *Config) { c.OrdersPerMonth = maxOrders + 1 }},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			config := defaultConfig()
			test.mutate(&config)
			if err := config.Validate(); err == nil {
				t.Error("Validate() = nil, want error")
			}
		})
	}
}

func TestSpaceStatusFor(t *testing.T) {
	tests := []struct {
		utilization float64
		want        string
	}{
		{0, SpaceLoose},
		{60, SpaceLoose},
		{60.1, SpaceEnough},
		{85, SpaceEnough},
		{85.1, SpaceTight},
		{100, SpaceTight},
		{100.1, SpaceOver},
	}
	for _, test := range tests {
		if got := spaceStatusFor(test.utilization); got != test.want {
			t.Errorf("spaceStatusFor(%v) = %q, want %q",
				test.utilization, got, test.want)
		}
	}
}

func TestFormatRupiah(t *testing.T) {
	tests := []struct {
		value int64
		want  string
	}{
		{0, "Rp 0"},
		{1000, "Rp 1.000"},
		{1250000, "Rp 1.250.000"},
		{-2500, "-Rp 2.500"},
		{1000000000, "Rp 1.000.000.000"},
	}
	for _, test := range tests {
		if got := FormatRupiah(test.value); got != test.want {
			t.Errorf("FormatRupiah(%d) = %q, want %q", test.value, got, test.want)
		}
	}
}

func TestFormatDecimalAndPercent(t *testing.T) {
	if got := FormatDecimal(48, 1); got != "48,0" {
		t.Errorf("FormatDecimal(48, 1) = %q, want 48,0", got)
	}
	if got := FormatDecimal(69.4444, 2); got != "69,44" {
		t.Errorf("FormatDecimal(69.4444, 2) = %q, want 69,44", got)
	}
	if got := FormatPercent(69.4444); got != "69,44%" {
		t.Errorf("FormatPercent(69.4444) = %q, want 69,44%%", got)
	}
}

func TestWriteText(t *testing.T) {
	report, err := Analyze(defaultConfig())
	if err != nil {
		t.Fatalf("Analyze() error = %v", err)
	}

	var buffer bytes.Buffer
	if err := WriteText(&buffer, report); err != nil {
		t.Fatalf("WriteText() error = %v", err)
	}
	output := buffer.String()

	expected := []string{
		"Kalkulator Biaya Gudang",
		"Total biaya bulanan",
		"Rp 11.730.000",
		"Biaya per pesanan",
		"Rp 9.775",
		"Status ruang",
		"Cukup",
		"3PL lebih murah",
		"1.577 pesanan per bulan",
		"belum tercapai, perlu 377 pesanan lagi",
	}
	for _, text := range expected {
		if !strings.Contains(output, text) {
			t.Errorf("output missing %q", text)
		}
	}
}

func TestWriteTextWithoutThirdParty(t *testing.T) {
	config := defaultConfig()
	config.ThirdPartyPerOrder = 0
	config.ThirdPartyPerCarton = 0
	report, err := Analyze(config)
	if err != nil {
		t.Fatalf("Analyze() error = %v", err)
	}

	var buffer bytes.Buffer
	if err := WriteText(&buffer, report); err != nil {
		t.Fatalf("WriteText() error = %v", err)
	}
	if !strings.Contains(buffer.String(), "3PL belum diisi") {
		t.Error("output should say 3PL belum diisi")
	}
}

func TestWriteJSON(t *testing.T) {
	report, err := Analyze(defaultConfig())
	if err != nil {
		t.Fatalf("Analyze() error = %v", err)
	}

	var buffer bytes.Buffer
	if err := WriteJSON(&buffer, report); err != nil {
		t.Fatalf("WriteJSON() error = %v", err)
	}

	var decoded Report
	if err := json.Unmarshal(buffer.Bytes(), &decoded); err != nil {
		t.Fatalf("json.Unmarshal() error = %v", err)
	}
	if decoded.TotalMonthly != 11730000 {
		t.Errorf("decoded TotalMonthly = %d, want 11730000", decoded.TotalMonthly)
	}
	if decoded.Config.AreaM2 != 48 {
		t.Errorf("decoded AreaM2 = %v, want 48", decoded.Config.AreaM2)
	}
}

func TestWriteCSV(t *testing.T) {
	report, err := Analyze(defaultConfig())
	if err != nil {
		t.Fatalf("Analyze() error = %v", err)
	}

	var buffer bytes.Buffer
	if err := WriteCSV(&buffer, report); err != nil {
		t.Fatalf("WriteCSV() error = %v", err)
	}

	reader := csv.NewReader(&buffer)
	rows, err := reader.ReadAll()
	if err != nil {
		t.Fatalf("csv.ReadAll() error = %v", err)
	}
	if len(rows) != 9 {
		t.Fatalf("csv rows = %d, want 9", len(rows))
	}
	if rows[0][0] != "komponen" || rows[0][1] != "biaya_bulanan" {
		t.Errorf("csv header = %v, want komponen,biaya_bulanan", rows[0])
	}
	if rows[1][0] != "sewa" || rows[1][1] != "6000000" {
		t.Errorf("csv sewa row = %v, want sewa,6000000", rows[1])
	}
	if rows[8][0] != "total" || rows[8][1] != "11730000" {
		t.Errorf("csv total row = %v, want total,11730000", rows[8])
	}
}

func TestWriteTextBranches(t *testing.T) {
	tests := []struct {
		name    string
		mutate  func(*Config)
		expects []string
	}{
		{
			name:   "gudang sendiri lebih murah",
			mutate: func(c *Config) { c.StaffCost = 0 },
			expects: []string{
				"Gudang sendiri hemat",
				"Gudang sendiri lebih murah",
				"Status titik impas",
				"tercapai",
			},
		},
		{
			name: "biaya sama",
			mutate: func(c *Config) {
				c.ThirdPartyPerOrder = 9000
				c.ThirdPartyPerCarton = 7750
			},
			expects: []string{
				"Selisih biaya",
				"Biaya sama",
				"1.200 pesanan per bulan",
			},
		},
		{
			name:    "stok melebihi kapasitas",
			mutate:  func(c *Config) { c.AverageStock = 22000 },
			expects: []string{"Kekurangan luas", "Tidak muat"},
		},
		{
			name:    "titik impas tidak tersedia",
			mutate:  func(c *Config) { c.OutboundCostPerOrder = 8000 },
			expects: []string{"tidak tersedia", "Catatan", "tidak lebih tinggi"},
		},
		{
			name:    "titik impas sejak volume kecil",
			mutate:  func(c *Config) { c.ThirdPartyPerCarton = 100000 },
			expects: []string{"tercapai sejak volume kecil", "Status titik impas"},
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			config := defaultConfig()
			test.mutate(&config)
			report, err := Analyze(config)
			if err != nil {
				t.Fatalf("Analyze() error = %v", err)
			}
			var buffer bytes.Buffer
			if err := WriteText(&buffer, report); err != nil {
				t.Fatalf("WriteText() error = %v", err)
			}
			output := buffer.String()
			for _, expected := range test.expects {
				if !strings.Contains(output, expected) {
					t.Errorf("output missing %q", expected)
				}
			}
		})
	}
}

func TestRun(t *testing.T) {
	tests := []struct {
		name         string
		args         []string
		wantCode     int
		wantStdout   string
		wantStderr   string
		wantEmptyOut bool
	}{
		{
			name:       "teks bawaan",
			args:       nil,
			wantCode:   0,
			wantStdout: "Kalkulator Biaya Gudang",
		},
		{
			name:       "bantuan",
			args:       []string{"-h"},
			wantCode:   0,
			wantStdout: "Pemakaian",
		},
		{
			name:         "format dobel",
			args:         []string{"-json", "-csv"},
			wantCode:     2,
			wantStderr:   "pilih salah satu",
			wantEmptyOut: true,
		},
		{
			name:         "input tidak valid",
			args:         []string{"-stok", "0"},
			wantCode:     2,
			wantStderr:   "stok rata-rata",
			wantEmptyOut: true,
		},
		{
			name:       "json",
			args:       []string{"-json"},
			wantCode:   0,
			wantStdout: "\"total_monthly\"",
		},
		{
			name:       "csv",
			args:       []string{"-csv"},
			wantCode:   0,
			wantStdout: "komponen,biaya_bulanan",
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			var stdout bytes.Buffer
			var stderr bytes.Buffer
			code := run(test.args, &stdout, &stderr)
			if code != test.wantCode {
				t.Errorf("run() code = %d, want %d", code, test.wantCode)
			}
			if test.wantStdout != "" &&
				!strings.Contains(stdout.String(), test.wantStdout) {
				t.Errorf("stdout missing %q, got %q",
					test.wantStdout, stdout.String())
			}
			if test.wantStderr != "" &&
				!strings.Contains(stderr.String(), test.wantStderr) {
				t.Errorf("stderr missing %q, got %q",
					test.wantStderr, stderr.String())
			}
			if test.wantEmptyOut && stdout.Len() != 0 {
				t.Errorf("stdout should be empty, got %q", stdout.String())
			}
		})
	}
}

func TestParseFlags(t *testing.T) {
	config, format, err := parseFlags(nil)
	if err != nil {
		t.Fatalf("parseFlags(nil) error = %v", err)
	}
	if format != "text" {
		t.Errorf("format = %q, want text", format)
	}
	if config != defaultConfig() {
		t.Errorf("config = %+v, want default config", config)
	}

	config, format, err = parseFlags([]string{"-luas", "60", "-pesanan", "900", "-json"})
	if err != nil {
		t.Fatalf("parseFlags(custom) error = %v", err)
	}
	if format != "json" {
		t.Errorf("format = %q, want json", format)
	}
	if config.AreaM2 != 60 || config.OrdersPerMonth != 900 {
		t.Errorf("custom config = %+v, want area 60 and orders 900", config)
	}

	if _, _, err := parseFlags([]string{"-json", "-csv"}); err == nil {
		t.Error("parseFlags(-json -csv) = nil error, want error")
	}
	if _, _, err := parseFlags([]string{"extra"}); err == nil {
		t.Error("parseFlags(extra) = nil error, want error")
	}
	if _, _, err := parseFlags([]string{"-luas", "abc"}); err == nil {
		t.Error("parseFlags(-luas abc) = nil error, want error")
	}
}
