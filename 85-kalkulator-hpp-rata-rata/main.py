"""CLI entry point for the moving average cost calculator."""

import argparse
import sys
from typing import List, Optional

from hpp import (
    DEFAULT_CSV,
    HppConfig,
    Movement,
    calculate_moving_average,
    parse_movements_csv,
)
from report import build_csv, build_json, render_text


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="kalkulator-hpp-rata-rata",
        description=(
            "Hitung HPP rata-rata bergerak dari pembelian dan penjualan, "
            "nilai persediaan akhir, margin kotor, dan perbandingan FIFO."
        ),
        epilog=(
            "Contoh: python3 main.py --file gerakan-stok.csv "
            "--target-margin-persen 25"
        ),
    )
    parser.add_argument(
        "--file", type=str, default=None,
        help="File CSV pergerakan stok (default: contoh bawaan).",
    )
    parser.add_argument(
        "--target-margin-persen", type=float, default=25.0,
        help="Target margin kotor, 0 sampai 99 persen (default: 25).",
    )
    parser.add_argument(
        "--ambang-kenaikan-persen", type=float, default=10.0,
        help="Batas kenaikan harga beli yang dianggap wajar, 0 sampai 100 "
             "persen (default: 10).",
    )
    output = parser.add_mutually_exclusive_group()
    output.add_argument(
        "--json", action="store_true", help="Cetak hasil sebagai JSON."
    )
    output.add_argument(
        "--csv", action="store_true", help="Cetak hasil sebagai CSV."
    )
    return parser


def load_movements(path: Optional[str]) -> List[Movement]:
    if path is None:
        return parse_movements_csv(DEFAULT_CSV)
    try:
        with open(path, "r", encoding="utf-8-sig", newline="") as handle:
            text = handle.read()
    except OSError as exc:
        reason = exc.strerror or str(exc)
        raise ValueError(f"Gagal membaca file {path}: {reason}.") from None
    return parse_movements_csv(text)


def main(argv: Optional[List[str]] = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    try:
        movements = load_movements(args.file)
        config = HppConfig(
            target_margin_pct=args.target_margin_persen,
            price_jump_pct=args.ambang_kenaikan_persen,
        )
        result = calculate_moving_average(movements, config)
    except ValueError as exc:
        parser.error(str(exc))

    if args.json:
        print(build_json(result))
    elif args.csv:
        sys.stdout.write(build_csv(result))
    else:
        source = args.file if args.file else "contoh bawaan"
        print(render_text(result, source))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
