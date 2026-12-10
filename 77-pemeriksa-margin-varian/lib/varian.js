'use strict';

const EPSILON = 1e-9;
const MAX_TEXT = 120;
const MAX_SKU = 40;
const MAX_VARIANTS = 30;
const PRICE_SCENARIO_CHANGES = [-10, -5, 0, 5, 10];

const LIMITS = {
  max_variants: MAX_VARIANTS,
  max_price: 10000000000,
  max_unit_cost: 1000000000,
  max_units: 1000000,
  max_return_rate_pct: 100,
  max_return_cost: 1000000,
  max_fee_pct: 40,
  max_packaging_cost: 1000000,
  max_ad_spend: 1000000000000,
  max_target_margin_pct: 90,
};

const STATUS_LABELS = {
  healthy: 'Sehat',
  below_target: 'Di bawah target',
  loss: 'Rugi',
  no_sales: 'Belum ada penjualan',
};

const ASSUMPTIONS = [
  'Satu listing bisa berisi beberapa varian dengan harga, HPP, volume, dan retur ' +
  'yang berbeda.',
  'Omzet varian adalah harga jual dikali unit terjual pada periode yang sama.',
  'Komisi platform adalah persentase omzet. Biaya tetap per pesanan tidak dipisahkan.',
  'Biaya kemasan dihitung per unit terjual dan dianggap sama untuk semua varian.',
  'Tingkat retur adalah persentase unit terjual yang kembali pada periode yang sama.',
  'Biaya retur per unit mencakup ongkir dua arah, pemeriksaan, dan pengemasan ulang.',
  'Anggaran iklan dialokasikan menurut porsi omzet. Jika omzet nol, alokasi memakai ' +
  'porsi unit terjual.',
  'Harga impas adalah harga saat laba varian nol setelah komisi, HPP, kemasan, retur, ' +
  'dan alokasi iklan.',
  'Harga target adalah harga saat margin varian mencapai target margin yang dipilih.',
  'Skenario harga mengubah harga semua varian dengan persentase yang sama dan ' +
  'menganggap unit terjual tetap.',
  'Potensi tambahan laba adalah selisih harga target dikali unit terjual, bukan ' +
  'perkiraan laba setelah perubahan permintaan.',
  'Belum termasuk pajak, biaya gudang, gaji tetap, dan bunga pinjaman.',
  'Tool tidak melakukan panggilan jaringan ke marketplace dan tidak menyimpan data pengguna.',
];

const SCOPE_NOTE =
  'Tool membantu memeriksa laba per varian dan menandai varian yang menekan margin. ' +
  'Tool tidak menetapkan harga atau kebijakan platform.';

const DISCLAIMER =
  'Angka adalah estimasi dari input Anda, bukan laporan akuntansi. Cocokkan dengan ' +
  'laporan penjualan, biaya retur, dan tagihan iklan sebelum mengubah harga.';

const FIELD_LABELS = {
  platform_fee_pct: 'Komisi platform',
  packaging_cost_per_unit: 'Biaya kemasan per unit',
  ad_spend_per_month: 'Anggaran iklan per bulan',
  target_margin_pct: 'Target margin',
  sku: 'SKU',
  name: 'Nama varian',
  price: 'Harga jual',
  unit_cost: 'HPP per unit',
  units_sold: 'Unit terjual',
  return_rate_pct: 'Tingkat retur',
  return_cost: 'Biaya retur per unit',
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

function formatPercent(value) {
  return formatDecimal(value) + ' persen';
}

function exampleVariants() {
  return [
    {
      sku: 'KAOS-S',
      name: 'Kaos polos S',
      price: 75000,
      unit_cost: 38000,
      units_sold: 120,
      return_rate_pct: 2,
      return_cost: 22000,
    },
    {
      sku: 'KAOS-M',
      name: 'Kaos polos M',
      price: 79000,
      unit_cost: 40000,
      units_sold: 260,
      return_rate_pct: 3,
      return_cost: 22000,
    },
    {
      sku: 'KAOS-L',
      name: 'Kaos polos L',
      price: 85000,
      unit_cost: 43000,
      units_sold: 210,
      return_rate_pct: 4,
      return_cost: 22000,
    },
    {
      sku: 'KAOS-XL',
      name: 'Kaos polos XL',
      price: 92000,
      unit_cost: 60000,
      units_sold: 90,
      return_rate_pct: 7,
      return_cost: 22000,
    },
    {
      sku: 'KAOS-XXL',
      name: 'Kaos polos XXL',
      price: 99000,
      unit_cost: 82000,
      units_sold: 45,
      return_rate_pct: 14,
      return_cost: 22000,
    },
  ];
}

function example() {
  return {
    product_label: 'Kaos polos katun 30s',
    platform_fee_pct: 8,
    packaging_cost_per_unit: 1800,
    ad_spend_per_month: 4500000,
    target_margin_pct: 20,
    variants: exampleVariants(),
  };
}

function normalizeVariant(raw, index) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const fallbackSku = 'VAR-' + (index + 1);
  const fallbackName = 'Varian ' + (index + 1);

  return {
    sku: cleanText(source.sku, MAX_SKU) || fallbackSku,
    name: cleanText(source.name, MAX_TEXT) || fallbackName,
    price: numOr(source.price, 75000),
    unit_cost: numOr(source.unit_cost, 38000),
    units_sold: numOr(source.units_sold, 100),
    return_rate_pct: numOr(source.return_rate_pct, 2),
    return_cost: numOr(source.return_cost, 22000),
  };
}

function normalizeInput(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const rawVariants = Array.isArray(source.variants)
    ? source.variants
    : exampleVariants();

  return {
    product_label: cleanText(source.product_label, MAX_TEXT),
    platform_fee_pct: numOr(source.platform_fee_pct, 8),
    packaging_cost_per_unit: numOr(source.packaging_cost_per_unit, 1800),
    ad_spend_per_month: numOr(source.ad_spend_per_month, 4500000),
    target_margin_pct: numOr(source.target_margin_pct, 20),
    variants: rawVariants.map((variant, index) => normalizeVariant(variant, index)),
  };
}

function requireNumber(value, label, min, max) {
  if (!Number.isFinite(value) || value < min) {
    throw new Error(label + ' harus berupa angka ' + min + ' atau lebih.');
  }
  if (value > max) {
    throw new Error(label + ' terlalu besar.');
  }
}

function requireInteger(value, label, min, max, maxMessage) {
  if (!Number.isInteger(value) || value < min) {
    throw new Error(label + ' harus bilangan bulat ' + min + ' atau lebih.');
  }
  if (value > max) {
    throw new Error(label + ' ' + (maxMessage || 'terlalu besar.'));
  }
}

function validateInput(input) {
  if (!Array.isArray(input.variants) || input.variants.length < 1) {
    throw new Error('Minimal satu varian harus diisi.');
  }
  if (input.variants.length > LIMITS.max_variants) {
    throw new Error('Jumlah varian maksimal ' + LIMITS.max_variants + '.');
  }

  if (!Number.isFinite(input.platform_fee_pct) || input.platform_fee_pct < 0) {
    throw new Error(FIELD_LABELS.platform_fee_pct + ' harus berupa angka 0 atau lebih.');
  }
  if (input.platform_fee_pct > LIMITS.max_fee_pct) {
    throw new Error(
      FIELD_LABELS.platform_fee_pct + ' maksimal ' + LIMITS.max_fee_pct + ' persen.'
    );
  }

  requireNumber(
    input.packaging_cost_per_unit,
    FIELD_LABELS.packaging_cost_per_unit,
    0,
    LIMITS.max_packaging_cost
  );
  requireNumber(
    input.ad_spend_per_month,
    FIELD_LABELS.ad_spend_per_month,
    0,
    LIMITS.max_ad_spend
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
  if (input.platform_fee_pct + input.target_margin_pct >= 100) {
    throw new Error(
      'Komisi platform ditambah target margin harus kurang dari 100 persen.'
    );
  }

  const seenSkus = new Set();
  input.variants.forEach((variant, index) => {
    const prefix = 'Varian ' + (index + 1) + ' (' + variant.sku + '): ';

    if (!variant.sku) {
      throw new Error('Varian ' + (index + 1) + ': SKU harus diisi.');
    }
    if (!variant.name) {
      throw new Error('Varian ' + (index + 1) + ': nama varian harus diisi.');
    }

    const skuKey = variant.sku.toLowerCase();
    if (seenSkus.has(skuKey)) {
      throw new Error('SKU varian tidak boleh duplikat: ' + variant.sku + '.');
    }
    seenSkus.add(skuKey);

    if (!Number.isFinite(variant.price) || variant.price <= 0) {
      throw new Error(prefix + FIELD_LABELS.price + ' harus lebih dari 0.');
    }
    if (variant.price > LIMITS.max_price) {
      throw new Error(prefix + FIELD_LABELS.price + ' terlalu besar.');
    }

    requireNumber(
      variant.unit_cost,
      prefix + FIELD_LABELS.unit_cost,
      0,
      LIMITS.max_unit_cost
    );
    requireInteger(
      variant.units_sold,
      prefix + FIELD_LABELS.units_sold,
      0,
      LIMITS.max_units,
      'maksimal ' + LIMITS.max_units + '.'
    );

    if (!Number.isFinite(variant.return_rate_pct) || variant.return_rate_pct < 0) {
      throw new Error(
        prefix + FIELD_LABELS.return_rate_pct + ' harus berupa angka 0 atau lebih.'
      );
    }
    if (variant.return_rate_pct > LIMITS.max_return_rate_pct) {
      throw new Error(
        prefix + FIELD_LABELS.return_rate_pct + ' maksimal ' +
        LIMITS.max_return_rate_pct + ' persen.'
      );
    }

    requireNumber(
      variant.return_cost,
      prefix + FIELD_LABELS.return_cost,
      0,
      LIMITS.max_return_cost
    );
  });
}

function distributeAdSpend(variants, adSpend) {
  const revenues = variants.map((variant) => variant.price * variant.units_sold);
  const totalRevenue = revenues.reduce((sum, value) => sum + value, 0);
  const totalUnits = variants.reduce(
    (sum, variant) => sum + variant.units_sold,
    0
  );

  let shares;
  if (totalRevenue > 0) {
    shares = revenues.map((value) => value / totalRevenue);
  } else if (totalUnits > 0) {
    shares = variants.map((variant) => variant.units_sold / totalUnits);
  } else {
    shares = variants.map(() => 0);
  }

  const allocations = shares.map((share) => round2(adSpend * share));
  const allocated = round2(
    allocations.reduce((sum, value) => sum + value, 0)
  );

  return {
    allocations,
    allocated,
    unallocated: round2(adSpend - allocated),
  };
}

function variantStatus(unitsSold, netProfit, marginPct, targetMarginPct) {
  if (unitsSold === 0) return 'no_sales';
  if (netProfit < 0) return 'loss';
  if (marginPct === null || marginPct + EPSILON < targetMarginPct) {
    return 'below_target';
  }
  return 'healthy';
}

function buildVariant(input, variant, adCost) {
  const revenue = round2(variant.price * variant.units_sold);
  const platformFee = round2(revenue * input.platform_fee_pct / 100);
  const productCost = round2(variant.unit_cost * variant.units_sold);
  const packagingCost = round2(
    input.packaging_cost_per_unit * variant.units_sold
  );
  const returnUnits = round2(
    variant.units_sold * variant.return_rate_pct / 100
  );
  const returnCostTotal = round2(returnUnits * variant.return_cost);
  const netProfit = round2(
    revenue - platformFee - productCost - packagingCost - returnCostTotal - adCost
  );
  const marginPct = revenue > 0
    ? round2(netProfit / revenue * 100)
    : null;
  const profitPerUnit = variant.units_sold > 0
    ? round2(netProfit / variant.units_sold)
    : null;

  const adCostPerUnit = variant.units_sold > 0 ? adCost / variant.units_sold : 0;
  const returnCostPerUnit = variant.return_rate_pct / 100 * variant.return_cost;
  const variableCostPerUnit = variant.unit_cost +
    input.packaging_cost_per_unit +
    returnCostPerUnit +
    adCostPerUnit;

  const breakEvenPrice = variant.units_sold > 0
    ? round2(variableCostPerUnit / (1 - input.platform_fee_pct / 100))
    : null;
  const targetPrice = variant.units_sold > 0
    ? round2(
      variableCostPerUnit /
      (1 - input.platform_fee_pct / 100 - input.target_margin_pct / 100)
    )
    : null;

  const status = variantStatus(
    variant.units_sold,
    netProfit,
    marginPct,
    input.target_margin_pct
  );

  return {
    sku: variant.sku,
    name: variant.name,
    price: variant.price,
    unit_cost: variant.unit_cost,
    units_sold: variant.units_sold,
    return_rate_pct: variant.return_rate_pct,
    return_cost: variant.return_cost,
    revenue,
    platform_fee: platformFee,
    product_cost: productCost,
    packaging_cost: packagingCost,
    return_units: returnUnits,
    return_cost_total: returnCostTotal,
    ad_cost: adCost,
    net_profit: netProfit,
    margin_pct: marginPct,
    profit_per_unit: profitPerUnit,
    break_even_price: breakEvenPrice,
    target_price: targetPrice,
    break_even_gap: breakEvenPrice === null
      ? null
      : round2(breakEvenPrice - variant.price),
    price_gap_to_target: targetPrice === null
      ? null
      : round2(targetPrice - variant.price),
    status,
    status_label: STATUS_LABELS[status],
  };
}

function buildTotals(variants, input, allocation) {
  const sum = (key) => round2(
    variants.reduce((total, variant) => total + variant[key], 0)
  );
  const unitsSold = variants.reduce(
    (total, variant) => total + variant.units_sold,
    0
  );
  const revenue = sum('revenue');
  const netProfit = round2(
    sum('net_profit') - allocation.unallocated
  );

  return {
    units_sold: unitsSold,
    revenue,
    platform_fee: sum('platform_fee'),
    product_cost: sum('product_cost'),
    packaging_cost: sum('packaging_cost'),
    return_units: sum('return_units'),
    return_cost_total: sum('return_cost_total'),
    ad_spend: round2(input.ad_spend_per_month),
    ad_allocated: allocation.allocated,
    unallocated_ad_spend: allocation.unallocated,
    net_profit: netProfit,
    margin_pct: revenue > 0 ? round2(netProfit / revenue * 100) : null,
    profit_per_unit: unitsSold > 0 ? round2(netProfit / unitsSold) : null,
    return_rate_pct: unitsSold > 0
      ? round2(sum('return_units') / unitsSold * 100)
      : null,
  };
}

function buildVariants(input, priceFactor) {
  const priced = input.variants.map((variant) => ({
    sku: variant.sku,
    name: variant.name,
    price: round2(variant.price * priceFactor),
    unit_cost: variant.unit_cost,
    units_sold: variant.units_sold,
    return_rate_pct: variant.return_rate_pct,
    return_cost: variant.return_cost,
  }));
  const allocation = distributeAdSpend(priced, input.ad_spend_per_month);
  const variants = priced.map((variant, index) =>
    buildVariant(input, variant, allocation.allocations[index])
  );

  return { variants, allocation };
}

function buildSummary(variants, totals) {
  variants.forEach((variant) => {
    variant.revenue_share_pct = totals.revenue > 0
      ? round2(variant.revenue / totals.revenue * 100)
      : null;
    variant.profit_share_pct = totals.net_profit > 0
      ? round2(variant.net_profit / totals.net_profit * 100)
      : null;
  });

  const healthy = variants.filter((variant) => variant.status === 'healthy');
  const belowTarget = variants.filter(
    (variant) => variant.status === 'below_target'
  );
  const loss = variants.filter((variant) => variant.status === 'loss');
  const noSales = variants.filter((variant) => variant.status === 'no_sales');

  const sortedByProfit = variants
    .slice()
    .sort((left, right) => right.net_profit - left.net_profit);
  const sortedByRevenue = variants
    .slice()
    .sort((left, right) => right.revenue - left.revenue);

  const best = sortedByProfit[0] || null;
  const worst = sortedByProfit.length > 0
    ? sortedByProfit[sortedByProfit.length - 1]
    : null;

  const lossAmount = round2(
    loss.reduce((sum, variant) => sum + Math.abs(variant.net_profit), 0)
  );
  const profitUplift = round2(
    variants.reduce((sum, variant) => {
      if (variant.price_gap_to_target === null ||
          variant.price_gap_to_target <= 0) {
        return sum;
      }
      return sum + variant.price_gap_to_target * variant.units_sold;
    }, 0)
  );

  return {
    healthy_count: healthy.length,
    below_target_count: belowTarget.length,
    loss_count: loss.length,
    no_sales_count: noSales.length,
    best_sku: best ? best.sku : null,
    best_name: best ? best.name : null,
    best_profit: best ? best.net_profit : null,
    best_profit_share_pct: best ? best.profit_share_pct : null,
    worst_sku: worst ? worst.sku : null,
    worst_name: worst ? worst.name : null,
    worst_profit: worst ? worst.net_profit : null,
    worst_margin_pct: worst ? worst.margin_pct : null,
    top_revenue_name: sortedByRevenue.length > 0
      ? sortedByRevenue[0].name
      : null,
    loss_amount: lossAmount,
    profit_uplift_to_target: profitUplift,
    return_cost_pct: totals.revenue > 0
      ? round2(totals.return_cost_total / totals.revenue * 100)
      : null,
    ad_pct_of_revenue: totals.revenue > 0
      ? round2(totals.ad_spend / totals.revenue * 100)
      : null,
  };
}

function buildScenarios(input, currentTotals) {
  return PRICE_SCENARIO_CHANGES.map((change) => {
    const priceFactor = 1 + change / 100;
    const built = buildVariants(input, priceFactor);
    const totals = buildTotals(built.variants, input, built.allocation);
    let status = 'healthy';
    if (totals.net_profit < 0) {
      status = 'loss';
    } else if (
      totals.margin_pct === null ||
      totals.margin_pct + EPSILON < input.target_margin_pct
    ) {
      status = 'below_target';
    }

    return {
      price_change_pct: change,
      total_revenue: totals.revenue,
      net_profit: totals.net_profit,
      net_margin_pct: totals.margin_pct,
      loss_variant_count: built.variants.filter(
        (variant) => variant.status === 'loss'
      ).length,
      profit_delta: round2(totals.net_profit - currentTotals.net_profit),
      status,
      status_label: STATUS_LABELS[status],
      is_actual: change === 0,
    };
  });
}

function buildWarnings(input, variants, totals, summary) {
  const warnings = [];

  if (totals.units_sold === 0) {
    warnings.push(
      'Belum ada unit terjual. Laba per varian dan harga impas belum bisa dihitung.'
    );
    return warnings;
  }

  variants.forEach((variant) => {
    if (variant.status === 'loss') {
      warnings.push(
        'Varian ' + variant.name + ' rugi ' +
        formatRupiah(Math.abs(variant.net_profit)) + ' per bulan. Harga impas ' +
        formatRupiah(variant.break_even_price) + ', harga sekarang ' +
        formatRupiah(variant.price) + '.'
      );
    } else if (variant.status === 'below_target') {
      warnings.push(
        'Margin ' + variant.name + ' ' + formatPercent(variant.margin_pct) +
        ' masih di bawah target ' + formatPercent(input.target_margin_pct) +
        '. Harga target ' + formatRupiah(variant.target_price) + '.'
      );
    }

    if (variant.return_rate_pct >= 10) {
      warnings.push(
        'Tingkat retur ' + variant.name + ' ' +
        formatPercent(variant.return_rate_pct) + ', dengan biaya retur ' +
        formatRupiah(variant.return_cost_total) + ' per bulan.'
      );
    }
  });

  if (summary.below_target_count > 0 &&
      totals.net_profit >= 0 &&
      totals.margin_pct !== null &&
      totals.margin_pct + EPSILON < input.target_margin_pct) {
    warnings.push(
      'Margin gabungan ' + formatPercent(totals.margin_pct) + ' di bawah target ' +
      formatPercent(input.target_margin_pct) + '.'
    );
  }

  if (summary.ad_pct_of_revenue !== null && summary.ad_pct_of_revenue > 10) {
    warnings.push(
      'Anggaran iklan ' + formatPercent(summary.ad_pct_of_revenue) + ' dari omzet, ' +
      'di atas 10 persen.'
    );
  }

  if (summary.return_cost_pct !== null && summary.return_cost_pct > 2) {
    warnings.push(
      'Biaya retur ' + formatPercent(summary.return_cost_pct) + ' dari omzet, ' +
      'di atas 2 persen.'
    );
  }

  if (summary.best_profit_share_pct !== null &&
      summary.best_profit_share_pct > 50) {
    warnings.push(
      'Varian ' + summary.best_name + ' menyumbang ' +
      formatPercent(summary.best_profit_share_pct) + ' dari total laba. ' +
      'Ketergantungan pada satu varian cukup tinggi.'
    );
  }

  if (totals.unallocated_ad_spend > 0) {
    warnings.push(
      'Ada ' + formatRupiah(totals.unallocated_ad_spend) +
      ' anggaran iklan yang belum teralokasi karena belum ada penjualan.'
    );
  }

  return warnings.filter((item, index) => warnings.indexOf(item) === index);
}

function buildVerdict(input, variants, totals, summary) {
  if (totals.units_sold === 0) {
    return {
      level: 'muted',
      label: 'Belum ada penjualan',
      note: 'Isi unit terjual lebih dari 0 agar laba per varian, harga impas, dan ' +
        'harga target bisa dihitung.',
    };
  }

  if (totals.net_profit < 0) {
    return {
      level: 'ember',
      label: 'Total varian rugi',
      note: 'Laba gabungan ' + formatRupiah(totals.net_profit) + ' dari omzet ' +
        formatRupiah(totals.revenue) + '. Turunkan biaya atau naikkan harga varian ' +
        'yang rugi.',
    };
  }

  if (summary.loss_count > 0) {
    const worst = variants.find((variant) => variant.sku === summary.worst_sku);
    return {
      level: 'ember',
      label: 'Ada varian yang rugi',
      note: summary.loss_count + ' varian rugi dengan total ' +
        formatRupiah(summary.loss_amount) + ' per bulan. Varian terburuk: ' +
        summary.worst_name + ' rugi ' +
        formatRupiah(Math.abs(summary.worst_profit)) + ' dengan harga impas ' +
        formatRupiah(worst ? worst.break_even_price : 0) + '.',
    };
  }

  if (totals.margin_pct !== null &&
      totals.margin_pct + EPSILON < input.target_margin_pct) {
    return {
      level: 'signal',
      label: 'Margin gabungan di bawah target',
      note: 'Margin gabungan ' + formatPercent(totals.margin_pct) + ' dari target ' +
        formatPercent(input.target_margin_pct) + '. Ada ' +
        summary.below_target_count + ' varian di bawah target.',
    };
}

  if (summary.below_target_count > 0) {
    return {
      level: 'signal',
      label: 'Ada varian di bawah target',
      note: summary.below_target_count + ' varian belum mencapai target margin ' +
        formatPercent(input.target_margin_pct) + '. Laba gabungan tetap ' +
        formatRupiah(totals.net_profit) + ' dengan margin ' +
        formatPercent(totals.margin_pct) + '.',
    };
  }

  return {
    level: 'ok',
    label: 'Semua varian sehat',
    note: 'Laba gabungan ' + formatRupiah(totals.net_profit) + ' dengan margin ' +
      formatPercent(totals.margin_pct) + '. Semua varian mencapai target ' +
      formatPercent(input.target_margin_pct) + '.',
  };
}

function buildRecommendations(input, variants, totals, summary) {
  const list = [];

  if (totals.units_sold === 0) {
    list.push(
      'Isi unit terjual lebih dari 0 agar laba per varian dan harga target bisa dihitung.'
    );
    list.push(DISCLAIMER);
    return list;
  }

  list.push(
    'Laba gabungan ' + formatRupiah(totals.net_profit) + ' per bulan dengan margin ' +
    formatPercent(totals.margin_pct) + ' dari omzet ' +
    formatRupiah(totals.revenue) + '.'
  );

  const worst = variants.find((variant) => variant.sku === summary.worst_sku);
  if (worst && worst.status === 'loss') {
    list.push(
      'Naikkan harga ' + worst.name + ' minimal ke ' +
      formatRupiah(worst.break_even_price) + ' untuk impas, atau ke ' +
      formatRupiah(worst.target_price) + ' untuk mencapai margin ' +
      formatPercent(input.target_margin_pct) + '.'
    );
  } else if (worst && worst.status === 'below_target') {
    list.push(
      'Naikkan harga ' + worst.name + ' ke ' +
      formatRupiah(worst.target_price) + ' atau turunkan HPP dan biaya retur ' +
      'untuk mencapai margin ' + formatPercent(input.target_margin_pct) + '.'
    );
  }

  if (summary.loss_count > 0) {
    list.push(
      'Hentikan sementara atau ubah varian yang rugi sebelum menambah anggaran iklan. ' +
      'Total kerugian varian saat ini ' + formatRupiah(summary.loss_amount) +
      ' per bulan.'
    );
  }

  if (summary.best_name) {
    list.push(
      'Varian ' + summary.best_name + ' menyumbang laba terbesar ' +
      formatRupiah(summary.best_profit) +
      '. Jaga stok dan kualitasnya karena kontribusinya ' +
      formatPercent(summary.best_profit_share_pct) + ' dari total laba.'
    );
  }

  if (summary.profit_uplift_to_target > 0) {
    list.push(
      'Jika semua varian dinaikkan ke harga target tanpa perubahan unit terjual, ' +
      'tambahan laba estimasi ' + formatRupiah(summary.profit_uplift_to_target) +
      ' per bulan. Uji kenaikan harga bertahap karena permintaan bisa turun.'
    );
  }

  if (summary.return_cost_pct !== null) {
    list.push(
      'Biaya retur total ' + formatRupiah(totals.return_cost_total) + ' atau ' +
      formatPercent(summary.return_cost_pct) + ' dari omzet. Varian dengan retur ' +
      'tinggi perlu pemeriksaan ukuran, foto, dan deskripsi.'
    );
  }

  if (summary.ad_pct_of_revenue !== null) {
    list.push(
      'Anggaran iklan ' + formatRupiah(totals.ad_spend) + ' setara ' +
      formatPercent(summary.ad_pct_of_revenue) + ' dari omzet dan dialokasikan ' +
      'menurut porsi omzet tiap varian.'
    );
  }

  list.push(
    'Harga impas dan harga target memakai alokasi iklan saat ini. Jika anggaran ' +
    'iklan berubah, hitung ulang sebelum menetapkan harga baru.'
  );
  list.push(DISCLAIMER);
  return list.filter((item, index) => list.indexOf(item) === index);
}

function csvEscape(value) {
  let text = value == null ? '' : String(value);
  if (typeof value === 'string' && /^[=+\-@]/.test(text)) {
    text = "'" + text;
  }
  if (/[",\n]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
  return text;
}

function analyze(raw) {
  const input = normalizeInput(raw);
  validateInput(input);

  const built = buildVariants(input, 1);
  const variants = built.variants;
  const totals = buildTotals(variants, input, built.allocation);
  const summary = buildSummary(variants, totals);
  const scenarios = buildScenarios(input, totals);
  const warnings = buildWarnings(input, variants, totals, summary);
  const verdict = buildVerdict(input, variants, totals, summary);
  const recommendations = buildRecommendations(
    input,
    variants,
    totals,
    summary
  );

  return {
    input,
    variants,
    totals,
    summary,
    scenarios,
    verdict,
    warnings,
    recommendations,
    assumptions: ASSUMPTIONS,
    scope_note: SCOPE_NOTE,
    disclaimer: DISCLAIMER,
  };
}

function csvRows(raw) {
  const result = analyze(raw);
  const header = [
    'jenis',
    'sku',
    'nama',
    'harga',
    'hpp',
    'unit_terjual',
    'tingkat_retur_persen',
    'biaya_retur_per_unit',
    'omzet',
    'komisi_platform',
    'biaya_hpp',
    'kemasan',
    'biaya_retur_total',
    'alokasi_iklan',
    'laba_bersih',
    'margin_persen',
    'laba_per_unit',
    'harga_impas',
    'harga_target',
    'status',
  ];

  const lines = [header.join(',')];

  result.variants.forEach((variant) => {
    lines.push([
      'varian',
      variant.sku,
      variant.name,
      variant.price,
      variant.unit_cost,
      variant.units_sold,
      variant.return_rate_pct,
      variant.return_cost,
      variant.revenue,
      variant.platform_fee,
      variant.product_cost,
      variant.packaging_cost,
      variant.return_cost_total,
      variant.ad_cost,
      variant.net_profit,
      variant.margin_pct,
      variant.profit_per_unit,
      variant.break_even_price,
      variant.target_price,
      variant.status,
    ].map(csvEscape).join(','));
  });

  const totals = result.totals;
  lines.push([
    'ringkasan',
    '',
    result.input.product_label || 'Total',
    '',
    '',
    totals.units_sold,
    totals.return_rate_pct,
    '',
    totals.revenue,
    totals.platform_fee,
    totals.product_cost,
    totals.packaging_cost,
    totals.return_cost_total,
    totals.ad_spend,
    totals.net_profit,
    totals.margin_pct,
    totals.profit_per_unit,
    '',
    '',
    result.verdict.label,
  ].map(csvEscape).join(','));

  return lines.join('\n');
}

function meta() {
  return {
    limits: LIMITS,
    max_variants: MAX_VARIANTS,
    price_scenario_changes: PRICE_SCENARIO_CHANGES,
    status_labels: STATUS_LABELS,
    formula:
      'laba varian = omzet - komisi platform - HPP - kemasan - biaya retur - ' +
      'alokasi iklan',
    allocation_formula:
      'alokasi iklan = anggaran iklan x omzet varian / total omzet',
    break_even_formula:
      'harga impas = biaya per unit / (1 - komisi platform / 100)',
    target_price_formula:
      'harga target = biaya per unit / (1 - komisi platform / 100 - target margin / 100)',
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
  normalizeVariant,
  validateInput,
  distributeAdSpend,
  buildVariant,
  buildTotals,
  buildVariants,
  buildSummary,
  buildScenarios,
  buildWarnings,
  buildVerdict,
  buildRecommendations,
  calculateVariant: buildVariant,
  buildModel: buildVariants,
  round2,
  LIMITS,
  MAX_VARIANTS,
  PRICE_SCENARIO_CHANGES,
  STATUS_LABELS,
  ASSUMPTIONS,
  SCOPE_NOTE,
  DISCLAIMER,
};
