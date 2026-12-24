"""Pure logic for the shipping label cost calculator.

The calculator compares two ways to print order labels: a dedicated
thermal label printer and an existing A4 printer with sticker sheets.
All money is kept as unrounded floats and only rounded for display.
"""

import math
from dataclasses import dataclass
from typing import List, Optional

SCENARIO_VOLUMES = (50, 100, 250, 500, 1000)
MAX_COST = 10**12
MAX_VOLUME = 1_000_000
MAX_MONTHS = 120
MAX_LABELS = 100_000
MAX_WASTE_PCT = 50.0
EPSILON = 1e-9

VERDICT_THERMAL = "Termal lebih hemat"
VERDICT_A4 = "A4 lebih hemat"
VERDICT_EVEN = "Impas"

VERDICT_CSV = {
    VERDICT_THERMAL: "termal",
    VERDICT_A4: "a4",
    VERDICT_EVEN: "impas",
}

VERDICT_SHORT = {
    VERDICT_THERMAL: "Termal",
    VERDICT_A4: "A4",
    VERDICT_EVEN: "Impas",
}


@dataclass(frozen=True)
class LabelConfig:
    packages_per_month: int = 450
    thermal_printer_price: float = 550_000.0
    printer_life_months: int = 24
    thermal_maintenance_monthly: float = 10_000.0
    thermal_roll_price: float = 55_000.0
    labels_per_roll: int = 500
    a4_sticker_sheet_price: float = 500.0
    a4_ink_per_sheet: float = 700.0
    labels_per_a4_sheet: int = 2
    waste_pct: float = 3.0


@dataclass(frozen=True)
class Scenario:
    volume: int
    thermal_monthly: float
    a4_monthly: float
    savings: float
    verdict: str


@dataclass(frozen=True)
class LabelResult:
    config: LabelConfig
    waste_factor: float
    thermal_consumable_raw: float
    thermal_consumable: float
    a4_consumable_raw: float
    a4_consumable: float
    printer_depreciation_monthly: float
    thermal_fixed_monthly: float
    thermal_total_per_label: float
    a4_total_per_label: float
    savings_per_label: float
    thermal_monthly: float
    a4_monthly: float
    monthly_savings: float
    annual_savings: float
    break_even_volume: Optional[int]
    payback_months: Optional[float]
    verdict: str
    warnings: List[str]
    scenarios: List[Scenario]


def round_rupiah(value: float) -> int:
    """Round a rupiah value half up, including negative values."""
    if value >= 0:
        return int(math.floor(value + 0.5))
    return -int(math.floor(-value + 0.5))


def format_number(value: float, decimals: int = 0) -> str:
    """Format a number with Indonesian thousands and decimal separators."""
    if decimals == 0:
        text = f"{value:,.0f}"
    else:
        text = f"{value:,.{decimals}f}"
    return text.replace(",", "X").replace(".", ",").replace("X", ".")


def format_rupiah(value: float) -> str:
    rounded = round_rupiah(value)
    if rounded < 0:
        return "-Rp " + format_number(abs(rounded))
    return "Rp " + format_number(rounded)


def format_signed_rupiah(value: float) -> str:
    rounded = round_rupiah(value)
    if rounded > 0:
        return "+Rp " + format_number(rounded)
    if rounded < 0:
        return "-Rp " + format_number(abs(rounded))
    return "Rp 0"


def format_pct(value: float, decimals: int = 2) -> str:
    return format_number(value, decimals) + "%"


def classify_savings(savings: float) -> str:
    """Classify a savings figure. Positive means thermal is cheaper."""
    if savings > EPSILON:
        return VERDICT_THERMAL
    if savings < -EPSILON:
        return VERDICT_A4
    return VERDICT_EVEN


def validate_config(config: LabelConfig) -> None:
    _validate_integer(
        "Paket per bulan", config.packages_per_month, 1, MAX_VOLUME
    )
    _validate_cost(
        "Harga printer termal", config.thermal_printer_price
    )
    _validate_integer(
        "Umur printer termal", config.printer_life_months, 1, MAX_MONTHS
    )
    _validate_cost(
        "Biaya perawatan bulanan", config.thermal_maintenance_monthly
    )
    _validate_cost(
        "Harga roll label termal", config.thermal_roll_price
    )
    _validate_integer(
        "Label per roll", config.labels_per_roll, 1, MAX_LABELS
    )
    _validate_cost(
        "Harga lembar stiker A4", config.a4_sticker_sheet_price
    )
    _validate_cost(
        "Biaya tinta per lembar A4", config.a4_ink_per_sheet
    )
    _validate_integer(
        "Label per lembar A4", config.labels_per_a4_sheet, 1, MAX_LABELS
    )
    _validate_rate(
        "Tingkat buang", config.waste_pct, 0.0, MAX_WASTE_PCT
    )


def _validate_integer(name: str, value: object, minimum: int, maximum: int) -> None:
    if isinstance(value, bool) or not isinstance(value, int):
        raise ValueError(
            f"{name} harus bilangan bulat {minimum} sampai {maximum}."
        )
    if value < minimum or value > maximum:
        raise ValueError(
            f"{name} harus di antara {minimum} dan {maximum}."
        )


def _validate_cost(name: str, value: object) -> None:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{name} harus berupa angka rupiah.")
    number = float(value)
    if not math.isfinite(number):
        raise ValueError(f"{name} harus angka yang valid.")
    if number < 0 or number > MAX_COST:
        raise ValueError(
            f"{name} harus di antara Rp 0 dan Rp {format_number(MAX_COST)}."
        )


def _validate_rate(name: str, value: object, minimum: float, maximum: float) -> None:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{name} harus berupa angka persen.")
    number = float(value)
    if not math.isfinite(number):
        raise ValueError(f"{name} harus angka yang valid.")
    if number < minimum or number > maximum:
        raise ValueError(
            f"{name} harus di antara {format_number(minimum)} dan "
            f"{format_number(maximum)} persen."
        )


def calculate_label_cost(config: LabelConfig) -> LabelResult:
    """Compare thermal labels against A4 sticker sheets."""
    validate_config(config)

    waste_factor = 1.0 - (float(config.waste_pct) / 100.0)
    thermal_consumable_raw = (
        float(config.thermal_roll_price) / config.labels_per_roll
    )
    a4_consumable_raw = (
        float(config.a4_sticker_sheet_price)
        + float(config.a4_ink_per_sheet)
    ) / config.labels_per_a4_sheet

    thermal_consumable = thermal_consumable_raw / waste_factor
    a4_consumable = a4_consumable_raw / waste_factor

    depreciation = (
        float(config.thermal_printer_price) / config.printer_life_months
    )
    fixed_monthly = depreciation + float(config.thermal_maintenance_monthly)

    volume = config.packages_per_month
    thermal_monthly = volume * thermal_consumable + fixed_monthly
    a4_monthly = volume * a4_consumable
    monthly_savings = a4_monthly - thermal_monthly

    thermal_total_per_label = thermal_consumable + fixed_monthly / volume
    a4_total_per_label = a4_consumable
    savings_per_label = a4_total_per_label - thermal_total_per_label

    consumable_gap = a4_consumable - thermal_consumable
    if consumable_gap > EPSILON:
        if fixed_monthly <= EPSILON:
            break_even: Optional[int] = 0
        else:
            break_even = int(
                math.ceil(fixed_monthly / consumable_gap - 1e-12)
            )
    elif consumable_gap < -EPSILON:
        break_even = None
    else:
        break_even = 0 if fixed_monthly <= EPSILON else None

    if monthly_savings > EPSILON:
        if config.thermal_printer_price <= 0:
            payback: Optional[float] = 0.0
        else:
            payback = float(config.thermal_printer_price) / monthly_savings
    else:
        payback = None

    verdict = classify_savings(monthly_savings)
    warnings = _build_warnings(
        config, break_even, monthly_savings, payback
    )
    scenarios = [
        _build_scenario(
            scenario_volume,
            thermal_consumable,
            a4_consumable,
            fixed_monthly,
        )
        for scenario_volume in SCENARIO_VOLUMES
    ]

    return LabelResult(
        config=config,
        waste_factor=waste_factor,
        thermal_consumable_raw=thermal_consumable_raw,
        thermal_consumable=thermal_consumable,
        a4_consumable_raw=a4_consumable_raw,
        a4_consumable=a4_consumable,
        printer_depreciation_monthly=depreciation,
        thermal_fixed_monthly=fixed_monthly,
        thermal_total_per_label=thermal_total_per_label,
        a4_total_per_label=a4_total_per_label,
        savings_per_label=savings_per_label,
        thermal_monthly=thermal_monthly,
        a4_monthly=a4_monthly,
        monthly_savings=monthly_savings,
        annual_savings=monthly_savings * 12.0,
        break_even_volume=break_even,
        payback_months=payback,
        verdict=verdict,
        warnings=warnings,
        scenarios=scenarios,
    )


def _build_scenario(
    volume: int,
    thermal_consumable: float,
    a4_consumable: float,
    fixed_monthly: float,
) -> Scenario:
    thermal_monthly = volume * thermal_consumable + fixed_monthly
    a4_monthly = volume * a4_consumable
    savings = a4_monthly - thermal_monthly
    return Scenario(
        volume=volume,
        thermal_monthly=thermal_monthly,
        a4_monthly=a4_monthly,
        savings=savings,
        verdict=classify_savings(savings),
    )


def _build_warnings(
    config: LabelConfig,
    break_even: Optional[int],
    monthly_savings: float,
    payback: Optional[float],
) -> List[str]:
    warnings: List[str] = []
    volume = config.packages_per_month

    if break_even is None:
        thermal_label = format_rupiah(
            config.thermal_roll_price / config.labels_per_roll
        )
        a4_label = format_rupiah(
            (config.a4_sticker_sheet_price + config.a4_ink_per_sheet)
            / config.labels_per_a4_sheet
        )
        warnings.append(
            "Biaya bahan label termal tidak lebih murah dari A4 "
            f"pada parameter ini (sebelum buang {thermal_label} vs "
            f"{a4_label} per label), sehingga printer termal tidak "
            "akan impas pada volume berapa pun."
        )
    elif break_even > 0 and volume < break_even:
        warnings.append(
            f"Volume {format_number(volume)} paket per bulan di bawah "
            f"titik impas {format_number(break_even)} paket per bulan, "
            "sehingga A4 lebih murah."
        )

    if (
        payback is not None
        and monthly_savings > EPSILON
        and payback > config.printer_life_months
    ):
        warnings.append(
            f"Balik modal printer termal {format_number(payback, 2)} "
            f"bulan, melebihi umur pakai {config.printer_life_months} "
            "bulan."
        )

    if config.waste_pct > 10:
        warnings.append(
            f"Tingkat buang {format_pct(config.waste_pct)} cukup tinggi. "
            "Periksa pengaturan cetak, ukuran label, dan kualitas kertas."
        )

    return [warning for warning in warnings if warning]
