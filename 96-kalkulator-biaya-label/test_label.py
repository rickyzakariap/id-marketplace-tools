"""Tests for the shipping label cost calculator."""

import io
import json
import unittest
from contextlib import redirect_stderr, redirect_stdout
from dataclasses import replace

from label import (
    EPSILON,
    VERDICT_A4,
    VERDICT_EVEN,
    VERDICT_THERMAL,
    LabelConfig,
    calculate_label_cost,
    classify_savings,
    format_number,
    format_pct,
    format_rupiah,
    format_signed_rupiah,
    validate_config,
)
from main import main
from report import build_csv, build_json, render_text


def default_config(**overrides):
    base = LabelConfig()
    return replace(base, **overrides)


class DefaultCalculationTests(unittest.TestCase):
    def test_default_consumable_costs(self):
        result = calculate_label_cost(default_config())
        self.assertAlmostEqual(result.thermal_consumable_raw, 110.0)
        self.assertAlmostEqual(result.a4_consumable_raw, 600.0)
        self.assertAlmostEqual(result.waste_factor, 0.97)
        self.assertAlmostEqual(
            result.thermal_consumable, 110.0 / 0.97, places=6
        )
        self.assertAlmostEqual(
            result.a4_consumable, 600.0 / 0.97, places=6
        )

    def test_default_fixed_and_per_label(self):
        result = calculate_label_cost(default_config())
        self.assertAlmostEqual(
            result.printer_depreciation_monthly, 550_000 / 24, places=6
        )
        self.assertAlmostEqual(
            result.thermal_fixed_monthly, 550_000 / 24 + 10_000, places=6
        )
        self.assertAlmostEqual(
            result.thermal_total_per_label, 186.550210, places=5
        )
        self.assertAlmostEqual(result.a4_total_per_label, 618.556701, places=5)
        self.assertAlmostEqual(result.savings_per_label, 432.006491, places=5)

    def test_default_monthly_totals(self):
        result = calculate_label_cost(default_config())
        self.assertAlmostEqual(result.thermal_monthly, 83_947.5945, places=3)
        self.assertAlmostEqual(result.a4_monthly, 278_350.5155, places=3)
        self.assertAlmostEqual(result.monthly_savings, 194_402.9210, places=3)
        self.assertAlmostEqual(result.annual_savings, 2_332_835.0515, places=3)

    def test_default_break_even_and_payback(self):
        result = calculate_label_cost(default_config())
        self.assertEqual(result.break_even_volume, 66)
        self.assertAlmostEqual(result.payback_months, 2.829176, places=5)
        self.assertEqual(result.verdict, VERDICT_THERMAL)
        self.assertEqual(result.warnings, [])

    def test_default_scenarios(self):
        result = calculate_label_cost(default_config())
        self.assertEqual(
            [row.volume for row in result.scenarios],
            [50, 100, 250, 500, 1000],
        )
        first = result.scenarios[0]
        self.assertAlmostEqual(first.thermal_monthly, 38_586.7698, places=3)
        self.assertAlmostEqual(first.a4_monthly, 30_927.8351, places=3)
        self.assertEqual(first.verdict, VERDICT_A4)
        second = result.scenarios[1]
        self.assertAlmostEqual(second.savings, 17_598.7973, places=3)
        self.assertEqual(second.verdict, VERDICT_THERMAL)


class BehaviourTests(unittest.TestCase):
    def test_zero_waste_uses_raw_cost(self):
        result = calculate_label_cost(default_config(waste_pct=0.0))
        self.assertAlmostEqual(result.thermal_consumable, 110.0)
        self.assertAlmostEqual(result.a4_consumable, 600.0)

    def test_waste_increases_effective_cost(self):
        clean = calculate_label_cost(default_config(waste_pct=0.0))
        wasteful = calculate_label_cost(default_config(waste_pct=20.0))
        self.assertGreater(
            wasteful.thermal_consumable, clean.thermal_consumable
        )
        self.assertAlmostEqual(
            wasteful.thermal_consumable, clean.thermal_consumable / 0.8
        )

    def test_exact_break_even_is_even(self):
        config = default_config(
            packages_per_month=1,
            thermal_printer_price=100.0,
            printer_life_months=10,
            thermal_maintenance_monthly=0.0,
            thermal_roll_price=0.0,
            labels_per_roll=1,
            a4_sticker_sheet_price=10.0,
            a4_ink_per_sheet=0.0,
            labels_per_a4_sheet=1,
            waste_pct=0.0,
        )
        result = calculate_label_cost(config)
        self.assertEqual(result.break_even_volume, 1)
        self.assertAlmostEqual(result.monthly_savings, 0.0)
        self.assertEqual(result.verdict, VERDICT_EVEN)
        self.assertIsNone(result.payback_months)
        self.assertEqual(result.warnings, [])

    def test_above_break_even_is_thermal(self):
        config = default_config(
            packages_per_month=2,
            thermal_printer_price=100.0,
            printer_life_months=10,
            thermal_maintenance_monthly=0.0,
            thermal_roll_price=0.0,
            labels_per_roll=1,
            a4_sticker_sheet_price=10.0,
            a4_ink_per_sheet=0.0,
            labels_per_a4_sheet=1,
            waste_pct=0.0,
        )
        result = calculate_label_cost(config)
        self.assertEqual(result.break_even_volume, 1)
        self.assertAlmostEqual(result.monthly_savings, 10.0)
        self.assertAlmostEqual(result.payback_months, 10.0)
        self.assertEqual(result.verdict, VERDICT_THERMAL)

    def test_low_volume_below_break_even_warns(self):
        result = calculate_label_cost(default_config(packages_per_month=30))
        self.assertEqual(result.verdict, VERDICT_A4)
        self.assertEqual(result.break_even_volume, 66)
        self.assertTrue(
            any("di bawah titik impas" in warning for warning in result.warnings)
        )
        self.assertTrue(
            any("30 paket per bulan" in warning for warning in result.warnings)
        )

    def test_thermal_material_more_expensive_never_breaks_even(self):
        result = calculate_label_cost(
            default_config(thermal_roll_price=400_000.0)
        )
        self.assertIsNone(result.break_even_volume)
        self.assertEqual(result.verdict, VERDICT_A4)
        self.assertTrue(
            any("tidak akan impas" in warning for warning in result.warnings)
        )

    def test_equal_material_with_fixed_cost_never_breaks_even(self):
        config = default_config(
            thermal_roll_price=55_000.0,
            labels_per_roll=500,
            a4_sticker_sheet_price=220.0,
            a4_ink_per_sheet=0.0,
            labels_per_a4_sheet=2,
            waste_pct=0.0,
            thermal_printer_price=500_000.0,
        )
        result = calculate_label_cost(config)
        self.assertIsNone(result.break_even_volume)
        self.assertEqual(result.verdict, VERDICT_A4)
        self.assertTrue(
            any("tidak akan impas" in warning for warning in result.warnings)
        )

    def test_free_printer_pays_back_immediately(self):
        config = default_config(
            thermal_printer_price=0.0,
            thermal_maintenance_monthly=0.0,
        )
        result = calculate_label_cost(config)
        self.assertEqual(result.break_even_volume, 0)
        self.assertEqual(result.payback_months, 0.0)
        self.assertEqual(result.verdict, VERDICT_THERMAL)

    def test_payback_beyond_life_is_flagged(self):
        config = default_config(
            packages_per_month=150,
            thermal_printer_price=1_000.0,
            printer_life_months=10,
            thermal_maintenance_monthly=0.0,
            thermal_roll_price=0.0,
            labels_per_roll=1,
            a4_sticker_sheet_price=1.0,
            a4_ink_per_sheet=0.0,
            labels_per_a4_sheet=1,
            waste_pct=0.0,
        )
        result = calculate_label_cost(config)
        self.assertEqual(result.verdict, VERDICT_THERMAL)
        self.assertAlmostEqual(result.payback_months, 20.0)
        self.assertTrue(
            any("melebihi umur pakai" in warning for warning in result.warnings)
        )

    def test_high_waste_is_flagged(self):
        result = calculate_label_cost(default_config(waste_pct=15.0))
        self.assertTrue(
            any("Tingkat buang" in warning for warning in result.warnings)
        )

    def test_non_cheaper_volume_does_not_emit_break_even_warning(self):
        result = calculate_label_cost(
            default_config(thermal_roll_price=400_000.0, packages_per_month=10)
        )
        self.assertFalse(
            any("di bawah titik impas" in warning for warning in result.warnings)
        )


class ValidationTests(unittest.TestCase):
    def test_packages_bounds(self):
        for value in (0, -1, 1_000_001):
            with self.subTest(value=value):
                with self.assertRaises(ValueError):
                    calculate_label_cost(
                        default_config(packages_per_month=value)
                    )

    def test_integer_fields_reject_wrong_types(self):
        for field in (
            "packages_per_month",
            "printer_life_months",
            "labels_per_roll",
            "labels_per_a4_sheet",
        ):
            for value in (1.5, True, "24"):
                with self.subTest(field=field, value=value):
                    with self.assertRaises(ValueError):
                        validate_config(default_config(**{field: value}))

    def test_printer_life_bounds(self):
        for value in (0, -1, 121):
            with self.assertRaises(ValueError):
                validate_config(
                    default_config(printer_life_months=value)
                )

    def test_label_counts_bounds(self):
        for field in ("labels_per_roll", "labels_per_a4_sheet"):
            for value in (0, -1, 100_001):
                with self.assertRaises(ValueError):
                    validate_config(default_config(**{field: value}))

    def test_negative_cost_rejected(self):
        for field in (
            "thermal_printer_price",
            "thermal_maintenance_monthly",
            "thermal_roll_price",
            "a4_sticker_sheet_price",
            "a4_ink_per_sheet",
        ):
            with self.subTest(field=field):
                with self.assertRaises(ValueError):
                    validate_config(default_config(**{field: -1}))

    def test_non_finite_cost_rejected(self):
        for value in (float("nan"), float("inf"), float("-inf")):
            with self.assertRaises(ValueError):
                validate_config(
                    default_config(thermal_printer_price=value)
                )

    def test_huge_cost_rejected(self):
        with self.assertRaises(ValueError):
            validate_config(
                default_config(thermal_roll_price=10**12 + 1)
            )

    def test_waste_bounds(self):
        for value in (-0.1, 50.1, float("nan"), float("inf")):
            with self.assertRaises(ValueError):
                validate_config(default_config(waste_pct=value))

    def test_non_numeric_cost_rejected(self):
        with self.assertRaises(ValueError):
            validate_config(
                default_config(thermal_printer_price="550000")
            )

    def test_boundary_values_accepted(self):
        config = default_config(
            packages_per_month=1_000_000,
            thermal_printer_price=0.0,
            printer_life_months=120,
            thermal_maintenance_monthly=0.0,
            thermal_roll_price=0.0,
            labels_per_roll=1,
            a4_sticker_sheet_price=0.0,
            a4_ink_per_sheet=0.0,
            labels_per_a4_sheet=1,
            waste_pct=50.0,
        )
        result = calculate_label_cost(config)
        self.assertEqual(result.verdict, VERDICT_EVEN)
        self.assertEqual(result.break_even_volume, 0)


class FormattingTests(unittest.TestCase):
    def test_format_number(self):
        self.assertEqual(format_number(1_234_567), "1.234.567")
        self.assertEqual(format_number(2.829176, 2), "2,83")
        self.assertEqual(format_number(0), "0")

    def test_format_rupiah(self):
        self.assertEqual(format_rupiah(194_402.92), "Rp 194.403")
        self.assertEqual(format_rupiah(-1_000), "-Rp 1.000")
        self.assertEqual(format_rupiah(0.4), "Rp 0")

    def test_format_signed_rupiah(self):
        self.assertEqual(format_signed_rupiah(1_000), "+Rp 1.000")
        self.assertEqual(format_signed_rupiah(-1_000), "-Rp 1.000")
        self.assertEqual(format_signed_rupiah(0), "Rp 0")

    def test_format_pct(self):
        self.assertEqual(format_pct(3.0), "3,00%")
        self.assertEqual(format_pct(15.5), "15,50%")

    def test_classify_savings(self):
        self.assertEqual(classify_savings(1.0), VERDICT_THERMAL)
        self.assertEqual(classify_savings(-1.0), VERDICT_A4)
        self.assertEqual(classify_savings(EPSILON / 2), VERDICT_EVEN)


class OutputTests(unittest.TestCase):
    def setUp(self):
        self.result = calculate_label_cost(default_config())

    def test_text_output_has_sections(self):
        text = render_text(self.result)
        self.assertIn("Kalkulator Biaya Label Pengiriman", text)
        self.assertIn("Input:", text)
        self.assertIn("Biaya per label:", text)
        self.assertIn("Biaya bulanan (450 paket):", text)
        self.assertIn("Skenario volume:", text)
        self.assertIn("Rekomendasi:", text)
        self.assertIn("Termal lebih hemat", text)
        self.assertIn("66 paket per bulan", text)
        self.assertIn("2,83 bulan", text)

    def test_text_output_has_no_dash_characters(self):
        text = render_text(self.result)
        self.assertNotIn("\u2014", text)
        self.assertNotIn("\u2013", text)

    def test_text_output_for_a4_winner(self):
        result = calculate_label_cost(default_config(packages_per_month=30))
        text = render_text(result)
        self.assertIn("A4 lebih hemat", text)
        self.assertIn("di bawah titik impas", text)
        self.assertIn("tunda pembelian", text)

    def test_text_output_for_impossible_break_even(self):
        result = calculate_label_cost(
            default_config(thermal_roll_price=400_000.0)
        )
        text = render_text(result)
        self.assertIn("Tidak tercapai", text)
        self.assertIn("tidak akan impas", text)

    def test_text_output_for_even(self):
        config = default_config(
            packages_per_month=1,
            thermal_printer_price=100.0,
            printer_life_months=10,
            thermal_maintenance_monthly=0.0,
            thermal_roll_price=0.0,
            labels_per_roll=1,
            a4_sticker_sheet_price=10.0,
            a4_ink_per_sheet=0.0,
            labels_per_a4_sheet=1,
            waste_pct=0.0,
        )
        result = calculate_label_cost(config)
        text = render_text(result)
        self.assertIn("Status                                : Impas", text)
        self.assertIn("sama", text)

    def test_json_output_is_valid(self):
        payload = json.loads(build_json(self.result))
        self.assertEqual(payload["config"]["packages_per_month"], 450)
        self.assertEqual(payload["config"]["thermal_printer_price"], 550_000)
        self.assertEqual(payload["monthly"]["volume"], 450)
        self.assertEqual(payload["monthly"]["thermal"], 83_948)
        self.assertEqual(payload["monthly"]["a4"], 278_351)
        self.assertEqual(payload["monthly"]["savings"], 194_403)
        self.assertEqual(payload["monthly"]["annual_savings"], 2_332_835)
        self.assertEqual(payload["break_even"]["volume_per_month"], 66)
        self.assertAlmostEqual(
            payload["break_even"]["payback_months"], 2.829176, places=5
        )
        self.assertEqual(payload["verdict"], VERDICT_THERMAL)
        self.assertEqual(payload["warnings"], [])
        self.assertEqual(len(payload["scenarios"]), 5)
        self.assertEqual(payload["scenarios"][0]["verdict"], "a4")
        self.assertEqual(payload["scenarios"][1]["verdict"], "termal")

    def test_json_output_without_break_even_uses_null(self):
        result = calculate_label_cost(
            default_config(thermal_roll_price=400_000.0)
        )
        payload = json.loads(build_json(result))
        self.assertIsNone(payload["break_even"]["volume_per_month"])
        self.assertIsNone(payload["break_even"]["payback_months"])
        self.assertEqual(payload["verdict"], VERDICT_A4)

    def test_csv_output_has_summary_and_scenarios(self):
        text = build_csv(self.result)
        lines = text.strip().splitlines()
        self.assertEqual(len(lines), 9)
        self.assertEqual(
            lines[0],
            "baris,paket_per_bulan,biaya_termal,biaya_a4,selisih,pemenang",
        )
        self.assertTrue(lines[1].startswith("per_label,450,186.55,618.56"))
        self.assertTrue(lines[2].startswith("bulanan,450,83947.59,278350.52"))
        self.assertTrue(lines[3].startswith("tahunan,5400,"))
        self.assertEqual(lines[4].split(",")[1], "50")
        self.assertEqual(lines[4].split(",")[5], "a4")
        self.assertEqual(lines[5].split(",")[5], "termal")

    def test_csv_output_uses_dot_decimals(self):
        text = build_csv(self.result)
        self.assertIn("186.55,618.56", text)
        self.assertNotIn("186,55", text)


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
        self.assertIn("Kalkulator Biaya Label Pengiriman", stdout.getvalue())

    def test_json_flag(self):
        stdout = io.StringIO()
        with redirect_stdout(stdout):
            code = main(["--json"])
        self.assertEqual(code, 0)
        payload = json.loads(stdout.getvalue())
        self.assertEqual(payload["verdict"], VERDICT_THERMAL)

    def test_csv_flag(self):
        stdout = io.StringIO()
        with redirect_stdout(stdout):
            code = main(["--csv"])
        self.assertEqual(code, 0)
        self.assertIn("skenario,1000", stdout.getvalue())

    def test_custom_flags(self):
        stdout = io.StringIO()
        with redirect_stdout(stdout):
            code = main(
                [
                    "--paket-per-bulan",
                    "30",
                    "--tingkat-buang-persen",
                    "0",
                    "--json",
                ]
            )
        self.assertEqual(code, 0)
        payload = json.loads(stdout.getvalue())
        self.assertEqual(payload["config"]["packages_per_month"], 30)
        self.assertEqual(payload["config"]["waste_pct"], 0.0)
        self.assertEqual(payload["verdict"], VERDICT_A4)

    def test_invalid_volume_exits_two(self):
        code, _, stderr = self.run_cli(["--paket-per-bulan", "0"])
        self.assertEqual(code, 2)
        self.assertIn("Paket per bulan", stderr)

    def test_negative_cost_exits_two(self):
        code, _, stderr = self.run_cli(["--harga-roll-label", "-1"])
        self.assertEqual(code, 2)
        self.assertIn("Harga roll label termal", stderr)

    def test_non_finite_cost_exits_two(self):
        code, _, stderr = self.run_cli(
            ["--harga-printer-termal", "nan"]
        )
        self.assertEqual(code, 2)
        self.assertIn("Harga printer termal", stderr)

    def test_non_integer_volume_exits_two(self):
        code, _, _ = self.run_cli(["--paket-per-bulan", "dua"])
        self.assertEqual(code, 2)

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
        self.assertIn("--harga-printer-termal", stdout.getvalue())


if __name__ == "__main__":
    unittest.main()
