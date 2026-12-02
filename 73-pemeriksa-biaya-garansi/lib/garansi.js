'use strict';

const EPSILON = 1e-9;
const MAX_TEXT = 120;
const SCENARIO_CLAIM_RATES = [2, 4, 6, 8, 12, 18];

const LIMITS = {
  max_units: 1000000,
  max_price: 10000000000,
  max_unit_cost: 1000000000,
  max_warranty_months: 60,
  max_claim_rate_pct: 100,
  max_per_claim_cost: 1000000,
  max_reserve_months: 36,
  max_reserve: 1000000000000,
  max_target_margin_pct: 90,
  max_fee_pct: 40,
  max_other_cost_per_unit: 1000000,
};

const CLAIM_STATUS_LABELS = {
  safe: 'Aman',
  above_target: 'Di atas target',
  loss: 'Rugi',
};

const RESERVE_STATUS_LABELS = {
  ok: 'Cadangan aman',
  thin: 'Cadangan tipis',
  short: 'Cadangan kurang',
};

const ASSUMPTIONS = [
  'Tingkat klaim adalah persentase unit terjual per bulan yang mengajukan garansi.',
  'Klaim dibagi menjadi penggantian unit dan perbaikan sesuai porsi penggantian.',
  'Biaya per klaim mencakup biaya penggantian atau perbaikan, ongkir dua arah, dan admin.',
  'HPP unit yang dikirim sebagai pengganti memakai biaya unit pengganti, bukan HPP awal.',
  'Biaya garansi bulanan dihitung dari volume dan tingkat klaim yang stabil, ' +
  'bukan riwayat per unit.',
  'Target cadangan adalah biaya garansi bulanan dikali bulan cadangan yang dipilih seller.',
  'Estimasi kewajiban garansi adalah biaya garansi bulanan dikali masa garansi, ' +
  'bukan angka akuntansi resmi.',
  'Batas klaim dihitung dari margin kotor per unit setelah komisi, HPP, dan biaya lain, ' +
  'lalu dikurangi target margin.',
  'Harga minimum untuk target margin memakai asumsi komisi dan biaya lain tetap.',
  'Belum termasuk pajak, retur, refund, biaya penyimpanan, dan bunga pinjaman.',
  'Tool tidak melakukan panggilan jaringan ke marketplace dan tidak menyimpan data pengguna.',
];

const SCOPE_NOTE =
  'Tool membantu menghitung biaya klaim garansi, cadangan, dan batas klaim yang masih ' +
  'sesuai target margin. Tool tidak menetapkan kebijakan garansi platform.';

const DISCLAIMER =
  'Angka adalah estimasi dari input Anda, bukan laporan akuntansi atau cadangan resmi. ' +
  'Cocokkan dengan riwayat klaim, tagihan perbaikan, dan laporan keuangan sebelum ' +
  'mengambil keputusan.';

const FIELD_LABELS = {
  units_sold_per_month: 'Unit terjual per bulan',
  selling_price: 'Harga jual',
  unit_cost: 'HPP per unit',
  warranty_months: 'Masa garansi',
  claim_rate_pct: 'Tingkat klaim',
  replacement_share_pct: 'Porsi penggantian',
  replacement_cost: 'Biaya unit pengganti',
  repair_cost: 'Biaya perbaikan',
  shipping_cost_per_claim: 'Ongkir per klaim',
  admin_cost_per_claim: 'Biaya admin per klaim',
  reserve_months: 'Bulan cadangan',
  current_reserve: 'Cadangan saat ini',
  target_margin_pct: 'Target margin',
  platform_fee_pct: 'Komisi platform',
  other_cost_per_unit: 'Biaya lain per unit',
};

function cleanText(value, max) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

function parseNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  if (!Number.isFinite(number)) return NaN;
  return number;
}

function numOr(value, fallback) {
  const number = parseNumber(value);
  if (number === null) return fallback;
  return number;
}

function round2(value) {
  return Math.round((value + EPSILON) * 100) / 100;
}

function formatNumber(value) {
  return new Intl.NumberFormat('id-ID').format(Math.round(value));
}

function formatRupiah(value) {
  const number = Number(value) || 0;
  const sign = number < 0 ? '-Rp ' : 'Rp ';
  return sign + formatNumber(Math.abs(number));
}

function formatDecimal(value) {
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function normalizeInput(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};

  return {
    product_label: cleanText(source.product_label, MAX_TEXT),
    units_sold_per_month: numOr(source.units_sold_per_month, 300),
    selling_price: numOr(source.selling_price, 250000),
    unit_cost: numOr(source.unit_cost, 140000),
    warranty_months: numOr(source.warranty_months, 12),
    claim_rate_pct: numOr(source.claim_rate_pct, 6),
    replacement_share_pct: numOr(source.replacement_share_pct, 60),
    replacement_cost: numOr(source.replacement_cost, 150000),
    repair_cost: numOr(source.repair_cost, 45000),
    shipping_cost_per_claim: numOr(source.shipping_cost_per_claim, 24000),
    admin_cost_per_claim: numOr(source.admin_cost_per_claim, 8000),
    reserve_months: numOr(source.reserve_months, 3),
    current_reserve: numOr(source.current_reserve, 3000000),
    target_margin_pct: numOr(source.target_margin_pct, 25),
    platform_fee_pct: numOr(source.platform_fee_pct, 8),
    other_cost_per_unit: numOr(source.other_cost_per_unit, 6000),
  };
}

function requireInteger(value, label, min, max, maxMessage) {
  if (!Number.isInteger(value) || value < min) {
    throw new Error(label + ' harus bilangan bulat ' + min + ' atau lebih.');
  }
  if (value > max) {
    throw new Error(label + ' ' + (maxMessage || 'maksimal ' + max + '.'));
  }
}

function requireNumber(value, label, min, max) {
  if (!Number.isFinite(value) || value < min) {
    throw new Error(label + ' harus berupa angka ' + min + ' atau lebih.');
  }
  if (value > max) {
    throw new Error(label + ' terlalu besar.');
  }
}

function validateInput(input) {
  requireInteger(
    input.units_sold_per_month,
    FIELD_LABELS.units_sold_per_month,
    0,
    LIMITS.max_units
  );

  if (!Number.isFinite(input.selling_price) || input.selling_price <= 0) {
    throw new Error(FIELD_LABELS.selling_price + ' harus lebih dari 0.');
  }
  if (input.selling_price > LIMITS.max_price) {
    throw new Error(FIELD_LABELS.selling_price + ' terlalu besar.');
  }

  requireNumber(
    input.unit_cost,
    FIELD_LABELS.unit_cost,
    0,
    LIMITS.max_unit_cost
  );

  requireInteger(
    input.warranty_months,
    FIELD_LABELS.warranty_months,
    1,
    LIMITS.max_warranty_months,
    'maksimal ' + LIMITS.max_warranty_months + ' bulan.'
  );

  if (!Number.isFinite(input.claim_rate_pct) || input.claim_rate_pct < 0) {
    throw new Error(FIELD_LABELS.claim_rate_pct + ' harus berupa angka 0 atau lebih.');
  }
  if (input.claim_rate_pct > LIMITS.max_claim_rate_pct) {
    throw new Error(
      FIELD_LABELS.claim_rate_pct + ' maksimal ' + LIMITS.max_claim_rate_pct + ' persen.'
    );
  }

  if (!Number.isFinite(input.replacement_share_pct) ||
      input.replacement_share_pct < 0) {
    throw new Error(
      FIELD_LABELS.replacement_share_pct + ' harus berupa angka 0 atau lebih.'
    );
  }
  if (input.replacement_share_pct > 100) {
    throw new Error(FIELD_LABELS.replacement_share_pct + ' maksimal 100 persen.');
  }

  requireNumber(
    input.replacement_cost,
    FIELD_LABELS.replacement_cost,
    0,
    LIMITS.max_unit_cost
  );
  requireNumber(input.repair_cost, FIELD_LABELS.repair_cost, 0, LIMITS.max_unit_cost);

  ['shipping_cost_per_claim', 'admin_cost_per_claim'].forEach((key) => {
    requireNumber(input[key], FIELD_LABELS[key], 0, LIMITS.max_per_claim_cost);
  });

  requireInteger(
    input.reserve_months,
    FIELD_LABELS.reserve_months,
    0,
    LIMITS.max_reserve_months,
    'maksimal ' + LIMITS.max_reserve_months + ' bulan.'
  );

  requireNumber(
    input.current_reserve,
    FIELD_LABELS.current_reserve,
    0,
    LIMITS.max_reserve
  );

  if (!Number.isFinite(input.target_margin_pct) || input.target_margin_pct < 0) {
    throw new Error(FIELD_LABELS.target_margin_pct + ' harus berupa angka 0 atau lebih.');
  }
  if (input.target_margin_pct > LIMITS.max_target_margin_pct) {
    throw new Error(
      FIELD_LABELS.target_margin_pct + ' maksimal ' +
      LIMITS.max_target_margin_pct + ' persen.'
    );
  }

  if (!Number.isFinite(input.platform_fee_pct) || input.platform_fee_pct < 0) {
    throw new Error(FIELD_LABELS.platform_fee_pct + ' harus berupa angka 0 atau lebih.');
  }
  if (input.platform_fee_pct > LIMITS.max_fee_pct) {
    throw new Error(
      FIELD_LABELS.platform_fee_pct + ' maksimal ' + LIMITS.max_fee_pct + ' persen.'
    );
  }

  if (input.target_margin_pct + input.platform_fee_pct >= 100) {
    throw new Error(
      'Target margin ditambah komisi platform harus kurang dari 100 persen.'
    );
  }

  requireNumber(
    input.other_cost_per_unit,
    FIELD_LABELS.other_cost_per_unit,
    0,
    LIMITS.max_other_cost_per_unit
  );
}

function evaluateClaimRate(input, claimRatePct) {
  const claims = round2(input.units_sold_per_month * claimRatePct / 100);
  const replacementClaims = round2(claims * input.replacement_share_pct / 100);
  const repairClaims = round2(claims - replacementClaims);
  const replacementTotal = round2(replacementClaims * input.replacement_cost);
  const repairTotal = round2(repairClaims * input.repair_cost);
  const shippingTotal = round2(claims * input.shipping_cost_per_claim);
  const adminTotal = round2(claims * input.admin_cost_per_claim);
  const monthlyCost = round2(
    replacementTotal + repairTotal + shippingTotal + adminTotal
  );
  const annualCost = round2(monthlyCost * 12);
  const costPerUnit = input.units_sold_per_month > 0
    ? round2(monthlyCost / input.units_sold_per_month)
    : null;
  const costPctOfPrice = costPerUnit !== null
    ? round2(costPerUnit / input.selling_price * 100)
    : null;
  const costPerClaim = claims > 0 ? round2(monthlyCost / claims) : null;

  return {
    claim_rate_pct: claimRatePct,
    claims_per_month: claims,
    replacement_claims: replacementClaims,
    repair_claims: repairClaims,
    replacement_cost_total: replacementTotal,
    repair_cost_total: repairTotal,
    shipping_cost_total: shippingTotal,
    admin_cost_total: adminTotal,
    monthly_cost: monthlyCost,
    annual_cost: annualCost,
    cost_per_unit: costPerUnit,
    cost_pct_of_price: costPctOfPrice,
    cost_per_claim: costPerClaim,
  };
}

function buildOperations(input) {
  const revenue = round2(input.units_sold_per_month * input.selling_price);
  const platformFee = round2(revenue * input.platform_fee_pct / 100);
  const productCost = round2(input.units_sold_per_month * input.unit_cost);
  const otherCost = round2(
    input.units_sold_per_month * input.other_cost_per_unit
  );
  const grossProfitBeforeWarranty = round2(
    revenue - platformFee - productCost - otherCost
  );

  return {
    revenue,
    platform_fee: platformFee,
    product_cost: productCost,
    other_cost: otherCost,
    gross_profit_before_warranty: grossProfitBeforeWarranty,
  };
}

function buildProfit(operations, current) {
  const netProfit = round2(
    operations.gross_profit_before_warranty - current.monthly_cost
  );
  const netMarginPct = operations.revenue > 0
    ? round2(netProfit / operations.revenue * 100)
    : 0;

  return {
    net_profit: netProfit,
    net_margin_pct: netMarginPct,
  };
}

function buildMargins(input, current) {
  const grossMarginPerUnit = round2(
    input.selling_price * (1 - input.platform_fee_pct / 100) -
    input.unit_cost - input.other_cost_per_unit
  );
  const targetMarginPerUnit = round2(
    input.selling_price * input.target_margin_pct / 100
  );
  const budgetPerUnit = round2(grossMarginPerUnit - targetMarginPerUnit);
  const costPerClaim = current.cost_per_claim;

  let maxClaimsPerMonth = null;
  let maxClaimRatePct = null;
  if (costPerClaim !== null && costPerClaim > 0) {
    maxClaimsPerMonth = budgetPerUnit > 0
      ? round2(budgetPerUnit * input.units_sold_per_month / costPerClaim)
      : 0;
    maxClaimRatePct = input.units_sold_per_month > 0
      ? round2(maxClaimsPerMonth / input.units_sold_per_month * 100)
      : null;
  }

  const breakEvenClaimRatePct = costPerClaim !== null && costPerClaim > 0
    ? round2(grossMarginPerUnit / costPerClaim * 100)
    : null;

  const denominator = 1 - input.platform_fee_pct / 100 -
    input.target_margin_pct / 100;
  const requiredPriceForTarget = denominator > 0 && current.cost_per_unit !== null
    ? round2(
      (input.unit_cost + input.other_cost_per_unit + current.cost_per_unit) /
      denominator
    )
    : null;
  const priceGap = requiredPriceForTarget === null
    ? null
    : round2(requiredPriceForTarget - input.selling_price);

  return {
    gross_margin_per_unit: grossMarginPerUnit,
    target_margin_per_unit: targetMarginPerUnit,
    warranty_budget_per_unit: budgetPerUnit,
    max_claims_per_month: maxClaimsPerMonth,
    max_claim_rate_pct: maxClaimRatePct,
    break_even_claim_rate_pct: breakEvenClaimRatePct,
    required_price_for_target: requiredPriceForTarget,
    price_gap: priceGap,
  };
}

function reserveStatus(currentReserve, target) {
  if (target <= 0) return 'ok';
  if (currentReserve + EPSILON >= target) return 'ok';
  if (currentReserve + EPSILON >= target * 0.6) return 'thin';
  return 'short';
}

function buildReserve(input, current) {
  const target = round2(current.monthly_cost * input.reserve_months);
  const gap = round2(target - input.current_reserve);
  const coverageMonths = current.monthly_cost > 0
    ? round2(input.current_reserve / current.monthly_cost)
    : null;
  const fullLiability = round2(current.monthly_cost * input.warranty_months);
  const liabilityGap = round2(fullLiability - input.current_reserve);
  const liabilityCoveragePct = fullLiability > 0
    ? round2(input.current_reserve / fullLiability * 100)
    : null;
  const status = reserveStatus(input.current_reserve, target);

  return {
    target,
    gap,
    coverage_months: coverageMonths,
    full_liability: fullLiability,
    liability_gap: liabilityGap,
    liability_coverage_pct: liabilityCoveragePct,
    status,
    status_label: RESERVE_STATUS_LABELS[status],
  };
}

function buildScenarios(input, operations, margins) {
  return SCENARIO_CLAIM_RATES.map((rate) => {
    const cost = evaluateClaimRate(input, rate);
    const netProfit = round2(
      operations.gross_profit_before_warranty - cost.monthly_cost
    );
    const netMarginPct = operations.revenue > 0
      ? round2(netProfit / operations.revenue * 100)
      : 0;

    let status = 'safe';
    if (netProfit < 0) {
      status = 'loss';
    } else if (
      margins.max_claim_rate_pct !== null &&
      rate > margins.max_claim_rate_pct
    ) {
      status = 'above_target';
    }

    return {
      claim_rate_pct: rate,
      claims_per_month: cost.claims_per_month,
      monthly_cost: cost.monthly_cost,
      annual_cost: cost.annual_cost,
      cost_per_unit: cost.cost_per_unit,
      cost_pct_of_price: cost.cost_pct_of_price,
      net_profit: netProfit,
      net_margin_pct: netMarginPct,
      status,
      status_label: CLAIM_STATUS_LABELS[status],
      is_actual: rate === input.claim_rate_pct,
    };
  });
}

function buildWarnings(input, current, operations, profit, margins, reserve) {
  const warnings = [];

  if (input.units_sold_per_month === 0) {
    warnings.push(
      'Belum ada unit terjual. Biaya garansi per unit tidak bisa dihitung.'
    );
    return warnings;
  }

  if (reserve.status === 'short') {
    warnings.push(
      'Cadangan garansi ' + formatRupiah(input.current_reserve) + ' kurang ' +
      formatRupiah(Math.abs(reserve.gap)) + ' dari target ' + input.reserve_months +
      ' bulan sebesar ' + formatRupiah(reserve.target) + '.'
    );
  } else if (reserve.status === 'thin') {
    warnings.push(
      'Cadangan garansi ' + formatRupiah(input.current_reserve) + ' baru menutup ' +
      formatDecimal(reserve.coverage_months) + ' bulan biaya garansi, di bawah target ' +
      input.reserve_months + ' bulan sebesar ' + formatRupiah(reserve.target) + '.'
    );
  }

  if (reserve.liability_coverage_pct !== null &&
      reserve.liability_coverage_pct < 100) {
    warnings.push(
      'Estimasi kewajiban garansi ' + input.warranty_months + ' bulan ' +
      formatRupiah(reserve.full_liability) + '. Cadangan saat ini menutup ' +
      formatDecimal(reserve.liability_coverage_pct) + ' persen.'
    );
  }

  if (input.reserve_months < input.warranty_months) {
    warnings.push(
      'Kebijakan cadangan ' + input.reserve_months + ' bulan lebih pendek dari masa ' +
      'garansi ' + input.warranty_months + ' bulan. Klaim bisa datang setelah cadangan habis.'
    );
  }

  if (reserve.coverage_months !== null && reserve.coverage_months < 1) {
    warnings.push(
      'Cadangan hanya menutup ' + formatDecimal(reserve.coverage_months) +
      ' bulan biaya garansi. Satu bulan klaim bisa menghabiskan cadangan.'
    );
  }

  if (input.replacement_cost >= input.selling_price * 0.5) {
    warnings.push(
      'Biaya unit pengganti ' + formatRupiah(input.replacement_cost) + ' setara ' +
      formatDecimal(input.replacement_cost / input.selling_price * 100) +
      ' persen harga jual. Cek opsi perbaikan atau negosiasi harga unit pengganti.'
    );
  }

  if (current.cost_pct_of_price !== null && current.cost_pct_of_price > 5) {
    warnings.push(
      'Biaya garansi ' + formatDecimal(current.cost_pct_of_price) +
      ' persen dari harga jual, di atas 5 persen.'
    );
  }

  if (margins.max_claim_rate_pct !== null &&
      input.claim_rate_pct > margins.max_claim_rate_pct) {
    warnings.push(
      'Tingkat klaim ' + formatDecimal(input.claim_rate_pct) + ' persen di atas batas ' +
      formatDecimal(margins.max_claim_rate_pct) + ' persen agar target margin ' +
      formatDecimal(input.target_margin_pct) + ' persen tercapai.'
    );
  }

  if (margins.break_even_claim_rate_pct !== null &&
      input.claim_rate_pct > margins.break_even_claim_rate_pct) {
    warnings.push(
      'Tingkat klaim ' + formatDecimal(input.claim_rate_pct) +
      ' persen melewati titik balik ' +
      formatDecimal(margins.break_even_claim_rate_pct) +
      ' persen. Setiap klaim tambahan menambah rugi.'
    );
  }

  if (operations.revenue > 0 &&
      profit.net_margin_pct < input.target_margin_pct) {
    warnings.push(
      'Margin setelah garansi ' + formatDecimal(profit.net_margin_pct) +
      ' persen di bawah target ' + formatDecimal(input.target_margin_pct) + ' persen.'
    );
  }

  return warnings.filter((item, index) => warnings.indexOf(item) === index);
}

function buildVerdict(input, current, operations, profit, margins, reserve) {
  if (input.units_sold_per_month === 0) {
    return {
      level: 'muted',
      label: 'Belum ada penjualan',
      note: 'Isi jumlah unit terjual per bulan untuk menghitung biaya garansi, ' +
        'cadangan, dan batas klaim.',
    };
  }

  if (profit.net_profit < 0) {
    return {
      level: 'ember',
      label: 'Rugi setelah klaim garansi',
      note: 'Biaya garansi ' + formatRupiah(current.monthly_cost) +
        ' per bulan melebihi laba kotor ' +
        formatRupiah(operations.gross_profit_before_warranty) +
        '. Margin menjadi ' + formatDecimal(profit.net_margin_pct) + ' persen.',
    };
  }

  if (reserve.status === 'short') {
    return {
      level: 'ember',
      label: 'Cadangan garansi kurang',
      note: 'Cadangan ' + formatRupiah(input.current_reserve) + ' kurang ' +
        formatRupiah(Math.abs(reserve.gap)) + ' dari target ' + input.reserve_months +
        ' bulan sebesar ' + formatRupiah(reserve.target) + '. Estimasi kewajiban ' +
        input.warranty_months + ' bulan ' + formatRupiah(reserve.full_liability) + '.',
    };
  }

  if (margins.max_claim_rate_pct !== null &&
      input.claim_rate_pct > margins.max_claim_rate_pct) {
    return {
      level: 'signal',
      label: 'Klaim di atas target margin',
      note: 'Tingkat klaim ' + formatDecimal(input.claim_rate_pct) +
        ' persen melewati batas ' + formatDecimal(margins.max_claim_rate_pct) +
        ' persen agar target margin ' + formatDecimal(input.target_margin_pct) +
        ' persen tercapai. Margin saat ini ' +
        formatDecimal(profit.net_margin_pct) + ' persen.',
    };
  }

  if (reserve.status === 'thin') {
    return {
      level: 'signal',
      label: 'Cadangan garansi tipis',
      note: 'Cadangan ' + formatRupiah(input.current_reserve) + ' baru menutup ' +
        formatDecimal(reserve.coverage_months) + ' bulan biaya garansi. Target ' +
        input.reserve_months + ' bulan adalah ' + formatRupiah(reserve.target) + '.',
    };
  }

  return {
    level: 'ok',
    label: 'Cadangan garansi aman',
    note: 'Cadangan ' + formatRupiah(input.current_reserve) + ' menutup ' +
      formatDecimal(reserve.coverage_months) + ' bulan biaya garansi. Biaya per unit ' +
      formatRupiah(current.cost_per_unit) + ' atau ' +
      formatDecimal(current.cost_pct_of_price) + ' persen harga jual.',
  };
}

function buildRecommendations(
  input,
  current,
  operations,
  profit,
  margins,
  reserve,
  scenarios
) {
  const list = [];

  if (input.units_sold_per_month === 0) {
    list.push(
      'Isi unit terjual per bulan lebih dari 0 agar biaya garansi per unit bisa dihitung.'
    );
    list.push(DISCLAIMER);
    return list;
  }

  if (reserve.gap > 0) {
    list.push(
      'Sisihkan ' + formatRupiah(reserve.gap) + ' lagi untuk mencapai target cadangan ' +
      input.reserve_months + ' bulan sebesar ' + formatRupiah(reserve.target) + '.'
    );
  } else {
    list.push(
      'Cadangan ' + formatRupiah(input.current_reserve) + ' sudah melewati target ' +
      input.reserve_months + ' bulan sebesar ' + formatRupiah(reserve.target) +
      ' dengan kelebihan ' + formatRupiah(Math.abs(reserve.gap)) + '.'
    );
  }

  list.push(
    'Biaya garansi ' + formatRupiah(current.monthly_cost) + ' per bulan atau ' +
    formatRupiah(current.cost_per_unit) + ' per unit (' +
    formatDecimal(current.cost_pct_of_price) + ' persen harga jual).'
  );

  if (margins.max_claim_rate_pct !== null) {
    list.push(
      'Batas klaim agar margin target ' + formatDecimal(input.target_margin_pct) +
      ' persen tercapai adalah ' + formatDecimal(margins.max_claim_rate_pct) +
      ' persen dari unit terjual, setara ' +
      formatDecimal(margins.max_claims_per_month) + ' klaim per bulan. Klaim saat ini ' +
      formatDecimal(input.claim_rate_pct) + ' persen.'
    );
  }

  if (margins.required_price_for_target !== null) {
    if (margins.price_gap > 0) {
      list.push(
        'Harga minimum untuk mencapai target margin setelah garansi ' +
        formatRupiah(margins.required_price_for_target) + '. Harga sekarang ' +
        formatRupiah(input.selling_price) + ', perlu naik ' +
        formatRupiah(margins.price_gap) + '.'
      );
    } else {
      list.push(
        'Harga minimum untuk mencapai target margin setelah garansi ' +
        formatRupiah(margins.required_price_for_target) + '. Harga sekarang ' +
        formatRupiah(input.selling_price) + ', masih ada ruang ' +
        formatRupiah(Math.abs(margins.price_gap)) + '.'
      );
    }
  }

  list.push(
    'Estimasi kewajiban garansi berjalan ' + input.warranty_months + ' bulan adalah ' +
    formatRupiah(reserve.full_liability) + '. Cadangan ' + input.reserve_months +
    ' bulan baru menutup ' + formatRupiah(reserve.target) + '.'
  );

  const worst = scenarios[scenarios.length - 1];
  list.push(
    'Pada klaim ' + formatDecimal(worst.claim_rate_pct) + ' persen, biaya garansi ' +
    'menjadi ' + formatRupiah(worst.monthly_cost) + ' per bulan dan margin turun ke ' +
    formatDecimal(worst.net_margin_pct) + ' persen.'
  );

  if (input.replacement_share_pct >= 50) {
    list.push(
      'Sebagian besar klaim ditangani dengan unit pengganti (' +
      formatDecimal(input.replacement_share_pct) + ' persen). Negosiasi biaya ' +
      'pengganti atau tambah opsi perbaikan untuk menurunkan biaya per klaim.'
    );
  }

  if (profit.net_margin_pct < input.target_margin_pct) {
    list.push(
      'Margin setelah garansi ' + formatDecimal(profit.net_margin_pct) +
      ' persen masih di bawah target ' + formatDecimal(input.target_margin_pct) +
      ' persen. Naikkan harga, turunkan biaya klaim, atau kurangi porsi penggantian.'
    );
  }

  list.push(DISCLAIMER);
  return list.filter((item, index) => list.indexOf(item) === index);
}

function analyze(raw) {
  const input = normalizeInput(raw);
  validateInput(input);

  const operations = buildOperations(input);
  const current = evaluateClaimRate(input, input.claim_rate_pct);
  const profit = buildProfit(operations, current);
  const margins = buildMargins(input, current);
  const reserve = buildReserve(input, current);
  const scenarios = buildScenarios(input, operations, margins);
  const warnings = buildWarnings(
    input,
    current,
    operations,
    profit,
    margins,
    reserve
  );
  const verdict = buildVerdict(
    input,
    current,
    operations,
    profit,
    margins,
    reserve
  );
  const recommendations = buildRecommendations(
    input,
    current,
    operations,
    profit,
    margins,
    reserve,
    scenarios
  );

  return {
    input,
    operations,
    current,
    profit,
    margins,
    reserve,
    scenarios,
    verdict,
    recommendations,
    warnings,
    assumptions: ASSUMPTIONS,
    scope_note: SCOPE_NOTE,
    disclaimer: DISCLAIMER,
  };
}

function csvEscape(value) {
  let text = value == null ? '' : String(value);
  if (/^[=+\-@]/.test(text)) text = "'" + text;
  if (/[",\n]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
  return text;
}

function csvRows(raw) {
  const result = analyze(raw);
  const header = [
    'produk',
    'unit_terjual',
    'masa_garansi_bulan',
    'klaim_persen',
    'klaim_per_bulan',
    'biaya_bulanan',
    'biaya_per_unit',
    'biaya_persen_harga',
    'net_profit',
    'margin_persen',
    'cadangan_target',
    'cadangan_saat_ini',
    'status',
  ];

  const lines = [header.join(',')];
  result.scenarios.forEach((scenario) => {
    lines.push([
      result.input.product_label || 'Produk',
      result.input.units_sold_per_month,
      result.input.warranty_months,
      scenario.claim_rate_pct,
      scenario.claims_per_month,
      scenario.monthly_cost,
      scenario.cost_per_unit,
      scenario.cost_pct_of_price,
      scenario.net_profit,
      scenario.net_margin_pct,
      result.reserve.target,
      result.input.current_reserve,
      scenario.status,
    ].map(csvEscape).join(','));
  });

  return lines.join('\n');
}

function example() {
  return {
    product_label: 'Lampu meja portabel',
    units_sold_per_month: 300,
    selling_price: 250000,
    unit_cost: 140000,
    warranty_months: 12,
    claim_rate_pct: 6,
    replacement_share_pct: 60,
    replacement_cost: 150000,
    repair_cost: 45000,
    shipping_cost_per_claim: 24000,
    admin_cost_per_claim: 8000,
    reserve_months: 3,
    current_reserve: 3000000,
    target_margin_pct: 25,
    platform_fee_pct: 8,
    other_cost_per_unit: 6000,
  };
}

function meta() {
  return {
    limits: LIMITS,
    scenario_claim_rates: SCENARIO_CLAIM_RATES,
    claim_status_labels: CLAIM_STATUS_LABELS,
    reserve_status_labels: RESERVE_STATUS_LABELS,
    formula:
      'biaya klaim = klaim penggantian x biaya penggantian + klaim perbaikan x ' +
      'biaya perbaikan + ongkir + admin',
    unit_formula:
      'biaya per unit = biaya garansi bulanan / unit terjual per bulan',
    reserve_formula:
      'target cadangan = biaya garansi bulanan x bulan cadangan',
    limit_formula:
      'batas klaim = (margin kotor per unit - target margin per unit) / biaya per klaim',
    assumptions: ASSUMPTIONS,
    scope_note: SCOPE_NOTE,
    disclaimer: DISCLAIMER,
  };
}

module.exports = {
  meta,
  example,
  analyze,
  csvRows,
  normalizeInput,
  validateInput,
  evaluateClaimRate,
  buildOperations,
  buildProfit,
  buildMargins,
  buildReserve,
  buildScenarios,
  buildWarnings,
  buildVerdict,
  buildRecommendations,
  reserveStatus,
  LIMITS,
  SCENARIO_CLAIM_RATES,
  CLAIM_STATUS_LABELS,
  RESERVE_STATUS_LABELS,
  ASSUMPTIONS,
  SCOPE_NOTE,
  DISCLAIMER,
};
