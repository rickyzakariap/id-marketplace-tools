'use strict';

const EPSILON = 1e-9;
const MAX_ROWS = 1000;
const MAX_SKU = 40;
const MAX_NAME = 80;

const ROUNDING_MODES = ['none', 'seratus', 'sembilan_ratus'];

const ROUNDING_LABELS = {
  none: 'Tanpa pembulatan',
  seratus: 'Ke atas kelipatan Rp 100',
  sembilan_ratus: 'Ke atas akhiran 900',
};

const ROW_STATUS_LABELS = {
  safe: 'Aman',
  below_target: 'Di bawah target',
  below_floor: 'Rugi',
};

const SUMMARY_STATUS_LABELS = {
  siap: 'Siap ekspor',
  tipis: 'Perlu cek margin',
  perlu_perbaikan: 'Perlu diperbaiki',
};

const LIMITS = {
  max_rows: MAX_ROWS,
  max_price: 1000000000,
  max_unit_cost: 500000000,
  max_fixed_cost: 500000000,
  max_stock: 1000000,
  max_abs_stock_change: 1000000,
  max_fee_pct: 60,
  max_target_margin_pct: 90,
  min_price_change_pct: -95,
  max_price_change_pct: 500,
};

const DEFAULT_SETTINGS = {
  fee_pct: 8,
  packaging_cost: 2500,
  ads_cost: 1500,
  target_margin_pct: 20,
  price_change_pct: 5,
  stock_change: 0,
  rounding_mode: 'seratus',
};

const CSV_COLUMNS = [
  'sku',
  'nama',
  'harga_lama',
  'harga_baru',
  'stok_lama',
  'stok_baru',
  'harga_impas',
  'harga_target',
  'margin_persen',
  'laba_per_unit',
  'status',
  'catatan',
];

const HEADER_ALIASES = {
  sku: ['sku', 'kode', 'kode_produk', 'kode_sku', 'product_id', 'product_sku'],
  name: ['nama', 'nama_produk', 'produk', 'judul', 'name', 'product_name'],
  stock: ['stok', 'stock', 'stok_sekarang', 'current_stock', 'stok_awal'],
  price: ['harga', 'price', 'harga_sekarang', 'current_price', 'harga_awal'],
  unit_cost: ['hpp', 'modal', 'unit_cost', 'cost', 'harga_modal'],
  target_stock: ['stok_baru', 'stok_target', 'target_stock', 'stok_tujuan'],
  target_price: ['harga_baru', 'harga_target', 'target_price', 'harga_tujuan'],
};

const ASSUMPTIONS = [
  'Satu baris mewakili satu SKU. Harga dan stok adalah angka per varian, bukan total ' +
  'per produk induk.',
  'Komisi platform, biaya kemasan, dan biaya iklan per unit berlaku sama untuk semua ' +
  'baris pada perhitungan ini.',
  'Harga impas dan harga target dihitung dari HPP ditambah kemasan dan iklan per unit, ' +
  'lalu dibagi sisa persentase setelah komisi platform.',
  'Perubahan harga persen dan perubahan stok hanya dipakai saat kolom harga baru atau ' +
  'stok baru pada baris tersebut kosong.',
  'Harga baru yang diisi manual dipakai apa adanya tanpa pembulatan otomatis.',
  'Pembulatan harga otomatis hanya terjadi pada harga baru hasil perubahan persen.',
  'Stok baru tidak boleh negatif. Stok negatif hasil penyesuaian dibulatkan menjadi 0.',
  'Baris tidak valid (SKU duplikat, angka salah, atau kolom wajib kosong) tidak masuk ' +
  'ke CSV ekspor.',
  'Tool tidak tahu format template ekspor massal tiap seller center. Cocokkan nama ' +
  'kolom sebelum mengunggah.',
  'Belum termasuk pajak penghasilan, biaya retur, biaya penyimpanan, atau biaya ' +
  'administrasi lain.',
  'Tool tidak melakukan panggilan jaringan ke marketplace dan tidak menyimpan data ' +
  'pengguna.',
];

const SCOPE_NOTE =
  'Tool membantu menyiapkan update massal harga dan stok dari data seller sendiri. ' +
  'Tool tidak mengunggah apa pun ke seller center.';

const DISCLAIMER =
  'Angka adalah estimasi dari input Anda. Cocokkan harga, stok, dan nama kolom dengan ' +
  'template ekspor massal seller center sebelum mengunggah.';

const EXAMPLE_ROWS = [
  {
    sku: 'KAOS-POLO-M',
    name: 'Kaos Polo Basic',
    stock: 48,
    price: 129000,
    unit_cost: 62000,
    target_stock: 60,
    target_price: null,
  },
  {
    sku: 'KEMEJA-LINEN-L',
    name: 'Kemeja Linen',
    stock: 12,
    price: 249000,
    unit_cost: 135000,
    target_stock: 10,
    target_price: null,
  },
  {
    sku: 'TOTE-CANVAS',
    name: 'Tote Bag Kanvas',
    stock: 5,
    price: 89000,
    unit_cost: 66000,
    target_stock: 5,
    target_price: null,
  },
  {
    sku: 'TOPI-BORDIR-P',
    name: 'Topi Bordir Premium',
    stock: 30,
    price: 65000,
    unit_cost: 59000,
    target_stock: 0,
    target_price: null,
  },
];

const EXAMPLE_TABLE = [
  'sku,nama,stok,harga,hpp,stok_baru,harga_baru',
  'KAOS-POLO-M,Kaos Polo Basic,48,129000,62000,60,',
  'KEMEJA-LINEN-L,Kemeja Linen,12,249000,135000,10,',
  'TOTE-CANVAS,Tote Bag Kanvas,5,89000,66000,5,',
  'TOPI-BORDIR-P,Topi Bordir Premium,30,65000,59000,0,',
].join('\n');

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
  if (value === null || value === undefined) return '-';
  return formatDecimal(value) + ' persen';
}

function round2(value) {
  return Math.round((value + EPSILON) * 100) / 100;
}

function rawString(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function cleanText(value, max) {
  return rawString(value).slice(0, max);
}

function parseNumber(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
  let text = String(value).trim();
  if (!text) return null;
  text = text.replace(/rp\.?/ig, '').replace(/\s+/g, '').replace(/%$/, '');
  if (text.includes('.') && text.includes(',')) {
    text = text.replace(/\./g, '').replace(',', '.');
  } else if (text.includes(',')) {
    text = text.replace(',', '.');
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(text)) {
    text = text.replace(/\./g, '');
  }
  const number = Number(text);
  return Number.isFinite(number) ? number : NaN;
}

function numOr(value, fallback) {
  const number = parseNumber(value);
  if (number === null) return fallback;
  return number;
}

function isTruthy(value) {
  if (value === true) return true;
  if (typeof value === 'string') {
    return ['true', '1', 'ya', 'yes', 'on'].includes(value.trim().toLowerCase());
  }
  return value === 1;
}

function detectDelimiter(line) {
  const counts = {
    '\t': (line.match(/\t/g) || []).length,
    ';': (line.match(/;/g) || []).length,
    ',': (line.match(/,/g) || []).length,
  };
  let best = ',';
  let max = 0;
  Object.keys(counts).forEach((delimiter) => {
    if (counts[delimiter] > max) {
      max = counts[delimiter];
      best = delimiter;
    }
  });
  return best;
}

function splitDelimited(line, delimiter) {
  const cells = [];
  let current = '';
  let inQuotes = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (inQuotes) {
      if (character === '"') {
        if (line[index + 1] === '"') {
          current += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += character;
      }
    } else if (character === '"') {
      inQuotes = true;
    } else if (character === delimiter) {
      cells.push(current.trim());
      current = '';
    } else {
      current += character;
    }
  }
  cells.push(current.trim());
  return cells;
}

function canonicalHeader(cell) {
  const key = rawString(cell).toLowerCase().replace(/\s+/g, '_');
  const names = Object.keys(HEADER_ALIASES);
  for (let index = 0; index < names.length; index += 1) {
    if (HEADER_ALIASES[names[index]].includes(key)) return names[index];
  }
  return null;
}

function parseTableText(text) {
  if (typeof text !== 'string') {
    throw new Error('Data tabel harus berupa teks.');
  }
  const cleaned = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const lines = cleaned
    .split('\n')
    .map((raw, index) => ({ raw, lineNumber: index + 1 }))
    .filter((item) => item.raw.trim() !== '' && !item.raw.trim().startsWith('#'));

  if (lines.length === 0) {
    throw new Error('Data produk minimal berisi satu baris.');
  }

  const delimiter = detectDelimiter(lines[0].raw);
  const firstCells = splitDelimited(lines[0].raw, delimiter);
  const headerMap = firstCells.map(canonicalHeader);
  const hasHeader = headerMap.some((item) => item !== null);

  let columns;
  let dataLines;
  if (hasHeader) {
    columns = headerMap;
    dataLines = lines.slice(1);
    ['sku', 'stock', 'price', 'unit_cost'].forEach((required) => {
      if (!columns.includes(required)) {
        throw new Error(
          'Header wajib memuat kolom sku, stok, harga, dan hpp.'
        );
      }
    });
  } else {
    columns = [
      'sku',
      'name',
      'stock',
      'price',
      'unit_cost',
      'target_stock',
      'target_price',
    ];
    dataLines = lines;
  }

  if (dataLines.length === 0) {
    throw new Error('Data produk minimal berisi satu baris.');
  }
  if (dataLines.length > MAX_ROWS) {
    throw new Error('Maksimal ' + MAX_ROWS + ' baris produk.');
  }

  return dataLines.map((item) => {
    const cells = splitDelimited(item.raw, delimiter);
    if (!hasHeader && cells.length < 5) {
      throw new Error(
        'Baris ' + item.lineNumber + ' kurang dari 5 kolom.'
      );
    }
    const row = { __line: item.lineNumber };
    columns.forEach((key, index) => {
      if (!key) return;
      row[key] = index < cells.length ? cells[index] : '';
    });
    return row;
  });
}

function mapJsonRow(raw, index) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const row = { __line: index + 1 };
  Object.keys(HEADER_ALIASES).forEach((key) => {
    let found = '';
    for (let i = 0; i < HEADER_ALIASES[key].length; i += 1) {
      const alias = HEADER_ALIASES[key][i];
      if (Object.prototype.hasOwnProperty.call(source, alias)) {
        found = source[alias];
        break;
      }
    }
    row[key] = found === null || found === undefined ? '' : found;
  });
  return row;
}

function normalizeInput(raw) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? raw
    : {};

  let rawRows;
  if (typeof source.table_text === 'string' && source.table_text.trim() !== '') {
    rawRows = parseTableText(source.table_text);
  } else if (Array.isArray(source.rows) && source.rows.length > 0) {
    if (source.rows.length > MAX_ROWS) {
      throw new Error('Maksimal ' + MAX_ROWS + ' baris produk.');
    }
    rawRows = source.rows.map(mapJsonRow);
  } else if (source.table_text !== undefined || source.rows !== undefined) {
    throw new Error('Data produk minimal berisi satu baris.');
  } else {
    rawRows = parseTableText(EXAMPLE_TABLE);
  }

  return {
    fee_pct: numOr(source.fee_pct, DEFAULT_SETTINGS.fee_pct),
    packaging_cost: numOr(source.packaging_cost, DEFAULT_SETTINGS.packaging_cost),
    ads_cost: numOr(source.ads_cost, DEFAULT_SETTINGS.ads_cost),
    target_margin_pct: numOr(
      source.target_margin_pct,
      DEFAULT_SETTINGS.target_margin_pct
    ),
    price_change_pct: numOr(
      source.price_change_pct,
      DEFAULT_SETTINGS.price_change_pct
    ),
    stock_change: numOr(source.stock_change, DEFAULT_SETTINGS.stock_change),
    rounding_mode: cleanText(source.rounding_mode, 30).toLowerCase() ||
      DEFAULT_SETTINGS.rounding_mode,
    rows: rawRows,
  };
}

function requireRange(value, label, min, max, unit) {
  if (!Number.isFinite(value) || value < min) {
    throw new Error(label + ' harus berupa angka ' + min + ' atau lebih.');
  }
  if (value > max) {
    throw new Error(
      label + ' terlalu besar, maksimal ' + max + (unit || '') + '.'
    );
  }
}

function validateInput(input) {
  requireRange(
    input.fee_pct,
    'Komisi platform',
    0,
    LIMITS.max_fee_pct,
    ' persen'
  );
  requireRange(
    input.target_margin_pct,
    'Target margin',
    0,
    LIMITS.max_target_margin_pct,
    ' persen'
  );
  if (input.fee_pct + input.target_margin_pct >= 100) {
    throw new Error(
      'Komisi platform ditambah target margin harus kurang dari 100 persen.'
    );
  }
  requireRange(
    input.packaging_cost,
    'Biaya kemasan',
    0,
    LIMITS.max_fixed_cost
  );
  requireRange(input.ads_cost, 'Biaya iklan per unit', 0, LIMITS.max_fixed_cost);
  requireRange(
    input.price_change_pct,
    'Perubahan harga',
    LIMITS.min_price_change_pct,
    LIMITS.max_price_change_pct,
    ' persen'
  );
  if (!Number.isFinite(input.stock_change) || !Number.isInteger(input.stock_change)) {
    throw new Error('Perubahan stok harus bilangan bulat.');
  }
  if (Math.abs(input.stock_change) > LIMITS.max_abs_stock_change) {
    throw new Error(
      'Perubahan stok maksimal ' + LIMITS.max_abs_stock_change + ' unit.'
    );
  }
  if (!ROUNDING_MODES.includes(input.rounding_mode)) {
    throw new Error(
      'Mode pembulatan harus salah satu dari: ' + ROUNDING_MODES.join(', ') + '.'
    );
  }
  if (!Array.isArray(input.rows) || input.rows.length === 0) {
    throw new Error('Data produk minimal berisi satu baris.');
  }
  if (input.rows.length > MAX_ROWS) {
    throw new Error('Maksimal ' + MAX_ROWS + ' baris produk.');
  }
}

function roundPrice(value, mode) {
  const safe = Math.max(0, value);
  if (safe <= 0) return 0;
  if (mode === 'seratus') {
    return Math.ceil((safe - EPSILON) / 100) * 100;
  }
  if (mode === 'sembilan_ratus') {
    const step = Math.ceil((safe - 900 - EPSILON) / 1000);
    return Math.max(900, step * 1000 + 900);
  }
  return Math.round(safe);
}

function integerField(value, label, min, max, optional) {
  const number = parseNumber(value);
  if (number === null) {
    if (optional) return { value: null, error: null };
    return { value: null, error: label + ' harus diisi.' };
  }
  if (!Number.isFinite(number) || !Number.isInteger(number)) {
    return { value: null, error: label + ' harus bilangan bulat.' };
  }
  if (number < min) {
    return { value: null, error: label + ' minimal ' + min + '.' };
  }
  if (number > max) {
    return { value: null, error: label + ' maksimal ' + max + '.' };
  }
  return { value: number, error: null };
}

function buildRow(raw, settings, seen) {
  const errors = [];
  const line = typeof raw.__line === 'number' ? raw.__line : null;
  const skuRaw = rawString(raw.sku);
  const sku = skuRaw.slice(0, MAX_SKU);
  const name = cleanText(raw.name, MAX_NAME);

  if (!skuRaw) {
    errors.push('SKU harus diisi.');
  } else if (skuRaw.length > MAX_SKU) {
    errors.push('SKU maksimal ' + MAX_SKU + ' karakter.');
  } else if (!/^[A-Za-z0-9._-]+$/.test(skuRaw)) {
    errors.push(
      'SKU hanya boleh huruf, angka, titik, garis bawah, dan tanda hubung.'
    );
  }

  if (skuRaw) {
    const key = skuRaw.toLowerCase();
    if (seen.has(key)) {
      errors.push('SKU duplikat dengan baris ' + seen.get(key) + '.');
    } else {
      seen.set(key, line === null ? 'sebelumnya' : line);
    }
  }

  const stockResult = integerField(
    raw.stock,
    'Stok',
    0,
    LIMITS.max_stock,
    false
  );
  const priceResult = integerField(
    raw.price,
    'Harga',
    0,
    LIMITS.max_price,
    false
  );
  const costResult = integerField(
    raw.unit_cost,
    'HPP',
    0,
    LIMITS.max_unit_cost,
    false
  );
  const targetStockResult = integerField(
    raw.target_stock,
    'Stok baru',
    0,
    LIMITS.max_stock,
    true
  );
  const targetPriceResult = integerField(
    raw.target_price,
    'Harga baru',
    0,
    LIMITS.max_price,
    true
  );

  [stockResult, priceResult, costResult, targetStockResult, targetPriceResult]
    .forEach((result) => {
      if (result.error) errors.push(result.error);
    });

  if (errors.length > 0) {
    return {
      error: {
        line,
        sku: sku || '-',
        message: errors.join(' '),
      },
    };
  }

  const stock = stockResult.value;
  const price = priceResult.value;
  const unitCost = costResult.value;
  const explicitStock = targetStockResult.value;
  const explicitPrice = targetPriceResult.value;
  const feePct = settings.fee_pct;
  const targetMarginPct = settings.target_margin_pct;
  const fixedCost = unitCost + settings.packaging_cost + settings.ads_cost;

  let newPrice;
  if (explicitPrice !== null) {
    newPrice = explicitPrice;
  } else {
    const changed = price * (1 + settings.price_change_pct / 100);
    newPrice = roundPrice(changed, settings.rounding_mode);
  }
  if (newPrice > LIMITS.max_price) {
    return {
      error: {
        line,
        sku,
        message: 'Harga baru melebihi batas ' + LIMITS.max_price + '.',
      },
    };
  }

  let newStock;
  let stockClamped = false;
  if (explicitStock !== null) {
    newStock = explicitStock;
  } else {
    const changedStock = stock + settings.stock_change;
    if (changedStock < 0) {
      newStock = 0;
      stockClamped = true;
    } else {
      newStock = changedStock;
    }
  }
  if (newStock > LIMITS.max_stock) {
    return {
      error: {
        line,
        sku,
        message: 'Stok baru melebihi batas ' + LIMITS.max_stock + '.',
      },
    };
  }

  const feeFactor = 1 - feePct / 100;
  const targetFactor = feeFactor - targetMarginPct / 100;
  const breakEvenPrice = round2(fixedCost / feeFactor);
  const targetMarginPrice = round2(fixedCost / targetFactor);
  const feeAmount = round2(newPrice * feePct / 100);
  const profitPerUnit = round2(newPrice - feeAmount - fixedCost);
  const marginPct = newPrice > 0
    ? round2(profitPerUnit / newPrice * 100)
    : null;

  let status = 'safe';
  if (newPrice <= 0 || profitPerUnit < 0) {
    status = 'below_floor';
  } else if (marginPct === null || marginPct + EPSILON < targetMarginPct) {
    status = 'below_target';
  }

  const priceChangePct = price > 0
    ? round2((newPrice - price) / price * 100)
    : null;
  let priceDirection = 'same';
  if (newPrice > price) priceDirection = 'up';
  if (newPrice < price) priceDirection = 'down';

  const notes = [];
  if (status === 'below_floor') {
    notes.push(
      'Harga baru di bawah harga impas ' + formatRupiah(breakEvenPrice) + '.'
    );
  } else if (status === 'below_target') {
    notes.push(
      'Margin ' + formatPercent(marginPct) + ' di bawah target ' +
      formatPercent(targetMarginPct) + '.'
    );
  }
  if (newStock === 0) {
    notes.push('Stok baru 0.');
  }
  if (stockClamped) {
    notes.push('Stok negatif disesuaikan ke 0.');
  }
  if (priceChangePct !== null && Math.abs(priceChangePct) > 30) {
    notes.push(
      'Perubahan harga ' + formatPercent(priceChangePct) + ' melebihi 30 persen.'
    );
  }

  return {
    row: {
      line,
      sku,
      name,
      stock,
      price,
      unit_cost: unitCost,
      new_price: newPrice,
      new_stock: newStock,
      price_change_pct: priceChangePct,
      price_direction: priceDirection,
      fixed_cost: round2(fixedCost),
      fee_pct: feePct,
      fee_amount: feeAmount,
      profit_per_unit: profitPerUnit,
      margin_pct: marginPct,
      break_even_price: breakEvenPrice,
      target_margin_price: targetMarginPrice,
      status,
      status_label: ROW_STATUS_LABELS[status],
      notes,
      stock_clamped: stockClamped,
    },
  };
}

function buildSummary(input, rows, invalidRows) {
  let priceUp = 0;
  let priceDown = 0;
  let priceSame = 0;
  let safeCount = 0;
  let belowTargetCount = 0;
  let belowFloorCount = 0;
  let outOfStockCount = 0;
  let stockClampedCount = 0;
  let largeChangeCount = 0;
  let totalStockBefore = 0;
  let totalStockAfter = 0;
  let stockValueBefore = 0;
  let stockValueAfter = 0;
  let potentialProfitAfter = 0;
  let changeSum = 0;
  let changeCount = 0;

  rows.forEach((row) => {
    if (row.new_price > row.price) priceUp += 1;
    else if (row.new_price < row.price) priceDown += 1;
    else priceSame += 1;

    if (row.status === 'safe') safeCount += 1;
    else if (row.status === 'below_target') belowTargetCount += 1;
    else if (row.status === 'below_floor') belowFloorCount += 1;

    if (row.new_stock === 0) outOfStockCount += 1;
    if (row.stock_clamped) stockClampedCount += 1;
    if (row.price_change_pct !== null && Math.abs(row.price_change_pct) > 30) {
      largeChangeCount += 1;
    }

    totalStockBefore += row.stock;
    totalStockAfter += row.new_stock;
    stockValueBefore += row.stock * row.price;
    stockValueAfter += row.new_stock * row.new_price;
    potentialProfitAfter += row.new_stock * row.profit_per_unit;

    if (row.price_change_pct !== null) {
      changeSum += row.price_change_pct;
      changeCount += 1;
    }
  });

  let status = 'siap';
  if (invalidRows.length > 0 || belowFloorCount > 0) {
    status = 'perlu_perbaikan';
  } else if (belowTargetCount > 0) {
    status = 'tipis';
  }

  return {
    total_rows: rows.length + invalidRows.length,
    valid_rows: rows.length,
    invalid_rows: invalidRows.length,
    price_up_count: priceUp,
    price_down_count: priceDown,
    price_same_count: priceSame,
    safe_count: safeCount,
    below_target_count: belowTargetCount,
    below_floor_count: belowFloorCount,
    out_of_stock_count: outOfStockCount,
    stock_clamped_count: stockClampedCount,
    large_change_count: largeChangeCount,
    total_stock_before: totalStockBefore,
    total_stock_after: totalStockAfter,
    stock_delta: totalStockAfter - totalStockBefore,
    stock_value_before: round2(stockValueBefore),
    stock_value_after: round2(stockValueAfter),
    stock_value_delta: round2(stockValueAfter - stockValueBefore),
    potential_profit_after: round2(potentialProfitAfter),
    average_price_change_pct: changeCount > 0
      ? round2(changeSum / changeCount)
      : null,
    target_margin_pct: input.target_margin_pct,
    fee_pct: input.fee_pct,
    status,
    status_label: SUMMARY_STATUS_LABELS[status],
  };
}

function buildVerdict(input, summary) {
  if (summary.status === 'perlu_perbaikan') {
    const parts = [];
    if (summary.invalid_rows > 0) {
      parts.push(summary.invalid_rows + ' baris tidak valid');
    }
    if (summary.below_floor_count > 0) {
      parts.push(
        summary.below_floor_count + ' produk di bawah harga impas'
      );
    }
    return {
      level: 'ember',
      label: 'Perlu diperbaiki sebelum ekspor',
      note: parts.join(' dan ') + '. Perbaiki baris tersebut lalu hitung ulang ' +
        'sebelum mengunggah CSV ke seller center.',
    };
  }
  if (summary.status === 'tipis') {
    return {
      level: 'signal',
      label: 'Sebagian harga di bawah target margin',
      note: summary.below_target_count + ' produk masih di bawah target margin ' +
        formatPercent(input.target_margin_pct) + '. Naikkan harga atau tekan ' +
        'biaya sebelum ekspor.',
    };
  }
  return {
    level: 'ok',
    label: 'Siap diekspor ke seller center',
    note: summary.safe_count + ' produk memenuhi target margin ' +
      formatPercent(input.target_margin_pct) + '. Unduh CSV lalu salin kolom ' +
      'yang dibutuhkan ke template ekspor massal seller center.',
  };
}

function listSkus(rows, status) {
  const names = rows
    .filter((row) => row.status === status)
    .map((row) => row.sku);
  if (names.length <= 3) return names.join(', ');
  return names.slice(0, 3).join(', ') + ', dan lainnya';
}

function buildWarnings(input, summary, rows, invalidRows) {
  const warnings = [];
  if (summary.invalid_rows > 0) {
    const first = invalidRows[0];
    warnings.push(
      summary.invalid_rows + ' baris dilewati karena tidak valid. Contoh baris ' +
      first.line + ': ' + first.message
    );
  }
  if (summary.below_floor_count > 0) {
    warnings.push(
      summary.below_floor_count + ' produk di bawah harga impas: ' +
      listSkus(rows, 'below_floor') + '. Jangan unggah harga ini sebelum dinaikkan.'
    );
  }
  if (summary.below_target_count > 0) {
    warnings.push(
      summary.below_target_count + ' produk di bawah target margin ' +
      formatPercent(input.target_margin_pct) + ': ' +
      listSkus(rows, 'below_target') + '.'
    );
  }
  if (summary.out_of_stock_count > 0) {
    warnings.push(
      summary.out_of_stock_count + ' produk akan memiliki stok 0 dan tidak siap jual.'
    );
  }
  if (summary.stock_clamped_count > 0) {
    warnings.push(
      summary.stock_clamped_count + ' produk punya stok negatif setelah ' +
      'penyesuaian dan dibulatkan ke 0.'
    );
  }
  if (summary.large_change_count > 0) {
    warnings.push(
      summary.large_change_count + ' produk berubah harga lebih dari 30 persen. ' +
      'Cek ulang sebelum memperbarui listing.'
    );
  }
  return warnings;
}

function buildRecommendations(input, summary, rows) {
  const list = [];
  const belowFloor = rows
    .filter((row) => row.status === 'below_floor')
    .sort((a, b) => (
      (b.break_even_price - b.new_price) - (a.break_even_price - a.new_price)
    ));
  if (belowFloor.length > 0) {
    const worst = belowFloor[0];
    list.push(
      'Naikkan harga ' + worst.sku + ' minimal ke ' +
      formatRupiah(Math.ceil(worst.break_even_price)) + ' agar tidak rugi. ' +
      'Harga saat ini ' + formatRupiah(worst.new_price) + '.'
    );
  }

  const belowTarget = rows
    .filter((row) => row.status === 'below_target')
    .sort((a, b) => (
      (b.target_margin_price - b.new_price) -
      (a.target_margin_price - a.new_price)
    ));
  if (belowTarget.length > 0) {
    const worst = belowTarget[0];
    list.push(
      'Untuk mencapai target margin ' +
      formatPercent(input.target_margin_pct) + ', harga ' + worst.sku +
      ' perlu minimal ' + formatRupiah(Math.ceil(worst.target_margin_price)) + '.'
    );
  }

  if (summary.invalid_rows > 0) {
    list.push(
      'Perbaiki ' + summary.invalid_rows + ' baris tidak valid, lalu hitung ' +
      'ulang. Baris tidak valid tidak masuk ke CSV ekspor.'
    );
  }
  if (summary.out_of_stock_count > 0) {
    list.push(
      summary.out_of_stock_count + ' produk akan berstok 0. Pastikan memang ' +
      'ingin menonaktifkan penjualan produk tersebut.'
    );
  }
  if (summary.status === 'siap') {
    list.push(
      'Semua ' + summary.valid_rows + ' baris memenuhi target margin. Unduh CSV ' +
      'dan cocokkan nama kolom dengan template ekspor massal seller center.'
    );
  }
  list.push(DISCLAIMER);
  return list.filter((item, index) => list.indexOf(item) === index);
}

function normalizeExportOptions(options) {
  const source = options && typeof options === 'object' ? options : {};
  return { only_safe: isTruthy(source.only_safe) };
}

function csvEscape(value) {
  let text = value === null || value === undefined ? '' : String(value);
  if (typeof value === 'string' && /^[=+\-@]/.test(text)) {
    text = "'" + text;
  }
  if (/[",\n]/.test(text)) {
    return '"' + text.replace(/"/g, '""') + '"';
  }
  return text;
}

function csvRows(raw, options) {
  const result = analyze(raw);
  const exportOptions = normalizeExportOptions(options);
  const rows = exportOptions.only_safe
    ? result.rows.filter((row) => row.status === 'safe')
    : result.rows;

  if (exportOptions.only_safe && rows.length === 0) {
    throw new Error('Tidak ada baris aman untuk diekspor.');
  }

  const lines = [CSV_COLUMNS.join(',')];
  rows.forEach((row) => {
    lines.push([
      row.sku,
      row.name,
      row.price,
      row.new_price,
      row.stock,
      row.new_stock,
      row.break_even_price,
      row.target_margin_price,
      row.margin_pct === null ? '' : row.margin_pct,
      row.profit_per_unit,
      row.status_label,
      row.notes.join(' '),
    ].map(csvEscape).join(','));
  });
  return lines.join('\n');
}

function example() {
  return {
    fee_pct: DEFAULT_SETTINGS.fee_pct,
    packaging_cost: DEFAULT_SETTINGS.packaging_cost,
    ads_cost: DEFAULT_SETTINGS.ads_cost,
    target_margin_pct: DEFAULT_SETTINGS.target_margin_pct,
    price_change_pct: DEFAULT_SETTINGS.price_change_pct,
    stock_change: DEFAULT_SETTINGS.stock_change,
    rounding_mode: DEFAULT_SETTINGS.rounding_mode,
    table_text: EXAMPLE_TABLE,
  };
}

function analyze(raw) {
  const input = normalizeInput(raw);
  validateInput(input);

  const seen = new Map();
  const rows = [];
  const invalidRows = [];
  input.rows.forEach((rawRow) => {
    const result = buildRow(rawRow, input, seen);
    if (result.error) invalidRows.push(result.error);
    else rows.push(result.row);
  });

  if (rows.length === 0) {
    const first = invalidRows[0];
    throw new Error(
      'Tidak ada baris produk yang valid.' +
      (first ? ' Baris ' + first.line + ': ' + first.message : '')
    );
  }

  const summary = buildSummary(input, rows, invalidRows);
  const verdict = buildVerdict(input, summary);
  const warnings = buildWarnings(input, summary, rows, invalidRows);
  const recommendations = buildRecommendations(input, summary, rows);

  return {
    settings: {
      fee_pct: input.fee_pct,
      packaging_cost: input.packaging_cost,
      ads_cost: input.ads_cost,
      target_margin_pct: input.target_margin_pct,
      price_change_pct: input.price_change_pct,
      stock_change: input.stock_change,
      rounding_mode: input.rounding_mode,
    },
    rows,
    invalid_rows: invalidRows,
    summary,
    verdict,
    warnings,
    recommendations,
    assumptions: ASSUMPTIONS,
    scope_note: SCOPE_NOTE,
    disclaimer: DISCLAIMER,
  };
}

function meta() {
  return {
    limits: LIMITS,
    rounding_modes: ROUNDING_MODES.map((code) => ({
      code,
      label: ROUNDING_LABELS[code],
    })),
    row_status_labels: ROW_STATUS_LABELS,
    summary_status_labels: SUMMARY_STATUS_LABELS,
    csv_columns: CSV_COLUMNS,
    formulas: {
      new_price_auto:
        'harga baru = bulatkan(harga lama x (1 + perubahan harga persen))',
      break_even_price:
        'harga impas = (HPP + kemasan + iklan) / (1 - komisi persen)',
      target_margin_price:
        'harga target = (HPP + kemasan + iklan) / ' +
        '(1 - komisi persen - target margin persen)',
      profit:
        'laba per unit = harga baru - komisi - HPP - kemasan - iklan',
      margin:
        'margin persen = laba per unit / harga baru x 100',
      new_stock:
        'stok baru = maksimal(0, stok lama + perubahan stok)',
    },
    assumptions: ASSUMPTIONS,
    scope_note: SCOPE_NOTE,
    disclaimer: DISCLAIMER,
  };
}

module.exports = {
  LIMITS,
  ROUNDING_MODES,
  CSV_COLUMNS,
  meta,
  example,
  normalizeInput,
  validateInput,
  parseTableText,
  parseNumber,
  roundPrice,
  analyze,
  csvRows,
  round2,
  formatRupiah,
  formatPercent,
};
