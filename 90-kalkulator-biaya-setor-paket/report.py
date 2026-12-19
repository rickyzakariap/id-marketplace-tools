"""Output helpers for the drop-off versus pickup cost calculator."""

import csv
import io
import json
import textwrap
from dataclasses import asdict
from typing import List, Optional

from setor import (
    SetorResult,
    format_decimal_id,
    format_rupiah,
    format_signed_rupiah,
)

LABEL_WIDTH = 34


def _line(label: str, value: str) -> str:
    return f"{label:<{LABEL_WIDTH}}: {value}"


def _table(headers: List[str], rows: List[List[str]],
           aligns: List[str]) -> List[str]:
    widths = [len(header) for header in headers]
    for row in rows:
        for index, cell in enumerate(row):
            widths[index] = max(widths[index], len(cell))
    lines = []
    header_cells = []
    for index, header in enumerate(headers):
        if aligns[index] == "left":
            header_cells.append(header.ljust(widths[index]))
        else:
            header_cells.append(header.rjust(widths[index]))
    lines.append("  ".join(header_cells).rstrip())
    for row in rows:
        cells = []
        for index, cell in enumerate(row):
            if aligns[index] == "left":
                cells.append(cell.ljust(widths[index]))
            else:
                cells.append(cell.rjust(widths[index]))
        lines.append("  ".join(cells).rstrip())
    return lines


def _optional_rupiah(value: Optional[int], none_text: str) -> str:
    if value is None:
        return none_text
    return format_rupiah(value)


def _minimum_packages_text(value: Optional[int]) -> str:
    if value is None:
        return "Tidak ada ambang"
    if value == 0:
        return "0 paket per bulan"
    return f"{format_decimal_id(value, 0)} paket per bulan"


def render_text(result: SetorResult) -> str:
    config = result.config
    lines = [
        "Kalkulator Biaya Setor Paket",
        "============================",
        "",
        "Input:",
        _line("Paket per bulan",
              f"{format_decimal_id(config.packages_per_month, 0)} paket"),
        _line("Setoran per minggu",
              f"{format_decimal_id(config.trips_per_week)} kali"),
        _line("Setoran per bulan",
              f"{format_decimal_id(result.monthly_trips)} kali"),
        _line("Paket per setoran",
              f"{format_decimal_id(result.packages_per_trip)} paket"),
        _line("Jarak pulang pergi",
              f"{format_decimal_id(config.distance_km)} km"),
        _line("Konsumsi BBM",
              f"{format_decimal_id(config.consumption_km_per_liter)} "
              "km per liter"),
        _line("Harga BBM",
              f"{format_rupiah(config.fuel_price)} per liter"),
        _line("Parkir per setoran",
              format_rupiah(config.parking_per_trip)),
        _line("Tol per setoran", format_rupiah(config.toll_per_trip)),
        _line("Waktu per setoran",
              f"{format_decimal_id(config.minutes_per_trip)} menit"),
        _line("Nilai waktu per jam",
              format_rupiah(config.hourly_value)),
        _line("Biaya lain per setoran",
              format_rupiah(config.other_per_trip)),
        _line("Biaya pickup per paket",
              format_rupiah(config.pickup_per_package)),
        _line("Biaya pickup per penjemputan",
              format_rupiah(config.pickup_per_pickup)),
        "",
        "Biaya setor sendiri:",
        _line("BBM per setoran", format_rupiah(result.fuel_per_trip)),
        _line("Parkir, tol, dan biaya lain",
              format_rupiah(result.fixed_per_trip)),
        _line("Nilai waktu per setoran",
              format_rupiah(result.time_cost_per_trip)),
        _line("Total biaya per setoran",
              format_rupiah(result.dropoff_per_trip)),
        _line("Total biaya per bulan",
              format_rupiah(result.dropoff_monthly)),
        _line("Biaya per paket",
              format_rupiah(result.dropoff_per_package)),
        "",
        "Biaya pickup:",
        _line("Biaya paket per bulan",
              format_rupiah(result.pickup_package_monthly)),
        _line("Biaya penjemputan per bulan",
              format_rupiah(result.pickup_visit_monthly)),
        _line("Total biaya pickup per bulan",
              format_rupiah(result.pickup_monthly)),
        _line("Biaya efektif per paket",
              format_rupiah(result.pickup_per_package)),
        "",
        "Perbandingan:",
        _line("Selisih pickup - setor per bulan",
              format_signed_rupiah(result.savings_monthly)),
        _line("Selisih pickup - setor per tahun",
              format_signed_rupiah(result.savings_yearly)),
        _line("Status", result.status),
        "",
        "Titik impas:",
        _line("Pickup maksimum per paket",
              _optional_rupiah(result.max_pickup_per_package,
                               "Tidak tercapai")),
        _line("Nilai waktu maksimum per jam",
              _optional_rupiah(result.max_hourly_value, "Tidak tercapai")),
        _line("Minimum paket untuk setor",
              _minimum_packages_text(result.min_packages_for_dropoff)),
        "",
        "Skenario nilai waktu:",
    ]

    rows: List[List[str]] = []
    for row in result.scenarios:
        hourly_text = format_rupiah(row.hourly_value)
        if row.is_actual:
            hourly_text += " *"
        rows.append([
            hourly_text,
            format_rupiah(row.dropoff_monthly),
            format_rupiah(row.pickup_monthly),
            format_signed_rupiah(row.savings_monthly),
            row.status,
        ])
    lines.extend(_table(
        ["Nilai waktu/jam", "Biaya setor", "Biaya pickup", "Selisih",
         "Status"],
        rows,
        ["right", "right", "right", "right", "left"],
    ))
    lines.append("* = nilai waktu yang sedang dipakai")
    lines.extend(["", "Rekomendasi:"])
    lines.extend(textwrap.wrap(result.recommendation, width=84))
    lines.extend(["", "Catatan:"])
    if result.warnings:
        for warning in result.warnings:
            lines.extend(textwrap.wrap(
                warning, width=84, initial_indent="- ",
                subsequent_indent="  ",
            ))
    else:
        lines.append("- Tidak ada peringatan.")
    return "\n".join(lines)


def build_json(result: SetorResult) -> str:
    payload = {
        "config": asdict(result.config),
        "summary": {
            "monthly_trips": round(result.monthly_trips, 4),
            "packages_per_trip": round(result.packages_per_trip, 4),
            "fuel_per_trip": result.fuel_per_trip,
            "fixed_per_trip": result.fixed_per_trip,
            "time_cost_per_trip": result.time_cost_per_trip,
            "dropoff_per_trip": result.dropoff_per_trip,
            "dropoff_monthly": result.dropoff_monthly,
            "dropoff_per_package": result.dropoff_per_package,
            "pickup_package_monthly": result.pickup_package_monthly,
            "pickup_visit_monthly": result.pickup_visit_monthly,
            "pickup_monthly": result.pickup_monthly,
            "pickup_per_package": result.pickup_per_package,
            "time_hours_monthly": round(result.time_hours_monthly, 4),
            "savings_monthly": result.savings_monthly,
            "savings_yearly": result.savings_yearly,
        },
        "break_even": {
            "max_pickup_per_package": result.max_pickup_per_package,
            "max_hourly_value": result.max_hourly_value,
            "min_packages_for_dropoff": result.min_packages_for_dropoff,
        },
        "status": result.status,
        "recommendation": result.recommendation,
        "scenarios": [
            {
                "hourly_value": row.hourly_value,
                "dropoff_monthly": row.dropoff_monthly,
                "pickup_monthly": row.pickup_monthly,
                "savings_monthly": row.savings_monthly,
                "dropoff_per_package": row.dropoff_per_package,
                "pickup_per_package": row.pickup_per_package,
                "is_actual": row.is_actual,
                "status": row.status,
            }
            for row in result.scenarios
        ],
        "warnings": result.warnings,
    }
    return json.dumps(payload, ensure_ascii=False, indent=2)


def build_csv(result: SetorResult) -> str:
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\n")
    writer.writerow([
        "jenis", "nilai_waktu_per_jam", "setoran_per_bulan",
        "paket_per_setoran", "biaya_setor_bulanan",
        "biaya_pickup_bulanan", "selisih_bulanan",
        "biaya_setor_per_paket", "biaya_pickup_per_paket", "status",
    ])
    for row in result.scenarios:
        kind = "aktual" if row.is_actual else f"skenario_{row.hourly_value}"
        writer.writerow([
            kind,
            row.hourly_value,
            f"{result.monthly_trips:.2f}",
            f"{result.packages_per_trip:.2f}",
            row.dropoff_monthly,
            row.pickup_monthly,
            row.savings_monthly,
            row.dropoff_per_package,
            row.pickup_per_package,
            row.status,
        ])
    return buffer.getvalue()
