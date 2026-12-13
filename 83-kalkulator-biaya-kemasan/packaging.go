package main

import (
	"fmt"
	"math"
	"strconv"
	"strings"
)

const (
	OptionA   = "Kemasan A"
	OptionB   = "Kemasan B"
	OptionTie = "Setara"

	maxOrders     = int64(10_000_000)
	maxMoney      = int64(1_000_000_000)
	maxDamageRate = 100.0
	monthsPerYear = 12
)

// Config holds every input for one packaging cost comparison.
type Config struct {
	OrdersPerMonth     int64   `json:"orders_per_month"`
	SellingPrice       int64   `json:"selling_price"`
	ProductCost        int64   `json:"product_cost"`
	ShippingCost       int64   `json:"shipping_cost"`
	DamageAdminCost    int64   `json:"damage_admin_cost"`
	MaterialA          int64   `json:"material_a"`
	DamageRateA        float64 `json:"damage_rate_a_pct"`
	MaterialB          int64   `json:"material_b"`
	DamageRateB        float64 `json:"damage_rate_b_pct"`
	TargetPackagingPct float64 `json:"target_packaging_pct"`
}

// PackageOption is the cost profile of one packaging choice.
type PackageOption struct {
	Name                  string  `json:"name"`
	MaterialCost          int64   `json:"material_cost"`
	DamageRatePct         float64 `json:"damage_rate_pct"`
	DamageCostPerOrder    int64   `json:"damage_cost_per_order"`
	EffectiveCostPerOrder int64   `json:"effective_cost_per_order"`
	MonthlyMaterial       int64   `json:"monthly_material"`
	MonthlyDamage         int64   `json:"monthly_damage"`
	MonthlyTotal          int64   `json:"monthly_total"`
	AnnualTotal           int64   `json:"annual_total"`
	PackagingSharePct     float64 `json:"packaging_share_pct"`
}

// Report is the full output for the text, JSON, and CSV writers.
type Report struct {
	Config                 Config        `json:"config"`
	DamageCostPerIncident  int64         `json:"damage_cost_per_incident"`
	OptionA                PackageOption `json:"option_a"`
	OptionB                PackageOption `json:"option_b"`
	CheaperOption          string        `json:"cheaper_option"`
	SavingsPerOrder        int64         `json:"savings_per_order"`
	SavingsMonthly         int64         `json:"savings_monthly"`
	SavingsAnnual          int64         `json:"savings_annual"`
	DamageReductionPct     float64       `json:"damage_reduction_pct"`
	BreakEvenDamageRatePct float64       `json:"break_even_damage_rate_pct"`
	BreakEvenValid         bool          `json:"break_even_valid"`
	MonthlyIncidentsA      float64       `json:"monthly_incidents_a"`
	MonthlyIncidentsB      float64       `json:"monthly_incidents_b"`
	MaxMaterialCost        int64         `json:"max_material_cost"`
	MaterialHeadroom       int64         `json:"material_headroom"`
	Verdict                string        `json:"verdict"`
}

// Validate checks every input before any calculation runs.
func (c Config) Validate() error {
	if c.OrdersPerMonth < 1 || c.OrdersPerMonth > maxOrders {
		return fmt.Errorf("pesanan per bulan harus antara 1 dan %s",
			FormatCount(maxOrders))
	}
	if c.SellingPrice < 1 || c.SellingPrice > maxMoney {
		return fmt.Errorf("harga jual per pesanan harus antara 1 dan %s rupiah",
			FormatCount(maxMoney))
	}
	if c.ProductCost < 1 || c.ProductCost > maxMoney {
		return fmt.Errorf("hpp per pesanan harus antara 1 dan %s rupiah",
			FormatCount(maxMoney))
	}
	if c.ShippingCost < 1 || c.ShippingCost > maxMoney {
		return fmt.Errorf("ongkir pengganti harus antara 1 dan %s rupiah",
			FormatCount(maxMoney))
	}
	if c.DamageAdminCost < 0 || c.DamageAdminCost > maxMoney {
		return fmt.Errorf("biaya admin kerusakan harus antara 0 dan %s rupiah",
			FormatCount(maxMoney))
	}
	if c.MaterialA < 1 || c.MaterialA > maxMoney {
		return fmt.Errorf("biaya kemasan A harus antara 1 dan %s rupiah",
			FormatCount(maxMoney))
	}
	if !isFinite(c.DamageRateA) || c.DamageRateA < 0 || c.DamageRateA > maxDamageRate {
		return fmt.Errorf("tingkat rusak kemasan A harus antara 0 dan 100 persen")
	}
	if c.MaterialB < 1 || c.MaterialB > maxMoney {
		return fmt.Errorf("biaya kemasan B harus antara 1 dan %s rupiah",
			FormatCount(maxMoney))
	}
	if !isFinite(c.DamageRateB) || c.DamageRateB < 0 || c.DamageRateB > maxDamageRate {
		return fmt.Errorf("tingkat rusak kemasan B harus antara 0 dan 100 persen")
	}
	if !isFinite(c.TargetPackagingPct) || c.TargetPackagingPct <= 0 ||
		c.TargetPackagingPct > 100 {
		return fmt.Errorf("target biaya kemasan harus lebih dari 0 dan maksimal 100 persen")
	}
	if c.ProductCost+c.ShippingCost+c.DamageAdminCost > maxMoney {
		return fmt.Errorf("total biaya kerusakan per kejadian melebihi %s rupiah",
			FormatCount(maxMoney))
	}
	return nil
}

// Analyze validates the config and compares both packaging options.
func Analyze(c Config) (Report, error) {
	if err := c.Validate(); err != nil {
		return Report{}, err
	}

	damageCost := c.ProductCost + c.ShippingCost + c.DamageAdminCost
	optionA := buildOption(OptionA, c.MaterialA, c.DamageRateA, damageCost,
		c.OrdersPerMonth, c.SellingPrice)
	optionB := buildOption(OptionB, c.MaterialB, c.DamageRateB, damageCost,
		c.OrdersPerMonth, c.SellingPrice)

	cheaper := OptionTie
	savingsPerOrder := int64(0)
	if optionA.EffectiveCostPerOrder < optionB.EffectiveCostPerOrder {
		cheaper = OptionA
		savingsPerOrder = optionB.EffectiveCostPerOrder - optionA.EffectiveCostPerOrder
	} else if optionB.EffectiveCostPerOrder < optionA.EffectiveCostPerOrder {
		cheaper = OptionB
		savingsPerOrder = optionA.EffectiveCostPerOrder - optionB.EffectiveCostPerOrder
	}

	savingsMonthly := savingsPerOrder * c.OrdersPerMonth
	if optionA.MonthlyTotal > optionB.MonthlyTotal {
		savingsMonthly = optionA.MonthlyTotal - optionB.MonthlyTotal
	} else {
		savingsMonthly = optionB.MonthlyTotal - optionA.MonthlyTotal
	}

	damageReduction := 0.0
	if c.DamageRateA > 0 {
		damageReduction = (c.DamageRateA - c.DamageRateB) / c.DamageRateA * 100
	}

	// Break-even: the damage rate of A where both options cost the same.
	// Above this rate, B becomes cheaper per order.
	breakEven := 0.0
	breakEvenValid := false
	if c.DamageRateA != c.DamageRateB || c.MaterialA != c.MaterialB {
		breakEven = c.DamageRateB +
			float64(c.MaterialB-c.MaterialA)/float64(damageCost)*100
		breakEvenValid = breakEven >= 0 && breakEven <= maxDamageRate
	}

	maxMaterial := roundRupiah(float64(c.SellingPrice) * c.TargetPackagingPct / 100)
	if maxMaterial < 1 {
		maxMaterial = 1
	}
	chosen := optionA
	if cheaper == OptionB {
		chosen = optionB
	}
	headroom := maxMaterial - chosen.MaterialCost

	verdict := verdictFor(c, cheaper, chosen, headroom, breakEven, breakEvenValid)

	return Report{
		Config:                 c,
		DamageCostPerIncident:  damageCost,
		OptionA:                optionA,
		OptionB:                optionB,
		CheaperOption:          cheaper,
		SavingsPerOrder:        savingsPerOrder,
		SavingsMonthly:         savingsMonthly,
		SavingsAnnual:          savingsMonthly * monthsPerYear,
		DamageReductionPct:     damageReduction,
		BreakEvenDamageRatePct: breakEven,
		BreakEvenValid:         breakEvenValid,
		MonthlyIncidentsA:      float64(c.OrdersPerMonth) * c.DamageRateA / 100,
		MonthlyIncidentsB:      float64(c.OrdersPerMonth) * c.DamageRateB / 100,
		MaxMaterialCost:        maxMaterial,
		MaterialHeadroom:       headroom,
		Verdict:                verdict,
	}, nil
}

func buildOption(name string, material int64, damageRate float64, damageCost int64,
	orders int64, sellingPrice int64) PackageOption {
	damagePerOrder := roundRupiah(float64(damageCost) * damageRate / 100)
	effective := material + damagePerOrder
	monthlyMaterial := material * orders
	monthlyDamage := damagePerOrder * orders
	monthlyTotal := monthlyMaterial + monthlyDamage
	share := float64(material) / float64(sellingPrice) * 100

	return PackageOption{
		Name:                  name,
		MaterialCost:          material,
		DamageRatePct:         damageRate,
		DamageCostPerOrder:    damagePerOrder,
		EffectiveCostPerOrder: effective,
		MonthlyMaterial:       monthlyMaterial,
		MonthlyDamage:         monthlyDamage,
		MonthlyTotal:          monthlyTotal,
		AnnualTotal:           monthlyTotal * monthsPerYear,
		PackagingSharePct:     share,
	}
}

func verdictFor(c Config, cheaper string, chosen PackageOption, headroom int64,
	breakEven float64, breakEvenValid bool) string {
	switch {
	case chosen.MaterialCost > c.SellingPrice:
		return "Biaya kemasan lebih besar dari harga jual. Periksa harga jual atau " +
			"pilih kemasan yang lebih murah."
	case chosen.MaterialCost > maxMaterialFor(c):
		return fmt.Sprintf("%s melebihi batas biaya kemasan %s dari harga jual. "+
			"Naikkan harga jual atau turunkan biaya kemasan.",
			chosen.Name, FormatPercent(c.TargetPackagingPct))
	case cheaper == OptionTie:
		return "Kedua kemasan menghasilkan biaya per pesanan yang sama."
	case cheaper == OptionA && c.MaterialA <= c.MaterialB && c.DamageRateA < c.DamageRateB:
		return "Kemasan A lebih murah dan lebih jarang rusak. Kemasan B tidak " +
			"memberi manfaat pada data ini."
	case cheaper == OptionB && c.MaterialB <= c.MaterialA && c.DamageRateB < c.DamageRateA:
		return "Kemasan B lebih murah dan lebih jarang rusak. Kemasan B unggul di " +
			"semua sisi."
	case cheaper == OptionB && breakEvenValid:
		return fmt.Sprintf("Kemasan B lebih murah per pesanan. Kemasan B baru kalah "+
			"jika tingkat rusak A turun di bawah %s.", FormatPercent(breakEven))
	case cheaper == OptionB:
		return "Kemasan B lebih murah per pesanan setelah biaya kerusakan dihitung."
	case cheaper == OptionA && breakEvenValid:
		return fmt.Sprintf("Kemasan A masih lebih murah. Kemasan B baru menang jika "+
			"tingkat rusak A naik di atas %s.", FormatPercent(breakEven))
	default:
		return fmt.Sprintf("Kemasan A lebih murah. Sisa ruang biaya kemasan %s per "+
			"paket di bawah target %s.", FormatRupiah(headroom),
			FormatPercent(c.TargetPackagingPct))
	}
}

func maxMaterialFor(c Config) int64 {
	value := roundRupiah(float64(c.SellingPrice) * c.TargetPackagingPct / 100)
	if value < 1 {
		return 1
	}
	return value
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
