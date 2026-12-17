package main

import (
	"bytes"
	"encoding/csv"
	"encoding/json"
	"math"
	"strings"
	"testing"
)

func TestDefaultScenario(t *testing.T) {
	report, err := Analyze(defaultConfig())
	if err != nil {
		t.Fatalf("Analyze default config failed: %v", err)
	}

	if report.TotalFloor != 112 {
		t.Errorf("TotalFloor = %d, want 112", report.TotalFloor)
	}
	if report.TotalAllocated != 96 {
		t.Errorf("TotalAllocated = %d, want 96", report.TotalAllocated)
	}
	if report.ShortfallToFloor != 16 {
		t.Errorf("ShortfallToFloor = %d, want 16", report.ShortfallToFloor)
	}
	if report.ExtraDistributed != 0 {
		t.Errorf("ExtraDistributed = %d, want 0", report.ExtraDistributed)
	}
	if report.OverallStatus != StatusOverallPartial {
		t.Errorf("OverallStatus = %q, want %q",
			report.OverallStatus, StatusOverallPartial)
	}
	if math.Abs(report.OverallDaysOfCover-6) > 1e-9 {
		t.Errorf("OverallDaysOfCover = %v, want 6", report.OverallDaysOfCover)
	}

	wantAllocations := []int64{48, 18, 30}
	for index, want := range wantAllocations {
		got := report.Channels[index].Allocation
		if got != want {
			t.Errorf("channel %d allocation = %d, want %d", index, got, want)
		}
		if report.Channels[index].Status != StatusBelowBuffer {
			t.Errorf("channel %d status = %q, want %q", index,
				report.Channels[index].Status, StatusBelowBuffer)
		}
	}
	if !strings.Contains(report.Recommendation, "kurang 16 unit") {
		t.Errorf("recommendation = %q, want shortfall mention", report.Recommendation)
	}
}

func TestAllocationCases(t *testing.T) {
	tests := []struct {
		name            string
		config          Config
		wantAllocations []int64
		wantStatuses    []string
		wantFloor       int64
		wantShortfall   int64
		wantExtra       int64
		wantOverall     string
		wantDays        float64
	}{
		{
			name: "stock above floor shares extra by sales",
			config: Config{
				TotalStock: 150,
				BufferDays: 7,
				Channels: []ChannelConfig{
					{Name: "Shopee", DailySales: 8, MinStock: 12},
					{Name: "Tokopedia", DailySales: 3, MinStock: 6},
					{Name: "TikTok Shop", DailySales: 5, MinStock: 8},
				},
			},
			wantAllocations: []int64{75, 28, 47},
			wantStatuses:    []string{StatusSafe, StatusSafe, StatusSafe},
			wantFloor:       112,
			wantShortfall:   0,
			wantExtra:       38,
			wantOverall:     StatusOverallSafe,
			wantDays:        150.0 / 16.0,
		},
		{
			name: "stock exactly at floor",
			config: Config{
				TotalStock: 112,
				BufferDays: 7,
				Channels: []ChannelConfig{
					{Name: "Shopee", DailySales: 8, MinStock: 12},
					{Name: "Tokopedia", DailySales: 3, MinStock: 6},
					{Name: "TikTok Shop", DailySales: 5, MinStock: 8},
				},
			},
			wantAllocations: []int64{56, 21, 35},
			wantStatuses:    []string{StatusSafe, StatusSafe, StatusSafe},
			wantFloor:       112,
			wantShortfall:   0,
			wantExtra:       0,
			wantOverall:     StatusOverallSafe,
			wantDays:        7,
		},
		{
			name: "zero stock marks all channels below minimum",
			config: Config{
				TotalStock: 0,
				BufferDays: 7,
				Channels: []ChannelConfig{
					{Name: "Shopee", DailySales: 8, MinStock: 12},
					{Name: "Tokopedia", DailySales: 3, MinStock: 6},
				},
			},
			wantAllocations: []int64{0, 0},
			wantStatuses:    []string{StatusBelowMinimum, StatusBelowMinimum},
			wantFloor:       77,
			wantShortfall:   77,
			wantExtra:       0,
			wantOverall:     StatusOverallBelowMin,
			wantDays:        0,
		},
		{
			name: "single channel with enough stock",
			config: Config{
				TotalStock: 80,
				BufferDays: 7,
				Channels: []ChannelConfig{
					{Name: "Shopee", DailySales: 10, MinStock: 5},
				},
			},
			wantAllocations: []int64{80},
			wantStatuses:    []string{StatusSafe},
			wantFloor:       70,
			wantShortfall:   0,
			wantExtra:       10,
			wantOverall:     StatusOverallSafe,
			wantDays:        8,
		},
		{
			name: "minimum display larger than buffer",
			config: Config{
				TotalStock: 30,
				BufferDays: 7,
				Channels: []ChannelConfig{
					{Name: "Shopee", DailySales: 1, MinStock: 20},
				},
			},
			wantAllocations: []int64{30},
			wantStatuses:    []string{StatusSafe},
			wantFloor:       20,
			wantShortfall:   0,
			wantExtra:       10,
			wantOverall:     StatusOverallSafe,
			wantDays:        30,
		},
		{
			name: "shortage below minimum for every channel",
			config: Config{
				TotalStock: 10,
				BufferDays: 7,
				Channels: []ChannelConfig{
					{Name: "Shopee", DailySales: 8, MinStock: 12},
					{Name: "Tokopedia", DailySales: 3, MinStock: 6},
				},
			},
			wantAllocations: []int64{7, 3},
			wantStatuses:    []string{StatusBelowMinimum, StatusBelowMinimum},
			wantFloor:       77,
			wantShortfall:   67,
			wantExtra:       0,
			wantOverall:     StatusOverallBelowMin,
			wantDays:        10.0 / 11.0,
		},
		{
			name: "shortage stays above minimum but below buffer",
			config: Config{
				TotalStock: 40,
				BufferDays: 7,
				Channels: []ChannelConfig{
					{Name: "Shopee", DailySales: 8, MinStock: 12},
					{Name: "Tokopedia", DailySales: 3, MinStock: 6},
				},
			},
			wantAllocations: []int64{29, 11},
			wantStatuses:    []string{StatusBelowBuffer, StatusBelowBuffer},
			wantFloor:       77,
			wantShortfall:   37,
			wantExtra:       0,
			wantOverall:     StatusOverallPartial,
			wantDays:        40.0 / 11.0,
		},
		{
			name: "tie on remainder keeps input order",
			config: Config{
				TotalStock: 120,
				BufferDays: 7,
				Channels: []ChannelConfig{
					{Name: "Shopee", DailySales: 8, MinStock: 12},
					{Name: "Tokopedia", DailySales: 3, MinStock: 6},
					{Name: "TikTok Shop", DailySales: 5, MinStock: 8},
				},
			},
			wantAllocations: []int64{60, 23, 37},
			wantStatuses:    []string{StatusSafe, StatusSafe, StatusSafe},
			wantFloor:       112,
			wantShortfall:   0,
			wantExtra:       8,
			wantOverall:     StatusOverallSafe,
			wantDays:        7.5,
		},
		{
			name: "fractional sales buffer rounds up",
			config: Config{
				TotalStock: 20,
				BufferDays: 3,
				Channels: []ChannelConfig{
					{Name: "Shopee", DailySales: 1.5, MinStock: 0},
				},
			},
			wantAllocations: []int64{20},
			wantStatuses:    []string{StatusSafe},
			wantFloor:       5,
			wantShortfall:   0,
			wantExtra:       15,
			wantOverall:     StatusOverallSafe,
			wantDays:        20.0 / 1.5,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			report, err := Analyze(tt.config)
			if err != nil {
				t.Fatalf("Analyze returned error: %v", err)
			}
			if report.TotalFloor != tt.wantFloor {
				t.Errorf("TotalFloor = %d, want %d", report.TotalFloor, tt.wantFloor)
			}
			if report.ShortfallToFloor != tt.wantShortfall {
				t.Errorf("ShortfallToFloor = %d, want %d",
					report.ShortfallToFloor, tt.wantShortfall)
			}
			if report.ExtraDistributed != tt.wantExtra {
				t.Errorf("ExtraDistributed = %d, want %d",
					report.ExtraDistributed, tt.wantExtra)
			}
			if report.OverallStatus != tt.wantOverall {
				t.Errorf("OverallStatus = %q, want %q",
					report.OverallStatus, tt.wantOverall)
			}
			if math.Abs(report.OverallDaysOfCover-tt.wantDays) > 1e-9 {
				t.Errorf("OverallDaysOfCover = %v, want %v",
					report.OverallDaysOfCover, tt.wantDays)
			}
			if report.TotalAllocated != tt.config.TotalStock {
				t.Errorf("TotalAllocated = %d, want %d",
					report.TotalAllocated, tt.config.TotalStock)
			}
			if len(report.Channels) != len(tt.wantAllocations) {
				t.Fatalf("channel count = %d, want %d",
					len(report.Channels), len(tt.wantAllocations))
			}
			for index, channel := range report.Channels {
				if channel.Allocation != tt.wantAllocations[index] {
					t.Errorf("channel %d allocation = %d, want %d",
						index, channel.Allocation, tt.wantAllocations[index])
				}
				if channel.Status != tt.wantStatuses[index] {
					t.Errorf("channel %d status = %q, want %q",
						index, channel.Status, tt.wantStatuses[index])
				}
			}
		})
	}
}

func TestInvalidConfigs(t *testing.T) {
	tooManyChannels := make([]ChannelConfig, maxChannels+1)
	for index := range tooManyChannels {
		tooManyChannels[index] = ChannelConfig{
			Name:       "Kanal" + string(rune('A'+index)),
			DailySales: 1,
			MinStock:   1,
		}
	}
	longName := strings.Repeat("a", maxChannelNameLength+1)

	tests := []struct {
		name   string
		config Config
	}{
		{
			name: "negative stock",
			config: Config{TotalStock: -1, BufferDays: 7, Channels: []ChannelConfig{
				{Name: "Shopee", DailySales: 1, MinStock: 1}}},
		},
		{
			name: "stock above maximum",
			config: Config{TotalStock: maxUnits + 1, BufferDays: 7, Channels: []ChannelConfig{
				{Name: "Shopee", DailySales: 1, MinStock: 1}}},
		},
		{
			name: "zero buffer days",
			config: Config{TotalStock: 10, BufferDays: 0, Channels: []ChannelConfig{
				{Name: "Shopee", DailySales: 1, MinStock: 1}}},
		},
		{
			name: "negative buffer days",
			config: Config{TotalStock: 10, BufferDays: -2, Channels: []ChannelConfig{
				{Name: "Shopee", DailySales: 1, MinStock: 1}}},
		},
		{
			name: "buffer days above maximum",
			config: Config{TotalStock: 10, BufferDays: maxBufferDays + 1,
				Channels: []ChannelConfig{
					{Name: "Shopee", DailySales: 1, MinStock: 1}}},
		},
		{
			name: "NaN buffer days",
			config: Config{TotalStock: 10, BufferDays: math.NaN(), Channels: []ChannelConfig{
				{Name: "Shopee", DailySales: 1, MinStock: 1}}},
		},
		{
			name: "infinite buffer days",
			config: Config{TotalStock: 10, BufferDays: math.Inf(1),
				Channels: []ChannelConfig{
					{Name: "Shopee", DailySales: 1, MinStock: 1}}},
		},
		{
			name:   "no channels",
			config: Config{TotalStock: 10, BufferDays: 7},
		},
		{
			name: "too many channels",
			config: Config{TotalStock: 10, BufferDays: 7,
				Channels: tooManyChannels},
		},
		{
			name: "empty channel name",
			config: Config{TotalStock: 10, BufferDays: 7, Channels: []ChannelConfig{
				{Name: "   ", DailySales: 1, MinStock: 1}}},
		},
		{
			name: "channel name too long",
			config: Config{TotalStock: 10, BufferDays: 7, Channels: []ChannelConfig{
				{Name: longName, DailySales: 1, MinStock: 1}}},
		},
		{
			name: "duplicate channel name case insensitive",
			config: Config{TotalStock: 10, BufferDays: 7, Channels: []ChannelConfig{
				{Name: "Shopee", DailySales: 1, MinStock: 1},
				{Name: "shopee", DailySales: 2, MinStock: 1}}},
		},
		{
			name: "zero daily sales",
			config: Config{TotalStock: 10, BufferDays: 7, Channels: []ChannelConfig{
				{Name: "Shopee", DailySales: 0, MinStock: 1}}},
		},
		{
			name: "negative daily sales",
			config: Config{TotalStock: 10, BufferDays: 7, Channels: []ChannelConfig{
				{Name: "Shopee", DailySales: -1, MinStock: 1}}},
		},
		{
			name: "daily sales above maximum",
			config: Config{TotalStock: 10, BufferDays: 7, Channels: []ChannelConfig{
				{Name: "Shopee", DailySales: maxDailySales + 1, MinStock: 1}}},
		},
		{
			name: "NaN daily sales",
			config: Config{TotalStock: 10, BufferDays: 7, Channels: []ChannelConfig{
				{Name: "Shopee", DailySales: math.NaN(), MinStock: 1}}},
		},
		{
			name: "infinite daily sales",
			config: Config{TotalStock: 10, BufferDays: 7, Channels: []ChannelConfig{
				{Name: "Shopee", DailySales: math.Inf(1), MinStock: 1}}},
		},
		{
			name: "negative minimum stock",
			config: Config{TotalStock: 10, BufferDays: 7, Channels: []ChannelConfig{
				{Name: "Shopee", DailySales: 1, MinStock: -1}}},
		},
		{
			name: "minimum stock above maximum",
			config: Config{TotalStock: 10, BufferDays: 7, Channels: []ChannelConfig{
				{Name: "Shopee", DailySales: 1, MinStock: maxUnits + 1}}},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if err := tt.config.Validate(); err == nil {
				t.Fatal("Validate returned nil, want error")
			}
			if _, err := Analyze(tt.config); err == nil {
				t.Fatal("Analyze returned nil error, want error")
			}
		})
	}
}

func TestAllocateProportional(t *testing.T) {
	tests := []struct {
		name    string
		total   int64
		weights []float64
		want    []int64
	}{
		{"equal split with one remainder", 100, []float64{1, 1, 1}, []int64{34, 33, 33}},
		{"zero total", 0, []float64{1, 2}, []int64{0, 0}},
		{"zero weights split evenly", 10, []float64{0, 0}, []int64{5, 5}},
		{"largest remainder wins", 5, []float64{1, 2}, []int64{2, 3}},
		{"zero weight channel", 10, []float64{1, 0}, []int64{10, 0}},
		{"no weights", 10, nil, []int64{}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := allocateProportional(tt.total, tt.weights)
			if len(got) != len(tt.want) {
				t.Fatalf("len = %d, want %d", len(got), len(tt.want))
			}
			for index := range tt.want {
				if got[index] != tt.want[index] {
					t.Errorf("result[%d] = %d, want %d",
						index, got[index], tt.want[index])
				}
			}
		})
	}
}

func TestParseChannelSpec(t *testing.T) {
	tests := []struct {
		name      string
		input     string
		wantName  string
		wantSales float64
		wantMin   int64
		wantError bool
	}{
		{"valid", "Shopee:8:12", "Shopee", 8, 12, false},
		{"spaces are trimmed", " TikTok Shop : 5.5 : 8 ", "TikTok Shop", 5.5, 8, false},
		{"decimal sales", "Lazada:2.25:4", "Lazada", 2.25, 4, false},
		{"missing field", "Shopee:8", "", 0, 0, true},
		{"empty name", ":8:12", "", 0, 0, true},
		{"sales not number", "Shopee:abc:12", "", 0, 0, true},
		{"min not integer", "Shopee:8:abc", "", 0, 0, true},
		{"too many colons", "Shopee:8:12:extra", "", 0, 0, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := parseChannelSpec(tt.input)
			if tt.wantError {
				if err == nil {
					t.Fatal("parseChannelSpec returned nil error, want error")
				}
				return
			}
			if err != nil {
				t.Fatalf("parseChannelSpec returned error: %v", err)
			}
			if got.Name != tt.wantName || got.DailySales != tt.wantSales ||
				got.MinStock != tt.wantMin {
				t.Errorf("parsed = %+v, want name=%q sales=%v min=%d",
					got, tt.wantName, tt.wantSales, tt.wantMin)
			}
		})
	}
}

func TestFormatting(t *testing.T) {
	if got := FormatCount(1234567); got != "1.234.567" {
		t.Errorf("FormatCount = %q, want 1.234.567", got)
	}
	if got := FormatCount(-1000); got != "-1.000" {
		t.Errorf("FormatCount negative = %q, want -1.000", got)
	}
	if got := FormatDecimal(7.5, 1); got != "7,5" {
		t.Errorf("FormatDecimal = %q, want 7,5", got)
	}
	if got := FormatDecimal(0, 0); got != "0" {
		t.Errorf("FormatDecimal zero = %q, want 0", got)
	}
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
	for _, want := range []string{
		"Kalkulator Alokasi Stok Marketplace",
		"Alokasi per kanal:",
		"Shopee",
		"TikTok Shop",
		"Sebagian di bawah buffer",
		"Kekurangan ke lantai",
	} {
		if !strings.Contains(text.String(), want) {
			t.Errorf("text output missing %q", want)
		}
	}

	var jsonBuffer bytes.Buffer
	if err := WriteJSON(&jsonBuffer, report); err != nil {
		t.Fatalf("WriteJSON failed: %v", err)
	}
	var decoded map[string]any
	if err := json.Unmarshal(jsonBuffer.Bytes(), &decoded); err != nil {
		t.Fatalf("JSON output is invalid: %v", err)
	}
	channels, ok := decoded["channels"].([]any)
	if !ok || len(channels) != 3 {
		t.Errorf("JSON channels = %v, want 3 entries", decoded["channels"])
	}
	if decoded["overall_status"] != StatusOverallPartial {
		t.Errorf("JSON overall_status = %v, want %q",
			decoded["overall_status"], StatusOverallPartial)
	}

	var csvBuffer bytes.Buffer
	if err := WriteCSV(&csvBuffer, report); err != nil {
		t.Fatalf("WriteCSV failed: %v", err)
	}
	rows, err := csv.NewReader(&csvBuffer).ReadAll()
	if err != nil {
		t.Fatalf("CSV output is invalid: %v", err)
	}
	if len(rows) != 5 {
		t.Fatalf("CSV rows = %d, want 5", len(rows))
	}
	if rows[1][0] != "ringkasan" || rows[1][7] != "16" {
		t.Errorf("CSV summary row = %v, want shortfall 16", rows[1])
	}
	if rows[2][0] != "kanal" || rows[2][1] != "Shopee" || rows[2][6] != "48" {
		t.Errorf("CSV channel row = %v, want Shopee allocation 48", rows[2])
	}

	for name, output := range map[string]string{
		"text": text.String(),
		"json": jsonBuffer.String(),
		"csv":  csvBuffer.String(),
	} {
		if strings.ContainsAny(output, "\u2014\u2013") {
			t.Errorf("%s output contains an em dash or en dash", name)
		}
	}
}

func TestRunCommand(t *testing.T) {
	tests := []struct {
		name       string
		args       []string
		wantCode   int
		wantStdout string
		wantStderr string
	}{
		{"default text", nil, 0, "Kalkulator Alokasi Stok Marketplace", ""},
		{"json output", []string{"-json"}, 0, `"overall_status"`, ""},
		{"csv output", []string{"-csv"}, 0, "ringkasan,total", ""},
		{"custom channels replace defaults",
			[]string{"-kanal", "Shopee:8:12", "-kanal", "Lazada:2:4", "-json"},
			0, `"name": "Lazada"`, ""},
		{"conflicting formats", []string{"-json", "-csv"}, 2, "",
			"pilih salah satu"},
		{"invalid stock", []string{"-stok", "-5"}, 2, "", "stok tersedia"},
		{"invalid channel spec", []string{"-kanal", "Shopee:8"}, 2, "",
			"format kanal"},
		{"unknown positional argument", []string{"extra"}, 2, "",
			"argumen tidak dikenal"},
		{"unknown flag", []string{"-tidak-ada"}, 2, "",
			"flag provided but not defined"},
		{"help", []string{"-h"}, 0, "Pemakaian:", ""},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			var stdout, stderr bytes.Buffer
			code := run(tt.args, &stdout, &stderr)
			if code != tt.wantCode {
				t.Errorf("exit code = %d, want %d; stderr=%q stdout=%q",
					code, tt.wantCode, stderr.String(), stdout.String())
			}
			if tt.wantStdout != "" &&
				!strings.Contains(stdout.String(), tt.wantStdout) {
				t.Errorf("stdout missing %q; got %q",
					tt.wantStdout, stdout.String())
			}
			if tt.wantStderr != "" &&
				!strings.Contains(stderr.String(), tt.wantStderr) {
				t.Errorf("stderr missing %q; got %q",
					tt.wantStderr, stderr.String())
			}
		})
	}
}

func TestCustomChannelsCalculation(t *testing.T) {
	config, format, err := parseFlags([]string{
		"-kanal", "Shopee:8:12",
		"-kanal", "Lazada:2:4",
		"-stok", "96",
		"-json",
	})
	if err != nil {
		t.Fatalf("parseFlags returned error: %v", err)
	}
	if format != "json" {
		t.Errorf("format = %q, want json", format)
	}
	if len(config.Channels) != 2 {
		t.Fatalf("channels = %d, want 2", len(config.Channels))
	}
	if config.Channels[0].Name != "Shopee" ||
		config.Channels[1].Name != "Lazada" {
		t.Errorf("channels = %+v, want Shopee and Lazada", config.Channels)
	}
	report, err := Analyze(config)
	if err != nil {
		t.Fatalf("Analyze returned error: %v", err)
	}
	wantAllocations := []int64{77, 19}
	for index, want := range wantAllocations {
		if report.Channels[index].Allocation != want {
			t.Errorf("channel %d allocation = %d, want %d",
				index, report.Channels[index].Allocation, want)
		}
	}
}
