"""Text, JSON, and CSV output for the shipping label cost calculator."""

import csv
import io
import json
from typing import Dict, List

from label import (
    EPSILON,
    VERDICT_A4,
    VERDICT_CSV,
    VERDICT_SHORT,
    VERDICT_THERMAL,
    LabelResult,
    format_number,
    format_pct,
    format_rupiah,
    format_signed_rupiah,
    round_rupiah,
)

LABEL_WIDTH = 38


def _line(label: str, value: str) -> str:
    return f"{label:<{LABEL_WIDTH}}: {value}"


def _difference_text(
    value: float, positive_name: str, negative_name: str, word: str
) -> str:
    if value > EPSILON:
        return f"{format_rupiah(value)} lebih {word} {positive_name}"
    if value < -EPSILON:
        return f"{format_rupiah(abs(value))} lebih {word} {negative_name}"
    return "sama"


def _break_even_text(result: LabelResult) -> str:
    if result.break_even_volume is None:
        return "Tidak tercapai"
    return f"{format_number(result.break_even_volume)} paket per bulan"


def _payback_text(result: LabelResult) -> str:
    if result.payback_months is None:
        return "Tidak kembali"
    if result.payback_months <= 0:
        return "Langsung (tanpa biaya printer)"
    return f"{format_number(result.payback_months, 2)} bulan"


def _recommendation(result: LabelResult) -> str:
    config = result.config
    volume = config.packages_per_month
    volume_text = format_number(volume)
    saving_text = format_rupiah(abs(result.monthly_savings))
    break_even = result.break_even_volume
    if result.verdict == VERDICT_THERMAL:
        if result.payback_months is None:
            payback_sentence = (
                "Harga printer termal belum bisa dihitung balik modalnya."
            )
        elif result.payback_months <= config.printer_life_months:
            payback_sentence = (
                "Harga printer "
                f"{format_rupiah(config.thermal_printer_price)} kembali "
                f"modal dalam {format_number(result.payback_months, 2)} "
                f"bulan, di bawah umur pakai {config.printer_life_months} "
                "bulan."
            )
        else:
            payback_sentence = (
                "Namun balik modal "
                f"{format_number(result.payback_months, 2)} bulan melebihi "
                f"umur pakai {config.printer_life_months} bulan, jadi "
                "pertimbangkan printer termal bekas atau harga lebih rendah."
            )
        if break_even is not None and break_even > 0:
            guard = (
                f"Titik impas volume {format_number(break_even)} paket per "
                "bulan, jadi tunda pembelian jika volume rutin turun di "
                "bawah angka itu."
            )
        else:
            guard = (
                "Bahan label termal sudah lebih murah sejak volume kecil, "
                "jadi titik impas volume tidak menjadi penghalang."
            )
        return (
            f"Pada {volume_text} paket per bulan, printer termal lebih hemat "
            f"{saving_text} per bulan dibanding stiker A4. "
            f"{payback_sentence} {guard}"
        )
    if result.verdict == VERDICT_A4:
        if break_even is None:
            return (
                f"Pada {volume_text} paket per bulan, stiker A4 lebih hemat "
                f"{saving_text} per bulan dibanding label termal. Biaya bahan "
                "label termal tidak lebih murah dari A4 pada parameter ini, "
                "jadi printer termal tidak akan impas pada volume berapa pun "
                "sampai harga roll atau jumlah label per roll diperbaiki."
            )
        return (
            f"Pada {volume_text} paket per bulan, stiker A4 lebih hemat "
            f"{saving_text} per bulan dibanding label termal. Printer termal "
            f"baru lebih murah mulai {format_number(break_even)} paket per "
            "bulan, jadi tunda pembelian sampai volume rutin melewati titik "
            "impas itu."
        )
    return (
        f"Pada {volume_text} paket per bulan, biaya label termal dan A4 "
        "sama. Pilih yang lebih nyaman dipakai, lalu periksa ulang jika "
        "volume atau harga bahan berubah."
    )


def render_text(result: LabelResult) -> str:
    """Render the full human-readable report in Bahasa Indonesia."""
    config = result.config
    volume = config.packages_per_month
    lines: List[str] = [
        "Kalkulator Biaya Label Pengiriman",
        "=================================",
        "",
        "Input:",
        _line("Paket per bulan", f"{format_number(volume)} paket"),
        _line(
            "Harga printer termal",
            format_rupiah(config.thermal_printer_price),
        ),
        _line(
            "Umur printer termal",
            f"{config.printer_life_months} bulan",
        ),
        _line(
            "Biaya perawatan per bulan",
            format_rupiah(config.thermal_maintenance_monthly),
        ),
        _line(
            "Harga roll label termal",
            format_rupiah(config.thermal_roll_price),
        ),
        _line("Label per roll", f"{format_number(config.labels_per_roll)} label"),
        _line(
            "Harga lembar stiker A4",
            format_rupiah(config.a4_sticker_sheet_price),
        ),
        _line(
            "Biaya tinta per lembar A4",
            format_rupiah(config.a4_ink_per_sheet),
        ),
        _line(
            "Label per lembar A4",
            f"{format_number(config.labels_per_a4_sheet)} label",
        ),
        _line("Tingkat buang", format_pct(config.waste_pct)),
        "",
        "Biaya per label:",
        _line(
            "Bahan termal (sebelum buang)",
            format_rupiah(result.thermal_consumable_raw),
        ),
        _line(
            "Bahan termal (setelah buang)",
            format_rupiah(result.thermal_consumable),
        ),
        _line(
            "Bahan A4 (sebelum buang)",
            format_rupiah(result.a4_consumable_raw),
        ),
        _line(
            "Bahan A4 (setelah buang)",
            format_rupiah(result.a4_consumable),
        ),
        _line(
            "Penyusutan printer per bulan",
            format_rupiah(result.printer_depreciation_monthly),
        ),
        _line(
            "Biaya tetap termal per bulan",
            format_rupiah(result.thermal_fixed_monthly),
        ),
        _line(
            "Total termal per label",
            format_rupiah(result.thermal_total_per_label),
        ),
        _line(
            "Total A4 per label",
            format_rupiah(result.a4_total_per_label),
        ),
        _line(
            "Selisih per label",
            _difference_text(
                result.savings_per_label, "termal", "A4", "murah"
            ),
        ),
        "",
        f"Biaya bulanan ({format_number(volume)} paket):",
        _line("Termal", format_rupiah(result.thermal_monthly)),
        _line("A4", format_rupiah(result.a4_monthly)),
        _line(
            "Selisih bulanan",
            _difference_text(
                result.monthly_savings, "termal", "A4", "hemat"
            ),
        ),
        _line(
            "Selisih per tahun",
            _difference_text(
                result.annual_savings, "termal", "A4", "hemat"
            ),
        ),
        _line("Titik impas volume", _break_even_text(result)),
        _line("Balik modal printer", _payback_text(result)),
        _line("Status", result.verdict),
        "",
        "Skenario volume:",
        "Paket/bulan  Biaya termal  Biaya A4      Hemat termal   Pemenang",
    ]

    for scenario in result.scenarios:
        lines.append(
            f"{format_number(scenario.volume):>11}  "
            f"{format_rupiah(scenario.thermal_monthly):<12}  "
            f"{format_rupiah(scenario.a4_monthly):<12}  "
            f"{format_signed_rupiah(scenario.savings):<13}  "
            f"{VERDICT_SHORT[scenario.verdict]}"
        )

    lines.extend(["", "Catatan:"])
    if result.warnings:
        lines.extend(f"- {warning}" for warning in result.warnings)
    else:
        lines.append("- Tidak ada peringatan pada parameter ini.")
    lines.extend(["", "Rekomendasi:", _recommendation(result)])
    return "\n".join(lines)


def _money(value: float) -> int:
    return round_rupiah(value)


def _two(value: float) -> float:
    return round(value, 2)


def _six(value: float) -> float:
    return round(value, 6)


def build_json(result: LabelResult) -> str:
    """Build a JSON document with rounded result values."""
    config = result.config
    payload: Dict[str, object] = {
        "config": {
            "packages_per_month": config.packages_per_month,
            "thermal_printer_price": _money(config.thermal_printer_price),
            "printer_life_months": config.printer_life_months,
            "thermal_maintenance_monthly": _money(
                config.thermal_maintenance_monthly
            ),
            "thermal_roll_price": _money(config.thermal_roll_price),
            "labels_per_roll": config.labels_per_roll,
            "a4_sticker_sheet_price": _money(config.a4_sticker_sheet_price),
            "a4_ink_per_sheet": _money(config.a4_ink_per_sheet),
            "labels_per_a4_sheet": config.labels_per_a4_sheet,
            "waste_pct": _six(config.waste_pct),
        },
        "per_label": {
            "thermal_consumable_raw": _two(result.thermal_consumable_raw),
            "thermal_consumable": _two(result.thermal_consumable),
            "a4_consumable_raw": _two(result.a4_consumable_raw),
            "a4_consumable": _two(result.a4_consumable),
            "thermal_depreciation_monthly": _two(
                result.printer_depreciation_monthly
            ),
            "thermal_fixed_monthly": _two(result.thermal_fixed_monthly),
            "thermal_total": _two(result.thermal_total_per_label),
            "a4_total": _two(result.a4_total_per_label),
            "savings": _two(result.savings_per_label),
        },
        "monthly": {
            "volume": config.packages_per_month,
            "thermal": _money(result.thermal_monthly),
            "a4": _money(result.a4_monthly),
            "savings": _money(result.monthly_savings),
            "annual_savings": _money(result.annual_savings),
        },
        "break_even": {
            "volume_per_month": result.break_even_volume,
            "payback_months": (
                None
                if result.payback_months is None
                else _six(result.payback_months)
            ),
        },
        "verdict": result.verdict,
        "warnings": list(result.warnings),
        "scenarios": [
            {
                "volume": scenario.volume,
                "thermal_monthly": _money(scenario.thermal_monthly),
                "a4_monthly": _money(scenario.a4_monthly),
                "savings": _money(scenario.savings),
                "verdict": VERDICT_CSV[scenario.verdict],
            }
            for scenario in result.scenarios
        ],
    }
    return json.dumps(payload, indent=2, ensure_ascii=False)


def build_csv(result: LabelResult) -> str:
    """Build a CSV report with summary rows and volume scenarios."""
    buffer = io.StringIO(newline="")
    writer = csv.writer(buffer, lineterminator="\n")
    writer.writerow(
        [
            "baris",
            "paket_per_bulan",
            "biaya_termal",
            "biaya_a4",
            "selisih",
            "pemenang",
        ]
    )
    volume = result.config.packages_per_month
    writer.writerow(
        [
            "per_label",
            volume,
            f"{result.thermal_total_per_label:.2f}",
            f"{result.a4_total_per_label:.2f}",
            f"{result.savings_per_label:.2f}",
            VERDICT_CSV[result.verdict],
        ]
    )
    writer.writerow(
        [
            "bulanan",
            volume,
            f"{result.thermal_monthly:.2f}",
            f"{result.a4_monthly:.2f}",
            f"{result.monthly_savings:.2f}",
            VERDICT_CSV[result.verdict],
        ]
    )
    writer.writerow(
        [
            "tahunan",
            volume * 12,
            f"{result.thermal_monthly * 12:.2f}",
            f"{result.a4_monthly * 12:.2f}",
            f"{result.annual_savings:.2f}",
            VERDICT_CSV[result.verdict],
        ]
    )
    for scenario in result.scenarios:
        writer.writerow(
            [
                "skenario",
                scenario.volume,
                f"{scenario.thermal_monthly:.2f}",
                f"{scenario.a4_monthly:.2f}",
                f"{scenario.savings:.2f}",
                VERDICT_CSV[scenario.verdict],
            ]
        )
    return buffer.getvalue()
