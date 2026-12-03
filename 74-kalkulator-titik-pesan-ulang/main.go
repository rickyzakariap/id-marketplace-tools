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
		DailyDemand:     35,
		LeadTimeDays:    7,
		DemandDeviation: 9,
		ServiceLevelPct: 95,
		CurrentStock:    260,
		IncomingStock:   0,
		UnitPrice:       12000,
		HoldingPct:      18,
		OrderCost:       75000,
		OrderMultiple:   12,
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
	set := flag.NewFlagSet("kalkulator-titik-pesan-ulang", flag.ContinueOnError)
	set.SetOutput(io.Discard)

	dailyDemand := set.Float64("jual-harian", config.DailyDemand,
		"rata-rata unit terjual per hari")
	leadTime := set.Float64("lead-time", config.LeadTimeDays,
		"lama menunggu barang dari supplier dalam hari")
	deviation := set.Float64("deviasi", config.DemandDeviation,
		"deviasi standar permintaan harian dalam unit")
	serviceLevel := set.Float64("layanan", config.ServiceLevelPct,
		"tingkat layanan yang ingin dijaga dalam persen")
	stock := set.Int64("stok", config.CurrentStock, "stok yang ada di tangan")
	incoming := set.Int64("dalam-perjalanan", config.IncomingStock,
		"stok yang sudah dipesan dan sedang dikirim")
	unitPrice := set.Int64("harga-beli", config.UnitPrice, "harga beli per unit")
	holdingPct := set.Float64("simpan-persen", config.HoldingPct,
		"biaya simpan per tahun dalam persen dari harga beli")
	orderCost := set.Int64("biaya-pesan", config.OrderCost,
		"biaya tetap untuk setiap pesanan")
	orderMultiple := set.Int64("kelipatan", config.OrderMultiple,
		"kelipatan jumlah pesanan dari supplier")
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
		DailyDemand:     *dailyDemand,
		LeadTimeDays:    *leadTime,
		DemandDeviation: *deviation,
		ServiceLevelPct: *serviceLevel,
		CurrentStock:    *stock,
		IncomingStock:   *incoming,
		UnitPrice:       *unitPrice,
		HoldingPct:      *holdingPct,
		OrderCost:       *orderCost,
		OrderMultiple:   *orderMultiple,
	}, format, nil
}

func printUsage(w io.Writer) {
	fmt.Fprintln(w, "Kalkulator Titik Pesan Ulang")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Hitung safety stock, titik pesan ulang, dan jumlah pesan ekonomis")
	fmt.Fprintln(w, "supaya stok tidak habis saat menunggu barang dari supplier.")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Pemakaian:")
	fmt.Fprintln(w, "  go run . [flag]")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Flag:")
	fmt.Fprintln(w, "  -jual-harian float   rata-rata unit terjual per hari (default 35)")
	fmt.Fprintln(w, "  -lead-time float     lama menunggu barang dalam hari (default 7)")
	fmt.Fprintln(w, "  -deviasi float       deviasi standar permintaan harian (default 9)")
	fmt.Fprintln(w, "  -layanan float       tingkat layanan dalam persen (default 95)")
	fmt.Fprintln(w, "  -stok int            stok yang ada di tangan (default 260)")
	fmt.Fprintln(w, "  -dalam-perjalanan int  stok yang sedang dikirim (default 0)")
	fmt.Fprintln(w, "  -harga-beli int      harga beli per unit (default 12000)")
	fmt.Fprintln(w, "  -simpan-persen float biaya simpan per tahun (default 18)")
	fmt.Fprintln(w, "  -biaya-pesan int     biaya tetap per pesanan (default 75000)")
	fmt.Fprintln(w, "  -kelipatan int       kelipatan jumlah pesanan (default 12)")
	fmt.Fprintln(w, "  -json                keluarkan hasil sebagai JSON")
	fmt.Fprintln(w, "  -csv                 keluarkan hasil sebagai CSV")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Contoh:")
	fmt.Fprintln(w, "  go run .")
	fmt.Fprintln(w, "  go run . -jual-harian 50 -lead-time 10 -layanan 97.5")
	fmt.Fprintln(w, "  go run . -stok 500 -dalam-perjalanan 240 -json")
	fmt.Fprintln(w, "  go run . -csv > titik-pesan-ulang.csv")
}
