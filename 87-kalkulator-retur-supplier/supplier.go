package main

import (
	"fmt"
	"math"
	"strconv"
	"strings"
)

const (
	OptionClaim   = "Klaim ke supplier"
	OptionSell    = "Jual sebagai barang cacat"
	OptionDiscard = "Buang dan catat rugi"

	monthsPerYear = 12
	maxUnits      = int64(10_000_000)
	maxMoney      = int64(1_000_000_000)
	maxClaims     = int64(1_000)
)

// Config holds every input for one supplier return decision.
type Config struct {
	UnitsReceived  int64   `json:"units_received"`
	DefectiveUnits int64   `json:"defective_units"`
	ClaimsPerMonth int64   `json:"claims_per_month"`
	ProductCost    int64   `json:"product_cost"`
	InboundShip    int64   `json:"inbound_shipping"`
	ReturnShip     int64   `json:"return_shipping"`
	ClaimAdmin     int64   `json:"claim_admin"`
	ClaimValue     int64   `json:"claim_value"`
	ApprovalRate   float64 `json:"approval_rate_pct"`
	DefectPrice    int64   `json:"defect_sell_price"`
	DefectLimit    float64 `json:"defect_limit_pct"`
}

// Report is the full output for the text, JSON, and CSV writers.
type Report struct {
	Config              Config   `json:"config"`
	DefectRatePct       float64  `json:"defect_rate_pct"`
	CapitalPerUnit      int64    `json:"capital_per_unit"`
	TiedCapital         int64    `json:"tied_capital"`
	ClaimSought         int64    `json:"claim_value_sought"`
	ClaimCost           int64    `json:"claim_cost"`
	ExpectedClaim       int64    `json:"expected_claim"`
	ClaimNet            int64    `json:"claim_net"`
	SellAsDefect        int64    `json:"sell_as_defect"`
	DiscardValue        int64    `json:"discard_value"`
	BestOption          string   `json:"best_option"`
	BestRecovery        int64    `json:"best_recovery"`
	MonthlyLoss         int64    `json:"monthly_loss"`
	AnnualLoss          int64    `json:"annual_loss"`
	LossPerUnit         float64  `json:"loss_per_unit"`
	RecoveryRatioPct    float64  `json:"recovery_ratio_pct"`
	BreakEvenSellPct    float64  `json:"break_even_vs_sell_pct"`
	BreakEvenDiscardPct float64  `json:"break_even_vs_discard_pct"`
	BreakEvenSellOK     bool     `json:"break_even_vs_sell_valid"`
	BreakEvenDiscardOK  bool     `json:"break_even_vs_discard_valid"`
	Warnings            []string `json:"warnings"`
	Verdict             string   `json:"verdict"`
}

// Validate checks every input before any calculation runs.
func (c Config) Validate() error {
	if c.UnitsReceived < 1 || c.UnitsReceived > maxUnits {
		return fmt.Errorf("unit diterima per bulan harus antara 1 dan %s",
			FormatCount(maxUnits))
	}
	if c.DefectiveUnits < 1 || c.DefectiveUnits > maxUnits {
		return fmt.Errorf("unit rusak per bulan harus antara 1 dan %s",
			FormatCount(maxUnits))
	}
	if c.DefectiveUnits > c.UnitsReceived {
		return fmt.Errorf("unit rusak per bulan tidak boleh melebihi unit diterima (%s)",
			FormatCount(c.UnitsReceived))
	}
	if c.ClaimsPerMonth < 1 || c.ClaimsPerMonth > maxClaims {
		return fmt.Errorf("klaim per bulan harus antara 1 dan %s",
			FormatCount(maxClaims))
	}
	if c.ProductCost < 1 || c.ProductCost > maxMoney {
		return fmt.Errorf("hpp per unit harus antara 1 dan %s rupiah",
			FormatCount(maxMoney))
	}
	if c.InboundShip < 0 || c.InboundShip > maxMoney {
		return fmt.Errorf("ongkir masuk per unit harus antara 0 dan %s rupiah",
			FormatCount(maxMoney))
	}
	if c.ProductCost+c.InboundShip > maxMoney {
		return fmt.Errorf("modal per unit melebihi %s rupiah",
			FormatCount(maxMoney))
	}
	if c.ReturnShip < 0 || c.ReturnShip > maxMoney {
		return fmt.Errorf("ongkir kirim balik per unit harus antara 0 dan %s rupiah",
			FormatCount(maxMoney))
	}
	if c.ClaimAdmin < 0 || c.ClaimAdmin > maxMoney {
		return fmt.Errorf("biaya admin per klaim harus antara 0 dan %s rupiah",
			FormatCount(maxMoney))
	}
	if c.ClaimValue < 1 || c.ClaimValue > maxMoney {
		return fmt.Errorf("nilai klaim per unit harus antara 1 dan %s rupiah",
			FormatCount(maxMoney))
	}
	if !isFinite(c.ApprovalRate) || c.ApprovalRate < 0 || c.ApprovalRate > 100 {
		return fmt.Errorf("peluang klaim disetujui harus antara 0 dan 100 persen")
	}
	if c.DefectPrice < 0 || c.DefectPrice > maxMoney {
		return fmt.Errorf("harga jual barang cacat harus antara 0 dan %s rupiah",
			FormatCount(maxMoney))
	}
	if !isFinite(c.DefectLimit) || c.DefectLimit <= 0 || c.DefectLimit > 100 {
		return fmt.Errorf("ambang tingkat cacat harus lebih dari 0 dan maksimal 100 persen")
	}
	return nil
}

// Analyze validates the config and compares claim, sell, and discard options.
func Analyze(c Config) (Report, error) {
	if err := c.Validate(); err != nil {
		return Report{}, err
	}

	defectRate := float64(c.DefectiveUnits) / float64(c.UnitsReceived) * 100
	capitalPerUnit := c.ProductCost + c.InboundShip
	tiedCapital := capitalPerUnit * c.DefectiveUnits
	claimSought := c.ClaimValue * c.DefectiveUnits
	claimCost := c.ClaimAdmin*c.ClaimsPerMonth + c.ReturnShip*c.DefectiveUnits
	expectedClaim := roundRupiah(float64(claimSought) * c.ApprovalRate / 100)
	claimNet := expectedClaim - claimCost
	sellAsDefect := c.DefectPrice * c.DefectiveUnits
	discardValue := int64(0)

	bestOption, bestRecovery := chooseBest(claimNet, sellAsDefect)
	monthlyLoss := tiedCapital - bestRecovery
	annualLoss := monthlyLoss * monthsPerYear

	lossPerUnit := float64(monthlyLoss) / float64(c.DefectiveUnits)
	recoveryRatio := float64(bestRecovery) / float64(tiedCapital) * 100

	// Claim beats selling defective goods when expected claim equals sell value.
	breakEvenSell := float64(sellAsDefect+claimCost) / float64(claimSought) * 100
	breakEvenSellOK := breakEvenSell >= 0 && breakEvenSell <= 100
	// Claim breaks even on its own when expected claim covers the claim cost.
	breakEvenDiscard := float64(claimCost) / float64(claimSought) * 100
	breakEvenDiscardOK := breakEvenDiscard >= 0 && breakEvenDiscard <= 100

	report := Report{
		Config:              c,
		DefectRatePct:       defectRate,
		CapitalPerUnit:      capitalPerUnit,
		TiedCapital:         tiedCapital,
		ClaimSought:         claimSought,
		ClaimCost:           claimCost,
		ExpectedClaim:       expectedClaim,
		ClaimNet:            claimNet,
		SellAsDefect:        sellAsDefect,
		DiscardValue:        discardValue,
		BestOption:          bestOption,
		BestRecovery:        bestRecovery,
		MonthlyLoss:         monthlyLoss,
		AnnualLoss:          annualLoss,
		LossPerUnit:         lossPerUnit,
		RecoveryRatioPct:    recoveryRatio,
		BreakEvenSellPct:    breakEvenSell,
		BreakEvenDiscardPct: breakEvenDiscard,
		BreakEvenSellOK:     breakEvenSellOK,
		BreakEvenDiscardOK:  breakEvenDiscardOK,
	}
	report.Warnings = buildWarnings(report)
	report.Verdict = buildVerdict(report)
	return report, nil
}

func chooseBest(claimNet, sellValue int64) (string, int64) {
	if claimNet > sellValue && claimNet > 0 {
		return OptionClaim, claimNet
	}
	if sellValue > 0 && sellValue >= claimNet {
		return OptionSell, sellValue
	}
	if claimNet > 0 {
		return OptionClaim, claimNet
	}
	return OptionDiscard, 0
}

func buildWarnings(report Report) []string {
	c := report.Config
	warnings := make([]string, 0, 4)
	if report.DefectRatePct > c.DefectLimit {
		warnings = append(warnings, fmt.Sprintf(
			"Tingkat barang rusak %s melebihi ambang %s. Catat foto, nomor lot, dan "+
				"tanggal terima sebelum klaim.",
			FormatPercent(report.DefectRatePct), FormatPercent(c.DefectLimit)))
	}
	if report.BreakEvenSellOK && c.ApprovalRate < report.BreakEvenSellPct {
		warnings = append(warnings, fmt.Sprintf(
			"Peluang klaim disetujui %s di bawah titik impas %s untuk mengalahkan "+
				"penjualan barang cacat.",
			FormatPercent(c.ApprovalRate), FormatPercent(report.BreakEvenSellPct)))
	}
	if c.ClaimValue > report.CapitalPerUnit {
		warnings = append(warnings, fmt.Sprintf(
			"Nilai klaim %s per unit melebihi modal %s per unit. Pastikan supplier "+
				"juga mengganti ongkir masuk.",
			FormatRupiah(c.ClaimValue), FormatRupiah(report.CapitalPerUnit)))
	}
	if report.BestOption == OptionDiscard {
		warnings = append(warnings, "Klaim maupun penjualan barang cacat tidak "+
			"menghasilkan pemulihan. Hentikan pesanan dari supplier ini atau "+
			"negosiasi ulang.")
	}
	return warnings
}

func buildVerdict(report Report) string {
	switch report.BestOption {
	case OptionClaim:
		text := "Klaim ke supplier adalah opsi terbaik bulan ini."
		if report.BreakEvenSellOK {
			text += fmt.Sprintf(
				" Peluang setuju %s berada di atas titik impas %s dibanding "+
					"menjual barang cacat.",
				FormatPercent(report.Config.ApprovalRate),
				FormatPercent(report.BreakEvenSellPct))
		}
		if report.MonthlyLoss > 0 {
			text += fmt.Sprintf(" Sisa kerugian %s per bulan.",
				FormatRupiah(report.MonthlyLoss))
		} else {
			text += fmt.Sprintf(" Pemulihan menutup modal dengan selisih %s per bulan.",
				FormatRupiah(-report.MonthlyLoss))
		}
		return text
	case OptionSell:
		if report.BreakEvenSellOK {
			return fmt.Sprintf(
				"Jual sebagai barang cacat lebih menguntungkan. Klaim baru layak "+
					"jika peluang setuju naik ke %s. Kerugian bersih %s per bulan.",
				FormatPercent(report.BreakEvenSellPct),
				FormatRupiah(report.MonthlyLoss))
		}
		return fmt.Sprintf(
			"Jual sebagai barang cacat lebih menguntungkan. Kerugian bersih %s "+
				"per bulan.", FormatRupiah(report.MonthlyLoss))
	default:
		return "Buang dan catat rugi. Klaim maupun penjualan barang cacat tidak " +
			"menutup biaya klaim."
	}
}

func roundRupiah(value float64) int64 {
	return int64(math.Round(value))
}

func isFinite(value float64) bool {
	return !math.IsNaN(value) && !math.IsInf(value, 0)
}

// FormatRupiah prints whole rupiah with Indonesian thousand separators.
func FormatRupiah(value int64) string {
	prefix := "Rp "
	if value < 0 {
		prefix = "-Rp "
		value = -value
	}
	return prefix + formatThousands(value)
}

// FormatCount prints an integer with Indonesian thousand separators.
func FormatCount(value int64) string {
	return formatThousands(value)
}

// FormatDecimal prints a decimal with an Indonesian comma.
func FormatDecimal(value float64, decimals int) string {
	text := strconv.FormatFloat(value, 'f', decimals, 64)
	return strings.Replace(text, ".", ",", 1)
}

// FormatPercent prints two decimals with an Indonesian comma.
func FormatPercent(value float64) string {
	return FormatDecimal(value, 2) + "%"
}

func formatThousands(value int64) string {
	negative := value < 0
	if negative {
		value = -value
	}
	digits := strconv.FormatInt(value, 10)
	var builder strings.Builder
	if negative {
		builder.WriteByte('-')
	}
	for index, digit := range digits {
		if index > 0 && (len(digits)-index)%3 == 0 {
			builder.WriteByte('.')
		}
		builder.WriteRune(digit)
	}
	return builder.String()
}
