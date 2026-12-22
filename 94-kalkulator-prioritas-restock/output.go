package main

import (
	"encoding/csv"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"strconv"
)

// WriteText prints the human readable restock priority report.
func WriteText(w io.Writer, report Report) error {
	config := report.Config
	if _, err := fmt.Fprintln(w, "Kalkulator Prioritas Restock"); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w, "============================"); err != nil {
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
		{"Modal tersedia", FormatRupiah(config.Budget)},
		{"Target cover", FormatDecimal(config.CoverageDays, 1) + " hari"},
		{"Biaya marketplace", FormatDecimal(config.FeePercent, 1) + "%"},
		{"Jumlah SKU", strconv.Itoa(len(config.SKUs)) + " SKU"},
	}
	for _, line := range inputLines {
		if err := writeLabel(w, line.label, line.value); err != nil {
			return err
		}
	}

	if _, err := fmt.Fprintln(w); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w, "Prioritas restock:"); err != nil {
		return err
	}
	if _, err := fmt.Fprintf(w,
		"%-4s %-18s %9s %11s %12s %6s %10s %5s %7s %6s %-13s  %s\n",
		"Prio", "SKU", "Jual/hari", "Harga beli", "Margin/unit", "Skor",
		"Kebutuhan", "MOQ", "Target", "Pesan", "Biaya", "Status"); err != nil {
		return err
	}
	for _, sku := range report.SKUs {
		priority := "-"
		if sku.Priority > 0 {
			priority = strconv.Itoa(sku.Priority)
		}
		if _, err := fmt.Fprintf(w,
			"%-4s %-18s %9s %11s %12s %6s %10s %5s %7s %6s %-13s  %s\n",
			priority,
			sku.Name,
			FormatDecimal(sku.DailySales, 1),
			FormatCount(int64(math.Round(sku.BuyPrice))),
			FormatCount(int64(math.Round(sku.MarginPerUnit))),
			FormatDecimal(sku.ProfitPerRupiahDay, 2),
			FormatCount(sku.RestockNeed),
			FormatCount(sku.MOQ),
			FormatCount(sku.OrderTarget),
			FormatCount(sku.OrderedQty),
			FormatRupiah(sku.Cost),
			sku.Status); err != nil {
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
		{"SKU kandidat restock", strconv.Itoa(report.CandidateCount) + " SKU"},
		{"SKU dipesan", strconv.Itoa(report.OrderedSKUCount) + " SKU"},
		{"Total kebutuhan restock", FormatCount(report.TotalNeedUnits) + " unit"},
		{"Total target pesan", FormatCount(report.TotalTargetUnits) + " unit"},
		{"Total unit dipesan", FormatCount(report.TotalOrderedUnits) + " unit"},
		{"Total modal terpakai", FormatRupiah(report.TotalSpent)},
		{"Sisa modal", FormatRupiah(report.RemainingBudget)},
		{"Proyeksi omzet", FormatRupiah(report.TotalProjectedRevenue)},
		{"Proyeksi laba kotor", FormatRupiah(report.TotalProjectedProfit)},
		{"Proyeksi ROI modal", FormatDecimal(report.ProjectedROIPercent, 1) + "%"},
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

// WriteCSV prints the summary and per-SKU rows for spreadsheets.
func WriteCSV(w io.Writer, report Report) error {
	rows := [][]string{
		{
			"jenis", "nama", "harga_beli", "harga_jual", "jual_harian",
			"stok_awal", "target_stok", "kebutuhan_restock", "moq",
			"margin_per_unit", "margin_persen", "skor_prioritas", "prioritas",
			"qty_dipesan", "biaya", "sisa_modal", "laba_proyeksi", "status",
		},
		{
			"ringkasan",
			"total",
			"",
			"",
			"",
			"",
			"",
			"",
			"",
			"",
			"",
			"",
			"",
			strconv.FormatInt(report.TotalOrderedUnits, 10),
			formatFloat(report.TotalSpent, 2),
			formatFloat(report.RemainingBudget, 2),
			formatFloat(report.TotalProjectedProfit, 2),
			report.OverallStatus,
		},
	}
	for _, sku := range report.SKUs {
		rows = append(rows, []string{
			"sku",
			sku.Name,
			formatFloat(sku.BuyPrice, 2),
			formatFloat(sku.SellPrice, 2),
			formatFloat(sku.DailySales, 4),
			strconv.FormatInt(sku.Stock, 10),
			strconv.FormatInt(sku.TargetStock, 10),
			strconv.FormatInt(sku.RestockNeed, 10),
			strconv.FormatInt(sku.MOQ, 10),
			formatFloat(sku.MarginPerUnit, 2),
			formatFloat(sku.MarginPercent, 4),
			formatFloat(sku.ProfitPerRupiahDay, 6),
			strconv.Itoa(sku.Priority),
			strconv.FormatInt(sku.OrderedQty, 10),
			formatFloat(sku.Cost, 2),
			"",
			formatFloat(sku.ProjectedProfit, 2),
			sku.Status,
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
