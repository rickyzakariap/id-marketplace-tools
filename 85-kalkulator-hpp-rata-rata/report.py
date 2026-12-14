"""Output helpers for the moving average cost calculator."""

import csv
import io
import json
from typing import List, Optional

from hpp import (
    HppResult,
    format_number,
    format_pct,
    format_rupiah,
    format_signed_rupiah,
    round_rupiah,
)


def _line(label: str, value: str) -> str:
    return f"{label:<34}: {value}"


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


def _optional_rupiah(value: Optional[float]) -> str:
    if value is None:
        return "Tidak tersedia"
    return format_rupiah(value)


def _optional_pct(value: Optional[float]) -> str:
    if value is None:
        return "Tidak tersedia"
    return format_pct(value)


def _recommendation(result: HppResult) -> str:
    target = format_pct(result.config.target_margin_pct)
    if result.verdict == "Belum ada penjualan":
        return (
            "Belum ada penjualan pada file ini, jadi margin belum bisa "
            "diuji. Setelah penjualan tercatat, jalankan ulang untuk melihat "
            "HPP rata-rata dan harga jual minimum."
        )
    if result.verdict == "Rugi":
        text = (
            f"Harga jual rata-rata {format_rupiah(result.average_sell_price or 0)} "
            "masih di bawah HPP rata-rata, sehingga penjualan menghasilkan rugi "
            f"{format_rupiah(abs(result.gross_profit))}. Naikkan harga jual, "
            "negosiasi harga beli, atau hentikan diskon sampai margin kembali "
            "positif."
        )
    elif result.verdict == "Margin di bawah target":
        text = (
            f"Margin kotor {format_pct(result.gross_margin_pct or 0)} belum "
            f"mencapai target {target}. Pada biaya rata-rata akhir "
            f"{format_rupiah(result.ending_average_cost or 0)}, harga jual "
            f"minimum untuk target itu adalah "
            f"{format_rupiah(result.required_price or 0)} sebelum potongan "
            "platform."
        )
    else:
        text = (
            f"Margin kotor {format_pct(result.gross_margin_pct or 0)} sudah "
            f"memenuhi target {target}. Pada biaya rata-rata akhir "
            f"{format_rupiah(result.ending_average_cost or 0)}, harga jual "
            f"minimum untuk target itu adalah "
            f"{format_rupiah(result.required_price or 0)} sebelum potongan "
            "platform."
        )
    if abs(result.cogs_difference) >= 0.5:
        if result.cogs_difference > 0:
            direction = "lebih tinggi"
        else:
            direction = "lebih rendah"
        text += (
            " Metode rata-rata membebankan HPP "
            f"{format_rupiah(abs(result.cogs_difference))} {direction} "
            "daripada FIFO pada file ini, jadi laba yang dilaporkan ikut "
            "berbeda."
        )
    return text


def render_text(result: HppResult, source: str = "contoh bawaan") -> str:
    config = result.config
    lines = [
        "Kalkulator HPP Rata-Rata",
        "========================",
        "",
        "Input:",
        _line("Sumber data", source),
        _line("Jumlah pergerakan", format_number(len(result.movements))),
        _line("Target margin kotor", format_pct(config.target_margin_pct)),
        _line(
            "Ambang kenaikan harga beli",
            format_pct(config.price_jump_pct),
        ),
        "",
        "Ringkasan:",
        _line("Unit dibeli", format_number(result.purchase_units) + " unit"),
        _line("Nilai pembelian", format_rupiah(result.purchase_value)),
        _line("Unit terjual", format_number(result.sold_units) + " unit"),
        _line("Omzet penjualan", format_rupiah(result.revenue)),
        _line("HPP rata-rata", format_rupiah(result.cogs)),
        _line("Laba kotor", format_rupiah(result.gross_profit)),
        _line("Margin kotor", _optional_pct(result.gross_margin_pct)),
        _line("Harga jual rata-rata", _optional_rupiah(result.average_sell_price)),
        _line("Biaya rata-rata akhir", _optional_rupiah(result.ending_average_cost)),
        _line("Stok akhir", format_number(result.ending_units) + " unit"),
        _line("Nilai persediaan akhir", format_rupiah(result.ending_value)),
        _line(
            "Harga jual terakhir",
            _optional_rupiah(
                float(result.last_sell_price)
                if result.last_sell_price is not None
                else None
            ),
        ),
        _line(
            "Margin per unit di harga terakhir",
            _optional_rupiah(result.margin_per_unit_last_price),
        ),
        _line(
            "Harga jual minimum (target)",
            _optional_rupiah(result.required_price),
        ),
        _line(
            "Persediaan terhadap pembelian",
            _optional_pct(result.inventory_share_pct),
        ),
        _line("Status", result.verdict),
        "",
        "Rincian pergerakan:",
    ]

    movement_rows = []
    for row in result.movements:
        movement_rows.append([
            str(row.sequence),
            row.date,
            row.kind,
            format_number(row.quantity),
            format_rupiah(row.unit_price),
            format_number(row.stock_after),
            format_rupiah(row.average_after),
        ])
    lines.extend(_table(
        [
            "No",
            "Tanggal",
            "Jenis",
            "Jumlah",
            "Harga satuan",
            "Stok akhir",
            "Biaya rata-rata",
        ],
        movement_rows,
        ["right", "left", "left", "right", "right", "right", "right"],
    ))

    lines.extend(["", "Penjualan:"])
    sale_rows = []
    for row in result.movements:
        if row.kind != "keluar":
            continue
        sale_rows.append([
            row.date,
            format_number(row.quantity),
            format_rupiah(row.unit_price),
            format_rupiah(row.revenue),
            format_rupiah(row.cogs),
            format_rupiah(row.gross_profit),
        ])
    lines.extend(_table(
        ["Tanggal", "Jumlah", "Harga jual", "Omzet", "COGS", "Laba kotor"],
        sale_rows,
        ["left", "right", "right", "right", "right", "right"],
    ))

    if result.fifo_gross_profit is None:
        fifo_profit = "Tidak tersedia"
        fifo_margin = "Tidak tersedia"
    else:
        fifo_profit = format_rupiah(result.fifo_gross_profit)
        fifo_margin = _optional_pct(result.fifo_margin_pct)

    lines.extend([
        "",
        "Perbandingan FIFO:",
        _line("HPP FIFO", format_rupiah(result.fifo_cogs)),
        _line("Laba kotor FIFO", fifo_profit),
        _line("Margin FIFO", fifo_margin),
        _line("Nilai persediaan FIFO", format_rupiah(result.fifo_ending_value)),
        _line(
            "Selisih HPP (rata-rata - FIFO)",
            format_signed_rupiah(result.cogs_difference),
        ),
        "",
        "Catatan:",
    ])
    if result.warnings:
        lines.extend(f"- {warning}" for warning in result.warnings)
    else:
        lines.append("- Tidak ada peringatan.")
    lines.extend(["", "Rekomendasi:", _recommendation(result)])
    return "\n".join(lines)


def _money(value: float) -> int:
    return round_rupiah(value)


def build_json(result: HppResult) -> str:
    payload = {
        "config": {
            "target_margin_pct": result.config.target_margin_pct,
            "price_jump_pct": result.config.price_jump_pct,
        },
        "summary": {
            "purchase_units": result.purchase_units,
            "purchase_value": result.purchase_value,
            "sold_units": result.sold_units,
            "revenue": result.revenue,
            "cogs": _money(result.cogs),
            "gross_profit": _money(result.gross_profit),
            "gross_margin_pct": _optional_round(result.gross_margin_pct),
            "ending_units": result.ending_units,
            "ending_value": _money(result.ending_value),
            "ending_average_cost": _optional_round(
                result.ending_average_cost
            ),
            "average_sell_price": _optional_round(result.average_sell_price),
            "last_sell_price": result.last_sell_price,
            "margin_per_unit_last_price": _optional_round(
                result.margin_per_unit_last_price
            ),
            "required_price": _optional_round(result.required_price),
            "inventory_share_pct": _optional_round(
                result.inventory_share_pct
            ),
        },
        "fifo": {
            "cogs": _money(result.fifo_cogs),
            "gross_profit": _optional_money(result.fifo_gross_profit),
            "gross_margin_pct": _optional_round(result.fifo_margin_pct),
            "ending_value": _money(result.fifo_ending_value),
            "cogs_difference": _money(result.cogs_difference),
        },
        "verdict": result.verdict,
        "warnings": result.warnings,
        "movements": [
            {
                "sequence": row.sequence,
                "date": row.date,
                "kind": row.kind,
                "quantity": row.quantity,
                "unit_price": row.unit_price,
                "stock_after": row.stock_after,
                "average_after": _optional_round(row.average_after),
                "value_after": _money(row.value_after),
                "cogs": _money(row.cogs),
                "revenue": row.revenue,
                "gross_profit": _money(row.gross_profit),
            }
            for row in result.movements
        ],
    }
    return json.dumps(payload, ensure_ascii=False, indent=2)


def _optional_round(value: Optional[float]) -> Optional[float]:
    if value is None:
        return None
    return round(value, 6)


def _optional_money(value: Optional[float]) -> Optional[int]:
    if value is None:
        return None
    return _money(value)


def build_csv(result: HppResult) -> str:
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\n")
    writer.writerow([
        "baris",
        "jenis",
        "tanggal",
        "jumlah",
        "harga",
        "stok_akhir",
        "biaya_rata_rata",
        "nilai_stok",
        "cogs",
        "omzet",
        "laba_kotor",
    ])
    for row in result.movements:
        if row.kind == "masuk":
            cogs_text = ""
            revenue_text = ""
            profit_text = ""
        else:
            cogs_text = str(_money(row.cogs))
            revenue_text = str(row.revenue)
            profit_text = str(_money(row.gross_profit))
        writer.writerow([
            row.sequence,
            row.kind,
            row.date,
            row.quantity,
            row.unit_price,
            row.stock_after,
            f"{row.average_after:.2f}",
            _money(row.value_after),
            cogs_text,
            revenue_text,
            profit_text,
        ])
    writer.writerow([
        "ringkasan",
        "rata_rata",
        "",
        result.sold_units,
        "",
        result.ending_units,
        (
            f"{result.ending_average_cost:.2f}"
            if result.ending_average_cost is not None
            else ""
        ),
        _money(result.ending_value),
        _money(result.cogs),
        result.revenue,
        _money(result.gross_profit),
    ])
    writer.writerow([
        "ringkasan",
        "fifo",
        "",
        result.sold_units,
        "",
        result.ending_units,
        "",
        _money(result.fifo_ending_value),
        _money(result.fifo_cogs),
        result.revenue,
        (
            str(_money(result.fifo_gross_profit))
            if result.fifo_gross_profit is not None
            else ""
        ),
    ])
    return buffer.getvalue()
