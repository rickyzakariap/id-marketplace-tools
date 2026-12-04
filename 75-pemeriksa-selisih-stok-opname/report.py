"""Output helpers for the stock opname variance checker."""

import csv
import io
import json
from dataclasses import asdict
from typing import List, Optional

from opname import (
    OpnameResult,
    format_number,
    format_pct,
    format_rupiah,
    format_signed_rupiah,
)


def _line(label: str, value: str) -> str:
    return f"{label:<32}: {value}"


def _table(
    headers: List[str], rows: List[List[str]], aligns: List[str]
) -> List[str]:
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


def _top_text(sku: Optional[str], name: Optional[str], value: int) -> str:
    if sku is None:
        return "Tidak ada"
    return f"{sku} {name} ({format_rupiah(value)})"


def _recovery_text(value: Optional[int]) -> str:
    if value is None:
        return "Tidak bisa dihitung"
    return format_number(value) + " unit"


def _revenue_text(value: Optional[int]) -> str:
    if value is None:
        return "Tidak bisa dihitung"
    return format_rupiah(value)


def _signed_units(value: int) -> str:
    if value == 0:
        return "0"
    return f"{value:+d}"


def render_text(result: OpnameResult, source: str = "contoh bawaan") -> str:
    config = result.config
    lines = [
        "Pemeriksa Selisih Stok Opname",
        "=============================",
        "",
        "Input:",
        _line("Jumlah SKU", format_number(result.sku_count)),
        _line(
            "Toleransi selisih",
            format_pct(config.tolerance_pct) + " dari nilai stok",
        ),
        _line(
            "Frekuensi opname",
            format_number(config.opname_per_year) + " kali per tahun",
        ),
        _line("Sumber data", source),
        "",
        "Ringkasan:",
        _line("Unit stok sistem", format_number(result.system_units) + " unit"),
        _line("Unit stok fisik", format_number(result.physical_units) + " unit"),
        _line(
            "Selisih unit (fisik - sistem)",
            _signed_units(result.variance_units) + " unit",
        ),
        _line(
            "SKU kurang / surplus / cocok",
            f"{result.shortage_sku_count} / "
            f"{result.surplus_sku_count} / "
            f"{result.match_sku_count}",
        ),
        _line("Nilai stok sistem", format_rupiah(result.system_value)),
        _line("Nilai stok fisik", format_rupiah(result.physical_value)),
        _line("Nilai barang kurang", format_rupiah(result.loss_value)),
        _line("Nilai surplus", format_rupiah(result.surplus_value)),
        _line("Dampak neto", format_signed_rupiah(result.net_value)),
        _line("Tingkat selisih", format_pct(result.loss_rate_pct)),
        _line("Akurasi nilai stok", format_pct(result.stock_accuracy_pct)),
        _line("Batas toleransi", format_rupiah(result.tolerance_value)),
        _line(
            "Kelebihan di atas toleransi",
            format_rupiah(result.excess_over_tolerance),
        ),
        _line("Status", result.status),
        "",
        "Rincian per SKU:",
    ]

    rows = []
    for item in result.items:
        rows.append([
            item.item.sku,
            item.item.name,
            format_number(item.item.system_stock),
            format_number(item.item.physical_stock),
            _signed_units(item.variance_units),
            format_signed_rupiah(item.net_value),
            item.status,
        ])
    lines.extend(_table(
        ["SKU", "Nama", "Sistem", "Fisik", "Selisih", "Nilai selisih", "Status"],
        rows,
        ["left", "left", "right", "right", "right", "right", "left"],
    ))

    if result.average_gross_profit_per_unit is None:
        average_gross_profit = "Tidak bisa dihitung"
    else:
        average_gross_profit = format_rupiah(
            int(round(result.average_gross_profit_per_unit))
        )
    if result.gross_margin_pct is None:
        gross_margin = "Tidak bisa dihitung"
    else:
        gross_margin = format_pct(result.gross_margin_pct)

    lines.extend([
        "",
        "Proyeksi dan pemulihan:",
        _line(
            "Proyeksi kerugian per tahun",
            format_rupiah(result.annual_loss_value),
        ),
        _line(
            "Proyeksi neto per tahun",
            format_rupiah(result.annual_net_loss_value),
        ),
        _line("Rata-rata laba kotor per unit", average_gross_profit),
        _line("Margin kotor", gross_margin),
        _line(
            "Unit terjual untuk menutup",
            _recovery_text(result.units_to_recover),
        ),
        _line(
            "Omzet tambahan setara",
            _revenue_text(result.revenue_to_recover),
        ),
        _line(
            "SKU kerugian terbesar",
            _top_text(
                result.top_loss_sku,
                result.top_loss_name,
                result.top_loss_value,
            ),
        ),
        _line(
            "SKU surplus terbesar",
            _top_text(
                result.top_surplus_sku,
                result.top_surplus_name,
                result.top_surplus_value,
            ),
        ),
        "",
        "Catatan:",
    ])
    if result.warnings:
        lines.extend(f"- {warning}" for warning in result.warnings)
    else:
        lines.append("- Tidak ada peringatan.")
    return "\n".join(lines)


def build_json(result: OpnameResult) -> str:
    return json.dumps(asdict(result), ensure_ascii=False, indent=2)


def build_csv(result: OpnameResult) -> str:
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\n")
    writer.writerow([
        "jenis",
        "sku",
        "nama",
        "stok_sistem",
        "stok_fisik",
        "selisih_unit",
        "selisih_persen",
        "nilai_kurang",
        "nilai_surplus",
        "proyeksi_tahunan",
        "status",
    ])
    for item in result.items:
        writer.writerow([
            "item",
            item.item.sku,
            item.item.name,
            item.item.system_stock,
            item.item.physical_stock,
            item.variance_units,
            f"{item.variance_pct:.2f}",
            item.loss_value,
            item.surplus_value,
            item.loss_value * result.config.opname_per_year,
            item.status,
        ])
    writer.writerow([
        "ringkasan",
        "",
        "",
        result.system_units,
        result.physical_units,
        result.variance_units,
        f"{result.loss_rate_pct:.2f}",
        result.loss_value,
        result.surplus_value,
        result.annual_loss_value,
        result.status,
    ])
    return buffer.getvalue()
