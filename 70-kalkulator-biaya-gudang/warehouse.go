package main

import (
	"fmt"
	"math"
	"strconv"
	"strings"
)

const (
	SpaceLoose  = "Lega"
	SpaceEnough = "Cukup"
	SpaceTight  = "Padat"
	SpaceOver   = "Tidak muat"

	CheaperOwn        = "Gudang sendiri lebih murah"
	CheaperThirdParty = "3PL lebih murah"
	CheaperEqual      = "Biaya sama"
	CheaperUnset      = "3PL belum diisi"

	maxMoney          = int64(1_000_000_000)
	maxArea           = 100_000.0
	maxStock          = 1_000_000_000
	maxOrders         = 10_000_000
	maxCartons        = 10_000_000
	maxUnitsPerCarton = 10_000
	maxDimension      = 1_000.0
	maxStack          = 100
	maxAisle          = 90.0
	daysPerMonth      = 30.0
)

// Config holds every input for one warehouse cost calculation.
type Config struct {
	AreaM2               float64 `json:"area_m2"`
	RentPerM2            int64   `json:"rent_per_m2"`
	ServiceCost          int64   `json:"service_cost"`
	StaffCost            int64   `json:"staff_cost"`
	EquipmentCost        int64   `json:"equipment_cost"`
	OtherCost            int64   `json:"other_cost"`
	UnitsPerCarton       int     `json:"units_per_carton"`
	CartonLengthCM       float64 `json:"carton_length_cm"`
	CartonWidthCM        float64 `json:"carton_width_cm"`
	CartonHeightCM       float64 `json:"carton_height_cm"`
	StackHeight          int     `json:"stack_height"`
	AislePct             float64 `json:"aisle_pct"`
	AverageStock         int     `json:"average_stock"`
	OrdersPerMonth       int     `json:"orders_per_month"`
	InboundCartons       int     `json:"inbound_cartons"`
	InboundCostPerCarton int64   `json:"inbound_cost_per_carton"`
	OutboundCostPerOrder int64   `json:"outbound_cost_per_order"`
	ThirdPartyPerOrder   int64   `json:"third_party_per_order"`
	ThirdPartyPerCarton  int64   `json:"third_party_per_carton"`
}

// Report is the full output for the text, JSON, and CSV writers.
type Report struct {
	Config              Config  `json:"config"`
	Rent                int64   `json:"rent"`
	FixedMonthly        int64   `json:"fixed_monthly"`
	InboundCost         int64   `json:"inbound_cost"`
	OutboundCost        int64   `json:"outbound_cost"`
	HandlingCost        int64   `json:"handling_cost"`
	TotalMonthly        int64   `json:"total_monthly"`
	CostPerM2           int64   `json:"cost_per_m2"`
	CostPerOrder        int64   `json:"cost_per_order"`
	StoragePerUnitMonth int64   `json:"storage_per_unit_month"`
	StoragePerUnitDay   int64   `json:"storage_per_unit_day"`
	HandlingPerOrder    int64   `json:"handling_per_order"`
	CartonFootprintM2   float64 `json:"carton_footprint_m2"`
	CartonVolumeLiters  float64 `json:"carton_volume_liters"`
	UsableAreaM2        float64 `json:"usable_area_m2"`
	CartonPositions     int64   `json:"carton_positions"`
	CapacityCartons     int64   `json:"capacity_cartons"`
	CapacityUnits       int64   `json:"capacity_units"`
	CartonsStored       int64   `json:"cartons_stored"`
	AreaNeededM2        float64 `json:"area_needed_m2"`
	FreeAreaM2          float64 `json:"free_area_m2"`
	UtilizationPct      float64 `json:"utilization_pct"`
	SpaceStatus         string  `json:"space_status"`
	HasThirdParty       bool    `json:"has_third_party"`
	ThirdPartyTotal     int64   `json:"third_party_total"`
	ThirdPartyPerOrder  int64   `json:"third_party_cost_per_order"`
	Difference          int64   `json:"difference"`
	Cheaper             string  `json:"cheaper"`
	BreakEvenOrders     int     `json:"break_even_orders"`
	BreakEvenPossible   bool    `json:"break_even_possible"`
	BreakEvenReached    bool    `json:"break_even_reached"`
}

// Validate checks every input before any calculation runs.
func (c Config) Validate() error {
	if !isFinite(c.AreaM2) || c.AreaM2 <= 0 || c.AreaM2 > maxArea {
		return fmt.Errorf("luas gudang harus antara 0 dan %s m2", FormatDecimal(maxArea, 0))
	}
	if c.RentPerM2 < 0 || c.RentPerM2 > maxMoney {
		return fmt.Errorf("sewa per m2 harus antara 0 dan %d rupiah", maxMoney)
	}
	if c.ServiceCost < 0 || c.ServiceCost > maxMoney {
		return fmt.Errorf("biaya service harus antara 0 dan %d rupiah", maxMoney)
	}
	if c.StaffCost < 0 || c.StaffCost > maxMoney {
		return fmt.Errorf("gaji staf gudang harus antara 0 dan %d rupiah", maxMoney)
	}
	if c.EquipmentCost < 0 || c.EquipmentCost > maxMoney {
		return fmt.Errorf("penyusutan peralatan harus antara 0 dan %d rupiah", maxMoney)
	}
	if c.OtherCost < 0 || c.OtherCost > maxMoney {
		return fmt.Errorf("biaya lain harus antara 0 dan %d rupiah", maxMoney)
	}
	if c.UnitsPerCarton < 1 || c.UnitsPerCarton > maxUnitsPerCarton {
		return fmt.Errorf("isi per karton harus antara 1 dan %d unit", maxUnitsPerCarton)
	}
	if !isFinite(c.CartonLengthCM) || c.CartonLengthCM < 1 || c.CartonLengthCM > maxDimension {
		return fmt.Errorf("panjang karton harus antara 1 dan %s cm", FormatDecimal(maxDimension, 0))
	}
	if !isFinite(c.CartonWidthCM) || c.CartonWidthCM < 1 || c.CartonWidthCM > maxDimension {
		return fmt.Errorf("lebar karton harus antara 1 dan %s cm", FormatDecimal(maxDimension, 0))
	}
	if !isFinite(c.CartonHeightCM) || c.CartonHeightCM < 1 || c.CartonHeightCM > maxDimension {
		return fmt.Errorf("tinggi karton harus antara 1 dan %s cm", FormatDecimal(maxDimension, 0))
	}
	if c.StackHeight < 1 || c.StackHeight > maxStack {
		return fmt.Errorf("tumpukan per posisi harus antara 1 dan %d karton", maxStack)
	}
	if !isFinite(c.AislePct) || c.AislePct < 0 || c.AislePct > maxAisle {
		return fmt.Errorf("lorong dan gang harus antara 0 dan %s persen", FormatDecimal(maxAisle, 0))
	}
	if c.AverageStock < 1 || c.AverageStock > maxStock {
		return fmt.Errorf("stok rata-rata harus antara 1 dan %d unit", maxStock)
	}
	if c.OrdersPerMonth < 1 || c.OrdersPerMonth > maxOrders {
		return fmt.Errorf("pesanan per bulan harus antara 1 dan %d", maxOrders)
	}
	if c.InboundCartons < 0 || c.InboundCartons > maxCartons {
		return fmt.Errorf("karton masuk per bulan harus antara 0 dan %d", maxCartons)
	}
	if c.InboundCostPerCarton < 0 || c.InboundCostPerCarton > maxMoney {
		return fmt.Errorf("biaya masuk per karton harus antara 0 dan %d rupiah", maxMoney)
	}
	if c.OutboundCostPerOrder < 0 || c.OutboundCostPerOrder > maxMoney {
		return fmt.Errorf("biaya keluar per pesanan harus antara 0 dan %d rupiah", maxMoney)
	}
	if c.ThirdPartyPerOrder < 0 || c.ThirdPartyPerOrder > maxMoney {
		return fmt.Errorf("tarif 3PL per pesanan harus antara 0 dan %d rupiah", maxMoney)
	}
	if c.ThirdPartyPerCarton < 0 || c.ThirdPartyPerCarton > maxMoney {
		return fmt.Errorf("tarif 3PL per karton harus antara 0 dan %d rupiah", maxMoney)
	}
	return nil
}

// Analyze validates the config and calculates the warehouse cost report.
func Analyze(c Config) (Report, error) {
	if err := c.Validate(); err != nil {
		return Report{}, err
	}

	rent := roundRupiah(c.AreaM2 * float64(c.RentPerM2))
	fixedMonthly := rent + c.ServiceCost + c.StaffCost + c.EquipmentCost + c.OtherCost
	inboundCost := int64(c.InboundCartons) * c.InboundCostPerCarton
	outboundCost := int64(c.OrdersPerMonth) * c.OutboundCostPerOrder
	handlingCost := inboundCost + outboundCost
	totalMonthly := fixedMonthly + handlingCost

	footprint := c.CartonLengthCM * c.CartonWidthCM / 10000
	volumeLiters := c.CartonLengthCM * c.CartonWidthCM * c.CartonHeightCM / 1000
	usableArea := c.AreaM2 * (1 - c.AislePct/100)

	positions := int64(math.Floor(usableArea / footprint))
	if positions < 0 {
		positions = 0
	}
	capacityCartons := positions * int64(c.StackHeight)
	capacityUnits := capacityCartons * int64(c.UnitsPerCarton)

	cartonsStored := int64(c.AverageStock+c.UnitsPerCarton-1) / int64(c.UnitsPerCarton)
	areaNeeded := 0.0
	if usableArea > 0 {
		areaNeeded = (float64(cartonsStored) / float64(c.StackHeight)) *
			footprint / (1 - c.AislePct/100)
	}

	utilization := 0.0
	if c.AreaM2 > 0 {
		utilization = areaNeeded / c.AreaM2 * 100
	}

	report := Report{
		Config:              c,
		Rent:                rent,
		FixedMonthly:        fixedMonthly,
		InboundCost:         inboundCost,
		OutboundCost:        outboundCost,
		HandlingCost:        handlingCost,
		TotalMonthly:        totalMonthly,
		CostPerM2:           roundRupiah(float64(fixedMonthly) / c.AreaM2),
		CostPerOrder:        roundRupiah(float64(totalMonthly) / float64(c.OrdersPerMonth)),
		StoragePerUnitMonth: roundRupiah(float64(fixedMonthly) / float64(c.AverageStock)),
		StoragePerUnitDay: roundRupiah(
			float64(fixedMonthly) / float64(c.AverageStock) / daysPerMonth),
		HandlingPerOrder:   roundRupiah(float64(handlingCost) / float64(c.OrdersPerMonth)),
		CartonFootprintM2:  footprint,
		CartonVolumeLiters: volumeLiters,
		UsableAreaM2:       usableArea,
		CartonPositions:    positions,
		CapacityCartons:    capacityCartons,
		CapacityUnits:      capacityUnits,
		CartonsStored:      cartonsStored,
		AreaNeededM2:       areaNeeded,
		FreeAreaM2:         c.AreaM2 - areaNeeded,
		UtilizationPct:     utilization,
		SpaceStatus:        spaceStatusFor(utilization),
	}

	report.HasThirdParty = c.ThirdPartyPerOrder > 0 || c.ThirdPartyPerCarton > 0
	if report.HasThirdParty {
		report.ThirdPartyTotal = int64(c.OrdersPerMonth)*c.ThirdPartyPerOrder +
			int64(c.InboundCartons)*c.ThirdPartyPerCarton
		report.ThirdPartyPerOrder = roundRupiah(
			float64(report.ThirdPartyTotal) / float64(c.OrdersPerMonth))
		report.Difference = totalMonthly - report.ThirdPartyTotal
		switch {
		case report.Difference > 0:
			report.Cheaper = CheaperThirdParty
		case report.Difference < 0:
			report.Cheaper = CheaperOwn
		default:
			report.Cheaper = CheaperEqual
		}

		// Break-even only exists when 3PL charges more per order than the
		// seller spends on outbound handling. Below that, the seller never
		// catches up through volume alone.
		if c.ThirdPartyPerOrder > c.OutboundCostPerOrder {
			report.BreakEvenPossible = true
			fixedDelta := fixedMonthly + inboundCost -
				int64(c.InboundCartons)*c.ThirdPartyPerCarton
			savingPerOrder := c.ThirdPartyPerOrder - c.OutboundCostPerOrder
			if fixedDelta <= 0 {
				report.BreakEvenOrders = 0
			} else {
				report.BreakEvenOrders = int(math.Ceil(
					float64(fixedDelta) / float64(savingPerOrder)))
			}
			report.BreakEvenReached = c.OrdersPerMonth >= report.BreakEvenOrders
		}
	} else {
		report.Cheaper = CheaperUnset
	}

	return report, nil
}

func spaceStatusFor(utilization float64) string {
	switch {
	case utilization > 100:
		return SpaceOver
	case utilization > 85:
		return SpaceTight
	case utilization > 60:
		return SpaceEnough
	default:
		return SpaceLoose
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
