package main

import (
	"encoding/csv"
	"encoding/json"
	"fmt"
	"io"
	"strconv"
)

func yesNo(value bool) string {
	if value {
		return "Ya"
	}
	return "Tidak"
}

// WriteText prints the human readable negotiation comparison report.
func WriteText(w io.Writer, report Report) error {
	config := report.Config
	if _, err := fmt.Fprintln(w, "Kalkulator Negosiasi Supplier"); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w, "============================="); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w); err != nil {
		return err
	}

	sections := []struct {
		title string
		lines []struct {
			label string
			value string
		}
	}{
		{
			title: "Input:",
			lines: []struct {
				label string
				value string
			}{
				{"Harga beli sekarang", FormatRupiah(config.BuyPriceNow)},
				{"MOQ sekarang", FormatCount(config.MOQNow) + " unit"},
				{"Harga nego", FormatRupiah(config.BuyPriceOffer)},
				{"MOQ nego", FormatCount(config.MOQOffer) + " unit"},
				{"Harga jual", FormatRupiah(config.SellPrice)},
				{"Biaya marketplace", FormatDecimal(config.FeePercent, 1) + "%"},
				{"Penjualan bulanan", FormatCount(int64(config.MonthlySales)) + " unit"},
				{"Kas tersedia", FormatRupiah(config.CashAvailable)},
				{"Biaya modal", FormatDecimal(config.CapitalCostPercent, 1) + "% per bulan"},
			},
		},
		{
			title: "Perbandingan per unit:",
			lines: []struct {
				label string
				value string
			}{
				{"Omzet bersih per unit", FormatRupiah(report.NetRevenuePerUnit)},
				{"Margin sekarang", fmt.Sprintf("%s (%s%%)",
					FormatRupiah(report.MarginNow),
					FormatDecimal(report.MarginPercentNow, 1))},
				{"Margin nego", fmt.Sprintf("%s (%s%%)",
					FormatRupiah(report.MarginOffer),
					FormatDecimal(report.MarginPercentOffer, 1))},
				{"Selisih harga beli", FormatRupiah(report.PriceSavingPerUnit) + " per unit"},
			},
		},
		{
			title: "Perbandingan per pesanan:",
			lines: []struct {
				label string
				value string
			}{
				{"Modal pesanan sekarang", FormatRupiah(report.CostBatchNow)},
				{"Modal pesanan nego", FormatRupiah(report.CostBatchOffer)},
				{"Tambahan modal", FormatRupiah(report.ExtraCapital)},
				{"Modal yang dibebaskan", FormatRupiah(report.CapitalFreed)},
				{"Tambahan unit", FormatCount(report.AdditionalUnits) + " unit"},
				{"Cover sekarang", FormatDecimal(report.CoverageMonthsNow, 2) + " bulan"},
				{"Cover nego", FormatDecimal(report.CoverageMonthsOffer, 2) + " bulan"},
				{"Laba pesanan sekarang", FormatRupiah(report.BatchProfitNow)},
				{"Laba pesanan nego", FormatRupiah(report.BatchProfitOffer)},
				{"Selisih laba pesanan", FormatRupiah(report.BatchProfitDifference)},
				{"Kas cukup", yesNo(report.Affordable)},
				{"Sisa kas setelah beli", FormatRupiah(report.CashAfterPurchase)},
				{"Kekurangan kas", FormatRupiah(report.CashShortfall)},
			},
		},
		{
			title: "Dampak bulanan:",
			lines: []struct {
				label string
				value string
			}{
				{"Laba bulanan sekarang", FormatRupiah(report.MonthlyProfitNow)},
				{"Laba bulanan nego", FormatRupiah(report.MonthlyProfitOffer)},
				{"Tambahan laba kotor bulanan", FormatRupiah(report.MonthlyGrossGain)},
				{"Biaya modal tambahan", FormatRupiah(report.MonthlyCapitalCost)},
				{"Manfaat bersih bulanan", FormatRupiah(report.NetMonthlyBenefit)},
				{"Batas biaya modal", FormatDecimal(report.MaxCapitalCostPercent, 1) + "% per bulan"},
				{"Perkiraan balik tambahan modal", FormatDecimal(report.PaybackMonths, 1) + " bulan"},
				{"Status", report.Status},
				{"Saran", report.Recommendation},
			},
		},
	}

	for _, section := range sections {
		if _, err := fmt.Fprintln(w, section.title); err != nil {
			return err
		}
		for _, line := range section.lines {
			if _, err := fmt.Fprintf(w, "%-32s: %s\n", line.label, line.value); err != nil {
				return err
			}
		}
		if _, err := fmt.Fprintln(w); err != nil {
			return err
		}
	}
	return nil
}

// WriteJSON prints the report as indented JSON.
func WriteJSON(w io.Writer, report Report) error {
	encoder := json.NewEncoder(w)
	encoder.SetIndent("", "  ")
	return encoder.Encode(report)
}

// WriteCSV prints one header row and one data row for spreadsheets.
func WriteCSV(w io.Writer, report Report) error {
	config := report.Config
	row := []string{
		formatFloat(config.BuyPriceNow, 2),
		strconv.FormatInt(config.MOQNow, 10),
		formatFloat(config.BuyPriceOffer, 2),
		strconv.FormatInt(config.MOQOffer, 10),
		formatFloat(config.SellPrice, 2),
		formatFloat(config.FeePercent, 2),
		formatFloat(config.MonthlySales, 2),
		formatFloat(config.CashAvailable, 2),
		formatFloat(config.CapitalCostPercent, 2),
		formatFloat(report.NetRevenuePerUnit, 2),
		formatFloat(report.MarginNow, 2),
		formatFloat(report.MarginOffer, 2),
		formatFloat(report.MarginPercentNow, 2),
		formatFloat(report.MarginPercentOffer, 2),
		formatFloat(report.PriceSavingPerUnit, 2),
		formatFloat(report.CostBatchNow, 2),
		formatFloat(report.CostBatchOffer, 2),
		formatFloat(report.ExtraCapital, 2),
		formatFloat(report.CapitalFreed, 2),
		strconv.FormatInt(report.AdditionalUnits, 10),
		formatFloat(report.CoverageMonthsNow, 4),
		formatFloat(report.CoverageMonthsOffer, 4),
		formatFloat(report.BatchProfitNow, 2),
		formatFloat(report.BatchProfitOffer, 2),
		formatFloat(report.BatchProfitDifference, 2),
		formatFloat(report.MonthlyProfitNow, 2),
		formatFloat(report.MonthlyProfitOffer, 2),
		formatFloat(report.MonthlyGrossGain, 2),
		formatFloat(report.MonthlyCapitalCost, 2),
		formatFloat(report.NetMonthlyBenefit, 2),
		formatFloat(report.MaxCapitalCostPercent, 2),
		formatFloat(report.PaybackMonths, 2),
		strconv.FormatBool(report.Affordable),
		formatFloat(report.CashAfterPurchase, 2),
		formatFloat(report.CashShortfall, 2),
		report.Status,
	}
	header := []string{
		"harga_beli_sekarang", "moq_sekarang", "harga_beli_nego", "moq_nego",
		"harga_jual", "biaya_persen", "penjualan_bulanan", "kas",
		"biaya_modal_persen", "omzet_bersih_per_unit", "margin_sekarang",
		"margin_nego", "margin_persen_sekarang", "margin_persen_nego",
		"selisih_harga_beli", "modal_pesanan_sekarang", "modal_pesanan_nego",
		"tambahan_modal", "modal_dibebaskan", "tambahan_unit",
		"cover_bulan_sekarang", "cover_bulan_nego", "laba_pesanan_sekarang",
		"laba_pesanan_nego", "selisih_laba_pesanan", "laba_bulanan_sekarang",
		"laba_bulanan_nego", "tambahan_laba_kotor_bulanan",
		"biaya_modal_tambahan", "manfaat_bersih_bulanan",
		"batas_biaya_modal_persen", "waktu_balik_bulan", "kas_cukup",
		"sisa_kas_setelah_beli", "kekurangan_kas", "status",
	}

	writer := csv.NewWriter(w)
	if err := writer.Write(header); err != nil {
		return err
	}
	if err := writer.Write(row); err != nil {
		return err
	}
	writer.Flush()
	return writer.Error()
}

func formatFloat(value float64, decimals int) string {
	return strconv.FormatFloat(value, 'f', decimals, 64)
}
