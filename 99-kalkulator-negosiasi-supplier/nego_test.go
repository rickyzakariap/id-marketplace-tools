package main

import (
	"bytes"
	"encoding/csv"
	"encoding/json"
	"errors"
	"flag"
	"math"
	"strings"
	"testing"
)

func approx(left, right, tolerance float64) bool {
	return math.Abs(left-right) <= tolerance
}

func TestDefaultScenario(t *testing.T) {
	report, err := Analyze(defaultConfig())
	if err != nil {
		t.Fatalf("Analyze default config failed: %v", err)
	}

	checks := []struct {
		name string
		got  float64
		want float64
	}{
		{"NetRevenuePerUnit", report.NetRevenuePerUnit, 69_000},
		{"MarginNow", report.MarginNow, 34_000},
		{"MarginOffer", report.MarginOffer, 37_000},
		{"MarginPercentNow", report.MarginPercentNow, 45.33},
		{"MarginPercentOffer", report.MarginPercentOffer, 49.33},
		{"PriceSavingPerUnit", report.PriceSavingPerUnit, 3_000},
		{"CostBatchNow", report.CostBatchNow, 420_000},
		{"CostBatchOffer", report.CostBatchOffer, 1_536_000},
		{"ExtraCapital", report.ExtraCapital, 1_116_000},
		{"CapitalFreed", report.CapitalFreed, 0},
		{"CoverageMonthsNow", report.CoverageMonthsNow, 0.15},
		{"CoverageMonthsOffer", report.CoverageMonthsOffer, 0.6},
		{"BatchProfitNow", report.BatchProfitNow, 408_000},
		{"BatchProfitOffer", report.BatchProfitOffer, 1_776_000},
		{"BatchProfitDifference", report.BatchProfitDifference, 1_368_000},
		{"MonthlyProfitNow", report.MonthlyProfitNow, 2_720_000},
		{"MonthlyProfitOffer", report.MonthlyProfitOffer, 2_960_000},
		{"MonthlyGrossGain", report.MonthlyGrossGain, 240_000},
		{"MonthlyCapitalCost", report.MonthlyCapitalCost, 11_160},
		{"NetMonthlyBenefit", report.NetMonthlyBenefit, 228_840},
		{"MaxCapitalCostPercent", report.MaxCapitalCostPercent, 21.51},
		{"PaybackMonths", report.PaybackMonths, 4.88},
		{"CashAfterPurchase", report.CashAfterPurchase, 64_000},
		{"CashShortfall", report.CashShortfall, 0},
	}
	for _, check := range checks {
		if !approx(check.got, check.want, 0.01) {
			t.Errorf("%s = %v, want %v", check.name, check.got, check.want)
		}
	}
	if report.AdditionalUnits != 36 {
		t.Errorf("AdditionalUnits = %d, want 36", report.AdditionalUnits)
	}
	if !report.Affordable {
		t.Error("Affordable = false, want true")
	}
	if report.Status != StatusWorthIt {
		t.Errorf("Status = %q, want %q", report.Status, StatusWorthIt)
	}
	if !strings.Contains(report.Recommendation, "layak diambil") {
		t.Errorf("Recommendation = %q, want layak diambil", report.Recommendation)
	}
}

func TestAnalyzeCases(t *testing.T) {
	tests := []struct {
		name             string
		config           Config
		wantStatus       string
		wantExtraCapital float64
		wantCapitalFreed float64
		wantNetMonthly   float64
		wantPayback      float64
		wantAffordable   bool
		wantShortfall    float64
		wantAddUnits     int64
		wantCashAfter    float64
	}{
		{
			name: "offer lowers price and raises MOQ with affordable capital",
			config: Config{
				BuyPriceNow: 35_000, MOQNow: 12,
				BuyPriceOffer: 32_000, MOQOffer: 48,
				SellPrice: 75_000, FeePercent: 8, MonthlySales: 80,
				CashAvailable: 1_600_000, CapitalCostPercent: 1,
			},
			wantStatus:       StatusWorthIt,
			wantExtraCapital: 1_116_000,
			wantNetMonthly:   228_840,
			wantPayback:      4.88,
			wantAffordable:   true,
			wantAddUnits:     36,
			wantCashAfter:    64_000,
		},
		{
			name: "offer still has non positive margin",
			config: Config{
				BuyPriceNow: 25_000, MOQNow: 12,
				BuyPriceOffer: 24_000, MOQOffer: 24,
				SellPrice: 40_000, FeePercent: 40, MonthlySales: 100,
				CashAvailable: 1_000_000, CapitalCostPercent: 0,
			},
			wantStatus:       StatusUnhealthy,
			wantExtraCapital: 276_000,
			wantNetMonthly:   100_000,
			wantPayback:      2.76,
			wantAffordable:   true,
			wantAddUnits:     12,
			wantCashAfter:    424_000,
		},
		{
			name: "cash is below the offered order cost",
			config: Config{
				BuyPriceNow: 35_000, MOQNow: 12,
				BuyPriceOffer: 32_000, MOQOffer: 48,
				SellPrice: 75_000, FeePercent: 8, MonthlySales: 80,
				CashAvailable: 500_000, CapitalCostPercent: 1,
			},
			wantStatus:       StatusCashShort,
			wantExtraCapital: 1_116_000,
			wantNetMonthly:   228_840,
			wantPayback:      4.88,
			wantAffordable:   false,
			wantShortfall:    1_036_000,
			wantAddUnits:     36,
			wantCashAfter:    -1_036_000,
		},
		{
			name: "offer price is higher even with lower MOQ",
			config: Config{
				BuyPriceNow: 35_000, MOQNow: 12,
				BuyPriceOffer: 36_000, MOQOffer: 10,
				SellPrice: 75_000, FeePercent: 8, MonthlySales: 80,
				CashAvailable: 1_000_000, CapitalCostPercent: 0,
			},
			wantStatus:       StatusMoreExpensive,
			wantCapitalFreed: 60_000,
			wantNetMonthly:   -80_000,
			wantAffordable:   true,
			wantAddUnits:     -2,
			wantCashAfter:    640_000,
		},
		{
			name: "same price and same MOQ gives no saving",
			config: Config{
				BuyPriceNow: 35_000, MOQNow: 12,
				BuyPriceOffer: 35_000, MOQOffer: 12,
				SellPrice: 75_000, FeePercent: 8, MonthlySales: 80,
				CashAvailable: 1_000_000, CapitalCostPercent: 0,
			},
			wantStatus:     StatusNoSaving,
			wantAffordable: true,
			wantCashAfter:  580_000,
		},
		{
			name: "same price with lower MOQ frees capital",
			config: Config{
				BuyPriceNow: 35_000, MOQNow: 12,
				BuyPriceOffer: 35_000, MOQOffer: 10,
				SellPrice: 75_000, FeePercent: 8, MonthlySales: 80,
				CashAvailable: 1_000_000, CapitalCostPercent: 0,
			},
			wantStatus:       StatusLighterMOQ,
			wantCapitalFreed: 70_000,
			wantAffordable:   true,
			wantAddUnits:     -2,
			wantCashAfter:    650_000,
		},
		{
			name: "capital cost eats the monthly saving",
			config: Config{
				BuyPriceNow: 35_000, MOQNow: 12,
				BuyPriceOffer: 32_000, MOQOffer: 48,
				SellPrice: 75_000, FeePercent: 8, MonthlySales: 80,
				CashAvailable: 1_600_000, CapitalCostPercent: 30,
			},
			wantStatus:       StatusCapitalCostTooBig,
			wantExtraCapital: 1_116_000,
			wantNetMonthly:   -94_800,
			wantAffordable:   true,
			wantAddUnits:     36,
			wantCashAfter:    64_000,
		},
		{
			name: "lower price and lower MOQ needs no extra capital",
			config: Config{
				BuyPriceNow: 35_000, MOQNow: 12,
				BuyPriceOffer: 34_000, MOQOffer: 10,
				SellPrice: 75_000, FeePercent: 8, MonthlySales: 80,
				CashAvailable: 500_000, CapitalCostPercent: 2,
			},
			wantStatus:       StatusWorthIt,
			wantCapitalFreed: 80_000,
			wantNetMonthly:   80_000,
			wantAffordable:   true,
			wantAddUnits:     -2,
			wantCashAfter:    160_000,
		},
		{
			name: "large price cut still pays high capital cost",
			config: Config{
				BuyPriceNow: 35_000, MOQNow: 12,
				BuyPriceOffer: 20_000, MOQOffer: 48,
				SellPrice: 75_000, FeePercent: 8, MonthlySales: 80,
				CashAvailable: 1_500_000, CapitalCostPercent: 100,
			},
			wantStatus:       StatusWorthIt,
			wantExtraCapital: 540_000,
			wantNetMonthly:   660_000,
			wantPayback:      0.82,
			wantAffordable:   true,
			wantAddUnits:     36,
			wantCashAfter:    540_000,
		},
		{
			name: "offer turns negative current margin into profit",
			config: Config{
				BuyPriceNow: 37_000, MOQNow: 12,
				BuyPriceOffer: 30_000, MOQOffer: 12,
				SellPrice: 40_000, FeePercent: 10, MonthlySales: 50,
				CashAvailable: 500_000, CapitalCostPercent: 0,
			},
			wantStatus:       StatusWorthIt,
			wantCapitalFreed: 84_000,
			wantNetMonthly:   350_000,
			wantAffordable:   true,
			wantCashAfter:    140_000,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			report, err := Analyze(tt.config)
			if err != nil {
				t.Fatalf("Analyze failed: %v", err)
			}
			if report.Status != tt.wantStatus {
				t.Errorf("Status = %q, want %q", report.Status, tt.wantStatus)
			}
			if !approx(report.ExtraCapital, tt.wantExtraCapital, 0.01) {
				t.Errorf("ExtraCapital = %v, want %v",
					report.ExtraCapital, tt.wantExtraCapital)
			}
			if !approx(report.CapitalFreed, tt.wantCapitalFreed, 0.01) {
				t.Errorf("CapitalFreed = %v, want %v",
					report.CapitalFreed, tt.wantCapitalFreed)
			}
			if !approx(report.NetMonthlyBenefit, tt.wantNetMonthly, 0.01) {
				t.Errorf("NetMonthlyBenefit = %v, want %v",
					report.NetMonthlyBenefit, tt.wantNetMonthly)
			}
			if !approx(report.PaybackMonths, tt.wantPayback, 0.01) {
				t.Errorf("PaybackMonths = %v, want %v",
					report.PaybackMonths, tt.wantPayback)
			}
			if report.Affordable != tt.wantAffordable {
				t.Errorf("Affordable = %v, want %v",
					report.Affordable, tt.wantAffordable)
			}
			if !approx(report.CashShortfall, tt.wantShortfall, 0.01) {
				t.Errorf("CashShortfall = %v, want %v",
					report.CashShortfall, tt.wantShortfall)
			}
			if report.AdditionalUnits != tt.wantAddUnits {
				t.Errorf("AdditionalUnits = %d, want %d",
					report.AdditionalUnits, tt.wantAddUnits)
			}
			if !approx(report.CashAfterPurchase, tt.wantCashAfter, 0.01) {
				t.Errorf("CashAfterPurchase = %v, want %v",
					report.CashAfterPurchase, tt.wantCashAfter)
			}
			if report.Recommendation == "" {
				t.Error("Recommendation must not be empty")
			}
		})
	}
}

func TestValidateRejectsInvalidInput(t *testing.T) {
	base := defaultConfig()
	tests := []struct {
		name   string
		mutate func(*Config)
	}{
		{"current buy price zero", func(c *Config) { c.BuyPriceNow = 0 }},
		{"current buy price negative", func(c *Config) { c.BuyPriceNow = -1 }},
		{"current buy price too large", func(c *Config) { c.BuyPriceNow = 1e13 }},
		{"current buy price NaN", func(c *Config) { c.BuyPriceNow = math.NaN() }},
		{"current buy price infinite", func(c *Config) { c.BuyPriceNow = math.Inf(1) }},
		{"current MOQ zero", func(c *Config) { c.MOQNow = 0 }},
		{"current MOQ negative", func(c *Config) { c.MOQNow = -5 }},
		{"current MOQ too large", func(c *Config) { c.MOQNow = maxMOQ + 1 }},
		{"offer buy price zero", func(c *Config) { c.BuyPriceOffer = 0 }},
		{"offer buy price negative", func(c *Config) { c.BuyPriceOffer = -100 }},
		{"offer buy price too large", func(c *Config) { c.BuyPriceOffer = 1e13 }},
		{"offer buy price NaN", func(c *Config) { c.BuyPriceOffer = math.NaN() }},
		{"offer MOQ zero", func(c *Config) { c.MOQOffer = 0 }},
		{"offer MOQ negative", func(c *Config) { c.MOQOffer = -1 }},
		{"offer MOQ too large", func(c *Config) { c.MOQOffer = maxMOQ + 1 }},
		{"sell price zero", func(c *Config) { c.SellPrice = 0 }},
		{"sell price negative", func(c *Config) { c.SellPrice = -1 }},
		{"sell price too large", func(c *Config) { c.SellPrice = 1e13 }},
		{"sell price infinite", func(c *Config) { c.SellPrice = math.Inf(-1) }},
		{"fee percent negative", func(c *Config) { c.FeePercent = -1 }},
		{"fee percent over 100", func(c *Config) { c.FeePercent = 100.1 }},
		{"fee percent NaN", func(c *Config) { c.FeePercent = math.NaN() }},
		{"monthly sales zero", func(c *Config) { c.MonthlySales = 0 }},
		{"monthly sales negative", func(c *Config) { c.MonthlySales = -10 }},
		{"monthly sales too large", func(c *Config) { c.MonthlySales = 1e9 }},
		{"cash negative", func(c *Config) { c.CashAvailable = -1 }},
		{"cash too large", func(c *Config) { c.CashAvailable = 1e13 }},
		{"cash NaN", func(c *Config) { c.CashAvailable = math.NaN() }},
		{"capital cost negative", func(c *Config) { c.CapitalCostPercent = -0.1 }},
		{"capital cost over 100", func(c *Config) { c.CapitalCostPercent = 101 }},
		{"capital cost infinite", func(c *Config) { c.CapitalCostPercent = math.Inf(1) }},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			config := base
			tt.mutate(&config)
			if err := config.Validate(); err == nil {
				t.Fatal("Validate returned nil, want error")
			}
			if _, err := Analyze(config); err == nil {
				t.Fatal("Analyze returned nil error for invalid config")
			}
		})
	}
}

func TestParseFlags(t *testing.T) {
	t.Run("defaults", func(t *testing.T) {
		config, format, err := parseFlags(nil)
		if err != nil {
			t.Fatalf("parseFlags failed: %v", err)
		}
		if format != "text" {
			t.Errorf("format = %q, want text", format)
		}
		if config.BuyPriceNow != 35_000 || config.MOQNow != 12 ||
			config.BuyPriceOffer != 32_000 || config.MOQOffer != 48 ||
			config.SellPrice != 75_000 || config.FeePercent != 8 ||
			config.MonthlySales != 80 || config.CashAvailable != 1_600_000 ||
			config.CapitalCostPercent != 1 {
			t.Errorf("unexpected defaults: %+v", config)
		}
	})

	t.Run("override values", func(t *testing.T) {
		config, format, err := parseFlags([]string{
			"-harga-sekarang", "40000",
			"-moq-sekarang", "10",
			"-harga-nego", "36000",
			"-moq-nego", "24",
			"-harga-jual", "80000",
			"-biaya-persen", "6.5",
			"-jual-bulanan", "120",
			"-kas", "900000",
			"-biaya-modal-persen", "0",
			"-json",
		})
		if err != nil {
			t.Fatalf("parseFlags failed: %v", err)
		}
		if format != "json" {
			t.Errorf("format = %q, want json", format)
		}
		if config.BuyPriceNow != 40_000 || config.MOQNow != 10 ||
			config.BuyPriceOffer != 36_000 || config.MOQOffer != 24 ||
			config.SellPrice != 80_000 || config.FeePercent != 6.5 ||
			config.MonthlySales != 120 || config.CashAvailable != 900_000 ||
			config.CapitalCostPercent != 0 {
			t.Errorf("unexpected parsed config: %+v", config)
		}
	})

	t.Run("csv format", func(t *testing.T) {
		_, format, err := parseFlags([]string{"-csv"})
		if err != nil {
			t.Fatalf("parseFlags failed: %v", err)
		}
		if format != "csv" {
			t.Errorf("format = %q, want csv", format)
		}
	})

	t.Run("json and csv conflict", func(t *testing.T) {
		_, _, err := parseFlags([]string{"-json", "-csv"})
		if err == nil || !strings.Contains(err.Error(), "pilih salah satu") {
			t.Fatalf("err = %v, want conflict error", err)
		}
	})

	t.Run("unknown positional argument", func(t *testing.T) {
		_, _, err := parseFlags([]string{"ekstra"})
		if err == nil || !strings.Contains(err.Error(), "tidak dikenal") {
			t.Fatalf("err = %v, want unknown argument error", err)
		}
	})

	t.Run("non numeric value", func(t *testing.T) {
		_, _, err := parseFlags([]string{"-harga-nego", "murah"})
		if err == nil {
			t.Fatal("parseFlags returned nil error for non numeric value")
		}
	})

	t.Run("integer MOQ rejects decimal", func(t *testing.T) {
		_, _, err := parseFlags([]string{"-moq-nego", "12.5"})
		if err == nil {
			t.Fatal("parseFlags returned nil error for decimal MOQ")
		}
	})

	t.Run("help", func(t *testing.T) {
		_, _, err := parseFlags([]string{"-h"})
		if !errors.Is(err, flag.ErrHelp) {
			t.Fatalf("err = %v, want flag.ErrHelp", err)
		}
	})
}

func TestRun(t *testing.T) {
	t.Run("text success", func(t *testing.T) {
		var stdout, stderr bytes.Buffer
		code := run(nil, &stdout, &stderr)
		if code != 0 {
			t.Fatalf("code = %d, want 0, stderr = %s", code, stderr.String())
		}
		if stderr.Len() != 0 {
			t.Errorf("stderr = %q, want empty", stderr.String())
		}
		if !strings.Contains(stdout.String(), "Kalkulator Negosiasi Supplier") {
			t.Errorf("stdout missing title: %s", stdout.String())
		}
	})

	t.Run("json success", func(t *testing.T) {
		var stdout, stderr bytes.Buffer
		code := run([]string{"-json"}, &stdout, &stderr)
		if code != 0 {
			t.Fatalf("code = %d, want 0, stderr = %s", code, stderr.String())
		}
		var report Report
		if err := json.Unmarshal(stdout.Bytes(), &report); err != nil {
			t.Fatalf("invalid JSON: %v", err)
		}
		if report.Status != StatusWorthIt {
			t.Errorf("Status = %q, want %q", report.Status, StatusWorthIt)
		}
		if !approx(report.NetMonthlyBenefit, 228_840, 0.01) {
			t.Errorf("NetMonthlyBenefit = %v, want 228840",
				report.NetMonthlyBenefit)
		}
	})

	t.Run("csv success", func(t *testing.T) {
		var stdout, stderr bytes.Buffer
		code := run([]string{"-csv"}, &stdout, &stderr)
		if code != 0 {
			t.Fatalf("code = %d, want 0, stderr = %s", code, stderr.String())
		}
		rows, err := csv.NewReader(&stdout).ReadAll()
		if err != nil {
			t.Fatalf("invalid CSV: %v", err)
		}
		if len(rows) != 2 {
			t.Fatalf("CSV rows = %d, want 2", len(rows))
		}
		if len(rows[0]) != len(rows[1]) {
			t.Errorf("header = %d columns, row = %d columns",
				len(rows[0]), len(rows[1]))
		}
	})

	t.Run("invalid config exits 2", func(t *testing.T) {
		var stdout, stderr bytes.Buffer
		code := run([]string{"-harga-nego", "-5"}, &stdout, &stderr)
		if code != 2 {
			t.Fatalf("code = %d, want 2", code)
		}
		if !strings.Contains(stderr.String(), "error:") {
			t.Errorf("stderr = %q, want error message", stderr.String())
		}
	})

	t.Run("conflicting formats exits 2", func(t *testing.T) {
		var stdout, stderr bytes.Buffer
		code := run([]string{"-json", "-csv"}, &stdout, &stderr)
		if code != 2 {
			t.Fatalf("code = %d, want 2", code)
		}
		if !strings.Contains(stderr.String(), "pilih salah satu") {
			t.Errorf("stderr = %q, want conflict message", stderr.String())
		}
	})

	t.Run("help exits 0", func(t *testing.T) {
		var stdout, stderr bytes.Buffer
		code := run([]string{"-h"}, &stdout, &stderr)
		if code != 0 {
			t.Fatalf("code = %d, want 0", code)
		}
		if !strings.Contains(stdout.String(), "Pemakaian:") {
			t.Errorf("stdout = %q, want usage", stdout.String())
		}
	})
}

func TestWriters(t *testing.T) {
	report, err := Analyze(defaultConfig())
	if err != nil {
		t.Fatalf("Analyze failed: %v", err)
	}

	var text bytes.Buffer
	if err := WriteText(&text, report); err != nil {
		t.Fatalf("WriteText failed: %v", err)
	}
	for _, label := range []string{
		"Perbandingan per unit:",
		"Perbandingan per pesanan:",
		"Dampak bulanan:",
		"Margin nego",
		"Nego layak diambil",
	} {
		if !strings.Contains(text.String(), label) {
			t.Errorf("text output missing %q", label)
		}
	}

	var jsonBuffer bytes.Buffer
	if err := WriteJSON(&jsonBuffer, report); err != nil {
		t.Fatalf("WriteJSON failed: %v", err)
	}
	var decoded Report
	if err := json.Unmarshal(jsonBuffer.Bytes(), &decoded); err != nil {
		t.Fatalf("WriteJSON produced invalid JSON: %v", err)
	}
	if decoded.Config != report.Config {
		t.Errorf("decoded config = %+v, want %+v", decoded.Config, report.Config)
	}

	var csvBuffer bytes.Buffer
	if err := WriteCSV(&csvBuffer, report); err != nil {
		t.Fatalf("WriteCSV failed: %v", err)
	}
	rows, err := csv.NewReader(&csvBuffer).ReadAll()
	if err != nil {
		t.Fatalf("WriteCSV produced invalid CSV: %v", err)
	}
	if len(rows) != 2 {
		t.Fatalf("CSV rows = %d, want 2", len(rows))
	}
	if rows[0][0] != "harga_beli_sekarang" {
		t.Errorf("first header = %q", rows[0][0])
	}
	if rows[0][len(rows[0])-1] != "status" {
		t.Errorf("last header = %q", rows[0][len(rows[0])-1])
	}
	if rows[1][len(rows[1])-1] != StatusWorthIt {
		t.Errorf("status cell = %q, want %q",
			rows[1][len(rows[1])-1], StatusWorthIt)
	}

	for name, output := range map[string]string{
		"text": text.String(),
		"json": jsonBuffer.String(),
		"csv":  csvBuffer.String(),
	} {
		if strings.ContainsAny(output, "\u2013\u2014") {
			t.Errorf("%s output contains en dash or em dash", name)
		}
	}
}

func TestFormatHelpers(t *testing.T) {
	counts := []struct {
		value int64
		want  string
	}{
		{0, "0"},
		{999, "999"},
		{1_000, "1.000"},
		{1_250_000, "1.250.000"},
		{-12_345, "-12.345"},
	}
	for _, tt := range counts {
		if got := FormatCount(tt.value); got != tt.want {
			t.Errorf("FormatCount(%d) = %q, want %q",
				tt.value, got, tt.want)
		}
	}

	rupiahs := []struct {
		value float64
		want  string
	}{
		{0, "Rp 0"},
		{1_499.6, "Rp 1.500"},
		{1_250_000, "Rp 1.250.000"},
		{-2_500, "Rp -2.500"},
	}
	for _, tt := range rupiahs {
		if got := FormatRupiah(tt.value); got != tt.want {
			t.Errorf("FormatRupiah(%v) = %q, want %q",
				tt.value, got, tt.want)
		}
	}

	decimals := []struct {
		value    float64
		decimals int
		want     string
	}{
		{45.333333, 2, "45,33"},
		{8, 1, "8,0"},
		{0.15, 2, "0,15"},
	}
	for _, tt := range decimals {
		if got := FormatDecimal(tt.value, tt.decimals); got != tt.want {
			t.Errorf("FormatDecimal(%v, %d) = %q, want %q",
				tt.value, tt.decimals, got, tt.want)
		}
	}
}
