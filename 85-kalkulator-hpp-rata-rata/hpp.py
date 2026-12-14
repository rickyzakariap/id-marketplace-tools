"""Pure logic for the moving average cost calculator.

All quantities are whole units, all prices are integer rupiah, and money in
the moving average ledger is kept as an unrounded float so the average cost
does not drift. The module reads no files and writes nothing, so every
calculation can be tested directly.
"""

import csv
import io
import math
from dataclasses import dataclass
from datetime import date
from typing import Dict, List, Optional, Sequence, Tuple

MAX_QUANTITY = 1_000_000
MAX_PRICE = 10**12
MAX_MOVEMENTS = 2000

KIND_IN = "masuk"
KIND_OUT = "keluar"

KIND_ALIASES = {
    "masuk": KIND_IN,
    "beli": KIND_IN,
    "pembelian": KIND_IN,
    "keluar": KIND_OUT,
    "jual": KIND_OUT,
    "penjualan": KIND_OUT,
}

VERDICT_HEALTHY = "Margin sehat"
VERDICT_THIN = "Margin di bawah target"
VERDICT_LOSS = "Rugi"
VERDICT_NO_SALES = "Belum ada penjualan"

REQUIRED_COLUMNS = ("tanggal", "jenis", "jumlah", "harga_satuan")

DEFAULT_CSV = """tanggal,jenis,jumlah,harga_satuan
2026-09-02,masuk,100,42000
2026-09-10,keluar,40,79000
2026-09-18,masuk,120,46500
2026-09-25,keluar,90,79000
2026-10-03,masuk,80,51000
2026-10-12,keluar,110,82000
2026-10-20,masuk,60,53000
2026-10-28,keluar,70,82000
"""


@dataclass(frozen=True)
class Movement:
    date: str
    kind: str
    quantity: int
    unit_price: int


@dataclass(frozen=True)
class HppConfig:
    target_margin_pct: float
    price_jump_pct: float


@dataclass(frozen=True)
class MovementResult:
    sequence: int
    date: str
    kind: str
    quantity: int
    unit_price: int
    stock_before: int
    stock_after: int
    value_before: float
    value_after: float
    average_before: float
    average_after: float
    cogs: float
    revenue: int
    gross_profit: float


@dataclass(frozen=True)
class HppResult:
    config: HppConfig
    movements: List[MovementResult]
    purchase_units: int
    purchase_value: int
    sold_units: int
    revenue: int
    cogs: float
    gross_profit: float
    gross_margin_pct: Optional[float]
    ending_units: int
    ending_value: float
    ending_average_cost: Optional[float]
    average_sell_price: Optional[float]
    last_sell_price: Optional[int]
    margin_per_unit_last_price: Optional[float]
    required_price: Optional[float]
    inventory_share_pct: Optional[float]
    fifo_cogs: float
    fifo_gross_profit: Optional[float]
    fifo_ending_value: float
    fifo_margin_pct: Optional[float]
    cogs_difference: float
    verdict: str
    warnings: List[str]


def round_rupiah(value: float) -> int:
    """Round a rupiah value half up."""
    return int(math.floor(value + 0.5))


def format_number(value: float, decimals: int = 0) -> str:
    """Format a number with Indonesian thousands and decimal separators."""
    if decimals == 0:
        text = f"{value:,.0f}"
    else:
        text = f"{value:,.{decimals}f}"
    return text.replace(",", "X").replace(".", ",").replace("X", ".")


def format_rupiah(value: float) -> str:
    rounded = round_rupiah(value)
    if rounded < 0:
        return "-Rp " + format_number(abs(rounded))
    return "Rp " + format_number(rounded)


def format_signed_rupiah(value: float) -> str:
    rounded = round_rupiah(value)
    if rounded > 0:
        return "+Rp " + format_number(rounded)
    if rounded < 0:
        return "-Rp " + format_number(abs(rounded))
    return "Rp 0"


def format_pct(value: float, decimals: int = 2) -> str:
    return format_number(value, decimals) + "%"


def parse_integer(value: str, field: str, line: int) -> int:
    """Parse an integer, allowing dots and spaces as thousands separators."""
    cleaned = value.strip().replace(".", "").replace(" ", "")
    if cleaned == "":
        raise ValueError(f"Kolom {field} di baris {line} kosong.")
    if cleaned.startswith("+"):
        cleaned = cleaned[1:]
    try:
        return int(cleaned)
    except ValueError:
        raise ValueError(
            f"Kolom {field} di baris {line} harus bilangan bulat."
        ) from None


def parse_date(value: str, line: int) -> str:
    """Parse an ISO date (YYYY-MM-DD) and return it normalized."""
    text = value.strip()
    if text == "":
        raise ValueError(f"Kolom tanggal di baris {line} kosong.")
    try:
        parsed = date.fromisoformat(text)
    except ValueError:
        raise ValueError(
            f"Tanggal '{text}' di baris {line} tidak valid, pakai YYYY-MM-DD."
        ) from None
    if parsed.isoformat() != text:
        raise ValueError(
            f"Tanggal '{text}' di baris {line} tidak valid, pakai YYYY-MM-DD."
        )
    return text


def parse_kind(value: str, line: int) -> str:
    text = value.strip().lower()
    if text == "":
        raise ValueError(f"Kolom jenis di baris {line} kosong.")
    if text not in KIND_ALIASES:
        raise ValueError(
            f"Jenis '{value.strip()}' di baris {line} tidak dikenal, "
            "pakai masuk atau keluar."
        )
    return KIND_ALIASES[text]


def validate_movement(movement: Movement, label: str = "data") -> None:
    try:
        parsed_date = date.fromisoformat(movement.date)
    except (TypeError, ValueError):
        raise ValueError(
            f"Tanggal '{movement.date}' pada {label} tidak valid, "
            "pakai YYYY-MM-DD."
        ) from None
    if parsed_date.isoformat() != movement.date:
        raise ValueError(
            f"Tanggal '{movement.date}' pada {label} tidak valid, "
            "pakai YYYY-MM-DD."
        )
    if movement.kind not in (KIND_IN, KIND_OUT):
        raise ValueError(f"Jenis pergerakan pada {label} tidak valid.")
    if movement.quantity <= 0:
        raise ValueError(f"Jumlah pada {label} harus lebih dari 0.")
    if movement.quantity > MAX_QUANTITY:
        raise ValueError(f"Jumlah pada {label} terlalu besar.")
    if movement.unit_price <= 0:
        raise ValueError(f"Harga satuan pada {label} harus lebih dari 0.")
    if movement.unit_price > MAX_PRICE:
        raise ValueError(f"Harga satuan pada {label} terlalu besar.")


def validate_config(config: HppConfig) -> None:
    if not math.isfinite(config.target_margin_pct):
        raise ValueError("Target margin harus angka yang valid.")
    if config.target_margin_pct < 0 or config.target_margin_pct >= 100:
        raise ValueError("Target margin harus di antara 0 dan 99 persen.")
    if not math.isfinite(config.price_jump_pct):
        raise ValueError("Ambang kenaikan harga harus angka yang valid.")
    if config.price_jump_pct < 0 or config.price_jump_pct > 100:
        raise ValueError(
            "Ambang kenaikan harga harus di antara 0 dan 100 persen."
        )


def parse_movements_csv(text: str) -> List[Movement]:
    """Parse a CSV string with tanggal, jenis, jumlah, harga_satuan."""
    text = text.lstrip("\ufeff")
    reader = csv.DictReader(io.StringIO(text), skipinitialspace=True)
    fieldnames = reader.fieldnames
    if not fieldnames:
        raise ValueError("File CSV kosong atau tidak punya baris header.")

    cleaned = [name.strip().lower() for name in fieldnames]
    mapping: Dict[str, str] = {}
    for original, normalized in zip(fieldnames, cleaned):
        if normalized and normalized not in mapping:
            mapping[normalized] = original

    missing = [column for column in REQUIRED_COLUMNS if column not in mapping]
    if missing:
        raise ValueError(
            "Kolom wajib tidak ditemukan: " + ", ".join(missing) + "."
        )

    movements: List[Movement] = []
    for line, row in enumerate(reader, start=2):
        values = [
            (row.get(mapping[column]) or "").strip()
            for column in REQUIRED_COLUMNS
        ]
        if all(value == "" for value in values):
            continue

        date_text, kind_text, quantity_text, price_text = values
        movement = Movement(
            date=parse_date(date_text, line),
            kind=parse_kind(kind_text, line),
            quantity=parse_integer(quantity_text, "jumlah", line),
            unit_price=parse_integer(price_text, "harga_satuan", line),
        )
        validate_movement(movement, f"baris {line}")
        movements.append(movement)

    if not movements:
        raise ValueError("Tidak ada baris pergerakan yang bisa dibaca.")
    if len(movements) > MAX_MOVEMENTS:
        raise ValueError(f"Maksimal {MAX_MOVEMENTS} pergerakan per file.")
    return sorted(movements, key=lambda movement: movement.date)


def _movement_sort_key(movement: Movement) -> str:
    return movement.date


def calculate_moving_average(
    movements: Sequence[Movement], config: HppConfig
) -> HppResult:
    """Run the moving average ledger and compare it with FIFO."""
    validate_config(config)
    if not movements:
        raise ValueError("Daftar pergerakan tidak boleh kosong.")
    if len(movements) > MAX_MOVEMENTS:
        raise ValueError(f"Maksimal {MAX_MOVEMENTS} pergerakan per file.")
    for index, movement in enumerate(movements, start=1):
        validate_movement(movement, f"pergerakan {index}")

    ordered = sorted(movements, key=_movement_sort_key)

    stock_units = 0
    stock_value = 0.0
    purchase_units = 0
    purchase_value = 0
    sold_units = 0
    revenue = 0
    cogs = 0.0
    last_purchase_price: Optional[int] = None
    last_sell_price: Optional[int] = None
    below_cost_count = 0
    below_cost_first: Optional[Tuple[str, int, float]] = None
    warnings: List[str] = []
    results: List[MovementResult] = []

    for sequence, movement in enumerate(ordered, start=1):
        stock_before = stock_units
        value_before = stock_value
        average_before = stock_value / stock_units if stock_units > 0 else 0.0

        if movement.kind == KIND_IN:
            if last_purchase_price is not None and last_purchase_price > 0:
                jump_pct = (
                    (movement.unit_price - last_purchase_price)
                    / last_purchase_price
                    * 100
                )
                if jump_pct > config.price_jump_pct + 1e-9:
                    warnings.append(
                        f"Harga beli naik {format_pct(jump_pct)} dari "
                        f"{format_rupiah(last_purchase_price)} ke "
                        f"{format_rupiah(movement.unit_price)} pada "
                        f"{movement.date}."
                    )
            last_purchase_price = movement.unit_price
            stock_units += movement.quantity
            stock_value += movement.quantity * movement.unit_price
            purchase_units += movement.quantity
            purchase_value += movement.quantity * movement.unit_price
            row_cogs = 0.0
            row_revenue = 0
            row_profit = 0.0
        else:
            if movement.quantity > stock_units:
                raise ValueError(
                    f"Penjualan {movement.quantity} unit pada "
                    f"{movement.date} melebihi stok {stock_units} unit. "
                    "Periksa urutan tanggal atau tambahkan pembelian."
                )
            average = stock_value / stock_units
            row_cogs = movement.quantity * average
            stock_units -= movement.quantity
            stock_value -= row_cogs
            if stock_units == 0:
                stock_value = 0.0
            row_revenue = movement.quantity * movement.unit_price
            row_profit = row_revenue - row_cogs
            sold_units += movement.quantity
            revenue += row_revenue
            cogs += row_cogs
            last_sell_price = movement.unit_price
            if movement.unit_price < average - 1e-9:
                below_cost_count += 1
                if below_cost_first is None:
                    below_cost_first = (
                        movement.date,
                        movement.unit_price,
                        average,
                    )

        average_after = stock_value / stock_units if stock_units > 0 else 0.0
        results.append(
            MovementResult(
                sequence=sequence,
                date=movement.date,
                kind=movement.kind,
                quantity=movement.quantity,
                unit_price=movement.unit_price,
                stock_before=stock_before,
                stock_after=stock_units,
                value_before=value_before,
                value_after=stock_value,
                average_before=average_before,
                average_after=average_after,
                cogs=row_cogs,
                revenue=row_revenue,
                gross_profit=row_profit,
            )
        )

    if purchase_units == 0:
        raise ValueError("File harus punya minimal satu pembelian.")

    gross_profit = revenue - cogs
    if revenue > 0:
        gross_margin_pct: Optional[float] = gross_profit / revenue * 100
    else:
        gross_margin_pct = None

    ending_units = stock_units
    ending_value = stock_value
    if ending_units > 0:
        ending_average_cost: Optional[float] = ending_value / ending_units
    else:
        ending_average_cost = None

    if sold_units > 0:
        average_sell_price: Optional[float] = revenue / sold_units
    else:
        average_sell_price = None

    if ending_average_cost is not None and last_sell_price is not None:
        margin_per_unit_last_price: Optional[float] = (
            last_sell_price - ending_average_cost
        )
    else:
        margin_per_unit_last_price = None

    if ending_average_cost is not None:
        required_price: Optional[float] = ending_average_cost / (
            1 - config.target_margin_pct / 100
        )
    else:
        required_price = None

    if purchase_value > 0:
        inventory_share_pct: Optional[float] = (
            ending_value / purchase_value * 100
        )
    else:
        inventory_share_pct = None

    fifo_cogs, _fifo_ending_units, fifo_ending_value = _fifo_totals(ordered)
    fifo_gross_profit: Optional[float]
    fifo_margin_pct: Optional[float]
    if revenue > 0:
        fifo_gross_profit = revenue - fifo_cogs
        fifo_margin_pct = fifo_gross_profit / revenue * 100
    else:
        fifo_gross_profit = None
        fifo_margin_pct = None

    if below_cost_count > 0 and below_cost_first is not None:
        first_date, first_price, first_average = below_cost_first
        warnings.append(
            f"{below_cost_count} penjualan di bawah biaya rata-rata, "
            f"pertama pada {first_date}: harga jual "
            f"{format_rupiah(first_price)} vs biaya "
            f"{format_rupiah(first_average)}."
        )
    if sold_units == 0:
        warnings.append(
            "Belum ada penjualan, margin dan HPP belum bisa diuji."
        )
    if sold_units > 0 and ending_units == 0:
        warnings.append(
            "Stok akhir nol, harga jual minimum untuk periode berikutnya "
            "belum bisa dihitung."
        )
    if gross_margin_pct is not None and (
        gross_margin_pct < config.target_margin_pct - 1e-9
    ):
        warnings.append(
            f"Margin kotor {format_pct(gross_margin_pct)} di bawah target "
            f"{format_pct(config.target_margin_pct)}."
        )
    if inventory_share_pct is not None and inventory_share_pct > 30:
        warnings.append(
            f"Nilai persediaan akhir {format_rupiah(ending_value)} atau "
            f"{format_pct(inventory_share_pct)} dari total pembelian masih "
            "tertahan di stok."
        )

    if sold_units == 0:
        verdict = VERDICT_NO_SALES
    elif gross_profit < 0:
        verdict = VERDICT_LOSS
    elif (
        gross_margin_pct is not None
        and gross_margin_pct < config.target_margin_pct - 1e-9
    ):
        verdict = VERDICT_THIN
    else:
        verdict = VERDICT_HEALTHY

    return HppResult(
        config=config,
        movements=results,
        purchase_units=purchase_units,
        purchase_value=purchase_value,
        sold_units=sold_units,
        revenue=revenue,
        cogs=cogs,
        gross_profit=gross_profit,
        gross_margin_pct=gross_margin_pct,
        ending_units=ending_units,
        ending_value=ending_value,
        ending_average_cost=ending_average_cost,
        average_sell_price=average_sell_price,
        last_sell_price=last_sell_price,
        margin_per_unit_last_price=margin_per_unit_last_price,
        required_price=required_price,
        inventory_share_pct=inventory_share_pct,
        fifo_cogs=fifo_cogs,
        fifo_gross_profit=fifo_gross_profit,
        fifo_ending_value=fifo_ending_value,
        fifo_margin_pct=fifo_margin_pct,
        cogs_difference=cogs - fifo_cogs,
        verdict=verdict,
        warnings=warnings,
    )


def _fifo_totals(
    movements: Sequence[Movement],
) -> Tuple[float, int, float]:
    """Return FIFO cost of goods sold, ending units, and ending value."""
    lots: List[List[float]] = []
    total_cogs = 0.0
    for movement in movements:
        if movement.kind == KIND_IN:
            lots.append([float(movement.quantity), float(movement.unit_price)])
            continue
        remaining = movement.quantity
        while remaining > 0:
            lot = lots[0]
            take = min(remaining, int(lot[0]))
            total_cogs += take * lot[1]
            lot[0] -= take
            remaining -= take
            if lot[0] <= 0:
                lots.pop(0)
    ending_units = sum(int(lot[0]) for lot in lots)
    ending_value = sum(lot[0] * lot[1] for lot in lots)
    return total_cogs, ending_units, ending_value
