'use strict';

const MAX_MONEY = 1000000000000;
const MAX_LABEL_LENGTH = 80;
const MAX_BUYER_FEE_PCT = 25;
const SCENARIO_OFFSETS = [-20, -10, 10, 20];
const EPSILON = 0.000001;

const DEFAULTS = {
  product_label: 'Jaket denim oversize',
  order_price: 249000,
  unit_cost: 110000,
  packaging_cost: 3500,
  original_shipping_subsidy: 12000,
  platform_fee_pct: 8,
  platform_fee_refunded_on_cancel: true,
  return_shipping_cost: 7000,
  damage_pct: 5,
  reship_shipping_cost: 15000,
  repackaging_cost: 3500,
  handling_cost: 2000,
  buyer_reship_fee: 0,
  reship_success_pct: 80,
};

function round2(value) {
  if (!Number.isFinite(value)) return value;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function roundUpTo(value, step) {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.ceil(value / step - EPSILON) * step;
}

function formatNumber(value, digits) {
  const places = typeof digits === 'number' ? digits : 0;
  const factor = Math.pow(10, places);
  const scaled = Math.round((value + Number.EPSILON) * factor) / factor;
  const negative = scaled < 0;
  const fixed = Math.abs(scaled).toFixed(places);
  const parts = fixed.split('.');
  const grouped = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const decimal = parts.length > 1 ? ',' + parts[1] : '';
  return (negative ? '-' : '') + grouped + decimal;
}

function formatRupiah(value) {
  const rounded = Math.round(value + (value < 0 ? -EPSILON : EPSILON));
  if (rounded < 0) return '-Rp ' + formatNumber(Math.abs(rounded), 0);
  return 'Rp ' + formatNumber(rounded, 0);
}

function formatPct(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'tidak tersedia';
  }
  return formatNumber(value, 2) + '%';
}

function parseNumber(value, fallback, label) {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value === 'boolean') {
    throw new Error(label + ' harus berupa angka.');
  }
  const parsed = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isFinite(parsed)) {
    throw new Error(label + ' harus berupa angka yang valid.');
  }
  return parsed;
}

function parseBoolean(value, fallback, label) {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value === 'boolean') return value;
  if (value === 1 || value === 0) return value === 1;
  const text = String(value).trim().toLowerCase();
  if (['true', 'ya', 'yes', '1'].indexOf(text) !== -1) return true;
  if (['false', 'tidak', 'no', '0'].indexOf(text) !== -1) return false;
  throw new Error(label + ' harus bernilai ya atau tidak.');
}

function cleanLabel(value) {
  if (typeof value !== 'string') return DEFAULTS.product_label;
  const trimmed = value.trim().replace(/\s+/g, ' ');
  return trimmed || DEFAULTS.product_label;
}

function normalizeInput(raw) {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return {
    product_label: cleanLabel(input.product_label),
    order_price: parseNumber(input.order_price, DEFAULTS.order_price, 'Harga jual'),
    unit_cost: parseNumber(input.unit_cost, DEFAULTS.unit_cost, 'HPP'),
    packaging_cost: parseNumber(
      input.packaging_cost, DEFAULTS.packaging_cost, 'Biaya kemasan awal'
    ),
    original_shipping_subsidy: parseNumber(
      input.original_shipping_subsidy,
      DEFAULTS.original_shipping_subsidy,
      'Ongkir awal yang ditanggung seller'
    ),
    platform_fee_pct: parseNumber(
      input.platform_fee_pct, DEFAULTS.platform_fee_pct, 'Komisi platform'
    ),
    platform_fee_refunded_on_cancel: parseBoolean(
      input.platform_fee_refunded_on_cancel,
      DEFAULTS.platform_fee_refunded_on_cancel,
      'Status pengembalian komisi'
    ),
    return_shipping_cost: parseNumber(
      input.return_shipping_cost,
      DEFAULTS.return_shipping_cost,
      'Ongkir balik ke seller'
    ),
    damage_pct: parseNumber(
      input.damage_pct, DEFAULTS.damage_pct, 'Risiko barang rusak'
    ),
    reship_shipping_cost: parseNumber(
      input.reship_shipping_cost,
      DEFAULTS.reship_shipping_cost,
      'Ongkir kirim ulang'
    ),
    repackaging_cost: parseNumber(
      input.repackaging_cost, DEFAULTS.repackaging_cost, 'Biaya kemasan ulang'
    ),
    handling_cost: parseNumber(
      input.handling_cost, DEFAULTS.handling_cost, 'Biaya penanganan ulang'
    ),
    buyer_reship_fee: parseNumber(
      input.buyer_reship_fee, DEFAULTS.buyer_reship_fee, 'Ongkir tambahan dari pembeli'
    ),
    reship_success_pct: parseNumber(
      input.reship_success_pct,
      DEFAULTS.reship_success_pct,
      'Peluang kirim ulang berhasil'
    ),
  };
}

function validateMoney(value, label) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(label + ' harus berupa angka yang valid.');
  }
  if (value < 0) {
    throw new Error(label + ' tidak boleh negatif.');
  }
  if (value > MAX_MONEY) {
    throw new Error(label + ' melebihi batas ' + formatRupiah(MAX_MONEY) + '.');
  }
}

function validatePercentage(value, label) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(label + ' harus berupa angka yang valid.');
  }
  if (value < 0 || value > 100) {
    throw new Error(label + ' harus antara 0 dan 100 persen.');
  }
}

function validateInput(input) {
  if (input.product_label.length > MAX_LABEL_LENGTH) {
    throw new Error('Nama produk maksimal ' + MAX_LABEL_LENGTH + ' karakter.');
  }
  if (input.order_price <= 0) {
    throw new Error('Harga jual harus lebih dari 0.');
  }
  validateMoney(input.order_price, 'Harga jual');
  validateMoney(input.unit_cost, 'HPP');
  validateMoney(input.packaging_cost, 'Biaya kemasan awal');
  validateMoney(input.original_shipping_subsidy, 'Ongkir awal yang ditanggung seller');
  validateMoney(input.return_shipping_cost, 'Ongkir balik ke seller');
  validateMoney(input.reship_shipping_cost, 'Ongkir kirim ulang');
  validateMoney(input.repackaging_cost, 'Biaya kemasan ulang');
  validateMoney(input.handling_cost, 'Biaya penanganan ulang');
  validateMoney(input.buyer_reship_fee, 'Ongkir tambahan dari pembeli');
  validatePercentage(input.platform_fee_pct, 'Komisi platform');
  validatePercentage(input.damage_pct, 'Risiko barang rusak');
  validatePercentage(input.reship_success_pct, 'Peluang kirim ulang berhasil');
}

function meta() {
  return {
    limits: {
      max_order_price: MAX_MONEY,
      max_cost: MAX_MONEY,
      max_percentage: 100,
      max_label_length: MAX_LABEL_LENGTH,
      max_buyer_fee_pct: MAX_BUYER_FEE_PCT,
    },
    scenario_offsets: SCENARIO_OFFSETS.slice(),
    status_labels: {
      reship: 'Kirim ulang',
      refund: 'Refund',
    },
    verdict_labels: {
      reship_free: 'Kirim ulang gratis lebih untung',
      reship_with_fee: 'Minta ongkir tambahan',
      refund: 'Refund lebih aman',
    },
    formula: 'laba normal = harga jual - komisi - HPP - kemasan - ongkir awal',
    refund_formula:
      'rugi refund = kemasan + ongkir awal + ongkir balik + ' +
      'komisi hangus + risiko rusak',
    reship_formula:
      'laba harapan = peluang berhasil x laba berhasil + ' +
      '(1 - peluang berhasil) x laba gagal',
    break_even_success_formula:
      'peluang impas = (rugi refund - laba gagal) / (laba berhasil - laba gagal) x 100',
    break_even_fee_formula:
      'ongkir tambahan minimum = (rugi refund - laba harapan tanpa ' +
      'ongkir tambahan) / peluang berhasil',
    assumptions: [
      'Satu order berisi satu unit barang dan satu alamat pengiriman.',
      'Paket percobaan pertama sudah dikirim, gagal diterima, lalu kembali ke seller.',
      'HPP tidak masuk biaya hangus saat refund karena barang kembali ' +
      'ke stok, kecuali bagian yang rusak.',
      'Risiko barang rusak dihitung sebagai persentase HPP dan hanya ' +
      'muncul saat order berakhir refund atau kirim ulang gagal.',
      'Ongkir awal, ongkir balik, ongkir kirim ulang, kemasan ulang, ' +
      'dan biaya penanganan diisi seller dari tagihan nyata.',
      'Komisi platform dihitung dari harga jual. Jika refund membatalkan ' +
      'komisi, komisi tidak masuk biaya hangus.',
      'Ongkir tambahan dari pembeli dianggap hanya diterima jika kirim ' +
      'ulang berhasil, dan tidak dikenakan komisi tambahan.',
      'Peluang berhasil adalah perkiraan seller untuk satu kali kirim ' +
      'ulang, bukan angka resmi marketplace atau kurir.',
      'Perhitungan hanya membandingkan satu kali kirim ulang dengan ' +
      'refund. Kirim ulang berkali-kali perlu dihitung ulang.',
      'Batas ongkir tambahan yang dianggap wajar adalah 25 persen harga ' +
      'jual. Di atas itu refund dinilai lebih aman.',
      'Tidak termasuk pajak penghasilan, biaya iklan, biaya admin bank, dan nilai waktu seller.',
    ],
    scope_note:
      'Tool tidak menetapkan tarif ongkir, komisi, atau kebijakan retur ' +
      'marketplace. Semua angka berasal dari input seller.',
    disclaimer:
      'Cocokkan ongkir, komisi, dan status barang dengan bukti kurir ' +
      'serta seller center sebelum memutuskan kirim ulang atau refund.',
  };
}

function example() {
  return Object.assign({}, DEFAULTS);
}

function calculateBreakEvenSuccess(successProfit, failProfit, refundProfit) {
  const denominator = successProfit - failProfit;
  if (denominator <= EPSILON) return null;
  const percentage = ((refundProfit - failProfit) / denominator) * 100;
  if (!Number.isFinite(percentage)) return null;
  return round2(percentage);
}

function calculateBreakEvenFee(p, successProfitBeforeFee, failProfit, refundProfit) {
  if (p <= EPSILON) return null;
  const expectedBeforeFee =
    p * successProfitBeforeFee + (1 - p) * failProfit;
  return (refundProfit - expectedBeforeFee) / p;
}

function evaluateScenario(input, successPct, refundProfit, base) {
  const p = successPct / 100;
  const successProfit = base.successProfitBeforeFee + input.buyer_reship_fee;
  const expectedProfit = p * successProfit + (1 - p) * base.failProfit;
  return {
    success_pct: round2(successPct),
    expected_profit: round2(expectedProfit),
    expected_margin_pct: round2((expectedProfit / input.order_price) * 100),
    advantage_vs_refund: round2(expectedProfit - refundProfit),
    status: expectedProfit >= refundProfit - EPSILON ? 'reship' : 'refund',
  };
}

function buildScenarioPercents(current) {
  const values = [current];
  SCENARIO_OFFSETS.forEach((offset) => {
    values.push(Math.min(100, Math.max(0, current + offset)));
  });
  values.sort((a, b) => a - b);
  const unique = [];
  values.forEach((value) => {
    if (unique.indexOf(value) === -1) unique.push(value);
  });
  return unique;
}

function analyze(raw) {
  const input = normalizeInput(raw);
  validateInput(input);

  const price = input.order_price;
  const platformFee = price * (input.platform_fee_pct / 100);
  const feeLostOnCancel = input.platform_fee_refunded_on_cancel ? 0 : platformFee;
  const damageLoss = input.unit_cost * (input.damage_pct / 100);
  const firstAttemptLoss =
    input.packaging_cost +
    input.original_shipping_subsidy +
    input.return_shipping_cost;

  const normalProfit =
    price -
    platformFee -
    input.unit_cost -
    input.packaging_cost -
    input.original_shipping_subsidy;
  const normalMarginPct = (normalProfit / price) * 100;

  const refundLoss = firstAttemptLoss + feeLostOnCancel + damageLoss;
  const refundProfit = -refundLoss;

  const reshipFixedCost =
    input.reship_shipping_cost + input.repackaging_cost + input.handling_cost;
  const successProfitBeforeFee =
    price -
    platformFee -
    input.unit_cost -
    firstAttemptLoss -
    reshipFixedCost;
  const successProfit = successProfitBeforeFee + input.buyer_reship_fee;
  const failLoss =
    firstAttemptLoss +
    reshipFixedCost +
    input.return_shipping_cost +
    feeLostOnCancel +
    damageLoss;
  const failProfit = -failLoss;

  const p = input.reship_success_pct / 100;
  const expectedProfit = p * successProfit + (1 - p) * failProfit;
  const advantageVsRefund = expectedProfit - refundProfit;
  const breakEvenSuccess = calculateBreakEvenSuccess(
    successProfit, failProfit, refundProfit
  );
  const breakEvenFee = calculateBreakEvenFee(
    p, successProfitBeforeFee, failProfit, refundProfit
  );
  const minimumBuyerFee = breakEvenFee === null
    ? null
    : roundUpTo(Math.max(0, breakEvenFee), 1000);
  const feeLimit = price * (MAX_BUYER_FEE_PCT / 100);

  let verdict;
  if (successProfit <= EPSILON) {
    verdict = {
      code: 'refund',
      level: 'ember',
      label: 'Refund lebih aman',
      note:
        'Kirim ulang yang berhasil pun rugi ' + formatRupiah(successProfit) +
        ', jadi tambahan ongkir dan risiko tidak menutup kerugian.',
    };
  } else if (expectedProfit >= refundProfit - EPSILON) {
    if (input.buyer_reship_fee > 0) {
      verdict = {
        code: 'reship_with_fee',
        level: 'ok',
        label: 'Kirim ulang dengan ongkir tambahan',
        note:
          'Dengan ongkir tambahan ' + formatRupiah(input.buyer_reship_fee) +
          ', laba harapan kirim ulang ' + formatRupiah(expectedProfit) +
          ', lebih baik ' + formatRupiah(advantageVsRefund) +
          ' daripada refund yang rugi ' + formatRupiah(-refundProfit) + '.',
      };
    } else {
      verdict = {
        code: 'reship_free',
        level: 'ok',
        label: 'Kirim ulang gratis lebih untung',
        note:
          'Laba harapan kirim ulang ' + formatRupiah(expectedProfit) +
          ', lebih baik ' + formatRupiah(advantageVsRefund) +
          ' daripada refund yang rugi ' + formatRupiah(-refundProfit) + '.',
      };
    }
  } else if (
    breakEvenFee !== null &&
    breakEvenFee > 0 &&
    breakEvenFee <= feeLimit
  ) {
    verdict = {
      code: 'reship_with_fee',
      level: 'signal',
      label: 'Minta ongkir tambahan sebelum kirim ulang',
      note:
        'Dengan ongkir tambahan ' + formatRupiah(input.buyer_reship_fee) +
        ', laba harapan kirim ulang ' + formatRupiah(expectedProfit) +
        '. Minta minimal ' + formatRupiah(minimumBuyerFee) +
        ' agar setara dengan refund ' + formatRupiah(refundProfit) + '.',
    };
  } else {
    verdict = {
      code: 'refund',
      level: 'ember',
      label: 'Refund lebih aman',
      note:
        'Laba harapan kirim ulang ' + formatRupiah(expectedProfit) +
        ' lebih buruk dari refund ' + formatRupiah(refundProfit) +
        ' dan ongkir tambahan yang dibutuhkan tidak wajar.',
    };
  }

  const warnings = [];
  if (successProfit < 0) {
    warnings.push(
      'Kirim ulang yang berhasil pun rugi ' + formatRupiah(successProfit) +
      '. Periksa harga jual, HPP, atau ongkir sebelum mencoba lagi.'
    );
  }
  if (input.reship_success_pct === 0) {
    warnings.push(
      'Peluang berhasil 0 persen membuat kirim ulang pasti menambah kerugian.'
    );
  } else if (
    breakEvenSuccess !== null &&
    input.reship_success_pct < breakEvenSuccess
  ) {
    warnings.push(
      'Peluang berhasil ' + formatPct(input.reship_success_pct) +
      ' di bawah titik impas ' + formatPct(breakEvenSuccess) +
      ', sehingga refund lebih murah.'
    );
  }
  if (breakEvenSuccess !== null && breakEvenSuccess > 100) {
    warnings.push(
      'Bahkan peluang berhasil 100 persen belum cukup menutup biaya kirim ulang.'
    );
  } else if (breakEvenSuccess !== null && breakEvenSuccess > 50) {
    warnings.push(
      'Butuh peluang berhasil minimal ' + formatPct(breakEvenSuccess) +
      ' agar kirim ulang tidak lebih rugi dari refund. Peluang setinggi itu sulit dijamin.'
    );
  }
  if (input.buyer_reship_fee === 0 && expectedProfit < normalProfit - EPSILON) {
    warnings.push(
      'Kirim ulang gratis menurunkan laba dari ' + formatRupiah(normalProfit) +
      ' pada pesanan normal menjadi ' + formatRupiah(expectedProfit) +
      ' secara harapan.'
    );
  }
  if (input.damage_pct > 10) {
    warnings.push(
      'Risiko barang rusak ' + formatPct(input.damage_pct) +
      ' membuat kerugian saat gagal kembali membesar ' + formatRupiah(damageLoss) + '.'
    );
  }
  if (
    input.return_shipping_cost + input.reship_shipping_cost >
    price * 0.1
  ) {
    warnings.push(
      'Total ongkir balik dan kirim ulang ' +
      formatRupiah(input.return_shipping_cost + input.reship_shipping_cost) +
      ' melebihi 10 persen harga jual.'
    );
  }
  if (!input.platform_fee_refunded_on_cancel) {
    warnings.push(
      'Komisi platform ' + formatRupiah(platformFee) +
      ' tetap hangus saat order dibatalkan atau direfund.'
    );
  }
  if (normalMarginPct < 15) {
    warnings.push(
      'Margin pesanan normal hanya ' + formatPct(normalMarginPct) +
      ', sehingga ruang menyerap biaya kirim ulang tipis.'
    );
  }
  if (normalProfit <= 0) {
    warnings.push(
      'Pesanan normal sudah rugi ' + formatRupiah(normalProfit) +
      '. Perbaiki harga atau biaya sebelum menawarkan kirim ulang.'
    );
  }

  const recommendations = [];
  recommendations.push(
    'Jika dibatalkan, refund menelan kerugian ' + formatRupiah(refundLoss) +
    ' tanpa pemasukan.'
  );
  if (expectedProfit >= refundProfit - EPSILON) {
    recommendations.push(
      'Kirim ulang dengan peluang ' + formatPct(input.reship_success_pct) +
      ' menghasilkan laba harapan ' + formatRupiah(expectedProfit) +
      ', lebih baik ' + formatRupiah(advantageVsRefund) + ' dibanding refund.'
    );
  } else {
    recommendations.push(
      'Dengan peluang ' + formatPct(input.reship_success_pct) +
      ', kirim ulang bernilai ' + formatRupiah(expectedProfit) +
      ', lebih buruk ' + formatRupiah(Math.abs(advantageVsRefund)) + ' dibanding refund.'
    );
  }
  if (breakEvenSuccess !== null) {
    if (input.reship_success_pct >= breakEvenSuccess - EPSILON) {
      recommendations.push(
        'Peluang berhasil ' + formatPct(input.reship_success_pct) +
        ' sudah di atas titik impas ' + formatPct(breakEvenSuccess) +
        ' dibanding refund.'
      );
    } else {
      recommendations.push(
        'Peluang berhasil perlu naik ke minimal ' + formatPct(breakEvenSuccess) +
        ' agar kirim ulang setara dengan refund.'
      );
    }
  }
  recommendations.push(
    'Jika memilih kirim ulang, biaya tambahan dibanding pesanan normal adalah ' +
    formatRupiah(Math.max(0, normalProfit - successProfitBeforeFee)) +
    ' per pesanan yang berhasil.'
  );
  if (verdict.code === 'refund') {
    if (
      minimumBuyerFee !== null &&
      minimumBuyerFee > 0 &&
      minimumBuyerFee <= feeLimit &&
      successProfit > EPSILON
    ) {
      recommendations.push(
        'Minta ongkir tambahan minimal ' + formatRupiah(minimumBuyerFee) +
        ' ke pembeli, atau pilih refund jika pembeli menolak.'
      );
    } else if (minimumBuyerFee !== null && minimumBuyerFee > feeLimit) {
      recommendations.push(
        'Ongkir tambahan yang dibutuhkan ' + formatRupiah(minimumBuyerFee) +
        ' melebihi batas wajar ' + formatRupiah(feeLimit) + ', jadi refund lebih aman.'
      );
    } else {
      recommendations.push(
        'Pilih refund atau perbaiki harga, HPP, dan ongkir sebelum menawarkan kirim ulang.'
      );
    }
  } else if (verdict.code === 'reship_with_fee' && verdict.level === 'signal') {
    recommendations.push(
      'Minta ongkir tambahan minimal ' + formatRupiah(minimumBuyerFee) +
      ' ke pembeli, atau pilih refund jika pembeli menolak.'
    );
  } else if (verdict.code === 'reship_with_fee') {
    recommendations.push(
      'Ongkir tambahan ' + formatRupiah(input.buyer_reship_fee) +
      ' yang diminta masih membuat kirim ulang lebih baik dari refund.'
    );
  } else {
    recommendations.push(
      'Tidak perlu membebani pembeli ongkir tambahan karena kirim ulang ' +
      'gratis sudah lebih baik dari refund.'
    );
  }
  const baseProfit = verdict.code === 'refund'
    ? refundProfit
    : Math.max(refundProfit, expectedProfit);
  let extraOrders = 0;
  if (baseProfit < 0) {
    extraOrders = normalProfit > 0
      ? Math.ceil(-baseProfit / normalProfit - EPSILON)
      : null;
  }
  if (extraOrders !== null && extraOrders > 0) {
    recommendations.push(
      'Untuk menutup kerugian jalur terbaik, dibutuhkan ' + extraOrders +
      ' pesanan normal tambahan.'
    );
  } else if (extraOrders === 0) {
    recommendations.push(
      'Jalur terbaik masih positif sehingga tidak perlu pesanan tambahan untuk menutup kerugian.'
    );
  }

  const scenarioPercents = buildScenarioPercents(input.reship_success_pct);
  const base = {
    successProfitBeforeFee,
    failProfit,
  };
  const scenarios = scenarioPercents.map((successPct) => {
    const scenario = evaluateScenario(input, successPct, refundProfit, base);
    scenario.is_current = Math.abs(successPct - input.reship_success_pct) < EPSILON;
    return scenario;
  });

  const bestOption = verdict.code === 'refund' ? 'refund' : 'reship';
  const bestNetProfit = verdict.code === 'refund'
    ? refundProfit
    : Math.max(refundProfit, expectedProfit);

  return {
    input,
    normal: {
      gross_price: round2(price),
      platform_fee: round2(platformFee),
      total_cost: round2(
        platformFee + input.unit_cost +
        input.packaging_cost + input.original_shipping_subsidy
      ),
      net_profit: round2(normalProfit),
      margin_pct: round2(normalMarginPct),
    },
    failed_attempt: {
      packaging_cost: round2(input.packaging_cost),
      original_shipping_subsidy: round2(input.original_shipping_subsidy),
      return_shipping_cost: round2(input.return_shipping_cost),
      platform_fee_lost: round2(feeLostOnCancel),
      damage_loss: round2(damageLoss),
      total_sunk_cost: round2(firstAttemptLoss + feeLostOnCancel),
    },
    refund: {
      revenue: 0,
      total_loss: round2(refundLoss),
      net_profit: round2(refundProfit),
    },
    reship: {
      buyer_reship_fee: round2(input.buyer_reship_fee),
      reship_fixed_cost: round2(reshipFixedCost),
      success_profit_before_fee: round2(successProfitBeforeFee),
      success_profit: round2(successProfit),
      fail_loss: round2(failLoss),
      fail_profit: round2(failProfit),
      expected_profit: round2(expectedProfit),
      expected_margin_pct: round2((expectedProfit / price) * 100),
      advantage_vs_refund: round2(advantageVsRefund),
      extra_cost_vs_normal: round2(normalProfit - successProfitBeforeFee),
      break_even_success_pct: breakEvenSuccess,
      break_even_buyer_fee: breakEvenFee === null ? null : round2(breakEvenFee),
      minimum_buyer_fee: minimumBuyerFee,
      fee_limit: round2(feeLimit),
      fee_gap: breakEvenFee === null
        ? null
        : round2(breakEvenFee - input.buyer_reship_fee),
    },
    comparison: {
      best_option: bestOption,
      best_net_profit: round2(bestNetProfit),
      extra_orders_to_recover: extraOrders,
      success_probability_needed_pct: breakEvenSuccess,
    },
    verdict,
    warnings,
    recommendations,
    scenarios,
  };
}

function csvEscape(value) {
  const text = String(value);
  if (/[",\n\r]/.test(text)) {
    return '"' + text.replace(/"/g, '""') + '"';
  }
  return text;
}

function csvRows(raw) {
  const result = analyze(raw);
  const input = result.input;
  const rows = [];
  const add = (section, metric, value) => {
    rows.push([section, metric, value].map(csvEscape).join(','));
  };

  add('Pesanan', 'Nama produk', input.product_label);
  add('Pesanan', 'Harga jual (Rp)', input.order_price);
  add('Pesanan', 'Laba normal (Rp)', result.normal.net_profit);
  add('Pesanan', 'Margin normal (%)', result.normal.margin_pct);
  add('Percobaan gagal', 'Total biaya hangus (Rp)',
    result.failed_attempt.total_sunk_cost);
  add('Percobaan gagal', 'Risiko barang rusak (Rp)',
    result.failed_attempt.damage_loss);
  add('Refund', 'Total kerugian (Rp)', result.refund.total_loss);
  add('Refund', 'Laba bersih (Rp)', result.refund.net_profit);
  add('Kirim ulang', 'Ongkir tambahan pembeli (Rp)', input.buyer_reship_fee);
  add('Kirim ulang', 'Laba jika berhasil (Rp)', result.reship.success_profit);
  add('Kirim ulang', 'Laba jika gagal (Rp)', result.reship.fail_profit);
  add('Kirim ulang', 'Laba harapan (Rp)', result.reship.expected_profit);
  add('Kirim ulang', 'Margin harapan (%)', result.reship.expected_margin_pct);
  add('Kirim ulang', 'Selisih vs refund (Rp)', result.reship.advantage_vs_refund);
  add('Kirim ulang', 'Titik impas peluang berhasil (%)',
    result.reship.break_even_success_pct === null
      ? ''
      : result.reship.break_even_success_pct);
  add('Kirim ulang', 'Ongkir tambahan minimum (Rp)',
    result.reship.minimum_buyer_fee === null
      ? ''
      : result.reship.minimum_buyer_fee);
  add('Keputusan', 'Verdict', result.verdict.label);
  add('Keputusan', 'Pilihan terbaik saat ini', result.comparison.best_option);
  add('Keputusan', 'Pesanan tambahan untuk menutup kerugian',
    result.comparison.extra_orders_to_recover === null
      ? ''
      : result.comparison.extra_orders_to_recover);

  result.scenarios.forEach((scenario) => {
    const section = 'Skenario peluang ' + formatNumber(scenario.success_pct, 0) + '%';
    add(section, 'Laba harapan (Rp)', scenario.expected_profit);
    add(section, 'Selisih vs refund (Rp)', scenario.advantage_vs_refund);
    add(section, 'Status', scenario.status === 'reship' ? 'Kirim ulang' : 'Refund');
  });

  return rows.join('\n');
}

module.exports = {
  meta,
  example,
  normalizeInput,
  analyze,
  csvRows,
  formatNumber,
  formatRupiah,
  formatPct,
  round2,
};
