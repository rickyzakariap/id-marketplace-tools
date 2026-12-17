package main

import (
	"fmt"
	"math"
	"sort"
	"strconv"
	"strings"
)

const (
	StatusBelowMinimum    = "Di bawah minimum"
	StatusBelowBuffer     = "Di bawah buffer"
	StatusSafe            = "Aman"
	StatusOverallSafe     = "Semua aman"
	StatusOverallPartial  = "Sebagian di bawah buffer"
	StatusOverallBelowMin = "Di bawah minimum"
	maxUnits              = int64(1_000_000_000)
	maxDailySales         = 1_000_000.0
	maxBufferDays         = 365.0
	maxChannels           = 20
	maxChannelNameLength  = 60
)

// ChannelConfig holds the seller input for one sales channel.
type ChannelConfig struct {
	Name       string  `json:"name"`
	DailySales float64 `json:"daily_sales"`
	MinStock   int64   `json:"min_stock"`
}

// Config holds every input for one stock allocation calculation.
type Config struct {
	TotalStock int64           `json:"total_stock"`
	BufferDays float64         `json:"buffer_days"`
	Channels   []ChannelConfig `json:"channels"`
}

// ChannelReport is the computed allocation for one channel.
type ChannelReport struct {
	Name             string  `json:"name"`
	DailySales       float64 `json:"daily_sales"`
	MinStock         int64   `json:"min_stock"`
	BufferNeed       int64   `json:"buffer_need"`
	Floor            int64   `json:"floor"`
	Allocation       int64   `json:"allocation"`
	DaysOfCover      float64 `json:"days_of_cover"`
	ShortfallToFloor int64   `json:"shortfall_to_floor"`
	SurplusOverFloor int64   `json:"surplus_over_floor"`
	Status           string  `json:"status"`
}

// Report is the full output for the text, JSON, and CSV writers.
type Report struct {
	Config             Config          `json:"config"`
	Channels           []ChannelReport `json:"channels"`
	TotalDailySales    float64         `json:"total_daily_sales"`
	TotalMinStock      int64           `json:"total_min_stock"`
	TotalBufferNeed    int64           `json:"total_buffer_need"`
	TotalFloor         int64           `json:"total_floor"`
	TotalAllocated     int64           `json:"total_allocated"`
	ShortfallToFloor   int64           `json:"shortfall_to_floor"`
	ExtraDistributed   int64           `json:"extra_distributed"`
	OverallDaysOfCover float64         `json:"overall_days_of_cover"`
	OverallStatus      string          `json:"overall_status"`
	Recommendation     string          `json:"recommendation"`
}

// Validate checks every input before any calculation runs.
func (c Config) Validate() error {
	if c.TotalStock < 0 || c.TotalStock > maxUnits {
		return fmt.Errorf("stok tersedia harus antara 0 dan %s unit",
			FormatCount(maxUnits))
	}
	if !isFinite(c.BufferDays) || c.BufferDays <= 0 || c.BufferDays > maxBufferDays {
		return fmt.Errorf("buffer hari harus lebih dari 0 dan maksimal %s hari",
			FormatDecimal(maxBufferDays, 0))
	}
	if len(c.Channels) == 0 {
		return fmt.Errorf("minimal harus ada 1 kanal")
	}
	if len(c.Channels) > maxChannels {
		return fmt.Errorf("jumlah kanal maksimal %d", maxChannels)
	}

	seen := make(map[string]bool, len(c.Channels))
	for index, channel := range c.Channels {
		name := strings.TrimSpace(channel.Name)
		if name == "" {
			return fmt.Errorf("nama kanal ke-%d tidak boleh kosong", index+1)
		}
		if len(name) > maxChannelNameLength {
			return fmt.Errorf("nama kanal ke-%d maksimal %d karakter",
				index+1, maxChannelNameLength)
		}
		key := strings.ToLower(name)
		if seen[key] {
			return fmt.Errorf("nama kanal %q dipakai lebih dari sekali", name)
		}
		seen[key] = true
		if !isFinite(channel.DailySales) || channel.DailySales <= 0 ||
			channel.DailySales > maxDailySales {
			return fmt.Errorf(
				"penjualan harian kanal %q harus lebih dari 0 dan maksimal %s unit",
				name, FormatCount(int64(maxDailySales)))
		}
		if channel.MinStock < 0 || channel.MinStock > maxUnits {
			return fmt.Errorf(
				"stok minimum kanal %q harus antara 0 dan %s unit",
				name, FormatCount(maxUnits))
		}
	}
	return nil
}

// Analyze validates the config and calculates the recommended allocation.
func Analyze(config Config) (Report, error) {
	if err := config.Validate(); err != nil {
		return Report{}, err
	}

	channels := make([]ChannelReport, len(config.Channels))
	totalDailySales := 0.0
	var totalMinStock int64
	var totalBufferNeed int64
	var totalFloor int64
	floors := make([]int64, len(config.Channels))
	floorWeights := make([]float64, len(config.Channels))
	sales := make([]float64, len(config.Channels))

	for index, channel := range config.Channels {
		name := strings.TrimSpace(channel.Name)
		bufferNeed := int64(math.Ceil(channel.DailySales * config.BufferDays))
		floor := bufferNeed
		if channel.MinStock > floor {
			floor = channel.MinStock
		}
		channels[index] = ChannelReport{
			Name:       name,
			DailySales: channel.DailySales,
			MinStock:   channel.MinStock,
			BufferNeed: bufferNeed,
			Floor:      floor,
		}
		floors[index] = floor
		floorWeights[index] = float64(floor)
		sales[index] = channel.DailySales
		totalDailySales += channel.DailySales
		totalMinStock += channel.MinStock
		totalBufferNeed += bufferNeed
		totalFloor += floor
	}

	if config.TotalStock <= totalFloor {
		allocations := allocateProportional(config.TotalStock, floorWeights)
		for index := range channels {
			channels[index].Allocation = allocations[index]
		}
	} else {
		extra := config.TotalStock - totalFloor
		extras := allocateProportional(extra, sales)
		for index := range channels {
			channels[index].Allocation = floors[index] + extras[index]
		}
	}

	var totalAllocated int64
	anyBelowMinimum := false
	anyBelowFloor := false
	for index := range channels {
		channel := &channels[index]
		totalAllocated += channel.Allocation
		if channel.Allocation < channel.MinStock {
			channel.Status = StatusBelowMinimum
			anyBelowMinimum = true
		} else if channel.Allocation < channel.Floor {
			channel.Status = StatusBelowBuffer
		} else {
			channel.Status = StatusSafe
		}
		if channel.Allocation < channel.Floor {
			anyBelowFloor = true
			channel.ShortfallToFloor = channel.Floor - channel.Allocation
		} else {
			channel.SurplusOverFloor = channel.Allocation - channel.Floor
		}
		channel.DaysOfCover = float64(channel.Allocation) / channel.DailySales
	}

	shortfall := int64(0)
	if totalFloor > config.TotalStock {
		shortfall = totalFloor - config.TotalStock
	}
	extraDistributed := int64(0)
	if config.TotalStock > totalFloor {
		extraDistributed = config.TotalStock - totalFloor
	}

	overallStatus := StatusOverallSafe
	if anyBelowMinimum {
		overallStatus = StatusOverallBelowMin
	} else if anyBelowFloor {
		overallStatus = StatusOverallPartial
	}

	recommendation := buildRecommendation(
		shortfall, extraDistributed, totalFloor, anyBelowMinimum)

	return Report{
		Config:             config,
		Channels:           channels,
		TotalDailySales:    totalDailySales,
		TotalMinStock:      totalMinStock,
		TotalBufferNeed:    totalBufferNeed,
		TotalFloor:         totalFloor,
		TotalAllocated:     totalAllocated,
		ShortfallToFloor:   shortfall,
		ExtraDistributed:   extraDistributed,
		OverallDaysOfCover: float64(config.TotalStock) / totalDailySales,
		OverallStatus:      overallStatus,
		Recommendation:     recommendation,
	}, nil
}

// allocateProportional splits total units by weight using the largest remainder
// method. Ties keep the original channel order so results are deterministic.
func allocateProportional(total int64, weights []float64) []int64 {
	result := make([]int64, len(weights))
	if total <= 0 || len(weights) == 0 {
		return result
	}

	var sum float64
	for _, weight := range weights {
		if weight > 0 {
			sum += weight
		}
	}
	if sum <= 0 {
		base := total / int64(len(weights))
		remainder := total % int64(len(weights))
		for index := range result {
			result[index] = base
			if int64(index) < remainder {
				result[index]++
			}
		}
		return result
	}

	fractions := make([]float64, len(weights))
	allocated := int64(0)
	for index, weight := range weights {
		if weight < 0 {
			weight = 0
		}
		quota := float64(total) * weight / sum
		base := int64(math.Floor(quota))
		if base < 0 {
			base = 0
		}
		result[index] = base
		fractions[index] = quota - float64(base)
		allocated += base
	}

	remaining := total - allocated
	order := make([]int, len(weights))
	for index := range order {
		order[index] = index
	}
	sort.SliceStable(order, func(left, right int) bool {
		return fractions[order[left]] > fractions[order[right]]
	})
	for step := int64(0); step < remaining && len(order) > 0; step++ {
		result[order[step%int64(len(order))]]++
	}
	return result
}

func buildRecommendation(shortfall, extra int64, totalFloor int64,
	belowMinimum bool) string {
	if shortfall > 0 && belowMinimum {
		return fmt.Sprintf(
			"Stok kurang %s unit dari kebutuhan lantai %s unit. "+
				"Prioritaskan stok minimum tampilan dan tahan promosi "+
				"sampai stok bertambah.",
			FormatCount(shortfall), FormatCount(totalFloor))
	}
	if shortfall > 0 {
		return fmt.Sprintf(
			"Stok kurang %s unit dari kebutuhan lantai %s unit. "+
				"Tambah stok atau persingkat buffer bila lead time memungkinkan.",
			FormatCount(shortfall), FormatCount(totalFloor))
	}
	if extra > 0 {
		return fmt.Sprintf(
			"Lantai alokasi terpenuhi. Sisa %s unit dibagi proporsional "+
				"mengikuti penjualan harian tiap kanal.",
			FormatCount(extra))
	}
	return "Stok pas dengan kebutuhan lantai. Belum ada sisa untuk dibagi proporsional."
}

func isFinite(value float64) bool {
	return !math.IsNaN(value) && !math.IsInf(value, 0)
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

// FormatDecimal prints a decimal with an Indonesian comma.
func FormatDecimal(value float64, decimals int) string {
	text := strconv.FormatFloat(value, 'f', decimals, 64)
	return strings.Replace(text, ".", ",", 1)
}
