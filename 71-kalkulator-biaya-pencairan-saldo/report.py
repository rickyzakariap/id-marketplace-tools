"""Output helpers for the withdrawal cost calculator."""

import csv
import io
import json
from dataclasses import asdict
from typing import List, Optional

from pencairan import WithdrawalResult, format_pct, format_rupiah


def format_number(value: int) -> str:
    return f"{value:,}".replace(",", ".")


def format_signed_rupiah(value: int) -> str:
    if value > 0:
        return "+Rp " + format_number(value)
    if value < 0:
        return "-Rp " + format_number(abs(value))
    return "Rp 0"


def _line(label: str, value: str) -> str:
    return f"{label:<30}: {value}"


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


def _minimum_text(value: Optional[int]) -> str:
    if value is None:
        return "Tidak tercapai"
    return format_rupiah(value)


def _maximum_text(value: Optional[int]) -> str:
    if value is None:
        return "Tanpa batas biaya tetap"
    if value == 0:
        return "Tidak ada"
    return f"{format_number(value)} kali"


def _minimum_status(result: WithdrawalResult) -> str:
    minimum = result.minimum_withdrawal
    if minimum is None:
        return "Tidak tercapai"
    if minimum == 0:
        return "Tanpa batas"
    if result.config.monthly_balance < minimum:
        return "Saldo belum cukup"
    return "Tercapai"


def _difference_text(value: Optional[int]) -> str:
    if value is None:
        return "Tidak ada jadwal aman"
    return format_signed_rupiah(value)


def render_text(result: WithdrawalResult) -> str:
    config = result.config
    if result.recommended_label is None:
        recommendation = "Tidak ada jadwal aman"
    else:
        recommendation = (
            f"{result.recommended_label}, "
            f"{result.recommended_frequency} kali per bulan"
        )

    if result.recommended_monthly_fee is None:
        recommended_fee = "Tidak tersedia"
    else:
        recommended_fee = format_rupiah(result.recommended_monthly_fee)

    lines = [
        "Kalkulator Biaya Pencairan Saldo",
        "================================",
        _line("Saldo cair per bulan", format_rupiah(config.monthly_balance)),
        _line(
            "Pencairan sekarang",
            f"{format_number(config.withdrawals_per_month)} kali per bulan",
        ),
        _line("Biaya tetap marketplace", format_rupiah(config.fixed_fee)),
        _line("Biaya bank per transfer", format_rupiah(config.bank_fee)),
        _line("Biaya persen", format_pct(config.percent_fee)),
        _line("Target biaya maksimum", format_pct(config.target_fee_pct)),
        "",
        "Pencairan sekarang:",
        _line("Nominal per pencairan",
              format_rupiah(result.amount_per_withdrawal)),
        _line("Biaya persen", format_rupiah(result.percent_fee_amount)),
        _line("Biaya tetap + bank", format_rupiah(result.fixed_fee_total)),
        _line("Total biaya per pencairan",
              format_rupiah(result.fee_per_withdrawal)),
        _line("Diterima per pencairan",
              format_rupiah(result.net_per_withdrawal)),
        _line("Biaya efektif", format_pct(result.effective_pct)),
        _line("Status", result.status),
        "",
        "Bulanan dan tahunan:",
        _line("Total biaya bulanan", format_rupiah(result.monthly_fee)),
        _line("Penerimaan bersih bulanan", format_rupiah(result.monthly_net)),
        _line("Biaya efektif bulanan",
              format_pct(result.monthly_effective_pct)),
        _line("Total biaya tahunan", format_rupiah(result.annual_fee)),
        _line("Penerimaan bersih tahunan", format_rupiah(result.annual_net)),
        _line("Batas biaya bulanan target",
              format_rupiah(result.target_monthly_fee)),
        _line("Sisa ruang biaya bulanan",
              format_signed_rupiah(result.monthly_headroom)),
        "",
        "Nominal minimum dan batas:",
        _line("Nominal minimum per cair",
              _minimum_text(result.minimum_withdrawal)),
        _line("Maksimum pencairan per bulan",
              _maximum_text(result.maximum_withdrawals)),
        _line("Status minimum", _minimum_status(result)),
        _line("Rekomendasi frekuensi", recommendation),
        _line("Biaya rekomendasi per bulan", recommended_fee),
        _line("Selisih biaya vs sekarang",
              _difference_text(result.monthly_difference)),
        _line("Selisih biaya per tahun",
              _difference_text(result.annual_difference)),
        "",
        "Perbandingan jadwal:",
    ]

    rows = []
    for row in result.schedules:
        label = row.label
        if row.frequency == config.withdrawals_per_month:
            label += " (sekarang)"
        rows.append([
            label,
            format_rupiah(row.amount_per_withdrawal),
            format_rupiah(row.monthly_fee),
            format_pct(row.effective_pct),
            row.status,
        ])
    lines.extend(_table(
        ["Jadwal", "Nominal per cair", "Biaya per bulan", "Efektif", "Status"],
        rows,
        ["left", "right", "right", "right", "left"],
    ))

    lines.extend(["", "Catatan:"])
    if result.warnings:
        lines.extend(f"- {warning}" for warning in result.warnings)
    else:
        lines.append("- Tidak ada peringatan.")
    return "\n".join(lines)


def build_json(result: WithdrawalResult) -> str:
    return json.dumps(asdict(result), ensure_ascii=False, indent=2)


def build_csv(result: WithdrawalResult) -> str:
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\n")
    writer.writerow([
        "jenis", "jadwal", "pencairan_per_bulan", "nominal_per_cair",
        "biaya_tetap", "biaya_persen", "biaya_bulanan",
        "biaya_efektif_persen", "diterima_bersih", "status",
    ])
    writer.writerow([
        "ringkasan",
        "sekarang",
        result.config.withdrawals_per_month,
        result.amount_per_withdrawal,
        result.fixed_fee_total,
        result.percent_fee_amount,
        result.monthly_fee,
        f"{result.monthly_effective_pct:.2f}",
        result.monthly_net,
        result.status,
    ])
    for row in result.schedules:
        writer.writerow([
            "jadwal",
            row.label,
            row.frequency,
            row.amount_per_withdrawal,
            result.fixed_fee_total,
            row.fee_per_withdrawal - result.fixed_fee_total,
            row.monthly_fee,
            f"{row.effective_pct:.2f}",
            row.monthly_net,
            row.status,
        ])
    return buffer.getvalue()
