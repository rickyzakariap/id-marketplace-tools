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
	if _, err := fmt.Fprintln(w, "Kalkulator Biaya Gudang"); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w, "======================="); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w); err != nil {
		return err
	}

	configLines := []struct {
		label string
		value string
	}{
		{"Luas gudang", FormatDecimal(config.AreaM2, 1) + " m2"},
		{"Sewa per m2", FormatRupiah(config.RentPerM2)},
		{"Service, listrik, air", FormatRupiah(config.ServiceCost)},
		{"Gaji staf gudang", FormatRupiah(config.StaffCost)},
		{"Penyusutan peralatan", FormatRupiah(config.EquipmentCost)},
		{"Biaya lain", FormatRupiah(config.OtherCost)},
		{"Pesanan per bulan", FormatCount(int64(config.OrdersPerMonth))},
		{"Stok rata-rata", FormatCount(int64(config.AverageStock)) + " unit"},
		{"Isi per karton", FormatCount(int64(config.UnitsPerCarton)) + " unit"},
		{"Dimensi karton", fmt.Sprintf("%s x %s x %s cm",
			FormatDecimal(config.CartonLengthCM, 1),
			FormatDecimal(config.CartonWidthCM, 1),
			FormatDecimal(config.CartonHeightCM, 1))},
		{"Volume karton", FormatDecimal(report.CartonVolumeLiters, 1) + " liter"},
		{"Tumpukan per posisi", FormatCount(int64(config.StackHeight)) + " karton"},
		{"Lorong dan gang", FormatPercent(config.AislePct)},
	}
	for _, line := range configLines {
		if err := writeLabel(w, line.label, line.value); err != nil {
			return err
		}
	}

	if _, err := fmt.Fprintln(w); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w, "Biaya bulanan:"); err != nil {
		return err
	}
	costLines := []struct {
		label string
		value string
	}{
		{"Sewa gudang", FormatRupiah(report.Rent)},
		{"Biaya tetap bulanan", FormatRupiah(report.FixedMonthly)},
		{"Handling barang masuk", FormatRupiah(report.InboundCost)},
		{"Handling pesanan keluar", FormatRupiah(report.OutboundCost)},
		{"Total biaya bulanan", FormatRupiah(report.TotalMonthly)},
		{"Biaya tetap per m2", FormatRupiah(report.CostPerM2)},
		{"Biaya per pesanan", FormatRupiah(report.CostPerOrder)},
		{"Simpan per unit per bulan", FormatRupiah(report.StoragePerUnitMonth)},
		{"Simpan per unit per hari", FormatRupiah(report.StoragePerUnitDay)},
		{"Handling per pesanan", FormatRupiah(report.HandlingPerOrder)},
	}
	for _, line := range costLines {
		if err := writeLabel(w, line.label, line.value); err != nil {
			return err
		}
	}

	if _, err := fmt.Fprintln(w); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w, "Kapasitas ruang:"); err != nil {
		return err
	}
	spaceLines := []struct {
		label string
		value string
	}{
		{"Luas lantai per karton", FormatDecimal(report.CartonFootprintM2, 2) + " m2"},
		{"Luas efektif", FormatDecimal(report.UsableAreaM2, 1) + " m2"},
		{"Posisi karton", FormatCount(report.CartonPositions)},
		{"Kapasitas karton", FormatCount(report.CapacityCartons)},
		{"Kapasitas unit", FormatCount(report.CapacityUnits)},
		{"Karton terpakai", FormatCount(report.CartonsStored)},
		{"Luas dibutuhkan", FormatDecimal(report.AreaNeededM2, 1) + " m2"},
	}
	for _, line := range spaceLines {
		if err := writeLabel(w, line.label, line.value); err != nil {
			return err
		}
	}
	if report.FreeAreaM2 >= 0 {
		if err := writeLabel(w, "Sisa luas",
			FormatDecimal(report.FreeAreaM2, 1)+" m2"); err != nil {
			return err
		}
	} else {
		if err := writeLabel(w, "Kekurangan luas",
			FormatDecimal(-report.FreeAreaM2, 1)+" m2"); err != nil {
			return err
		}
	}
	if err := writeLabel(w, "Pemakaian ruang", FormatPercent(report.UtilizationPct)); err != nil {
		return err
	}
	if err := writeLabel(w, "Status ruang", report.SpaceStatus); err != nil {
		return err
	}

	if _, err := fmt.Fprintln(w); err != nil {
		return err
	}
	if _, err := fmt.Fprintln(w, "Perbandingan 3PL:"); err != nil {
		return err
	}
	if !report.HasThirdParty {
		if err := writeLabel(w, "Biaya 3PL per bulan", "belum diisi"); err != nil {
			return err
		}
		return writeLabel(w, "Kesimpulan", report.Cheaper)
	}

	if err := writeLabel(w, "Biaya 3PL per bulan",
		FormatRupiah(report.ThirdPartyTotal)); err != nil {
		return err
	}
	if err := writeLabel(w, "3PL per pesanan efektif",
		FormatRupiah(report.ThirdPartyPerOrder)); err != nil {
		return err
	}
	switch {
	case report.Difference > 0:
		if err := writeLabel(w, "3PL lebih hemat",
			FormatRupiah(report.Difference)); err != nil {
			return err
		}
	case report.Difference < 0:
		if err := writeLabel(w, "Gudang sendiri hemat",
			FormatRupiah(-report.Difference)); err != nil {
			return err
		}
	default:
		if err := writeLabel(w, "Selisih biaya", FormatRupiah(0)); err != nil {
			return err
		}
	}
	if err := writeLabel(w, "Kesimpulan", report.Cheaper); err != nil {
		return err
	}

	if !report.BreakEvenPossible {
		if err := writeLabel(w, "Titik impas volume", "tidak tersedia"); err != nil {
			return err
		}
		return writeLabel(w, "Catatan",
			"tarif 3PL per pesanan tidak lebih tinggi dari biaya keluar sendiri")
	}
	if report.BreakEvenOrders == 0 {
		if err := writeLabel(w, "Titik impas volume", "tercapai sejak volume kecil"); err != nil {
			return err
		}
		return writeLabel(w, "Status titik impas", "tercapai")
	}

	if err := writeLabel(w, "Titik impas volume",
		FormatCount(int64(report.BreakEvenOrders))+" pesanan per bulan"); err != nil {
		return err
	}
	if report.BreakEvenReached {
		return writeLabel(w, "Status titik impas", "tercapai")
	}
	remaining := report.BreakEvenOrders - config.OrdersPerMonth
	return writeLabel(w, "Status titik impas", fmt.Sprintf(
		"belum tercapai, perlu %s pesanan lagi", FormatCount(int64(remaining))))
}

func writeLabel(w io.Writer, label, value string) error {
	_, err := fmt.Fprintf(w, "%-28s: %s\n", label, value)
	return err
}

// WriteJSON prints the report as indented JSON.
func WriteJSON(w io.Writer, report Report) error {
	encoder := json.NewEncoder(w)
	encoder.SetIndent("", "  ")
	return encoder.Encode(report)
}

// WriteCSV prints the monthly cost breakdown for spreadsheets.
func WriteCSV(w io.Writer, report Report) error {
	writer := csv.NewWriter(w)
	rows := [][]string{
		{"komponen", "biaya_bulanan"},
		{"sewa", strconv.FormatInt(report.Rent, 10)},
		{"service_listrik_air", strconv.FormatInt(report.Config.ServiceCost, 10)},
		{"gaji_staf", strconv.FormatInt(report.Config.StaffCost, 10)},
		{"penyusutan_peralatan", strconv.FormatInt(report.Config.EquipmentCost, 10)},
		{"biaya_lain", strconv.FormatInt(report.Config.OtherCost, 10)},
		{"handling_masuk", strconv.FormatInt(report.InboundCost, 10)},
		{"handling_keluar", strconv.FormatInt(report.OutboundCost, 10)},
		{"total", strconv.FormatInt(report.TotalMonthly, 10)},
	}
	for _, row := range rows {
		if err := writer.Write(row); err != nil {
			return err
		}
	}
	writer.Flush()
	return writer.Error()
}
