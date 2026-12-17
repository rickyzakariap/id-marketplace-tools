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
		TotalStock: 96,
		BufferDays: 7,
		Channels: []ChannelConfig{
			{Name: "Shopee", DailySales: 8, MinStock: 12},
			{Name: "Tokopedia", DailySales: 3, MinStock: 6},
			{Name: "TikTok Shop", DailySales: 5, MinStock: 8},
		},
	}
}

type channelList struct {
	channels []ChannelConfig
	replaced bool
}

func (list *channelList) String() string {
	parts := make([]string, len(list.channels))
	for index, channel := range list.channels {
		parts[index] = fmt.Sprintf("%s:%s:%d", channel.Name,
			FormatDecimal(channel.DailySales, 1), channel.MinStock)
	}
	return strings.Join(parts, ",")
}

func (list *channelList) Set(value string) error {
	channel, err := parseChannelSpec(value)
	if err != nil {
		return err
	}
	if !list.replaced {
		list.channels = nil
		list.replaced = true
	}
	list.channels = append(list.channels, channel)
	return nil
}

func parseChannelSpec(value string) (ChannelConfig, error) {
	parts := strings.Split(value, ":")
	if len(parts) != 3 {
		return ChannelConfig{}, fmt.Errorf(
			"format kanal harus nama:penjualan_harian:stok_minimum, contoh Shopee:8:12")
	}
	name := strings.TrimSpace(parts[0])
	if name == "" {
		return ChannelConfig{}, fmt.Errorf("nama kanal tidak boleh kosong")
	}
	sales, err := strconv.ParseFloat(strings.TrimSpace(parts[1]), 64)
	if err != nil {
		return ChannelConfig{}, fmt.Errorf(
			"penjualan harian kanal %q harus berupa angka", name)
	}
	minStock, err := strconv.ParseInt(strings.TrimSpace(parts[2]), 10, 64)
	if err != nil {
		return ChannelConfig{}, fmt.Errorf(
			"stok minimum kanal %q harus berupa bilangan bulat", name)
	}
	return ChannelConfig{Name: name, DailySales: sales, MinStock: minStock}, nil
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
	list := &channelList{channels: append([]ChannelConfig(nil), config.Channels...)}

	set := flag.NewFlagSet("kalkulator-alokasi-stok", flag.ContinueOnError)
	set.SetOutput(io.Discard)

	totalStock := set.Int64("stok", config.TotalStock, "total stok tersedia dalam unit")
	bufferDays := set.Float64("buffer-hari", config.BufferDays,
		"jumlah hari cadangan yang ingin dijaga per kanal")
	set.Var(list, "kanal",
		"kanal format nama:penjualan_harian:stok_minimum, boleh diulang")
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
		TotalStock: *totalStock,
		BufferDays: *bufferDays,
		Channels:   list.channels,
	}, format, nil
}

func printUsage(w io.Writer) {
	fmt.Fprintln(w, "Kalkulator Alokasi Stok Marketplace")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Bagi stok terbatas ke beberapa marketplace berdasarkan penjualan")
	fmt.Fprintln(w, "harian, stok minimum tampilan, dan buffer hari per kanal.")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Pemakaian:")
	fmt.Fprintln(w, "  go run . [flag]")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Flag:")
	fmt.Fprintln(w, "  -stok int            total stok tersedia (default 96)")
	fmt.Fprintln(w, "  -buffer-hari float   hari cadangan per kanal (default 7)")
	fmt.Fprintln(w, "  -kanal string        kanal nama:penjualan_harian:stok_minimum,")
	fmt.Fprintln(w, "                       boleh diulang dan menggantikan kanal bawaan")
	fmt.Fprintln(w, "  -json                keluarkan hasil sebagai JSON")
	fmt.Fprintln(w, "  -csv                 keluarkan hasil sebagai CSV")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Contoh:")
	fmt.Fprintln(w, "  go run .")
	fmt.Fprintln(w, "  go run . -stok 150 -buffer-hari 7")
	fmt.Fprintln(w, "  go run . -kanal 'Shopee:8:12' -kanal 'Lazada:2:4' -stok 80")
	fmt.Fprintln(w, "  go run . -json")
	fmt.Fprintln(w, "  go run . -csv > alokasi-stok.csv")
}
