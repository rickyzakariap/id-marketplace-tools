"""Tests for the marketplace balance withdrawal cost calculator."""

import io
import json
import unittest
from contextlib import redirect_stderr, redirect_stdout
from dataclasses import replace

from main import main
from pencairan import (
    WithdrawalConfig,
    calculate_withdrawal,
    format_pct,
    format_rupiah,
    status_for,
)
from report import build_csv, build_json, render_text


def default_config(**overrides) -> WithdrawalConfig:
    base = WithdrawalConfig(
        monthly_balance=45_000_000,
        withdrawals_per_month=4,
        fixed_fee=2_500,
        bank_fee=6_500,
        percent_fee=0.0,
        target_fee_pct=0.5,
    )
    return replace(base, **overrides)


class DefaultCalculationTests(unittest.TestCase):
    def test_default_values(self):
        result = calculate_withdrawal(default_config())
        self.assertEqual(result.amount_per_withdrawal, 11_250_000)
        self.assertEqual(result.fee_per_withdrawal, 9_000)
        self.assertEqual(result.net_per_withdrawal, 11_241_000)
        self.assertAlmostEqual(result.effective_pct, 0.08)
        self.assertEqual(result.monthly_fee, 36_000)
        self.assertEqual(result.monthly_net, 44_964_000)
        self.assertEqual(result.annual_fee, 432_000)
        self.assertEqual(result.annual_net, 539_568_000)
        self.assertEqual(result.target_monthly_fee, 225_000)
        self.assertEqual(result.monthly_headroom, 189_000)
        self.assertEqual(result.status, "Aman")

    def test_percentage_fee(self):
        config = default_config(
            fixed_fee=0, bank_fee=0, percent_fee=0.5, target_fee_pct=1.0
        )
        result = calculate_withdrawal(config)
        self.assertEqual(result.amount_per_withdrawal, 11_250_000)
        self.assertEqual(result.percent_fee_amount, 56_250)
        self.assertEqual(result.fee_per_withdrawal, 56_250)
        self.assertEqual(result.net_per_withdrawal, 11_193_750)
        self.assertEqual(result.monthly_fee, 225_000)
        self.assertAlmostEqual(result.monthly_effective_pct, 0.5)

    def test_schedule_table(self):
        result = calculate_withdrawal(default_config())
        self.assertEqual(len(result.schedules), 5)
        self.assertEqual(
            [row.label for row in result.schedules],
            ["Bulanan", "Dua mingguan", "Mingguan",
             "Dua kali seminggu", "Harian"],
        )
        daily = result.schedules[-1]
        self.assertEqual(daily.frequency, 30)
        self.assertEqual(daily.monthly_fee, 270_000)
        self.assertFalse(daily.meets_target)
        self.assertEqual(daily.status, "Di atas target")

    def test_exact_target_boundary_is_safe(self):
        config = default_config(
            monthly_balance=1_800_000,
            withdrawals_per_month=1,
            fixed_fee=9_000,
            bank_fee=0,
            target_fee_pct=0.5,
        )
        result = calculate_withdrawal(config)
        self.assertAlmostEqual(result.effective_pct, 0.5)
        self.assertEqual(result.status, "Aman")
        self.assertTrue(result.schedules[0].meets_target)


class MinimumWithdrawalTests(unittest.TestCase):
    def test_minimum_is_rounded_up_to_thousand(self):
        config = default_config(
            monthly_balance=10_000_000,
            fixed_fee=5_500,
            bank_fee=0,
            percent_fee=0.0,
            target_fee_pct=0.3,
        )
        result = calculate_withdrawal(config)
        self.assertEqual(result.minimum_withdrawal, 1_834_000)

    def test_minimum_keeps_fee_under_target(self):
        config = default_config(
            fixed_fee=5_500,
            bank_fee=0,
            percent_fee=0.0,
            target_fee_pct=0.3,
        )
        minimum = calculate_withdrawal(config).minimum_withdrawal
        self.assertIsNotNone(minimum)
        self.assertLessEqual(5_500, minimum * 0.003 + 1e-9)
        self.assertGreater(5_500, (minimum - 1_000) * 0.003)

    def test_no_fixed_fee_means_no_minimum(self):
        config = default_config(fixed_fee=0, bank_fee=0)
        result = calculate_withdrawal(config)
        self.assertEqual(result.minimum_withdrawal, 0)
        self.assertIsNone(result.maximum_withdrawals)

    def test_percentage_above_target_has_no_minimum(self):
        config = default_config(
            fixed_fee=1_000, bank_fee=0, percent_fee=1.0,
            target_fee_pct=0.5,
        )
        result = calculate_withdrawal(config)
        self.assertIsNone(result.minimum_withdrawal)
        self.assertEqual(result.maximum_withdrawals, 0)
        self.assertIsNone(result.recommended_frequency)
        self.assertEqual(result.status, "Mahal")

    def test_maximum_withdrawals(self):
        result = calculate_withdrawal(default_config())
        self.assertEqual(result.minimum_withdrawal, 1_800_000)
        self.assertEqual(result.maximum_withdrawals, 25)

    def test_balance_below_minimum(self):
        config = default_config(
            monthly_balance=1_000_000,
            withdrawals_per_month=2,
            fixed_fee=10_000,
            bank_fee=0,
        )
        result = calculate_withdrawal(config)
        self.assertEqual(result.minimum_withdrawal, 2_000_000)
        self.assertEqual(result.maximum_withdrawals, 0)
        self.assertIsNone(result.recommended_frequency)
        self.assertTrue(any(
            "di bawah nominal minimum" in warning
            for warning in result.warnings
        ))


class RecommendationTests(unittest.TestCase):
    def test_keeps_current_schedule_when_safe(self):
        result = calculate_withdrawal(default_config())
        self.assertEqual(result.recommended_frequency, 4)
        self.assertEqual(result.recommended_label, "Sesuai sekarang")
        self.assertEqual(result.monthly_difference, 0)

    def test_drops_frequency_when_current_is_expensive(self):
        config = default_config(
            monthly_balance=2_000_000,
            withdrawals_per_month=4,
            fixed_fee=10_000,
            bank_fee=0,
        )
        result = calculate_withdrawal(config)
        self.assertEqual(result.status, "Mahal")
        self.assertEqual(result.recommended_frequency, 1)
        self.assertEqual(result.recommended_label, "Bulanan")
        self.assertEqual(result.monthly_difference, 30_000)
        self.assertEqual(result.annual_difference, 360_000)
        self.assertTrue(any(
            "Turunkan frekuensi" in warning for warning in result.warnings
        ))

    def test_no_safe_schedule(self):
        config = default_config(
            monthly_balance=500_000,
            withdrawals_per_month=1,
            fixed_fee=10_000,
            bank_fee=0,
            target_fee_pct=0.5,
        )
        result = calculate_withdrawal(config)
        self.assertIsNone(result.recommended_frequency)
        self.assertTrue(any(
            "Tidak ada jadwal" in warning for warning in result.warnings
        ))

    def test_zero_fee_schedule(self):
        config = default_config(fixed_fee=0, bank_fee=0, percent_fee=0.0)
        result = calculate_withdrawal(config)
        self.assertEqual(result.status, "Aman")
        self.assertEqual(result.monthly_fee, 0)
        self.assertTrue(any(
            "Tidak ada biaya tetap" in warning for warning in result.warnings
        ))

    def test_zero_target_with_fixed_fee_is_unreachable(self):
        config = default_config(target_fee_pct=0.0)
        result = calculate_withdrawal(config)
        self.assertIsNone(result.minimum_withdrawal)
        self.assertIsNone(result.recommended_frequency)
        self.assertTrue(any(
            "Target 0 persen" in warning for warning in result.warnings
        ))


class StatusTests(unittest.TestCase):
    def test_status_thresholds(self):
        self.assertEqual(status_for(0.5, 0.5), "Aman")
        self.assertEqual(status_for(0.6, 0.5), "Di atas target")
        self.assertEqual(status_for(1.0, 0.5), "Di atas target")
        self.assertEqual(status_for(1.1, 0.5), "Mahal")
        self.assertEqual(status_for(0.0, 0.0), "Aman")
        self.assertEqual(status_for(0.1, 0.0), "Mahal")


class ValidationTests(unittest.TestCase):
    def assert_invalid(self, **overrides):
        with self.assertRaises(ValueError):
            calculate_withdrawal(default_config(**overrides))

    def test_zero_balance_is_invalid(self):
        self.assert_invalid(monthly_balance=0)

    def test_negative_balance_is_invalid(self):
        self.assert_invalid(monthly_balance=-1)

    def test_balance_too_large_is_invalid(self):
        self.assert_invalid(monthly_balance=10**12 + 1)

    def test_zero_frequency_is_invalid(self):
        self.assert_invalid(withdrawals_per_month=0)

    def test_frequency_above_limit_is_invalid(self):
        self.assert_invalid(withdrawals_per_month=101)

    def test_negative_fixed_fee_is_invalid(self):
        self.assert_invalid(fixed_fee=-1)

    def test_negative_bank_fee_is_invalid(self):
        self.assert_invalid(bank_fee=-1)

    def test_percent_fee_at_hundred_is_invalid(self):
        self.assert_invalid(percent_fee=100)

    def test_percent_fee_nan_is_invalid(self):
        self.assert_invalid(percent_fee=float("nan"))

    def test_negative_target_is_invalid(self):
        self.assert_invalid(target_fee_pct=-0.1)

    def test_target_above_hundred_is_invalid(self):
        self.assert_invalid(target_fee_pct=100.1)

    def test_target_nan_is_invalid(self):
        self.assert_invalid(target_fee_pct=float("nan"))


class ReportTests(unittest.TestCase):
    def test_format_helpers(self):
        self.assertEqual(format_rupiah(0), "Rp 0")
        self.assertEqual(format_rupiah(1_250_000), "Rp 1.250.000")
        self.assertEqual(format_rupiah(-1_500), "-Rp 1.500")
        self.assertEqual(format_pct(0.5), "0,50%")

    def test_text_output(self):
        text = render_text(calculate_withdrawal(default_config()))
        self.assertIn("Kalkulator Biaya Pencairan Saldo", text)
        self.assertIn("Rp 1.800.000", text)
        self.assertIn("Dua kali seminggu", text)
        self.assertIn("Rekomendasi frekuensi", text)
        self.assertNotIn("\u2014", text)
        self.assertNotIn("\u2013", text)

    def test_text_output_without_safe_schedule(self):
        config = default_config(
            monthly_balance=500_000, withdrawals_per_month=1,
            fixed_fee=10_000, bank_fee=0,
        )
        text = render_text(calculate_withdrawal(config))
        self.assertIn("Tidak ada jadwal aman", text)
        self.assertIn("Tidak ada jadwal", text)

    def test_json_output(self):
        payload = json.loads(build_json(calculate_withdrawal(default_config())))
        self.assertEqual(payload["monthly_fee"], 36_000)
        self.assertEqual(payload["config"]["bank_fee"], 6_500)
        self.assertEqual(len(payload["schedules"]), 5)
        self.assertEqual(payload["schedules"][0]["label"], "Bulanan")

    def test_csv_output(self):
        lines = build_csv(calculate_withdrawal(default_config())).splitlines()
        self.assertEqual(len(lines), 7)
        self.assertIn("biaya_efektif_persen", lines[0])
        self.assertTrue(lines[1].startswith("ringkasan,sekarang,4,"))
        self.assertTrue(lines[-1].startswith("jadwal,Harian,30,"))


class CliTests(unittest.TestCase):
    def run_cli(self, argv):
        stdout = io.StringIO()
        stderr = io.StringIO()
        with redirect_stdout(stdout), redirect_stderr(stderr):
            code = main(argv)
        return code, stdout.getvalue(), stderr.getvalue()

    def test_default_command(self):
        code, output, _ = self.run_cli([])
        self.assertEqual(code, 0)
        self.assertIn("Kalkulator Biaya Pencairan Saldo", output)

    def test_json_flag(self):
        code, output, _ = self.run_cli(["--json"])
        self.assertEqual(code, 0)
        payload = json.loads(output)
        self.assertEqual(payload["monthly_fee"], 36_000)

    def test_csv_flag(self):
        code, output, _ = self.run_cli(["--csv"])
        self.assertEqual(code, 0)
        self.assertTrue(output.startswith("jenis,jadwal,"))

    def test_custom_flags(self):
        code, output, _ = self.run_cli([
            "--saldo-bulanan", "2000000",
            "--frekuensi", "4",
            "--biaya-tetap", "10000",
            "--biaya-bank", "0",
            "--target-persen", "0.5",
        ])
        self.assertEqual(code, 0)
        self.assertIn("Bulanan", output)
        self.assertIn("Rp 30.000", output)

    def test_invalid_input_exits_with_two(self):
        with self.assertRaises(SystemExit) as context:
            self.run_cli(["--saldo-bulanan", "0"])
        self.assertEqual(context.exception.code, 2)

    def test_mutually_exclusive_output_flags(self):
        with self.assertRaises(SystemExit) as context:
            self.run_cli(["--json", "--csv"])
        self.assertEqual(context.exception.code, 2)


if __name__ == "__main__":
    unittest.main()
