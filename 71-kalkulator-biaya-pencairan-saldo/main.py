"""CLI entry point for the withdrawal cost calculator."""

import argparse
import sys
from typing import List, Optional

from pencairan import WithdrawalConfig, calculate_withdrawal
from report import build_csv, build_json, render_text


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="kalkulator-biaya-pencairan-saldo",
        description=(
            "Hitung biaya pencairan saldo marketplace: biaya tetap per "
            "pencairan, biaya persen, nominal minimum agar target biaya "
            "tercapai, dan perbandingan jadwal pencairan."
        ),
        epilog=(
            "Contoh: python3 main.py --saldo-bulanan 45000000 --frekuensi 4 "
            "--biaya-tetap 2500 --biaya-bank 6500 --target-persen 0.5"
        ),
    )
    parser.add_argument(
        "--saldo-bulanan", type=int, default=45000000,
        help="Saldo bersih yang dicairkan per bulan dalam rupiah "
             "(default: 45000000).",
    )
    parser.add_argument(
        "--frekuensi", type=int, default=4,
        help="Jumlah pencairan per bulan saat ini, 1 sampai 100 "
             "(default: 4).",
    )
    parser.add_argument(
        "--biaya-tetap", type=int, default=2500,
        help="Biaya admin marketplace per pencairan dalam rupiah "
             "(default: 2500).",
    )
    parser.add_argument(
        "--biaya-bank", type=int, default=6500,
        help="Biaya transfer bank per pencairan dalam rupiah "
             "(default: 6500).",
    )
    parser.add_argument(
        "--biaya-persen", type=float, default=0.0,
        help="Biaya persen dari nominal pencairan (default: 0).",
    )
    parser.add_argument(
        "--target-persen", type=float, default=0.5,
        help="Batas biaya efektif dalam persen dari nominal "
             "(default: 0.5).",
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

    config = WithdrawalConfig(
        monthly_balance=args.saldo_bulanan,
        withdrawals_per_month=args.frekuensi,
        fixed_fee=args.biaya_tetap,
        bank_fee=args.biaya_bank,
        percent_fee=args.biaya_persen,
        target_fee_pct=args.target_persen,
    )
    try:
        result = calculate_withdrawal(config)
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
