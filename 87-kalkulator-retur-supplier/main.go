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
		UnitsReceived:  500,
		DefectiveUnits: 18,
		ClaimsPerMonth: 2,
		ProductCost:    60000,
		InboundShip:    2500,
		ReturnShip:     8000,
		ClaimAdmin:     15000,
		ClaimValue:     60000,
		ApprovalRate:   80,
		DefectPrice:    35000,
		DefectLimit:    3,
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
	set := flag.NewFlagSet("kalkulator-retur-supplier", flag.ContinueOnError)
	set.SetOutput(io.Discard)

	unitsReceived := set.Int64("unit-diterima", config.UnitsReceived,
		"jumlah unit yang diterima dari supplier per bulan")
	defectiveUnits := set.Int64("unit-rusak", config.DefectiveUnits,
		"jumlah unit rusak dari supplier per bulan")
	claimsPerMonth := set.Int64("klaim-per-bulan", config.ClaimsPerMonth,
		"berapa kali klaim diajukan per bulan")
	productCost := set.Int64("hpp", config.ProductCost,
		"modal barang per unit")
	inboundShip := set.Int64("ongkir-masuk", config.InboundShip,
		"ongkir masuk yang menempel per unit")
	returnShip := set.Int64("kirim-balik", config.ReturnShip,
		"ongkir kirim balik per unit rusak")
	claimAdmin := set.Int64("admin-klaim", config.ClaimAdmin,
		"biaya admin dan packing per klaim")
	claimValue := set.Int64("nilai-klaim", config.ClaimValue,
		"nilai refund atau pengganti dari supplier per unit")
	approvalRate := set.Float64("peluang-setuju", config.ApprovalRate,
		"peluang klaim disetujui dalam persen")
	defectPrice := set.Int64("harga-cacat", config.DefectPrice,
		"harga jual barang cacat per unit")
	defectLimit := set.Float64("ambang-cacat", config.DefectLimit,
		"batas tingkat barang rusak yang dianggap wajar dalam persen")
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
		UnitsReceived:  *unitsReceived,
		DefectiveUnits: *defectiveUnits,
		ClaimsPerMonth: *claimsPerMonth,
		ProductCost:    *productCost,
		InboundShip:    *inboundShip,
		ReturnShip:     *returnShip,
		ClaimAdmin:     *claimAdmin,
		ClaimValue:     *claimValue,
		ApprovalRate:   *approvalRate,
		DefectPrice:    *defectPrice,
		DefectLimit:    *defectLimit,
	}, format, nil
}

func printUsage(w io.Writer) {
	fmt.Fprintln(w, "Kalkulator Retur Supplier")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Bandingkan klaim barang rusak ke supplier, jual sebagai barang cacat,")
	fmt.Fprintln(w, "atau buang. Hitung pemulihan, kerugian bersih, dan titik impas klaim.")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Pemakaian:")
	fmt.Fprintln(w, "  go run . [flag]")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Flag:")
	fmt.Fprintln(w, "  -unit-diterima int   unit diterima per bulan (default 500)")
	fmt.Fprintln(w, "  -unit-rusak int      unit rusak per bulan (default 18)")
	fmt.Fprintln(w, "  -klaim-per-bulan int klaim per bulan (default 2)")
	fmt.Fprintln(w, "  -hpp int             modal barang per unit (default 60000)")
	fmt.Fprintln(w, "  -ongkir-masuk int    ongkir masuk per unit (default 2500)")
	fmt.Fprintln(w, "  -kirim-balik int     ongkir kirim balik per unit (default 8000)")
	fmt.Fprintln(w, "  -admin-klaim int     biaya admin per klaim (default 15000)")
	fmt.Fprintln(w, "  -nilai-klaim int     nilai klaim supplier per unit (default 60000)")
	fmt.Fprintln(w, "  -peluang-setuju float peluang klaim disetujui persen (default 80)")
	fmt.Fprintln(w, "  -harga-cacat int     harga jual barang cacat per unit (default 35000)")
	fmt.Fprintln(w, "  -ambang-cacat float  ambang tingkat rusak persen (default 3)")
	fmt.Fprintln(w, "  -json                keluarkan hasil sebagai JSON")
	fmt.Fprintln(w, "  -csv                 keluarkan hasil sebagai CSV")
	fmt.Fprintln(w, "")
	fmt.Fprintln(w, "Contoh:")
	fmt.Fprintln(w, "  go run .")
	fmt.Fprintln(w, "  go run . -peluang-setuju 60 -harga-cacat 40000")
	fmt.Fprintln(w, "  go run . -unit-rusak 30 -nilai-klaim 50000 -json")
	fmt.Fprintln(w, "  go run . -csv > retur-supplier.csv")
}
