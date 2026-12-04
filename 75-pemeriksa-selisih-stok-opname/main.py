"""CLI entry point for the stock opname variance checker."""

import argparse
import sys
from typing import List, Optional

from opname import (
    DEFAULT_CSV,
    OpnameConfig,
    StockItem,
    calculate_opname,
    parse_items_csv,
)
from report import build_csv, build_json, render_text


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="pemeriksa-selisih-stok-opname",
        description=(
            "Periksa selisih stok sistem dan stok fisik hasil opname: "
            "nilai barang kurang, surplus, tingkat selisih, proyeksi "
            "tahunan, dan unit yang perlu terjual untuk menutupnya."
        ),
        epilog=(
            "Contoh: python3 main.py --file stok.csv --toleransi-persen 1 "
            "--opname-per-tahun 12"
        ),
    )
    parser.add_argument(
        "--file", type=str, default=None,
        help="File CSV hasil opname (default: contoh bawaan).",
    )
    parser.add_argument(
        "--toleransi-persen", type=float, default=1.0,
        help="Batas selisih yang dianggap wajar, 0 sampai 100 persen "
             "dari nilai stok sistem (default: 1).",
    )
    parser.add_argument(
        "--opname-per-tahun", type=int, default=12,
        help="Berapa kali opname dilakukan per tahun, 1 sampai 365 "
             "(default: 12, artinya bulanan).",
    )
    output = parser.add_mutually_exclusive_group()
    output.add_argument(
        "--json", action="store_true", help="Cetak hasil sebagai JSON."
    )
    output.add_argument(
        "--csv", action="store_true", help="Cetak hasil sebagai CSV."
    )
    return parser


def load_items(path: Optional[str]) -> List[StockItem]:
    if path is None:
        return parse_items_csv(DEFAULT_CSV)
    try:
        with open(path, "r", encoding="utf-8-sig", newline="") as handle:
            text = handle.read()
    except OSError as exc:
        reason = exc.strerror or str(exc)
        raise ValueError(f"Gagal membaca file {path}: {reason}.") from None
    return parse_items_csv(text)


def main(argv: Optional[List[str]] = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    try:
        items = load_items(args.file)
        config = OpnameConfig(
            tolerance_pct=args.toleransi_persen,
            opname_per_year=args.opname_per_tahun,
        )
        result = calculate_opname(items, config)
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
