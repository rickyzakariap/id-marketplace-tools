"""CLI entry point for the shipping label cost calculator."""

import argparse
import sys
from typing import List, Optional

from label import LabelConfig, calculate_label_cost
from report import build_csv, build_json, render_text


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="kalkulator-biaya-label",
        description=(
            "Bandingkan biaya cetak label pengiriman dengan printer termal "
            "dan stiker A4: biaya per label, biaya bulanan, titik impas "
            "volume, dan balik modal printer."
        ),
        epilog=(
            "Contoh: python3 main.py --paket-per-bulan 450 "
            "--harga-printer-termal 550000"
        ),
    )
    parser.add_argument(
        "--paket-per-bulan",
        type=int,
        default=450,
        help="Jumlah paket dikirim per bulan, 1 sampai 1.000.000 "
        "(default: 450).",
    )
    parser.add_argument(
        "--harga-printer-termal",
        type=float,
        default=550_000.0,
        help="Harga beli printer label termal dalam rupiah (default: 550000).",
    )
    parser.add_argument(
        "--umur-printer-bulan",
        type=int,
        default=24,
        help="Umur pakai printer termal dalam bulan, 1 sampai 120 "
        "(default: 24).",
    )
    parser.add_argument(
        "--biaya-perawatan-bulan",
        type=float,
        default=10_000.0,
        help="Perawatan, pembersihan, dan suku cadang per bulan dalam rupiah "
        "(default: 10000).",
    )
    parser.add_argument(
        "--harga-roll-label",
        type=float,
        default=55_000.0,
        help="Harga satu roll label termal dalam rupiah (default: 55000).",
    )
    parser.add_argument(
        "--label-per-roll",
        type=int,
        default=500,
        help="Jumlah label dalam satu roll, 1 sampai 100000 (default: 500).",
    )
    parser.add_argument(
        "--harga-lembar-stiker",
        type=float,
        default=500.0,
        help="Harga satu lembar kertas stiker A4 dalam rupiah (default: 500).",
    )
    parser.add_argument(
        "--biaya-tinta-per-lembar",
        type=float,
        default=700.0,
        help="Biaya tinta atau toner untuk mencetak satu lembar A4 dalam "
        "rupiah (default: 700).",
    )
    parser.add_argument(
        "--label-per-lembar",
        type=int,
        default=2,
        help="Jumlah label yang muat dalam satu lembar A4, 1 sampai 100000 "
        "(default: 2).",
    )
    parser.add_argument(
        "--tingkat-buang-persen",
        type=float,
        default=3.0,
        help="Persentase label atau kertas terbuang, 0 sampai 50 persen "
        "(default: 3).",
    )
    output = parser.add_mutually_exclusive_group()
    output.add_argument(
        "--json", action="store_true", help="Cetak hasil sebagai JSON."
    )
    output.add_argument(
        "--csv", action="store_true", help="Cetak hasil sebagai CSV."
    )
    return parser


def main(argv: Optional[List[str]] = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    try:
        config = LabelConfig(
            packages_per_month=args.paket_per_bulan,
            thermal_printer_price=args.harga_printer_termal,
            printer_life_months=args.umur_printer_bulan,
            thermal_maintenance_monthly=args.biaya_perawatan_bulan,
            thermal_roll_price=args.harga_roll_label,
            labels_per_roll=args.label_per_roll,
            a4_sticker_sheet_price=args.harga_lembar_stiker,
            a4_ink_per_sheet=args.biaya_tinta_per_lembar,
            labels_per_a4_sheet=args.label_per_lembar,
            waste_pct=args.tingkat_buang_persen,
        )
        result = calculate_label_cost(config)
    except ValueError as exc:
        parser.error(str(exc))

    if args.json:
        print(build_json(result))
    elif args.csv:
        sys.stdout.write(build_csv(result))
    else:
        print(render_text(result))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
