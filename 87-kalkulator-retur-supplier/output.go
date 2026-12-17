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
	if _, err := fmt.Fprintln(w, "Kalkulator Retur Supplier"); err != nil {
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
		{"Unit diterima per bulan", FormatCount(config.UnitsReceived) + " unit"},
		{"Unit rusak per bulan", FormatCount(config.DefectiveUnits) + " unit"},
		{"Klaim per bulan", FormatCount(config.ClaimsPerMonth) + " kali"},
		{"HPP per unit", FormatRupiah(config.ProductCost)},
		{"Ongkir masuk per unit", FormatRupiah(config.InboundShip)},
		{"Ongkir kirim balik per unit", FormatRupiah(config.ReturnShip)},
		{"Biaya admin per klaim", FormatRupiah(config.ClaimAdmin)},
		{"Nilai klaim per unit", FormatRupiah(config.ClaimValue)},
		{"Peluang klaim disetujui", FormatPercent(config.ApprovalRate)},
		{"Harga jual barang cacat", FormatRupiah(config.DefectPrice)},
		{"Ambang tingkat cacat", FormatPercent(config.DefectLimit)},
	}
	for _, line := range inputLines {
		if err := writeLabel(w, line.label, line.value); err != nil {
			return err
		}
	}

	if _, err := fmt.Fprintln(w); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w, "Ringkasan bulanan:"); err != nil {
		return err
	}
	summaryLines := []struct {
		label string
		value string
	}{
		{"Tingkat barang rusak", FormatPercent(report.DefectRatePct)},
		{"Modal per unit rusak", FormatRupiah(report.CapitalPerUnit)},
		{"Modal tertahan di barang rusak", FormatRupiah(report.TiedCapital)},
		{"Nilai klaim dicari", FormatRupiah(report.ClaimSought)},
		{"Biaya klaim", FormatRupiah(report.ClaimCost)},
		{"Nilai klaim harapan", FormatRupiah(report.ExpectedClaim)},
		{"Hasil klaim bersih", FormatRupiah(report.ClaimNet)},
		{"Hasil jual barang cacat", FormatRupiah(report.SellAsDefect)},
		{"Hasil buang", FormatRupiah(report.DiscardValue)},
		{"Opsi terbaik", report.BestOption},
		{"Pemulihan terbaik", FormatRupiah(report.BestRecovery)},
		{"Kerugian bersih per bulan", FormatRupiah(report.MonthlyLoss)},
		{"Kerugian bersih per tahun", FormatRupiah(report.AnnualLoss)},
		{"Kerugian per unit rusak", FormatRupiah(roundRupiah(report.LossPerUnit))},
		{"Rasio pemulihan modal", FormatPercent(report.RecoveryRatioPct)},
	}
	for _, line := range summaryLines {
		if err := writeLabel(w, line.label, line.value); err != nil {
			return err
		}
	}

	if _, err := fmt.Fprintln(w); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w, "Titik impas peluang klaim:"); err != nil {
		return err
	}
	breakEvenLines := []struct {
		label string
		value string
	}{
		{"Titik impas lawan jual cacat", breakEvenText(
			report.BreakEvenSellPct, report.BreakEvenSellOK)},
		{"Titik impas lawan buang", breakEvenText(
			report.BreakEvenDiscardPct, report.BreakEvenDiscardOK)},
	}
	for _, line := range breakEvenLines {
		if err := writeLabel(w, line.label, line.value); err != nil {
			return err
		}
	}

	if _, err := fmt.Fprintln(w); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w, "Peringatan:"); err != nil {
		return err
	}
	if len(report.Warnings) == 0 {
		if _, err := fmt.Fprintln(w, "- Tidak ada"); err != nil {
			return err
		}
	} else {
		for _, warning := range report.Warnings {
			if _, err := fmt.Fprintf(w, "- %s\n", warning); err != nil {
				return err
			}
		}
	}

	if _, err := fmt.Fprintln(w); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w, "Kesimpulan:"); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w, report.Verdict); err != nil {
		return err
	}
	return nil
}

func breakEvenText(value float64, valid bool) string {
	if !valid {
		return "di luar 0 sampai 100 persen"
	}
	return FormatPercent(value)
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
		{"unit_diterima", strconv.FormatInt(config.UnitsReceived, 10)},
		{"unit_rusak", strconv.FormatInt(config.DefectiveUnits, 10)},
		{"klaim_per_bulan", strconv.FormatInt(config.ClaimsPerMonth, 10)},
		{"hpp_per_unit", strconv.FormatInt(config.ProductCost, 10)},
		{"ongkir_masuk_per_unit", strconv.FormatInt(config.InboundShip, 10)},
		{"ongkir_kirim_balik_per_unit", strconv.FormatInt(config.ReturnShip, 10)},
		{"biaya_admin_per_klaim", strconv.FormatInt(config.ClaimAdmin, 10)},
		{"nilai_klaim_per_unit", strconv.FormatInt(config.ClaimValue, 10)},
		{"peluang_setuju_persen", formatFloat(config.ApprovalRate, 4)},
		{"harga_jual_barang_cacat", strconv.FormatInt(config.DefectPrice, 10)},
		{"ambang_tingkat_cacat_persen", formatFloat(config.DefectLimit, 4)},
		{"tingkat_barang_rusak_persen", formatFloat(report.DefectRatePct, 4)},
		{"modal_per_unit_rusak", strconv.FormatInt(report.CapitalPerUnit, 10)},
		{"modal_tertahan", strconv.FormatInt(report.TiedCapital, 10)},
		{"nilai_klaim_dicari", strconv.FormatInt(report.ClaimSought, 10)},
		{"biaya_klaim", strconv.FormatInt(report.ClaimCost, 10)},
		{"nilai_klaim_harapan", strconv.FormatInt(report.ExpectedClaim, 10)},
		{"hasil_klaim_bersih", strconv.FormatInt(report.ClaimNet, 10)},
		{"hasil_jual_barang_cacat", strconv.FormatInt(report.SellAsDefect, 10)},
		{"hasil_buang", strconv.FormatInt(report.DiscardValue, 10)},
		{"opsi_terbaik", report.BestOption},
		{"pemulihan_terbaik", strconv.FormatInt(report.BestRecovery, 10)},
		{"kerugian_bulanan", strconv.FormatInt(report.MonthlyLoss, 10)},
		{"kerugian_tahunan", strconv.FormatInt(report.AnnualLoss, 10)},
		{"kerugian_per_unit_rusak", formatFloat(report.LossPerUnit, 4)},
		{"rasio_pemulihan_persen", formatFloat(report.RecoveryRatioPct, 4)},
		{"titik_impas_lawan_jual_persen", formatFloat(report.BreakEvenSellPct, 4)},
		{"titik_impas_lawan_jual_valid", strconv.FormatBool(report.BreakEvenSellOK)},
		{"titik_impas_lawan_buang_persen", formatFloat(report.BreakEvenDiscardPct, 4)},
		{"titik_impas_lawan_buang_valid", strconv.FormatBool(report.BreakEvenDiscardOK)},
		{"kesimpulan", report.Verdict},
		{"peringatan", joinWarnings(report.Warnings)},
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

func joinWarnings(warnings []string) string {
	text := ""
	for index, warning := range warnings {
		if index > 0 {
			text += " | "
		}
		text += warning
	}
	return text
}

func formatFloat(value float64, decimals int) string {
	return strconv.FormatFloat(value, 'f', decimals, 64)
}
