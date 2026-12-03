package main

import (
	"encoding/csv"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"strconv"
)

// WriteText prints the human readable report.
func WriteText(w io.Writer, report Report) error {
	config := report.Config
	if _, err := fmt.Fprintln(w, "Kalkulator Titik Pesan Ulang"); err != nil {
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
		{"Permintaan harian", FormatDecimal(config.DailyDemand, 1) + " unit"},
		{"Deviasi permintaan harian", FormatDecimal(config.DemandDeviation, 1) + " unit"},
		{"Lead time supplier", FormatDecimal(config.LeadTimeDays, 1) + " hari"},
		{"Tingkat layanan", FormatPercent(config.ServiceLevelPct)},
		{"Stok di tangan", FormatCount(config.CurrentStock) + " unit"},
		{"Stok dalam perjalanan", FormatCount(config.IncomingStock) + " unit"},
		{"Harga beli per unit", FormatRupiah(config.UnitPrice)},
		{"Biaya simpan per tahun", FormatPercent(config.HoldingPct)},
		{"Biaya per pesanan", FormatRupiah(config.OrderCost)},
		{"Kelipatan pesanan", FormatCount(config.OrderMultiple) + " unit"},
	}
	for _, line := range inputLines {
		if err := writeLabel(w, line.label, line.value); err != nil {
			return err
		}
	}

	if _, err := fmt.Fprintln(w); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w, "Hasil:"); err != nil {
		return err
	}
	resultLines := []struct {
		label string
		value string
	}{
		{"Faktor layanan (z)", FormatDecimal(report.ServiceFactor, 4)},
		{"Safety stock", FormatCount(report.SafetyStock) + " unit"},
		{"Titik pesan ulang (ROP)", FormatCount(report.ReorderPoint) + " unit"},
		{"Posisi stok", FormatCount(report.InventoryPosition) + " unit"},
		{"Sisa hari ke ROP", formatDaysUntil(report.DaysUntilReorder)},
		{"Perkiraan stok habis", FormatDecimal(report.DaysOfCover, 1) + " hari"},
		{"Status stok", report.StockStatus},
		{"Kekurangan ke ROP", FormatCount(report.ShortfallToReorder) + " unit"},
		{"Saran", report.Recommendation},
	}
	for _, line := range resultLines {
		if err := writeLabel(w, line.label, line.value); err != nil {
			return err
		}
	}

	if _, err := fmt.Fprintln(w); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w, "Rencana pesanan:"); err != nil {
		return err
	}
	planLines := []struct {
		label string
		value string
	}{
		{"Permintaan tahunan",
			FormatCount(int64(math.Round(report.AnnualDemand))) + " unit"},
		{"EOQ", FormatCount(report.EconomicOrderQty) + " unit"},
		{"Jumlah pesan sekali kirim", FormatCount(report.OrderQuantity) + " unit"},
		{"Nilai pesanan", FormatRupiah(report.OrderValue)},
		{"Pesanan per tahun", FormatDecimal(report.OrdersPerYear, 1) + " kali"},
		{"Siklus pesan", FormatDecimal(report.OrderCycleDays, 1) + " hari"},
		{"Biaya pesan per tahun", FormatRupiah(report.AnnualOrderCost)},
		{"Biaya simpan per tahun", FormatRupiah(report.AnnualHoldingCost)},
		{"Total biaya persediaan", FormatRupiah(report.AnnualInventoryCost)},
	}
	for _, line := range planLines {
		if err := writeLabel(w, line.label, line.value); err != nil {
			return err
		}
	}

	return nil
}

func writeLabel(w io.Writer, label, value string) error {
	_, err := fmt.Fprintf(w, "%-28s: %s\n", label, value)
	return err
}

func formatDaysUntil(value float64) string {
	if value < 0 {
		return "lewat " + FormatDecimal(-value, 1) + " hari"
	}
	return FormatDecimal(value, 1) + " hari"
}

// WriteJSON prints the report as indented JSON.
func WriteJSON(w io.Writer, report Report) error {
	encoder := json.NewEncoder(w)
	encoder.SetIndent("", "  ")
	return encoder.Encode(report)
}

// WriteCSV prints the full report as metric rows for spreadsheets.
func WriteCSV(w io.Writer, report Report) error {
	config := report.Config
	rows := [][]string{
		{"metrik", "nilai"},
		{"permintaan_harian", formatFloat(config.DailyDemand, 4)},
		{"deviasi_permintaan_harian", formatFloat(config.DemandDeviation, 4)},
		{"lead_time_hari", formatFloat(config.LeadTimeDays, 4)},
		{"tingkat_layanan_persen", formatFloat(config.ServiceLevelPct, 4)},
		{"stok_di_tangan", strconv.FormatInt(config.CurrentStock, 10)},
		{"stok_dalam_perjalanan", strconv.FormatInt(config.IncomingStock, 10)},
		{"harga_beli_per_unit", strconv.FormatInt(config.UnitPrice, 10)},
		{"biaya_simpan_persen", formatFloat(config.HoldingPct, 4)},
		{"biaya_per_pesanan", strconv.FormatInt(config.OrderCost, 10)},
		{"kelipatan_pesanan", strconv.FormatInt(config.OrderMultiple, 10)},
		{"faktor_layanan", formatFloat(report.ServiceFactor, 6)},
		{"safety_stock", strconv.FormatInt(report.SafetyStock, 10)},
		{"titik_pesan_ulang", strconv.FormatInt(report.ReorderPoint, 10)},
		{"posisi_stok", strconv.FormatInt(report.InventoryPosition, 10)},
		{"sisa_hari_ke_rop", formatFloat(report.DaysUntilReorder, 6)},
		{"perkiraan_stok_habis_hari", formatFloat(report.DaysOfCover, 6)},
		{"status_stok", report.StockStatus},
		{"kekurangan_ke_rop", strconv.FormatInt(report.ShortfallToReorder, 10)},
		{"saran", report.Recommendation},
		{"permintaan_tahunan", formatFloat(report.AnnualDemand, 4)},
		{"eoq", strconv.FormatInt(report.EconomicOrderQty, 10)},
		{"jumlah_pesan", strconv.FormatInt(report.OrderQuantity, 10)},
		{"nilai_pesanan", strconv.FormatInt(report.OrderValue, 10)},
		{"pesanan_per_tahun", formatFloat(report.OrdersPerYear, 6)},
		{"siklus_pesan_hari", formatFloat(report.OrderCycleDays, 6)},
		{"biaya_simpan_per_unit", strconv.FormatInt(report.HoldingCostPerUnit, 10)},
		{"biaya_pesan_tahunan", strconv.FormatInt(report.AnnualOrderCost, 10)},
		{"biaya_simpan_tahunan", strconv.FormatInt(report.AnnualHoldingCost, 10)},
		{"total_biaya_persediaan", strconv.FormatInt(report.AnnualInventoryCost, 10)},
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
