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
		BuyPriceNow:        35_000,
		MOQNow:             12,
		BuyPriceOffer:      32_000,
		MOQOffer:           48,
		SellPrice:          75_000,
		FeePercent:         8,
		MonthlySales:       80,
		CashAvailable:      1_600_000,
		CapitalCostPercent: 1,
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

	set := flag.NewFlagSet("kalkulator-negosiasi-supplier", flag.ContinueOnError)
	set.SetOutput(io.Discard)

	buyNow := set.Float64("harga-sekarang", config.BuyPriceNow,
		"harga beli per unit dari supplier saat ini")
	moqNow := set.Int64("moq-sekarang", config.MOQNow,
		"MOQ pesanan saat ini dalam unit")
	buyOffer := set.Float64("harga-nego", config.BuyPriceOffer,
		"harga beli per unit dari tawaran nego")
	moqOffer := set.Int64("moq-nego", config.MOQOffer,
		"MOQ tawaran nego dalam unit")
	sellPrice := set.Float64("harga-jual", config.SellPrice,
		"harga jual per unit")
	feePercent := set.Float64("biaya-persen", config.FeePercent,
		"biaya marketplace dalam persen dari harga jual")
	monthlySales := set.Float64("jual-bulanan", config.MonthlySales,
		"perkiraan penjualan bulanan dalam unit")
	cash := set.Float64("kas", config.CashAvailable,
		"kas yang tersedia untuk satu pesanan dalam rupiah")
	capitalCost := set.Float64("biaya-modal-persen", config.CapitalCostPercent,
		"biaya modal tambahan dalam persen per bulan")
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
		BuyPriceNow:        *buyNow,
		MOQNow:             *moqNow,
		BuyPriceOffer:      *buyOffer,
		MOQOffer:           *moqOffer,
		SellPrice:          *sellPrice,
		FeePercent:         *feePercent,
		MonthlySales:       *monthlySales,
		CashAvailable:      *cash,
		CapitalCostPercent: *capitalCost,
	}, format, nil
}

func printUsage(w io.Writer) {
	fmt.Fprintln(w, "Kalkulator Negosiasi Supplier")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Bandingkan tawaran harga dan MOQ supplier dengan syarat saat ini:")
	fmt.Fprintln(w, "margin per unit, tambahan modal, laba bulanan, dan biaya modal.")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Pemakaian:")
	fmt.Fprintln(w, "  go run . [flag]")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Flag:")
	fmt.Fprintln(w, "  -harga-sekarang float       harga beli saat ini (default 35000)")
	fmt.Fprintln(w, "  -moq-sekarang int           MOQ saat ini (default 12)")
	fmt.Fprintln(w, "  -harga-nego float           harga beli tawaran (default 32000)")
	fmt.Fprintln(w, "  -moq-nego int               MOQ tawaran (default 48)")
	fmt.Fprintln(w, "  -harga-jual float           harga jual per unit (default 75000)")
	fmt.Fprintln(w, "  -biaya-persen float         biaya marketplace persen (default 8)")
	fmt.Fprintln(w, "  -jual-bulanan float         penjualan bulanan unit (default 80)")
	fmt.Fprintln(w, "  -kas float                  kas tersedia rupiah (default 1600000)")
	fmt.Fprintln(w, "  -biaya-modal-persen float   biaya modal persen per bulan (default 1)")
	fmt.Fprintln(w, "  -json                       keluarkan hasil sebagai JSON")
	fmt.Fprintln(w, "  -csv                        keluarkan hasil sebagai CSV")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Contoh:")
	fmt.Fprintln(w, "  go run .")
	fmt.Fprintln(w, "  go run . -harga-nego 33000 -moq-nego 36")
	fmt.Fprintln(w, "  go run . -kas 500000 -json")
	fmt.Fprintln(w, "  go run . -csv > negosiasi-supplier.csv")
}
