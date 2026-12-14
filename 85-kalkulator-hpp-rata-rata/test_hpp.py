"""Tests for the moving average cost calculator."""

import io
import json
import os
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from dataclasses import replace

from hpp import (
    DEFAULT_CSV,
    HppConfig,
    Movement,
    calculate_moving_average,
    format_number,
    format_pct,
    format_rupiah,
    format_signed_rupiah,
    parse_movements_csv,
    validate_config,
)
from main import main
from report import build_csv, build_json, render_text


def default_movements():
    return parse_movements_csv(DEFAULT_CSV)


def default_config(**overrides):
    base = HppConfig(target_margin_pct=25.0, price_jump_pct=10.0)
    return replace(base, **overrides)


def single_purchase(quantity=10, unit_price=1000, date_text="2026-01-01"):
    return Movement(date_text, "masuk", quantity, unit_price)


class DefaultCalculationTests(unittest.TestCase):
    def test_default_purchase_totals(self):
        result = calculate_moving_average(
            default_movements(), default_config()
        )
        self.assertEqual(len(result.movements), 8)
        self.assertEqual(result.purchase_units, 360)
        self.assertEqual(result.purchase_value, 17_040_000)
        self.assertEqual(result.sold_units, 310)
        self.assertEqual(result.revenue, 25_030_000)

    def test_default_cogs_and_margin(self):
        result = calculate_moving_average(
            default_movements(), default_config()
        )
        self.assertAlmostEqual(result.cogs, 14_519_411.764706, places=4)
        self.assertAlmostEqual(
            result.gross_profit, 10_510_588.235294, places=4
        )
        self.assertAlmostEqual(
            result.gross_margin_pct, 41.991963, places=4
        )

    def test_default_ending_inventory(self):
        result = calculate_moving_average(
            default_movements(), default_config()
        )
        self.assertEqual(result.ending_units, 50)
        self.assertAlmostEqual(
            result.ending_value, 2_520_588.235294, places=4
        )
        self.assertAlmostEqual(
            result.ending_average_cost, 50_411.764706, places=4
        )
        self.assertAlmostEqual(
            result.inventory_share_pct, 14.792184, places=4
        )

    def test_default_prices_and_target(self):
        result = calculate_moving_average(
            default_movements(), default_config()
        )
        self.assertEqual(result.last_sell_price, 82_000)
        self.assertAlmostEqual(
            result.average_sell_price, 80_741.935484, places=4
        )
        self.assertAlmostEqual(
            result.margin_per_unit_last_price, 31_588.235294, places=4
        )
        self.assertAlmostEqual(
            result.required_price, 67_215.686275, places=4
        )

    def test_default_fifo_comparison(self):
        result = calculate_moving_average(
            default_movements(), default_config()
        )
        self.assertAlmostEqual(result.fifo_cogs, 14_390_000.0, places=4)
        self.assertAlmostEqual(
            result.fifo_gross_profit, 10_640_000.0, places=4
        )
        self.assertAlmostEqual(
            result.fifo_ending_value, 2_650_000.0, places=4
        )
        self.assertAlmostEqual(
            result.cogs_difference, 129_411.764706, places=4
        )
        self.assertAlmostEqual(
            result.fifo_margin_pct, 42.508989, places=4
        )

    def test_default_verdict_and_warning(self):
        result = calculate_moving_average(
            default_movements(), default_config()
        )
        self.assertEqual(result.verdict, "Margin sehat")
        self.assertEqual(len(result.warnings), 1)
        self.assertIn("Harga beli naik 10,71%", result.warnings[0])
        self.assertIn("2026-09-18", result.warnings[0])

    def test_movement_rows_keep_running_average(self):
        result = calculate_moving_average(
            default_movements(), default_config()
        )
        third = result.movements[2]
        self.assertEqual(third.stock_after, 180)
        self.assertAlmostEqual(third.average_after, 45_000.0, places=4)
        fifth = result.movements[4]
        self.assertAlmostEqual(fifth.average_after, 47_823.529412, places=4)
        self.assertEqual(fifth.stock_after, 170)


class LedgerBehaviourTests(unittest.TestCase):
    def test_two_purchases_share_one_average(self):
        movements = [
            Movement("2026-01-01", "masuk", 10, 1_000),
            Movement("2026-01-02", "masuk", 10, 2_000),
            Movement("2026-01-03", "keluar", 10, 3_000),
        ]
        result = calculate_moving_average(movements, default_config())
        self.assertAlmostEqual(result.ending_average_cost, 1_500.0)
        self.assertAlmostEqual(result.cogs, 15_000.0)
        self.assertAlmostEqual(result.gross_profit, 15_000.0)
        self.assertAlmostEqual(result.ending_value, 15_000.0)

    def test_unsorted_movements_are_sorted_by_date(self):
        movements = [
            Movement("2026-01-05", "keluar", 2, 3_000),
            Movement("2026-01-01", "masuk", 5, 1_000),
        ]
        result = calculate_moving_average(movements, default_config())
        self.assertEqual(
            [row.date for row in result.movements],
            ["2026-01-01", "2026-01-05"],
        )
        self.assertEqual(result.ending_units, 3)
        self.assertAlmostEqual(result.cogs, 2_000.0)

    def test_sale_below_cost_is_flagged(self):
        movements = [
            Movement("2026-01-01", "masuk", 10, 10_000),
            Movement("2026-01-02", "keluar", 4, 8_000),
        ]
        result = calculate_moving_average(movements, default_config())
        self.assertAlmostEqual(result.gross_profit, -8_000.0)
        self.assertEqual(result.verdict, "Rugi")
        text = "\n".join(result.warnings)
        self.assertIn("1 penjualan di bawah biaya rata-rata", text)
        self.assertIn("Rp 8.000", text)

    def test_price_jump_below_threshold_is_not_flagged(self):
        movements = [
            Movement("2026-01-01", "masuk", 10, 10_000),
            Movement("2026-01-02", "masuk", 10, 10_500),
        ]
        result = calculate_moving_average(movements, default_config())
        self.assertFalse(
            any("Harga beli naik" in warning for warning in result.warnings)
        )

    def test_no_sales_has_no_margin(self):
        movements = [single_purchase()]
        result = calculate_moving_average(movements, default_config())
        self.assertEqual(result.verdict, "Belum ada penjualan")
        self.assertIsNone(result.gross_margin_pct)
        self.assertIsNone(result.average_sell_price)
        self.assertIsNone(result.fifo_gross_profit)
        self.assertAlmostEqual(result.cogs, 0.0)
        self.assertAlmostEqual(result.required_price, 1_333.333333, places=4)
        self.assertIn("Belum ada penjualan", result.warnings[0])

    def test_zero_ending_stock_has_no_average(self):
        movements = [
            Movement("2026-01-01", "masuk", 5, 1_000),
            Movement("2026-01-02", "keluar", 5, 2_000),
        ]
        result = calculate_moving_average(movements, default_config())
        self.assertEqual(result.ending_units, 0)
        self.assertIsNone(result.ending_average_cost)
        self.assertIsNone(result.required_price)
        self.assertTrue(
            any("Stok akhir nol" in warning for warning in result.warnings)
        )

    def test_margin_below_target_verdict(self):
        movements = [
            Movement("2026-01-01", "masuk", 10, 1_000),
            Movement("2026-01-02", "keluar", 10, 1_100),
        ]
        result = calculate_moving_average(movements, default_config())
        self.assertEqual(result.verdict, "Margin di bawah target")
        self.assertAlmostEqual(result.gross_margin_pct, 9.090909, places=4)
        self.assertTrue(
            any("di bawah target" in warning for warning in result.warnings)
        )

    def test_stock_tied_in_inventory_warning(self):
        movements = [
            Movement("2026-01-01", "masuk", 10, 1_000),
            Movement("2026-01-02", "keluar", 2, 2_000),
        ]
        result = calculate_moving_average(movements, default_config())
        self.assertAlmostEqual(result.inventory_share_pct, 80.0)
        self.assertTrue(
            any("masih tertahan" in warning for warning in result.warnings)
        )


class ValidationTests(unittest.TestCase):
    def test_empty_movements_rejected(self):
        with self.assertRaises(ValueError):
            calculate_moving_average([], default_config())

    def test_sale_beyond_stock_rejected(self):
        movements = [
            Movement("2026-01-01", "masuk", 2, 1_000),
            Movement("2026-01-02", "keluar", 3, 2_000),
        ]
        with self.assertRaises(ValueError) as context:
            calculate_moving_average(movements, default_config())
        self.assertIn("melebihi stok", str(context.exception))

    def test_invalid_quantity_rejected(self):
        for quantity in (0, -1, 1_000_001):
            with self.assertRaises(ValueError):
                calculate_moving_average(
                    [Movement("2026-01-01", "masuk", quantity, 1_000)],
                    default_config(),
                )

    def test_invalid_price_rejected(self):
        for price in (0, -1, 10**12 + 1):
            with self.assertRaises(ValueError):
                calculate_moving_average(
                    [Movement("2026-01-01", "masuk", 1, price)],
                    default_config(),
                )

    def test_invalid_kind_rejected(self):
        with self.assertRaises(ValueError):
            calculate_moving_average(
                [Movement("2026-01-01", "retur", 1, 1_000)],
                default_config(),
            )

    def test_invalid_date_rejected(self):
        with self.assertRaises(ValueError) as context:
            calculate_moving_average(
                [Movement("2026-13-01", "masuk", 1, 1_000)],
                default_config(),
            )
        self.assertIn("tidak valid", str(context.exception))

    def test_target_margin_bounds(self):
        for value in (-1, 100, float("nan"), float("inf")):
            with self.assertRaises(ValueError):
                validate_config(
                    HppConfig(
                        target_margin_pct=value, price_jump_pct=10.0
                    )
                )

    def test_price_jump_bounds(self):
        for value in (-1, 100.1, float("nan")):
            with self.assertRaises(ValueError):
                validate_config(
                    HppConfig(
                        target_margin_pct=25.0, price_jump_pct=value
                    )
                )

    def test_too_many_movements_rejected(self):
        movements = [single_purchase()] * 2001
        with self.assertRaises(ValueError) as context:
            calculate_moving_average(movements, default_config())
        self.assertIn("Maksimal 2000", str(context.exception))


class CsvParsingTests(unittest.TestCase):
    def test_default_csv_parsed(self):
        movements = default_movements()
        self.assertEqual(len(movements), 8)
        self.assertEqual(movements[0].date, "2026-09-02")
        self.assertEqual(movements[0].kind, "masuk")
        self.assertEqual(movements[0].quantity, 100)
        self.assertEqual(movements[0].unit_price, 42_000)

    def test_header_is_case_insensitive_and_trimmed(self):
        text = (
            " Tanggal , Jenis , Jumlah , Harga_Satuan \n"
            "2026-01-01,masuk,10,1000\n"
        )
        movements = parse_movements_csv(text)
        self.assertEqual(len(movements), 1)
        self.assertEqual(movements[0].quantity, 10)

    def test_bom_header_is_accepted(self):
        text = (
            "\ufefftanggal,jenis,jumlah,harga_satuan\n"
            "2026-01-01,masuk,10,1000\n"
        )
        movements = parse_movements_csv(text)
        self.assertEqual(movements[0].kind, "masuk")

    def test_extra_columns_are_ignored(self):
        text = (
            "tanggal,jenis,jumlah,harga_satuan,catatan\n"
            "2026-01-01,masuk,10,1000,uji\n"
        )
        self.assertEqual(len(parse_movements_csv(text)), 1)

    def test_thousands_dots_are_accepted(self):
        text = (
            "tanggal,jenis,jumlah,harga_satuan\n"
            "2026-01-01,masuk,1.200,42.000\n"
        )
        movements = parse_movements_csv(text)
        self.assertEqual(movements[0].quantity, 1_200)
        self.assertEqual(movements[0].unit_price, 42_000)

    def test_blank_lines_are_skipped(self):
        text = (
            "tanggal,jenis,jumlah,harga_satuan\n"
            "\n"
            "2026-01-01,masuk,10,1000\n"
            ",,,\n"
        )
        self.assertEqual(len(parse_movements_csv(text)), 1)

    def test_kind_aliases_are_accepted(self):
        text = (
            "tanggal,jenis,jumlah,harga_satuan\n"
            "2026-01-01,beli,10,1000\n"
            "2026-01-02,jual,2,2000\n"
        )
        movements = parse_movements_csv(text)
        self.assertEqual(movements[0].kind, "masuk")
        self.assertEqual(movements[1].kind, "keluar")

    def test_rows_are_sorted_by_date(self):
        text = (
            "tanggal,jenis,jumlah,harga_satuan\n"
            "2026-02-01,masuk,10,1000\n"
            "2026-01-01,masuk,10,1000\n"
        )
        movements = parse_movements_csv(text)
        self.assertEqual(movements[0].date, "2026-01-01")

    def test_missing_column_rejected(self):
        text = "tanggal,jenis,jumlah\n2026-01-01,masuk,10\n"
        with self.assertRaises(ValueError) as context:
            parse_movements_csv(text)
        self.assertIn("Kolom wajib", str(context.exception))

    def test_empty_text_rejected(self):
        with self.assertRaises(ValueError):
            parse_movements_csv("")

    def test_no_data_rows_rejected(self):
        text = "tanggal,jenis,jumlah,harga_satuan\n"
        with self.assertRaises(ValueError) as context:
            parse_movements_csv(text)
        self.assertIn("Tidak ada baris", str(context.exception))

    def test_invalid_date_rejected(self):
        for value in ("2026-13-01", "01/01/2026", "2026-1-1"):
            text = (
                "tanggal,jenis,jumlah,harga_satuan\n"
                f"{value},masuk,10,1000\n"
            )
            with self.assertRaises(ValueError) as context:
                parse_movements_csv(text)
            self.assertIn("tidak valid", str(context.exception))

    def test_invalid_kind_rejected(self):
        text = (
            "tanggal,jenis,jumlah,harga_satuan\n"
            "2026-01-01,retur,10,1000\n"
        )
        with self.assertRaises(ValueError) as context:
            parse_movements_csv(text)
        self.assertIn("tidak dikenal", str(context.exception))

    def test_invalid_integer_rejected(self):
        text = (
            "tanggal,jenis,jumlah,harga_satuan\n"
            "2026-01-01,masuk,sepuluh,1000\n"
        )
        with self.assertRaises(ValueError) as context:
            parse_movements_csv(text)
        self.assertIn("bilangan bulat", str(context.exception))

    def test_zero_quantity_in_csv_rejected(self):
        text = (
            "tanggal,jenis,jumlah,harga_satuan\n"
            "2026-01-01,masuk,0,1000\n"
        )
        with self.assertRaises(ValueError) as context:
            parse_movements_csv(text)
        self.assertIn("lebih dari 0", str(context.exception))

    def test_blank_cell_rejected(self):
        text = (
            "tanggal,jenis,jumlah,harga_satuan\n"
            "2026-01-01,masuk,,1000\n"
        )
        with self.assertRaises(ValueError) as context:
            parse_movements_csv(text)
        self.assertIn("kosong", str(context.exception))


class FormattingTests(unittest.TestCase):
    def test_format_number(self):
        self.assertEqual(format_number(1_234_567), "1.234.567")
        self.assertEqual(format_number(0), "0")
        self.assertEqual(format_number(41.991963, 2), "41,99")

    def test_format_rupiah(self):
        self.assertEqual(format_rupiah(42_030_000), "Rp 42.030.000")
        self.assertEqual(format_rupiah(-1_000), "-Rp 1.000")
        self.assertEqual(format_rupiah(0.4), "Rp 0")

    def test_format_signed_rupiah(self):
        self.assertEqual(format_signed_rupiah(1_000), "+Rp 1.000")
        self.assertEqual(format_signed_rupiah(-1_000), "-Rp 1.000")
        self.assertEqual(format_signed_rupiah(0), "Rp 0")

    def test_format_pct(self):
        self.assertEqual(format_pct(41.991963), "41,99%")
        self.assertEqual(format_pct(10.714285, 2), "10,71%")


class OutputTests(unittest.TestCase):
    def setUp(self):
        self.result = calculate_moving_average(
            default_movements(), default_config()
        )

    def test_text_output_has_sections(self):
        text = render_text(self.result, "uji.csv")
        self.assertIn("Kalkulator HPP Rata-Rata", text)
        self.assertIn("Ringkasan:", text)
        self.assertIn("Rincian pergerakan:", text)
        self.assertIn("Perbandingan FIFO:", text)
        self.assertIn("Rekomendasi:", text)
        self.assertIn("uji.csv", text)
        self.assertIn("Margin sehat", text)

    def test_text_output_has_no_dash_characters(self):
        text = render_text(self.result)
        self.assertNotIn("\u2014", text)
        self.assertNotIn("\u2013", text)

    def test_json_output_is_valid(self):
        payload = json.loads(build_json(self.result))
        self.assertEqual(payload["summary"]["purchase_units"], 360)
        self.assertEqual(payload["summary"]["cogs"], 14_519_412)
        self.assertEqual(payload["fifo"]["cogs"], 14_390_000)
        self.assertEqual(payload["verdict"], "Margin sehat")
        self.assertEqual(len(payload["movements"]), 8)
        self.assertEqual(payload["movements"][1]["kind"], "keluar")

    def test_csv_output_has_rows(self):
        text = build_csv(self.result)
        lines = text.strip().splitlines()
        self.assertEqual(len(lines), 11)
        self.assertIn("baris,jenis,tanggal", lines[0])
        self.assertIn("ringkasan,rata_rata", lines[9])
        self.assertIn("ringkasan,fifo", lines[10])

    def test_render_without_sales_is_readable(self):
        result = calculate_moving_average(
            [single_purchase()], default_config()
        )
        text = render_text(result)
        self.assertIn("Belum ada penjualan", text)
        self.assertIn("Tidak tersedia", text)


class CliTests(unittest.TestCase):
    def run_cli(self, argv):
        stdout = io.StringIO()
        stderr = io.StringIO()
        with redirect_stdout(stdout), redirect_stderr(stderr):
            with self.assertRaises(SystemExit) as context:
                main(argv)
        return context.exception.code, stdout.getvalue(), stderr.getvalue()

    def test_default_run(self):
        stdout = io.StringIO()
        with redirect_stdout(stdout):
            code = main([])
        self.assertEqual(code, 0)
        self.assertIn("Kalkulator HPP Rata-Rata", stdout.getvalue())

    def test_json_flag(self):
        stdout = io.StringIO()
        with redirect_stdout(stdout):
            code = main(["--json"])
        self.assertEqual(code, 0)
        payload = json.loads(stdout.getvalue())
        self.assertEqual(payload["summary"]["sold_units"], 310)

    def test_csv_flag(self):
        stdout = io.StringIO()
        with redirect_stdout(stdout):
            code = main(["--csv"])
        self.assertEqual(code, 0)
        self.assertIn("ringkasan,fifo", stdout.getvalue())

    def test_file_flag(self):
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, "gerakan.csv")
            with open(path, "w", encoding="utf-8") as handle:
                handle.write(
                    "tanggal,jenis,jumlah,harga_satuan\n"
                    "2026-01-01,masuk,10,1000\n"
                    "2026-01-02,keluar,4,2000\n"
                )
            stdout = io.StringIO()
            with redirect_stdout(stdout):
                code = main(["--file", path, "--json"])
            self.assertEqual(code, 0)
            payload = json.loads(stdout.getvalue())
            self.assertEqual(payload["summary"]["sold_units"], 4)
            self.assertEqual(payload["summary"]["ending_units"], 6)

    def test_missing_file_exits_two(self):
        code, _, stderr = self.run_cli(["--file", "/tidak/ada.csv"])
        self.assertEqual(code, 2)
        self.assertIn("Gagal membaca file", stderr)

    def test_invalid_config_exits_two(self):
        code, _, stderr = self.run_cli(["--target-margin-persen", "100"])
        self.assertEqual(code, 2)
        self.assertIn("Target margin", stderr)

    def test_json_and_csv_conflict_exits_two(self):
        code, _, _ = self.run_cli(["--json", "--csv"])
        self.assertEqual(code, 2)

    def test_unknown_flag_exits_two(self):
        code, _, _ = self.run_cli(["--tidak-ada"])
        self.assertEqual(code, 2)

    def test_help_exits_zero(self):
        stdout = io.StringIO()
        with redirect_stdout(stdout):
            with self.assertRaises(SystemExit) as context:
                main(["--help"])
        self.assertEqual(context.exception.code, 0)
        self.assertIn("--target-margin-persen", stdout.getvalue())


if __name__ == "__main__":
    unittest.main()
