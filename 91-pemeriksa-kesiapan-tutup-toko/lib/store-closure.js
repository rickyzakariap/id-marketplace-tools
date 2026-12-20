(function (root, factory) {
  'use strict';

  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.StoreClosureLib = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var STORAGE_KEY = 'closureState';
  var MAX_CLOSURE_DAYS = 120;

  var DEFAULT_INPUT = Object.freeze({
    closeDate: '',
    reopenDate: '',
    ordersPerDay: 25,
    avgOrderValue: 150000,
    grossMarginPct: 25,
    packagingCostPerOrder: 2500,
    dailySavedCost: 150000,
    preorderPct: 10
  });

  var NUMERIC_LIMITS = Object.freeze({
    ordersPerDay: { min: 0, max: 10000, label: 'Pesanan per hari' },
    avgOrderValue: { min: 0, max: 1000000000, label: 'Harga rata-rata per pesanan' },
    grossMarginPct: { min: 0, max: 100, label: 'Margin kotor' },
    packagingCostPerOrder: { min: 0, max: 100000000, label: 'Biaya kemasan per pesanan' },
    dailySavedCost: { min: 0, max: 1000000000, label: 'Biaya harian yang dihemat' },
    preorderPct: { min: 0, max: 100, label: 'Pesanan pre-order' }
  });

  var CHECKLIST_ITEMS = Object.freeze([
    {
      id: 'pending_orders',
      label: 'Pesanan berjalan diselesaikan',
      severity: 'critical',
      note: 'Semua pesanan yang sudah dibayar dikirim atau diselesaikan sebelum toko tutup.'
    },
    {
      id: 'vacation_mode',
      label: 'Mode libur toko dijadwalkan',
      severity: 'critical',
      note: 'Atur tanggal tutup dan buka di seller center agar pembeli tidak bisa checkout.'
    },
    {
      id: 'buyer_notice',
      label: 'Pembeli terbuka diberi tahu',
      severity: 'critical',
      note: 'Kirim pesan ke pembeli dengan pesanan atau pertanyaan yang masih terbuka.'
    },
    {
      id: 'ad_pause',
      label: 'Iklan dan promo dijeda',
      severity: 'critical',
      note: 'Hentikan iklan berbayar dan promo terjadwal agar tidak ada pesanan baru saat tutup.'
    },
    {
      id: 'auto_reply',
      label: 'Balasan otomatis aktif',
      severity: 'important',
      note: 'Pasang pesan otomatis yang menyebut tanggal buka kembali dan kanal bantuan.'
    },
    {
      id: 'stock_lock',
      label: 'Stok dibatasi atau dikunci',
      severity: 'important',
      note: 'Turunkan stok atau nonaktifkan produk agar tidak oversell selama toko libur.'
    },
    {
      id: 'payout_schedule',
      label: 'Saldo dan tagihan dicek',
      severity: 'important',
      note: 'Catat jadwal pencairan saldo, biaya iklan, dan tagihan yang jatuh tempo saat tutup.'
    },
    {
      id: 'return_window',
      label: 'Komplain dan retur dipantau',
      severity: 'important',
      note: 'Pastikan komplain, retur, dan pesanan COD yang belum selesai tetap dipantau.'
    },
    {
      id: 'packing_supplies',
      label: 'Kemasan dan label cukup',
      severity: 'optional',
      note: 'Periksa stok kemasan, label, dan perlengkapan kirim untuk hari pertama buka.'
    },
    {
      id: 'reopen_stock',
      label: 'Stok siap untuk buka kembali',
      severity: 'optional',
      note: 'Pastikan produk unggulan tersedia dan harga sudah sesuai saat toko dibuka.'
    },
    {
      id: 'team_handover',
      label: 'Tugas dan kontak darurat jelas',
      severity: 'optional',
      note: 'Tunjuk orang yang memantau chat atau kurir dan bagikan kontak darurat.'
    },
    {
      id: 'reopen_ads',
      label: 'Rencana iklan buka kembali siap',
      severity: 'optional',
      note: 'Siapkan anggaran dan jadwal iklan bertahap untuk hari pertama buka.'
    }
  ]);

  var SAMPLE_CHECKLIST = Object.freeze({
    pending_orders: true,
    vacation_mode: true,
    buyer_notice: false,
    ad_pause: true,
    auto_reply: true,
    stock_lock: true,
    payout_schedule: false,
    return_window: true,
    packing_supplies: true,
    reopen_stock: false,
    team_handover: true,
    reopen_ads: false
  });

  var SEVERITY_WEIGHTS = Object.freeze({
    critical: 3,
    important: 2,
    optional: 1
  });

  var SEVERITY_LABELS = Object.freeze({
    critical: 'Kritis',
    important: 'Penting',
    optional: 'Opsional'
  });

  var STATUS_LABELS = Object.freeze({
    siap: 'Siap',
    perbaikan: 'Perlu perbaikan',
    berisiko: 'Berisiko'
  });

  var MONTH_LABELS = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
  ];

  function isValidDateKey(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false;
    }
    var parts = value.split('-').map(Number);
    var date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    return date.getUTCFullYear() === parts[0] &&
      date.getUTCMonth() === parts[1] - 1 &&
      date.getUTCDate() === parts[2];
  }

  function dateToUtc(value) {
    if (!isValidDateKey(value)) return null;
    var parts = value.split('-').map(Number);
    return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  }

  function formatDateKey(date) {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
    var year = date.getUTCFullYear();
    var month = String(date.getUTCMonth() + 1).padStart(2, '0');
    var day = String(date.getUTCDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }

  function addDays(value, days) {
    var date = dateToUtc(value);
    if (!date || !Number.isFinite(Number(days))) return '';
    date.setUTCDate(date.getUTCDate() + Math.trunc(Number(days)));
    return formatDateKey(date);
  }

  function daysBetween(startKey, endKey) {
    var start = dateToUtc(startKey);
    var end = dateToUtc(endKey);
    if (!start || !end) return null;
    return Math.round((end.getTime() - start.getTime()) / 86400000);
  }

  function formatDateLabel(value) {
    if (!isValidDateKey(value)) return '-';
    var parts = value.split('-').map(Number);
    return parts[2] + ' ' + MONTH_LABELS[parts[1] - 1] + ' ' + parts[0];
  }

  function toFiniteNumber(value) {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : NaN;
    }
    if (typeof value === 'string') {
      var text = value.trim();
      if (text === '') return NaN;
      if (text.includes(',') && !text.includes('.')) {
        text = text.replace(',', '.');
      }
      var parsed = Number(text);
      return Number.isFinite(parsed) ? parsed : NaN;
    }
    return NaN;
  }

  function roundTo(value, decimals) {
    var factor = Math.pow(10, decimals);
    return Math.round((value + Number.EPSILON) * factor) / factor;
  }

  function formatDecimal(value, maxDecimals) {
    var number = Number(value);
    if (!Number.isFinite(number)) return '0';
    var decimals = typeof maxDecimals === 'number' ? maxDecimals : 2;
    var rounded = roundTo(number, decimals);
    var negative = rounded < 0;
    var parts = Math.abs(rounded).toFixed(decimals).split('.');
    var whole = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    var fraction = parts[1] ? parts[1].replace(/0+$/, '') : '';
    var text = fraction ? whole + ',' + fraction : whole;
    return (negative ? '-' : '') + text;
  }

  function formatRupiah(value) {
    var number = Number(value);
    if (!Number.isFinite(number)) return 'Rp 0';
    var sign = number < 0 ? '-' : '';
    var digits = String(Math.round(Math.abs(number)));
    var grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return sign + 'Rp ' + grouped;
  }

  function validateInput(input) {
    if (!input || typeof input !== 'object') {
      return ['Data rencana tutup toko tidak valid'];
    }
    var errors = [];

    if (!isValidDateKey(input.closeDate)) {
      errors.push('Tanggal tutup wajib diisi dengan format YYYY-MM-DD yang valid');
    }
    if (!isValidDateKey(input.reopenDate)) {
      errors.push('Tanggal buka kembali wajib diisi dengan format YYYY-MM-DD yang valid');
    }

    if (isValidDateKey(input.closeDate) && isValidDateKey(input.reopenDate)) {
      var span = daysBetween(input.closeDate, input.reopenDate);
      if (span <= 0) {
        errors.push('Tanggal buka kembali harus setelah tanggal tutup');
      } else if (span > MAX_CLOSURE_DAYS) {
        errors.push('Masa tutup maksimal ' + MAX_CLOSURE_DAYS + ' hari');
      }
    }

    Object.keys(NUMERIC_LIMITS).forEach(function (key) {
      var limit = NUMERIC_LIMITS[key];
      var number = toFiniteNumber(input[key]);
      if (!Number.isFinite(number)) {
        errors.push(limit.label + ' harus berupa angka');
      } else if (number < limit.min || number > limit.max) {
        errors.push(
          limit.label + ' harus di antara ' + formatDecimal(limit.min, 0) +
          ' dan ' + formatDecimal(limit.max, 0)
        );
      }
    });

    return errors;
  }

  function normalizeInput(raw) {
    var source = raw && typeof raw === 'object' ? raw : {};
    var result = {
      closeDate: isValidDateKey(source.closeDate) ? source.closeDate : '',
      reopenDate: isValidDateKey(source.reopenDate) ? source.reopenDate : ''
    };

    Object.keys(NUMERIC_LIMITS).forEach(function (key) {
      var limit = NUMERIC_LIMITS[key];
      var number = toFiniteNumber(source[key]);
      if (!Number.isFinite(number)) {
        number = DEFAULT_INPUT[key];
      }
      result[key] = Math.min(limit.max, Math.max(limit.min, number));
    });

    return result;
  }

  function normalizeChecklist(raw) {
    var source = raw && typeof raw === 'object' ? raw : {};
    var result = {};
    CHECKLIST_ITEMS.forEach(function (item) {
      result[item.id] = source[item.id] === true;
    });
    return result;
  }

  function normalizeState(raw) {
    var source = raw && typeof raw === 'object' ? raw : {};
    return {
      input: normalizeInput(source.input),
      checklist: normalizeChecklist(source.checklist)
    };
  }

  function buildInitialState() {
    return {
      input: normalizeInput(null),
      checklist: normalizeChecklist(null)
    };
  }

  function referenceDateKey(reference) {
    if (typeof reference === 'string' && isValidDateKey(reference)) {
      return reference;
    }
    if (reference instanceof Date && !Number.isNaN(reference.getTime())) {
      var year = reference.getFullYear();
      var month = String(reference.getMonth() + 1).padStart(2, '0');
      var day = String(reference.getDate()).padStart(2, '0');
      return year + '-' + month + '-' + day;
    }
    var now = new Date();
    var currentYear = now.getFullYear();
    var currentMonth = String(now.getMonth() + 1).padStart(2, '0');
    var currentDay = String(now.getDate()).padStart(2, '0');
    return currentYear + '-' + currentMonth + '-' + currentDay;
  }

  function buildSampleState(reference) {
    var base = referenceDateKey(reference);
    var closeDate = addDays(base, 10);
    var reopenDate = addDays(closeDate, 7);
    var input = normalizeInput({
      closeDate: closeDate,
      reopenDate: reopenDate,
      ordersPerDay: 25,
      avgOrderValue: 150000,
      grossMarginPct: 25,
      packagingCostPerOrder: 2500,
      dailySavedCost: 150000,
      preorderPct: 10
    });
    return {
      input: input,
      checklist: normalizeChecklist(SAMPLE_CHECKLIST)
    };
  }

  function buildTimeline(closeDate, reopenDate) {
    if (!isValidDateKey(closeDate) || !isValidDateKey(reopenDate)) return [];
    if (daysBetween(closeDate, reopenDate) <= 0) return [];

    var entries = [
      {
        code: 'H-7',
        date: addDays(closeDate, -7),
        task: 'Konfirmasi tanggal tutup dan buka ke tim. Hentikan promo atau iklan ' +
          'yang dijadwalkan mulai masa tutup.'
      },
      {
        code: 'H-3',
        date: addDays(closeDate, -3),
        task: 'Kurangi belanja iklan. Selesaikan pesanan berjalan dan cek saldo serta ' +
          'tagihan marketplace.'
      },
      {
        code: 'H-1',
        date: addDays(closeDate, -1),
        task: 'Aktifkan mode libur toko, pasang balasan otomatis, dan pastikan semua ' +
          'paket sudah diserahkan ke kurir.'
      },
      {
        code: 'Hari H',
        date: closeDate,
        task: 'Toko tutup. Pantau chat, komplain, dan retur. Jangan menerima pesanan ' +
          'baru kecuali pre-order.'
      },
      {
        code: 'Buka',
        date: reopenDate,
        task: 'Buka toko, cek stok, aktifkan iklan bertahap, dan kirim pengumuman ke pembeli.'
      }
    ];

    return entries.map(function (entry) {
      return {
        code: entry.code,
        date: entry.date,
        dateLabel: formatDateLabel(entry.date),
        task: entry.task
      };
    });
  }

  function analyzeClosure(input, checklist) {
    var errors = validateInput(input);
    if (errors.length > 0) {
      throw new Error(errors.join('. '));
    }

    var checkedMap = normalizeChecklist(checklist);
    var values = {
      closeDate: input.closeDate,
      reopenDate: input.reopenDate
    };
    Object.keys(NUMERIC_LIMITS).forEach(function (key) {
      values[key] = toFiniteNumber(input[key]);
    });

    var closedDays = daysBetween(input.closeDate, input.reopenDate);
    var items = CHECKLIST_ITEMS.map(function (item) {
      return {
        id: item.id,
        label: item.label,
        severity: item.severity,
        severityLabel: SEVERITY_LABELS[item.severity],
        note: item.note,
        weight: SEVERITY_WEIGHTS[item.severity],
        checked: checkedMap[item.id]
      };
    });

    var totalWeight = 0;
    var earnedWeight = 0;
    var missing = { critical: 0, important: 0, optional: 0 };
    var completedCount = 0;

    items.forEach(function (item) {
      totalWeight += item.weight;
      if (item.checked) {
        earnedWeight += item.weight;
        completedCount += 1;
      } else {
        missing[item.severity] += 1;
      }
    });

    var score = Math.round((earnedWeight / totalWeight) * 100);
    var status = 'perbaikan';
    if (missing.critical >= 2 || score < 55) {
      status = 'berisiko';
    } else if (missing.critical === 0 && score >= 85) {
      status = 'siap';
    }

    var contributionPerOrder = roundTo(
      values.avgOrderValue * (values.grossMarginPct / 100) - values.packagingCostPerOrder,
      2
    );
    var totalPotentialOrders = values.ordersPerDay * closedDays;
    var retainedOrders = roundTo(totalPotentialOrders * (values.preorderPct / 100), 2);
    var lostOrders = roundTo(totalPotentialOrders - retainedOrders, 2);
    var lostContribution = roundTo(lostOrders * contributionPerOrder, 2);
    var savedCost = roundTo(values.dailySavedCost * closedDays, 2);
    var netImpact = roundTo(savedCost - lostContribution, 2);

    var recoveryOrders = 0;
    var recoveryDays = 0;
    if (netImpact < 0 && contributionPerOrder > 0) {
      recoveryOrders = Math.ceil(Math.abs(netImpact) / contributionPerOrder);
      if (values.ordersPerDay > 0) {
        recoveryDays = Math.ceil(
          Math.abs(netImpact) / (values.ordersPerDay * contributionPerOrder)
        );
      }
    }

    return {
      plan: values,
      closedDays: closedDays,
      closeDateLabel: formatDateLabel(input.closeDate),
      reopenDateLabel: formatDateLabel(input.reopenDate),
      score: score,
      status: status,
      statusLabel: STATUS_LABELS[status],
      earnedWeight: earnedWeight,
      totalWeight: totalWeight,
      criticalMissing: missing.critical,
      counts: missing,
      completedCount: completedCount,
      checklist: items,
      economics: {
        contributionPerOrder: contributionPerOrder,
        totalPotentialOrders: roundTo(totalPotentialOrders, 2),
        retainedOrders: retainedOrders,
        lostOrders: lostOrders,
        lostContribution: lostContribution,
        savedCost: savedCost,
        netImpact: netImpact,
        recoveryOrders: recoveryOrders,
        recoveryDays: recoveryDays,
        lowMargin: contributionPerOrder <= 0
      },
      timeline: buildTimeline(input.closeDate, input.reopenDate)
    };
  }

  function csvCell(value) {
    var text = String(value === undefined || value === null ? '' : value);
    if (/[",\r\n]/.test(text)) {
      return '"' + text.replace(/"/g, '""') + '"';
    }
    return text;
  }

  function toCsv(report) {
    var lines = ['bagian,item,nilai,catatan'];
    if (!report || typeof report !== 'object') return lines.join('\n');

    var economics = report.economics;
    var summaryRows = [
      ['Ringkasan', 'Skor kesiapan', report.score + '/100', report.statusLabel],
      ['Ringkasan', 'Hari tutup', report.closedDays,
        report.closeDateLabel + ' sampai ' + report.reopenDateLabel],
      ['Ringkasan', 'Kontribusi per pesanan', formatRupiah(economics.contributionPerOrder),
        economics.lowMargin ? 'Margin tidak menutup biaya kemasan' : 'Laba kotor setelah kemasan'],
      ['Ringkasan', 'Pesanan hilang', formatDecimal(economics.lostOrders, 2),
        'Setelah memperhitungkan pre-order'],
      ['Ringkasan', 'Laba kotor hilang', formatRupiah(economics.lostContribution), ''],
      ['Ringkasan', 'Biaya dihemat', formatRupiah(economics.savedCost), ''],
      ['Ringkasan', 'Dampak bersih', formatRupiah(economics.netImpact),
        economics.netImpact >= 0 ? 'Tutup toko lebih hemat' : 'Tutup toko menambah kerugian'],
      ['Ringkasan', 'Pesanan untuk pulih', formatDecimal(economics.recoveryOrders, 0), ''],
      ['Ringkasan', 'Hari pulih', economics.recoveryDays,
        economics.recoveryDays > 0 ? 'Pada volume normal' : '']
    ];
    summaryRows.forEach(function (row) {
      lines.push(row.map(csvCell).join(','));
    });

    (report.checklist || []).forEach(function (item) {
      lines.push([
        csvCell('Checklist'),
        csvCell(item.label),
        csvCell(item.checked ? 'Selesai' : 'Belum'),
        csvCell(item.severityLabel + ' | ' + item.note)
      ].join(','));
    });

    (report.timeline || []).forEach(function (entry) {
      lines.push([
        csvCell('Jadwal'),
        csvCell(entry.code),
        csvCell(entry.date),
        csvCell(entry.task)
      ].join(','));
    });

    return lines.join('\n');
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    MAX_CLOSURE_DAYS: MAX_CLOSURE_DAYS,
    DEFAULT_INPUT: DEFAULT_INPUT,
    NUMERIC_LIMITS: NUMERIC_LIMITS,
    CHECKLIST_ITEMS: CHECKLIST_ITEMS,
    SEVERITY_WEIGHTS: SEVERITY_WEIGHTS,
    SEVERITY_LABELS: SEVERITY_LABELS,
    STATUS_LABELS: STATUS_LABELS,
    isValidDateKey: isValidDateKey,
    addDays: addDays,
    daysBetween: daysBetween,
    formatDateLabel: formatDateLabel,
    toFiniteNumber: toFiniteNumber,
    formatDecimal: formatDecimal,
    formatRupiah: formatRupiah,
    validateInput: validateInput,
    normalizeInput: normalizeInput,
    normalizeChecklist: normalizeChecklist,
    normalizeState: normalizeState,
    buildInitialState: buildInitialState,
    buildSampleState: buildSampleState,
    buildTimeline: buildTimeline,
    analyzeClosure: analyzeClosure,
    toCsv: toCsv
  };
});
