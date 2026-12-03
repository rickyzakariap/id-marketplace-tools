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

	intChecks := []struct {
		name string
		got  int64
		want int64
	}{
		{"SafetyStock", report.SafetyStock, 40},
		{"ReorderPoint", report.ReorderPoint, 285},
		{"InventoryPosition", report.InventoryPosition, 260},
		{"ShortfallToReorder", report.ShortfallToReorder, 25},
		{"EconomicOrderQty", report.EconomicOrderQty, 942},
		{"OrderQuantity", report.OrderQuantity, 948},
		{"OrderValue", report.OrderValue, 11376000},
		{"HoldingCostPerUnit", report.HoldingCostPerUnit, 2160},
		{"AnnualOrderCost", report.AnnualOrderCost, 1010680},
		{"AnnualHoldingCost", report.AnnualHoldingCost, 1023840},
		{"AnnualInventoryCost", report.AnnualInventoryCost, 2034520},
	}
	for _, check := range intChecks {
		if check.got != check.want {
			t.Errorf("%s = %d, want %d", check.name, check.got, check.want)
		}
	}

	floatChecks := []struct {
		name string
		got  float64
		want float64
	}{
		{"ServiceFactor", report.ServiceFactor, 1.6448536},
		{"DaysOfCover", report.DaysOfCover, 7.4285714},
		{"DaysUntilReorder", report.DaysUntilReorder, -0.7142857},
		{"AnnualDemand", report.AnnualDemand, 12775},
		{"OrdersPerYear", report.OrdersPerYear, 13.475738},
		{"OrderCycleDays", report.OrderCycleDays, 27.085714},
	}
	for _, check := range floatChecks {
		if math.Abs(check.got-check.want) > 0.001 {
			t.Errorf("%s = %v, want %v", check.name, check.got, check.want)
		}
	}

	if report.StockStatus != StatusReorder {
		t.Errorf("StockStatus = %q, want %q", report.StockStatus, StatusReorder)
	}
	if report.Recommendation != "Pesan 948 unit sekarang" {
		t.Errorf("Recommendation = %q, want %q", report.Recommendation,
			"Pesan 948 unit sekarang")
	}
}

func TestAnalyzeCases(t *testing.T) {
	tests := []struct {
		name               string
		mutate             func(*Config)
		wantSafety         int64
		wantReorder        int64
		wantStatus         string
		wantShortfall      int64
		wantQuantity       int64
		wantDaysOfCover    float64
		wantRecommendation string
	}{
		{
			name:               "stok aman",
			mutate:             func(c *Config) { c.CurrentStock = 400 },
			wantSafety:         40,
			wantReorder:        285,
			wantStatus:         StatusSafe,
			wantShortfall:      0,
			wantQuantity:       948,
			wantDaysOfCover:    11.428571,
			wantRecommendation: "Pesan 948 unit saat posisi stok menyentuh 285 unit",
		},
		{
			name:               "stok tepat di titik pesan",
			mutate:             func(c *Config) { c.CurrentStock = 285 },
			wantSafety:         40,
			wantReorder:        285,
			wantStatus:         StatusReorder,
			wantShortfall:      0,
			wantQuantity:       948,
			wantDaysOfCover:    8.142857,
			wantRecommendation: "Pesan 948 unit sekarang",
		},
		{
			name:               "stok di bawah safety stock",
			mutate:             func(c *Config) { c.CurrentStock = 30 },
			wantSafety:         40,
			wantReorder:        285,
			wantStatus:         StatusCritical,
			wantShortfall:      255,
			wantQuantity:       948,
			wantDaysOfCover:    0.857143,
			wantRecommendation: "Pesan 948 unit sekarang, stok di bawah safety stock",
		},
		{
			name:               "stok habis sebelum lead time",
			mutate:             func(c *Config) { c.CurrentStock = 200 },
			wantSafety:         40,
			wantReorder:        285,
			wantStatus:         StatusLate,
			wantShortfall:      85,
			wantQuantity:       948,
			wantDaysOfCover:    5.714286,
			wantRecommendation: "Pesan 948 unit sekarang, stok habis sebelum barang datang",
		},
		{
			name:               "deviasi permintaan nol",
			mutate:             func(c *Config) { c.DemandDeviation = 0 },
			wantSafety:         0,
			wantReorder:        245,
			wantStatus:         StatusSafe,
			wantShortfall:      0,
			wantQuantity:       948,
			wantDaysOfCover:    7.428571,
			wantRecommendation: "Pesan 948 unit saat posisi stok menyentuh 245 unit",
		},
		{
			name:               "lead time dua minggu",
			mutate:             func(c *Config) { c.LeadTimeDays = 14 },
			wantSafety:         56,
			wantReorder:        546,
			wantStatus:         StatusLate,
			wantShortfall:      286,
			wantQuantity:       948,
			wantDaysOfCover:    7.428571,
			wantRecommendation: "Pesan 948 unit sekarang, stok habis sebelum barang datang",
		},
		{
			name:               "tingkat layanan 99 persen",
			mutate:             func(c *Config) { c.ServiceLevelPct = 99 },
			wantSafety:         56,
			wantReorder:        301,
			wantStatus:         StatusReorder,
			wantShortfall:      41,
			wantQuantity:       948,
			wantDaysOfCover:    7.428571,
			wantRecommendation: "Pesan 948 unit sekarang",
		},
		{
			name:               "stok dalam perjalanan ikut dihitung",
			mutate:             func(c *Config) { c.IncomingStock = 100 },
			wantSafety:         40,
			wantReorder:        285,
			wantStatus:         StatusSafe,
			wantShortfall:      0,
			wantQuantity:       948,
			wantDaysOfCover:    10.285714,
			wantRecommendation: "Pesan 948 unit saat posisi stok menyentuh 285 unit",
		},
		{
			name:               "kelipatan pesanan besar",
			mutate:             func(c *Config) { c.OrderMultiple = 100 },
			wantSafety:         40,
			wantReorder:        285,
			wantStatus:         StatusReorder,
			wantShortfall:      25,
			wantQuantity:       1000,
			wantDaysOfCover:    7.428571,
			wantRecommendation: "Pesan 1.000 unit sekarang",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			config := defaultConfig()
			tt.mutate(&config)
			report, err := Analyze(config)
			if err != nil {
				t.Fatalf("Analyze() error = %v", err)
			}
			if report.SafetyStock != tt.wantSafety {
				t.Errorf("SafetyStock = %d, want %d", report.SafetyStock, tt.wantSafety)
			}
			if report.ReorderPoint != tt.wantReorder {
				t.Errorf("ReorderPoint = %d, want %d", report.ReorderPoint, tt.wantReorder)
			}
			if report.StockStatus != tt.wantStatus {
				t.Errorf("StockStatus = %q, want %q", report.StockStatus, tt.wantStatus)
			}
			if report.ShortfallToReorder != tt.wantShortfall {
				t.Errorf("ShortfallToReorder = %d, want %d",
					report.ShortfallToReorder, tt.wantShortfall)
			}
			if report.OrderQuantity != tt.wantQuantity {
				t.Errorf("OrderQuantity = %d, want %d",
					report.OrderQuantity, tt.wantQuantity)
			}
			if math.Abs(report.DaysOfCover-tt.wantDaysOfCover) > 0.001 {
				t.Errorf("DaysOfCover = %v, want %v",
					report.DaysOfCover, tt.wantDaysOfCover)
			}
			if report.Recommendation != tt.wantRecommendation {
				t.Errorf("Recommendation = %q, want %q",
					report.Recommendation, tt.wantRecommendation)
			}
		})
	}
}

func TestAnalyzeSmallHoldingCost(t *testing.T) {
	config := defaultConfig()
	config.UnitPrice = 1
	config.HoldingPct = 1

	report, err := Analyze(config)
	if err != nil {
		t.Fatalf("Analyze() error = %v", err)
	}
	if report.HoldingCostPerUnit < 1 {
		t.Errorf("HoldingCostPerUnit = %d, want at least 1",
			report.HoldingCostPerUnit)
	}
	if report.EconomicOrderQty < 1 {
		t.Errorf("EconomicOrderQty = %d, want at least 1", report.EconomicOrderQty)
	}
	if report.OrderQuantity < report.EconomicOrderQty {
		t.Errorf("OrderQuantity = %d, want at least EOQ %d",
			report.OrderQuantity, report.EconomicOrderQty)
	}
}

func TestValidateInvalid(t *testing.T) {
	tests := []struct {
		name   string
		mutate func(*Config)
	}{
		{"permintaan nol", func(c *Config) { c.DailyDemand = 0 }},
		{"permintaan negatif", func(c *Config) { c.DailyDemand = -5 }},
		{"permintaan terlalu besar", func(c *Config) { c.DailyDemand = 2_000_000 }},
		{"permintaan NaN", func(c *Config) { c.DailyDemand = math.NaN() }},
		{"lead time nol", func(c *Config) { c.LeadTimeDays = 0 }},
		{"lead time terlalu panjang", func(c *Config) { c.LeadTimeDays = 400 }},
		{"lead time NaN", func(c *Config) { c.LeadTimeDays = math.NaN() }},
		{"deviasi negatif", func(c *Config) { c.DemandDeviation = -1 }},
		{"deviasi terlalu besar", func(c *Config) { c.DemandDeviation = 2_000_000 }},
		{"layanan 50 persen", func(c *Config) { c.ServiceLevelPct = 50 }},
		{"layanan 100 persen", func(c *Config) { c.ServiceLevelPct = 100 }},
		{"layanan NaN", func(c *Config) { c.ServiceLevelPct = math.NaN() }},
		{"stok negatif", func(c *Config) { c.CurrentStock = -1 }},
		{"stok terlalu besar", func(c *Config) { c.CurrentStock = 2_000_000_000 }},
		{"stok perjalanan negatif", func(c *Config) { c.IncomingStock = -1 }},
		{"harga beli nol", func(c *Config) { c.UnitPrice = 0 }},
		{"harga beli terlalu besar", func(c *Config) { c.UnitPrice = 2_000_000_000 }},
		{"biaya simpan nol", func(c *Config) { c.HoldingPct = 0 }},
		{"biaya simpan di atas 100", func(c *Config) { c.HoldingPct = 101 }},
		{"biaya pesan nol", func(c *Config) { c.OrderCost = 0 }},
		{"kelipatan nol", func(c *Config) { c.OrderMultiple = 0 }},
		{"kelipatan terlalu besar", func(c *Config) { c.OrderMultiple = 2_000_000 }},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			config := defaultConfig()
			tt.mutate(&config)
			if err := config.Validate(); err == nil {
				t.Fatalf("Validate() error = nil, want error")
			}
			if _, err := Analyze(config); err == nil {
				t.Fatalf("Analyze() error = nil, want error")
			}
		})
	}
}

func TestNormalQuantile(t *testing.T) {
	tests := []struct {
		name        string
		probability float64
		want        float64
	}{
		{"median", 0.5, 0},
		{"layanan 90", 0.90, 1.2815515655},
		{"layanan 95", 0.95, 1.6448536270},
		{"layanan 97 koma 5", 0.975, 1.9599639845},
		{"layanan 99", 0.99, 2.3263478740},
		{"layanan 99 koma 9", 0.999, 3.0902323062},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := normalQuantile(tt.probability)
			if math.Abs(got-tt.want) > 1e-6 {
				t.Errorf("normalQuantile(%v) = %v, want %v",
					tt.probability, got, tt.want)
			}
		})
	}

	for _, probability := range []float64{0, -0.1, 1, 1.1} {
		if got := normalQuantile(probability); !math.IsNaN(got) {
			t.Errorf("normalQuantile(%v) = %v, want NaN", probability, got)
		}
	}
}

func TestCeilToMultiple(t *testing.T) {
	tests := []struct {
		value    int64
		multiple int64
		want     int64
	}{
		{0, 12, 0},
		{1, 12, 12},
		{12, 12, 12},
		{13, 12, 24},
		{942, 12, 948},
		{948, 12, 948},
		{5, 1, 5},
		{100, 100, 100},
	}

	for _, tt := range tests {
		if got := ceilToMultiple(tt.value, tt.multiple); got != tt.want {
			t.Errorf("ceilToMultiple(%d, %d) = %d, want %d",
				tt.value, tt.multiple, got, tt.want)
		}
	}
}

func TestFormatting(t *testing.T) {
	rupiahTests := []struct {
		value int64
		want  string
	}{
		{0, "Rp 0"},
		{12000, "Rp 12.000"},
		{1500, "Rp 1.500"},
		{-1500, "-Rp 1.500"},
		{1000000000, "Rp 1.000.000.000"},
	}
	for _, tt := range rupiahTests {
		if got := FormatRupiah(tt.value); got != tt.want {
			t.Errorf("FormatRupiah(%d) = %q, want %q", tt.value, got, tt.want)
		}
	}

	if got := FormatCount(12775); got != "12.775" {
		t.Errorf("FormatCount(12775) = %q, want %q", got, "12.775")
	}
	if got := FormatDecimal(1.6448536, 4); got != "1,6449" {
		t.Errorf("FormatDecimal() = %q, want %q", got, "1,6449")
	}
	if got := FormatPercent(95); got != "95,00%" {
		t.Errorf("FormatPercent(95) = %q, want %q", got, "95,00%")
	}
	if got := formatDaysUntil(-0.7142857); got != "lewat 0,7 hari" {
		t.Errorf("formatDaysUntil(-0.7142857) = %q, want %q",
			got, "lewat 0,7 hari")
	}
	if got := formatDaysUntil(2); got != "2,0 hari" {
		t.Errorf("formatDaysUntil(2) = %q, want %q", got, "2,0 hari")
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

	required := []string{
		"Kalkulator Titik Pesan Ulang",
		"Safety stock",
		"Titik pesan ulang (ROP)",
		"Posisi stok",
		"Status stok",
		"Waktunya pesan",
		"Pesan 948 unit sekarang",
		"Rp 11.376.000",
		"Total biaya persediaan",
	}
	for _, text := range required {
		if !strings.Contains(output, text) {
			t.Errorf("WriteText() output missing %q", text)
		}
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

	var decoded map[string]any
	if err := json.Unmarshal(buffer.Bytes(), &decoded); err != nil {
		t.Fatalf("WriteJSON() produced invalid JSON: %v", err)
	}
	if decoded["safety_stock"] != float64(40) {
		t.Errorf("safety_stock = %v, want 40", decoded["safety_stock"])
	}
	if decoded["reorder_point"] != float64(285) {
		t.Errorf("reorder_point = %v, want 285", decoded["reorder_point"])
	}
	if decoded["stock_status"] != StatusReorder {
		t.Errorf("stock_status = %v, want %q", decoded["stock_status"], StatusReorder)
	}
	config, ok := decoded["config"].(map[string]any)
	if !ok {
		t.Fatalf("config is not a JSON object")
	}
	if config["current_stock"] != float64(260) {
		t.Errorf("config.current_stock = %v, want 260", config["current_stock"])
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

	rows, err := csv.NewReader(&buffer).ReadAll()
	if err != nil {
		t.Fatalf("WriteCSV() produced invalid CSV: %v", err)
	}
	if len(rows) < 20 {
		t.Fatalf("WriteCSV() produced %d rows, want at least 20", len(rows))
	}
	if rows[0][0] != "metrik" || rows[0][1] != "nilai" {
		t.Fatalf("header = %v, want [metrik nilai]", rows[0])
	}

	values := make(map[string]string)
	for _, row := range rows[1:] {
		values[row[0]] = row[1]
	}
	checks := map[string]string{
		"safety_stock":      "40",
		"titik_pesan_ulang": "285",
		"status_stok":       StatusReorder,
		"nilai_pesanan":     "11376000",
	}
	for key, want := range checks {
		if got := values[key]; got != want {
			t.Errorf("CSV %s = %q, want %q", key, got, want)
		}
	}
}

func TestParseFlags(t *testing.T) {
	t.Run("default", func(t *testing.T) {
		config, format, err := parseFlags(nil)
		if err != nil {
			t.Fatalf("parseFlags() error = %v", err)
		}
		if format != "text" {
			t.Errorf("format = %q, want text", format)
		}
		if config != defaultConfig() {
			t.Errorf("config = %+v, want defaults", config)
		}
	})

	t.Run("custom json", func(t *testing.T) {
		config, format, err := parseFlags([]string{
			"-jual-harian", "50",
			"-lead-time", "10.5",
			"-stok", "400",
			"-dalam-perjalanan", "120",
			"-json",
		})
		if err != nil {
			t.Fatalf("parseFlags() error = %v", err)
		}
		if format != "json" {
			t.Errorf("format = %q, want json", format)
		}
		if config.DailyDemand != 50 || config.LeadTimeDays != 10.5 {
			t.Errorf("demand or lead time not parsed: %+v", config)
		}
		if config.CurrentStock != 400 || config.IncomingStock != 120 {
			t.Errorf("stock not parsed: %+v", config)
		}
	})

	t.Run("csv", func(t *testing.T) {
		_, format, err := parseFlags([]string{"-csv"})
		if err != nil {
			t.Fatalf("parseFlags() error = %v", err)
		}
		if format != "csv" {
			t.Errorf("format = %q, want csv", format)
		}
	})

	t.Run("json and csv conflict", func(t *testing.T) {
		if _, _, err := parseFlags([]string{"-json", "-csv"}); err == nil {
			t.Fatal("parseFlags() error = nil, want conflict error")
		}
	})

	t.Run("unknown argument", func(t *testing.T) {
		if _, _, err := parseFlags([]string{"tambahan"}); err == nil {
			t.Fatal("parseFlags() error = nil, want unknown argument error")
		}
	})

	t.Run("invalid number", func(t *testing.T) {
		if _, _, err := parseFlags([]string{"-stok", "banyak"}); err == nil {
			t.Fatal("parseFlags() error = nil, want parse error")
		}
	})
}

func TestRun(t *testing.T) {
	t.Run("valid json", func(t *testing.T) {
		var stdout, stderr bytes.Buffer
		code := run([]string{"-json"}, &stdout, &stderr)
		if code != 0 {
			t.Fatalf("run() code = %d, stderr = %s", code, stderr.String())
		}
		if !strings.Contains(stdout.String(), `"reorder_point": 285`) {
			t.Errorf("run() stdout missing reorder point: %s", stdout.String())
		}
	})

	t.Run("invalid config", func(t *testing.T) {
		var stdout, stderr bytes.Buffer
		code := run([]string{"-stok", "-5"}, &stdout, &stderr)
		if code != 2 {
			t.Fatalf("run() code = %d, want 2", code)
		}
		if !strings.Contains(stderr.String(), "stok di tangan") {
			t.Errorf("run() stderr missing validation message: %s", stderr.String())
		}
	})

	t.Run("help", func(t *testing.T) {
		var stdout, stderr bytes.Buffer
		code := run([]string{"-h"}, &stdout, &stderr)
		if code != 0 {
			t.Fatalf("run() code = %d, want 0", code)
		}
		if !strings.Contains(stdout.String(), "Pemakaian:") {
			t.Errorf("run() stdout missing usage: %s", stdout.String())
		}
	})
}
