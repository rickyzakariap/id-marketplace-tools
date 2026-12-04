"""Pure logic for the stock opname variance checker.

All quantities are whole units and all money values are integer rupiah.
The module performs no I/O except parsing CSV text that the caller supplies,
so the calculations can be tested directly.
"""

import csv
import io
import math
from dataclasses import dataclass
from typing import Dict, List, Optional, Sequence

MAX_QUANTITY = 1_000_000
MAX_PRICE = 10**12
MAX_ITEMS = 500
MAX_OPNAME_PER_YEAR = 365

STATUS_MATCH = "Cocok"
STATUS_SHORTAGE = "Kurang"
STATUS_SURPLUS = "Surplus"

TOLERANCE_SAFE = "Aman"
TOLERANCE_REVIEW = "Perlu diperiksa"
TOLERANCE_CRITICAL = "Kritis"

REQUIRED_COLUMNS = (
    "sku",
    "nama",
    "stok_sistem",
    "stok_fisik",
    "harga_beli",
    "harga_jual",
)

DEFAULT_CSV = """sku,nama,stok_sistem,stok_fisik,harga_beli,harga_jual
SKU-001,Kaos Polos Katun 30s,240,232,28000,59000
SKU-002,Celana Jogger,120,121,65000,129000
SKU-003,Topi Baseball,180,176,22000,49000
SKU-004,Tas Kanvas,90,84,55000,115000
SKU-005,Dompet Kulit Sintetis,150,150,35000,79000
SKU-006,Sepatu Sneakers,60,57,145000,289000
SKU-007,Kaus Kaki Sport,300,288,7500,19000
SKU-008,Botol Minum,75,78,32000,69000
"""


@dataclass(frozen=True)
class StockItem:
    sku: str
    name: str
    system_stock: int
    physical_stock: int
    cost_price: int
    sell_price: int


@dataclass(frozen=True)
class OpnameConfig:
    tolerance_pct: float
    opname_per_year: int


@dataclass(frozen=True)
class ItemResult:
    item: StockItem
    variance_units: int
    variance_pct: float
    shortage_units: int
    surplus_units: int
    loss_value: int
    surplus_value: int
    net_value: int
    status: str


@dataclass(frozen=True)
class OpnameResult:
    config: OpnameConfig
    items: List[ItemResult]
    sku_count: int
    shortage_sku_count: int
    surplus_sku_count: int
    match_sku_count: int
    system_units: int
    physical_units: int
    variance_units: int
    shortage_units: int
    surplus_units: int
    system_value: int
    physical_value: int
    loss_value: int
    surplus_value: int
    net_value: int
    net_loss_value: int
    loss_rate_pct: float
    stock_accuracy_pct: float
    tolerance_value: int
    excess_over_tolerance: int
    status: str
    annual_loss_value: int
    annual_net_loss_value: int
    average_gross_profit_per_unit: Optional[float]
    gross_margin_pct: Optional[float]
    units_to_recover: Optional[int]
    revenue_to_recover: Optional[int]
    top_loss_sku: Optional[str]
    top_loss_name: Optional[str]
    top_loss_value: int
    top_surplus_sku: Optional[str]
    top_surplus_name: Optional[str]
    top_surplus_value: int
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


def format_rupiah(value: int) -> str:
    if value < 0:
        return "-Rp " + format_number(abs(value))
    return "Rp " + format_number(value)


def format_signed_rupiah(value: int) -> str:
    if value > 0:
        return "+Rp " + format_number(value)
    if value < 0:
        return "-Rp " + format_number(abs(value))
    return "Rp 0"


def format_pct(value: float, decimals: int = 2) -> str:
    return format_number(value, decimals) + "%"


def parse_integer(value: str, field: str, line: int) -> int:
    """Parse an integer, allowing dots and spaces as thousands separators."""
    cleaned = value.strip().replace(".", "").replace(" ", "")
    if cleaned == "":
        raise ValueError(f"Kolom {field} di baris {line} kosong.")
    try:
        return int(cleaned)
    except ValueError:
        raise ValueError(
            f"Kolom {field} di baris {line} harus bilangan bulat."
        ) from None


def validate_item(item: StockItem, label: str = "data") -> None:
    if not item.sku.strip():
        raise ValueError(f"SKU pada {label} tidak boleh kosong.")
    if len(item.sku.strip()) > 60:
        raise ValueError(f"SKU pada {label} terlalu panjang, maksimal 60 karakter.")
    if not item.name.strip():
        raise ValueError(f"Nama barang pada {label} tidak boleh kosong.")
    if len(item.name.strip()) > 120:
        raise ValueError(f"Nama barang pada {label} terlalu panjang.")
    if item.system_stock < 0:
        raise ValueError(f"Stok sistem pada {label} tidak boleh negatif.")
    if item.physical_stock < 0:
        raise ValueError(f"Stok fisik pada {label} tidak boleh negatif.")
    if item.system_stock > MAX_QUANTITY or item.physical_stock > MAX_QUANTITY:
        raise ValueError(f"Jumlah stok pada {label} terlalu besar.")
    if item.cost_price <= 0:
        raise ValueError(f"Harga beli pada {label} harus lebih dari 0.")
    if item.sell_price <= 0:
        raise ValueError(f"Harga jual pada {label} harus lebih dari 0.")
    if item.cost_price > MAX_PRICE or item.sell_price > MAX_PRICE:
        raise ValueError(f"Harga pada {label} terlalu besar.")


def validate_items(items: Sequence[StockItem]) -> None:
    if not items:
        raise ValueError("Daftar barang tidak boleh kosong.")
    if len(items) > MAX_ITEMS:
        raise ValueError(f"Maksimal {MAX_ITEMS} SKU per file.")
    seen: Dict[str, int] = {}
    for index, item in enumerate(items, start=1):
        validate_item(item, f"item {index}")
        key = item.sku.strip().upper()
        if key in seen:
            raise ValueError(
                f"SKU {item.sku.strip()} duplikat pada item {index}."
            )
        seen[key] = index


def validate_config(config: OpnameConfig) -> None:
    if not math.isfinite(config.tolerance_pct):
        raise ValueError("Toleransi harus angka yang valid.")
    if config.tolerance_pct < 0 or config.tolerance_pct > 100:
        raise ValueError("Toleransi harus di antara 0 dan 100 persen.")
    if config.opname_per_year < 1:
        raise ValueError("Frekuensi opname minimal 1 kali per tahun.")
    if config.opname_per_year > MAX_OPNAME_PER_YEAR:
        raise ValueError(
            f"Frekuensi opname maksimal {MAX_OPNAME_PER_YEAR} kali per tahun."
        )


def parse_items_csv(text: str) -> List[StockItem]:
    """Parse a CSV string with the required stock opname columns."""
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

    items: List[StockItem] = []
    seen: Dict[str, int] = {}
    for line, row in enumerate(reader, start=2):
        values = [
            (row.get(mapping[column]) or "").strip()
            for column in REQUIRED_COLUMNS
        ]
        if all(value == "" for value in values):
            continue

        sku, name, system_text, physical_text, cost_text, sell_text = values
        item = StockItem(
            sku=sku,
            name=name,
            system_stock=parse_integer(system_text, "stok_sistem", line),
            physical_stock=parse_integer(physical_text, "stok_fisik", line),
            cost_price=parse_integer(cost_text, "harga_beli", line),
            sell_price=parse_integer(sell_text, "harga_jual", line),
        )
        validate_item(item, f"baris {line}")
        key = item.sku.strip().upper()
        if key in seen:
            raise ValueError(
                f"SKU {item.sku.strip()} duplikat di baris {line}, "
                f"sudah dipakai di baris {seen[key]}."
            )
        seen[key] = line
        items.append(item)

    if not items:
        raise ValueError("Tidak ada baris barang yang bisa dibaca.")
    if len(items) > MAX_ITEMS:
        raise ValueError(f"Maksimal {MAX_ITEMS} SKU per file.")
    return items


def status_for_item(variance_units: int) -> str:
    if variance_units < 0:
        return STATUS_SHORTAGE
    if variance_units > 0:
        return STATUS_SURPLUS
    return STATUS_MATCH


def status_for_loss_rate(loss_rate_pct: float, tolerance_pct: float) -> str:
    """Classify the loss rate against the tolerance."""
    if loss_rate_pct <= tolerance_pct + 1e-9:
        return TOLERANCE_SAFE
    if loss_rate_pct <= (2 * tolerance_pct) + 1e-9:
        return TOLERANCE_REVIEW
    return TOLERANCE_CRITICAL


def calculate_item(item: StockItem) -> ItemResult:
    variance_units = item.physical_stock - item.system_stock
    shortage_units = max(-variance_units, 0)
    surplus_units = max(variance_units, 0)
    loss_value = shortage_units * item.cost_price
    surplus_value = surplus_units * item.cost_price
    if item.system_stock > 0:
        variance_pct = variance_units / item.system_stock * 100
    else:
        variance_pct = 0.0
    return ItemResult(
        item=item,
        variance_units=variance_units,
        variance_pct=variance_pct,
        shortage_units=shortage_units,
        surplus_units=surplus_units,
        loss_value=loss_value,
        surplus_value=surplus_value,
        net_value=variance_units * item.cost_price,
        status=status_for_item(variance_units),
    )


def _top_item(
    items: Sequence[ItemResult], attribute: str
) -> Optional[ItemResult]:
    best: Optional[ItemResult] = None
    best_value = 0
    for item in items:
        value = getattr(item, attribute)
        if value > best_value:
            best = item
            best_value = value
    return best


def calculate_opname(
    items: Sequence[StockItem], config: OpnameConfig
) -> OpnameResult:
    """Calculate variance, loss, annual projection, and recovery figures."""
    validate_config(config)
    validate_items(items)

    results = [calculate_item(item) for item in items]
    system_units = sum(item.system_stock for item in items)
    physical_units = sum(item.physical_stock for item in items)
    variance_units = physical_units - system_units
    shortage_units = sum(result.shortage_units for result in results)
    surplus_units = sum(result.surplus_units for result in results)
    system_value = sum(
        item.system_stock * item.cost_price for item in items
    )
    physical_value = sum(
        item.physical_stock * item.cost_price for item in items
    )
    loss_value = sum(result.loss_value for result in results)
    surplus_value = sum(result.surplus_value for result in results)
    net_value = physical_value - system_value
    net_loss_value = loss_value - surplus_value

    if system_value > 0:
        loss_rate_pct = loss_value / system_value * 100
    else:
        loss_rate_pct = 0.0
    stock_accuracy_pct = 100 - loss_rate_pct

    tolerance_value = round_rupiah(system_value * config.tolerance_pct / 100)
    excess_over_tolerance = max(loss_value - tolerance_value, 0)
    status = status_for_loss_rate(loss_rate_pct, config.tolerance_pct)

    annual_loss_value = loss_value * config.opname_per_year
    annual_net_loss_value = net_loss_value * config.opname_per_year

    total_revenue = sum(
        item.system_stock * item.sell_price for item in items
    )
    total_gross_profit = total_revenue - system_value
    if system_units > 0:
        average_gross_profit_per_unit = (
            total_gross_profit / system_units
        )
    else:
        average_gross_profit_per_unit = None
    if total_revenue > 0:
        gross_margin_pct = total_gross_profit / total_revenue * 100
    else:
        gross_margin_pct = None

    if loss_value == 0:
        units_to_recover: Optional[int] = 0
    elif (
        average_gross_profit_per_unit is not None
        and average_gross_profit_per_unit > 0
    ):
        units_to_recover = math.ceil(
            loss_value / average_gross_profit_per_unit
        )
    else:
        units_to_recover = None

    if (
        units_to_recover is None
        or system_units == 0
        or total_revenue == 0
    ):
        revenue_to_recover: Optional[int] = None
    else:
        average_sell_price = total_revenue / system_units
        revenue_to_recover = round_rupiah(
            units_to_recover * average_sell_price
        )

    top_loss = _top_item(results, "loss_value")
    top_surplus = _top_item(results, "surplus_value")

    warnings: List[str] = []
    if loss_value == 0 and surplus_value == 0:
        warnings.append("Tidak ada selisih stok.")
    if loss_value == 0 and surplus_value > 0:
        warnings.append(
            "Ada surplus stok tanpa barang kurang, periksa kemungkinan "
            "salah hitung atau retur yang belum dicatat."
        )
    if loss_value > 0 and net_loss_value <= 0:
        warnings.append(
            "Surplus menutup kerugian neto, tetapi barang kurang tetap "
            "perlu ditelusuri."
        )
    if excess_over_tolerance > 0:
        warnings.append(
            "Barang kurang melebihi toleransi sebesar "
            + format_rupiah(excess_over_tolerance)
            + "."
        )
    if status == TOLERANCE_CRITICAL:
        warnings.append("Tingkat selisih melewati dua kali toleransi.")
    high_variance = sorted(
        [item for item in results if item.variance_pct <= -5.0],
        key=lambda item: item.variance_pct,
    )[:3]
    for item in high_variance:
        warnings.append(
            f"Barang {item.item.sku} kehilangan "
            f"{format_pct(abs(item.variance_pct))} dari stok sistem."
        )
    if any(
        item.system_stock == 0 and item.physical_stock > 0
        for item in items
    ):
        warnings.append(
            "Ada SKU dengan stok sistem nol tetapi stok fisik lebih "
            "dari nol."
        )
    if any(item.sell_price < item.cost_price for item in items):
        warnings.append("Ada SKU dengan harga jual di bawah harga beli.")
    if units_to_recover is None and loss_value > 0:
        warnings.append(
            "Margin kotor nol atau negatif, unit penutup kerugian tidak "
            "bisa dihitung."
        )
    if config.opname_per_year > 12 and loss_value > 0:
        warnings.append(
            "Proyeksi tahunan mengasumsikan selisih yang sama terulang "
            "di setiap opname."
        )

    return OpnameResult(
        config=config,
        items=results,
        sku_count=len(results),
        shortage_sku_count=sum(
            1 for result in results if result.status == STATUS_SHORTAGE
        ),
        surplus_sku_count=sum(
            1 for result in results if result.status == STATUS_SURPLUS
        ),
        match_sku_count=sum(
            1 for result in results if result.status == STATUS_MATCH
        ),
        system_units=system_units,
        physical_units=physical_units,
        variance_units=variance_units,
        shortage_units=shortage_units,
        surplus_units=surplus_units,
        system_value=system_value,
        physical_value=physical_value,
        loss_value=loss_value,
        surplus_value=surplus_value,
        net_value=net_value,
        net_loss_value=net_loss_value,
        loss_rate_pct=loss_rate_pct,
        stock_accuracy_pct=stock_accuracy_pct,
        tolerance_value=tolerance_value,
        excess_over_tolerance=excess_over_tolerance,
        status=status,
        annual_loss_value=annual_loss_value,
        annual_net_loss_value=annual_net_loss_value,
        average_gross_profit_per_unit=average_gross_profit_per_unit,
        gross_margin_pct=gross_margin_pct,
        units_to_recover=units_to_recover,
        revenue_to_recover=revenue_to_recover,
        top_loss_sku=top_loss.item.sku if top_loss else None,
        top_loss_name=top_loss.item.name if top_loss else None,
        top_loss_value=top_loss.loss_value if top_loss else 0,
        top_surplus_sku=top_surplus.item.sku if top_surplus else None,
        top_surplus_name=top_surplus.item.name if top_surplus else None,
        top_surplus_value=top_surplus.surplus_value if top_surplus else 0,
        warnings=warnings,
    )
