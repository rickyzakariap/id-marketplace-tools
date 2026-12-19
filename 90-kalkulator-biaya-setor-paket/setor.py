"""Pure logic for the drop-off versus pickup cost calculator.

All money values are integer rupiah, distances and durations are floats, and
the module performs no I/O so every calculation can be tested directly.
Unrounded floats are used internally; rupiah fields in the result are rounded
to the nearest rupiah for display and export.
"""

import math
from dataclasses import dataclass, replace
from typing import List, Optional

WEEKS_PER_MONTH = 52 / 12
MIN_TRIPS_PER_WEEK = 0.25
MAX_TRIPS_PER_WEEK = 21.0
MAX_PACKAGES = 1_000_000
MAX_DISTANCE_KM = 1000.0
MIN_CONSUMPTION = 1.0
MAX_CONSUMPTION = 200.0
MAX_MINUTES_PER_TRIP = 1440.0
MAX_SMALL_FEE = 1_000_000
MAX_LARGE_FEE = 10_000_000
SCENARIO_HOURLY_VALUES = (0, 5_000, 10_000, 15_000, 25_000, 40_000)

STATUS_SELF = "Setor sendiri"
STATUS_PICKUP = "Pickup"
STATUS_EQUAL = "Seimbang"


@dataclass(frozen=True)
class SetorConfig:
    packages_per_month: int = 300
    trips_per_week: float = 3.0
    distance_km: float = 12.0
    consumption_km_per_liter: float = 40.0
    fuel_price: int = 10_000
    parking_per_trip: int = 2_000
    toll_per_trip: int = 0
    minutes_per_trip: float = 45.0
    hourly_value: int = 15_000
    other_per_trip: int = 0
    pickup_per_package: int = 1_500
    pickup_per_pickup: int = 0


@dataclass(frozen=True)
class ScenarioRow:
    hourly_value: int
    dropoff_monthly: int
    pickup_monthly: int
    savings_monthly: int
    dropoff_per_package: int
    pickup_per_package: int
    is_actual: bool
    status: str


@dataclass(frozen=True)
class SetorResult:
    config: SetorConfig
    monthly_trips: float
    packages_per_trip: float
    fuel_per_trip: int
    fixed_per_trip: int
    time_cost_per_trip: int
    dropoff_per_trip: int
    dropoff_monthly: int
    dropoff_per_package: int
    pickup_package_monthly: int
    pickup_visit_monthly: int
    pickup_monthly: int
    pickup_per_package: int
    time_hours_monthly: float
    savings_monthly: int
    savings_yearly: int
    status: str
    max_pickup_per_package: Optional[int]
    max_hourly_value: Optional[int]
    min_packages_for_dropoff: Optional[int]
    scenarios: List[ScenarioRow]
    recommendation: str
    warnings: List[str]


def round_rupiah(value: float) -> int:
    """Round a rupiah value half up."""
    return int(math.floor(value + 0.5))


def format_rupiah(value: int) -> str:
    """Format an integer rupiah value with Indonesian thousands dots."""
    if value < 0:
        return "-Rp " + f"{abs(value):,}".replace(",", ".")
    return "Rp " + f"{value:,}".replace(",", ".")


def format_signed_rupiah(value: int) -> str:
    """Format a signed rupiah value for a difference column."""
    if value > 0:
        return "+Rp " + f"{value:,}".replace(",", ".")
    if value < 0:
        return "-Rp " + f"{abs(value):,}".replace(",", ".")
    return "Rp 0"


def format_decimal_id(value: float, decimals: int = 2) -> str:
    """Format a number with Indonesian thousands and decimal separators."""
    text = f"{value:,.{decimals}f}"
    return text.replace(",", "_").replace(".", ",").replace("_", ".")


def status_for_savings(savings: int) -> str:
    """Classify a monthly savings value, positive means drop-off wins."""
    if savings > 0:
        return STATUS_SELF
    if savings < 0:
        return STATUS_PICKUP
    return STATUS_EQUAL


def _require_finite(value: float, label: str) -> None:
    if not math.isfinite(value):
        raise ValueError(f"{label} harus angka yang valid.")


def validate_config(config: SetorConfig) -> None:
    if config.packages_per_month < 1:
        raise ValueError("Paket per bulan minimal 1.")
    if config.packages_per_month > MAX_PACKAGES:
        raise ValueError("Paket per bulan maksimal 1.000.000.")

    _require_finite(config.trips_per_week, "Setoran per minggu")
    if config.trips_per_week < MIN_TRIPS_PER_WEEK:
        raise ValueError("Setoran per minggu minimal 0,25 kali.")
    if config.trips_per_week > MAX_TRIPS_PER_WEEK:
        raise ValueError("Setoran per minggu maksimal 21 kali.")

    _require_finite(config.distance_km, "Jarak pulang pergi")
    if config.distance_km < 0:
        raise ValueError("Jarak pulang pergi tidak boleh negatif.")
    if config.distance_km > MAX_DISTANCE_KM:
        raise ValueError("Jarak pulang pergi maksimal 1.000 km.")

    _require_finite(config.consumption_km_per_liter, "Konsumsi BBM")
    if config.consumption_km_per_liter < MIN_CONSUMPTION:
        raise ValueError("Konsumsi BBM minimal 1 km per liter.")
    if config.consumption_km_per_liter > MAX_CONSUMPTION:
        raise ValueError("Konsumsi BBM maksimal 200 km per liter.")

    if config.fuel_price < 0:
        raise ValueError("Harga BBM tidak boleh negatif.")
    if config.fuel_price > MAX_SMALL_FEE:
        raise ValueError("Harga BBM terlalu besar.")
    if config.parking_per_trip < 0:
        raise ValueError("Biaya parkir tidak boleh negatif.")
    if config.parking_per_trip > MAX_SMALL_FEE:
        raise ValueError("Biaya parkir terlalu besar.")
    if config.toll_per_trip < 0:
        raise ValueError("Biaya tol tidak boleh negatif.")
    if config.toll_per_trip > MAX_LARGE_FEE:
        raise ValueError("Biaya tol terlalu besar.")

    _require_finite(config.minutes_per_trip, "Waktu per setoran")
    if config.minutes_per_trip < 0:
        raise ValueError("Waktu per setoran tidak boleh negatif.")
    if config.minutes_per_trip > MAX_MINUTES_PER_TRIP:
        raise ValueError("Waktu per setoran maksimal 1.440 menit.")

    if config.hourly_value < 0:
        raise ValueError("Nilai waktu tidak boleh negatif.")
    if config.hourly_value > MAX_LARGE_FEE:
        raise ValueError("Nilai waktu terlalu besar.")
    if config.other_per_trip < 0:
        raise ValueError("Biaya lain tidak boleh negatif.")
    if config.other_per_trip > MAX_LARGE_FEE:
        raise ValueError("Biaya lain terlalu besar.")
    if config.pickup_per_package < 0:
        raise ValueError("Biaya pickup per paket tidak boleh negatif.")
    if config.pickup_per_package > MAX_SMALL_FEE:
        raise ValueError("Biaya pickup per paket terlalu besar.")
    if config.pickup_per_pickup < 0:
        raise ValueError("Biaya pickup per penjemputan tidak boleh negatif.")
    if config.pickup_per_pickup > MAX_LARGE_FEE:
        raise ValueError("Biaya pickup per penjemputan terlalu besar.")


def _build_scenarios(config: SetorConfig, monthly_trips: float,
                     time_hours_monthly: float, non_time_monthly: float,
                     pickup_monthly: float) -> List[ScenarioRow]:
    values = set(SCENARIO_HOURLY_VALUES)
    values.add(config.hourly_value)
    pickup_total = round_rupiah(pickup_monthly)
    pickup_per_package = round_rupiah(
        pickup_monthly / config.packages_per_month
    )
    rows: List[ScenarioRow] = []
    for hourly_value in sorted(values):
        dropoff_raw = non_time_monthly + time_hours_monthly * hourly_value
        dropoff_monthly = round_rupiah(dropoff_raw)
        dropoff_per_package = round_rupiah(
            dropoff_raw / config.packages_per_month
        )
        savings = pickup_total - dropoff_monthly
        rows.append(ScenarioRow(
            hourly_value=hourly_value,
            dropoff_monthly=dropoff_monthly,
            pickup_monthly=pickup_total,
            savings_monthly=savings,
            dropoff_per_package=dropoff_per_package,
            pickup_per_package=pickup_per_package,
            is_actual=hourly_value == config.hourly_value,
            status=status_for_savings(savings),
        ))
    return rows


def _max_pickup_per_package(dropoff_monthly: float,
                            pickup_visit_monthly: float,
                            packages_per_month: int) -> Optional[int]:
    available = dropoff_monthly - pickup_visit_monthly
    if available < -0.000001:
        return None
    value = available / packages_per_month
    return max(0, int(math.floor(value + 0.000000001)))


def _max_hourly_value(pickup_monthly: float, non_time_monthly: float,
                      time_hours_monthly: float) -> Optional[int]:
    if time_hours_monthly <= 0.000000000001:
        return None
    budget = pickup_monthly - non_time_monthly
    if budget < -0.000001:
        return None
    value = budget / time_hours_monthly
    return max(0, int(math.floor(value + 0.000000001)))


def _min_packages_for_dropoff(config: SetorConfig, monthly_trips: float,
                              dropoff_per_trip: float) -> Optional[int]:
    if config.pickup_per_package <= 0:
        if config.pickup_per_pickup >= dropoff_per_trip - 0.000000001:
            return 0
        return None
    threshold = (
        monthly_trips
        * (dropoff_per_trip - config.pickup_per_pickup)
        / config.pickup_per_package
    )
    if threshold <= 0.000000001:
        return 0
    return int(math.ceil(threshold - 0.000000001))


def calculate_setor(config: SetorConfig) -> SetorResult:
    validate_config(config)

    monthly_trips = config.trips_per_week * WEEKS_PER_MONTH
    packages_per_trip = config.packages_per_month / monthly_trips
    fuel_per_trip_raw = (
        config.distance_km / config.consumption_km_per_liter
        * config.fuel_price
    )
    time_cost_per_trip_raw = (
        config.minutes_per_trip / 60 * config.hourly_value
    )
    fixed_per_trip = (
        config.parking_per_trip + config.toll_per_trip
        + config.other_per_trip
    )
    dropoff_per_trip_raw = (
        fuel_per_trip_raw + time_cost_per_trip_raw + fixed_per_trip
    )
    non_time_per_trip_raw = fuel_per_trip_raw + fixed_per_trip
    non_time_monthly_raw = non_time_per_trip_raw * monthly_trips
    time_hours_monthly = config.minutes_per_trip / 60 * monthly_trips
    dropoff_monthly_raw = dropoff_per_trip_raw * monthly_trips

    pickup_package_raw = (
        config.packages_per_month * config.pickup_per_package
    )
    pickup_visit_raw = monthly_trips * config.pickup_per_pickup
    pickup_monthly_raw = pickup_package_raw + pickup_visit_raw

    dropoff_monthly = round_rupiah(dropoff_monthly_raw)
    pickup_monthly = round_rupiah(pickup_monthly_raw)
    savings_monthly = pickup_monthly - dropoff_monthly

    result = SetorResult(
        config=config,
        monthly_trips=monthly_trips,
        packages_per_trip=packages_per_trip,
        fuel_per_trip=round_rupiah(fuel_per_trip_raw),
        fixed_per_trip=fixed_per_trip,
        time_cost_per_trip=round_rupiah(time_cost_per_trip_raw),
        dropoff_per_trip=round_rupiah(dropoff_per_trip_raw),
        dropoff_monthly=dropoff_monthly,
        dropoff_per_package=round_rupiah(
            dropoff_monthly_raw / config.packages_per_month
        ),
        pickup_package_monthly=round_rupiah(pickup_package_raw),
        pickup_visit_monthly=round_rupiah(pickup_visit_raw),
        pickup_monthly=pickup_monthly,
        pickup_per_package=round_rupiah(
            pickup_monthly_raw / config.packages_per_month
        ),
        time_hours_monthly=time_hours_monthly,
        savings_monthly=savings_monthly,
        savings_yearly=savings_monthly * 12,
        status=status_for_savings(savings_monthly),
        max_pickup_per_package=_max_pickup_per_package(
            dropoff_monthly_raw, pickup_visit_raw,
            config.packages_per_month,
        ),
        max_hourly_value=_max_hourly_value(
            pickup_monthly_raw, non_time_monthly_raw, time_hours_monthly,
        ),
        min_packages_for_dropoff=_min_packages_for_dropoff(
            config, monthly_trips, dropoff_per_trip_raw,
        ),
        scenarios=_build_scenarios(
            config, monthly_trips, time_hours_monthly,
            non_time_monthly_raw, pickup_monthly_raw,
        ),
        recommendation="",
        warnings=[],
    )
    with_warnings = replace(result, warnings=build_warnings(result))
    recommendation = build_recommendation(with_warnings)
    return replace(with_warnings, recommendation=recommendation)


def build_warnings(result: SetorResult) -> List[str]:
    config = result.config
    warnings: List[str] = []

    if config.hourly_value == 0:
        warnings.append(
            "Nilai waktu dihitung Rp 0 per jam. Jika waktu setor dianggap "
            "berharga, naikkan --nilai-waktu-per-jam agar biaya sebenarnya "
            "terlihat."
        )
    if result.dropoff_per_trip == 0:
        warnings.append(
            "Biaya setor sendiri dihitung Rp 0 per setoran. Periksa jarak, "
            "parkir, tol, biaya lain, dan nilai waktu."
        )
    if result.packages_per_trip < 5:
        warnings.append(
            f"Hanya {format_decimal_id(result.packages_per_trip)} paket per "
            "setoran. Menggabungkan paket ke lebih sedikit setoran atau "
            "memakai pickup bisa menurunkan biaya per paket."
        )
    if config.pickup_per_package == 0 and config.pickup_per_pickup == 0:
        warnings.append(
            "Pickup dihitung gratis tanpa biaya paket maupun penjemputan. "
            "Pastikan tidak ada syarat minimum paket atau biaya layanan dari "
            "kurir."
        )
    elif config.pickup_per_pickup == 0 and config.pickup_per_package > 0:
        warnings.append(
            "Pickup dimodelkan tanpa biaya tetap per penjemputan. Jika kurir "
            "menagih biaya per penjemputan, isi "
            "--biaya-pickup-per-penjemputan."
        )
    if config.minutes_per_trip == 0 and config.hourly_value > 0:
        warnings.append(
            "Waktu per setoran 0 menit, sehingga nilai waktu tidak menambah "
            "biaya setor sendiri."
        )
    if result.max_pickup_per_package is None and config.pickup_per_pickup > 0:
        warnings.append(
            "Biaya per penjemputan saja sudah lebih besar dari total biaya "
            "setor sendiri per setoran, sehingga pickup tidak bisa lebih murah "
            "dengan tarif per paket berapa pun."
        )
    if (result.min_packages_for_dropoff is None
            and config.pickup_per_package == 0):
        warnings.append(
            "Biaya pickup per paket Rp 0, sehingga jumlah paket tidak "
            "mengubah biaya pickup. Tidak ada ambang paket untuk setor sendiri."
        )
    if result.max_hourly_value is None and result.time_hours_monthly > 0:
        warnings.append(
            "Biaya setor sendiri di luar waktu sudah lebih besar dari pickup, "
            "sehingga pickup tetap lebih murah pada nilai waktu berapa pun."
        )
    return warnings


def build_recommendation(result: SetorResult) -> str:
    sentences: List[str] = []

    if result.status == STATUS_SELF:
        sentences.append(
            f"Setor sendiri diperkirakan lebih murah "
            f"{format_rupiah(result.savings_monthly)} per bulan atau "
            f"{format_rupiah(result.savings_yearly)} per tahun."
        )
    elif result.status == STATUS_PICKUP:
        sentences.append(
            f"Pickup diperkirakan lebih murah "
            f"{format_rupiah(-result.savings_monthly)} per bulan atau "
            f"{format_rupiah(-result.savings_yearly)} per tahun."
        )
    else:
        sentences.append(
            "Biaya setor sendiri dan pickup sama setelah pembulatan rupiah."
        )

    sentences.append(
        f"Biaya setor sendiri {format_rupiah(result.dropoff_per_package)} per "
        f"paket, sedangkan pickup {format_rupiah(result.pickup_per_package)} "
        "per paket."
    )

    if result.time_hours_monthly <= 0.000000000001:
        sentences.append(
            "Waktu per setoran 0 menit, sehingga nilai waktu tidak mengubah "
            "perbandingan."
        )
    elif result.max_hourly_value is not None:
        if result.status == STATUS_SELF:
            sentences.append(
                "Setor sendiri tetap lebih murah selama nilai waktu tidak "
                f"lebih dari {format_rupiah(result.max_hourly_value)} per jam."
            )
        else:
            sentences.append(
                "Setor sendiri baru lebih murah jika nilai waktu tidak lebih "
                f"dari {format_rupiah(result.max_hourly_value)} per jam."
            )
    else:
        sentences.append(
            "Biaya setor sendiri di luar waktu sudah lebih besar dari pickup, "
            "sehingga pickup tetap lebih murah pada nilai waktu berapa pun."
        )

    if result.max_pickup_per_package is not None:
        sentences.append(
            "Dengan biaya penjemputan yang sama, pickup masih setara atau "
            "lebih murah jika tarif per paket paling tinggi "
            f"{format_rupiah(result.max_pickup_per_package)}."
        )
    if result.min_packages_for_dropoff is not None:
        if result.min_packages_for_dropoff == 0:
            sentences.append(
                "Setor sendiri sudah setara atau lebih murah pada jumlah paket "
                "berapa pun."
            )
        else:
            sentences.append(
                "Setor sendiri mulai setara atau lebih murah pada "
                f"{format_decimal_id(result.min_packages_for_dropoff, 0)} "
                "paket per bulan."
            )
    return " ".join(sentences)
