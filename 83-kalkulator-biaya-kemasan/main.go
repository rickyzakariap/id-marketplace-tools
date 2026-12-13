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
		OrdersPerMonth:     1200,
		SellingPrice:       150000,
		ProductCost:        85000,
		ShippingCost:       18000,
		DamageAdminCost:    5000,
		MaterialA:          1800,
		DamageRateA:        4.5,
		MaterialB:          3200,
		DamageRateB:        1.2,
		TargetPackagingPct: 3,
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
	set := flag.NewFlagSet("kalkulator-biaya-kemasan", flag.ContinueOnError)
	set.SetOutput(io.Discard)

	orders := set.Int64("pesanan", config.OrdersPerMonth,
		"jumlah pesanan yang dikirim per bulan")
	sellingPrice := set.Int64("harga-jual", config.SellingPrice,
		"harga jual rata-rata per pesanan")
	productCost := set.Int64("hpp", config.ProductCost,
		"hpp atau nilai barang per pesanan")
	shippingCost := set.Int64("ongkir", config.ShippingCost,
		"ongkir pengganti saat barang rusak")
	adminCost := set.Int64("admin-rusak", config.DamageAdminCost,
		"biaya admin dan komunikasi per kejadian rusak")
	materialA := set.Int64("kemasan-a", config.MaterialA,
		"biaya bahan kemasan A per paket")
	damageA := set.Float64("rusak-a", config.DamageRateA,
		"persentase pesanan rusak dengan kemasan A")
	materialB := set.Int64("kemasan-b", config.MaterialB,
		"biaya bahan kemasan B per paket")
	damageB := set.Float64("rusak-b", config.DamageRateB,
		"persentase pesanan rusak dengan kemasan B")
	target := set.Float64("target-kemasan", config.TargetPackagingPct,
		"batas biaya kemasan dalam persen dari harga jual")
	jsonOutput := set.Bool("json", false, "keluarkan hasil sebagai JSON")
	csvOutput := set.Bool("csv", false, "keluarkan hasil sebagai CSV")

	if err := set.Parse(args); err != nil {
		return Config{}, "", err
	}
	if *jsonOutput && *csvOutput {
		return Config{}, "", errors.New("pilih salah satu: -json atau -csv")
	}
	if set.NArg() > 0 {
		return Config{}, "", fmt.Errorf("argumen tidak dikenal: %s",
			strings.Join(set.Args(), " "))
	}

	format := "text"
	if *jsonOutput {
		format = "json"
	}
	if *csvOutput {
		format = "csv"
	}

	return Config{
		OrdersPerMonth:     *orders,
		SellingPrice:       *sellingPrice,
		ProductCost:        *productCost,
		ShippingCost:       *shippingCost,
		DamageAdminCost:    *adminCost,
		MaterialA:          *materialA,
		DamageRateA:        *damageA,
		MaterialB:          *materialB,
		DamageRateB:        *damageB,
		TargetPackagingPct: *target,
	}, format, nil
}

func printUsage(w io.Writer) {
	fmt.Fprintln(w, "Kalkulator Biaya Kemasan")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Bandingkan biaya bahan kemasan dengan biaya kerusakan saat pengiriman,")
	fmt.Fprintln(w, "lalu cari kemasan yang paling murah per pesanan.")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Pemakaian:")
	fmt.Fprintln(w, "  go run . [flag]")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Flag:")
	fmt.Fprintln(w, "  -pesanan int         pesanan per bulan (default 1200)")
	fmt.Fprintln(w, "  -harga-jual int      harga jual per pesanan (default 150000)")
	fmt.Fprintln(w, "  -hpp int             hpp per pesanan (default 85000)")
	fmt.Fprintln(w, "  -ongkir int          ongkir pengganti per kejadian (default 18000)")
	fmt.Fprintln(w, "  -admin-rusak int     biaya admin per kejadian rusak (default 5000)")
	fmt.Fprintln(w, "  -kemasan-a int       biaya bahan kemasan A (default 1800)")
	fmt.Fprintln(w, "  -rusak-a float       persen pesanan rusak kemasan A (default 4.5)")
	fmt.Fprintln(w, "  -kemasan-b int       biaya bahan kemasan B (default 3200)")
	fmt.Fprintln(w, "  -rusak-b float       persen pesanan rusak kemasan B (default 1.2)")
	fmt.Fprintln(w, "  -target-kemasan float batas biaya kemasan persen (default 3)")
	fmt.Fprintln(w, "  -json                keluarkan hasil sebagai JSON")
	fmt.Fprintln(w, "  -csv                 keluarkan hasil sebagai CSV")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Contoh:")
	fmt.Fprintln(w, "  go run .")
	fmt.Fprintln(w, "  go run . -pesanan 2500 -rusak-a 6 -rusak-b 0.8")
	fmt.Fprintln(w, "  go run . -kemasan-b 4500 -rusak-b 0.3 -json")
	fmt.Fprintln(w, "  go run . -csv > biaya-kemasan.csv")
}
