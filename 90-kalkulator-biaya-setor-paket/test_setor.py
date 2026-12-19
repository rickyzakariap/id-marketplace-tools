"""Tests for the drop-off versus pickup cost calculator."""

import io
import json
import unittest
from contextlib import redirect_stderr, redirect_stdout
from dataclasses import replace

from main import main
from report import build_csv, build_json, render_text
from setor import (
    SCENARIO_HOURLY_VALUES,
    SetorConfig,
    calculate_setor,
    format_decimal_id,
    format_rupiah,
    format_signed_rupiah,
    status_for_savings,
)

EM_DASH = "\u2014"
EN_DASH = "\u2013"


def default_config(**overrides) -> SetorConfig:
    base = SetorConfig(
        packages_per_month=300,
        trips_per_week=3.0,
        distance_km=12.0,
        consumption_km_per_liter=40.0,
        fuel_price=10_000,
        parking_per_trip=2_000,
        toll_per_trip=0,
        minutes_per_trip=45.0,
        hourly_value=15_000,
        other_per_trip=0,
        pickup_per_package=1_500,
        pickup_per_pickup=0,
    )
    return replace(base, **overrides)


def balanced_config(**overrides) -> SetorConfig:
    base = default_config(
        packages_per_month=130,
        distance_km=0.0,
        parking_per_trip=0,
        toll_per_trip=0,
        minutes_per_trip=60.0,
        hourly_value=1_000,
        other_per_trip=0,
        pickup_per_package=100,
        pickup_per_pickup=0,
    )
    return replace(base, **overrides)


class DefaultCalculationTests(unittest.TestCase):
    def test_default_totals(self):
        result = calculate_setor(default_config())
        self.assertAlmostEqual(result.monthly_trips, 13.0)
        self.assertAlmostEqual(result.packages_per_trip, 300 / 13)
        self.assertEqual(result.fuel_per_trip, 3_000)
        self.assertEqual(result.fixed_per_trip, 2_000)
        self.assertEqual(result.time_cost_per_trip, 11_250)
        self.assertEqual(result.dropoff_per_trip, 16_250)
        self.assertEqual(result.dropoff_monthly, 211_250)
        self.assertEqual(result.dropoff_per_package, 704)
        self.assertEqual(result.pickup_package_monthly, 450_000)
        self.assertEqual(result.pickup_visit_monthly, 0)
        self.assertEqual(result.pickup_monthly, 450_000)
        self.assertEqual(result.pickup_per_package, 1_500)
        self.assertAlmostEqual(result.time_hours_monthly, 9.75)
        self.assertEqual(result.savings_monthly, 238_750)
        self.assertEqual(result.savings_yearly, 2_865_000)
        self.assertEqual(result.status, "Setor sendiri")

    def test_default_break_even(self):
        result = calculate_setor(default_config())
        self.assertEqual(result.max_pickup_per_package, 704)
        self.assertEqual(result.max_hourly_value, 39_487)
        self.assertEqual(result.min_packages_for_dropoff, 141)

    def test_default_scenarios(self):
        result = calculate_setor(default_config())
        self.assertEqual(
            [row.hourly_value for row in result.scenarios],
            list(SCENARIO_HOURLY_VALUES),
        )
        self.assertEqual(
            [row.is_actual for row in result.scenarios],
            [False, False, False, True, False, False],
        )
        zero_row = result.scenarios[0]
        self.assertEqual(zero_row.dropoff_monthly, 65_000)
        self.assertEqual(zero_row.savings_monthly, 385_000)
        self.assertEqual(zero_row.status, "Setor sendiri")
        actual_row = result.scenarios[3]
        self.assertEqual(actual_row.dropoff_monthly, 211_250)
        self.assertEqual(actual_row.savings_monthly, 238_750)
        self.assertEqual(actual_row.dropoff_per_package, 704)
        high_row = result.scenarios[-1]
        self.assertEqual(high_row.dropoff_monthly, 455_000)
        self.assertEqual(high_row.savings_monthly, -5_000)
        self.assertEqual(high_row.status, "Pickup")

    def test_default_recommendation_and_warning(self):
        result = calculate_setor(default_config())
        self.assertIn("Setor sendiri diperkirakan lebih murah", result.recommendation)
        self.assertIn("Rp 39.487", result.recommendation)
        self.assertIn("141 paket", result.recommendation)
        self.assertEqual(len(result.warnings), 1)
        self.assertIn("--biaya-pickup-per-penjemputan", result.warnings[0])
        for text in [result.recommendation, *result.warnings]:
            self.assertNotIn(EM_DASH, text)
            self.assertNotIn(EN_DASH, text)


class ScenarioAndBreakEvenTests(unittest.TestCase):
    def test_pickup_visit_fee_changes_break_even(self):
        config = default_config(pickup_per_pickup=10_000)
        result = calculate_setor(config)
        self.assertEqual(result.pickup_visit_monthly, 130_000)
        self.assertEqual(result.pickup_monthly, 580_000)
        self.assertEqual(result.pickup_per_package, 1_933)
        self.assertEqual(result.savings_monthly, 368_750)
        self.assertEqual(result.max_pickup_per_package, 270)
        self.assertEqual(result.min_packages_for_dropoff, 55)

    def test_custom_hourly_value_is_added_to_scenarios(self):
        config = default_config(hourly_value=20_000)
        result = calculate_setor(config)
        self.assertEqual(
            [row.hourly_value for row in result.scenarios],
            [0, 5_000, 10_000, 15_000, 20_000, 25_000, 40_000],
        )
        actual_rows = [row for row in result.scenarios if row.is_actual]
        self.assertEqual(len(actual_rows), 1)
        self.assertEqual(actual_rows[0].hourly_value, 20_000)
        self.assertEqual(actual_rows[0].dropoff_monthly, 260_000)
        self.assertEqual(actual_rows[0].savings_monthly, 190_000)
        row_15000 = [
            row for row in result.scenarios if row.hourly_value == 15_000
        ][0]
        self.assertFalse(row_15000.is_actual)

    def test_exact_balance(self):
        result = calculate_setor(balanced_config())
        self.assertEqual(result.dropoff_monthly, 13_000)
        self.assertEqual(result.pickup_monthly, 13_000)
        self.assertEqual(result.savings_monthly, 0)
        self.assertEqual(result.status, "Seimbang")
        self.assertEqual(result.max_pickup_per_package, 100)
        self.assertEqual(result.max_hourly_value, 1_000)
        self.assertEqual(result.min_packages_for_dropoff, 130)
        self.assertEqual(result.savings_yearly, 0)
        self.assertIn("sama setelah pembulatan", result.recommendation)

    def test_high_time_value_flips_to_pickup(self):
        result = calculate_setor(default_config(hourly_value=40_000))
        self.assertEqual(result.status, "Pickup")
        self.assertEqual(result.savings_monthly, -5_000)
        self.assertEqual(result.savings_yearly, -60_000)
        self.assertIn("Pickup diperkirakan lebih murah Rp 5.000", result.recommendation)

    def test_zero_hourly_value_keeps_max_break_even(self):
        result = calculate_setor(default_config(hourly_value=0))
        self.assertEqual(result.status, "Setor sendiri")
        self.assertEqual(result.dropoff_monthly, 65_000)
        self.assertEqual(result.savings_monthly, 385_000)
        self.assertEqual(result.max_hourly_value, 39_487)
        self.assertTrue(any("Nilai waktu dihitung Rp 0" in w for w in result.warnings))

    def test_zero_minutes_removes_time_sensitivity(self):
        result = calculate_setor(default_config(minutes_per_trip=0.0))
        self.assertEqual(result.time_cost_per_trip, 0)
        self.assertEqual(result.dropoff_monthly, 65_000)
        self.assertIsNone(result.max_hourly_value)
        self.assertTrue(any("Waktu per setoran 0 menit" in w for w in result.warnings))
        self.assertIn("Waktu per setoran 0 menit", result.recommendation)
        self.assertTrue(all(row.status == "Setor sendiri"
                            for row in result.scenarios))

    def test_visit_fee_above_dropoff_cost(self):
        config = default_config(pickup_per_pickup=20_000,
                                pickup_per_package=1_000)
        result = calculate_setor(config)
        self.assertEqual(result.dropoff_monthly, 211_250)
        self.assertEqual(result.pickup_monthly, 560_000)
        self.assertEqual(result.status, "Setor sendiri")
        self.assertIsNone(result.max_pickup_per_package)
        self.assertEqual(result.min_packages_for_dropoff, 0)
        self.assertTrue(any("Biaya per penjemputan saja" in w
                            for w in result.warnings))
        self.assertIn("sudah setara atau lebih murah", result.recommendation)

    def test_free_pickup(self):
        config = default_config(pickup_per_package=0, pickup_per_pickup=0)
        result = calculate_setor(config)
        self.assertEqual(result.pickup_monthly, 0)
        self.assertEqual(result.savings_monthly, -211_250)
        self.assertEqual(result.status, "Pickup")
        self.assertEqual(result.max_pickup_per_package, 704)
        self.assertIsNone(result.max_hourly_value)
        self.assertIsNone(result.min_packages_for_dropoff)
        self.assertTrue(any("Pickup dihitung gratis" in w
                            for w in result.warnings))
        self.assertTrue(any("Tidak ada ambang" in w
                            for w in result.warnings))

    def test_zero_package_fee_with_expensive_visit(self):
        config = default_config(pickup_per_package=0,
                                pickup_per_pickup=20_000)
        result = calculate_setor(config)
        self.assertEqual(result.pickup_monthly, 260_000)
        self.assertEqual(result.status, "Setor sendiri")
        self.assertEqual(result.min_packages_for_dropoff, 0)
        self.assertIsNone(result.max_pickup_per_package)


class WarningTests(unittest.TestCase):
    def test_low_packages_per_trip_warning(self):
        result = calculate_setor(default_config(packages_per_month=10))
        self.assertTrue(any("paket per setoran" in w for w in result.warnings))

    def test_zero_dropoff_cost_warning(self):
        config = default_config(
            distance_km=0.0, parking_per_trip=0, toll_per_trip=0,
            minutes_per_trip=0.0, hourly_value=0, other_per_trip=0,
        )
        result = calculate_setor(config)
        self.assertEqual(result.dropoff_monthly, 0)
        self.assertTrue(any("Rp 0 per setoran" in w for w in result.warnings))

    def test_free_pickup_warnings(self):
        result = calculate_setor(
            default_config(pickup_per_package=0, pickup_per_pickup=0)
        )
        self.assertTrue(any("gratis" in w for w in result.warnings))

    def test_high_visit_fee_warning(self):
        result = calculate_setor(default_config(pickup_per_pickup=20_000))
        self.assertTrue(any("Biaya per penjemputan saja" in w
                            for w in result.warnings))

    def test_no_short_time_warning_when_minutes_zero_and_hourly_zero(self):
        result = calculate_setor(
            default_config(minutes_per_trip=0.0, hourly_value=0)
        )
        self.assertFalse(any("Waktu per setoran 0 menit" in w
                             for w in result.warnings))


class ValidationTests(unittest.TestCase):
    def assert_invalid(self, overrides):
        with self.assertRaises(ValueError):
            calculate_setor(default_config(**overrides))

    def test_invalid_packages(self):
        for value in [0, -1, 1_000_001]:
            with self.subTest(packages_per_month=value):
                self.assert_invalid({"packages_per_month": value})

    def test_invalid_trips_per_week(self):
        for value in [0.24, 21.01, float("nan"), float("inf"),
                      float("-inf")]:
            with self.subTest(trips_per_week=value):
                self.assert_invalid({"trips_per_week": value})

    def test_invalid_distance(self):
        for value in [-0.1, 1000.1, float("nan"), float("inf")]:
            with self.subTest(distance_km=value):
                self.assert_invalid({"distance_km": value})

    def test_invalid_consumption(self):
        for value in [0.0, 0.5, 200.1, float("nan"), float("inf")]:
            with self.subTest(consumption=value):
                self.assert_invalid({"consumption_km_per_liter": value})

    def test_invalid_fuel_price(self):
        for value in [-1, 1_000_001]:
            with self.subTest(fuel_price=value):
                self.assert_invalid({"fuel_price": value})

    def test_invalid_parking(self):
        for value in [-1, 1_000_001]:
            with self.subTest(parking_per_trip=value):
                self.assert_invalid({"parking_per_trip": value})

    def test_invalid_toll(self):
        for value in [-1, 10_000_001]:
            with self.subTest(toll_per_trip=value):
                self.assert_invalid({"toll_per_trip": value})

    def test_invalid_minutes(self):
        for value in [-0.1, 1440.1, float("nan"), float("inf")]:
            with self.subTest(minutes_per_trip=value):
                self.assert_invalid({"minutes_per_trip": value})

    def test_invalid_hourly_value(self):
        for value in [-1, 10_000_001]:
            with self.subTest(hourly_value=value):
                self.assert_invalid({"hourly_value": value})

    def test_invalid_other_cost(self):
        for value in [-1, 10_000_001]:
            with self.subTest(other_per_trip=value):
                self.assert_invalid({"other_per_trip": value})

    def test_invalid_pickup_fees(self):
        self.assert_invalid({"pickup_per_package": -1})
        self.assert_invalid({"pickup_per_package": 1_000_001})
        self.assert_invalid({"pickup_per_pickup": -1})
        self.assert_invalid({"pickup_per_pickup": 10_000_001})

    def test_minimum_boundaries_are_valid(self):
        config = SetorConfig(
            packages_per_month=1, trips_per_week=0.25, distance_km=0.0,
            consumption_km_per_liter=1.0, fuel_price=0, parking_per_trip=0,
            toll_per_trip=0, minutes_per_trip=0.0, hourly_value=0,
            other_per_trip=0, pickup_per_package=0, pickup_per_pickup=0,
        )
        result = calculate_setor(config)
        self.assertEqual(result.dropoff_monthly, 0)
        self.assertEqual(result.pickup_monthly, 0)
        self.assertEqual(result.status, "Seimbang")

    def test_maximum_boundaries_are_valid(self):
        config = SetorConfig(
            packages_per_month=1_000_000, trips_per_week=21.0,
            distance_km=1000.0, consumption_km_per_liter=200.0,
            fuel_price=1_000_000, parking_per_trip=1_000_000,
            toll_per_trip=10_000_000, minutes_per_trip=1440.0,
            hourly_value=10_000_000, other_per_trip=10_000_000,
            pickup_per_package=1_000_000, pickup_per_pickup=10_000_000,
        )
        result = calculate_setor(config)
        self.assertGreater(result.dropoff_monthly, 0)
        self.assertGreater(result.pickup_monthly, 0)


class FormatAndStatusTests(unittest.TestCase):
    def test_format_rupiah(self):
        self.assertEqual(format_rupiah(0), "Rp 0")
        self.assertEqual(format_rupiah(1_250_000), "Rp 1.250.000")
        self.assertEqual(format_rupiah(-1_500), "-Rp 1.500")

    def test_format_signed_rupiah(self):
        self.assertEqual(format_signed_rupiah(238_750), "+Rp 238.750")
        self.assertEqual(format_signed_rupiah(-5_000), "-Rp 5.000")
        self.assertEqual(format_signed_rupiah(0), "Rp 0")

    def test_format_decimal_id(self):
        self.assertEqual(format_decimal_id(13.0), "13,00")
        self.assertEqual(format_decimal_id(1234.5), "1.234,50")
        self.assertEqual(format_decimal_id(141, 0), "141")

    def test_status_for_savings(self):
        self.assertEqual(status_for_savings(1), "Setor sendiri")
        self.assertEqual(status_for_savings(0), "Seimbang")
        self.assertEqual(status_for_savings(-1), "Pickup")


class ReportTests(unittest.TestCase):
    def test_text_output(self):
        text = render_text(calculate_setor(default_config()))
        self.assertIn("Kalkulator Biaya Setor Paket", text)
        self.assertIn("Biaya setor sendiri:", text)
        self.assertIn("Rp 211.250", text)
        self.assertIn("Rp 450.000", text)
        self.assertIn("Rp 39.487", text)
        self.assertIn("Skenario nilai waktu:", text)
        self.assertIn("Rp 15.000 *", text)
        self.assertIn("Rekomendasi:", text)
        self.assertIn("Catatan:", text)
        self.assertIn("--biaya-pickup-per-penjemputan", text)
        self.assertNotIn(EM_DASH, text)
        self.assertNotIn(EN_DASH, text)

    def test_text_output_without_time_and_package_threshold(self):
        config = default_config(pickup_per_package=0, pickup_per_pickup=0)
        text = render_text(calculate_setor(config))
        self.assertIn("Tidak tercapai", text)
        self.assertIn("Tidak ada ambang", text)
        self.assertIn("Pickup diperkirakan lebih murah", text)

    def test_text_output_without_max_pickup(self):
        config = default_config(pickup_per_pickup=20_000,
                                pickup_per_package=1_000)
        text = render_text(calculate_setor(config))
        self.assertIn("Tidak tercapai", text)
        self.assertIn("0 paket per bulan", text)

    def test_text_output_for_balanced_config(self):
        text = render_text(calculate_setor(balanced_config()))
        self.assertIn("Seimbang", text)
        self.assertIn("sama setelah pembulatan", text)

    def test_json_output(self):
        text = build_json(calculate_setor(default_config()))
        payload = json.loads(text)
        self.assertEqual(payload["config"]["packages_per_month"], 300)
        self.assertEqual(payload["summary"]["dropoff_monthly"], 211_250)
        self.assertEqual(payload["summary"]["pickup_monthly"], 450_000)
        self.assertEqual(payload["summary"]["savings_yearly"], 2_865_000)
        self.assertEqual(payload["break_even"]["max_pickup_per_package"], 704)
        self.assertEqual(payload["break_even"]["max_hourly_value"], 39_487)
        self.assertEqual(
            payload["break_even"]["min_packages_for_dropoff"], 141
        )
        self.assertEqual(payload["status"], "Setor sendiri")
        self.assertEqual(len(payload["scenarios"]), 6)
        self.assertTrue(payload["scenarios"][3]["is_actual"])
        self.assertEqual(payload["scenarios"][-1]["status"], "Pickup")
        self.assertEqual(len(payload["warnings"]), 1)
        self.assertNotIn(EM_DASH, text)
        self.assertNotIn(EN_DASH, text)

    def test_csv_output(self):
        text = build_csv(calculate_setor(default_config()))
        lines = text.splitlines()
        self.assertEqual(len(lines), 7)
        self.assertTrue(lines[0].startswith(
            "jenis,nilai_waktu_per_jam,setoran_per_bulan,paket_per_setoran,"
        ))
        self.assertEqual(
            lines[1],
            "skenario_0,0,13.00,23.08,65000,450000,385000,217,1500,"
            "Setor sendiri",
        )
        self.assertTrue(lines[4].startswith(
            "aktual,15000,13.00,23.08,211250,450000,238750,704,1500,"
        ))
        self.assertEqual(
            lines[-1],
            "skenario_40000,40000,13.00,23.08,455000,450000,-5000,1517,"
            "1500,Pickup",
        )
        self.assertNotIn(EM_DASH, text)
        self.assertNotIn(EN_DASH, text)

    def test_csv_marks_custom_actual_value(self):
        result = calculate_setor(default_config(hourly_value=20_000))
        lines = build_csv(result).splitlines()
        self.assertEqual(len(lines), 8)
        self.assertTrue(any(line.startswith("aktual,20000,")
                            for line in lines))
        self.assertEqual(
            sum(1 for line in lines if line.startswith("aktual,")), 1
        )


class CliTests(unittest.TestCase):
    def run_cli(self, argv):
        stdout = io.StringIO()
        stderr = io.StringIO()
        with redirect_stdout(stdout), redirect_stderr(stderr):
            code = main(argv)
        return code, stdout.getvalue(), stderr.getvalue()

    def run_cli_exit(self, argv):
        stdout = io.StringIO()
        stderr = io.StringIO()
        with redirect_stdout(stdout), redirect_stderr(stderr):
            with self.assertRaises(SystemExit) as context:
                main(argv)
        return context.exception.code, stdout.getvalue(), stderr.getvalue()

    def test_default_command(self):
        code, output, error = self.run_cli([])
        self.assertEqual(code, 0)
        self.assertEqual(error, "")
        self.assertIn("Kalkulator Biaya Setor Paket", output)
        self.assertIn("+Rp 238.750", output)

    def test_json_flag(self):
        code, output, error = self.run_cli(["--json"])
        self.assertEqual(code, 0)
        self.assertEqual(error, "")
        payload = json.loads(output)
        self.assertEqual(payload["summary"]["dropoff_monthly"], 211_250)

    def test_csv_flag(self):
        code, output, error = self.run_cli(["--csv"])
        self.assertEqual(code, 0)
        self.assertEqual(error, "")
        self.assertEqual(len(output.splitlines()), 7)
        self.assertTrue(output.startswith("jenis,nilai_waktu_per_jam,"))

    def test_custom_flags_for_balanced_result(self):
        code, output, error = self.run_cli([
            "--paket-per-bulan", "130",
            "--jarak-pulang-pergi-km", "0",
            "--parkir-per-setor", "0",
            "--waktu-per-setor-menit", "60",
            "--nilai-waktu-per-jam", "1000",
            "--biaya-pickup-per-paket", "100",
            "--json",
        ])
        self.assertEqual(code, 0)
        self.assertEqual(error, "")
        payload = json.loads(output)
        self.assertEqual(payload["status"], "Seimbang")
        self.assertEqual(payload["summary"]["dropoff_monthly"], 13_000)
        self.assertEqual(payload["summary"]["pickup_monthly"], 13_000)

    def test_all_custom_flags_are_mapped(self):
        code, output, error = self.run_cli([
            "--paket-per-bulan", "200",
            "--setoran-per-minggu", "2",
            "--jarak-pulang-pergi-km", "10",
            "--konsumsi-km-per-liter", "50",
            "--harga-bbm", "8000",
            "--parkir-per-setor", "1000",
            "--tol-per-setor", "2000",
            "--waktu-per-setor-menit", "30",
            "--nilai-waktu-per-jam", "10000",
            "--biaya-lain-per-setor", "500",
            "--biaya-pickup-per-paket", "1200",
            "--biaya-pickup-per-penjemputan", "3000",
            "--json",
        ])
        self.assertEqual(code, 0)
        payload = json.loads(output)
        config = payload["config"]
        self.assertEqual(config["packages_per_month"], 200)
        self.assertEqual(config["trips_per_week"], 2.0)
        self.assertEqual(config["distance_km"], 10.0)
        self.assertEqual(config["consumption_km_per_liter"], 50.0)
        self.assertEqual(config["fuel_price"], 8000)
        self.assertEqual(config["parking_per_trip"], 1000)
        self.assertEqual(config["toll_per_trip"], 2000)
        self.assertEqual(config["minutes_per_trip"], 30.0)
        self.assertEqual(config["hourly_value"], 10000)
        self.assertEqual(config["other_per_trip"], 500)
        self.assertEqual(config["pickup_per_package"], 1200)
        self.assertEqual(config["pickup_per_pickup"], 3000)
        self.assertEqual(payload["summary"]["fuel_per_trip"], 1600)
        self.assertEqual(payload["summary"]["time_cost_per_trip"], 5000)
        self.assertEqual(payload["summary"]["dropoff_per_trip"], 10_100)
        self.assertEqual(payload["summary"]["dropoff_monthly"], 87_533)
        self.assertEqual(payload["summary"]["pickup_monthly"], 266_000)

    def test_invalid_input_exits_with_two(self):
        code, _, error = self.run_cli_exit(["--paket-per-bulan", "0"])
        self.assertEqual(code, 2)
        self.assertIn("Paket per bulan minimal 1.", error)

    def test_non_finite_input_exits_with_two(self):
        code, _, error = self.run_cli_exit(["--setoran-per-minggu", "nan"])
        self.assertEqual(code, 2)
        self.assertIn("Setoran per minggu harus angka yang valid.", error)

    def test_mutually_exclusive_output_flags(self):
        code, _, error = self.run_cli_exit(["--json", "--csv"])
        self.assertEqual(code, 2)
        self.assertIn("not allowed with argument", error)

    def test_invalid_type_exits_with_two(self):
        code, _, error = self.run_cli_exit(["--paket-per-bulan", "abc"])
        self.assertEqual(code, 2)
        self.assertIn("error:", error)

    def test_help_exits_zero(self):
        code, output, error = self.run_cli_exit(["--help"])
        self.assertEqual(code, 0)
        self.assertEqual(error, "")
        self.assertIn("usage:", output)
        self.assertIn("--paket-per-bulan", output)

    def test_all_output_modes_have_no_dashes(self):
        for argv in [[], ["--json"], ["--csv"]]:
            with self.subTest(argv=argv):
                code, output, _ = self.run_cli(argv)
                self.assertEqual(code, 0)
                self.assertNotIn(EM_DASH, output)
                self.assertNotIn(EN_DASH, output)


if __name__ == "__main__":
    unittest.main()

