package main

import (
	"fmt"
	"math"
	"strconv"
	"strings"
)

const (
	StatusUnhealthy         = "Margin nego tidak sehat"
	StatusCashShort         = "Kas belum cukup"
	StatusMoreExpensive     = "Harga nego lebih mahal"
	StatusNoSaving          = "Tidak ada penghematan"
	StatusCapitalCostTooBig = "Biaya modal melebihi penghematan"
	StatusLighterMOQ        = "MOQ lebih ringan, layak"
	StatusWorthIt           = "Nego layak diambil"

	maxAmount       = 1_000_000_000_000.0
	maxMOQ          = int64(1_000_000_000)
	maxFeePercent   = 100.0
	maxMonthlySales = 100_000_000.0
	maxCapitalCost  = 100.0
	tolerance       = 0.005
)

// Config holds the seller input for one supplier negotiation comparison.
type Config struct {
	BuyPriceNow        float64 `json:"buy_price_now"`
	MOQNow             int64   `json:"moq_now"`
	BuyPriceOffer      float64 `json:"buy_price_offer"`
	MOQOffer           int64   `json:"moq_offer"`
	SellPrice          float64 `json:"sell_price"`
	FeePercent         float64 `json:"fee_percent"`
	MonthlySales       float64 `json:"monthly_sales"`
	CashAvailable      float64 `json:"cash_available"`
	CapitalCostPercent float64 `json:"capital_cost_percent"`
}

// Report is the full result of comparing the current and offered terms.
type Report struct {
	Config                Config  `json:"config"`
	NetRevenuePerUnit     float64 `json:"net_revenue_per_unit"`
	MarginNow             float64 `json:"margin_now"`
	MarginOffer           float64 `json:"margin_offer"`
	MarginPercentNow      float64 `json:"margin_percent_now"`
	MarginPercentOffer    float64 `json:"margin_percent_offer"`
	PriceSavingPerUnit    float64 `json:"price_saving_per_unit"`
	CostBatchNow          float64 `json:"cost_batch_now"`
	CostBatchOffer        float64 `json:"cost_batch_offer"`
	ExtraCapital          float64 `json:"extra_capital"`
	CapitalFreed          float64 `json:"capital_freed"`
	AdditionalUnits       int64   `json:"additional_units"`
	CoverageMonthsNow     float64 `json:"coverage_months_now"`
	CoverageMonthsOffer   float64 `json:"coverage_months_offer"`
	BatchProfitNow        float64 `json:"batch_profit_now"`
	BatchProfitOffer      float64 `json:"batch_profit_offer"`
	BatchProfitDifference float64 `json:"batch_profit_difference"`
	MonthlyProfitNow      float64 `json:"monthly_profit_now"`
	MonthlyProfitOffer    float64 `json:"monthly_profit_offer"`
	MonthlyGrossGain      float64 `json:"monthly_gross_gain"`
	MonthlyCapitalCost    float64 `json:"monthly_capital_cost"`
	NetMonthlyBenefit     float64 `json:"net_monthly_benefit"`
	MaxCapitalCostPercent float64 `json:"max_capital_cost_percent"`
	PaybackMonths         float64 `json:"payback_months"`
	Affordable            bool    `json:"affordable"`
	CashAfterPurchase     float64 `json:"cash_after_purchase"`
	CashShortfall         float64 `json:"cash_shortfall"`
	Status                string  `json:"status"`
	Recommendation        string  `json:"recommendation"`
}

// Validate checks every input before any calculation runs.
func (c Config) Validate() error {
	if !isFinite(c.BuyPriceNow) || c.BuyPriceNow <= 0 ||
		c.BuyPriceNow > maxAmount {
		return fmt.Errorf("harga beli sekarang harus lebih dari 0 dan maksimal %s",
			FormatRupiah(maxAmount))
	}
	if c.MOQNow < 1 || c.MOQNow > maxMOQ {
		return fmt.Errorf("MOQ sekarang harus antara 1 dan %s unit",
			FormatCount(maxMOQ))
	}
	if !isFinite(c.BuyPriceOffer) || c.BuyPriceOffer <= 0 ||
		c.BuyPriceOffer > maxAmount {
		return fmt.Errorf("harga beli nego harus lebih dari 0 dan maksimal %s",
			FormatRupiah(maxAmount))
	}
	if c.MOQOffer < 1 || c.MOQOffer > maxMOQ {
		return fmt.Errorf("MOQ nego harus antara 1 dan %s unit",
			FormatCount(maxMOQ))
	}
	if !isFinite(c.SellPrice) || c.SellPrice <= 0 || c.SellPrice > maxAmount {
		return fmt.Errorf("harga jual harus lebih dari 0 dan maksimal %s",
			FormatRupiah(maxAmount))
	}
	if !isFinite(c.FeePercent) || c.FeePercent < 0 ||
		c.FeePercent > maxFeePercent {
		return fmt.Errorf("biaya marketplace harus antara 0 dan %s persen",
			FormatDecimal(maxFeePercent, 0))
	}
	if !isFinite(c.MonthlySales) || c.MonthlySales <= 0 ||
		c.MonthlySales > maxMonthlySales {
		return fmt.Errorf(
			"penjualan bulanan harus lebih dari 0 dan maksimal %s unit",
			FormatCount(int64(maxMonthlySales)))
	}
	if !isFinite(c.CashAvailable) || c.CashAvailable < 0 ||
		c.CashAvailable > maxAmount {
		return fmt.Errorf("kas tersedia harus antara 0 dan %s",
			FormatRupiah(maxAmount))
	}
	if !isFinite(c.CapitalCostPercent) || c.CapitalCostPercent < 0 ||
		c.CapitalCostPercent > maxCapitalCost {
		return fmt.Errorf("biaya modal harus antara 0 dan %s persen per bulan",
			FormatDecimal(maxCapitalCost, 0))
	}
	return nil
}

// Analyze validates the config and compares current terms with the offer.
func Analyze(config Config) (Report, error) {
	if err := config.Validate(); err != nil {
		return Report{}, err
	}

	netRevenue := round2(config.SellPrice * (1 - config.FeePercent/100))
	marginNow := round2(netRevenue - config.BuyPriceNow)
	marginOffer := round2(netRevenue - config.BuyPriceOffer)
	priceSaving := round2(config.BuyPriceNow - config.BuyPriceOffer)

	costBatchNow := round2(config.BuyPriceNow * float64(config.MOQNow))
	costBatchOffer := round2(config.BuyPriceOffer * float64(config.MOQOffer))

	extraCapital := round2(costBatchOffer - costBatchNow)
	if extraCapital < 0 {
		extraCapital = 0
	}
	capitalFreed := round2(costBatchNow - costBatchOffer)
	if capitalFreed < 0 {
		capitalFreed = 0
	}

	batchProfitNow := round2(float64(config.MOQNow) * marginNow)
	batchProfitOffer := round2(float64(config.MOQOffer) * marginOffer)
	monthlyProfitNow := round2(config.MonthlySales * marginNow)
	monthlyProfitOffer := round2(config.MonthlySales * marginOffer)
	monthlyGrossGain := round2(config.MonthlySales * priceSaving)
	monthlyCapitalCost := round2(extraCapital * config.CapitalCostPercent / 100)
	netMonthlyBenefit := round2(monthlyGrossGain - monthlyCapitalCost)

	maxCapitalCostPercent := 0.0
	if extraCapital > 0 {
		maxCapitalCostPercent = round2(monthlyGrossGain / extraCapital * 100)
	}
	paybackMonths := 0.0
	if extraCapital > 0 && netMonthlyBenefit > 0 {
		paybackMonths = round2(extraCapital / netMonthlyBenefit)
	}

	affordable := costBatchOffer <= config.CashAvailable+tolerance
	cashAfter := round2(config.CashAvailable - costBatchOffer)
	shortfall := round2(costBatchOffer - config.CashAvailable)
	if shortfall < 0 {
		shortfall = 0
	}
	if cashAfter > -tolerance && cashAfter < 0 {
		cashAfter = 0
	}

	report := Report{
		Config:                config,
		NetRevenuePerUnit:     netRevenue,
		MarginNow:             marginNow,
		MarginOffer:           marginOffer,
		MarginPercentNow:      round2(marginNow / config.SellPrice * 100),
		MarginPercentOffer:    round2(marginOffer / config.SellPrice * 100),
		PriceSavingPerUnit:    priceSaving,
		CostBatchNow:          costBatchNow,
		CostBatchOffer:        costBatchOffer,
		ExtraCapital:          extraCapital,
		CapitalFreed:          capitalFreed,
		AdditionalUnits:       config.MOQOffer - config.MOQNow,
		CoverageMonthsNow:     round2(float64(config.MOQNow) / config.MonthlySales),
		CoverageMonthsOffer:   round2(float64(config.MOQOffer) / config.MonthlySales),
		BatchProfitNow:        batchProfitNow,
		BatchProfitOffer:      batchProfitOffer,
		BatchProfitDifference: round2(batchProfitOffer - batchProfitNow),
		MonthlyProfitNow:      monthlyProfitNow,
		MonthlyProfitOffer:    monthlyProfitOffer,
		MonthlyGrossGain:      monthlyGrossGain,
		MonthlyCapitalCost:    monthlyCapitalCost,
		NetMonthlyBenefit:     netMonthlyBenefit,
		MaxCapitalCostPercent: maxCapitalCostPercent,
		PaybackMonths:         paybackMonths,
		Affordable:            affordable,
		CashAfterPurchase:     cashAfter,
		CashShortfall:         shortfall,
	}
	report.Status = decideStatus(report)
	report.Recommendation = buildRecommendation(report)
	return report, nil
}

func decideStatus(report Report) string {
	savingZero := math.Abs(report.PriceSavingPerUnit) < tolerance
	switch {
	case report.MarginOffer <= 0:
		return StatusUnhealthy
	case !report.Affordable:
		return StatusCashShort
	case report.PriceSavingPerUnit < -tolerance:
		return StatusMoreExpensive
	case savingZero:
		if report.Config.MOQOffer < report.Config.MOQNow {
			return StatusLighterMOQ
		}
		return StatusNoSaving
	case report.ExtraCapital > 0 && report.NetMonthlyBenefit <= 0:
		return StatusCapitalCostTooBig
	default:
		return StatusWorthIt
	}
}

func buildRecommendation(report Report) string {
	switch report.Status {
	case StatusUnhealthy:
		return "Margin bersih setelah biaya marketplace masih nol atau negatif. " +
			"Tawar harga lebih rendah atau tinjau harga jual sebelum setuju."
	case StatusCashShort:
		return fmt.Sprintf(
			"Modal pesanan nego %s melebihi kas %s. Kurangi MOQ nego "+
				"atau siapkan tambahan kas %s.",
			FormatRupiah(report.CostBatchOffer),
			FormatRupiah(report.Config.CashAvailable),
			FormatRupiah(report.CashShortfall))
	case StatusMoreExpensive:
		absolute := math.Abs(report.PriceSavingPerUnit)
		return fmt.Sprintf(
			"Harga nego lebih mahal %s per unit. Tolak tawaran ini kecuali "+
				"ada alasan non-harga yang jelas.",
			FormatRupiah(absolute))
	case StatusNoSaving:
		return "Harga sama dan MOQ tidak lebih kecil. " +
			"Tidak ada alasan operasional untuk pindah ke tawaran ini."
	case StatusLighterMOQ:
		reduced := report.Config.MOQNow - report.Config.MOQOffer
		return fmt.Sprintf(
			"Harga sama tetapi MOQ turun %s unit. Modal per pesanan "+
				"berkurang %s dan kas lebih longgar.",
			FormatCount(reduced), FormatRupiah(report.CapitalFreed))
	case StatusCapitalCostTooBig:
		return fmt.Sprintf(
			"Penghematan %s per bulan belum menutup biaya modal tambahan "+
				"%s per bulan. Tawar harga lebih rendah atau pakai kas sendiri.",
			FormatRupiah(report.MonthlyGrossGain),
			FormatRupiah(report.MonthlyCapitalCost))
	default:
		return fmt.Sprintf(
			"Tawaran layak diambil: tambahan modal %s, tambahan laba kotor "+
				"%s per bulan, dan manfaat bersih %s per bulan.",
			FormatRupiah(report.ExtraCapital),
			FormatRupiah(report.MonthlyGrossGain),
			FormatRupiah(report.NetMonthlyBenefit))
	}
}

func isFinite(value float64) bool {
	return !math.IsNaN(value) && !math.IsInf(value, 0)
}

func round2(value float64) float64 {
	return math.Round(value*100) / 100
}

// FormatCount prints an integer with Indonesian thousand separators.
func FormatCount(value int64) string {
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

// FormatRupiah prints an amount rounded to whole rupiah with dots.
func FormatRupiah(value float64) string {
	rounded := int64(math.Round(value))
	return "Rp " + FormatCount(rounded)
}

// FormatDecimal prints a decimal with an Indonesian comma.
func FormatDecimal(value float64, decimals int) string {
	text := strconv.FormatFloat(value, 'f', decimals, 64)
	return strings.Replace(text, ".", ",", 1)
}
