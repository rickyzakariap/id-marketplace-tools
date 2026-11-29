package main

import (
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"strings"
)

func defaultConfig() Config {
	return Config{
		AreaM2:               48,
		RentPerM2:            125000,
		ServiceCost:          750000,
		StaffCost:            2800000,
		EquipmentCost:        350000,
		OtherCost:            150000,
		UnitsPerCarton:       24,
		CartonLengthCM:       50,
		CartonWidthCM:        40,
		CartonHeightCM:       40,
		StackHeight:          5,
		AislePct:             25,
		AverageStock:         15000,
		OrdersPerMonth:       1200,
		InboundCartons:       120,
		InboundCostPerCarton: 2000,
		OutboundCostPerOrder: 1200,
		ThirdPartyPerOrder:   7500,
		ThirdPartyPerCarton:  3000,
	}
}

func main() {
	os.Exit(run(os.Args[1:], os.Stdout, os.Stderr))
}

func run(args []string, stdout, stderr io.Writer) int {
	config, format, err := parseFlags(args)
	if err != nil {
		if errors.Is(err, flag.ErrHelp) {
			printUsage(stdout)
			return 0
		}
		fmt.Fprintf(stderr, "error: %v\n\n", err)
		printUsage(stderr)
		return 2
	}

	report, err := Analyze(config)
	if err != nil {
		fmt.Fprintf(stderr, "error: %v\n", err)
		return 2
	}

	switch format {
	case "json":
		err = WriteJSON(stdout, report)
	case "csv":
		err = WriteCSV(stdout, report)
	default:
		err = WriteText(stdout, report)
	}
	if err != nil {
		fmt.Fprintf(stderr, "error: gagal menulis output: %v\n", err)
		return 1
	}
	return 0
}

func parseFlags(args []string) (Config, string, error) {
	config := defaultConfig()
	set := flag.NewFlagSet("kalkulator-biaya-gudang", flag.ContinueOnError)
	set.SetOutput(io.Discard)

	area := set.Float64("luas", config.AreaM2, "luas lantai gudang dalam m2")
	rent := set.Int64("sewa-m2", config.RentPerM2, "sewa per m2 per bulan dalam rupiah")
	service := set.Int64("service", config.ServiceCost,
		"service charge, listrik, air, dan internet per bulan")
	staff := set.Int64("gaji", config.StaffCost, "gaji staf gudang per bulan")
	equipment := set.Int64("peralatan", config.EquipmentCost,
		"penyusutan rak, troli, dan timbangan per bulan")
	other := set.Int64("lain", config.OtherCost, "biaya gudang lain per bulan")
	unitsPerCarton := set.Int("isi-karton", config.UnitsPerCarton, "jumlah unit per karton")
	cartonLength := set.Float64("panjang", config.CartonLengthCM, "panjang karton dalam cm")
	cartonWidth := set.Float64("lebar", config.CartonWidthCM, "lebar karton dalam cm")
	cartonHeight := set.Float64("tinggi", config.CartonHeightCM, "tinggi karton dalam cm")
	stack := set.Int("tumpuk", config.StackHeight, "jumlah karton per tumpukan")
	aisle := set.Float64("lorong", config.AislePct, "persentase luas untuk lorong dan gang")
	stock := set.Int("stok", config.AverageStock, "stok rata-rata dalam unit")
	orders := set.Int("pesanan", config.OrdersPerMonth, "pesanan per bulan")
	inbound := set.Int("karton-masuk", config.InboundCartons, "karton masuk per bulan")
	inboundCost := set.Int64("biaya-masuk", config.InboundCostPerCarton,
		"biaya handling per karton masuk")
	outboundCost := set.Int64("biaya-keluar", config.OutboundCostPerOrder,
		"biaya handling per pesanan keluar")
	thirdPartyOrder := set.Int64("3pl-pesanan", config.ThirdPartyPerOrder,
		"tarif 3PL per pesanan, isi 0 untuk melewati perbandingan")
	thirdPartyCarton := set.Int64("3pl-karton", config.ThirdPartyPerCarton,
		"tarif 3PL per karton masuk")
	jsonOutput := set.Bool("json", false, "keluarkan hasil sebagai JSON")
	csvOutput := set.Bool("csv", false, "keluarkan hasil sebagai CSV")

	if err := set.Parse(args); err != nil {
		return Config{}, "", err
	}
	if *jsonOutput && *csvOutput {
		return Config{}, "", errors.New("pilih salah satu: -json atau -csv")
	}
	if set.NArg() > 0 {
		return Config{}, "", fmt.Errorf("argumen tidak dikenal: %s", strings.Join(set.Args(), " "))
	}

	format := "text"
	if *jsonOutput {
		format = "json"
	}
	if *csvOutput {
		format = "csv"
	}

	return Config{
		AreaM2:               *area,
		RentPerM2:            *rent,
		ServiceCost:          *service,
		StaffCost:            *staff,
		EquipmentCost:        *equipment,
		OtherCost:            *other,
		UnitsPerCarton:       *unitsPerCarton,
		CartonLengthCM:       *cartonLength,
		CartonWidthCM:        *cartonWidth,
		CartonHeightCM:       *cartonHeight,
		StackHeight:          *stack,
		AislePct:             *aisle,
		AverageStock:         *stock,
		OrdersPerMonth:       *orders,
		InboundCartons:       *inbound,
		InboundCostPerCarton: *inboundCost,
		OutboundCostPerOrder: *outboundCost,
		ThirdPartyPerOrder:   *thirdPartyOrder,
		ThirdPartyPerCarton:  *thirdPartyCarton,
	}, format, nil
}

func printUsage(w io.Writer) {
	fmt.Fprintln(w, "Kalkulator Biaya Gudang")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Hitung biaya gudang per bulan, per pesanan, dan per unit, cek kapasitas")
	fmt.Fprintln(w, "ruang, lalu bandingkan dengan tarif fulfillment 3PL.")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Pemakaian:")
	fmt.Fprintln(w, "  go run . [flag]")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Flag:")
	fmt.Fprintln(w, "  -luas float            luas lantai gudang dalam m2 (default 48)")
	fmt.Fprintln(w, "  -sewa-m2 int           sewa per m2 per bulan (default 125000)")
	fmt.Fprintln(w, "  -service int           service, listrik, air, internet (default 750000)")
	fmt.Fprintln(w, "  -gaji int              gaji staf gudang per bulan (default 2800000)")
	fmt.Fprintln(w, "  -peralatan int         penyusutan peralatan per bulan (default 350000)")
	fmt.Fprintln(w, "  -lain int              biaya gudang lain per bulan (default 150000)")
	fmt.Fprintln(w, "  -isi-karton int        unit per karton (default 24)")
	fmt.Fprintln(w, "  -panjang float         panjang karton dalam cm (default 50)")
	fmt.Fprintln(w, "  -lebar float           lebar karton dalam cm (default 40)")
	fmt.Fprintln(w, "  -tinggi float          tinggi karton dalam cm (default 40)")
	fmt.Fprintln(w, "  -tumpuk int            karton per tumpukan (default 5)")
	fmt.Fprintln(w, "  -lorong float          persen luas untuk lorong (default 25)")
	fmt.Fprintln(w, "  -stok int              stok rata-rata dalam unit (default 15000)")
	fmt.Fprintln(w, "  -pesanan int           pesanan per bulan (default 1200)")
	fmt.Fprintln(w, "  -karton-masuk int      karton masuk per bulan (default 120)")
	fmt.Fprintln(w, "  -biaya-masuk int       biaya handling per karton masuk (default 2000)")
	fmt.Fprintln(w, "  -biaya-keluar int      biaya handling per pesanan (default 1200)")
	fmt.Fprintln(w, "  -3pl-pesanan int       tarif 3PL per pesanan (default 7500)")
	fmt.Fprintln(w, "  -3pl-karton int        tarif 3PL per karton masuk (default 3000)")
	fmt.Fprintln(w, "  -json                  keluarkan hasil sebagai JSON")
	fmt.Fprintln(w, "  -csv                   keluarkan hasil sebagai CSV")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Contoh:")
	fmt.Fprintln(w, "  go run .")
	fmt.Fprintln(w, "  go run . -luas 72 -sewa-m2 150000 -pesanan 1800 -stok 20000")
	fmt.Fprintln(w, "  go run . -3pl-pesanan 9000 -3pl-karton 4000 -json")
	fmt.Fprintln(w, "  go run . -csv > biaya-gudang.csv")
}
