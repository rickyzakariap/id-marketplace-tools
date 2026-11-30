"""Pure logic for the marketplace balance withdrawal cost calculator.

All money values are integer rupiah. Percentages are floats such as 0.5 for
half a percent. The module performs no I/O so it can be tested directly.
"""

import math
from dataclasses import dataclass, replace
from typing import List, Optional, Tuple

MAX_AMOUNT = 10**12
MIN_STEP = 1000
MAX_FREQUENCY = 100

STATUS_SAFE = "Aman"
STATUS_ABOVE = "Di atas target"
STATUS_EXPENSIVE = "Mahal"

SCHEDULE_LABELS = (
    (1, "Bulanan"),
    (2, "Dua mingguan"),
    (4, "Mingguan"),
    (8, "Dua kali seminggu"),
    (30, "Harian"),
)


@dataclass(frozen=True)
class WithdrawalConfig:
    monthly_balance: int
    withdrawals_per_month: int
    fixed_fee: int
    bank_fee: int
    percent_fee: float
    target_fee_pct: float


@dataclass(frozen=True)
class ScheduleRow:
    frequency: int
    label: str
    amount_per_withdrawal: int
    fee_per_withdrawal: int
    effective_pct: float
    net_per_withdrawal: int
    monthly_fee: int
    monthly_net: int
    meets_target: bool
    status: str


@dataclass(frozen=True)
class WithdrawalResult:
    config: WithdrawalConfig
    amount_per_withdrawal: int
    percent_fee_amount: int
    fixed_fee_total: int
    fee_per_withdrawal: int
    net_per_withdrawal: int
    effective_pct: float
    status: str
    monthly_fee: int
    monthly_net: int
    monthly_effective_pct: float
    annual_fee: int
    annual_net: int
    target_monthly_fee: int
    monthly_headroom: int
    minimum_withdrawal: Optional[int]
    maximum_withdrawals: Optional[int]
    recommended_frequency: Optional[int]
    recommended_label: Optional[str]
    recommended_monthly_fee: Optional[int]
    recommended_effective_pct: Optional[float]
    monthly_difference: Optional[int]
    annual_difference: Optional[int]
    schedules: List[ScheduleRow]
    warnings: List[str]


def round_rupiah(value: float) -> int:
    """Round a rupiah value half up."""
    return int(math.floor(value + 0.5))


def validate_config(config: WithdrawalConfig) -> None:
    if config.monthly_balance <= 0:
        raise ValueError("Saldo bulanan harus lebih dari 0.")
    if config.monthly_balance > MAX_AMOUNT:
        raise ValueError("Saldo bulanan terlalu besar.")
    if config.withdrawals_per_month < 1:
        raise ValueError("Frekuensi pencairan minimal 1 kali per bulan.")
    if config.withdrawals_per_month > MAX_FREQUENCY:
        raise ValueError(
            "Frekuensi pencairan maksimal 100 kali per bulan."
        )
    if config.fixed_fee < 0:
        raise ValueError("Biaya tetap tidak boleh negatif.")
    if config.fixed_fee > MAX_AMOUNT:
        raise ValueError("Biaya tetap terlalu besar.")
    if config.bank_fee < 0:
        raise ValueError("Biaya bank tidak boleh negatif.")
    if config.bank_fee > MAX_AMOUNT:
        raise ValueError("Biaya bank terlalu besar.")
    if not math.isfinite(config.percent_fee):
        raise ValueError("Biaya persen harus angka yang valid.")
    if config.percent_fee < 0 or config.percent_fee >= 100:
        raise ValueError(
            "Biaya persen harus di antara 0 dan kurang dari 100 persen."
        )
    if not math.isfinite(config.target_fee_pct):
        raise ValueError("Target biaya harus angka yang valid.")
    if config.target_fee_pct < 0 or config.target_fee_pct > 100:
        raise ValueError("Target biaya harus di antara 0 dan 100 persen.")


def status_for(effective_pct: float, target_pct: float) -> str:
    """Classify an effective fee against the target."""
    if effective_pct <= target_pct + 1e-9:
        return STATUS_SAFE
    if effective_pct <= target_pct * 2 + 1e-9:
        return STATUS_ABOVE
    return STATUS_EXPENSIVE


def fee_for_amount(amount: int, config: WithdrawalConfig) -> Tuple[int, int]:
    """Return the percentage part and the total fee for one withdrawal."""
    percent_part = round_rupiah(amount * config.percent_fee / 100)
    fixed_part = config.fixed_fee + config.bank_fee
    return percent_part, percent_part + fixed_part


def evaluate_schedule(frequency: int, label: str,
                      config: WithdrawalConfig) -> ScheduleRow:
    amount = round_rupiah(config.monthly_balance / frequency)
    percent_part, fee = fee_for_amount(amount, config)
    monthly_fee = fee * frequency
    if amount > 0:
        effective_pct = fee / amount * 100
    else:
        effective_pct = 0.0
    return ScheduleRow(
        frequency=frequency,
        label=label,
        amount_per_withdrawal=amount,
        fee_per_withdrawal=fee,
        effective_pct=effective_pct,
        net_per_withdrawal=amount - fee,
        monthly_fee=monthly_fee,
        monthly_net=config.monthly_balance - monthly_fee,
        meets_target=effective_pct <= config.target_fee_pct + 1e-9,
        status=status_for(effective_pct, config.target_fee_pct),
    )


def build_schedules(config: WithdrawalConfig) -> List[ScheduleRow]:
    return [
        evaluate_schedule(frequency, label, config)
        for frequency, label in SCHEDULE_LABELS
    ]


def minimum_withdrawal(config: WithdrawalConfig) -> Optional[int]:
    """Smallest withdrawal amount that keeps the fee at or below target.

    Returns 0 when there is no fixed fee, and None when the percentage fee
    alone already exceeds the target or the required amount is too large.
    """
    fixed_part = config.fixed_fee + config.bank_fee
    if fixed_part == 0:
        return 0
    room = config.target_fee_pct - config.percent_fee
    if room <= 0:
        return None
    estimate = fixed_part / (room / 100)
    steps = max(1, int(math.ceil(estimate / MIN_STEP)))
    value = steps * MIN_STEP
    while value <= MAX_AMOUNT:
        _, fee = fee_for_amount(value, config)
        if fee <= value * config.target_fee_pct / 100:
            return value
        value += MIN_STEP
    return None


def maximum_withdrawals(monthly_balance: int,
                        minimum: Optional[int]) -> Optional[int]:
    if minimum is None:
        return 0
    if minimum == 0:
        return None
    return monthly_balance // minimum


def choose_recommendation(current: ScheduleRow,
                          schedules: List[ScheduleRow]
                          ) -> Optional[ScheduleRow]:
    """Keep the current schedule when safe, else use the fastest safe one."""
    if current.meets_target:
        return current
    safe = [row for row in schedules if row.meets_target]
    if not safe:
        return None
    return max(safe, key=lambda row: row.frequency)


def calculate_withdrawal(config: WithdrawalConfig) -> WithdrawalResult:
    validate_config(config)

    amount = round_rupiah(config.monthly_balance
                          / config.withdrawals_per_month)
    percent_part, fee = fee_for_amount(amount, config)
    net = amount - fee
    effective_pct = fee / amount * 100 if amount > 0 else 0.0
    monthly_fee = fee * config.withdrawals_per_month
    monthly_net = config.monthly_balance - monthly_fee
    monthly_effective_pct = (
        monthly_fee / config.monthly_balance * 100
    )
    target_monthly_fee = round_rupiah(
        config.monthly_balance * config.target_fee_pct / 100
    )
    minimum = minimum_withdrawal(config)
    maximum = maximum_withdrawals(config.monthly_balance, minimum)
    schedules = build_schedules(config)
    current = ScheduleRow(
        frequency=config.withdrawals_per_month,
        label="Sekarang",
        amount_per_withdrawal=amount,
        fee_per_withdrawal=fee,
        effective_pct=effective_pct,
        net_per_withdrawal=net,
        monthly_fee=monthly_fee,
        monthly_net=monthly_net,
        meets_target=effective_pct <= config.target_fee_pct + 1e-9,
        status=status_for(effective_pct, config.target_fee_pct),
    )
    recommended = choose_recommendation(current, schedules)
    if recommended is None:
        rec_frequency = None
        rec_label = None
        rec_fee = None
        rec_effective = None
        monthly_difference = None
        annual_difference = None
    else:
        rec_frequency = recommended.frequency
        if recommended is current:
            rec_label = "Sesuai sekarang"
        else:
            rec_label = recommended.label
        rec_fee = recommended.monthly_fee
        rec_effective = recommended.effective_pct
        monthly_difference = current.monthly_fee - recommended.monthly_fee
        annual_difference = monthly_difference * 12

    result = WithdrawalResult(
        config=config,
        amount_per_withdrawal=amount,
        percent_fee_amount=percent_part,
        fixed_fee_total=config.fixed_fee + config.bank_fee,
        fee_per_withdrawal=fee,
        net_per_withdrawal=net,
        effective_pct=effective_pct,
        status=current.status,
        monthly_fee=monthly_fee,
        monthly_net=monthly_net,
        monthly_effective_pct=monthly_effective_pct,
        annual_fee=monthly_fee * 12,
        annual_net=monthly_net * 12,
        target_monthly_fee=target_monthly_fee,
        monthly_headroom=target_monthly_fee - monthly_fee,
        minimum_withdrawal=minimum,
        maximum_withdrawals=maximum,
        recommended_frequency=rec_frequency,
        recommended_label=rec_label,
        recommended_monthly_fee=rec_fee,
        recommended_effective_pct=rec_effective,
        monthly_difference=monthly_difference,
        annual_difference=annual_difference,
        schedules=schedules,
        warnings=[],
    )
    return replace(result, warnings=build_warnings(result))


def format_rupiah(value: int) -> str:
    """Format an integer rupiah value with Indonesian thousands dots."""
    if value < 0:
        return "-Rp " + f"{abs(value):,}".replace(",", ".")
    return "Rp " + f"{value:,}".replace(",", ".")


def format_pct(value: float) -> str:
    return f"{value:.2f}".replace(".", ",") + "%"


def build_warnings(result: WithdrawalResult) -> List[str]:
    config = result.config
    warnings: List[str] = []

    if (config.percent_fee > 0
            and config.percent_fee >= config.target_fee_pct):
        warnings.append(
            f"Biaya persen {format_pct(config.percent_fee)} sudah sama atau "
            f"lebih besar dari target {format_pct(config.target_fee_pct)}, "
            "jadi frekuensi pencairan tidak bisa menurunkannya."
        )

    if result.status != STATUS_SAFE:
        warnings.append(
            f"Biaya efektif sekarang {format_pct(result.effective_pct)} "
            f"melebihi target {format_pct(config.target_fee_pct)}."
        )

    if result.minimum_withdrawal is None:
        if config.target_fee_pct == 0 and result.fixed_fee_total > 0:
            warnings.append(
                "Target 0 persen tidak bisa dicapai selama ada biaya tetap. "
                "Naikkan target atau pindah ke pencairan tanpa biaya tetap."
            )
        elif config.percent_fee >= config.target_fee_pct:
            warnings.append(
                "Nominal minimum tidak bisa dihitung karena biaya persen "
                "saja sudah melewati target."
            )
        else:
            warnings.append(
                "Nominal minimum melebihi batas perhitungan tool. Periksa "
                "biaya tetap dan target biaya."
            )
    elif (result.minimum_withdrawal > 0
          and config.monthly_balance < result.minimum_withdrawal):
        warnings.append(
            f"Saldo bulanan {format_rupiah(config.monthly_balance)} di bawah "
            f"nominal minimum {format_rupiah(result.minimum_withdrawal)}, "
            "gabungkan pencairan dua bulan atau kurangi biaya tetap."
        )

    if result.recommended_frequency is None:
        warnings.append(
            "Tidak ada jadwal yang memenuhi target biaya. Kurangi biaya "
            "tetap, naikkan target, atau pindah ke kanal pencairan lain."
        )
    elif result.recommended_frequency != config.withdrawals_per_month:
        warnings.append(
            f"Turunkan frekuensi ke {result.recommended_label} "
            f"({result.recommended_frequency} kali per bulan) untuk "
            f"menghemat {format_rupiah(result.monthly_difference or 0)} "
            "per bulan."
        )

    if result.fixed_fee_total == 0:
        warnings.append(
            "Tidak ada biaya tetap per pencairan, sehingga frekuensi tidak "
            "menambah biaya tetap."
        )

    if config.withdrawals_per_month == 1:
        warnings.append(
            "Pencairan bulanan memberi biaya paling rendah, tetapi kas "
            "tertahan paling lama."
        )

    return warnings
