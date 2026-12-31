'use strict';

const MAX_MONEY = 1000000000000;
const MAX_LABEL_LENGTH = 80;
const SCENARIO_MULTIPLIERS = [0.5, 0.75, 1, 1.25, 1.5];
const EPSILON = 0.000001;

const DEFAULTS = {
  product_label: 'Sepatu lari mesh',
  order_price: 289000,
  unit_cost: 135000,
  packaging_cost: 4000,
  outbound_shipping_cost: 12000,
  platform_fee_pct: 8,
  fee_refunded_on_refund: true,
  partial_refund_amount: 45000,
  return_shipping_cost: 18000,
  inspection_cost: 3000,
  restock_value_pct: 85,
};

function round2(value) {
  if (!Number.isFinite(value)) return value;
  return Math.round((value + Number.EPSILON) * 100) / 100;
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
    outbound_shipping_cost: parseNumber(
      input.outbound_shipping_cost,
      DEFAULTS.outbound_shipping_cost,
      'Ongkir awal yang ditanggung seller'
    ),
    platform_fee_pct: parseNumber(
      input.platform_fee_pct, DEFAULTS.platform_fee_pct, 'Komisi platform'
    ),
    fee_refunded_on_refund: parseBoolean(
      input.fee_refunded_on_refund,
      DEFAULTS.fee_refunded_on_refund,
      'Status pengembalian komisi'
    ),
    partial_refund_amount: parseNumber(
      input.partial_refund_amount,
      DEFAULTS.partial_refund_amount,
      'Nominal refund sebagian'
    ),
    return_shipping_cost: parseNumber(
      input.return_shipping_cost,
      DEFAULTS.return_shipping_cost,
      'Ongkir balik ke seller'
    ),
    inspection_cost: parseNumber(
      input.inspection_cost, DEFAULTS.inspection_cost, 'Biaya pemeriksaan retur'
    ),
    restock_value_pct: parseNumber(
      input.restock_value_pct,
      DEFAULTS.restock_value_pct,
      'Nilai barang kembali'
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
  validateMoney(input.outbound_shipping_cost, 'Ongkir awal yang ditanggung seller');
  validateMoney(input.partial_refund_amount, 'Nominal refund sebagian');
  validateMoney(input.return_shipping_cost, 'Ongkir balik ke seller');
  validateMoney(input.inspection_cost, 'Biaya pemeriksaan retur');
  if (input.partial_refund_amount > input.order_price) {
    throw new Error('Nominal refund sebagian tidak boleh melebihi harga jual.');
  }
  validatePercentage(input.platform_fee_pct, 'Komisi platform');
  validatePercentage(input.restock_value_pct, 'Nilai barang kembali');
}

function meta() {
  return {
    limits: {
      max_order_price: MAX_MONEY,
      max_cost: MAX_MONEY,
      max_percentage: 100,
      max_label_length: MAX_LABEL_LENGTH,
    },
    scenario_multipliers: SCENARIO_MULTIPLIERS.slice(),
    status_labels: {
      partial_refund: 'Refund sebagian',
      full_return: 'Retur barang',
      tie: 'Setara',
    },
    verdict_labels: {
      partial_refund: 'Terima refund sebagian',
      full_return: 'Minta barang diretur',
      tie: 'Dua pilihan setara',
    },
    normal_formula:
      'laba normal = harga jual - komisi - HPP - kemasan - ongkir awal',
    partial_formula:
      'laba refund sebagian = harga jual - refund - komisi tersisa - ' +
      'HPP - kemasan - ongkir awal',
    return_formula:
      'laba retur = -komisi hangus - HPP + nilai sisa - kemasan - ' +
      'ongkir awal - ongkir balik - biaya pemeriksaan',
    break_even_formula:
      'refund maksimal = (laba refund sebagian tanpa refund - laba retur) / ' +
      '(1 - komisi persen / 100)',
    assumptions: [
      'Satu pesanan berisi satu unit barang dan satu alamat pengiriman.',
      'Pembeli meminta refund sebagian tanpa mengirim barang kembali, ' +
        'atau memilih retur penuh dengan barang dikirim balik ke seller.',
      'Komisi platform dihitung dari harga jual. Jika komisi kembali saat ' +
        'refund, komisi refund sebagian dikembalikan sebanding nominal refund.',
      'Jika kotak pengembalian komisi tidak dicentang, seluruh komisi tetap ' +
        'hangus baik pada refund sebagian maupun retur penuh.',
      'HPP dianggap sudah dikeluarkan. Nilai barang kembali adalah persentase ' +
        'HPP yang bisa dijual lagi setelah retur.',
      'Ongkir awal, kemasan, ongkir balik, dan biaya pemeriksaan diisi seller ' +
        'dari tagihan atau perkiraan nyata.',
      'Refund sebagian tidak menambah ongkir, kemasan, atau biaya pemeriksaan.',
      'Retur penuh mengembalikan seluruh harga jual kepada pembeli tanpa ' +
        'pemotongan biaya retur.',
      'Batas aman refund sebagian dibulatkan ke bawah per Rp 1.000 agar ' +
        'mudah dipakai saat menawar ke pembeli.',
      'Tidak termasuk pajak penghasilan, biaya iklan, biaya admin bank, nilai ' +
        'waktu seller, dan dampak reputasi toko.',
      'Skor dan keputusan memakai input seller, bukan tarif resmi marketplace.',
    ],
    scope_note:
      'Tool tidak menetapkan tarif komisi, ongkir, atau kebijakan refund ' +
      'marketplace. Semua angka berasal dari input seller.',
    disclaimer:
      'Cocokkan komisi, ongkir, dan kondisi barang dengan seller center serta ' +
      'bukti pengiriman sebelum memutuskan refund sebagian atau retur.',
  };
}

function example() {
  return Object.assign({}, DEFAULTS);
}

function calculatePartial(amount, input, platformFee) {
  const feeRemaining = input.fee_refunded_on_refund
    ? platformFee * ((input.order_price - amount) / input.order_price)
    : platformFee;
  const feeRefunded = platformFee - feeRemaining;
  const netProfit =
    input.order_price - amount - feeRemaining - input.unit_cost -
    input.packaging_cost - input.outbound_shipping_cost;
  return { feeRemaining, feeRefunded, netProfit };
}

function buildScenarioAmounts(current, price) {
  const base = current > EPSILON ? current : price * 0.1;
  const amounts = [];
  SCENARIO_MULTIPLIERS.forEach((multiplier) => {
    const amount = round2(Math.min(price, base * multiplier));
    const exists = amounts.some((value) => Math.abs(value - amount) < EPSILON);
    if (!exists) amounts.push(amount);
  });
  amounts.sort((a, b) => a - b);
  return amounts;
}

function analyze(raw) {
  const input = normalizeInput(raw);
  validateInput(input);

  const price = input.order_price;
  const platformFee = price * (input.platform_fee_pct / 100);
  const normalProfit =
    price - platformFee - input.unit_cost - input.packaging_cost -
    input.outbound_shipping_cost;
  const normalMarginPct = (normalProfit / price) * 100;

  const partial = calculatePartial(input.partial_refund_amount, input, platformFee);
  const partialProfit = partial.netProfit;
  const partialLoss = normalProfit - partialProfit;
  const partialMarginPct = (partialProfit / price) * 100;
  const refundPctOfPrice = (input.partial_refund_amount / price) * 100;

  const feeLostOnReturn = input.fee_refunded_on_refund ? 0 : platformFee;
  const salvageValue = input.unit_cost * (input.restock_value_pct / 100);
  const stockLoss = input.unit_cost - salvageValue;
  const returnProfit =
    -feeLostOnReturn - stockLoss - input.packaging_cost -
    input.outbound_shipping_cost - input.return_shipping_cost -
    input.inspection_cost;
  const returnLoss = normalProfit - returnProfit;
  const returnMarginPct = (returnProfit / price) * 100;

  const advantageVsReturn = partialProfit - returnProfit;
  const slope = input.fee_refunded_on_refund
    ? 1 - input.platform_fee_pct / 100
    : 1;
  let breakEvenRaw;
  if (slope > EPSILON) {
    breakEvenRaw = (normalProfit - returnProfit) / slope;
  } else {
    breakEvenRaw = normalProfit > returnProfit + EPSILON ? price : 0;
  }
  breakEvenRaw = Math.min(price, Math.max(0, breakEvenRaw));
  const maxSafe = Math.floor((breakEvenRaw + EPSILON) / 1000) * 1000;
  const marginOfSafety = breakEvenRaw - input.partial_refund_amount;

  let verdict;
  if (partialProfit > returnProfit + EPSILON) {
    verdict = {
      code: 'partial_refund',
      level: 'ok',
      label: 'Terima refund sebagian',
      note:
        'Refund sebagian ' + formatRupiah(input.partial_refund_amount) +
        ' menyisakan laba ' + formatRupiah(partialProfit) +
        ', lebih baik ' + formatRupiah(advantageVsReturn) +
        ' daripada retur yang berakhir ' + formatRupiah(returnProfit) + '.',
    };
  } else if (returnProfit > partialProfit + EPSILON) {
    verdict = {
      code: 'full_return',
      level: 'ember',
      label: 'Minta barang diretur',
      note:
        'Retur menghasilkan ' + formatRupiah(returnProfit) +
        ', lebih baik ' + formatRupiah(-advantageVsReturn) +
        ' daripada refund sebagian ' + formatRupiah(input.partial_refund_amount) +
        ' yang berakhir ' + formatRupiah(partialProfit) + '.',
    };
  } else {
    verdict = {
      code: 'tie',
      level: 'signal',
      label: 'Dua pilihan setara',
      note:
        'Refund sebagian dan retur sama-sama menghasilkan ' +
        formatRupiah(partialProfit) + ' pada input ini.',
    };
  }

  const warnings = [];
  if (normalProfit <= 0) {
    warnings.push(
      'Pesanan normal sudah rugi ' + formatRupiah(normalProfit) +
      '. Perbaiki harga atau biaya sebelum menawarkan refund.'
    );
  }
  if (!input.fee_refunded_on_refund && platformFee > 0) {
    warnings.push(
      'Komisi platform ' + formatRupiah(platformFee) +
      ' tetap hangus saat refund sebagian maupun retur penuh.'
    );
  }
  if (input.restock_value_pct < 50) {
    warnings.push(
      'Nilai barang kembali hanya ' + formatPct(input.restock_value_pct) +
      ' dari HPP, sehingga retur menanggung selisih stok ' +
      formatRupiah(stockLoss) + '.'
    );
  }
  if (input.restock_value_pct === 0) {
    warnings.push(
      'Nilai barang kembali 0 persen, jadi seluruh HPP ' +
      formatRupiah(input.unit_cost) + ' hangus jika retur.'
    );
  }
  if (input.partial_refund_amount > breakEvenRaw + EPSILON) {
    warnings.push(
      'Refund sebagian ' + formatRupiah(input.partial_refund_amount) +
      ' melebihi batas aman ' + formatRupiah(breakEvenRaw) +
      ', sehingga retur lebih murah.'
    );
  }
  if (refundPctOfPrice >= 30) {
    warnings.push(
      'Refund sebagian ' + formatPct(refundPctOfPrice) +
      ' dari harga jual sudah cukup besar. Pertimbangkan retur atau tawaran balik.'
    );
  }
  if (
    input.return_shipping_cost + input.inspection_cost >
    price * 0.1
  ) {
    warnings.push(
      'Total ongkir balik dan biaya pemeriksaan ' +
      formatRupiah(input.return_shipping_cost + input.inspection_cost) +
      ' melebihi 10 persen harga jual.'
    );
  }

  const recommendations = [];
  recommendations.push(
    'Refund sebagian ' + formatRupiah(input.partial_refund_amount) +
    ' setara ' + formatPct(refundPctOfPrice) + ' dari harga jual.'
  );
  if (breakEvenRaw >= price - EPSILON) {
    recommendations.push(
      'Batas aman refund mencapai harga jual penuh ' + formatRupiah(price) +
      ', jadi refund sebagian berapa pun tidak lebih buruk dari retur pada angka ini.'
    );
  } else if (maxSafe > 0) {
    recommendations.push(
      'Batas aman refund sebagian sampai ' + formatRupiah(breakEvenRaw) +
      ', dibulatkan menjadi ' + formatRupiah(maxSafe) + ' untuk tawaran balik.'
    );
  } else {
    recommendations.push(
      'Batas aman refund sebagian Rp 0, jadi retur lebih baik meski pembeli ' +
      'meminta refund kecil.'
    );
  }
  if (verdict.code === 'partial_refund') {
    recommendations.push(
      'Terima refund sebagian ' + formatRupiah(input.partial_refund_amount) +
      ' dan hemat ' + formatRupiah(advantageVsReturn) + ' dibanding retur.'
    );
  } else if (verdict.code === 'full_return') {
    recommendations.push(
      'Tolak refund sebagian dan minta retur, atau tawarkan balik maksimal ' +
      formatRupiah(maxSafe) + ' bila pembeli mau menyimpan barang.'
    );
  } else {
    recommendations.push(
      'Pilih jalur yang paling cepat diproses karena laba kedua pilihan sama.'
    );
  }

  const bestProfit = Math.max(partialProfit, returnProfit);
  let extraOrders = 0;
  if (bestProfit < -EPSILON) {
    extraOrders = normalProfit > 0
      ? Math.ceil(-bestProfit / normalProfit - EPSILON)
      : null;
  }
  if (extraOrders !== null && extraOrders > 0) {
    recommendations.push(
      'Untuk menutup kerugian jalur terbaik, dibutuhkan ' + extraOrders +
      ' pesanan normal tambahan.'
    );
  } else if (extraOrders === 0) {
    recommendations.push(
      'Jalur terbaik masih positif sehingga tidak perlu pesanan tambahan.'
    );
  }

  const scenarioAmounts = buildScenarioAmounts(
    input.partial_refund_amount, price
  );
  const scenarios = scenarioAmounts.map((amount) => {
    const scenarioPartial = calculatePartial(amount, input, platformFee);
    const difference = scenarioPartial.netProfit - returnProfit;
    let status = 'tie';
    if (scenarioPartial.netProfit > returnProfit + EPSILON) {
      status = 'partial_refund';
    } else if (returnProfit > scenarioPartial.netProfit + EPSILON) {
      status = 'full_return';
    }
    return {
      refund_amount: round2(amount),
      refund_pct_of_price: round2((amount / price) * 100),
      partial_profit: round2(scenarioPartial.netProfit),
      advantage_vs_return: round2(difference),
      status,
      is_current:
        Math.abs(amount - input.partial_refund_amount) < EPSILON,
    };
  });

  let bestOption = 'tie';
  if (partialProfit > returnProfit + EPSILON) bestOption = 'partial_refund';
  if (returnProfit > partialProfit + EPSILON) bestOption = 'full_return';

  return {
    input,
    normal: {
      gross_price: round2(price),
      platform_fee: round2(platformFee),
      total_cost: round2(
        platformFee + input.unit_cost + input.packaging_cost +
        input.outbound_shipping_cost
      ),
      net_profit: round2(normalProfit),
      margin_pct: round2(normalMarginPct),
    },
    partial_refund: {
      refund_amount: round2(input.partial_refund_amount),
      refund_pct_of_price: round2(refundPctOfPrice),
      fee_remaining: round2(partial.feeRemaining),
      fee_refunded: round2(partial.feeRefunded),
      net_profit: round2(partialProfit),
      loss_vs_normal: round2(partialLoss),
      margin_pct: round2(partialMarginPct),
    },
    full_return: {
      fee_lost: round2(feeLostOnReturn),
      salvage_value: round2(salvageValue),
      stock_loss: round2(stockLoss),
      return_shipping_cost: round2(input.return_shipping_cost),
      inspection_cost: round2(input.inspection_cost),
      net_profit: round2(returnProfit),
      loss_vs_normal: round2(returnLoss),
      margin_pct: round2(returnMarginPct),
    },
    comparison: {
      best_option: bestOption,
      best_net_profit: round2(bestProfit),
      advantage_vs_return: round2(advantageVsReturn),
      break_even_partial_refund: round2(breakEvenRaw),
      max_safe_partial_refund: maxSafe,
      margin_of_safety: round2(marginOfSafety),
      extra_orders_to_recover: extraOrders,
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
  add('Refund sebagian', 'Nominal refund (Rp)', input.partial_refund_amount);
  add('Refund sebagian', 'Porsi harga jual (%)',
    result.partial_refund.refund_pct_of_price);
  add('Refund sebagian', 'Komisi tersisa (Rp)',
    result.partial_refund.fee_remaining);
  add('Refund sebagian', 'Laba bersih (Rp)', result.partial_refund.net_profit);
  add('Refund sebagian', 'Kerugian vs normal (Rp)',
    result.partial_refund.loss_vs_normal);
  add('Retur barang', 'Komisi hangus (Rp)', result.full_return.fee_lost);
  add('Retur barang', 'Nilai sisa barang (Rp)',
    result.full_return.salvage_value);
  add('Retur barang', 'Kerugian stok (Rp)', result.full_return.stock_loss);
  add('Retur barang', 'Laba bersih (Rp)', result.full_return.net_profit);
  add('Retur barang', 'Kerugian vs normal (Rp)',
    result.full_return.loss_vs_normal);
  add('Keputusan', 'Verdict', result.verdict.label);
  add('Keputusan', 'Selisih refund sebagian vs retur (Rp)',
    result.comparison.advantage_vs_return);
  add('Keputusan', 'Batas aman refund (Rp)',
    result.comparison.break_even_partial_refund);
  add('Keputusan', 'Batas aman dibulatkan (Rp)',
    result.comparison.max_safe_partial_refund);
  add('Keputusan', 'Pesanan tambahan untuk menutup kerugian',
    result.comparison.extra_orders_to_recover === null
      ? ''
      : result.comparison.extra_orders_to_recover);

  result.scenarios.forEach((scenario) => {
    const section =
      'Skenario refund ' + formatNumber(scenario.refund_amount, 0);
    add(section, 'Refund (Rp)', scenario.refund_amount);
    add(section, 'Laba bersih (Rp)', scenario.partial_profit);
    add(section, 'Selisih vs retur (Rp)', scenario.advantage_vs_return);
    const statusLabel = scenario.status === 'partial_refund'
      ? 'Refund sebagian'
      : (scenario.status === 'full_return' ? 'Retur barang' : 'Setara');
    add(section, 'Status', statusLabel);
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
