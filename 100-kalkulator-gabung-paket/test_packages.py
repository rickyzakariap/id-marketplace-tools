"""Unit tests for the shipment consolidation calculator."""

from __future__ import annotations

import csv
import io
import json
import subprocess
import sys
import unittest
from pathlib import Path

from packages import (
    InputError,
    analyze,
    format_number,
    format_percent,
    format_rupiah,
    parse_config,
    parse_shipping_costs,
)

ROOT = Path(__file__).resolve().parent


def raw_default(**overrides: str) -> dict[str, str]:
    data = {
        "ongkir_terpisah": "18000,18000,18000",
        "ongkir_gabung": "36000",
        "biaya_kemasan": "4000",
        "biaya_tangani": "1500",
        "nilai_barang": "450000",
        "risiko_persen": "1",
    }
    data.update(overrides)
    return data


def run_cli(*args: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, str(ROOT / "main.py"), *args],
        capture_output=True,
        text=True,
        cwd=ROOT,
        check=False,
    )


class ParseTests(unittest.TestCase):
    def test_parse_shipping_costs_accepts_spaces(self) -> None:
        self.assertEqual(
            parse_shipping_costs(" 18000, 17500 ,20000 "),
            (18000.0, 17500.0, 20000.0),
        )

    def test_parse_config_default_values(self) -> None:
        config = parse_config(raw_default())
        self.assertEqual(config.shipping_separate, (18000.0, 18000.0, 18000.0))
        self.assertEqual(config.combined_shipping, 36000.0)
        self.assertEqual(config.risk_percent, 1.0)

    def test_invalid_inputs_are_rejected(self) -> None:
        cases = [
            ({"ongkir_terpisah": ""}, "wajib diisi"),
            ({"ongkir_terpisah": "18000"}, "minimal 2 paket"),
            ({"ongkir_terpisah": "18000,,18000"}, "entri kosong"),
            ({"ongkir_terpisah": "18000,abc"}, "harus berupa angka"),
            ({"ongkir_terpisah": "18000,0"}, "harus lebih dari 0"),
            ({"ongkir_gabung": "-1"}, "minimal 0"),
            ({"biaya_kemasan": "-5"}, "minimal 0"),
            ({"biaya_tangani": "-1"}, "minimal 0"),
            ({"nilai_barang": "0"}, "harus lebih dari 0"),
            ({"risiko_persen": "101"}, "maksimal 100"),
            ({"ongkir_gabung": "nan"}, "angka terbatas"),
            ({"ongkir_terpisah": ",".join(["1000"] * 21)}, "maksimal 20 paket"),
        ]
        for override, expected in cases:
            with self.subTest(override=override):
                with self.assertRaises(InputError) as context:
                    parse_config(raw_default(**override))
                self.assertIn(expected, str(context.exception))


class AnalysisTests(unittest.TestCase):
    def test_default_example(self) -> None:
        result = analyze(parse_config(raw_default()))
        self.assertEqual(result["package_count"], 3)
        self.assertEqual(result["separate_total"], 54000.0)
        self.assertEqual(result["risk_reserve"], 4500.0)
        self.assertEqual(result["extra_cost"], 10000.0)
        self.assertEqual(result["combined_total"], 46000.0)
        self.assertEqual(result["gross_shipping_saving"], 18000.0)
        self.assertEqual(result["net_saving"], 8000.0)
        self.assertEqual(result["saving_percent"], 14.81)
        self.assertEqual(result["saving_per_order"], 2666.67)
        self.assertEqual(result["max_combined_shipping"], 44000.0)
        self.assertEqual(result["max_extra_cost"], 18000.0)
        self.assertEqual(result["extra_cost_ratio_percent"], 55.56)
        self.assertEqual(result["status_code"], "gabung_hemat")
        self.assertEqual(result["status"], "Gabung paket menghemat")
        self.assertEqual(result["warnings"], [])
        self.assertIn("Rp 8.000", result["recommendation"])

    def test_scenarios_show_quote_sensitivity(self) -> None:
        result = analyze(parse_config(raw_default()))
        scenarios = result["scenarios"]
        self.assertEqual(len(scenarios), 4)
        self.assertEqual(scenarios[0]["combined_shipping"], 32400.0)
        self.assertEqual(scenarios[0]["net_saving"], 11600.0)
        self.assertEqual(scenarios[2]["net_saving"], 4400.0)
        self.assertEqual(scenarios[3]["net_saving"], 800.0)
        self.assertTrue(all(item["status_code"] == "gabung_hemat" for item in scenarios))

    def test_profitable_shipping_but_negative_after_extra_cost(self) -> None:
        result = analyze(parse_config(raw_default(
            ongkir_terpisah="18000,18000",
            ongkir_gabung="25000",
            biaya_kemasan="8000",
            biaya_tangani="4000",
            nilai_barang="100000",
            risiko_persen="0",
        )))
        self.assertEqual(result["gross_shipping_saving"], 11000.0)
        self.assertEqual(result["extra_cost"], 12000.0)
        self.assertEqual(result["net_saving"], -1000.0)
        self.assertEqual(result["max_combined_shipping"], 24000.0)
        self.assertEqual(result["status_code"], "gabung_rugi")
        self.assertEqual(result["status"], "Gabung paket rugi setelah biaya tambahan")
        self.assertIn("Rp 1.000", result["recommendation"])

    def test_separate_shipping_cheaper(self) -> None:
        result = analyze(parse_config(raw_default(
            ongkir_terpisah="18000,18000",
            ongkir_gabung="40000",
            biaya_kemasan="0",
            biaya_tangani="0",
            nilai_barang="100000",
            risiko_persen="0",
        )))
        self.assertEqual(result["net_saving"], -4000.0)
        self.assertEqual(result["status_code"], "pisah_lebih_murah")
        self.assertEqual(result["status"], "Pisah paket lebih murah")
        self.assertEqual(result["extra_cost_ratio_percent"], None)
        self.assertTrue(result["warnings"])

    def test_break_even_status(self) -> None:
        result = analyze(parse_config(raw_default(
            ongkir_terpisah="18000,18000",
            ongkir_gabung="30000",
            biaya_kemasan="4000",
            biaya_tangani="2000",
            nilai_barang="100000",
            risiko_persen="0",
        )))
        self.assertEqual(result["net_saving"], 0.0)
        self.assertEqual(result["status_code"], "gabung_impas")
        self.assertEqual(result["status"], "Gabung paket impas")
        self.assertEqual(result["max_combined_shipping"], 30000.0)

    def test_zero_risk_reserve(self) -> None:
        result = analyze(parse_config(raw_default(risiko_persen="0")))
        self.assertEqual(result["risk_reserve"], 0.0)

    def test_warnings_for_thin_margin_and_risk(self) -> None:
        thin = analyze(parse_config(raw_default(
            ongkir_terpisah="18000,18000",
            ongkir_gabung="35000",
            biaya_kemasan="500",
            biaya_tangani="0",
            nilai_barang="100000",
            risiko_persen="0",
        )))
        self.assertEqual(thin["net_saving"], 500.0)
        self.assertTrue(any("kurang dari 3 persen" in item for item in thin["warnings"]))

        risky = analyze(parse_config(raw_default(
            ongkir_terpisah="18000,18000",
            ongkir_gabung="28000",
            biaya_kemasan="1000",
            biaya_tangani="500",
            nilai_barang="100000",
            risiko_persen="6",
        )))
        self.assertEqual(risky["risk_reserve"], 6000.0)
        self.assertTrue(any("separuh selisih" in item for item in risky["warnings"]))
        self.assertTrue(any("kurang dari 3 persen" in item for item in risky["warnings"]))

    def test_extra_cost_exceeds_separate_shipping(self) -> None:
        result = analyze(parse_config(raw_default(
            ongkir_terpisah="10000,10000",
            ongkir_gabung="5000",
            biaya_kemasan="20000",
            biaya_tangani="0",
            nilai_barang="1000",
            risiko_persen="0",
        )))
        self.assertEqual(result["max_combined_shipping"], 0.0)
        self.assertTrue(any("impas nol" in item for item in result["warnings"]))


class FormatTests(unittest.TestCase):
    def test_indonesian_formatting(self) -> None:
        self.assertEqual(format_rupiah(54000), "Rp 54.000")
        self.assertEqual(format_rupiah(-4000), "-Rp 4.000")
        self.assertEqual(format_rupiah(0), "Rp 0")
        self.assertEqual(format_percent(14.814, 1), "14,8%")
        self.assertEqual(format_number(1234.5, 2), "1.234,50")
        self.assertEqual(format_number(-0.001, 2), "0,00")


class CliTests(unittest.TestCase):
    def test_default_text_output(self) -> None:
        completed = run_cli()
        self.assertEqual(completed.returncode, 0)
        self.assertIn("Kalkulator Gabung Paket", completed.stdout)
        self.assertIn("Hemat bersih", completed.stdout)
        self.assertIn("Rp 8.000", completed.stdout)
        self.assertIn("Gabung paket menghemat", completed.stdout)
        self.assertIn("Tidak ada.", completed.stdout)
        self.assertEqual(completed.stderr, "")

    def test_json_output_is_valid(self) -> None:
        completed = run_cli("--json")
        self.assertEqual(completed.returncode, 0)
        payload = json.loads(completed.stdout)
        self.assertEqual(payload["net_saving"], 8000.0)
        self.assertEqual(payload["status_code"], "gabung_hemat")
        self.assertEqual(len(payload["scenarios"]), 4)

    def test_csv_output_has_header_and_row(self) -> None:
        completed = run_cli("--csv")
        self.assertEqual(completed.returncode, 0)
        rows = list(csv.reader(io.StringIO(completed.stdout)))
        self.assertEqual(len(rows), 2)
        self.assertEqual(len(rows[0]), len(rows[1]))
        header = rows[0]
        row = dict(zip(header, rows[1]))
        self.assertEqual(row["jumlah_paket"], "3")
        self.assertEqual(row["hemat_bersih"], "8000.00")
        self.assertEqual(row["status_kode"], "gabung_hemat")

    def test_custom_flags(self) -> None:
        completed = run_cli(
            "--ongkir-terpisah", "18000,18000",
            "--ongkir-gabung", "25000",
            "--biaya-kemasan", "8000",
            "--biaya-tangani", "4000",
            "--nilai-barang", "100000",
            "--risiko-persen", "0",
            "--json",
        )
        self.assertEqual(completed.returncode, 0)
        payload = json.loads(completed.stdout)
        self.assertEqual(payload["status_code"], "gabung_rugi")
        self.assertEqual(payload["net_saving"], -1000.0)

    def test_invalid_value_exits_with_code_two(self) -> None:
        completed = run_cli("--risiko-persen", "150")
        self.assertEqual(completed.returncode, 2)
        self.assertIn("Error:", completed.stderr)
        self.assertIn("maksimal 100", completed.stderr)
        self.assertEqual(completed.stdout, "")

    def test_conflicting_formats_exit_with_code_two(self) -> None:
        completed = run_cli("--json", "--csv")
        self.assertEqual(completed.returncode, 2)
        self.assertIn("bukan keduanya", completed.stderr)
        self.assertEqual(completed.stdout, "")

    def test_no_dash_or_dash_characters_in_files(self) -> None:
        forbidden = (chr(0x2013), chr(0x2014))
        for path in (ROOT / "main.py", ROOT / "packages.py", ROOT / "README.md"):
            text = path.read_text(encoding="utf-8")
            for character in forbidden:
                self.assertNotIn(character, text, str(path))


if __name__ == "__main__":
    unittest.main()
