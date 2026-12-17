package main

import (
	"encoding/csv"
	"encoding/json"
	"fmt"
	"io"
	"strconv"
)

// WriteText prints the human readable allocation report.
func WriteText(w io.Writer, report Report) error {
	config := report.Config
	if _, err := fmt.Fprintln(w, "Kalkulator Alokasi Stok Marketplace"); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w, "===================================="); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w); err != nil {
		return err
	}

	if _, err := fmt.Fprintln(w, "Input:"); err != nil {
		return err
	}
	inputLines := []struct {
		label string
		value string
	}{
		{"Total stok tersedia", FormatCount(config.TotalStock) + " unit"},
		{"Buffer per kanal", FormatDecimal(config.BufferDays, 1) + " hari"},
		{"Jumlah kanal", strconv.Itoa(len(config.Channels)) + " kanal"},
		{"Penjualan harian total", FormatDecimal(report.TotalDailySales, 1) + " unit"},
		{"Kebutuhan minimum tampilan", FormatCount(report.TotalMinStock) + " unit"},
		{"Kebutuhan buffer", FormatCount(report.TotalBufferNeed) + " unit"},
		{"Lantai alokasi (max min/buffer)", FormatCount(report.TotalFloor) + " unit"},
	}
	for _, line := range inputLines {
		if err := writeLabel(w, line.label, line.value); err != nil {
			return err
		}
	}

	if _, err := fmt.Fprintln(w); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w, "Alokasi per kanal:"); err != nil {
		return err
	}
	if _, err := fmt.Fprintf(w,
		"%-16s %10s %6s %8s %8s %8s %11s  %s\n",
		"Kanal", "Jual/hari", "Min", "Buffer", "Lantai", "Alokasi",
		"Hari cover", "Status"); err != nil {
		return err
	}
	for _, channel := range report.Channels {
		if _, err := fmt.Fprintf(w,
			"%-16s %10s %6s %8s %8s %8s %11s  %s\n",
			channel.Name,
			FormatDecimal(channel.DailySales, 1),
			FormatCount(channel.MinStock),
			FormatCount(channel.BufferNeed),
			FormatCount(channel.Floor),
			FormatCount(channel.Allocation),
			FormatDecimal(channel.DaysOfCover, 1),
			channel.Status); err != nil {
			return err
		}
	}

	if _, err := fmt.Fprintln(w); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w, "Ringkasan:"); err != nil {
		return err
	}
	summaryLines := []struct {
		label string
		value string
	}{
		{"Total dialokasikan", FormatCount(report.TotalAllocated) + " unit"},
		{"Kekurangan ke lantai", FormatCount(report.ShortfallToFloor) + " unit"},
		{"Sisa di atas lantai", FormatCount(report.ExtraDistributed) + " unit"},
		{"Hari cover gabungan", FormatDecimal(report.OverallDaysOfCover, 1) + " hari"},
		{"Status keseluruhan", report.OverallStatus},
		{"Saran", report.Recommendation},
	}
	for _, line := range summaryLines {
		if err := writeLabel(w, line.label, line.value); err != nil {
			return err
		}
	}
	return nil
}

func writeLabel(w io.Writer, label, value string) error {
	_, err := fmt.Fprintf(w, "%-32s: %s\n", label, value)
	return err
}

// WriteJSON prints the report as indented JSON.
func WriteJSON(w io.Writer, report Report) error {
	encoder := json.NewEncoder(w)
	encoder.SetIndent("", "  ")
	return encoder.Encode(report)
}

// WriteCSV prints the summary and per-channel rows for spreadsheets.
func WriteCSV(w io.Writer, report Report) error {
	rows := [][]string{
		{
			"jenis", "kanal", "penjualan_harian", "stok_minimum",
			"kebutuhan_buffer", "lantai", "alokasi", "kekurangan_lantai",
			"sisa_hari", "status",
		},
		{
			"ringkasan",
			"total",
			formatFloat(report.TotalDailySales, 4),
			strconv.FormatInt(report.TotalMinStock, 10),
			strconv.FormatInt(report.TotalBufferNeed, 10),
			strconv.FormatInt(report.TotalFloor, 10),
			strconv.FormatInt(report.TotalAllocated, 10),
			strconv.FormatInt(report.ShortfallToFloor, 10),
			formatFloat(report.OverallDaysOfCover, 6),
			report.OverallStatus,
		},
	}
	for _, channel := range report.Channels {
		rows = append(rows, []string{
			"kanal",
			channel.Name,
			formatFloat(channel.DailySales, 4),
			strconv.FormatInt(channel.MinStock, 10),
			strconv.FormatInt(channel.BufferNeed, 10),
			strconv.FormatInt(channel.Floor, 10),
			strconv.FormatInt(channel.Allocation, 10),
			strconv.FormatInt(channel.ShortfallToFloor, 10),
			formatFloat(channel.DaysOfCover, 6),
			channel.Status,
		})
	}

	writer := csv.NewWriter(w)
	for _, row := range rows {
		if err := writer.Write(row); err != nil {
			return err
		}
	}
	writer.Flush()
	return writer.Error()
}

func formatFloat(value float64, decimals int) string {
	return strconv.FormatFloat(value, 'f', decimals, 64)
}
