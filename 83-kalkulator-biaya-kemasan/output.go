package main

import (
	"encoding/csv"
	"encoding/json"
	"fmt"
	"io"
	"strconv"
)

// WriteText prints the human readable report.
func WriteText(w io.Writer, report Report) error {
	config := report.Config
	if _, err := fmt.Fprintln(w, "Kalkulator Biaya Kemasan"); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w, "=========================="); err != nil {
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
		{"Pesanan per bulan", FormatCount(config.OrdersPerMonth) + " pesanan"},
		{"Harga jual per pesanan", FormatRupiah(config.SellingPrice)},
		{"HPP per pesanan", FormatRupiah(config.ProductCost)},
		{"Ongkir pengganti", FormatRupiah(config.ShippingCost)},
		{"Biaya admin kerusakan", FormatRupiah(config.DamageAdminCost)},
		{"Kemasan A", FormatRupiah(config.MaterialA) + " per paket"},
		{"Tingkat rusak A", FormatPercent(config.DamageRateA)},
		{"Kemasan B", FormatRupiah(config.MaterialB) + " per paket"},
		{"Tingkat rusak B", FormatPercent(config.DamageRateB)},
		{"Target biaya kemasan", FormatPercent(config.TargetPackagingPct)},
	}
	for _, line := range inputLines {
		if err := writeLabel(w, line.label, line.value); err != nil {
			return err
		}
	}

	if _, err := fmt.Fprintln(w); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w, "Biaya per pesanan:"); err != nil {
		return err
	}
	perOrderLines := []struct {
		label string
		value string
	}{
		{"Biaya kerusakan per kejadian",
			FormatRupiah(report.DamageCostPerIncident)},
		{"Kemasan A bahan",
			FormatRupiah(report.OptionA.MaterialCost) + " per paket"},
		{"Kemasan A kerusakan",
			FormatRupiah(report.OptionA.DamageCostPerOrder) + " per pesanan"},
		{"Kemasan A total",
			FormatRupiah(report.OptionA.EffectiveCostPerOrder) + " per pesanan"},
		{"Kemasan B bahan",
			FormatRupiah(report.OptionB.MaterialCost) + " per paket"},
		{"Kemasan B kerusakan",
			FormatRupiah(report.OptionB.DamageCostPerOrder) + " per pesanan"},
		{"Kemasan B total",
			FormatRupiah(report.OptionB.EffectiveCostPerOrder) + " per pesanan"},
		{"Kemasan lebih murah", report.CheaperOption},
		{"Selisih per pesanan", FormatRupiah(report.SavingsPerOrder)},
	}
	for _, line := range perOrderLines {
		if err := writeLabel(w, line.label, line.value); err != nil {
			return err
		}
	}

	if _, err := fmt.Fprintln(w); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w, "Biaya bulanan dan tahunan:"); err != nil {
		return err
	}
	monthlyLines := []struct {
		label string
		value string
	}{
		{"Kemasan A bahan", FormatRupiah(report.OptionA.MonthlyMaterial)},
		{"Kemasan A kerusakan", FormatRupiah(report.OptionA.MonthlyDamage)},
		{"Kemasan A total", FormatRupiah(report.OptionA.MonthlyTotal) + " per bulan"},
		{"Kemasan B bahan", FormatRupiah(report.OptionB.MonthlyMaterial)},
		{"Kemasan B kerusakan", FormatRupiah(report.OptionB.MonthlyDamage)},
		{"Kemasan B total", FormatRupiah(report.OptionB.MonthlyTotal) + " per bulan"},
		{"Hemat per bulan", FormatRupiah(report.SavingsMonthly)},
		{"Hemat per tahun", FormatRupiah(report.SavingsAnnual)},
		{"Kejadian rusak A", FormatDecimal(report.MonthlyIncidentsA, 1) + " per bulan"},
		{"Kejadian rusak B", FormatDecimal(report.MonthlyIncidentsB, 1) + " per bulan"},
		{"Penurunan kerusakan", FormatPercent(report.DamageReductionPct)},
	}
	for _, line := range monthlyLines {
		if err := writeLabel(w, line.label, line.value); err != nil {
			return err
		}
	}

	if _, err := fmt.Fprintln(w); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w, "Batas biaya kemasan:"); err != nil {
		return err
	}
	limitLines := []struct {
		label string
		value string
	}{
		{"Batas biaya per paket", FormatRupiah(report.MaxMaterialCost)},
		{"Sisa ruang kemasan terpilih", FormatRupiah(report.MaterialHeadroom)},
		{"Titik impas tingkat rusak A", breakEvenText(report)},
		{"Kesimpulan", report.Verdict},
	}
	for _, line := range limitLines {
		if err := writeLabel(w, line.label, line.value); err != nil {
			return err
		}
	}

	return nil
}

func breakEvenText(report Report) string {
	if !report.BreakEvenValid {
		return "tidak relevan pada data ini"
	}
	return FormatPercent(report.BreakEvenDamageRatePct) +
		" (B lebih murah di atas angka ini)"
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

// WriteCSV prints the full report as metric rows for spreadsheets.
func WriteCSV(w io.Writer, report Report) error {
	config := report.Config
	rows := [][]string{
		{"metrik", "nilai"},
		{"pesanan_per_bulan", strconv.FormatInt(config.OrdersPerMonth, 10)},
		{"harga_jual_per_pesanan", strconv.FormatInt(config.SellingPrice, 10)},
		{"hpp_per_pesanan", strconv.FormatInt(config.ProductCost, 10)},
		{"ongkir_pengganti", strconv.FormatInt(config.ShippingCost, 10)},
		{"biaya_admin_kerusakan", strconv.FormatInt(config.DamageAdminCost, 10)},
		{"kemasan_a", strconv.FormatInt(config.MaterialA, 10)},
		{"tingkat_rusak_a_persen", formatFloat(config.DamageRateA, 4)},
		{"kemasan_b", strconv.FormatInt(config.MaterialB, 10)},
		{"tingkat_rusak_b_persen", formatFloat(config.DamageRateB, 4)},
		{"target_kemasan_persen", formatFloat(config.TargetPackagingPct, 4)},
		{"biaya_kerusakan_per_kejadian",
			strconv.FormatInt(report.DamageCostPerIncident, 10)},
		{"kemasan_a_bahan", strconv.FormatInt(report.OptionA.MaterialCost, 10)},
		{"kemasan_a_kerusakan",
			strconv.FormatInt(report.OptionA.DamageCostPerOrder, 10)},
		{"kemasan_a_total",
			strconv.FormatInt(report.OptionA.EffectiveCostPerOrder, 10)},
		{"kemasan_a_bulanan", strconv.FormatInt(report.OptionA.MonthlyTotal, 10)},
		{"kemasan_a_tahunan", strconv.FormatInt(report.OptionA.AnnualTotal, 10)},
		{"kemasan_a_persen_harga", formatFloat(report.OptionA.PackagingSharePct, 4)},
		{"kemasan_b_bahan", strconv.FormatInt(report.OptionB.MaterialCost, 10)},
		{"kemasan_b_kerusakan",
			strconv.FormatInt(report.OptionB.DamageCostPerOrder, 10)},
		{"kemasan_b_total",
			strconv.FormatInt(report.OptionB.EffectiveCostPerOrder, 10)},
		{"kemasan_b_bulanan", strconv.FormatInt(report.OptionB.MonthlyTotal, 10)},
		{"kemasan_b_tahunan", strconv.FormatInt(report.OptionB.AnnualTotal, 10)},
		{"kemasan_b_persen_harga", formatFloat(report.OptionB.PackagingSharePct, 4)},
		{"kemasan_lebih_murah", report.CheaperOption},
		{"selisih_per_pesanan", strconv.FormatInt(report.SavingsPerOrder, 10)},
		{"hemat_per_bulan", strconv.FormatInt(report.SavingsMonthly, 10)},
		{"hemat_per_tahun", strconv.FormatInt(report.SavingsAnnual, 10)},
		{"kejadian_rusak_a_bulanan", formatFloat(report.MonthlyIncidentsA, 4)},
		{"kejadian_rusak_b_bulanan", formatFloat(report.MonthlyIncidentsB, 4)},
		{"penurunan_kerusakan_persen", formatFloat(report.DamageReductionPct, 4)},
		{"titik_impas_rusak_a_persen",
			formatFloat(report.BreakEvenDamageRatePct, 4)},
		{"titik_impas_valid", strconv.FormatBool(report.BreakEvenValid)},
		{"batas_biaya_per_paket", strconv.FormatInt(report.MaxMaterialCost, 10)},
		{"sisa_ruang_kemasan", strconv.FormatInt(report.MaterialHeadroom, 10)},
		{"kesimpulan", report.Verdict},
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
