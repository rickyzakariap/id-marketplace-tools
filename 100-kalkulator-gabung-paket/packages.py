"""Pure logic for the shipment consolidation calculator.

All functions in this module are independent from argparse and stdout so the
validation, calculations, and formatting can be unit tested directly.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Any

MAX_SHIPPING = 10_000_000.0
MAX_GOODS_VALUE = 100_000_000_000.0
MAX_PACKAGES = 20
MIN_PACKAGES = 2
EPSILON = 0.005


class InputError(ValueError):
    """Raised when user input cannot be used for a calculation."""


@dataclass(frozen=True)
class Config:
    shipping_separate: tuple[float, ...]
    combined_shipping: float
    packaging_cost: float
    handling_cost: float
    goods_value: float
    risk_percent: float


def parse_float(raw: str, label: str, minimum: float, maximum: float,
                allow_minimum: bool = True) -> float:
    """Parse a finite number from text and validate its range."""
    if raw is None:
        raise InputError(f"{label} wajib diisi")
    text = str(raw).strip()
    if not text:
        raise InputError(f"{label} wajib diisi")
    try:
        value = float(text)
    except ValueError as exc:
        raise InputError(f"{label} harus berupa angka, bukan '{text}'") from exc
    if not math.isfinite(value):
        raise InputError(f"{label} harus berupa angka terbatas, bukan tak hingga")
    if allow_minimum:
        if value < minimum:
            raise InputError(f"{label} minimal {format_number(minimum)}")
    elif value <= minimum:
        raise InputError(f"{label} harus lebih dari {format_number(minimum)}")
    if value > maximum:
        raise InputError(f"{label} maksimal {format_number(maximum)}")
    return value


def parse_shipping_costs(raw: str) -> tuple[float, ...]:
    """Parse a comma separated list of separate shipment costs."""
    if raw is None or not str(raw).strip():
        raise InputError("ongkir terpisah wajib diisi, pisahkan tiap paket dengan koma")
    parts = [part.strip() for part in str(raw).split(",")]
    if any(part == "" for part in parts):
        raise InputError("ongkir terpisah berisi entri kosong, periksa tanda koma")
    if len(parts) < MIN_PACKAGES:
        raise InputError(f"ongkir terpisah butuh minimal {MIN_PACKAGES} paket")
    if len(parts) > MAX_PACKAGES:
        raise InputError(f"ongkir terpisah maksimal {MAX_PACKAGES} paket")
    values = []
    for index, part in enumerate(parts, start=1):
        label = f"ongkir terpisah paket ke-{index}"
        values.append(parse_float(part, label, 0.0, MAX_SHIPPING, allow_minimum=False))
    return tuple(values)


def parse_config(raw: dict[str, str]) -> Config:
    """Validate all raw CLI values and return a typed configuration."""
    shipping = parse_shipping_costs(raw.get("ongkir_terpisah", ""))
    combined = parse_float(
        raw.get("ongkir_gabung", ""), "ongkir gabung", 0.0, MAX_SHIPPING
    )
    packaging = parse_float(
        raw.get("biaya_kemasan", ""), "biaya kemasan", 0.0, MAX_SHIPPING
    )
    handling = parse_float(
        raw.get("biaya_tangani", ""), "biaya penanganan", 0.0, MAX_SHIPPING
    )
    goods = parse_float(
        raw.get("nilai_barang", ""), "nilai barang", 0.0, MAX_GOODS_VALUE,
        allow_minimum=False,
    )
    risk = parse_float(raw.get("risiko_persen", ""), "risiko", 0.0, 100.0)
    return Config(
        shipping_separate=shipping,
        combined_shipping=combined,
        packaging_cost=packaging,
        handling_cost=handling,
        goods_value=goods,
        risk_percent=risk,
    )


def format_number(value: float, decimals: int = 2) -> str:
    """Format a number with Indonesian decimal comma and no thousands separator."""
    rounded = round(value, decimals)
    if abs(rounded) < 0.5 * (10 ** -decimals):
        rounded = 0.0
    text = f"{rounded:,.{decimals}f}".replace(",", "_").replace(".", ",")
    return text.replace("_", ".")


def format_rupiah(value: float) -> str:
    """Format rupiah with dot thousands separators and no decimals."""
    rounded = round(value)
    sign = "-" if rounded < 0 else ""
    text = f"{abs(rounded):,.0f}".replace(",", ".")
    return f"{sign}Rp {text}"


def format_percent(value: float, decimals: int = 1) -> str:
    """Format a percentage with Indonesian decimal comma."""
    return f"{format_number(value, decimals)}%"


def classify(gross_saving: float, net_saving: float,
             combined_shipping: float, separate_total: float) -> tuple[str, str]:
    """Return status code and Indonesian status label."""
    if net_saving > EPSILON:
        return "gabung_hemat", "Gabung paket menghemat"
    if abs(net_saving) <= EPSILON:
        if combined_shipping > separate_total:
            return "pisah_lebih_murah", "Pisah paket lebih murah"
        return "gabung_impas", "Gabung paket impas"
    if gross_saving <= 0 or combined_shipping >= separate_total:
        return "pisah_lebih_murah", "Pisah paket lebih murah"
    return "gabung_rugi", "Gabung paket rugi setelah biaya tambahan"


def evaluate(separate_total: float, combined_shipping: float,
             packaging_cost: float, handling_cost: float,
             risk_reserve: float) -> dict[str, Any]:
    """Evaluate one combined shipping quote against separate shipments."""
    gross = separate_total - combined_shipping
    extra = packaging_cost + handling_cost + risk_reserve
    net = separate_total - combined_shipping - extra
    combined_total = combined_shipping + extra
    saving_percent = (net / separate_total * 100.0) if separate_total > 0 else 0.0
    code, label = classify(gross, net, combined_shipping, separate_total)
    return {
        "gross_saving": gross,
        "extra_cost": extra,
        "net_saving": net,
        "combined_total": combined_total,
        "saving_percent": saving_percent,
        "status_code": code,
        "status": label,
    }


def build_scenarios(separate_total: float, config: Config,
                    risk_reserve: float) -> list[dict[str, Any]]:
    """Show how net savings move when the combined shipping quote changes."""
    changes = (
        ("Ongkir gabung turun 10%", 0.9),
        ("Sesuai input", 1.0),
        ("Ongkir gabung naik 10%", 1.1),
        ("Ongkir gabung naik 20%", 1.2),
    )
    scenarios = []
    for label, ratio in changes:
        quote = config.combined_shipping * ratio
        result = evaluate(
            separate_total,
            quote,
            config.packaging_cost,
            config.handling_cost,
            risk_reserve,
        )
        scenarios.append({
            "label": label,
            "ratio": ratio,
            "combined_shipping": round(quote, 2),
            "net_saving": round(result["net_saving"], 2),
            "saving_percent": round(result["saving_percent"], 2),
            "status_code": result["status_code"],
            "status": result["status"],
        })
    return scenarios


def analyze(config: Config) -> dict[str, Any]:
    """Run the full consolidation analysis for a validated configuration."""
    package_count = len(config.shipping_separate)
    separate_total = sum(config.shipping_separate)
    risk_reserve = config.goods_value * config.risk_percent / 100.0
    result = evaluate(
        separate_total,
        config.combined_shipping,
        config.packaging_cost,
        config.handling_cost,
        risk_reserve,
    )
    gross = result["gross_saving"]
    extra = result["extra_cost"]
    net = result["net_saving"]
    saving_percent = result["saving_percent"]
    max_combined = max(0.0, separate_total - extra)
    max_extra = max(0.0, gross)
    extra_ratio = (extra / gross * 100.0) if gross > 0 else None
    saving_per_order = net / package_count

    warnings: list[str] = []
    if config.combined_shipping >= separate_total:
        warnings.append(
            "Ongkir gabung tidak lebih murah dari total ongkir terpisah."
        )
    if gross > 0 and extra > gross and net < 0:
        warnings.append(
            "Biaya tambahan dan cadangan risiko melebihi selisih ongkir, "
            "sehingga gabung paket belum menguntungkan."
        )
    if gross > 0 and risk_reserve > gross * 0.5 and risk_reserve > 0:
        warnings.append(
            f"Cadangan risiko {format_rupiah(risk_reserve)} memakan lebih dari "
            f"separuh selisih ongkir {format_rupiah(gross)}."
        )
    if net > 0 and 0 < saving_percent < 3:
        warnings.append(
            "Hemat bersih kurang dari 3 persen ongkir terpisah, "
            "pertimbangkan risiko salah kirim dan komplain."
        )
    if separate_total - extra <= 0:
        warnings.append(
            "Batas ongkir gabung impas nol: biaya tambahan dan risiko sudah "
            "menutup seluruh ongkir terpisah."
        )

    if result["status_code"] == "gabung_hemat":
        recommendation = (
            f"Gabung paket menghemat {format_rupiah(net)} "
            f"({format_percent(saving_percent, 1)}) dibanding kirim terpisah. "
            f"Batas ongkir gabung agar tetap impas {format_rupiah(max_combined)}. "
            "Pastikan marketplace mengizinkan penggabungan dan kemasan cukup kuat."
        )
    elif result["status_code"] == "gabung_impas":
        recommendation = (
            "Gabung paket hanya impas. Pilih kirim terpisah jika ingin resi dan "
            "penanganan tiap pesanan lebih jelas."
        )
    elif result["status_code"] == "gabung_rugi":
        recommendation = (
            f"Ongkir gabung lebih murah {format_rupiah(gross)}, tetapi biaya "
            f"tambahan dan cadangan risiko {format_rupiah(extra)} membuat rugi "
            f"{format_rupiah(-net)}. Minta ongkir gabung maksimal "
            f"{format_rupiah(max_combined)} atau tetap kirim terpisah."
        )
    else:
        recommendation = (
            "Ongkir gabung tidak lebih murah dari total ongkir terpisah. "
            "Tetap kirim paket terpisah."
        )

    scenarios = build_scenarios(separate_total, config, risk_reserve)
    return {
        "config": {
            "shipping_separate": [round(value, 2) for value in config.shipping_separate],
            "combined_shipping": round(config.combined_shipping, 2),
            "packaging_cost": round(config.packaging_cost, 2),
            "handling_cost": round(config.handling_cost, 2),
            "goods_value": round(config.goods_value, 2),
            "risk_percent": round(config.risk_percent, 2),
        },
        "package_count": package_count,
        "separate_total": round(separate_total, 2),
        "combined_total": round(result["combined_total"], 2),
        "risk_reserve": round(risk_reserve, 2),
        "extra_cost": round(extra, 2),
        "gross_shipping_saving": round(gross, 2),
        "net_saving": round(net, 2),
        "saving_percent": round(saving_percent, 2),
        "saving_per_order": round(saving_per_order, 2),
        "max_combined_shipping": round(max_combined, 2),
        "max_extra_cost": round(max_extra, 2),
        "extra_cost_ratio_percent": (
            round(extra_ratio, 2) if extra_ratio is not None else None
        ),
        "status_code": result["status_code"],
        "status": result["status"],
        "recommendation": recommendation,
        "warnings": warnings,
        "scenarios": scenarios,
    }
