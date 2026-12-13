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

func TestAnalyzeDefault(t *testing.T) {
	report, err := Analyze(defaultConfig())
	if err != nil {
		t.Fatalf("Analyze() error = %v", err)
	}

	if report.DamageCostPerIncident != 108000 {
		t.Errorf("DamageCostPerIncident = %d, want 108000",
			report.DamageCostPerIncident)
	}
	if report.OptionA.EffectiveCostPerOrder != 6660 {
		t.Errorf("OptionA.EffectiveCostPerOrder = %d, want 6660",
			report.OptionA.EffectiveCostPerOrder)
	}
	if report.OptionB.EffectiveCostPerOrder != 4496 {
		t.Errorf("OptionB.EffectiveCostPerOrder = %d, want 4496",
			report.OptionB.EffectiveCostPerOrder)
	}
	if report.CheaperOption != OptionB {
		t.Errorf("CheaperOption = %q, want %q", report.CheaperOption, OptionB)
	}
	if report.SavingsPerOrder != 2164 {
		t.Errorf("SavingsPerOrder = %d, want 2164", report.SavingsPerOrder)
	}
	if report.SavingsMonthly != 2596800 {
		t.Errorf("SavingsMonthly = %d, want 2596800", report.SavingsMonthly)
	}
	if report.SavingsAnnual != 31161600 {
		t.Errorf("SavingsAnnual = %d, want 31161600", report.SavingsAnnual)
	}
	if report.OptionA.MonthlyTotal != 7992000 {
		t.Errorf("OptionA.MonthlyTotal = %d, want 7992000",
			report.OptionA.MonthlyTotal)
	}
	if report.OptionB.MonthlyTotal != 5395200 {
		t.Errorf("OptionB.MonthlyTotal = %d, want 5395200",
			report.OptionB.MonthlyTotal)
	}
	if report.OptionB.AnnualTotal != 64742400 {
		t.Errorf("OptionB.AnnualTotal = %d, want 64742400",
			report.OptionB.AnnualTotal)
	}
	if report.MaxMaterialCost != 4500 {
		t.Errorf("MaxMaterialCost = %d, want 4500", report.MaxMaterialCost)
	}
	if report.MaterialHeadroom != 1300 {
		t.Errorf("MaterialHeadroom = %d, want 1300", report.MaterialHeadroom)
	}
	if !report.BreakEvenValid {
		t.Error("BreakEvenValid = false, want true")
	}
	if math.Abs(report.BreakEvenDamageRatePct-2.4962963) > 0.0001 {
		t.Errorf("BreakEvenDamageRatePct = %v, want 2.4962963",
			report.BreakEvenDamageRatePct)
	}
	if math.Abs(report.DamageReductionPct-73.3333333) > 0.0001 {
		t.Errorf("DamageReductionPct = %v, want 73.3333333",
			report.DamageReductionPct)
	}
	if math.Abs(report.MonthlyIncidentsA-54) > 0.0001 {
		t.Errorf("MonthlyIncidentsA = %v, want 54", report.MonthlyIncidentsA)
	}
	if math.Abs(report.MonthlyIncidentsB-14.4) > 0.0001 {
		t.Errorf("MonthlyIncidentsB = %v, want 14.4", report.MonthlyIncidentsB)
	}
	if !strings.Contains(report.Verdict, "Kemasan B lebih murah") {
		t.Errorf("Verdict = %q, want it to mention Kemasan B", report.Verdict)
	}
}

func TestAnalyzeCases(t *testing.T) {
	tests := []struct {
		name            string
		mutate          func(*Config)
		wantCheaper     string
		wantSavings     int64
		wantMonthly     int64
		wantBreakEven   float64
		wantBreakEvenOK bool
		wantVerdictPart string
	}{
		{
			name:            "kemasan B mahal sehingga A lebih murah",
			mutate:          func(c *Config) { c.MaterialB = 9000 },
			wantCheaper:     OptionA,
			wantSavings:     3636,
			wantMonthly:     4363200,
			wantBreakEven:   7.8666667,
			wantBreakEvenOK: true,
			wantVerdictPart: "Kemasan A masih lebih murah",
		},
		{
			name: "kedua kemasan identik",
			mutate: func(c *Config) {
				c.MaterialB = 1800
				c.DamageRateB = 4.5
			},
			wantCheaper:     OptionTie,
			wantSavings:     0,
			wantMonthly:     0,
			wantBreakEven:   0,
			wantBreakEvenOK: false,
			wantVerdictPart: "biaya per pesanan yang sama",
		},
		{
			name: "tanpa kerusakan pada kedua kemasan",
			mutate: func(c *Config) {
				c.DamageRateA = 0
				c.DamageRateB = 0
			},
			wantCheaper:     OptionA,
			wantSavings:     1400,
			wantMonthly:     1680000,
			wantBreakEven:   1.2962963,
			wantBreakEvenOK: true,
			wantVerdictPart: "Kemasan A masih lebih murah",
		},
		{
			name: "kemasan B lebih murah dan lebih aman",
			mutate: func(c *Config) {
				c.MaterialB = 1200
				c.DamageRateB = 0.5
			},
			wantCheaper:     OptionB,
			wantSavings:     4920,
			wantMonthly:     5904000,
			wantBreakEven:   -0.0555556,
			wantBreakEvenOK: false,
			wantVerdictPart: "unggul di semua sisi",
		},
		{
			name: "kemasan terpilih melebihi target harga",
			mutate: func(c *Config) {
				c.SellingPrice = 50000
			},
			wantCheaper:     OptionB,
			wantSavings:     2164,
			wantMonthly:     2596800,
			wantBreakEven:   2.4962963,
			wantBreakEvenOK: true,
			wantVerdictPart: "melebihi batas",
		},
		{
			name: "semua pesanan rusak",
			mutate: func(c *Config) {
				c.DamageRateA = 100
				c.DamageRateB = 100
			},
			wantCheaper:     OptionA,
			wantSavings:     1400,
			wantMonthly:     1680000,
			wantBreakEven:   101.2962963,
			wantBreakEvenOK: false,
			wantVerdictPart: "Sisa ruang",
		},
		{
			name:            "volume pesanan kecil",
			mutate:          func(c *Config) { c.OrdersPerMonth = 50 },
			wantCheaper:     OptionB,
			wantSavings:     2164,
			wantMonthly:     108200,
			wantBreakEven:   2.4962963,
			wantBreakEvenOK: true,
			wantVerdictPart: "Kemasan B lebih murah",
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
			if report.CheaperOption != tt.wantCheaper {
				t.Errorf("CheaperOption = %q, want %q", report.CheaperOption,
					tt.wantCheaper)
			}
			if report.SavingsPerOrder != tt.wantSavings {
				t.Errorf("SavingsPerOrder = %d, want %d", report.SavingsPerOrder,
					tt.wantSavings)
			}
			if report.SavingsMonthly != tt.wantMonthly {
				t.Errorf("SavingsMonthly = %d, want %d", report.SavingsMonthly,
					tt.wantMonthly)
			}
			if math.Abs(report.BreakEvenDamageRatePct-tt.wantBreakEven) > 0.0001 {
				t.Errorf("BreakEvenDamageRatePct = %v, want %v",
					report.BreakEvenDamageRatePct, tt.wantBreakEven)
			}
			if report.BreakEvenValid != tt.wantBreakEvenOK {
				t.Errorf("BreakEvenValid = %v, want %v", report.BreakEvenValid,
					tt.wantBreakEvenOK)
			}
			if !strings.Contains(report.Verdict, tt.wantVerdictPart) {
				t.Errorf("Verdict = %q, want it to contain %q", report.Verdict,
					tt.wantVerdictPart)
			}
		})
	}
}

func TestValidateRejectsInvalid(t *testing.T) {
	tests := []struct {
		name    string
		mutate  func(*Config)
		wantErr string
	}{
		{"pesanan nol", func(c *Config) { c.OrdersPerMonth = 0 }, "pesanan per bulan"},
		{"pesanan negatif", func(c *Config) { c.OrdersPerMonth = -5 }, "pesanan per bulan"},
		{"pesanan terlalu besar", func(c *Config) { c.OrdersPerMonth = 10000001 }, "pesanan per bulan"},
		{"harga jual nol", func(c *Config) { c.SellingPrice = 0 }, "harga jual"},
		{"hpp nol", func(c *Config) { c.ProductCost = 0 }, "hpp"},
		{"ongkir nol", func(c *Config) { c.ShippingCost = 0 }, "ongkir"},
		{"admin rusak negatif", func(c *Config) { c.DamageAdminCost = -1 }, "biaya admin"},
		{"kemasan A nol", func(c *Config) { c.MaterialA = 0 }, "kemasan A"},
		{"rusak A negatif", func(c *Config) { c.DamageRateA = -0.1 }, "tingkat rusak kemasan A"},
		{"rusak A lebih dari 100", func(c *Config) { c.DamageRateA = 101 }, "tingkat rusak kemasan A"},
		{"rusak A NaN", func(c *Config) { c.DamageRateA = math.NaN() }, "tingkat rusak kemasan A"},
		{"kemasan B nol", func(c *Config) { c.MaterialB = 0 }, "kemasan B"},
		{"rusak B lebih dari 100", func(c *Config) { c.DamageRateB = 100.5 }, "tingkat rusak kemasan B"},
		{"target nol", func(c *Config) { c.TargetPackagingPct = 0 }, "target biaya kemasan"},
		{"target lebih dari 100", func(c *Config) { c.TargetPackagingPct = 101 }, "target biaya kemasan"},
		{"total biaya kerusakan terlalu besar", func(c *Config) {
			c.ProductCost = maxMoney
			c.ShippingCost = maxMoney
		}, "total biaya kerusakan"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			config := defaultConfig()
			tt.mutate(&config)
			_, err := Analyze(config)
			if err == nil {
				t.Fatal("Analyze() error = nil, want an error")
			}
			if !strings.Contains(err.Error(), tt.wantErr) {
				t.Errorf("error = %q, want it to contain %q", err.Error(),
					tt.wantErr)
			}
		})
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
	text := buffer.String()
	for _, part := range []string{
		"Kalkulator Biaya Kemasan",
		"Kemasan lebih murah             : Kemasan B",
		"Rp 5.395.200 per bulan",
		"Hemat per tahun",
		"Rp 31.161.600",
		"Titik impas tingkat rusak A",
		"Kesimpulan",
	} {
		if !strings.Contains(text, part) {
			t.Errorf("text output does not contain %q", part)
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

	var decoded Report
	if err := json.Unmarshal(buffer.Bytes(), &decoded); err != nil {
		t.Fatalf("json.Unmarshal() error = %v", err)
	}
	if decoded.CheaperOption != OptionB {
		t.Errorf("CheaperOption = %q, want %q", decoded.CheaperOption, OptionB)
	}
	if decoded.OptionB.EffectiveCostPerOrder != 4496 {
		t.Errorf("OptionB.EffectiveCostPerOrder = %d, want 4496",
			decoded.OptionB.EffectiveCostPerOrder)
	}
	if decoded.Config.OrdersPerMonth != 1200 {
		t.Errorf("OrdersPerMonth = %d, want 1200", decoded.Config.OrdersPerMonth)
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
		t.Fatalf("ReadAll() error = %v", err)
	}
	if len(rows) != 36 {
		t.Fatalf("rows = %d, want 36", len(rows))
	}

	values := make(map[string]string)
	for _, row := range rows[1:] {
		if len(row) != 2 {
			t.Fatalf("row = %v, want 2 columns", row)
		}
		values[row[0]] = row[1]
	}
	if values["kemasan_lebih_murah"] != OptionB {
		t.Errorf("kemasan_lebih_murah = %q, want %q",
			values["kemasan_lebih_murah"], OptionB)
	}
	if values["kemasan_b_total"] != "4496" {
		t.Errorf("kemasan_b_total = %q, want 4496", values["kemasan_b_total"])
	}
	if values["hemat_per_tahun"] != "31161600" {
		t.Errorf("hemat_per_tahun = %q, want 31161600",
			values["hemat_per_tahun"])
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
		t.Errorf("config = %+v, want default", config)
	}

	config, format, err = parseFlags([]string{
		"-pesanan", "2500",
		"-harga-jual", "200000",
		"-rusak-a", "6.5",
		"-kemasan-b", "4500",
		"-json",
	})
	if err != nil {
		t.Fatalf("parseFlags() error = %v", err)
	}
	if format != "json" {
		t.Errorf("format = %q, want json", format)
	}
	if config.OrdersPerMonth != 2500 || config.SellingPrice != 200000 ||
		config.DamageRateA != 6.5 || config.MaterialB != 4500 {
		t.Errorf("config = %+v, want parsed values", config)
	}

	if _, format, err = parseFlags([]string{"-csv"}); err != nil {
		t.Fatalf("parseFlags(-csv) error = %v", err)
	} else if format != "csv" {
		t.Errorf("format = %q, want csv", format)
	}

	_, _, err = parseFlags([]string{"-json", "-csv"})
	if err == nil || !strings.Contains(err.Error(), "pilih salah satu") {
		t.Errorf("parseFlags(-json -csv) error = %v, want pilih salah satu", err)
	}

	_, _, err = parseFlags([]string{"-tidak-ada"})
	if err == nil {
		t.Error("parseFlags(unknown flag) error = nil, want an error")
	}

	_, _, err = parseFlags([]string{"tambahan"})
	if err == nil || !strings.Contains(err.Error(), "argumen tidak dikenal") {
		t.Errorf("parseFlags(extra arg) error = %v, want argumen tidak dikenal", err)
	}

	_, _, err = parseFlags([]string{"-h"})
	if !errors.Is(err, flag.ErrHelp) {
		t.Errorf("parseFlags(-h) error = %v, want flag.ErrHelp", err)
	}
}

func TestRun(t *testing.T) {
	tests := []struct {
		name     string
		args     []string
		wantCode int
		wantOut  string
		wantErr  string
	}{
		{
			name:     "input valid",
			args:     nil,
			wantCode: 0,
			wantOut:  "Kalkulator Biaya Kemasan",
		},
		{
			name:     "output json",
			args:     []string{"-json"},
			wantCode: 0,
			wantOut:  "\"cheaper_option\"",
		},
		{
			name:     "input tidak valid",
			args:     []string{"-pesanan", "0"},
			wantCode: 2,
			wantErr:  "error: pesanan per bulan",
		},
		{
			name:     "bantuan",
			args:     []string{"-h"},
			wantCode: 0,
			wantOut:  "Pemakaian",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			var stdout, stderr bytes.Buffer
			code := run(tt.args, &stdout, &stderr)
			if code != tt.wantCode {
				t.Errorf("code = %d, want %d", code, tt.wantCode)
			}
			if tt.wantOut != "" && !strings.Contains(stdout.String(), tt.wantOut) {
				t.Errorf("stdout = %q, want it to contain %q", stdout.String(),
					tt.wantOut)
			}
			if tt.wantErr != "" && !strings.Contains(stderr.String(), tt.wantErr) {
				t.Errorf("stderr = %q, want it to contain %q", stderr.String(),
					tt.wantErr)
			}
		})
	}
}

func TestFormatHelpers(t *testing.T) {
	if got := FormatRupiah(150000); got != "Rp 150.000" {
		t.Errorf("FormatRupiah(150000) = %q, want Rp 150.000", got)
	}
	if got := FormatRupiah(-2500); got != "-Rp 2.500" {
		t.Errorf("FormatRupiah(-2500) = %q, want -Rp 2.500", got)
	}
	if got := FormatCount(1200); got != "1.200" {
		t.Errorf("FormatCount(1200) = %q, want 1.200", got)
	}
	if got := FormatDecimal(4.5, 1); got != "4,5" {
		t.Errorf("FormatDecimal(4.5, 1) = %q, want 4,5", got)
	}
	if got := FormatPercent(2.4962963); got != "2,50%" {
		t.Errorf("FormatPercent(2.4962963) = %q, want 2,50%%", got)
	}
}
