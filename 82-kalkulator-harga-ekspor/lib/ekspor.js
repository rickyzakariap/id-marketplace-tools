'use strict';

const EPSILON = 1e-9;
const MAX_TEXT = 120;
const MAX_CURRENCY = 8;
const FX_SCENARIO_CHANGES = [-10, -5, 0, 5, 10];

const LIMITS = {
  max_price_foreign: 1000000,
  max_fx_rate: 1000000,
  max_unit_cost: 10000000000,
  max_weight_grams: 100000,
  max_shipping_per_kg: 1000000000,
  max_fixed_fee: 1000000000,
  max_ads_cost: 1000000000,
  max_orders: 1000000,
  max_domestic_price: 10000000000,
  max_fee_pct: 60,
  max_target_margin_pct: 90,
};

const STATUS_LABELS = {
  healthy: 'Sehat',
  below_target: 'Di bawah target',
  loss: 'Rugi',
};

const FIELD_LABELS = {
  destination_country: 'Negara tujuan',
  currency_code: 'Kode mata uang',
  fx_rate: 'Kurs',
  selling_price_foreign: 'Harga jual di mata uang tujuan',
  unit_cost: 'HPP per unit',
  packaging_cost: 'Biaya kemasan',
  domestic_shipping_cost: 'Ongkir domestik ke gudang ekspor',
  intl_shipping_per_kg: 'Ongkir internasional per kg',
  intl_fixed_fee: 'Biaya tetap ekspor',
  weight_grams: 'Berat paket',
  platform_fee_pct: 'Komisi platform',
  payment_fee_pct: 'Biaya pembayaran dan konversi',
  affiliate_fee_pct: 'Komisi afiliasi',
  ads_cost_per_order: 'Biaya iklan per pesanan',
  import_tax_pct: 'Bea masuk dan pajak tujuan',
  return_reserve_pct: 'Cadangan retur',
  target_margin_pct: 'Target margin',
  orders_per_month: 'Pesanan per bulan',
  domestic_price: 'Harga jual domestik',
  domestic_fee_pct: 'Komisi platform domestik',
};

const ASSUMPTIONS = [
  'Perhitungan dilakukan per pesanan berisi satu unit. Pesanan multi unit perlu dihitung ' +
  'ulang dengan HPP dan ongkir gabungan.',
  'Kurs adalah rupiah per satu unit mata uang tujuan dan diisi manual sesuai kurs yang ' +
  'dipakai penyedia pembayaran.',
  'Komisi platform, biaya pembayaran, komisi afiliasi, dan cadangan retur dihitung sebagai ' +
  'persentase dari omzet kotor dalam rupiah.',
  'Cadangan retur adalah perkiraan biaya retur dan refund, bukan tingkat retur barang.',
  'Ongkir internasional memakai berat tagih yang dibulatkan ke atas per 0,1 kg, lalu dikali ' +
  'tarif per kg ditambah biaya tetap ekspor.',
  'Bea masuk dan pajak tujuan dihitung sebagai persentase dari harga jual. Nilai ini adalah ' +
  'penyederhanaan, bukan hitungan bea cukai resmi.',
  'Jika bea masuk ditanggung pembeli, nilainya tidak masuk biaya seller. Jika ditanggung ' +
  'seller, nilainya masuk biaya per pesanan.',
  'HPP, kemasan, ongkir domestik, ongkir internasional, dan iklan adalah biaya tetap per ' +
  'pesanan yang tidak berubah saat harga jual berubah.',
  'Harga impas adalah harga jual saat laba per pesanan nol. Harga target adalah harga jual ' +
  'saat margin mencapai target yang dipilih.',
  'Pembanding domestik memakai HPP, kemasan, ongkir domestik, iklan, dan cadangan retur yang ' +
  'sama, dengan satu komisi platform domestik.',
  'Skenario kurs mengubah kurs dengan persentase yang sama dan menganggap harga jual di mata ' +
  'uang tujuan tetap.',
  'Belum termasuk pajak penghasilan, biaya gudang, gaji tetap, dan biaya administrasi lain.',
  'Tool tidak melakukan panggilan jaringan ke marketplace dan tidak menyimpan data pengguna.',
];

const SCOPE_NOTE =
  'Tool membantu menyusun harga ekspor dan membandingkannya dengan penjualan domestik. ' +
  'Tool tidak menetapkan tarif bea masuk, pajak, atau kurs resmi.';

const DISCLAIMER =
  'Angka adalah estimasi dari input Anda. Cocokkan tarif komisi, ongkir internasional, bea ' +
  'masuk, pajak, dan kurs dengan dokumen resmi sebelum menetapkan harga.';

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

function parseBoolean(value, fallback) {
  if (value === null || value === undefined || value === '') return fallback;
  if (typeof value === 'boolean') return value;
  const text = String(value).trim().toLowerCase();
  if (['true', '1', 'ya', 'yes', 'on'].includes(text)) return true;
  if (['false', '0', 'tidak', 'no', 'off'].includes(text)) return false;
  return fallback;
}

function round2(value) {
  return Math.round((value + EPSILON) * 100) / 100;
}

function round1(value) {
  return Math.round((value + EPSILON) * 10) / 10;
}

function roundUpToStep(value, step) {
  const size = step || 0.1;
  return Math.round((Math.ceil((value - EPSILON) / size) * size + EPSILON) * 100) / 100;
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

function formatForeign(value, code) {
  if (value === null || value === undefined) return '-';
  const number = new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
  return number + ' ' + (code || '');
}

function example() {
  return {
    product_label: 'Blouse linen wanita',
    destination_country: 'Malaysia',
    currency_code: 'MYR',
    fx_rate: 3650,
    selling_price_foreign: 89.9,
    unit_cost: 65000,
    packaging_cost: 3500,
    domestic_shipping_cost: 12000,
    intl_shipping_per_kg: 185000,
    intl_fixed_fee: 8000,
    weight_grams: 350,
    platform_fee_pct: 12,
    payment_fee_pct: 2.5,
    affiliate_fee_pct: 3,
    ads_cost_per_order: 18000,
    import_tax_pct: 10,
    import_tax_borne_by_seller: false,
    return_reserve_pct: 4,
    target_margin_pct: 25,
    orders_per_month: 120,
    domestic_price: 189000,
    domestic_fee_pct: 8,
  };
}

function normalizeInput(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const defaults = example();

  return {
    product_label: cleanText(source.product_label, MAX_TEXT),
    destination_country: cleanText(
      source.destination_country,
      MAX_TEXT
    ) || defaults.destination_country,
    currency_code: cleanText(
      source.currency_code,
      MAX_CURRENCY
    ).toUpperCase() || defaults.currency_code,
    fx_rate: numOr(source.fx_rate, defaults.fx_rate),
    selling_price_foreign: numOr(
      source.selling_price_foreign,
      defaults.selling_price_foreign
    ),
    unit_cost: numOr(source.unit_cost, defaults.unit_cost),
    packaging_cost: numOr(source.packaging_cost, defaults.packaging_cost),
    domestic_shipping_cost: numOr(
      source.domestic_shipping_cost,
      defaults.domestic_shipping_cost
    ),
    intl_shipping_per_kg: numOr(
      source.intl_shipping_per_kg,
      defaults.intl_shipping_per_kg
    ),
    intl_fixed_fee: numOr(source.intl_fixed_fee, defaults.intl_fixed_fee),
    weight_grams: numOr(source.weight_grams, defaults.weight_grams),
    platform_fee_pct: numOr(source.platform_fee_pct, defaults.platform_fee_pct),
    payment_fee_pct: numOr(source.payment_fee_pct, defaults.payment_fee_pct),
    affiliate_fee_pct: numOr(source.affiliate_fee_pct, defaults.affiliate_fee_pct),
    ads_cost_per_order: numOr(source.ads_cost_per_order, defaults.ads_cost_per_order),
    import_tax_pct: numOr(source.import_tax_pct, defaults.import_tax_pct),
    import_tax_borne_by_seller: parseBoolean(
      source.import_tax_borne_by_seller,
      defaults.import_tax_borne_by_seller
    ),
    return_reserve_pct: numOr(source.return_reserve_pct, defaults.return_reserve_pct),
    target_margin_pct: numOr(source.target_margin_pct, defaults.target_margin_pct),
    orders_per_month: numOr(source.orders_per_month, defaults.orders_per_month),
    domestic_price: numOr(source.domestic_price, defaults.domestic_price),
    domestic_fee_pct: numOr(source.domestic_fee_pct, defaults.domestic_fee_pct),
  };
}

function requireRange(value, label, min, max, unit) {
  if (!Number.isFinite(value) || value < min) {
    throw new Error(label + ' harus berupa angka ' + min + ' atau lebih.');
  }
  if (value > max) {
    throw new Error(label + ' terlalu besar, maksimal ' + max + (unit || '') + '.');
  }
}

function requirePercent(value, label, max) {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(label + ' harus berupa angka 0 atau lebih.');
  }
  const limit = max === undefined ? LIMITS.max_fee_pct : max;
  if (value > limit) {
    throw new Error(label + ' maksimal ' + limit + ' persen.');
  }
}

function validateInput(input) {
  if (!input.destination_country) {
    throw new Error(FIELD_LABELS.destination_country + ' harus diisi.');
  }
  if (!/^[A-Z]{3}$/.test(input.currency_code)) {
    throw new Error(FIELD_LABELS.currency_code + ' harus 3 huruf, misalnya MYR atau SGD.');
  }

  requireRange(input.fx_rate, FIELD_LABELS.fx_rate, 1, LIMITS.max_fx_rate);
  requireRange(
    input.selling_price_foreign,
    FIELD_LABELS.selling_price_foreign,
    0,
    LIMITS.max_price_foreign
  );
  requireRange(input.unit_cost, FIELD_LABELS.unit_cost, 0, LIMITS.max_unit_cost);
  requireRange(
    input.packaging_cost,
    FIELD_LABELS.packaging_cost,
    0,
    LIMITS.max_fixed_fee
  );
  requireRange(
    input.domestic_shipping_cost,
    FIELD_LABELS.domestic_shipping_cost,
    0,
    LIMITS.max_fixed_fee
  );
  requireRange(
    input.intl_shipping_per_kg,
    FIELD_LABELS.intl_shipping_per_kg,
    0,
    LIMITS.max_shipping_per_kg
  );
  requireRange(
    input.intl_fixed_fee,
    FIELD_LABELS.intl_fixed_fee,
    0,
    LIMITS.max_fixed_fee
  );
  requireRange(
    input.weight_grams,
    FIELD_LABELS.weight_grams,
    1,
    LIMITS.max_weight_grams
  );
  requireRange(
    input.ads_cost_per_order,
    FIELD_LABELS.ads_cost_per_order,
    0,
    LIMITS.max_ads_cost
  );
  requireRange(
    input.domestic_price,
    FIELD_LABELS.domestic_price,
    0,
    LIMITS.max_domestic_price
  );

  requirePercent(input.platform_fee_pct, FIELD_LABELS.platform_fee_pct);
  requirePercent(input.payment_fee_pct, FIELD_LABELS.payment_fee_pct);
  requirePercent(input.affiliate_fee_pct, FIELD_LABELS.affiliate_fee_pct);
  requirePercent(input.import_tax_pct, FIELD_LABELS.import_tax_pct);
  requirePercent(input.return_reserve_pct, FIELD_LABELS.return_reserve_pct);
  requirePercent(
    input.domestic_fee_pct,
    FIELD_LABELS.domestic_fee_pct
  );
  requirePercent(
    input.target_margin_pct,
    FIELD_LABELS.target_margin_pct,
    LIMITS.max_target_margin_pct
  );

  if (!Number.isInteger(input.orders_per_month) || input.orders_per_month < 0) {
    throw new Error(
      FIELD_LABELS.orders_per_month + ' harus bilangan bulat 0 atau lebih.'
    );
  }
  if (input.orders_per_month > LIMITS.max_orders) {
    throw new Error(
      FIELD_LABELS.orders_per_month + ' maksimal ' + LIMITS.max_orders + '.'
    );
  }

  const revenuePercent = input.platform_fee_pct +
    input.payment_fee_pct +
    input.affiliate_fee_pct +
    input.return_reserve_pct +
    (input.import_tax_borne_by_seller ? input.import_tax_pct : 0);

  if (revenuePercent >= 100) {
    throw new Error(
      'Total komisi, biaya pembayaran, afiliasi, retur, dan bea masuk harus ' +
      'kurang dari 100 persen.'
    );
  }
  if (revenuePercent + input.target_margin_pct >= 100) {
    throw new Error(
      'Total biaya persentase ditambah target margin harus kurang dari 100 persen.'
    );
  }
}

function chargeableWeightKg(weightGrams) {
  return round1(Math.ceil(weightGrams / 100) / 10);
}

function buildOrder(input, fxRate) {
  const rate = fxRate === undefined ? input.fx_rate : fxRate;
  const grossRevenue = round2(input.selling_price_foreign * rate);

  const platformFee = round2(grossRevenue * input.platform_fee_pct / 100);
  const paymentFee = round2(grossRevenue * input.payment_fee_pct / 100);
  const affiliateFee = round2(grossRevenue * input.affiliate_fee_pct / 100);
  const returnReserve = round2(grossRevenue * input.return_reserve_pct / 100);
  const importTax = input.import_tax_borne_by_seller
    ? round2(grossRevenue * input.import_tax_pct / 100)
    : 0;

  const chargeable = chargeableWeightKg(input.weight_grams);
  const intlShipping = round2(
    chargeable * input.intl_shipping_per_kg + input.intl_fixed_fee
  );

  const fixedCosts = round2(
    input.unit_cost +
    input.packaging_cost +
    input.domestic_shipping_cost +
    intlShipping +
    input.ads_cost_per_order
  );

  const totalFees = round2(platformFee + paymentFee + affiliateFee);
  const totalCost = round2(totalFees + returnReserve + importTax + fixedCosts);
  const netProfit = round2(grossRevenue - totalCost);
  const marginPct = grossRevenue > 0 ? round2(netProfit / grossRevenue * 100) : null;

  const variablePct = round2(
    input.platform_fee_pct +
    input.payment_fee_pct +
    input.affiliate_fee_pct +
    input.return_reserve_pct +
    (input.import_tax_borne_by_seller ? input.import_tax_pct : 0)
  );

  return {
    fx_rate: rate,
    gross_revenue_idr: grossRevenue,
    platform_fee: platformFee,
    payment_fee: paymentFee,
    affiliate_fee: affiliateFee,
    total_fees: totalFees,
    import_tax: importTax,
    return_reserve: returnReserve,
    chargeable_weight_kg: chargeable,
    intl_shipping: intlShipping,
    unit_cost: round2(input.unit_cost),
    packaging_cost: round2(input.packaging_cost),
    domestic_shipping: round2(input.domestic_shipping_cost),
    ads_cost: round2(input.ads_cost_per_order),
    fixed_costs: fixedCosts,
    total_cost: totalCost,
    net_profit: netProfit,
    profit_per_order: netProfit,
    margin_pct: marginPct,
    variable_pct: variablePct,
    fee_pct_of_revenue: grossRevenue > 0
      ? round2(totalFees / grossRevenue * 100)
      : null,
    shipping_pct_of_revenue: grossRevenue > 0
      ? round2(intlShipping / grossRevenue * 100)
      : null,
    cost_pct_of_revenue: grossRevenue > 0
      ? round2(totalCost / grossRevenue * 100)
      : null,
  };
}

function buildPricing(input, order) {
  const variableFactor = 1 - order.variable_pct / 100;
  const breakEvenIdr = variableFactor > 0
    ? order.fixed_costs / variableFactor
    : null;
  const targetFactor = variableFactor - input.target_margin_pct / 100;
  const targetIdr = targetFactor > 0 ? order.fixed_costs / targetFactor : null;

  const breakEvenForeign = breakEvenIdr === null
    ? null
    : round2(breakEvenIdr / input.fx_rate);
  const targetForeign = targetIdr === null
    ? null
    : round2(targetIdr / input.fx_rate);
  const recommendedForeign = targetForeign === null
    ? null
    : roundUpToStep(targetForeign, 0.1);

  const priceGap = recommendedForeign === null
    ? null
    : round2(recommendedForeign - input.selling_price_foreign);
  const priceGapPct = recommendedForeign === null ||
    input.selling_price_foreign <= 0
    ? null
    : round2(priceGap / input.selling_price_foreign * 100);

  return {
    currency_code: input.currency_code,
    current_price_foreign: round2(input.selling_price_foreign),
    current_price_idr: round2(input.selling_price_foreign * input.fx_rate),
    break_even_price_foreign: breakEvenForeign,
    break_even_price_idr: breakEvenIdr === null ? null : round2(breakEvenIdr),
    target_price_foreign: targetForeign,
    target_price_idr: targetIdr === null ? null : round2(targetIdr),
    recommended_price_foreign: recommendedForeign,
    price_gap_foreign: priceGap,
    price_gap_pct: priceGapPct,
    target_margin_pct: input.target_margin_pct,
  };
}

function buildDomestic(input) {
  if (input.domestic_price <= 0) return null;

  const grossRevenue = round2(input.domestic_price);
  const fee = round2(grossRevenue * input.domestic_fee_pct / 100);
  const returnReserve = round2(grossRevenue * input.return_reserve_pct / 100);
  const fixedCosts = round2(
    input.unit_cost +
    input.packaging_cost +
    input.domestic_shipping_cost +
    input.ads_cost_per_order
  );

  const netProfit = round2(grossRevenue - fee - returnReserve - fixedCosts);
  const marginPct = round2(netProfit / grossRevenue * 100);
  const variablePct = round2(input.domestic_fee_pct + input.return_reserve_pct);
  const variableFactor = 1 - variablePct / 100;
  const targetFactor = variableFactor - input.target_margin_pct / 100;

  return {
    price: grossRevenue,
    fee_pct: round2(input.domestic_fee_pct),
    fee,
    return_reserve: returnReserve,
    fixed_costs: fixedCosts,
    net_profit: netProfit,
    margin_pct: marginPct,
    break_even_price: variableFactor > 0
      ? round2(fixedCosts / variableFactor)
      : null,
    target_price: targetFactor > 0
      ? round2(fixedCosts / targetFactor)
      : null,
    variable_pct: variablePct,
  };
}

function buildFx(input, currentOrder) {
  const variableFactor = 1 - currentOrder.variable_pct / 100;
  const price = input.selling_price_foreign;
  const breakEvenRate = price > 0 && variableFactor > 0
    ? round2(currentOrder.fixed_costs / (price * variableFactor))
    : null;
  const targetFactor = variableFactor - input.target_margin_pct / 100;
  const targetRate = price > 0 && targetFactor > 0
    ? round2(currentOrder.fixed_costs / (price * targetFactor))
    : null;

  const bufferPct = breakEvenRate === null
    ? null
    : round2((input.fx_rate - breakEvenRate) / input.fx_rate * 100);
  const targetRateGapPct = targetRate === null
    ? null
    : round2((targetRate - input.fx_rate) / input.fx_rate * 100);

  const scenarios = FX_SCENARIO_CHANGES.map((change) => {
    const rate = round2(input.fx_rate * (1 + change / 100));
    const order = buildOrder(input, rate);
    let status = 'healthy';
    if (order.net_profit < 0) {
      status = 'loss';
    } else if (
      order.margin_pct === null ||
      order.margin_pct + EPSILON < input.target_margin_pct
    ) {
      status = 'below_target';
    }

    return {
      fx_change_pct: change,
      fx_rate: rate,
      gross_revenue_idr: order.gross_revenue_idr,
      net_profit: order.net_profit,
      margin_pct: order.margin_pct,
      profit_delta: round2(order.net_profit - currentOrder.net_profit),
      status,
      status_label: STATUS_LABELS[status],
      is_actual: change === 0,
    };
  });

  return {
    current_rate: round2(input.fx_rate),
    break_even_rate: breakEvenRate,
    target_margin_rate: targetRate,
    buffer_pct: bufferPct,
    target_rate_gap_pct: targetRateGapPct,
    scenarios,
  };
}

function statusFor(netProfit, marginPct, targetMarginPct) {
  if (netProfit < 0) return 'loss';
  if (marginPct === null || marginPct + EPSILON < targetMarginPct) {
    return 'below_target';
  }
  return 'healthy';
}

function buildMonthly(input, order, domestic) {
  const orders = input.orders_per_month;
  const exportNet = round2(order.net_profit * orders);
  const exportRevenue = round2(order.gross_revenue_idr * orders);
  const domesticNet = domestic === null
    ? null
    : round2(domestic.net_profit * orders);
  const difference = domesticNet === null ? null : round2(exportNet - domesticNet);

  return {
    orders_per_month: orders,
    export_revenue_idr: exportRevenue,
    export_net_profit_idr: exportNet,
    annual_export_net_profit_idr: round2(exportNet * 12),
    domestic_net_profit_idr: domesticNet,
    export_vs_domestic_idr: difference,
  };
}

function buildVerdict(input, order, pricing, domestic, monthly) {
  if (input.selling_price_foreign <= 0) {
    return {
      level: 'muted',
      label: 'Harga jual belum diisi',
      note: 'Isi harga jual di mata uang tujuan. Harga impas ' +
        formatForeign(pricing.break_even_price_foreign, input.currency_code) +
        ' dan harga target ' +
        formatForeign(pricing.recommended_price_foreign, input.currency_code) +
        ' bisa dijadikan titik awal.',
    };
  }

  if (order.net_profit < 0) {
    return {
      level: 'ember',
      label: 'Rugi per pesanan',
      note: 'Laba ' + formatRupiah(order.net_profit) + ' dari omzet ' +
        formatRupiah(order.gross_revenue_idr) + '. Harga impas ' +
        formatForeign(pricing.break_even_price_foreign, input.currency_code) +
        ', harga sekarang ' +
        formatForeign(pricing.current_price_foreign, input.currency_code) + '.',
    };
  }

  if (order.margin_pct !== null &&
      order.margin_pct + EPSILON < input.target_margin_pct) {
    return {
      level: 'signal',
      label: 'Margin di bawah target',
      note: 'Margin ' + formatPercent(order.margin_pct) + ' dari target ' +
        formatPercent(input.target_margin_pct) + '. Harga target ' +
        formatForeign(pricing.recommended_price_foreign, input.currency_code) +
        ' atau ' + formatRupiah(pricing.target_price_idr) + ' per pesanan.',
    };
  }

  const domesticNote = domestic !== null &&
    monthly.export_vs_domestic_idr !== null &&
    monthly.export_vs_domestic_idr > 0
    ? ' Ekspor masih lebih untung ' + formatRupiah(monthly.export_vs_domestic_idr) +
      ' per bulan dibanding domestik.'
    : '';

  return {
    level: 'ok',
    label: 'Harga ekspor sehat',
    note: 'Laba ' + formatRupiah(order.net_profit) + ' per pesanan dengan margin ' +
      formatPercent(order.margin_pct) + ', mencapai target ' +
      formatPercent(input.target_margin_pct) + '.' + domesticNote,
  };
}

function buildWarnings(input, order, pricing, domestic, monthly, fx) {
  const warnings = [];

  if (input.selling_price_foreign <= 0) {
    warnings.push(
      'Harga jual belum diisi. Gunakan harga impas ' +
      formatForeign(pricing.break_even_price_foreign, input.currency_code) +
      ' sebagai batas bawah dan harga target ' +
      formatForeign(pricing.recommended_price_foreign, input.currency_code) +
      ' untuk mencapai margin ' + formatPercent(input.target_margin_pct) + '.'
    );
    return warnings;
  }

  if (order.net_profit < 0) {
    warnings.push(
      'Setiap pesanan rugi ' + formatRupiah(Math.abs(order.net_profit)) +
      '. Harga impas ' + formatForeign(pricing.break_even_price_foreign, input.currency_code) +
      ', harga sekarang ' +
      formatForeign(pricing.current_price_foreign, input.currency_code) + '.'
    );
  } else if (order.margin_pct !== null &&
      order.margin_pct + EPSILON < input.target_margin_pct) {
    warnings.push(
      'Margin ' + formatPercent(order.margin_pct) + ' masih di bawah target ' +
      formatPercent(input.target_margin_pct) + '. Selisih ' +
      formatDecimal(round2(input.target_margin_pct - order.margin_pct)) +
      ' poin persen.'
    );
  }

  if (order.shipping_pct_of_revenue !== null &&
      order.shipping_pct_of_revenue > 20) {
    warnings.push(
      'Ongkir internasional ' + formatRupiah(order.intl_shipping) + ' atau ' +
      formatPercent(order.shipping_pct_of_revenue) + ' dari omzet. ' +
      'Pertimbangkan kemasan lebih ringan atau pengiriman terkonsolidasi.'
    );
  }

  if (order.fee_pct_of_revenue !== null && order.fee_pct_of_revenue > 15) {
    warnings.push(
      'Total komisi platform, pembayaran, dan afiliasi ' +
      formatPercent(order.fee_pct_of_revenue) + ' dari omzet. ' +
      'Cek apakah afiliasi masih memberi penjualan tambahan.'
    );
  }

  if (input.import_tax_borne_by_seller && order.import_tax > 0) {
    warnings.push(
      'Bea masuk dan pajak tujuan ditanggung seller sebesar ' +
      formatRupiah(order.import_tax) + ' per pesanan atau ' +
      formatPercent(order.import_tax / order.gross_revenue_idr * 100) +
      ' dari omzet.'
    );
  }

  if (fx.buffer_pct !== null && fx.buffer_pct < 5) {
    warnings.push(
      'Kurs impas ' + formatRupiah(fx.break_even_rate) + ' per ' +
      input.currency_code + ' hanya ' + formatPercent(Math.max(fx.buffer_pct, 0)) +
      ' di bawah kurs sekarang. Pelemahan rupiah bisa menghapus laba.'
    );
  }

  if (domestic !== null && monthly.export_vs_domestic_idr !== null &&
      monthly.export_vs_domestic_idr < 0) {
    warnings.push(
      'Dengan volume ' + formatNumber(input.orders_per_month) + ' pesanan, domestik ' +
      'lebih untung ' + formatRupiah(Math.abs(monthly.export_vs_domestic_idr)) +
      ' per bulan dibanding ekspor.'
    );
  }

  if (pricing.price_gap_pct !== null && pricing.price_gap_pct > 15) {
    warnings.push(
      'Untuk mencapai target margin, harga perlu naik ' +
      formatPercent(pricing.price_gap_pct) + ' menjadi ' +
      formatForeign(pricing.recommended_price_foreign, input.currency_code) +
      '. Uji daya beli pembeli sebelum menaikkan harga.'
    );
  }

  if (input.orders_per_month === 0) {
    warnings.push(
      'Pesanan per bulan masih nol. Perbandingan bulanan dan dampak kurs belum ' +
      'menunjukkan angka rupiah yang berarti.'
    );
  }

  return warnings.filter((item, index) => warnings.indexOf(item) === index);
}

function buildRecommendations(input, order, pricing, domestic, monthly, fx) {
  const list = [];
  const currency = input.currency_code;

  if (input.selling_price_foreign <= 0) {
    list.push(
      'Mulai dari harga impas ' +
      formatForeign(pricing.break_even_price_foreign, currency) +
      ' atau ' + formatRupiah(pricing.break_even_price_idr) + ' per pesanan.'
    );
    list.push(
      'Untuk margin ' + formatPercent(input.target_margin_pct) +
      ', pasang harga ' +
      formatForeign(pricing.recommended_price_foreign, currency) +
      ' atau ' + formatRupiah(pricing.target_price_idr) + ' per pesanan.'
    );
    list.push(DISCLAIMER);
    return list;
  }

  list.push(
    'Harga ' + formatForeign(pricing.current_price_foreign, currency) +
    ' setara ' + formatRupiah(order.gross_revenue_idr) + ' per pesanan. ' +
    'Setelah semua biaya, laba ' + formatRupiah(order.net_profit) +
    ' dengan margin ' + formatPercent(order.margin_pct) + '.'
  );

  list.push(
    'Harga impas ' + formatForeign(pricing.break_even_price_foreign, currency) +
    ' atau ' + formatRupiah(pricing.break_even_price_idr) + '. ' +
    'Harga target ' + formatForeign(pricing.recommended_price_foreign, currency) +
    ' atau ' + formatRupiah(pricing.target_price_idr) + ' untuk margin ' +
    formatPercent(input.target_margin_pct) + '.'
  );

  if (pricing.price_gap_foreign !== null && pricing.price_gap_foreign > 0) {
    list.push(
      'Selisih ke harga target ' +
      formatForeign(pricing.price_gap_foreign, currency) + ' atau ' +
      formatPercent(pricing.price_gap_pct) + '. Jika harga dinaikkan ke target ' +
      'tanpa perubahan biaya, tambahan laba sekitar ' +
      formatRupiah(round2(pricing.price_gap_foreign * input.fx_rate *
        (1 - order.variable_pct / 100) * input.orders_per_month)) + ' per bulan.'
    );
  }

  if (domestic !== null) {
    const diff = monthly.export_vs_domestic_idr;
    const channel = diff === null
      ? 'belum bisa dibandingkan'
      : diff > 0
        ? 'ekspor lebih untung ' + formatRupiah(diff) + ' per bulan'
        : diff < 0
          ? 'domestik lebih untung ' + formatRupiah(Math.abs(diff)) + ' per bulan'
          : 'kedua kanal setara per bulan';
    list.push(
      'Domestik: harga ' + formatRupiah(domestic.price) + ', laba ' +
      formatRupiah(domestic.net_profit) + ' per pesanan dan margin ' +
      formatPercent(domestic.margin_pct) + '. Dengan volume ' +
      formatNumber(input.orders_per_month) + ' pesanan, ' + channel + '.'
    );
  }

  if (fx.break_even_rate !== null) {
    list.push(
      'Kurs impas ' + formatRupiah(fx.break_even_rate) + ' per ' + currency +
      '. Kurs sekarang ' + formatRupiah(fx.current_rate) + ' memberi buffer ' +
      formatPercent(fx.buffer_pct) + ' sebelum laba habis.'
    );
  }

  if (order.intl_shipping > 0) {
    list.push(
      'Ongkir internasional ' + formatRupiah(order.intl_shipping) + ' untuk berat ' +
      'tagih ' + formatDecimal(order.chargeable_weight_kg) + ' kg. Turunkan berat ' +
      'atau negosiasi tarif untuk memperbaiki margin.'
    );
  }

  if (monthly.orders_per_month > 0) {
    list.push(
      'Dengan ' + formatNumber(monthly.orders_per_month) + ' pesanan per bulan, ' +
      'laba ekspor ' + formatRupiah(monthly.export_net_profit_idr) + ' atau ' +
      formatRupiah(monthly.annual_export_net_profit_idr) + ' per tahun sebelum pajak.'
    );
  }

  list.push(DISCLAIMER);
  return list.filter((item, index) => list.indexOf(item) === index);
}

function buildSummary(input, order, pricing, domestic, monthly, fx) {
  const status = statusFor(
    order.net_profit,
    order.margin_pct,
    input.target_margin_pct
  );
  let bestChannel = null;
  if (monthly.export_vs_domestic_idr !== null) {
    if (monthly.export_vs_domestic_idr > 0) bestChannel = 'export';
    else if (monthly.export_vs_domestic_idr < 0) bestChannel = 'domestic';
    else bestChannel = 'tie';
  }

  const targetGapPoints = order.margin_pct === null
    ? null
    : round2(order.margin_pct - input.target_margin_pct);

  return {
    status,
    status_label: STATUS_LABELS[status],
    target_gap_points: targetGapPoints,
    price_gap_foreign: pricing.price_gap_foreign,
    price_gap_pct: pricing.price_gap_pct,
    domestic_available: domestic !== null,
    best_channel: bestChannel,
    best_channel_label: bestChannel === 'export'
      ? 'Ekspor'
      : bestChannel === 'domestic'
        ? 'Domestik'
        : bestChannel === 'tie'
          ? 'Setara'
          : 'Belum dibandingkan',
    export_vs_domestic_per_order: monthly.export_vs_domestic_idr === null
      ? null
      : round2(order.net_profit - domestic.net_profit),
    profit_uplift_to_target_monthly: pricing.price_gap_foreign !== null &&
      pricing.price_gap_foreign > 0
      ? round2(pricing.price_gap_foreign * input.fx_rate *
        (1 - order.variable_pct / 100) * input.orders_per_month)
      : 0,
    fx_buffer_pct: fx.buffer_pct,
    shipping_pct_of_revenue: order.shipping_pct_of_revenue,
    fee_pct_of_revenue: order.fee_pct_of_revenue,
  };
}

function csvEscape(value) {
  let text = value == null ? '' : String(value);
  if (typeof value === 'string' && /^[=+\-@]/.test(text)) {
    text = "'" + text;
  }
  if (/[",\n]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
  return text;
}

function csvRows(raw) {
  const result = analyze(raw);
  const input = result.input;
  const order = result.order;
  const pricing = result.pricing;
  const domestic = result.domestic;
  const monthly = result.monthly;
  const fx = result.fx;
  const rows = [['Bagian', 'Metrik', 'Nilai']];

  rows.push(['Produk', 'Nama', input.product_label || '-']);
  rows.push(['Produk', 'Tujuan', input.destination_country]);
  rows.push(['Produk', 'Mata uang', input.currency_code]);
  rows.push(['Produk', 'Kurs (Rp per unit)', input.fx_rate]);
  rows.push(['Produk', 'Harga jual', pricing.current_price_foreign]);
  rows.push(['Per pesanan', 'Omzet (Rp)', order.gross_revenue_idr]);
  rows.push(['Per pesanan', 'Komisi platform (Rp)', order.platform_fee]);
  rows.push(['Per pesanan', 'Biaya pembayaran (Rp)', order.payment_fee]);
  rows.push(['Per pesanan', 'Komisi afiliasi (Rp)', order.affiliate_fee]);
  rows.push(['Per pesanan', 'Cadangan retur (Rp)', order.return_reserve]);
  rows.push(['Per pesanan', 'Bea masuk ditanggung seller (Rp)', order.import_tax]);
  rows.push(['Per pesanan', 'Ongkir internasional (Rp)', order.intl_shipping]);
  rows.push(['Per pesanan', 'Berat tagih (kg)', order.chargeable_weight_kg]);
  rows.push(['Per pesanan', 'HPP (Rp)', order.unit_cost]);
  rows.push(['Per pesanan', 'Kemasan (Rp)', order.packaging_cost]);
  rows.push(['Per pesanan', 'Ongkir domestik (Rp)', order.domestic_shipping]);
  rows.push(['Per pesanan', 'Iklan (Rp)', order.ads_cost]);
  rows.push(['Per pesanan', 'Total biaya (Rp)', order.total_cost]);
  rows.push(['Per pesanan', 'Laba (Rp)', order.net_profit]);
  rows.push(['Per pesanan', 'Margin (%)', order.margin_pct]);
  rows.push(['Harga', 'Harga impas', pricing.break_even_price_foreign]);
  rows.push(['Harga', 'Harga target', pricing.target_price_foreign]);
  rows.push(['Harga', 'Harga rekomendasi', pricing.recommended_price_foreign]);
  rows.push(['Harga', 'Selisih ke target', pricing.price_gap_foreign]);
  rows.push(['Kurs', 'Kurs impas', fx.break_even_rate]);
  rows.push(['Kurs', 'Kurs untuk target margin', fx.target_margin_rate]);
  rows.push(['Kurs', 'Buffer kurs (%)', fx.buffer_pct]);

  if (domestic !== null) {
    rows.push(['Domestik', 'Harga (Rp)', domestic.price]);
    rows.push(['Domestik', 'Laba (Rp)', domestic.net_profit]);
    rows.push(['Domestik', 'Margin (%)', domestic.margin_pct]);
    rows.push(['Domestik', 'Harga impas (Rp)', domestic.break_even_price]);
    rows.push(['Domestik', 'Harga target (Rp)', domestic.target_price]);
  }

  rows.push(['Bulanan', 'Pesanan', monthly.orders_per_month]);
  rows.push(['Bulanan', 'Omzet ekspor (Rp)', monthly.export_revenue_idr]);
  rows.push(['Bulanan', 'Laba ekspor (Rp)', monthly.export_net_profit_idr]);
  rows.push(['Bulanan', 'Laba domestik (Rp)', monthly.domestic_net_profit_idr]);
  rows.push(['Bulanan', 'Selisih ekspor dan domestik (Rp)',
    monthly.export_vs_domestic_idr]);

  fx.scenarios.forEach((scenario) => {
    rows.push([
      'Skenario kurs ' + scenario.fx_change_pct + '%',
      'Kurs (Rp)',
      scenario.fx_rate,
    ]);
    rows.push([
      'Skenario kurs ' + scenario.fx_change_pct + '%',
      'Laba (Rp)',
      scenario.net_profit,
    ]);
    rows.push([
      'Skenario kurs ' + scenario.fx_change_pct + '%',
      'Margin (%)',
      scenario.margin_pct,
    ]);
  });

  return rows.map((row) => row.map(csvEscape).join(',')).join('\n');
}

function meta() {
  return {
    limits: LIMITS,
    fx_scenario_changes: FX_SCENARIO_CHANGES,
    status_labels: STATUS_LABELS,
    formula:
      'laba = omzet - komisi - pembayaran - afiliasi - retur - bea masuk - ' +
      'ongkir - HPP - kemasan - iklan',
    break_even_formula:
      'harga impas = biaya tetap / (1 - total biaya persen) / kurs',
    target_price_formula:
      'harga target = biaya tetap / (1 - total biaya persen - target margin) / kurs',
    fx_break_even_formula:
      'kurs impas = biaya tetap / (harga jual x (1 - total biaya persen))',
    assumptions: ASSUMPTIONS,
    scope_note: SCOPE_NOTE,
    disclaimer: DISCLAIMER,
  };
}

function analyze(raw) {
  const input = normalizeInput(raw);
  validateInput(input);

  const order = buildOrder(input);
  const pricing = buildPricing(input, order);
  const domestic = buildDomestic(input);
  const monthly = buildMonthly(input, order, domestic);
  const fx = buildFx(input, order);
  const summary = buildSummary(input, order, pricing, domestic, monthly, fx);
  const verdict = buildVerdict(input, order, pricing, domestic, monthly);
  const warnings = buildWarnings(input, order, pricing, domestic, monthly, fx);
  const recommendations = buildRecommendations(
    input,
    order,
    pricing,
    domestic,
    monthly,
    fx
  );

  return {
    input,
    order,
    pricing,
    domestic,
    monthly,
    fx,
    summary,
    verdict,
    warnings,
    recommendations,
    assumptions: ASSUMPTIONS,
    scope_note: SCOPE_NOTE,
    disclaimer: DISCLAIMER,
  };
}

module.exports = {
  LIMITS,
  FX_SCENARIO_CHANGES,
  meta,
  example,
  normalizeInput,
  validateInput,
  buildOrder,
  buildPricing,
  buildDomestic,
  buildFx,
  analyze,
  csvRows,
  round2,
  roundUpToStep,
  chargeableWeightKg,
  formatRupiah,
  formatPercent,
  formatForeign,
};
