"""Tests for the stock opname variance checker."""

import io
import json
import os
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from dataclasses import replace

from main import main
from opname import (
    DEFAULT_CSV,
    OpnameConfig,
    StockItem,
    calculate_item,
    calculate_opname,
    format_number,
    format_pct,
    format_rupiah,
    format_signed_rupiah,
    parse_items_csv,
    status_for_loss_rate,
    validate_items,
)
from report import build_csv, build_json, render_text


def default_items():
    return parse_items_csv(DEFAULT_CSV)


def default_config(**overrides):
    base = OpnameConfig(tolerance_pct=1.0, opname_per_year=12)
    return replace(base, **overrides)


def one_item(
    system_stock=10,
    physical_stock=10,
    cost_price=1000,
    sell_price=2000,
):
    return StockItem(
        sku="SKU-001",
        name="Barang Uji",
        system_stock=system_stock,
        physical_stock=physical_stock,
        cost_price=cost_price,
        sell_price=sell_price,
    )


class DefaultCalculationTests(unittest.TestCase):
    def test_default_summary(self):
        result = calculate_opname(default_items(), default_config())
        self.assertEqual(result.sku_count, 8)
        self.assertEqual(result.shortage_sku_count, 5)
        self.assertEqual(result.surplus_sku_count, 2)
        self.assertEqual(result.match_sku_count, 1)
        self.assertEqual(result.system_units, 1215)
        self.assertEqual(result.physical_units, 1186)
        self.assertEqual(result.variance_units, -29)
        self.assertEqual(result.shortage_units, 33)
        self.assertEqual(result.surplus_units, 4)
        self.assertEqual(result.system_value, 42_030_000)
        self.assertEqual(result.physical_value, 41_024_000)
        self.assertEqual(result.loss_value, 1_167_000)
        self.assertEqual(result.surplus_value, 161_000)
        self.assertEqual(result.net_value, -1_006_000)
        self.assertEqual(result.net_loss_value, 1_006_000)

    def test_default_rates_and_tolerance(self):
        result = calculate_opname(default_items(), default_config())
        self.assertAlmostEqual(result.loss_rate_pct, 2.7765881513)
        self.assertAlmostEqual(result.stock_accuracy_pct, 97.2234118487)
        self.assertEqual(result.tolerance_value, 420_300)
        self.assertEqual(result.excess_over_tolerance, 746_700)
        self.assertEqual(result.status, "Kritis")

    def test_default_annual_projection(self):
        result = calculate_opname(default_items(), default_config())
        self.assertEqual(result.annual_loss_value, 14_004_000)
        self.assertEqual(result.annual_net_loss_value, 12_072_000)

    def test_default_recovery(self):
        result = calculate_opname(default_items(), default_config())
        self.assertIsNotNone(result.average_gross_profit_per_unit)
        self.assertAlmostEqual(
            result.average_gross_profit_per_unit, 38_555.5555555, places=4
        )
        self.assertAlmostEqual(result.gross_margin_pct, 52.7088607, places=4)
        self.assertEqual(result.units_to_recover, 31)
        self.assertEqual(result.revenue_to_recover, 2_267_593)

    def test_default_top_items(self):
        result = calculate_opname(default_items(), default_config())
        self.assertEqual(result.top_loss_sku, "SKU-006")
        self.assertEqual(result.top_loss_name, "Sepatu Sneakers")
        self.assertEqual(result.top_loss_value, 435_000)
        self.assertEqual(result.top_surplus_sku, "SKU-008")
        self.assertEqual(result.top_surplus_name, "Botol Minum")
        self.assertEqual(result.top_surplus_value, 96_000)

    def test_default_warnings_mention_high_variance(self):
        result = calculate_opname(default_items(), default_config())
        text = "\n".join(result.warnings)
        self.assertIn("melebihi toleransi", text)
        self.assertIn("dua kali toleransi", text)
        self.assertIn("Barang SKU-004", text)
        self.assertIn("6,67%", text)


class ItemCalculationTests(unittest.TestCase):
    def test_shortage_item(self):
        result = calculate_item(one_item(system_stock=10, physical_stock=8))
        self.assertEqual(result.variance_units, -2)
        self.assertEqual(result.shortage_units, 2)
        self.assertEqual(result.surplus_units, 0)
        self.assertEqual(result.loss_value, 2_000)
        self.assertEqual(result.surplus_value, 0)
        self.assertEqual(result.net_value, -2_000)
        self.assertAlmostEqual(result.variance_pct, -20.0)
        self.assertEqual(result.status, "Kurang")

    def test_surplus_item(self):
        result = calculate_item(one_item(system_stock=10, physical_stock=13))
        self.assertEqual(result.variance_units, 3)
        self.assertEqual(result.shortage_units, 0)
        self.assertEqual(result.surplus_units, 3)
        self.assertEqual(result.loss_value, 0)
        self.assertEqual(result.surplus_value, 3_000)
        self.assertEqual(result.net_value, 3_000)
        self.assertEqual(result.status, "Surplus")

    def test_match_item(self):
        result = calculate_item(one_item())
        self.assertEqual(result.variance_units, 0)
        self.assertEqual(result.status, "Cocok")
        self.assertEqual(result.net_value, 0)

    def test_zero_system_stock_does_not_divide_by_zero(self):
        result = calculate_item(
            one_item(system_stock=0, physical_stock=5)
        )
        self.assertEqual(result.variance_pct, 0.0)
        self.assertEqual(result.surplus_value, 5_000)


class StatusTests(unittest.TestCase):
    def test_safe_when_loss_matches_tolerance(self):
        item = one_item(system_stock=10, physical_stock=9)
        result = calculate_opname(
            [item], OpnameConfig(tolerance_pct=10.0, opname_per_year=12)
        )
        self.assertAlmostEqual(result.loss_rate_pct, 10.0)
        self.assertEqual(result.status, "Aman")

    def test_review_between_tolerance_and_double(self):
        item = one_item(system_stock=10, physical_stock=9)
        result = calculate_opname(
            [item], OpnameConfig(tolerance_pct=5.0, opname_per_year=12)
        )
        self.assertEqual(result.status, "Perlu diperiksa")

    def test_critical_above_double(self):
        item = one_item(system_stock=10, physical_stock=9)
        result = calculate_opname(
            [item], OpnameConfig(tolerance_pct=4.0, opname_per_year=12)
        )
        self.assertEqual(result.status, "Kritis")

    def test_zero_tolerance_flags_any_loss(self):
        item = one_item(system_stock=10, physical_stock=9)
        result = calculate_opname(
            [item], OpnameConfig(tolerance_pct=0.0, opname_per_year=12)
        )
        self.assertEqual(result.status, "Kritis")
        self.assertEqual(result.tolerance_value, 0)

    def test_zero_loss_is_safe(self):
        result = calculate_opname(
            [one_item()], OpnameConfig(tolerance_pct=0.0, opname_per_year=12)
        )
        self.assertEqual(result.status, "Aman")
        self.assertEqual(result.loss_value, 0)

    def test_status_helper_boundaries(self):
        self.assertEqual(status_for_loss_rate(1.0, 1.0), "Aman")
        self.assertEqual(status_for_loss_rate(1.01, 1.0), "Perlu diperiksa")
        self.assertEqual(status_for_loss_rate(2.0, 1.0), "Perlu diperiksa")
        self.assertEqual(status_for_loss_rate(2.01, 1.0), "Kritis")


class EdgeCaseTests(unittest.TestCase):
    def test_surplus_only_has_no_recovery_cost(self):
        item = one_item(system_stock=10, physical_stock=12)
        result = calculate_opname(
            [item], OpnameConfig(tolerance_pct=1.0, opname_per_year=12)
        )
        self.assertEqual(result.loss_value, 0)
        self.assertEqual(result.surplus_value, 2_000)
        self.assertEqual(result.net_value, 2_000)
        self.assertEqual(result.net_loss_value, -2_000)
        self.assertEqual(result.units_to_recover, 0)
        self.assertEqual(result.revenue_to_recover, 0)
        self.assertEqual(result.status, "Aman")
        self.assertTrue(any(
            "surplus stok tanpa barang kurang" in warning
            for warning in result.warnings
        ))

    def test_surplus_covers_shortage(self):
        items = [
            StockItem("A", "Kurang", 10, 8, 1000, 2000),
            StockItem("B", "Surplus", 5, 8, 1000, 2000),
        ]
        result = calculate_opname(
            items, OpnameConfig(tolerance_pct=20.0, opname_per_year=12)
        )
        self.assertEqual(result.loss_value, 2_000)
        self.assertEqual(result.surplus_value, 3_000)
        self.assertEqual(result.net_value, 1_000)
        self.assertEqual(result.net_loss_value, -1_000)
        self.assertEqual(result.status, "Aman")
        self.assertTrue(any(
            "Surplus menutup kerugian neto" in warning
            for warning in result.warnings
        ))

    def test_zero_system_stock_warning(self):
        result = calculate_opname(
            [one_item(system_stock=0, physical_stock=5)],
            OpnameConfig(tolerance_pct=1.0, opname_per_year=12),
        )
        self.assertEqual(result.system_units, 0)
        self.assertIsNone(result.average_gross_profit_per_unit)
        self.assertIsNone(result.gross_margin_pct)
        self.assertTrue(any(
            "stok sistem nol" in warning for warning in result.warnings
        ))

    def test_negative_margin_blocks_recovery(self):
        item = one_item(cost_price=1000, sell_price=500, physical_stock=8)
        result = calculate_opname(
            [item], OpnameConfig(tolerance_pct=1.0, opname_per_year=12)
        )
        self.assertIsNone(result.units_to_recover)
        self.assertIsNone(result.revenue_to_recover)
        self.assertTrue(any(
            "Margin kotor nol atau negatif" in warning
            for warning in result.warnings
        ))

    def test_weekly_opname_projection(self):
        result = calculate_opname(
            default_items(),
            OpnameConfig(tolerance_pct=1.0, opname_per_year=52),
        )
        self.assertEqual(result.annual_loss_value, 1_167_000 * 52)
        self.assertTrue(any(
            "Proyeksi tahunan" in warning for warning in result.warnings
        ))

    def test_no_variance_warning(self):
        result = calculate_opname(
            [one_item()], OpnameConfig(tolerance_pct=1.0, opname_per_year=12)
        )
        self.assertEqual(result.warnings, ["Tidak ada selisih stok."])


class ValidationTests(unittest.TestCase):
    def test_empty_items_rejected(self):
        with self.assertRaises(ValueError):
            calculate_opname([], default_config())

    def test_negative_stock_rejected(self):
        with self.assertRaises(ValueError):
            calculate_opname(
                [one_item(system_stock=-1)], default_config()
            )

    def test_zero_cost_rejected(self):
        with self.assertRaises(ValueError):
            calculate_opname(
                [one_item(cost_price=0)], default_config()
            )

    def test_zero_sell_price_rejected(self):
        with self.assertRaises(ValueError):
            calculate_opname(
                [one_item(sell_price=0)], default_config()
            )

    def test_blank_sku_rejected(self):
        item = StockItem("   ", "Nama", 1, 1, 1000, 2000)
        with self.assertRaises(ValueError):
            validate_items([item])

    def test_blank_name_rejected(self):
        item = StockItem("A", "   ", 1, 1, 1000, 2000)
        with self.assertRaises(ValueError):
            validate_items([item])

    def test_duplicate_sku_rejected(self):
        items = [
            StockItem("a", "Satu", 1, 1, 1000, 2000),
            StockItem("A", "Dua", 1, 1, 1000, 2000),
        ]
        with self.assertRaises(ValueError):
            validate_items(items)

    def test_tolerance_out_of_range(self):
        for value in (-0.1, 100.1):
            with self.assertRaises(ValueError):
                calculate_opname(
                    default_items(),
                    OpnameConfig(tolerance_pct=value, opname_per_year=12),
                )

    def test_non_finite_tolerance_rejected(self):
        for value in (float("nan"), float("inf")):
            with self.assertRaises(ValueError):
                calculate_opname(
                    default_items(),
                    OpnameConfig(tolerance_pct=value, opname_per_year=12),
                )

    def test_opname_frequency_out_of_range(self):
        for value in (0, 366):
            with self.assertRaises(ValueError):
                calculate_opname(
                    default_items(),
                    OpnameConfig(tolerance_pct=1.0, opname_per_year=value),
                )


class CsvParsingTests(unittest.TestCase):
    def test_default_csv_has_eight_items(self):
        items = default_items()
        self.assertEqual(len(items), 8)
        self.assertEqual(items[0].sku, "SKU-001")
        self.assertEqual(items[0].system_stock, 240)
        self.assertEqual(items[0].physical_stock, 232)
        self.assertEqual(items[0].cost_price, 28_000)
        self.assertEqual(items[0].sell_price, 59_000)

    def test_header_is_case_insensitive_and_trimmed(self):
        text = (
            "SKU , Nama , Stok_Sistem , Stok_Fisik , Harga_Beli , Harga_Jual\n"
            "A,Barang,10,9,1000,2000\n"
        )
        items = parse_items_csv(text)
        self.assertEqual(items[0].sku, "A")
        self.assertEqual(items[0].system_stock, 10)

    def test_bom_header_is_accepted(self):
        text = (
            "\ufeffsku,nama,stok_sistem,stok_fisik,harga_beli,harga_jual\n"
            "A,Barang,10,9,1000,2000\n"
        )
        items = parse_items_csv(text)
        self.assertEqual(items[0].sku, "A")

    def test_extra_columns_are_ignored(self):
        text = (
            "sku,nama,stok_sistem,stok_fisik,harga_beli,harga_jual,catatan\n"
            "A,Barang,10,9,1000,2000,uji\n"
        )
        items = parse_items_csv(text)
        self.assertEqual(len(items), 1)

    def test_thousands_dots_are_accepted(self):
        text = (
            "sku,nama,stok_sistem,stok_fisik,harga_beli,harga_jual\n"
            "A,Barang,1.200,1.100,10.000,20.000\n"
        )
        items = parse_items_csv(text)
        self.assertEqual(items[0].system_stock, 1200)
        self.assertEqual(items[0].cost_price, 10_000)

    def test_quoted_name_with_comma(self):
        text = (
            "sku,nama,stok_sistem,stok_fisik,harga_beli,harga_jual\n"
            'A,"Kaos, Polos",10,9,1000,2000\n'
        )
        items = parse_items_csv(text)
        self.assertEqual(items[0].name, "Kaos, Polos")

    def test_blank_lines_are_skipped(self):
        text = (
            "sku,nama,stok_sistem,stok_fisik,harga_beli,harga_jual\n"
            "\n"
            "A,Barang,10,9,1000,2000\n"
            ",,,,,\n"
        )
        items = parse_items_csv(text)
        self.assertEqual(len(items), 1)

    def test_missing_column_rejected(self):
        text = "sku,nama,stok_sistem,stok_fisik,harga_beli\nA,B,1,1,1000\n"
        with self.assertRaises(ValueError) as context:
            parse_items_csv(text)
        self.assertIn("Kolom wajib", str(context.exception))

    def test_empty_text_rejected(self):
        with self.assertRaises(ValueError):
            parse_items_csv("")

    def test_no_data_rows_rejected(self):
        text = (
            "sku,nama,stok_sistem,stok_fisik,harga_beli,harga_jual\n"
        )
        with self.assertRaises(ValueError) as context:
            parse_items_csv(text)
        self.assertIn("Tidak ada baris", str(context.exception))

    def test_invalid_integer_rejected(self):
        text = (
            "sku,nama,stok_sistem,stok_fisik,harga_beli,harga_jual\n"
            "A,Barang,sepuluh,9,1000,2000\n"
        )
        with self.assertRaises(ValueError) as context:
            parse_items_csv(text)
        self.assertIn("bilangan bulat", str(context.exception))

    def test_negative_stock_in_csv_rejected(self):
        text = (
            "sku,nama,stok_sistem,stok_fisik,harga_beli,harga_jual\n"
            "A,Barang,-1,9,1000,2000\n"
        )
        with self.assertRaises(ValueError) as context:
            parse_items_csv(text)
        self.assertIn("tidak boleh negatif", str(context.exception))

    def test_duplicate_sku_in_csv_rejected(self):
        text = (
            "sku,nama,stok_sistem,stok_fisik,harga_beli,harga_jual\n"
            "A,Barang,10,9,1000,2000\n"
            "a,Barang Lain,5,5,1000,2000\n"
        )
        with self.assertRaises(ValueError) as context:
            parse_items_csv(text)
        self.assertIn("duplikat", str(context.exception))

    def test_blank_cell_rejected(self):
        text = (
            "sku,nama,stok_sistem,stok_fisik,harga_beli,harga_jual\n"
            "A,Barang,,9,1000,2000\n"
        )
        with self.assertRaises(ValueError) as context:
            parse_items_csv(text)
        self.assertIn("kosong", str(context.exception))


class FormattingTests(unittest.TestCase):
    def test_format_number(self):
        self.assertEqual(format_number(1_234_567), "1.234.567")
        self.assertEqual(format_number(0), "0")
        self.assertEqual(format_number(2.7765, 2), "2,78")

    def test_format_rupiah(self):
        self.assertEqual(format_rupiah(42_030_000), "Rp 42.030.000")
        self.assertEqual(format_rupiah(-1_000), "-Rp 1.000")

    def test_format_signed_rupiah(self):
        self.assertEqual(format_signed_rupiah(1_000), "+Rp 1.000")
        self.assertEqual(format_signed_rupiah(-1_000), "-Rp 1.000")
        self.assertEqual(format_signed_rupiah(0), "Rp 0")

    def test_format_pct(self):
        self.assertEqual(format_pct(2.7765), "2,78%")
        self.assertEqual(format_pct(52.7125), "52,71%")


class OutputTests(unittest.TestCase):
    def test_text_output_has_sections(self):
        result = calculate_opname(default_items(), default_config())
        text = render_text(result)
        self.assertIn("Pemeriksa Selisih Stok Opname", text)
        self.assertIn("Ringkasan:", text)
        self.assertIn("Rincian per SKU:", text)
        self.assertIn("Proyeksi dan pemulihan:", text)
        self.assertIn("Status                          : Kritis", text)
        self.assertIn("SKU-006", text)

    def test_text_output_marks_zero_variance(self):
        result = calculate_opname(
            [one_item()], OpnameConfig(tolerance_pct=1.0, opname_per_year=12)
        )
        text = render_text(result)
        self.assertIn("Cocok", text)
        self.assertIn("Tidak ada selisih stok.", text)

    def test_json_output_structure(self):
        result = calculate_opname(default_items(), default_config())
        payload = json.loads(build_json(result))
        self.assertEqual(payload["config"]["tolerance_pct"], 1.0)
        self.assertEqual(len(payload["items"]), 8)
        self.assertEqual(payload["items"][0]["item"]["sku"], "SKU-001")
        self.assertEqual(payload["items"][0]["variance_units"], -8)
        self.assertEqual(payload["loss_value"], 1_167_000)
        self.assertEqual(payload["status"], "Kritis")

    def test_csv_output_structure(self):
        result = calculate_opname(default_items(), default_config())
        text = build_csv(result)
        lines = text.strip().splitlines()
        self.assertEqual(len(lines), 10)
        self.assertTrue(lines[0].startswith("jenis,sku,nama"))
        self.assertIn("item,SKU-001,Kaos Polos Katun 30s", lines[1])
        self.assertTrue(lines[-1].startswith("ringkasan,"))
        self.assertIn("Kritis", lines[-1])

    def test_no_em_dash_or_en_dash(self):
        result = calculate_opname(default_items(), default_config())
        for text in (
            render_text(result),
            build_json(result),
            build_csv(result),
            DEFAULT_CSV,
        ):
            self.assertNotIn("\u2014", text)
            self.assertNotIn("\u2013", text)


class CliTests(unittest.TestCase):
    def run_cli(self, argv):
        stdout = io.StringIO()
        stderr = io.StringIO()
        with redirect_stdout(stdout), redirect_stderr(stderr):
            try:
                code = main(argv)
            except SystemExit as exc:
                code = exc.code
        return code, stdout.getvalue(), stderr.getvalue()

    def test_default_text_exit_zero(self):
        code, stdout, _ = self.run_cli([])
        self.assertEqual(code, 0)
        self.assertIn("Pemeriksa Selisih Stok Opname", stdout)

    def test_json_flag(self):
        code, stdout, _ = self.run_cli(["--json"])
        self.assertEqual(code, 0)
        payload = json.loads(stdout)
        self.assertEqual(payload["sku_count"], 8)

    def test_safe_tolerance_changes_status(self):
        code, stdout, _ = self.run_cli(["--toleransi-persen", "3", "--json"])
        self.assertEqual(code, 0)
        self.assertEqual(json.loads(stdout)["status"], "Aman")

    def test_csv_flag(self):
        code, stdout, _ = self.run_cli(["--csv"])
        self.assertEqual(code, 0)
        self.assertTrue(stdout.startswith("jenis,sku,nama"))

    def test_json_and_csv_are_mutually_exclusive(self):
        code, _, stderr = self.run_cli(["--json", "--csv"])
        self.assertEqual(code, 2)
        self.assertIn("not allowed", stderr)

    def test_invalid_tolerance_exits_two(self):
        code, _, stderr = self.run_cli(["--toleransi-persen", "-1"])
        self.assertEqual(code, 2)
        self.assertIn("Toleransi", stderr)

    def test_invalid_frequency_exits_two(self):
        code, _, stderr = self.run_cli(["--opname-per-tahun", "0"])
        self.assertEqual(code, 2)
        self.assertIn("Frekuensi opname", stderr)

    def test_missing_file_exits_two(self):
        code, _, stderr = self.run_cli(
            ["--file", "/tmp/tidak-ada-file-opname.csv"]
        )
        self.assertEqual(code, 2)
        self.assertIn("Gagal membaca file", stderr)

    def test_custom_file(self):
        content = (
            "sku,nama,stok_sistem,stok_fisik,harga_beli,harga_jual\n"
            "A,Barang Uji,10,8,1000,2000\n"
        )
        with tempfile.TemporaryDirectory() as directory:
            path = os.path.join(directory, "stok.csv")
            with open(path, "w", encoding="utf-8") as handle:
                handle.write(content)
            code, stdout, _ = self.run_cli(["--file", path, "--json"])
        self.assertEqual(code, 0)
        payload = json.loads(stdout)
        self.assertEqual(payload["sku_count"], 1)
        self.assertEqual(payload["loss_value"], 2000)


if __name__ == "__main__":
    unittest.main()
