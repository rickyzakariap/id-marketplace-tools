"""CLI entry point for the shipment consolidation calculator."""

from __future__ import annotations

import argparse
import csv
import io
import json
import sys
from typing import Any

from packages import (
    InputError,
    analyze,
    format_percent,
    format_rupiah,
    parse_config,
)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="kalkulator-gabung-paket",
        description=(
            "Hitung apakah menggabungkan beberapa paket ke satu alamat tetap "
            "menguntungkan setelah kemasan, penanganan, dan cadangan risiko."
        ),
    )
    parser.add_argument(
        "--ongkir-terpisah",
        default="18000,18000,18000",
        help="Daftar ongkir tiap paket jika dikirim terpisah, pisahkan dengan koma",
    )
    parser.add_argument(
        "--ongkir-gabung",
        default="36000",
        help="Ongkir satu paket gabungan",
    )
    parser.add_argument(
        "--biaya-kemasan",
        default="4000",
        help="Biaya kemasan tambahan untuk paket gabungan",
    )
    parser.add_argument(
        "--biaya-tangani",
        default="1500",
        help="Biaya waktu dan tenaga untuk menggabungkan paket",
    )
    parser.add_argument(
        "--nilai-barang",
        default="450000",
        help="Total nilai barang dalam paket gabungan",
    )
    parser.add_argument(
        "--risiko-persen",
        default="1",
        help="Cadangan risiko kerusakan atau komplain, dalam persen nilai barang",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="Tampilkan hasil sebagai JSON",
    )
    parser.add_argument(
        "--csv",
        action="store_true",
        help="Tampilkan hasil sebagai CSV satu baris",
    )
    return parser


def render_text(result: dict[str, Any]) -> str:
    config = result["config"]
    shipping_text = " + ".join(
        format_rupiah(value) for value in config["shipping_separate"]
    )
    lines = [
        "Kalkulator Gabung Paket",
        "=======================",
        "",
        "Input:",
        f"{'Ongkir terpisah':<33}: {shipping_text}",
        f"{'Jumlah paket terpisah':<33}: {result['package_count']} paket",
        f"{'Total ongkir terpisah':<33}: {format_rupiah(result['separate_total'])}",
        f"{'Ongkir gabung':<33}: {format_rupiah(config['combined_shipping'])}",
        f"{'Biaya kemasan tambahan':<33}: {format_rupiah(config['packaging_cost'])}",
        f"{'Biaya penanganan tambahan':<33}: {format_rupiah(config['handling_cost'])}",
        f"{'Nilai barang':<33}: {format_rupiah(config['goods_value'])}",
        (
            f"{'Cadangan risiko':<33}: "
            f"{format_percent(config['risk_percent'], 1)} x "
            f"{format_rupiah(config['goods_value'])} = "
            f"{format_rupiah(result['risk_reserve'])}"
        ),
        "",
        "Hasil:",
        f"{'Total kalau tetap terpisah':<33}: {format_rupiah(result['separate_total'])}",
        f"{'Total kalau digabung':<33}: {format_rupiah(result['combined_total'])}",
        (
            f"{'Selisih ongkir kotor':<33}: "
            f"{format_rupiah(result['gross_shipping_saving'])}"
        ),
        f"{'Total biaya tambahan':<33}: {format_rupiah(result['extra_cost'])}",
        f"{'Hemat bersih':<33}: {format_rupiah(result['net_saving'])}",
        f"{'Hemat per pesanan':<33}: {format_rupiah(result['saving_per_order'])}",
        (
            f"{'Persen hemat':<33}: "
            f"{format_percent(result['saving_percent'], 1)}"
        ),
        (
            f"{'Batas ongkir gabung impas':<33}: "
            f"{format_rupiah(result['max_combined_shipping'])}"
        ),
        (
            f"{'Batas biaya tambahan':<33}: "
            f"{format_rupiah(result['max_extra_cost'])}"
        ),
    ]
    ratio = result["extra_cost_ratio_percent"]
    ratio_text = "-" if ratio is None else format_percent(ratio, 1)
    lines.append(f"{'Rasio biaya tambahan vs selisih':<33}: {ratio_text}")
    lines.append(f"{'Status':<33}: {result['status']}")
    lines.append(f"{'Saran':<33}: {result['recommendation']}")
    lines.extend(["", "Skenario ongkir gabung:"])
    for scenario in result["scenarios"]:
        net = scenario["net_saving"]
        net_text = format_rupiah(net)
        percent = format_percent(scenario["saving_percent"], 1)
        lines.append(
            f"{scenario['label']:<33}: "
            f"{format_rupiah(scenario['combined_shipping'])}, "
            f"hemat {net_text} ({percent}), {scenario['status']}"
        )
    lines.extend(["", "Peringatan:"])
    warnings = result["warnings"]
    if warnings:
        for warning in warnings:
            lines.append(f"- {warning}")
    else:
        lines.append("Tidak ada.")
    return "\n".join(lines) + "\n"


def render_json(result: dict[str, Any]) -> str:
    return json.dumps(result, ensure_ascii=False, indent=2) + "\n"


def render_csv(result: dict[str, Any]) -> str:
    config = result["config"]
    ratio = result["extra_cost_ratio_percent"]
    header = [
        "jumlah_paket",
        "ongkir_terpisah_total",
        "ongkir_gabung",
        "biaya_kemasan",
        "biaya_penanganan",
        "nilai_barang",
        "risiko_persen",
        "cadangan_risiko",
        "biaya_tambahan_total",
        "total_gabung",
        "selisih_ongkir_kotor",
        "hemat_bersih",
        "hemat_per_pesanan",
        "persen_hemat",
        "batas_ongkir_gabung",
        "batas_biaya_tambahan",
        "rasio_biaya_tambahan_persen",
        "status_kode",
        "status",
        "peringatan",
    ]
    row = [
        result["package_count"],
        f"{result['separate_total']:.2f}",
        f"{config['combined_shipping']:.2f}",
        f"{config['packaging_cost']:.2f}",
        f"{config['handling_cost']:.2f}",
        f"{config['goods_value']:.2f}",
        f"{config['risk_percent']:.2f}",
        f"{result['risk_reserve']:.2f}",
        f"{result['extra_cost']:.2f}",
        f"{result['combined_total']:.2f}",
        f"{result['gross_shipping_saving']:.2f}",
        f"{result['net_saving']:.2f}",
        f"{result['saving_per_order']:.2f}",
        f"{result['saving_percent']:.2f}",
        f"{result['max_combined_shipping']:.2f}",
        f"{result['max_extra_cost']:.2f}",
        "" if ratio is None else f"{ratio:.2f}",
        result["status_code"],
        result["status"],
        " | ".join(result["warnings"]),
    ]
    buffer = io.StringIO(newline="")
    writer = csv.writer(buffer, lineterminator="\n")
    writer.writerow(header)
    writer.writerow(row)
    return buffer.getvalue()


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.json and args.csv:
        print("Error: pilih salah satu --json atau --csv, bukan keduanya", file=sys.stderr)
        return 2
    raw = {
        "ongkir_terpisah": args.ongkir_terpisah,
        "ongkir_gabung": args.ongkir_gabung,
        "biaya_kemasan": args.biaya_kemasan,
        "biaya_tangani": args.biaya_tangani,
        "nilai_barang": args.nilai_barang,
        "risiko_persen": args.risiko_persen,
    }
    try:
        config = parse_config(raw)
    except InputError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2
    result = analyze(config)
    if args.json:
        sys.stdout.write(render_json(result))
    elif args.csv:
        sys.stdout.write(render_csv(result))
    else:
        sys.stdout.write(render_text(result))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
