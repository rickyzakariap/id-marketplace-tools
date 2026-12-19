"""CLI entry point for the drop-off versus pickup cost calculator."""

import argparse
import sys
from typing import List, Optional

from report import build_csv, build_json, render_text
from setor import SetorConfig, calculate_setor


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="kalkulator-biaya-setor-paket",
        description=(
            "Bandingkan biaya setor paket sendiri dengan pickup kurir, "
            "termasuk BBM, parkir, tol, nilai waktu, dan biaya pickup."
        ),
        epilog=(
            "Contoh: python3 main.py --paket-per-bulan 500 "
            "--setoran-per-minggu 2 --nilai-waktu-per-jam 20000"
        ),
    )
    parser.add_argument(
        "--paket-per-bulan", type=int, default=300,
        help="Jumlah paket per bulan, 1 sampai 1.000.000 (default: 300).",
    )
    parser.add_argument(
        "--setoran-per-minggu", type=float, default=3.0,
        help="Frekuensi setor per minggu, 0,25 sampai 21 (default: 3).",
    )
    parser.add_argument(
        "--jarak-pulang-pergi-km", type=float, default=12.0,
        help="Jarak pulang pergi ke titik setor dalam km (default: 12).",
    )
    parser.add_argument(
        "--konsumsi-km-per-liter", type=float, default=40.0,
        help="Konsumsi BBM kendaraan dalam km per liter (default: 40).",
    )
    parser.add_argument(
        "--harga-bbm", type=int, default=10_000,
        help="Harga BBM per liter dalam rupiah (default: 10000).",
    )
    parser.add_argument(
        "--parkir-per-setor", type=int, default=2_000,
        help="Biaya parkir per setoran dalam rupiah (default: 2000).",
    )
    parser.add_argument(
        "--tol-per-setor", type=int, default=0,
        help="Biaya tol per setoran dalam rupiah (default: 0).",
    )
    parser.add_argument(
        "--waktu-per-setor-menit", type=float, default=45.0,
        help="Waktu pulang pergi per setoran dalam menit (default: 45).",
    )
    parser.add_argument(
        "--nilai-waktu-per-jam", type=int, default=15_000,
        help="Nilai waktu seller per jam dalam rupiah (default: 15000).",
    )
    parser.add_argument(
        "--biaya-lain-per-setor", type=int, default=0,
        help="Biaya lain per setoran, misalnya keausan (default: 0).",
    )
    parser.add_argument(
        "--biaya-pickup-per-paket", type=int, default=1_500,
        help="Biaya pickup per paket dalam rupiah (default: 1500).",
    )
    parser.add_argument(
        "--biaya-pickup-per-penjemputan", type=int, default=0,
        help="Biaya tetap per penjemputan dalam rupiah (default: 0).",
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
        config = SetorConfig(
            packages_per_month=args.paket_per_bulan,
            trips_per_week=args.setoran_per_minggu,
            distance_km=args.jarak_pulang_pergi_km,
            consumption_km_per_liter=args.konsumsi_km_per_liter,
            fuel_price=args.harga_bbm,
            parking_per_trip=args.parkir_per_setor,
            toll_per_trip=args.tol_per_setor,
            minutes_per_trip=args.waktu_per_setor_menit,
            hourly_value=args.nilai_waktu_per_jam,
            other_per_trip=args.biaya_lain_per_setor,
            pickup_per_package=args.biaya_pickup_per_paket,
            pickup_per_pickup=args.biaya_pickup_per_penjemputan,
        )
        result = calculate_setor(config)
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
