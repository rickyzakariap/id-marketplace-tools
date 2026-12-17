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

	if report.CapitalPerUnit != 62500 {
		t.Errorf("CapitalPerUnit = %d, want 62500", report.CapitalPerUnit)
	}
	if report.TiedCapital != 1125000 {
		t.Errorf("TiedCapital = %d, want 1125000", report.TiedCapital)
	}
	if report.ClaimSought != 1080000 {
		t.Errorf("ClaimSought = %d, want 1080000", report.ClaimSought)
	}
	if report.ClaimCost != 174000 {
		t.Errorf("ClaimCost = %d, want 174000", report.ClaimCost)
	}
	if report.ExpectedClaim != 864000 {
		t.Errorf("ExpectedClaim = %d, want 864000", report.ExpectedClaim)
	}
	if report.ClaimNet != 690000 {
		t.Errorf("ClaimNet = %d, want 690000", report.ClaimNet)
	}
	if report.SellAsDefect != 630000 {
		t.Errorf("SellAsDefect = %d, want 630000", report.SellAsDefect)
	}
	if report.BestOption != OptionClaim {
		t.Errorf("BestOption = %q, want %q", report.BestOption, OptionClaim)
	}
	if report.BestRecovery != 690000 {
		t.Errorf("BestRecovery = %d, want 690000", report.BestRecovery)
	}
	if report.MonthlyLoss != 435000 {
		t.Errorf("MonthlyLoss = %d, want 435000", report.MonthlyLoss)
	}
	if report.AnnualLoss != 5220000 {
		t.Errorf("AnnualLoss = %d, want 5220000", report.AnnualLoss)
	}
	if math.Abs(report.DefectRatePct-3.6) > 0.0001 {
		t.Errorf("DefectRatePct = %v, want 3.6", report.DefectRatePct)
	}
	if math.Abs(report.LossPerUnit-24166.6667) > 0.0001 {
		t.Errorf("LossPerUnit = %v, want 24166.6667", report.LossPerUnit)
	}
	if math.Abs(report.RecoveryRatioPct-61.3333333) > 0.0001 {
		t.Errorf("RecoveryRatioPct = %v, want 61.3333333",
			report.RecoveryRatioPct)
	}
	if math.Abs(report.BreakEvenSellPct-74.4444444) > 0.0001 {
		t.Errorf("BreakEvenSellPct = %v, want 74.4444444",
			report.BreakEvenSellPct)
	}
	if math.Abs(report.BreakEvenDiscardPct-16.1111111) > 0.0001 {
		t.Errorf("BreakEvenDiscardPct = %v, want 16.1111111",
			report.BreakEvenDiscardPct)
	}
	if !report.BreakEvenSellOK || !report.BreakEvenDiscardOK {
		t.Error("break-even flags = false, want true")
	}
	if len(report.Warnings) != 1 {
		t.Fatalf("Warnings = %v, want 1 warning", report.Warnings)
	}
	if !strings.Contains(report.Warnings[0], "3,60%") {
		t.Errorf("Warnings[0] = %q, want defect rate", report.Warnings[0])
	}
	if !strings.Contains(report.Verdict, "Klaim ke supplier") {
		t.Errorf("Verdict = %q, want Klaim ke supplier", report.Verdict)
	}
}

func TestAnalyzeCases(t *testing.T) {
	tests := []struct {
		name          string
		mutate        func(*Config)
		wantOption    string
		wantRecovery  int64
		wantLoss      int64
		wantClaimNet  int64
		wantSell      int64
		wantWarnCount int
		wantVerdict   string
	}{
		{
			name:          "peluang turun ke 50 persen",
			mutate:        func(c *Config) { c.ApprovalRate = 50 },
			wantOption:    OptionSell,
			wantRecovery:  630000,
			wantLoss:      495000,
			wantClaimNet:  366000,
			wantSell:      630000,
			wantWarnCount: 2,
			wantVerdict:   "Jual sebagai barang cacat lebih menguntungkan",
		},
		{
			name:          "harga cacat nol klaim tetap menang",
			mutate:        func(c *Config) { c.DefectPrice = 0 },
			wantOption:    OptionClaim,
			wantRecovery:  690000,
			wantLoss:      435000,
			wantClaimNet:  690000,
			wantSell:      0,
			wantWarnCount: 1,
			wantVerdict:   "Klaim ke supplier adalah opsi terbaik",
		},
		{
			name: "klaim tidak menutup biaya dan cacat tidak laku",
			mutate: func(c *Config) {
				c.ClaimValue = 10000
				c.ApprovalRate = 20
				c.DefectPrice = 0
			},
			wantOption:    OptionDiscard,
			wantRecovery:  0,
			wantLoss:      1125000,
			wantClaimNet:  -138000,
			wantSell:      0,
			wantWarnCount: 3,
			wantVerdict:   "Buang dan catat rugi",
		},
		{
			name:          "klaim disetujui penuh",
			mutate:        func(c *Config) { c.ApprovalRate = 100 },
			wantOption:    OptionClaim,
			wantRecovery:  906000,
			wantLoss:      219000,
			wantClaimNet:  906000,
			wantSell:      630000,
			wantWarnCount: 1,
			wantVerdict:   "Klaim ke supplier adalah opsi terbaik",
		},
		{
			name: "biaya klaim nol",
			mutate: func(c *Config) {
				c.ReturnShip = 0
				c.ClaimAdmin = 0
			},
			wantOption:    OptionClaim,
			wantRecovery:  864000,
			wantLoss:      261000,
			wantClaimNet:  864000,
			wantSell:      630000,
			wantWarnCount: 1,
			wantVerdict:   "Klaim ke supplier adalah opsi terbaik",
		},
		{
			name: "klaim seri dengan jual barang cacat",
			mutate: func(c *Config) {
				c.DefectiveUnits = 10
				c.DefectPrice = 37000
			},
			wantOption:    OptionSell,
			wantRecovery:  370000,
			wantLoss:      255000,
			wantClaimNet:  370000,
			wantSell:      370000,
			wantWarnCount: 0,
			wantVerdict:   "Jual sebagai barang cacat lebih menguntungkan",
		},
		{
			name: "tingkat cacat tepat di ambang",
			mutate: func(c *Config) {
				c.DefectiveUnits = 15
			},
			wantOption:    OptionClaim,
			wantRecovery:  570000,
			wantLoss:      367500,
			wantClaimNet:  570000,
			wantSell:      525000,
			wantWarnCount: 0,
			wantVerdict:   "Klaim ke supplier adalah opsi terbaik",
		},
		{
			name: "nilai klaim melebihi modal",
			mutate: func(c *Config) {
				c.ClaimValue = 70000
			},
			wantOption:    OptionClaim,
			wantRecovery:  834000,
			wantLoss:      291000,
			wantClaimNet:  834000,
			wantSell:      630000,
			wantWarnCount: 2,
			wantVerdict:   "Klaim ke supplier adalah opsi terbaik",
		},
		{
			name: "pemulihan menutup seluruh modal",
			mutate: func(c *Config) {
				c.ClaimValue = 100000
				c.ApprovalRate = 100
			},
			wantOption:    OptionClaim,
			wantRecovery:  1626000,
			wantLoss:      -501000,
			wantClaimNet:  1626000,
			wantSell:      630000,
			wantWarnCount: 2,
			wantVerdict:   "Pemulihan menutup modal",
		},
		{
			name: "biaya admin tinggi membuat titik impas tidak valid",
			mutate: func(c *Config) {
				c.ClaimsPerMonth = 40
			},
			wantOption:    OptionSell,
			wantRecovery:  630000,
			wantLoss:      495000,
			wantClaimNet:  120000,
			wantSell:      630000,
			wantWarnCount: 1,
			wantVerdict:   "Jual sebagai barang cacat lebih menguntungkan",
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
			if report.BestOption != tt.wantOption {
				t.Errorf("BestOption = %q, want %q", report.BestOption,
					tt.wantOption)
			}
			if report.BestRecovery != tt.wantRecovery {
				t.Errorf("BestRecovery = %d, want %d", report.BestRecovery,
					tt.wantRecovery)
			}
			if report.MonthlyLoss != tt.wantLoss {
				t.Errorf("MonthlyLoss = %d, want %d", report.MonthlyLoss,
					tt.wantLoss)
			}
			if report.ClaimNet != tt.wantClaimNet {
				t.Errorf("ClaimNet = %d, want %d", report.ClaimNet,
					tt.wantClaimNet)
			}
			if report.SellAsDefect != tt.wantSell {
				t.Errorf("SellAsDefect = %d, want %d", report.SellAsDefect,
					tt.wantSell)
			}
			if len(report.Warnings) != tt.wantWarnCount {
				t.Errorf("Warnings = %v, want %d warnings", report.Warnings,
					tt.wantWarnCount)
			}
			if !strings.Contains(report.Verdict, tt.wantVerdict) {
				t.Errorf("Verdict = %q, want it to contain %q", report.Verdict,
					tt.wantVerdict)
			}
		})
	}
}

func TestBreakEvenInvalidWhenAboveHundred(t *testing.T) {
	config := defaultConfig()
	config.ClaimsPerMonth = 40
	report, err := Analyze(config)
	if err != nil {
		t.Fatalf("Analyze() error = %v", err)
	}
	if report.BreakEvenSellOK {
		t.Errorf("BreakEvenSellOK = true, want false for %v",
			report.BreakEvenSellPct)
	}
	if math.Abs(report.BreakEvenSellPct-127.2222222) > 0.0001 {
		t.Errorf("BreakEvenSellPct = %v, want 127.2222222",
			report.BreakEvenSellPct)
	}
}

func TestValidateRejectsInvalid(t *testing.T) {
	tests := []struct {
		name    string
		mutate  func(*Config)
		wantErr string
	}{
		{"unit diterima nol", func(c *Config) { c.UnitsReceived = 0 },
			"unit diterima"},
		{"unit diterima terlalu besar", func(c *Config) {
			c.UnitsReceived = maxUnits + 1
		}, "unit diterima"},
		{"unit rusak nol", func(c *Config) { c.DefectiveUnits = 0 },
			"unit rusak"},
		{"unit rusak melebihi diterima", func(c *Config) {
			c.UnitsReceived = 10
			c.DefectiveUnits = 11
		}, "tidak boleh melebihi"},
		{"klaim per bulan nol", func(c *Config) { c.ClaimsPerMonth = 0 },
			"klaim per bulan"},
		{"klaim per bulan terlalu besar", func(c *Config) {
			c.ClaimsPerMonth = maxClaims + 1
		}, "klaim per bulan"},
		{"hpp nol", func(c *Config) { c.ProductCost = 0 }, "hpp"},
		{"ongkir masuk negatif", func(c *Config) { c.InboundShip = -1 },
			"ongkir masuk"},
		{"modal per unit terlalu besar", func(c *Config) {
			c.ProductCost = maxMoney
			c.InboundShip = 1
		}, "modal per unit"},
		{"kirim balik negatif", func(c *Config) { c.ReturnShip = -1 },
			"ongkir kirim balik"},
		{"admin klaim negatif", func(c *Config) { c.ClaimAdmin = -1 },
			"biaya admin"},
		{"nilai klaim nol", func(c *Config) { c.ClaimValue = 0 },
			"nilai klaim"},
		{"peluang negatif", func(c *Config) { c.ApprovalRate = -0.1 },
			"peluang"},
		{"peluang lebih dari 100", func(c *Config) { c.ApprovalRate = 100.5 },
			"peluang"},
		{"peluang NaN", func(c *Config) { c.ApprovalRate = math.NaN() },
			"peluang"},
		{"harga cacat negatif", func(c *Config) { c.DefectPrice = -1 },
			"harga jual barang cacat"},
		{"ambang nol", func(c *Config) { c.DefectLimit = 0 },
			"ambang tingkat cacat"},
		{"ambang lebih dari 100", func(c *Config) { c.DefectLimit = 101 },
			"ambang tingkat cacat"},
		{"ambang NaN", func(c *Config) { c.DefectLimit = math.NaN() },
			"ambang tingkat cacat"},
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
		"Kalkulator Retur Supplier",
		"Hasil klaim bersih",
		"Rp 690.000",
		"Opsi terbaik                    : Klaim ke supplier",
		"Kerugian bersih per bulan       : Rp 435.000",
		"Titik impas lawan jual cacat    : 74,44%",
		"Peringatan:",
		"Kesimpulan:",
	} {
		if !strings.Contains(text, part) {
			t.Errorf("text output does not contain %q", part)
		}
	}
	if strings.ContainsAny(text, "\u2014\u2013") {
		t.Error("text output must not contain em dash or en dash")
	}
}

func TestWriteTextNoWarnings(t *testing.T) {
	config := defaultConfig()
	config.DefectiveUnits = 15
	report, err := Analyze(config)
	if err != nil {
		t.Fatalf("Analyze() error = %v", err)
	}
	if len(report.Warnings) != 0 {
		t.Fatalf("Warnings = %v, want none", report.Warnings)
	}
	var buffer bytes.Buffer
	if err := WriteText(&buffer, report); err != nil {
		t.Fatalf("WriteText() error = %v", err)
	}
	if !strings.Contains(buffer.String(), "Peringatan:\n- Tidak ada") {
		t.Errorf("text output = %q, want no warnings line", buffer.String())
	}
}

func TestWriteTextInvalidBreakEven(t *testing.T) {
	config := defaultConfig()
	config.ClaimsPerMonth = 40
	report, err := Analyze(config)
	if err != nil {
		t.Fatalf("Analyze() error = %v", err)
	}
	var buffer bytes.Buffer
	if err := WriteText(&buffer, report); err != nil {
		t.Fatalf("WriteText() error = %v", err)
	}
	if !strings.Contains(buffer.String(), "di luar 0 sampai 100 persen") {
		t.Errorf("text output = %q, want invalid break-even text",
			buffer.String())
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
	if decoded.BestOption != OptionClaim {
		t.Errorf("BestOption = %q, want %q", decoded.BestOption, OptionClaim)
	}
	if decoded.ClaimNet != 690000 {
		t.Errorf("ClaimNet = %d, want 690000", decoded.ClaimNet)
	}
	if decoded.Config.UnitsReceived != 500 {
		t.Errorf("UnitsReceived = %d, want 500", decoded.Config.UnitsReceived)
	}
	if len(decoded.Warnings) != 1 {
		t.Errorf("Warnings = %v, want 1 warning", decoded.Warnings)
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
	if len(rows) != 33 {
		t.Fatalf("rows = %d, want 33", len(rows))
	}

	values := make(map[string]string)
	for _, row := range rows[1:] {
		if len(row) != 2 {
			t.Fatalf("row = %v, want 2 columns", row)
		}
		values[row[0]] = row[1]
	}
	if values["opsi_terbaik"] != OptionClaim {
		t.Errorf("opsi_terbaik = %q, want %q", values["opsi_terbaik"],
			OptionClaim)
	}
	if values["hasil_klaim_bersih"] != "690000" {
		t.Errorf("hasil_klaim_bersih = %q, want 690000",
			values["hasil_klaim_bersih"])
	}
	if values["kerugian_tahunan"] != "5220000" {
		t.Errorf("kerugian_tahunan = %q, want 5220000",
			values["kerugian_tahunan"])
	}
	if values["tingkat_barang_rusak_persen"] != "3.6000" {
		t.Errorf("tingkat_barang_rusak_persen = %q, want 3.6000",
			values["tingkat_barang_rusak_persen"])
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
		"-unit-diterima", "800",
		"-unit-rusak", "24",
		"-peluang-setuju", "65.5",
		"-harga-cacat", "40000",
		"-json",
	})
	if err != nil {
		t.Fatalf("parseFlags() error = %v", err)
	}
	if format != "json" {
		t.Errorf("format = %q, want json", format)
	}
	if config.UnitsReceived != 800 || config.DefectiveUnits != 24 ||
		config.ApprovalRate != 65.5 || config.DefectPrice != 40000 {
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
		t.Errorf("parseFlags(extra arg) error = %v, want argumen tidak dikenal",
			err)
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
			wantOut:  "Kalkulator Retur Supplier",
		},
		{
			name:     "output json",
			args:     []string{"-json"},
			wantCode: 0,
			wantOut:  "\"best_option\"",
		},
		{
			name:     "output csv",
			args:     []string{"-csv"},
			wantCode: 0,
			wantOut:  "metrik,nilai",
		},
		{
			name:     "input tidak valid",
			args:     []string{"-unit-rusak", "0"},
			wantCode: 2,
			wantErr:  "error: unit rusak",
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
	if got := FormatRupiah(60000); got != "Rp 60.000" {
		t.Errorf("FormatRupiah(60000) = %q, want Rp 60.000", got)
	}
	if got := FormatRupiah(-501000); got != "-Rp 501.000" {
		t.Errorf("FormatRupiah(-501000) = %q, want -Rp 501.000", got)
	}
	if got := FormatCount(500); got != "500" {
		t.Errorf("FormatCount(500) = %q, want 500", got)
	}
	if got := FormatDecimal(3.6, 1); got != "3,6" {
		t.Errorf("FormatDecimal(3.6, 1) = %q, want 3,6", got)
	}
	if got := FormatPercent(74.4444444); got != "74,44%" {
		t.Errorf("FormatPercent(74.4444444) = %q, want 74,44%%", got)
	}
}
