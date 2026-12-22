package main

import (
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"strconv"
	"strings"
)

func defaultConfig() Config {
	return Config{
		Budget:       3_000_000,
		CoverageDays: 14,
		FeePercent:   8,
		SKUs: []SKUConfig{
			{
				Name:       "Kaos Polos",
				BuyPrice:   35_000,
				SellPrice:  75_000,
				DailySales: 6,
				Stock:      10,
				MOQ:        12,
			},
			{
				Name:       "Topi Baseball",
				BuyPrice:   20_000,
				SellPrice:  45_000,
				DailySales: 4,
				Stock:      20,
				MOQ:        12,
			},
			{
				Name:       "Kaus Kaki",
				BuyPrice:   8_000,
				SellPrice:  18_000,
				DailySales: 5,
				Stock:      8,
				MOQ:        10,
			},
			{
				Name:       "Jaket Denim",
				BuyPrice:   120_000,
				SellPrice:  190_000,
				DailySales: 1,
				Stock:      20,
				MOQ:        5,
			},
		},
	}
}

type skuList struct {
	skus     []SKUConfig
	replaced bool
}

func (list *skuList) String() string {
	parts := make([]string, len(list.skus))
	for index, sku := range list.skus {
		parts[index] = fmt.Sprintf("%s:%s:%s:%s:%d:%d",
			sku.Name,
			FormatDecimal(sku.BuyPrice, 2),
			FormatDecimal(sku.SellPrice, 2),
			FormatDecimal(sku.DailySales, 2),
			sku.Stock,
			sku.MOQ)
	}
	return strings.Join(parts, ",")
}

func (list *skuList) Set(value string) error {
	sku, err := parseSKUSpec(value)
	if err != nil {
		return err
	}
	if !list.replaced {
		list.skus = nil
		list.replaced = true
	}
	list.skus = append(list.skus, sku)
	return nil
}

func parseSKUSpec(value string) (SKUConfig, error) {
	parts := strings.Split(value, ":")
	if len(parts) != 6 {
		return SKUConfig{}, fmt.Errorf(
			"format SKU harus nama:harga_beli:harga_jual:jual_harian:stok:moq")
	}
	name := strings.TrimSpace(parts[0])
	if name == "" {
		return SKUConfig{}, fmt.Errorf("nama SKU tidak boleh kosong")
	}
	buyPrice, err := strconv.ParseFloat(strings.TrimSpace(parts[1]), 64)
	if err != nil {
		return SKUConfig{}, fmt.Errorf(
			"harga beli SKU %q harus berupa angka", name)
	}
	sellPrice, err := strconv.ParseFloat(strings.TrimSpace(parts[2]), 64)
	if err != nil {
		return SKUConfig{}, fmt.Errorf(
			"harga jual SKU %q harus berupa angka", name)
	}
	dailySales, err := strconv.ParseFloat(strings.TrimSpace(parts[3]), 64)
	if err != nil {
		return SKUConfig{}, fmt.Errorf(
			"penjualan harian SKU %q harus berupa angka", name)
	}
	stock, err := strconv.ParseInt(strings.TrimSpace(parts[4]), 10, 64)
	if err != nil {
		return SKUConfig{}, fmt.Errorf(
			"stok SKU %q harus berupa bilangan bulat", name)
	}
	moq, err := strconv.ParseInt(strings.TrimSpace(parts[5]), 10, 64)
	if err != nil {
		return SKUConfig{}, fmt.Errorf(
			"MOQ SKU %q harus berupa bilangan bulat", name)
	}
	return SKUConfig{
		Name:       name,
		BuyPrice:   buyPrice,
		SellPrice:  sellPrice,
		DailySales: dailySales,
		Stock:      stock,
		MOQ:        moq,
	}, nil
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
	list := &skuList{skus: append([]SKUConfig(nil), config.SKUs...)}

	set := flag.NewFlagSet("kalkulator-prioritas-restock", flag.ContinueOnError)
	set.SetOutput(io.Discard)

	budget := set.Float64("modal", config.Budget,
		"modal belanja restock dalam rupiah")
	coverageDays := set.Float64("hari", config.CoverageDays,
		"target stok dalam jumlah hari penjualan")
	feePercent := set.Float64("biaya-persen", config.FeePercent,
		"biaya marketplace dalam persen dari harga jual")
	set.Var(list, "sku",
		"SKU format nama:harga_beli:harga_jual:jual_harian:stok:moq, boleh diulang")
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
		Budget:       *budget,
		CoverageDays: *coverageDays,
		FeePercent:   *feePercent,
		SKUs:         list.skus,
	}, format, nil
}

func printUsage(w io.Writer) {
	fmt.Fprintln(w, "Kalkulator Prioritas Restock")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Bagi modal belanja terbatas ke SKU yang perlu restock berdasarkan")
	fmt.Fprintln(w, "kebutuhan stok, margin bersih, dan kecepatan perputaran modal.")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Pemakaian:")
	fmt.Fprintln(w, "  go run . [flag]")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Flag:")
	fmt.Fprintln(w, "  -modal float          modal belanja restock (default 3000000)")
	fmt.Fprintln(w, "  -hari float           target stok dalam hari penjualan (default 14)")
	fmt.Fprintln(w, "  -biaya-persen float   biaya marketplace dalam persen (default 8)")
	fmt.Fprintln(w, "  -sku string           SKU nama:harga_beli:harga_jual:jual_harian:stok:moq,")
	fmt.Fprintln(w, "                        boleh diulang dan menggantikan SKU bawaan")
	fmt.Fprintln(w, "  -json                 keluarkan hasil sebagai JSON")
	fmt.Fprintln(w, "  -csv                  keluarkan hasil sebagai CSV")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Contoh:")
	fmt.Fprintln(w, "  go run .")
	fmt.Fprintln(w, "  go run . -modal 1500000 -hari 10")
	fmt.Fprintln(w, "  go run . -sku 'Kaos Polos:35000:75000:6:10:12'")
	fmt.Fprintln(w, "  go run . -json")
	fmt.Fprintln(w, "  go run . -csv > prioritas-restock.csv")
}
