package main

import (
	"fmt"
	"math"
	"sort"
	"strconv"
	"strings"
)

const (
	StatusStockEnough    = "Stok cukup"
	StatusUnhealthy      = "Margin tidak sehat"
	StatusOrderedFull    = "Dipesan penuh"
	StatusOrderedMOQ     = "Dipesan sesuai MOQ"
	StatusOrderedPartial = "Dipesan sebagian"
	StatusInsufficient   = "Modal tidak cukup untuk MOQ"

	OverallAllStockEnough = "Semua stok cukup"
	OverallNoHealthy      = "Tidak ada SKU layak restock"
	OverallNoOrder        = "Modal belum cukup untuk restock"
	OverallAllMet         = "Semua kebutuhan restock terpenuhi"
	OverallPartial        = "Restock sebagian terdanai"

	maxBudget          = 1_000_000_000_000.0
	maxPrice           = 1_000_000_000_000.0
	maxDailySales      = 1_000_000.0
	maxCoverageDays    = 365.0
	maxFeePercent      = 100.0
	maxStock           = int64(1_000_000_000)
	maxMOQ             = int64(1_000_000)
	maxSKUs            = 50
	maxSKUNameLength   = 60
	scoreTieTolerance  = 1e-9
	marginTieTolerance = 1e-9
)

// SKUConfig holds the seller input for one product.
type SKUConfig struct {
	Name       string  `json:"name"`
	BuyPrice   float64 `json:"buy_price"`
	SellPrice  float64 `json:"sell_price"`
	DailySales float64 `json:"daily_sales"`
	Stock      int64   `json:"stock"`
	MOQ        int64   `json:"moq"`
}

// Config holds every input for one restock budget allocation.
type Config struct {
	Budget       float64     `json:"budget"`
	CoverageDays float64     `json:"coverage_days"`
	FeePercent   float64     `json:"fee_percent"`
	SKUs         []SKUConfig `json:"skus"`
}

// SKUReport is the computed restock plan for one product.
type SKUReport struct {
	Name               string  `json:"name"`
	BuyPrice           float64 `json:"buy_price"`
	SellPrice          float64 `json:"sell_price"`
	DailySales         float64 `json:"daily_sales"`
	Stock              int64   `json:"stock"`
	MOQ                int64   `json:"moq"`
	TargetStock        int64   `json:"target_stock"`
	RestockNeed        int64   `json:"restock_need"`
	OrderTarget        int64   `json:"order_target"`
	MarginPerUnit      float64 `json:"margin_per_unit"`
	MarginPercent      float64 `json:"margin_percent"`
	ProfitPerRupiahDay float64 `json:"profit_per_rupiah_day"`
	Priority           int     `json:"priority"`
	OrderedQty         int64   `json:"ordered_qty"`
	Cost               float64 `json:"cost"`
	ProjectedRevenue   float64 `json:"projected_revenue"`
	ProjectedProfit    float64 `json:"projected_profit"`
	Status             string  `json:"status"`
}

// Report is the full output for the text, JSON, and CSV writers.
type Report struct {
	Config                Config      `json:"config"`
	SKUs                  []SKUReport `json:"skus"`
	CandidateCount        int         `json:"candidate_count"`
	OrderedSKUCount       int         `json:"ordered_sku_count"`
	TotalNeedUnits        int64       `json:"total_need_units"`
	TotalTargetUnits      int64       `json:"total_target_units"`
	TotalOrderedUnits     int64       `json:"total_ordered_units"`
	TotalSpent            float64     `json:"total_spent"`
	RemainingBudget       float64     `json:"remaining_budget"`
	TotalProjectedRevenue float64     `json:"total_projected_revenue"`
	TotalProjectedProfit  float64     `json:"total_projected_profit"`
	ProjectedROIPercent   float64     `json:"projected_roi_percent"`
	OverallStatus         string      `json:"overall_status"`
	Recommendation        string      `json:"recommendation"`
}

// Validate checks every input before any calculation runs.
func (c Config) Validate() error {
	if !isFinite(c.Budget) || c.Budget < 0 || c.Budget > maxBudget {
		return fmt.Errorf("modal harus antara 0 dan %s rupiah",
			FormatRupiah(maxBudget))
	}
	if !isFinite(c.CoverageDays) || c.CoverageDays <= 0 ||
		c.CoverageDays > maxCoverageDays {
		return fmt.Errorf("target hari harus lebih dari 0 dan maksimal %s hari",
			FormatDecimal(maxCoverageDays, 0))
	}
	if !isFinite(c.FeePercent) || c.FeePercent < 0 || c.FeePercent > maxFeePercent {
		return fmt.Errorf("biaya marketplace harus antara 0 dan %s persen",
			FormatDecimal(maxFeePercent, 0))
	}
	if len(c.SKUs) == 0 {
		return fmt.Errorf("minimal harus ada 1 SKU")
	}
	if len(c.SKUs) > maxSKUs {
		return fmt.Errorf("jumlah SKU maksimal %d", maxSKUs)
	}

	seen := make(map[string]bool, len(c.SKUs))
	for index, sku := range c.SKUs {
		name := strings.TrimSpace(sku.Name)
		if name == "" {
			return fmt.Errorf("nama SKU ke-%d tidak boleh kosong", index+1)
		}
		if len(name) > maxSKUNameLength {
			return fmt.Errorf("nama SKU ke-%d maksimal %d karakter",
				index+1, maxSKUNameLength)
		}
		key := strings.ToLower(name)
		if seen[key] {
			return fmt.Errorf("nama SKU %q dipakai lebih dari sekali", name)
		}
		seen[key] = true
		if !isFinite(sku.BuyPrice) || sku.BuyPrice <= 0 || sku.BuyPrice > maxPrice {
			return fmt.Errorf(
				"harga beli SKU %q harus lebih dari 0 dan maksimal %s",
				name, FormatRupiah(maxPrice))
		}
		if !isFinite(sku.SellPrice) || sku.SellPrice <= 0 ||
			sku.SellPrice > maxPrice {
			return fmt.Errorf(
				"harga jual SKU %q harus lebih dari 0 dan maksimal %s",
				name, FormatRupiah(maxPrice))
		}
		if !isFinite(sku.DailySales) || sku.DailySales <= 0 ||
			sku.DailySales > maxDailySales {
			return fmt.Errorf(
				"penjualan harian SKU %q harus lebih dari 0 dan maksimal %s unit",
				name, FormatCount(int64(maxDailySales)))
		}
		if sku.Stock < 0 || sku.Stock > maxStock {
			return fmt.Errorf(
				"stok SKU %q harus antara 0 dan %s unit",
				name, FormatCount(maxStock))
		}
		if sku.MOQ < 1 || sku.MOQ > maxMOQ {
			return fmt.Errorf(
				"MOQ SKU %q harus antara 1 dan %s unit",
				name, FormatCount(maxMOQ))
		}
	}
	return nil
}

type candidate struct {
	index  int
	score  float64
	margin float64
}

// Analyze validates the config and builds a greedy restock budget plan.
func Analyze(config Config) (Report, error) {
	if err := config.Validate(); err != nil {
		return Report{}, err
	}

	skus := make([]SKUReport, len(config.SKUs))
	candidates := make([]candidate, 0, len(config.SKUs))
	totalNeed := int64(0)
	netFactor := 1 - config.FeePercent/100

	for index, sku := range config.SKUs {
		name := strings.TrimSpace(sku.Name)
		targetStock := int64(math.Ceil(sku.DailySales * config.CoverageDays))
		restockNeed := targetStock - sku.Stock
		if restockNeed < 0 {
			restockNeed = 0
		}
		totalNeed += restockNeed

		netRevenue := sku.SellPrice * netFactor
		margin := round2(netRevenue - sku.BuyPrice)
		marginPercent := 0.0
		if sku.SellPrice > 0 {
			marginPercent = round2(margin / sku.SellPrice * 100)
		}
		score := margin * sku.DailySales / sku.BuyPrice

		item := SKUReport{
			Name:               name,
			BuyPrice:           sku.BuyPrice,
			SellPrice:          sku.SellPrice,
			DailySales:         sku.DailySales,
			Stock:              sku.Stock,
			MOQ:                sku.MOQ,
			TargetStock:        targetStock,
			RestockNeed:        restockNeed,
			MarginPerUnit:      margin,
			MarginPercent:      marginPercent,
			ProfitPerRupiahDay: score,
		}

		switch {
		case restockNeed == 0:
			item.Status = StatusStockEnough
		case margin <= 0:
			item.Status = StatusUnhealthy
		default:
			orderTarget := restockNeed
			if orderTarget < sku.MOQ {
				orderTarget = sku.MOQ
			}
			item.OrderTarget = orderTarget
			candidates = append(candidates, candidate{
				index:  index,
				score:  score,
				margin: margin,
			})
		}
		skus[index] = item
	}

	sort.SliceStable(candidates, func(left, right int) bool {
		a := candidates[left]
		b := candidates[right]
		if math.Abs(a.score-b.score) > scoreTieTolerance {
			return a.score > b.score
		}
		if math.Abs(a.margin-b.margin) > marginTieTolerance {
			return a.margin > b.margin
		}
		return a.index < b.index
	})

	remaining := config.Budget
	allMet := len(candidates) > 0
	for rank, entry := range candidates {
		skus[entry.index].Priority = rank + 1

		buyPrice := skus[entry.index].BuyPrice
		moq := skus[entry.index].MOQ
		minimumCost := float64(moq) * buyPrice
		if remaining+1e-9 < minimumCost {
			skus[entry.index].Status = StatusInsufficient
			allMet = false
			continue
		}

		maxAffordable := int64(math.Floor((remaining + 1e-9) / buyPrice))
		qty := skus[entry.index].OrderTarget
		if qty > maxAffordable {
			qty = maxAffordable
		}
		if qty < moq {
			skus[entry.index].Status = StatusInsufficient
			allMet = false
			continue
		}

		cost := round2(float64(qty) * buyPrice)
		if cost > remaining {
			qty--
			if qty < moq {
				skus[entry.index].Status = StatusInsufficient
				allMet = false
				continue
			}
			cost = round2(float64(qty) * buyPrice)
		}
		remaining = round2(remaining - cost)
		if remaining < 0 && remaining > -0.01 {
			remaining = 0
		}

		item := &skus[entry.index]
		item.OrderedQty = qty
		item.Cost = cost
		item.ProjectedRevenue = round2(float64(qty) * item.SellPrice)
		item.ProjectedProfit = round2(float64(qty) * item.MarginPerUnit)
		switch {
		case qty < item.OrderTarget:
			item.Status = StatusOrderedPartial
			allMet = false
		case item.RestockNeed < item.MOQ:
			item.Status = StatusOrderedMOQ
		default:
			item.Status = StatusOrderedFull
		}
	}

	report := Report{
		Config:          config,
		SKUs:            skus,
		CandidateCount:  len(candidates),
		TotalNeedUnits:  totalNeed,
		RemainingBudget: remaining,
	}

	for _, item := range skus {
		report.TotalTargetUnits += item.OrderTarget
		if item.OrderedQty > 0 {
			report.OrderedSKUCount++
			report.TotalOrderedUnits += item.OrderedQty
			report.TotalSpent += item.Cost
			report.TotalProjectedRevenue += item.ProjectedRevenue
			report.TotalProjectedProfit += item.ProjectedProfit
		}
	}
	report.TotalSpent = round2(report.TotalSpent)
	report.TotalProjectedRevenue = round2(report.TotalProjectedRevenue)
	report.TotalProjectedProfit = round2(report.TotalProjectedProfit)
	if report.TotalSpent > 0 {
		report.ProjectedROIPercent = round2(
			report.TotalProjectedProfit / report.TotalSpent * 100)
	}

	switch {
	case totalNeed == 0:
		report.OverallStatus = OverallAllStockEnough
	case len(candidates) == 0:
		report.OverallStatus = OverallNoHealthy
	case report.OrderedSKUCount == 0:
		report.OverallStatus = OverallNoOrder
	case allMet:
		report.OverallStatus = OverallAllMet
	default:
		report.OverallStatus = OverallPartial
	}

	report.Recommendation = buildRecommendation(report)
	return report, nil
}

func buildRecommendation(report Report) string {
	switch report.OverallStatus {
	case OverallAllStockEnough:
		return fmt.Sprintf(
			"Semua SKU masih memenuhi target stok %s hari. Belum perlu belanja restock.",
			FormatDecimal(report.Config.CoverageDays, 1))
	case OverallNoHealthy:
		return "SKU yang perlu restock memiliki margin tidak sehat. " +
			"Tinjau harga jual atau biaya sebelum memesan."
	case OverallNoOrder:
		return fmt.Sprintf(
			"Modal %s belum cukup untuk memenuhi MOQ SKU prioritas. "+
				"Tambah modal atau negosiasi MOQ dengan supplier.",
			FormatRupiah(report.Config.Budget))
	case OverallAllMet:
		return fmt.Sprintf(
			"Semua kebutuhan restock %s hari terpenuhi. Sisa modal %s "+
				"bisa ditahan atau dipakai untuk SKU berikutnya.",
			FormatDecimal(report.Config.CoverageDays, 1),
			FormatRupiah(report.RemainingBudget))
	default:
		return fmt.Sprintf(
			"Modal terpakai untuk %s dari %s unit target restock. "+
				"Prioritaskan SKU berperingkat atas dan tambah modal untuk SKU yang belum terdanai.",
			FormatCount(report.TotalOrderedUnits),
			FormatCount(report.TotalTargetUnits))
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
