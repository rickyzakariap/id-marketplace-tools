(function (root, factory) {
  'use strict';

  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.ConsignmentLib = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var STORAGE_KEY = 'consignmentAuditState';
  var MAX_TERM_DAYS = 180;

  var DEFAULT_INPUT = Object.freeze({
    partnerName: '',
    itemName: '',
    dropDate: '',
    termDays: 14,
    unitsDropped: 24,
    consignmentPrice: 45000,
    commissionPct: 20,
    unitCost: 25000,
    unitsSold: 15,
    unitsReturned: 7,
    unitsDamaged: 1,
    cashReceived: 500000
  });

  var NUMERIC_LIMITS = Object.freeze({
    termDays: { min: 0, max: MAX_TERM_DAYS, label: 'Tempo setor (hari)', integer: true },
    unitsDropped: { min: 1, max: 1000000, label: 'Jumlah dititipkan', integer: true },
    consignmentPrice: { min: 1, max: 1000000000, label: 'Harga titip per unit' },
    commissionPct: { min: 0, max: 100, label: 'Komisi mitra (%)' },
    unitCost: { min: 0, max: 1000000000, label: 'HPP per unit' },
    unitsSold: { min: 0, max: 1000000, label: 'Unit terjual', integer: true },
    unitsReturned: { min: 0, max: 1000000, label: 'Unit kembali', integer: true },
    unitsDamaged: { min: 0, max: 1000000, label: 'Unit rusak', integer: true },
    cashReceived: { min: 0, max: 1000000000000, label: 'Uang disetor' }
  });

  var STATUS_LABELS = Object.freeze({
    cocok: 'Cocok',
    kurang: 'Kurang setor',
    stok: 'Stok belum lengkap',
    lebih: 'Lebih setor',
    rusak: 'Barang rusak'
  });

  var STATUS_CLASS = Object.freeze({
    cocok: 'ok',
    kurang: 'ember',
    stok: 'ember',
    lebih: 'signal',
    rusak: 'signal'
  });

  var SEVERITY_LABELS = Object.freeze({
    high: 'Tinggi',
    medium: 'Sedang'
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

  function cleanText(value, maxLength) {
    if (typeof value !== 'string') return '';
    var text = value.replace(/\s+/g, ' ').trim();
    if (text.length > maxLength) text = text.slice(0, maxLength);
    return text;
  }

  function validateInput(input) {
    if (!input || typeof input !== 'object') {
      return ['Data konsinyasi tidak valid'];
    }
    var errors = [];

    if (!isValidDateKey(input.dropDate)) {
      errors.push('Tanggal titip wajib diisi dengan format YYYY-MM-DD yang valid');
    }

    Object.keys(NUMERIC_LIMITS).forEach(function (key) {
      var limit = NUMERIC_LIMITS[key];
      var number = toFiniteNumber(input[key]);
      if (!Number.isFinite(number)) {
        errors.push(limit.label + ' harus berupa angka');
      } else if (limit.integer && !Number.isInteger(number)) {
        errors.push(limit.label + ' harus berupa bilangan bulat');
      } else if (number < limit.min || number > limit.max) {
        errors.push(
          limit.label + ' harus di antara ' + formatDecimal(limit.min, 0) +
          ' dan ' + formatDecimal(limit.max, 0)
        );
      }
    });

    var dropped = toFiniteNumber(input.unitsDropped);
    var sold = toFiniteNumber(input.unitsSold);
    var returned = toFiniteNumber(input.unitsReturned);
    var damaged = toFiniteNumber(input.unitsDamaged);
    if (Number.isFinite(dropped) && Number.isFinite(sold) &&
      Number.isFinite(returned) && Number.isFinite(damaged) &&
      dropped >= 1 && sold >= 0 && returned >= 0 && damaged >= 0 &&
      sold + returned + damaged > dropped) {
      errors.push(
        'Total unit terjual, kembali, dan rusak tidak boleh melebihi jumlah yang dititipkan'
      );
    }

    return errors;
  }

  function normalizeInput(raw) {
    var source = raw && typeof raw === 'object' ? raw : {};
    var result = {
      partnerName: cleanText(source.partnerName, 80),
      itemName: cleanText(source.itemName, 80),
      dropDate: isValidDateKey(source.dropDate) ? source.dropDate : ''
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

  function normalizeState(raw) {
    var source = raw && typeof raw === 'object' ? raw : {};
    return {
      input: normalizeInput(source.input)
    };
  }

  function buildInitialState() {
    return {
      input: normalizeInput(null)
    };
  }

  function referenceDateKey(reference) {
    if (typeof reference === 'string' && isValidDateKey(reference)) {
      return reference;
    }
    if (reference instanceof Date && !Number.isNaN(reference.getTime())) {
      var year = reference.getFullYear();
      var month = String(reference.getMonth() + 1).padStart(2, '0');
      var monthDay = String(reference.getDate()).padStart(2, '0');
      return year + '-' + month + '-' + monthDay;
    }
    var now = new Date();
    var currentYear = now.getFullYear();
    var currentMonth = String(now.getMonth() + 1).padStart(2, '0');
    var currentDay = String(now.getDate()).padStart(2, '0');
    return currentYear + '-' + currentMonth + '-' + currentDay;
  }

  function buildSampleState(reference) {
    var base = referenceDateKey(reference);
    var dropDate = addDays(base, -24);
    return {
      input: normalizeInput({
        partnerName: 'Kedai Kopi Nusantara',
        itemName: 'Sirup Gula Aren 500 ml',
        dropDate: dropDate,
        termDays: 14,
        unitsDropped: 24,
        consignmentPrice: 45000,
        commissionPct: 20,
        unitCost: 25000,
        unitsSold: 15,
        unitsReturned: 7,
        unitsDamaged: 1,
        cashReceived: 500000
      })
    };
  }

  function analyzeConsignment(input, reference) {
    var errors = validateInput(input);
    if (errors.length > 0) {
      throw new Error(errors.join('. '));
    }

    var normalized = normalizeInput(input);
    var asOf = referenceDateKey(reference);
    var values = {};
    Object.keys(NUMERIC_LIMITS).forEach(function (key) {
      values[key] = toFiniteNumber(normalized[key]);
    });

    var daysSinceDrop = daysBetween(normalized.dropDate, asOf);
    if (daysSinceDrop < 0) {
      throw new Error('Tanggal titip tidak boleh setelah tanggal acuan');
    }

    var grossSales = Math.round(values.unitsSold * values.consignmentPrice);
    var commission = Math.round(grossSales * (values.commissionPct / 100));
    var expectedProceeds = grossSales - commission;
    var cashReceived = Math.round(values.cashReceived);
    var shortfall = expectedProceeds - cashReceived;

    var accountedUnits = values.unitsSold + values.unitsReturned + values.unitsDamaged;
    var unaccountedUnits = values.unitsDropped - accountedUnits;
    var accountedPct = Math.round((accountedUnits / values.unitsDropped) * 100);
    var damageLoss = Math.round(values.unitsDamaged * values.unitCost);
    var unaccountedLoss = Math.round(unaccountedUnits * values.unitCost);
    var totalExposure = Math.max(shortfall, 0) + damageLoss + unaccountedLoss;

    var dueDate = addDays(normalized.dropDate, values.termDays);
    var dueOffset = daysBetween(dueDate, asOf);
    var rawOverdueDays = Math.max(0, dueOffset);
    var hasOpenCase = shortfall !== 0 || unaccountedUnits > 0;
    var overdueDays = hasOpenCase ? rawOverdueDays : 0;
    var paymentStatus;
    if (!hasOpenCase) {
      paymentStatus = 'Selesai';
    } else if (overdueDays > 0) {
      paymentStatus = 'Terlambat';
    } else if (dueOffset >= 0) {
      paymentStatus = 'Jatuh tempo';
    } else {
      paymentStatus = 'Dalam tempo';
    }

    var status = 'cocok';
    if (shortfall > 0) {
      status = 'kurang';
    } else if (unaccountedUnits > 0) {
      status = 'stok';
    } else if (shortfall < 0) {
      status = 'lebih';
    } else if (values.unitsDamaged > 0) {
      status = 'rusak';
    }

    var findings = [];
    if (shortfall > 0) {
      findings.push({
        code: 'shortfall',
        severity: 'high',
        severityLabel: SEVERITY_LABELS.high,
        label: 'Kurang setor',
        amount: shortfall,
        note: 'Uang yang diterima kurang ' + formatRupiah(shortfall) +
          ' dari hak bersih ' + formatRupiah(expectedProceeds) + '.'
      });
    }
    if (unaccountedUnits > 0) {
      findings.push({
        code: 'unaccounted',
        severity: 'high',
        severityLabel: SEVERITY_LABELS.high,
        label: 'Unit belum jelas',
        amount: unaccountedLoss,
        note: unaccountedUnits + ' dari ' + values.unitsDropped +
          ' unit belum tercatat sebagai terjual, kembali, atau rusak.'
      });
    }
    if (shortfall < 0) {
      findings.push({
        code: 'surplus',
        severity: 'medium',
        severityLabel: SEVERITY_LABELS.medium,
        label: 'Lebih setor',
        amount: -shortfall,
        note: 'Uang diterima lebih ' + formatRupiah(-shortfall) +
          ' dari hak bersih ' + formatRupiah(expectedProceeds) +
          '. Konfirmasi sebelum dicatat sebagai koreksi.'
      });
    }
    if (values.unitsDamaged > 0) {
      findings.push({
        code: 'damaged',
        severity: 'medium',
        severityLabel: SEVERITY_LABELS.medium,
        label: 'Barang rusak',
        amount: damageLoss,
        note: values.unitsDamaged + ' unit rusak atau hilang dengan nilai HPP ' +
          formatRupiah(damageLoss) + '.'
      });
    }
    if (overdueDays > 0) {
      findings.push({
        code: 'overdue',
        severity: 'medium',
        severityLabel: SEVERITY_LABELS.medium,
        label: 'Lewat tempo',
        amount: 0,
        note: 'Tempo setor lewat ' + overdueDays + ' hari, jatuh tempo ' +
          formatDateLabel(dueDate) + '.'
      });
    }

    var highCount = 0;
    var mediumCount = 0;
    findings.forEach(function (finding) {
      if (finding.severity === 'high') highCount += 1;
      else mediumCount += 1;
    });
    var riskScore = Math.min(100, highCount * 40 + mediumCount * 15);
    var riskLevel = 'Aman';
    if (riskScore >= 40) {
      riskLevel = 'Bermasalah';
    } else if (riskScore > 0) {
      riskLevel = 'Perlu klarifikasi';
    }

    var statusNote;
    if (status === 'kurang') {
      statusNote = 'Mitra kurang menyetor ' + formatRupiah(shortfall) +
        ' dari hak bersih ' + formatRupiah(expectedProceeds) + '.';
      if (unaccountedUnits > 0) {
        statusNote += ' Masih ada ' + unaccountedUnits + ' unit belum jelas.';
      }
    } else if (status === 'stok') {
      statusNote = 'Uang sudah cocok, tetapi ' + unaccountedUnits +
        ' unit belum tercatat terjual, kembali, atau rusak.';
    } else if (status === 'lebih') {
      statusNote = 'Setoran lebih ' + formatRupiah(-shortfall) +
        ' dari hak bersih ' + formatRupiah(expectedProceeds) +
        '. Konfirmasi sebelum dikoreksi.';
    } else if (status === 'rusak') {
      statusNote = 'Uang dan jumlah unit cocok, tetapi ' + values.unitsDamaged +
        ' unit rusak atau hilang senilai ' + formatRupiah(damageLoss) + '.';
    } else {
      statusNote = 'Setoran cocok dengan hak bersih ' + formatRupiah(expectedProceeds) +
        ' dan semua unit sudah tercatat.';
    }
    if (overdueDays > 0) {
      statusNote += ' Tempo setor lewat ' + overdueDays + ' hari.';
    }

    var actions = [];
    if (shortfall > 0) {
      actions.push(
        'Minta rincian penjualan dan bukti transfer, lalu tagih kekurangan ' +
        formatRupiah(shortfall) + '.'
      );
    }
    if (unaccountedUnits > 0) {
      actions.push(
        'Minta mitra mengembalikan ' + unaccountedUnits +
        ' unit atau menjelaskan statusnya secara tertulis.'
      );
    }
    if (shortfall < 0) {
      actions.push(
        'Konfirmasi kelebihan setor ' + formatRupiah(-shortfall) +
        ' ke mitra sebelum dicatat sebagai koreksi.'
      );
    }
    if (values.unitsDamaged > 0) {
      actions.push(
        'Sepakati klaim ' + values.unitsDamaged + ' unit rusak senilai ' +
        formatRupiah(damageLoss) + ' dan catat penyebabnya.'
      );
    }
    if (overdueDays > 0) {
      actions.push('Kirim pengingat tempo setor dan minta tanggal pembayaran yang pasti.');
    }
    if (findings.length === 0) {
      actions.push('Setoran cocok. Simpan bukti setor dan tutup catatan konsinyasi ini.');
    }
    actions.push('Simpan berita acara dan foto kondisi barang saat penyerahan berikutnya.');

    return {
      input: normalized,
      asOfDate: asOf,
      asOfDateLabel: formatDateLabel(asOf),
      dropDate: normalized.dropDate,
      dropDateLabel: formatDateLabel(normalized.dropDate),
      dueDate: dueDate,
      dueDateLabel: formatDateLabel(dueDate),
      daysSinceDrop: daysSinceDrop,
      overdueDays: overdueDays,
      paymentStatus: paymentStatus,
      grossSales: grossSales,
      commission: commission,
      expectedProceeds: expectedProceeds,
      cashReceived: cashReceived,
      shortfall: shortfall,
      unitsDropped: values.unitsDropped,
      unitsSold: values.unitsSold,
      unitsReturned: values.unitsReturned,
      unitsDamaged: values.unitsDamaged,
      accountedUnits: accountedUnits,
      unaccountedUnits: unaccountedUnits,
      accountedPct: accountedPct,
      damageLoss: damageLoss,
      unaccountedLoss: unaccountedLoss,
      totalExposure: totalExposure,
      status: status,
      statusLabel: STATUS_LABELS[status],
      statusClass: STATUS_CLASS[status],
      statusNote: statusNote,
      findings: findings,
      findingCount: findings.length,
      highCount: highCount,
      mediumCount: mediumCount,
      riskScore: riskScore,
      riskLevel: riskLevel,
      actions: actions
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

    var summaryRows = [
      ['Ringkasan', 'Mitra', report.input.partnerName || '-',
        report.input.itemName || 'Tanpa nama barang'],
      ['Ringkasan', 'Status', report.statusLabel,
        report.riskLevel + ' | skor risiko ' + report.riskScore + '/100'],
      ['Ringkasan', 'Selisih setoran', formatRupiah(report.shortfall),
        report.shortfall > 0 ? 'Masih kurang bayar' :
          (report.shortfall < 0 ? 'Kelebihan setor' : 'Cocok')],
      ['Ringkasan', 'Hak bersih', formatRupiah(report.expectedProceeds),
        'Penjualan ' + formatRupiah(report.grossSales) +
        ' dikurangi komisi ' + formatRupiah(report.commission)],
      ['Ringkasan', 'Uang disetor', formatRupiah(report.cashReceived), 'Diterima seller'],
      ['Ringkasan', 'Total berisiko', formatRupiah(report.totalExposure),
        'Kurang setor + rusak + unit belum jelas'],
      ['Ringkasan', 'Unit belum jelas', String(report.unaccountedUnits),
        'Terjual ' + report.unitsSold + ', kembali ' + report.unitsReturned +
        ', rusak ' + report.unitsDamaged + ' dari ' + report.unitsDropped],
      ['Ringkasan', 'Tempo setor', report.paymentStatus,
        'Jatuh tempo ' + report.dueDateLabel + ', lewat ' + report.overdueDays + ' hari'],
      ['Ringkasan', 'Hari sejak titip', String(report.daysSinceDrop),
        'Per ' + report.asOfDateLabel]
    ];
    summaryRows.forEach(function (row) {
      lines.push(row.map(csvCell).join(','));
    });

    (report.findings || []).forEach(function (finding) {
      lines.push([
        csvCell('Temuan'),
        csvCell(finding.label),
        csvCell(finding.severityLabel),
        csvCell(finding.note)
      ].join(','));
    });

    (report.actions || []).forEach(function (action, index) {
      lines.push([
        csvCell('Tindakan'),
        csvCell('Langkah ' + (index + 1)),
        csvCell(action),
        ''
      ].join(','));
    });

    return lines.join('\n');
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    MAX_TERM_DAYS: MAX_TERM_DAYS,
    DEFAULT_INPUT: DEFAULT_INPUT,
    NUMERIC_LIMITS: NUMERIC_LIMITS,
    STATUS_LABELS: STATUS_LABELS,
    STATUS_CLASS: STATUS_CLASS,
    SEVERITY_LABELS: SEVERITY_LABELS,
    isValidDateKey: isValidDateKey,
    addDays: addDays,
    daysBetween: daysBetween,
    formatDateLabel: formatDateLabel,
    toFiniteNumber: toFiniteNumber,
    formatDecimal: formatDecimal,
    formatRupiah: formatRupiah,
    validateInput: validateInput,
    normalizeInput: normalizeInput,
    normalizeState: normalizeState,
    buildInitialState: buildInitialState,
    buildSampleState: buildSampleState,
    analyzeConsignment: analyzeConsignment,
    toCsv: toCsv
  };
});
