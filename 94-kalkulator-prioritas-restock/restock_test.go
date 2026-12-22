package main

import (
	"bytes"
	"encoding/csv"
	"encoding/json"
	"errors"
	"flag"
	"math"
	"strconv"
	"strings"
	"testing"
)

func validConfig() Config {
	return Config{
		Budget:       100_000,
		CoverageDays: 7,
		FeePercent:   5,
		SKUs: []SKUConfig{
			{
				Name:       "Produk A",
				BuyPrice:   10_000,
				SellPrice:  15_000,
				DailySales: 1,
				Stock:      0,
				MOQ:        1,
			},
		},
	}
}

func approx(left, right, tolerance float64) bool {
	return math.Abs(left-right) <= tolerance
}

func TestDefaultScenario(t *testing.T) {
	report, err := Analyze(defaultConfig())
	if err != nil {
		t.Fatalf("Analyze default config failed: %v", err)
	}

	if report.CandidateCount != 3 {
		t.Errorf("CandidateCount = %d, want 3", report.CandidateCount)
	}
	if report.OrderedSKUCount != 2 {
		t.Errorf("OrderedSKUCount = %d, want 2", report.OrderedSKUCount)
	}
	if report.TotalNeedUnits != 172 {
		t.Errorf("TotalNeedUnits = %d, want 172", report.TotalNeedUnits)
	}
	if report.TotalTargetUnits != 172 {
		t.Errorf("TotalTargetUnits = %d, want 172", report.TotalTargetUnits)
	}
	if report.TotalOrderedUnits != 125 {
		t.Errorf("TotalOrderedUnits = %d, want 125", report.TotalOrderedUnits)
	}
	if !approx(report.TotalSpent, 2_998_000, 0.01) {
		t.Errorf("TotalSpent = %v, want 2998000", report.TotalSpent)
	}
	if !approx(report.RemainingBudget, 2_000, 0.01) {
		t.Errorf("RemainingBudget = %v, want 2000", report.RemainingBudget)
	}
	if !approx(report.TotalProjectedRevenue, 6_468_000, 0.01) {
		t.Errorf("TotalProjectedRevenue = %v, want 6468000",
			report.TotalProjectedRevenue)
	}
	if !approx(report.TotalProjectedProfit, 2_952_560, 0.01) {
		t.Errorf("TotalProjectedProfit = %v, want 2952560",
			report.TotalProjectedProfit)
	}
	if !approx(report.ProjectedROIPercent, 98.48, 0.01) {
		t.Errorf("ProjectedROIPercent = %v, want 98.48", report.ProjectedROIPercent)
	}
	if report.OverallStatus != OverallPartial {
		t.Errorf("OverallStatus = %q, want %q",
			report.OverallStatus, OverallPartial)
	}
	if !strings.Contains(report.Recommendation, "125 dari 172") {
		t.Errorf("Recommendation = %q, want ordered and need mention",
			report.Recommendation)
	}

	wantStatuses := []string{
		StatusOrderedFull,
		StatusInsufficient,
		StatusOrderedPartial,
		StatusStockEnough,
	}
	wantPriorities := []int{1, 3, 2, 0}
	wantOrdered := []int64{74, 0, 51, 0}
	for index := range report.SKUs {
		item := report.SKUs[index]
		if item.Status != wantStatuses[index] {
			t.Errorf("SKU %d status = %q, want %q",
				index, item.Status, wantStatuses[index])
		}
		if item.Priority != wantPriorities[index] {
			t.Errorf("SKU %d priority = %d, want %d",
				index, item.Priority, wantPriorities[index])
		}
		if item.OrderedQty != wantOrdered[index] {
			t.Errorf("SKU %d ordered = %d, want %d",
				index, item.OrderedQty, wantOrdered[index])
		}
	}
}

func TestAnalyzeCases(t *testing.T) {
	tests := []struct {
		name             string
		config           Config
		wantStatuses     []string
		wantPriorities   []int
		wantOrdered      []int64
		wantTargets      []int64
		wantSpent        float64
		wantRemaining    float64
		wantTotalOrdered int64
		wantOverall      string
	}{
		{
			name: "budget covers all restock needs",
			config: Config{
				Budget:       100_000,
				CoverageDays: 5,
				FeePercent:   0,
				SKUs: []SKUConfig{
					{Name: "A", BuyPrice: 10_000, SellPrice: 15_000,
						DailySales: 1, Stock: 0, MOQ: 2},
				},
			},
			wantStatuses:     []string{StatusOrderedFull},
			wantPriorities:   []int{1},
			wantOrdered:      []int64{5},
			wantTargets:      []int64{5},
			wantSpent:        50_000,
			wantRemaining:    50_000,
			wantTotalOrdered: 5,
			wantOverall:      OverallAllMet,
		},
		{
			name: "MOQ forces over order when need is smaller",
			config: Config{
				Budget:       100_000,
				CoverageDays: 5,
				FeePercent:   0,
				SKUs: []SKUConfig{
					{Name: "A", BuyPrice: 10_000, SellPrice: 15_000,
						DailySales: 1, Stock: 4, MOQ: 10},
				},
			},
			wantStatuses:     []string{StatusOrderedMOQ},
			wantPriorities:   []int{1},
			wantOrdered:      []int64{10},
			wantTargets:      []int64{10},
			wantSpent:        100_000,
			wantRemaining:    0,
			wantTotalOrdered: 10,
			wantOverall:      OverallAllMet,
		},
		{
			name: "budget allows partial order above MOQ",
			config: Config{
				Budget:       55_000,
				CoverageDays: 10,
				FeePercent:   0,
				SKUs: []SKUConfig{
					{Name: "A", BuyPrice: 10_000, SellPrice: 15_000,
						DailySales: 1, Stock: 0, MOQ: 3},
				},
			},
			wantStatuses:     []string{StatusOrderedPartial},
			wantPriorities:   []int{1},
			wantOrdered:      []int64{5},
			wantTargets:      []int64{10},
			wantSpent:        50_000,
			wantRemaining:    5_000,
			wantTotalOrdered: 5,
			wantOverall:      OverallPartial,
		},
		{
			name: "budget below MOQ cost orders nothing",
			config: Config{
				Budget:       25_000,
				CoverageDays: 10,
				FeePercent:   0,
				SKUs: []SKUConfig{
					{Name: "A", BuyPrice: 10_000, SellPrice: 15_000,
						DailySales: 1, Stock: 0, MOQ: 3},
				},
			},
			wantStatuses:     []string{StatusInsufficient},
			wantPriorities:   []int{1},
			wantOrdered:      []int64{0},
			wantTargets:      []int64{10},
			wantSpent:        0,
			wantRemaining:    25_000,
			wantTotalOrdered: 0,
			wantOverall:      OverallNoOrder,
		},
		{
			name: "stock already covers target",
			config: Config{
				Budget:       100_000,
				CoverageDays: 5,
				FeePercent:   0,
				SKUs: []SKUConfig{
					{Name: "A", BuyPrice: 10_000, SellPrice: 15_000,
						DailySales: 1, Stock: 10, MOQ: 5},
				},
			},
			wantStatuses:     []string{StatusStockEnough},
			wantPriorities:   []int{0},
			wantOrdered:      []int64{0},
			wantTargets:      []int64{0},
			wantSpent:        0,
			wantRemaining:    100_000,
			wantTotalOrdered: 0,
			wantOverall:      OverallAllStockEnough,
		},
		{
			name: "negative net margin is not restocked",
			config: Config{
				Budget:       100_000,
				CoverageDays: 5,
				FeePercent:   10,
				SKUs: []SKUConfig{
					{Name: "A", BuyPrice: 10_000, SellPrice: 9_000,
						DailySales: 1, Stock: 0, MOQ: 1},
				},
			},
			wantStatuses:     []string{StatusUnhealthy},
			wantPriorities:   []int{0},
			wantOrdered:      []int64{0},
			wantTargets:      []int64{0},
			wantSpent:        0,
			wantRemaining:    100_000,
			wantTotalOrdered: 0,
			wantOverall:      OverallNoHealthy,
		},
		{
			name: "higher capital turnover gets first priority",
			config: Config{
				Budget:       25_000,
				CoverageDays: 2,
				FeePercent:   0,
				SKUs: []SKUConfig{
					{Name: "Lambat", BuyPrice: 10_000, SellPrice: 11_000,
						DailySales: 1, Stock: 0, MOQ: 1},
					{Name: "Cepat", BuyPrice: 10_000, SellPrice: 20_000,
						DailySales: 1, Stock: 0, MOQ: 1},
				},
			},
			wantStatuses:     []string{StatusInsufficient, StatusOrderedFull},
			wantPriorities:   []int{2, 1},
			wantOrdered:      []int64{0, 2},
			wantTargets:      []int64{2, 2},
			wantSpent:        20_000,
			wantRemaining:    5_000,
			wantTotalOrdered: 2,
			wantOverall:      OverallPartial,
		},
		{
			name: "equal score tie keeps input order",
			config: Config{
				Budget:       20_000,
				CoverageDays: 2,
				FeePercent:   0,
				SKUs: []SKUConfig{
					{Name: "Pertama", BuyPrice: 10_000, SellPrice: 20_000,
						DailySales: 1, Stock: 0, MOQ: 1},
					{Name: "Kedua", BuyPrice: 10_000, SellPrice: 20_000,
						DailySales: 1, Stock: 0, MOQ: 1},
				},
			},
			wantStatuses:     []string{StatusOrderedFull, StatusInsufficient},
			wantPriorities:   []int{1, 2},
			wantOrdered:      []int64{2, 0},
			wantTargets:      []int64{2, 2},
			wantSpent:        20_000,
			wantRemaining:    0,
			wantTotalOrdered: 2,
			wantOverall:      OverallPartial,
		},
		{
			name: "zero budget cannot start any order",
			config: Config{
				Budget:       0,
				CoverageDays: 5,
				FeePercent:   0,
				SKUs: []SKUConfig{
					{Name: "A", BuyPrice: 10_000, SellPrice: 15_000,
						DailySales: 1, Stock: 0, MOQ: 1},
				},
			},
			wantStatuses:     []string{StatusInsufficient},
			wantPriorities:   []int{1},
			wantOrdered:      []int64{0},
			wantTargets:      []int64{5},
			wantSpent:        0,
			wantRemaining:    0,
			wantTotalOrdered: 0,
			wantOverall:      OverallNoOrder,
		},
		{
			name: "fractional daily sales rounds target up",
			config: Config{
				Budget:       100_000,
				CoverageDays: 3,
				FeePercent:   0,
				SKUs: []SKUConfig{
					{Name: "A", BuyPrice: 10_000, SellPrice: 15_000,
						DailySales: 1.5, Stock: 0, MOQ: 1},
				},
			},
			wantStatuses:     []string{StatusOrderedFull},
			wantPriorities:   []int{1},
			wantOrdered:      []int64{5},
			wantTargets:      []int64{5},
			wantSpent:        50_000,
			wantRemaining:    50_000,
			wantTotalOrdered: 5,
			wantOverall:      OverallAllMet,
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			report, err := Analyze(test.config)
			if err != nil {
				t.Fatalf("Analyze failed: %v", err)
			}
			if report.OverallStatus != test.wantOverall {
				t.Errorf("OverallStatus = %q, want %q",
					report.OverallStatus, test.wantOverall)
			}
			if !approx(report.TotalSpent, test.wantSpent, 0.01) {
				t.Errorf("TotalSpent = %v, want %v",
					report.TotalSpent, test.wantSpent)
			}
			if !approx(report.RemainingBudget, test.wantRemaining, 0.01) {
				t.Errorf("RemainingBudget = %v, want %v",
					report.RemainingBudget, test.wantRemaining)
			}
			if report.TotalOrderedUnits != test.wantTotalOrdered {
				t.Errorf("TotalOrderedUnits = %d, want %d",
					report.TotalOrderedUnits, test.wantTotalOrdered)
			}
			for index := range report.SKUs {
				item := report.SKUs[index]
				if item.Status != test.wantStatuses[index] {
					t.Errorf("SKU %d status = %q, want %q",
						index, item.Status, test.wantStatuses[index])
				}
				if item.Priority != test.wantPriorities[index] {
					t.Errorf("SKU %d priority = %d, want %d",
						index, item.Priority, test.wantPriorities[index])
				}
				if item.OrderedQty != test.wantOrdered[index] {
					t.Errorf("SKU %d ordered = %d, want %d",
						index, item.OrderedQty, test.wantOrdered[index])
				}
				if item.OrderTarget != test.wantTargets[index] {
					t.Errorf("SKU %d order target = %d, want %d",
						index, item.OrderTarget, test.wantTargets[index])
				}
			}
		})
	}
}

func TestValidateInvalid(t *testing.T) {
	tests := []struct {
		name   string
		config Config
	}{
		{
			name: "negative budget",
			config: Config{
				Budget: -1, CoverageDays: 7, FeePercent: 5,
				SKUs: validConfig().SKUs,
			},
		},
		{
			name: "NaN budget",
			config: Config{
				Budget: math.NaN(), CoverageDays: 7, FeePercent: 5,
				SKUs: validConfig().SKUs,
			},
		},
		{
			name: "budget too large",
			config: Config{
				Budget: maxBudget + 1, CoverageDays: 7, FeePercent: 5,
				SKUs: validConfig().SKUs,
			},
		},
		{
			name: "zero coverage days",
			config: Config{
				Budget: 100_000, CoverageDays: 0, FeePercent: 5,
				SKUs: validConfig().SKUs,
			},
		},
		{
			name: "coverage days too large",
			config: Config{
				Budget: 100_000, CoverageDays: 366, FeePercent: 5,
				SKUs: validConfig().SKUs,
			},
		},
		{
			name: "negative fee percent",
			config: Config{
				Budget: 100_000, CoverageDays: 7, FeePercent: -1,
				SKUs: validConfig().SKUs,
			},
		},
		{
			name: "fee percent over 100",
			config: Config{
				Budget: 100_000, CoverageDays: 7, FeePercent: 101,
				SKUs: validConfig().SKUs,
			},
		},
		{
			name: "no SKU",
			config: Config{
				Budget: 100_000, CoverageDays: 7, FeePercent: 5,
			},
		},
		{
			name: "empty SKU name",
			config: Config{
				Budget: 100_000, CoverageDays: 7, FeePercent: 5,
				SKUs: []SKUConfig{{Name: "  ", BuyPrice: 10_000,
					SellPrice: 15_000, DailySales: 1, MOQ: 1}},
			},
		},
		{
			name: "SKU name too long",
			config: Config{
				Budget: 100_000, CoverageDays: 7, FeePercent: 5,
				SKUs: []SKUConfig{{Name: strings.Repeat("a", 61),
					BuyPrice: 10_000, SellPrice: 15_000,
					DailySales: 1, MOQ: 1}},
			},
		},
		{
			name: "duplicate SKU name case insensitive",
			config: Config{
				Budget: 100_000, CoverageDays: 7, FeePercent: 5,
				SKUs: []SKUConfig{
					{Name: "Kaos", BuyPrice: 10_000, SellPrice: 15_000,
						DailySales: 1, MOQ: 1},
					{Name: "kaos", BuyPrice: 10_000, SellPrice: 15_000,
						DailySales: 1, MOQ: 1},
				},
			},
		},
		{
			name: "zero buy price",
			config: Config{
				Budget: 100_000, CoverageDays: 7, FeePercent: 5,
				SKUs: []SKUConfig{{Name: "A", BuyPrice: 0,
					SellPrice: 15_000, DailySales: 1, MOQ: 1}},
			},
		},
		{
			name: "zero sell price",
			config: Config{
				Budget: 100_000, CoverageDays: 7, FeePercent: 5,
				SKUs: []SKUConfig{{Name: "A", BuyPrice: 10_000,
					SellPrice: 0, DailySales: 1, MOQ: 1}},
			},
		},
		{
			name: "zero daily sales",
			config: Config{
				Budget: 100_000, CoverageDays: 7, FeePercent: 5,
				SKUs: []SKUConfig{{Name: "A", BuyPrice: 10_000,
					SellPrice: 15_000, DailySales: 0, MOQ: 1}},
			},
		},
		{
			name: "negative stock",
			config: Config{
				Budget: 100_000, CoverageDays: 7, FeePercent: 5,
				SKUs: []SKUConfig{{Name: "A", BuyPrice: 10_000,
					SellPrice: 15_000, DailySales: 1, Stock: -1, MOQ: 1}},
			},
		},
		{
			name: "zero MOQ",
			config: Config{
				Budget: 100_000, CoverageDays: 7, FeePercent: 5,
				SKUs: []SKUConfig{{Name: "A", BuyPrice: 10_000,
					SellPrice: 15_000, DailySales: 1, MOQ: 0}},
			},
		},
		{
			name: "MOQ too large",
			config: Config{
				Budget: 100_000, CoverageDays: 7, FeePercent: 5,
				SKUs: []SKUConfig{{Name: "A", BuyPrice: 10_000,
					SellPrice: 15_000, DailySales: 1, MOQ: maxMOQ + 1}},
			},
		},
		{
			name: "too many SKUs",
			config: Config{
				Budget: 100_000, CoverageDays: 7, FeePercent: 5,
				SKUs: func() []SKUConfig {
					items := make([]SKUConfig, 0, maxSKUs+1)
					for index := 0; index < maxSKUs+1; index++ {
						items = append(items, SKUConfig{
							Name:       "SKU " + strconv.Itoa(index+1),
							BuyPrice:   10_000,
							SellPrice:  15_000,
							DailySales: 1,
							MOQ:        1,
						})
					}
					return items
				}(),
			},
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			if _, err := Analyze(test.config); err == nil {
				t.Fatalf("Analyze expected error for %s", test.name)
			}
		})
	}
}

func TestParseSKUSpec(t *testing.T) {
	tests := []struct {
		name      string
		input     string
		want      SKUConfig
		wantError bool
	}{
		{
			name:  "valid with spaces",
			input: " Kaos Polos : 35000 : 75000 : 6 : 10 : 12 ",
			want: SKUConfig{
				Name: "Kaos Polos", BuyPrice: 35_000, SellPrice: 75_000,
				DailySales: 6, Stock: 10, MOQ: 12,
			},
		},
		{
			name:  "valid decimal sales and price",
			input: "Topi:20000.5:45000:2.5:4:6",
			want: SKUConfig{
				Name: "Topi", BuyPrice: 20_000.5, SellPrice: 45_000,
				DailySales: 2.5, Stock: 4, MOQ: 6,
			},
		},
		{
			name:      "too few fields",
			input:     "Kaos:35000:75000:6:10",
			wantError: true,
		},
		{
			name:      "too many fields",
			input:     "Kaos:Jaket:35000:75000:6:10:12",
			wantError: true,
		},
		{
			name:      "empty name",
			input:     ":35000:75000:6:10:12",
			wantError: true,
		},
		{
			name:      "non numeric buy price",
			input:     "Kaos:abc:75000:6:10:12",
			wantError: true,
		},
		{
			name:      "non numeric sell price",
			input:     "Kaos:35000:abc:6:10:12",
			wantError: true,
		},
		{
			name:      "non numeric daily sales",
			input:     "Kaos:35000:75000:abc:10:12",
			wantError: true,
		},
		{
			name:      "non integer stock",
			input:     "Kaos:35000:75000:6:1.5:12",
			wantError: true,
		},
		{
			name:      "non integer MOQ",
			input:     "Kaos:35000:75000:6:10:3.5",
			wantError: true,
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			got, err := parseSKUSpec(test.input)
			if test.wantError {
				if err == nil {
					t.Fatalf("parseSKUSpec expected error, got %+v", got)
				}
				return
			}
			if err != nil {
				t.Fatalf("parseSKUSpec unexpected error: %v", err)
			}
			if got != test.want {
				t.Errorf("parseSKUSpec = %+v, want %+v", got, test.want)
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
		if config.Budget != 3_000_000 || config.CoverageDays != 14 ||
			config.FeePercent != 8 {
			t.Errorf("unexpected default config: %+v", config)
		}
		if len(config.SKUs) != 4 {
			t.Errorf("default SKU count = %d, want 4", len(config.SKUs))
		}
	})

	t.Run("custom flags and replacement SKUs", func(t *testing.T) {
		args := []string{
			"-modal", "500000",
			"-hari", "9",
			"-biaya-persen", "4.5",
			"-sku", "A:10000:15000:2:1:3",
			"-sku", "B:20000:30000:1:0:2",
			"-json",
		}
		config, format, err := parseFlags(args)
		if err != nil {
			t.Fatalf("parseFlags failed: %v", err)
		}
		if format != "json" {
			t.Errorf("format = %q, want json", format)
		}
		if config.Budget != 500_000 || config.CoverageDays != 9 ||
			config.FeePercent != 4.5 {
			t.Errorf("unexpected config values: %+v", config)
		}
		if len(config.SKUs) != 2 {
			t.Fatalf("SKU count = %d, want 2", len(config.SKUs))
		}
		if config.SKUs[0].Name != "A" || config.SKUs[1].Name != "B" {
			t.Errorf("SKUs were not replaced in order: %+v", config.SKUs)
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
		if err == nil {
			t.Fatal("expected conflict error")
		}
	})

	t.Run("unknown positional argument", func(t *testing.T) {
		_, _, err := parseFlags([]string{"extra"})
		if err == nil {
			t.Fatal("expected positional argument error")
		}
	})

	t.Run("invalid SKU flag", func(t *testing.T) {
		_, _, err := parseFlags([]string{"-sku", "rusak"})
		if err == nil {
			t.Fatal("expected SKU parse error")
		}
	})

	t.Run("help flag", func(t *testing.T) {
		_, _, err := parseFlags([]string{"-h"})
		if !errors.Is(err, flag.ErrHelp) {
			t.Fatalf("expected flag.ErrHelp, got %v", err)
		}
	})
}

func TestFormatting(t *testing.T) {
	if got := FormatCount(1_250_000); got != "1.250.000" {
		t.Errorf("FormatCount = %q, want 1.250.000", got)
	}
	if got := FormatCount(-12_345); got != "-12.345" {
		t.Errorf("FormatCount negative = %q, want -12.345", got)
	}
	if got := FormatRupiah(2_998_000); got != "Rp 2.998.000" {
		t.Errorf("FormatRupiah = %q, want Rp 2.998.000", got)
	}
	if got := FormatRupiah(1500.4); got != "Rp 1.500" {
		t.Errorf("FormatRupiah rounding = %q, want Rp 1.500", got)
	}
	if got := FormatDecimal(98.484, 2); got != "98,48" {
		t.Errorf("FormatDecimal = %q, want 98,48", got)
	}
	if got := FormatDecimal(12.5, 1); got != "12,5" {
		t.Errorf("FormatDecimal = %q, want 12,5", got)
	}
}

func TestOutputWriters(t *testing.T) {
	report, err := Analyze(defaultConfig())
	if err != nil {
		t.Fatalf("Analyze failed: %v", err)
	}

	t.Run("text", func(t *testing.T) {
		var buffer bytes.Buffer
		if err := WriteText(&buffer, report); err != nil {
			t.Fatalf("WriteText failed: %v", err)
		}
		output := buffer.String()
		checks := []string{
			"Kalkulator Prioritas Restock",
			"Kaos Polos",
			"Rp 2.998.000",
			"Restock sebagian terdanai",
			"125 dari 172 unit",
			"Dipesan penuh",
			"Dipesan sebagian",
			"Modal tidak cukup untuk MOQ",
		}
		for _, check := range checks {
			if !strings.Contains(output, check) {
				t.Errorf("text output missing %q", check)
			}
		}
		if strings.ContainsAny(output, "\u2014\u2013") {
			t.Error("text output contains em dash or en dash")
		}
	})

	t.Run("json", func(t *testing.T) {
		var buffer bytes.Buffer
		if err := WriteJSON(&buffer, report); err != nil {
			t.Fatalf("WriteJSON failed: %v", err)
		}
		var decoded Report
		if err := json.Unmarshal(buffer.Bytes(), &decoded); err != nil {
			t.Fatalf("JSON unmarshal failed: %v", err)
		}
		if decoded.Config.Budget != 3_000_000 {
			t.Errorf("decoded budget = %v, want 3000000", decoded.Config.Budget)
		}
		if len(decoded.SKUs) != 4 {
			t.Errorf("decoded SKU count = %d, want 4", len(decoded.SKUs))
		}
		if decoded.OverallStatus != OverallPartial {
			t.Errorf("decoded status = %q, want %q",
				decoded.OverallStatus, OverallPartial)
		}
		if decoded.TotalOrderedUnits != 125 {
			t.Errorf("decoded total ordered = %d, want 125",
				decoded.TotalOrderedUnits)
		}
	})

	t.Run("csv", func(t *testing.T) {
		var buffer bytes.Buffer
		if err := WriteCSV(&buffer, report); err != nil {
			t.Fatalf("WriteCSV failed: %v", err)
		}
		rows, err := csv.NewReader(&buffer).ReadAll()
		if err != nil {
			t.Fatalf("CSV parse failed: %v", err)
		}
		if len(rows) != 6 {
			t.Fatalf("CSV row count = %d, want 6", len(rows))
		}
		for index, row := range rows {
			if len(row) != 18 {
				t.Errorf("CSV row %d columns = %d, want 18", index, len(row))
			}
		}
		summary := rows[1]
		if summary[0] != "ringkasan" || summary[13] != "125" ||
			summary[14] != "2998000.00" || summary[15] != "2000.00" {
			t.Errorf("unexpected summary row: %v", summary)
		}
		if rows[2][1] != "Kaos Polos" || rows[2][12] != "1" ||
			rows[2][17] != StatusOrderedFull {
			t.Errorf("unexpected first SKU row: %v", rows[2])
		}
	})
}

func TestRun(t *testing.T) {
	t.Run("default text output", func(t *testing.T) {
		var stdout, stderr bytes.Buffer
		code := run(nil, &stdout, &stderr)
		if code != 0 {
			t.Fatalf("exit code = %d, want 0, stderr: %s", code, stderr.String())
		}
		if !strings.Contains(stdout.String(), "Kalkulator Prioritas Restock") {
			t.Error("stdout missing title")
		}
		if stderr.Len() != 0 {
			t.Errorf("stderr not empty: %s", stderr.String())
		}
	})

	t.Run("invalid input exits with code 2", func(t *testing.T) {
		var stdout, stderr bytes.Buffer
		code := run([]string{"-modal", "-5"}, &stdout, &stderr)
		if code != 2 {
			t.Fatalf("exit code = %d, want 2", code)
		}
		if stdout.Len() != 0 {
			t.Errorf("stdout should be empty, got: %s", stdout.String())
		}
		if !strings.Contains(stderr.String(), "error:") {
			t.Errorf("stderr missing error prefix: %s", stderr.String())
		}
	})

	t.Run("json output", func(t *testing.T) {
		var stdout, stderr bytes.Buffer
		code := run([]string{"-json"}, &stdout, &stderr)
		if code != 0 {
			t.Fatalf("exit code = %d, want 0, stderr: %s", code, stderr.String())
		}
		var decoded Report
		if err := json.Unmarshal(stdout.Bytes(), &decoded); err != nil {
			t.Fatalf("JSON output invalid: %v", err)
		}
	})

	t.Run("csv output", func(t *testing.T) {
		var stdout, stderr bytes.Buffer
		code := run([]string{"-csv"}, &stdout, &stderr)
		if code != 0 {
			t.Fatalf("exit code = %d, want 0, stderr: %s", code, stderr.String())
		}
		rows, err := csv.NewReader(&stdout).ReadAll()
		if err != nil {
			t.Fatalf("CSV output invalid: %v", err)
		}
		if len(rows) != 6 {
			t.Errorf("CSV rows = %d, want 6", len(rows))
		}
	})

	t.Run("help exits with code 0", func(t *testing.T) {
		var stdout, stderr bytes.Buffer
		code := run([]string{"-h"}, &stdout, &stderr)
		if code != 0 {
			t.Fatalf("exit code = %d, want 0", code)
		}
		if !strings.Contains(stdout.String(), "Pemakaian:") {
			t.Error("usage missing from stdout")
		}
		if stderr.Len() != 0 {
			t.Errorf("stderr not empty: %s", stderr.String())
		}
	})

	t.Run("format conflict exits with code 2", func(t *testing.T) {
		var stdout, stderr bytes.Buffer
		code := run([]string{"-json", "-csv"}, &stdout, &stderr)
		if code != 2 {
			t.Fatalf("exit code = %d, want 2", code)
		}
		if !strings.Contains(stderr.String(), "pilih salah satu") {
			t.Errorf("stderr missing conflict message: %s", stderr.String())
		}
	})
}

func TestNoDashesInSourceOutput(t *testing.T) {
	report, err := Analyze(defaultConfig())
	if err != nil {
		t.Fatalf("Analyze failed: %v", err)
	}
	var text, jsonBuffer, csvBuffer bytes.Buffer
	if err := WriteText(&text, report); err != nil {
		t.Fatalf("WriteText failed: %v", err)
	}
	if err := WriteJSON(&jsonBuffer, report); err != nil {
		t.Fatalf("WriteJSON failed: %v", err)
	}
	if err := WriteCSV(&csvBuffer, report); err != nil {
		t.Fatalf("WriteCSV failed: %v", err)
	}
	for label, output := range map[string]string{
		"text": text.String(),
		"json": jsonBuffer.String(),
		"csv":  csvBuffer.String(),
	} {
		if strings.ContainsAny(output, "\u2014\u2013") {
			t.Errorf("%s output contains em dash or en dash", label)
		}
	}
}
