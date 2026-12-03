package main

import (
	"fmt"
	"math"
	"strconv"
	"strings"
)

const (
	StatusCritical = "Stok kritis"
	StatusLate     = "Lewat titik pesan"
	StatusReorder  = "Waktunya pesan"
	StatusSafe     = "Aman"

	maxMoney         = int64(1_000_000_000)
	maxUnits         = int64(1_000_000_000)
	maxDailyDemand   = 1_000_000.0
	maxLeadTime      = 365.0
	maxOrderMultiple = int64(1_000_000)
	daysPerYear      = 365.0
)

// Config holds every input for one reorder point calculation.
type Config struct {
	DailyDemand     float64 `json:"daily_demand"`
	LeadTimeDays    float64 `json:"lead_time_days"`
	DemandDeviation float64 `json:"demand_deviation"`
	ServiceLevelPct float64 `json:"service_level_pct"`
	CurrentStock    int64   `json:"current_stock"`
	IncomingStock   int64   `json:"incoming_stock"`
	UnitPrice       int64   `json:"unit_price"`
	HoldingPct      float64 `json:"holding_pct"`
	OrderCost       int64   `json:"order_cost"`
	OrderMultiple   int64   `json:"order_multiple"`
}

// Report is the full output for the text, JSON, and CSV writers.
type Report struct {
	Config              Config  `json:"config"`
	ServiceFactor       float64 `json:"service_factor"`
	SafetyStock         int64   `json:"safety_stock"`
	ReorderPoint        int64   `json:"reorder_point"`
	InventoryPosition   int64   `json:"inventory_position"`
	DaysOfCover         float64 `json:"days_of_cover"`
	DaysUntilReorder    float64 `json:"days_until_reorder"`
	StockStatus         string  `json:"stock_status"`
	ShortfallToReorder  int64   `json:"shortfall_to_reorder"`
	Recommendation      string  `json:"recommendation"`
	AnnualDemand        float64 `json:"annual_demand"`
	EconomicOrderQty    int64   `json:"economic_order_quantity"`
	OrderQuantity       int64   `json:"order_quantity"`
	OrderValue          int64   `json:"order_value"`
	OrdersPerYear       float64 `json:"orders_per_year"`
	OrderCycleDays      float64 `json:"order_cycle_days"`
	HoldingCostPerUnit  int64   `json:"holding_cost_per_unit"`
	AnnualOrderCost     int64   `json:"annual_order_cost"`
	AnnualHoldingCost   int64   `json:"annual_holding_cost"`
	AnnualInventoryCost int64   `json:"annual_inventory_cost"`
}

// Validate checks every input before any calculation runs.
func (c Config) Validate() error {
	if !isFinite(c.DailyDemand) || c.DailyDemand <= 0 || c.DailyDemand > maxDailyDemand {
		return fmt.Errorf("permintaan harian harus lebih dari 0 dan maksimal %s unit",
			FormatCount(int64(maxDailyDemand)))
	}
	if !isFinite(c.LeadTimeDays) || c.LeadTimeDays <= 0 || c.LeadTimeDays > maxLeadTime {
		return fmt.Errorf("lead time supplier harus lebih dari 0 dan maksimal %s hari",
			FormatDecimal(maxLeadTime, 0))
	}
	if !isFinite(c.DemandDeviation) || c.DemandDeviation < 0 ||
		c.DemandDeviation > maxDailyDemand {
		return fmt.Errorf("deviasi permintaan harian harus antara 0 dan %s unit",
			FormatCount(int64(maxDailyDemand)))
	}
	if !isFinite(c.ServiceLevelPct) || c.ServiceLevelPct <= 50 || c.ServiceLevelPct >= 100 {
		return fmt.Errorf("tingkat layanan harus lebih dari 50 dan kurang dari 100 persen")
	}
	if c.CurrentStock < 0 || c.CurrentStock > maxUnits {
		return fmt.Errorf("stok di tangan harus antara 0 dan %s unit",
			FormatCount(maxUnits))
	}
	if c.IncomingStock < 0 || c.IncomingStock > maxUnits {
		return fmt.Errorf("stok dalam perjalanan harus antara 0 dan %s unit",
			FormatCount(maxUnits))
	}
	if c.UnitPrice <= 0 || c.UnitPrice > maxMoney {
		return fmt.Errorf("harga beli per unit harus antara 1 dan %s rupiah",
			FormatCount(maxMoney))
	}
	if !isFinite(c.HoldingPct) || c.HoldingPct <= 0 || c.HoldingPct > 100 {
		return fmt.Errorf("biaya simpan per tahun harus lebih dari 0 dan maksimal 100 persen")
	}
	if c.OrderCost <= 0 || c.OrderCost > maxMoney {
		return fmt.Errorf("biaya per pesanan harus antara 1 dan %s rupiah",
			FormatCount(maxMoney))
	}
	if c.OrderMultiple < 1 || c.OrderMultiple > maxOrderMultiple {
		return fmt.Errorf("kelipatan pesanan harus antara 1 dan %s unit",
			FormatCount(maxOrderMultiple))
	}
	return nil
}

// Analyze validates the config and calculates the reorder point report.
func Analyze(c Config) (Report, error) {
	if err := c.Validate(); err != nil {
		return Report{}, err
	}

	z := normalQuantile(c.ServiceLevelPct / 100)
	safetyRaw := z * c.DemandDeviation * math.Sqrt(c.LeadTimeDays)
	safetyStock := int64(math.Ceil(safetyRaw - 1e-9))
	if safetyStock < 0 {
		safetyStock = 0
	}

	// Safety stock is rounded up before it is added to lead time demand, so
	// sellers can reproduce the number by hand.
	reorderRaw := c.DailyDemand*c.LeadTimeDays + float64(safetyStock)
	reorderPoint := int64(math.Ceil(reorderRaw - 1e-9))
	if reorderPoint < 0 {
		reorderPoint = 0
	}

	inventoryPosition := c.CurrentStock + c.IncomingStock
	daysOfCover := float64(inventoryPosition) / c.DailyDemand
	daysUntilReorder := (float64(inventoryPosition) - float64(reorderPoint)) /
		c.DailyDemand

	shortfall := int64(0)
	if inventoryPosition < reorderPoint {
		shortfall = reorderPoint - inventoryPosition
	}

	annualDemand := c.DailyDemand * daysPerYear
	holdingPerUnit := roundRupiah(float64(c.UnitPrice) * c.HoldingPct / 100)
	// A very small percentage can round to zero and break the EOQ division.
	if holdingPerUnit < 1 {
		holdingPerUnit = 1
	}
	economicRaw := math.Sqrt(
		2 * annualDemand * float64(c.OrderCost) / float64(holdingPerUnit))
	economicQty := int64(math.Ceil(economicRaw - 1e-9))
	if economicQty < 1 {
		economicQty = 1
	}
	orderQuantity := ceilToMultiple(economicQty, c.OrderMultiple)
	if shortfall > orderQuantity {
		orderQuantity = ceilToMultiple(shortfall, c.OrderMultiple)
	}

	ordersPerYear := annualDemand / float64(orderQuantity)
	orderCycleDays := float64(orderQuantity) / c.DailyDemand

	status := stockStatusFor(inventoryPosition, safetyStock, reorderPoint,
		daysOfCover, c.LeadTimeDays)

	report := Report{
		Config:             c,
		ServiceFactor:      z,
		SafetyStock:        safetyStock,
		ReorderPoint:       reorderPoint,
		InventoryPosition:  inventoryPosition,
		DaysOfCover:        daysOfCover,
		DaysUntilReorder:   daysUntilReorder,
		StockStatus:        status,
		ShortfallToReorder: shortfall,
		Recommendation:     recommendationFor(status, orderQuantity, reorderPoint),
		AnnualDemand:       annualDemand,
		EconomicOrderQty:   economicQty,
		OrderQuantity:      orderQuantity,
		OrderValue:         orderQuantity * c.UnitPrice,
		OrdersPerYear:      ordersPerYear,
		OrderCycleDays:     orderCycleDays,
		HoldingCostPerUnit: holdingPerUnit,
		AnnualOrderCost:    roundRupiah(ordersPerYear * float64(c.OrderCost)),
		AnnualHoldingCost:  roundRupiah(float64(orderQuantity) / 2 * float64(holdingPerUnit)),
	}
	report.AnnualInventoryCost = report.AnnualOrderCost + report.AnnualHoldingCost

	return report, nil
}

func stockStatusFor(position, safety, reorder int64, daysCover, leadTime float64) string {
	switch {
	case position <= safety:
		return StatusCritical
	case position < reorder && daysCover < leadTime:
		return StatusLate
	case position <= reorder:
		return StatusReorder
	default:
		return StatusSafe
	}
}

func recommendationFor(status string, quantity, reorderPoint int64) string {
	switch status {
	case StatusCritical:
		return fmt.Sprintf("Pesan %s unit sekarang, stok di bawah safety stock",
			FormatCount(quantity))
	case StatusLate:
		return fmt.Sprintf("Pesan %s unit sekarang, stok habis sebelum barang datang",
			FormatCount(quantity))
	case StatusReorder:
		return fmt.Sprintf("Pesan %s unit sekarang", FormatCount(quantity))
	default:
		return fmt.Sprintf("Pesan %s unit saat posisi stok menyentuh %s unit",
			FormatCount(quantity), FormatCount(reorderPoint))
	}
}

// normalQuantile returns the z value for a service level probability using
// Peter Acklam's inverse normal CDF approximation.
func normalQuantile(probability float64) float64 {
	if probability <= 0 || probability >= 1 {
		return math.NaN()
	}

	const (
		a1 = -3.969683028665376e+01
		a2 = 2.209460984245205e+02
		a3 = -2.759285104469687e+02
		a4 = 1.383577518672690e+02
		a5 = -3.066479806614716e+01
		a6 = 2.506628277459239e+00
		b1 = -5.447609879822406e+01
		b2 = 1.615858368580409e+02
		b3 = -1.556989798598866e+02
		b4 = 6.680131188771972e+01
		b5 = -1.328068155288572e+01
		c1 = -7.784894002430293e-03
		c2 = -3.223964580411365e-01
		c3 = -2.400758277161838e+00
		c4 = -2.549732539343734e+00
		c5 = 4.374664141464968e+00
		c6 = 2.938163982698783e+00
		d1 = 7.784695709041462e-03
		d2 = 3.224671290700398e-01
		d3 = 2.445134137142996e+00
		d4 = 3.754408661907416e+00
	)

	const pLow = 0.02425
	pHigh := 1 - pLow

	switch {
	case probability < pLow:
		q := math.Sqrt(-2 * math.Log(probability))
		return (((((c1*q+c2)*q+c3)*q+c4)*q+c5)*q + c6) /
			((((d1*q+d2)*q+d3)*q+d4)*q + 1)
	case probability <= pHigh:
		q := probability - 0.5
		r := q * q
		return (((((a1*r+a2)*r+a3)*r+a4)*r+a5)*r + a6) * q /
			(((((b1*r+b2)*r+b3)*r+b4)*r+b5)*r + 1)
	default:
		q := math.Sqrt(-2 * math.Log(1-probability))
		return -(((((c1*q+c2)*q+c3)*q+c4)*q+c5)*q + c6) /
			((((d1*q+d2)*q+d3)*q+d4)*q + 1)
	}
}

func ceilToMultiple(value, multiple int64) int64 {
	if multiple <= 0 {
		return value
	}
	return ((value + multiple - 1) / multiple) * multiple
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
