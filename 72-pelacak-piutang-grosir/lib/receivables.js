(function (root, factory) {
  'use strict';

  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.ReceivablesLib = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DAY_MS = 24 * 60 * 60 * 1000;

  var STATUS_LABELS = Object.freeze({
    paid: 'Lunas',
    current: 'Berjalan',
    dueSoon: 'Jatuh tempo',
    overdue: 'Terlambat'
  });

  var BUCKET_LABELS = Object.freeze({
    current: 'Belum jatuh tempo',
    d1_30: '1-30 hari',
    d31_60: '31-60 hari',
    d61_90: '61-90 hari',
    d90_plus: 'Lebih dari 90 hari',
    paid: 'Lunas'
  });

  var BUCKET_ORDER = Object.freeze([
    'current', 'd1_30', 'd31_60', 'd61_90', 'd90_plus'
  ]);

  var DEFAULT_PROVISIONS = Object.freeze({
    current: 1,
    d1_30: 5,
    d31_60: 15,
    d61_90: 30,
    d90_plus: 60
  });

  var DEFAULT_SETTINGS = Object.freeze({
    storeName: 'Toko Kami',
    warnDays: 7,
    provisions: DEFAULT_PROVISIONS
  });

  function clampNumber(value, minimum, maximum, fallback) {
    var number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.min(maximum, Math.max(minimum, number));
  }

  function normalizeSettings(input) {
    var settings = {
      storeName: DEFAULT_SETTINGS.storeName,
      warnDays: DEFAULT_SETTINGS.warnDays,
      provisions: {
        current: DEFAULT_PROVISIONS.current,
        d1_30: DEFAULT_PROVISIONS.d1_30,
        d31_60: DEFAULT_PROVISIONS.d31_60,
        d61_90: DEFAULT_PROVISIONS.d61_90,
        d90_plus: DEFAULT_PROVISIONS.d90_plus
      }
    };

    if (!input || typeof input !== 'object') return settings;

    if (typeof input.storeName === 'string' && input.storeName.trim()) {
      settings.storeName = input.storeName.trim().slice(0, 60);
    }
    settings.warnDays = Math.round(clampNumber(input.warnDays, 0, 365, 7));

    var provisions = input.provisions;
    if (provisions && typeof provisions === 'object') {
      BUCKET_ORDER.forEach(function (key) {
        settings.provisions[key] = clampNumber(
          provisions[key], 0, 100, DEFAULT_PROVISIONS[key]
        );
      });
    }

    return settings;
  }

  function parseDateOnly(value) {
    if (typeof value !== 'string') return null;
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
    if (!match) return null;

    var year = Number(match[1]);
    var month = Number(match[2]);
    var day = Number(match[3]);
    var utcMs = Date.UTC(year, month - 1, day);
    var date = new Date(utcMs);

    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      return null;
    }

    return {
      year: year,
      month: month,
      day: day,
      key: match[1] + '-' + match[2] + '-' + match[3],
      utcMs: utcMs
    };
  }

  function resolveNow(value) {
    if (value === undefined || value === null) return Date.now();

    if (value instanceof Date) {
      var time = value.getTime();
      if (!Number.isFinite(time)) throw new TypeError('Waktu acuan tidak valid');
      return time;
    }

    if (typeof value === 'number' && Number.isFinite(value)) return value;

    if (typeof value === 'string') {
      var parsed = Date.parse(value.replace(' ', 'T'));
      if (Number.isFinite(parsed)) return parsed;
      parsed = Date.parse(value);
      if (Number.isFinite(parsed)) return parsed;
    }

    throw new TypeError('Waktu acuan tidak valid');
  }

  function todayUtcMs(nowMs) {
    var date = new Date(nowMs);
    return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function keyFromUtcMs(utcMs) {
    var date = new Date(utcMs);
    return date.getUTCFullYear() + '-' +
      String(date.getUTCMonth() + 1).padStart(2, '0') + '-' +
      String(date.getUTCDate()).padStart(2, '0');
  }

  function dateKeyFromOffset(nowMs, offsetDays) {
    var date = new Date(nowMs);
    return keyFromUtcMs(
      Date.UTC(date.getFullYear(), date.getMonth(), date.getDate() + offsetDays)
    );
  }

  function addDaysToKey(dateKey, days) {
    var parsed = parseDateOnly(dateKey);
    if (!parsed) return null;
    return keyFromUtcMs(parsed.utcMs + Number(days) * DAY_MS);
  }

  function daysBetween(dateKey, nowInput) {
    var parsed = parseDateOnly(dateKey);
    if (!parsed) return NaN;
    return Math.round((parsed.utcMs - todayUtcMs(resolveNow(nowInput))) / DAY_MS);
  }

  function validateInvoice(input) {
    var errors = [];

    if (!input || typeof input !== 'object') {
      return ['data faktur tidak valid'];
    }

    var number = typeof input.invoiceNumber === 'string'
      ? input.invoiceNumber.trim()
      : '';
    if (!number) {
      errors.push('nomor faktur wajib diisi');
    } else if (number.length > 40) {
      errors.push('nomor faktur maksimal 40 karakter');
    } else if (/[\r\n]/.test(number)) {
      errors.push('nomor faktur tidak boleh berisi baris baru');
    }

    var buyer = typeof input.buyer === 'string' ? input.buyer.trim() : '';
    if (!buyer) {
      errors.push('nama pembeli wajib diisi');
    } else if (buyer.length > 80) {
      errors.push('nama pembeli maksimal 80 karakter');
    } else if (/[\r\n]/.test(buyer)) {
      errors.push('nama pembeli tidak boleh berisi baris baru');
    }

    if (!parseDateOnly(input.issueDate)) {
      errors.push('tanggal faktur harus format YYYY-MM-DD dan valid');
    }

    var termDays = Number(input.termDays);
    if (!Number.isInteger(termDays) || termDays < 0 || termDays > 365) {
      errors.push('termin harus bilangan bulat 0 sampai 365 hari');
    }

    var amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000000) {
      errors.push('nilai tagihan harus angka lebih dari 0');
    }

    var paid = input.paidAmount === undefined || input.paidAmount === ''
      ? 0
      : Number(input.paidAmount);
    if (!Number.isFinite(paid) || paid < 0) {
      errors.push('jumlah dibayar harus angka 0 atau lebih');
    } else if (Number.isFinite(amount) && paid > amount) {
      errors.push('jumlah dibayar tidak boleh melebihi nilai tagihan');
    }

    return errors;
  }

  function createInvoice(input, options) {
    var errors = validateInvoice(input);
    if (errors.length > 0) {
      var error = new Error(errors.join('; '));
      error.name = 'ValidationError';
      error.details = errors;
      throw error;
    }

    var nowMs = options && Number.isFinite(options.now) ? options.now : Date.now();
    var providedId = input.id && String(input.id).trim();
    var identifier = providedId ||
      'invoice-' + Math.random().toString(36).slice(2, 10);

    return {
      id: identifier,
      invoiceNumber: input.invoiceNumber.trim(),
      buyer: input.buyer.trim(),
      issueDate: parseDateOnly(input.issueDate).key,
      termDays: Number(input.termDays),
      amount: Math.round(Number(input.amount)),
      paidAmount: Math.round(Number(input.paidAmount) || 0),
      createdAt: new Date(nowMs).toISOString()
    };
  }

  function bucketFor(daysOverdue) {
    if (daysOverdue <= 0) return 'current';
    if (daysOverdue <= 30) return 'd1_30';
    if (daysOverdue <= 60) return 'd31_60';
    if (daysOverdue <= 90) return 'd61_90';
    return 'd90_plus';
  }

  function evaluateInvoice(invoice, settingsInput, nowInput) {
    var settings = normalizeSettings(settingsInput);
    var nowMs = resolveNow(nowInput);
    var dueDate = addDaysToKey(invoice.issueDate, invoice.termDays);

    if (!dueDate) {
      throw new TypeError('Tanggal faktur tidak valid');
    }

    var amount = Number(invoice.amount);
    var paidAmount = Number(invoice.paidAmount) || 0;
    var outstanding = Math.max(0, amount - paidAmount);
    var daysUntilDue = daysBetween(dueDate, nowMs);
    var daysOverdue = daysUntilDue < 0 ? -daysUntilDue : 0;
    var daysSinceIssue = Math.max(0, -daysBetween(invoice.issueDate, nowMs));

    var status;
    if (outstanding === 0) {
      status = 'paid';
    } else if (daysOverdue > 0) {
      status = 'overdue';
    } else if (daysUntilDue <= settings.warnDays) {
      status = 'dueSoon';
    } else {
      status = 'current';
    }

    var bucket = status === 'paid' ? 'paid' : bucketFor(daysOverdue);
    var provisionRate = status === 'paid' ? 0 : settings.provisions[bucket];
    var provisionAmount = Math.round(outstanding * provisionRate / 100);

    return {
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      buyer: invoice.buyer,
      issueDate: invoice.issueDate,
      termDays: invoice.termDays,
      amount: amount,
      paidAmount: paidAmount,
      createdAt: invoice.createdAt,
      dueDate: dueDate,
      outstanding: outstanding,
      daysUntilDue: daysUntilDue,
      daysOverdue: daysOverdue,
      daysSinceIssue: daysSinceIssue,
      status: status,
      statusLabel: STATUS_LABELS[status],
      bucket: bucket,
      bucketLabel: BUCKET_LABELS[bucket],
      provisionRate: provisionRate,
      provisionAmount: provisionAmount
    };
  }

  function statusRank(status) {
    if (status === 'overdue') return 0;
    if (status === 'dueSoon') return 1;
    if (status === 'current') return 2;
    return 3;
  }

  function evaluateInvoices(invoices, settingsInput, nowInput) {
    var settings = normalizeSettings(settingsInput);
    var nowMs = resolveNow(nowInput);
    var todayKey = dateKeyFromOffset(nowMs, 0);
    var evaluated = [];
    var invalid = 0;

    if (Array.isArray(invoices)) {
      invoices.forEach(function (invoice) {
        if (validateInvoice(invoice).length > 0) {
          invalid += 1;
          return;
        }
        evaluated.push(evaluateInvoice(invoice, settings, nowMs));
      });
    }

    evaluated.sort(function (left, right) {
      var rank = statusRank(left.status) - statusRank(right.status);
      if (rank !== 0) return rank;
      if (left.dueDate < right.dueDate) return -1;
      if (left.dueDate > right.dueDate) return 1;
      return left.invoiceNumber.localeCompare(right.invoiceNumber);
    });

    var summary = {
      totalInvoices: evaluated.length,
      invalid: invalid,
      paidCount: 0,
      unpaidCount: 0,
      totalBilled: 0,
      totalPaid: 0,
      totalOutstanding: 0,
      overdueCount: 0,
      overdueAmount: 0,
      dueSoonCount: 0,
      dueSoonAmount: 0,
      currentCount: 0,
      currentAmount: 0,
      provisionAmount: 0,
      provisionRate: 0,
      weightedAgeDays: null,
      oldestOverdueDays: 0,
      expectedInflow7: 0,
      expectedInflow30: 0,
      creditSales30: 0,
      dsoDays: null,
      nextDueDate: null,
      buckets: {
        current: { count: 0, amount: 0, provision: 0 },
        d1_30: { count: 0, amount: 0, provision: 0 },
        d31_60: { count: 0, amount: 0, provision: 0 },
        d61_90: { count: 0, amount: 0, provision: 0 },
        d90_plus: { count: 0, amount: 0, provision: 0 }
      }
    };

    var ageWeight = 0;

    evaluated.forEach(function (item) {
      summary.totalBilled += item.amount;
      summary.totalPaid += item.paidAmount;

      if (item.status === 'paid') {
        summary.paidCount += 1;
        return;
      }

      summary.unpaidCount += 1;
      summary.totalOutstanding += item.outstanding;
      ageWeight += item.outstanding * item.daysSinceIssue;
      summary.provisionAmount += item.provisionAmount;

      var bucket = summary.buckets[item.bucket];
      bucket.count += 1;
      bucket.amount += item.outstanding;
      bucket.provision += item.provisionAmount;

      if (item.status === 'overdue') {
        summary.overdueCount += 1;
        summary.overdueAmount += item.outstanding;
        summary.oldestOverdueDays = Math.max(
          summary.oldestOverdueDays, item.daysOverdue
        );
      } else if (item.status === 'dueSoon') {
        summary.dueSoonCount += 1;
        summary.dueSoonAmount += item.outstanding;
      } else {
        summary.currentCount += 1;
        summary.currentAmount += item.outstanding;
      }

      if (
        item.daysUntilDue >= 0 &&
        (summary.nextDueDate === null || item.dueDate < summary.nextDueDate)
      ) {
        summary.nextDueDate = item.dueDate;
      }

      if (item.daysUntilDue >= 0 && item.daysUntilDue <= 7) {
        summary.expectedInflow7 += item.outstanding;
      }
      if (item.daysUntilDue >= 0 && item.daysUntilDue <= 30) {
        summary.expectedInflow30 += item.outstanding;
      }
    });

    evaluated.forEach(function (item) {
      if (item.daysSinceIssue <= 30 && item.issueDate <= todayKey) {
        summary.creditSales30 += item.amount;
      }
    });

    if (summary.totalOutstanding > 0) {
      summary.weightedAgeDays = Math.round(
        (ageWeight / summary.totalOutstanding) * 10
      ) / 10;
      summary.provisionRate = Math.round(
        (summary.provisionAmount / summary.totalOutstanding) * 1000
      ) / 10;
    }

    if (summary.creditSales30 > 0 && summary.totalOutstanding > 0) {
      summary.dsoDays = Math.round(
        (summary.totalOutstanding / (summary.creditSales30 / 30)) * 10
      ) / 10;
    }

    return {
      invoices: evaluated,
      summary: summary,
      settings: settings
    };
  }

  function parseRupiah(value) {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : NaN;
    }
    if (typeof value !== 'string') return NaN;

    var text = value.trim().replace(/^Rp\s*/i, '').replace(/\s/g, '');
    if (!text) return NaN;

    if (text.indexOf(',') >= 0) {
      var lastComma = text.lastIndexOf(',');
      if (text.indexOf('.', lastComma) === -1) {
        text = text.replace(/\./g, '').replace(',', '.');
      } else {
        text = text.replace(/,/g, '');
      }
    } else if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
      text = text.replace(/\./g, '');
    }

    var number = Number(text);
    return Number.isFinite(number) ? number : NaN;
  }

  function splitCsvLine(line) {
    var cells = [];
    var current = '';
    var quoted = false;

    for (var index = 0; index < line.length; index += 1) {
      var character = line.charAt(index);
      if (quoted) {
        if (character === '"') {
          if (line.charAt(index + 1) === '"') {
            current += '"';
            index += 1;
          } else {
            quoted = false;
          }
        } else {
          current += character;
        }
      } else if (character === '"') {
        quoted = true;
      } else if (character === ',') {
        cells.push(current);
        current = '';
      } else {
        current += character;
      }
    }

    cells.push(current);
    return cells.map(function (cell) {
      return cell.trim();
    });
  }

  function parseInvoicesCsv(text) {
    var invoices = [];
    var errors = [];

    if (typeof text !== 'string' || !text.trim()) {
      return { invoices: invoices, errors: [{ line: 0, message: 'CSV kosong' }] };
    }

    var lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
    var start = 0;
    var firstContent = lines.findIndex(function (line) {
      return line.trim().length > 0;
    });
    if (firstContent >= 0 && /^(faktur|invoice|nomor)\s*,/i.test(lines[firstContent].trim())) {
      start = firstContent + 1;
    }

    for (var index = start; index < lines.length; index += 1) {
      var line = lines[index].trim();
      if (!line) continue;
      var lineNumber = index + 1;
      var cells = splitCsvLine(line);

      if (cells.length !== 6) {
        errors.push({
          line: lineNumber,
          message: 'butuh tepat 6 kolom: faktur, pembeli, tanggal, termin_hari, ' +
            'jumlah, dibayar'
        });
        continue;
      }

      var input = {
        invoiceNumber: cells[0],
        buyer: cells[1],
        issueDate: cells[2],
        termDays: Number(cells[3]),
        amount: parseRupiah(cells[4]),
        paidAmount: cells[5] === '' ? 0 : parseRupiah(cells[5])
      };
      var problems = validateInvoice(input);

      if (problems.length > 0) {
        errors.push({ line: lineNumber, message: problems.join('; ') });
        continue;
      }

      invoices.push(createInvoice(input));
    }

    return { invoices: invoices, errors: errors };
  }

  function csvCell(value) {
    var text = String(value === undefined || value === null ? '' : value);
    if (/[",\r\n]/.test(text)) {
      return '"' + text.replace(/"/g, '""') + '"';
    }
    return text;
  }

  function toCsv(invoices, settingsInput, nowInput) {
    var evaluation = evaluateInvoices(invoices, settingsInput, nowInput);
    var lines = [
      'faktur,pembeli,tanggal,jatuh_tempo,termin_hari,jumlah,dibayar,sisa,' +
      'hari_terlambat,status,umur_hari,kelompok_umur,penyisihan'
    ];

    evaluation.invoices.forEach(function (item) {
      lines.push([
        csvCell(item.invoiceNumber),
        csvCell(item.buyer),
        csvCell(item.issueDate),
        csvCell(item.dueDate),
        String(item.termDays),
        String(item.amount),
        String(item.paidAmount),
        String(item.outstanding),
        String(item.daysOverdue),
        csvCell(item.status),
        String(item.daysSinceIssue),
        csvCell(item.bucket),
        String(item.provisionAmount)
      ].join(','));
    });

    return lines.join('\n');
  }

  function offsetInvoice(spec, nowMs) {
    return createInvoice({
      id: spec.id,
      invoiceNumber: spec.invoiceNumber,
      buyer: spec.buyer,
      issueDate: dateKeyFromOffset(nowMs, spec.issueOffset),
      termDays: spec.termDays,
      amount: spec.amount,
      paidAmount: spec.paidAmount
    }, { now: nowMs });
  }

  function buildSampleInvoices(nowInput) {
    var nowMs = resolveNow(nowInput);
    var specs = [
      {
        id: 'sample-1',
        invoiceNumber: 'INV-2026-001',
        buyer: 'Toko Sinar Jaya',
        issueOffset: -120,
        termDays: 30,
        amount: 4500000,
        paidAmount: 500000
      },
      {
        id: 'sample-2',
        invoiceNumber: 'INV-2026-002',
        buyer: 'CV Maju Bersama',
        issueOffset: -70,
        termDays: 30,
        amount: 6000000,
        paidAmount: 0
      },
      {
        id: 'sample-3',
        invoiceNumber: 'INV-2026-003',
        buyer: 'Reseller Rina',
        issueOffset: -25,
        termDays: 14,
        amount: 1800000,
        paidAmount: 300000
      },
      {
        id: 'sample-4',
        invoiceNumber: 'INV-2026-004',
        buyer: 'Toko Berkah',
        issueOffset: -9,
        termDays: 14,
        amount: 2400000,
        paidAmount: 0
      },
      {
        id: 'sample-5',
        invoiceNumber: 'INV-2026-005',
        buyer: 'Koperasi Sejahtera',
        issueOffset: -40,
        termDays: 30,
        amount: 3200000,
        paidAmount: 3200000
      }
    ];

    return specs.map(function (spec) {
      return offsetInvoice(spec, nowMs);
    });
  }

  function formatNumber(value, digits) {
    var number = Number(value);
    if (!Number.isFinite(number)) return '0';
    var places = digits === undefined ? 0 : digits;
    var fixed = number.toFixed(places);
    var parts = fixed.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return parts.length > 1 ? parts[0] + ',' + parts[1] : parts[0];
  }

  function formatRupiah(value) {
    var number = Number(value);
    if (!Number.isFinite(number)) return 'Rp 0';
    var rounded = Math.round(number);
    var sign = rounded < 0 ? '-' : '';
    return sign + 'Rp ' + formatNumber(Math.abs(rounded));
  }

  function formatPercent(value, digits) {
    var number = Number(value);
    if (!Number.isFinite(number)) return '0%';
    var places = digits === undefined ? 1 : digits;
    return number.toFixed(places).replace('.', ',') + '%';
  }

  var MONTHS = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
  ];

  function formatDate(value) {
    var parsed = parseDateOnly(value);
    if (!parsed) return String(value);
    return parsed.day + ' ' + MONTHS[parsed.month - 1] + ' ' + parsed.year;
  }

  function formatDaysOverdue(days) {
    var number = Number(days);
    if (!Number.isFinite(number) || number < 0) return 'Tidak terlambat';
    if (number === 0) return 'Jatuh tempo hari ini';
    return 'Terlambat ' + formatNumber(number) + ' hari';
  }

  function buildReminderLetter(invoices, buyer, settingsInput, nowInput) {
    var settings = normalizeSettings(settingsInput);
    var nowMs = resolveNow(nowInput);
    var wanted = String(buyer || '').trim().toLowerCase();
    if (!wanted) return '';

    var evaluation = evaluateInvoices(invoices, settings, nowMs);
    var rows = evaluation.invoices.filter(function (item) {
      return item.outstanding > 0 && item.buyer.trim().toLowerCase() === wanted;
    });

    if (rows.length === 0) return '';

    var buyerName = rows[0].buyer;
    var total = rows.reduce(function (sum, item) {
      return sum + item.outstanding;
    }, 0);
    var anyOverdue = rows.some(function (item) {
      return item.status === 'overdue';
    });

    var lines = [];
    lines.push('Kepada Yth.');
    lines.push(buyerName);
    lines.push('');
    lines.push('Perihal: Pengingat pembayaran faktur');
    lines.push('');
    lines.push('Dengan hormat,');
    lines.push('');
    if (anyOverdue) {
      lines.push('Kami mengingatkan tagihan berikut yang belum kami terima pembayarannya:');
    } else {
      lines.push('Berikut rincian tagihan yang belum dibayar:');
    }
    lines.push('');

    rows.forEach(function (item, index) {
      var detail = (index + 1) + '. ' + item.invoiceNumber +
        ' | jatuh tempo ' + formatDate(item.dueDate) +
        ' | ' + formatRupiah(item.outstanding);
      if (item.daysOverdue > 0) {
        detail += ' | terlambat ' + formatNumber(item.daysOverdue) + ' hari';
      }
      lines.push(detail);
    });

    lines.push('');
    lines.push('Total sisa tagihan: ' + formatRupiah(total));
    lines.push('Jumlah faktur: ' + formatNumber(rows.length));
    lines.push('');
    lines.push('Mohon lakukan pembayaran ke rekening toko yang biasa digunakan.');
    lines.push('Setelah melakukan pembayaran, mohon kirim bukti transfer agar kami');
    lines.push('dapat memperbarui catatan.');
    lines.push('');
    lines.push('Terima kasih atas kerja sama yang baik.');
    lines.push('');
    lines.push('Hormat kami,');
    lines.push(settings.storeName);

    return lines.join('\n');
  }

  return {
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    DEFAULT_PROVISIONS: DEFAULT_PROVISIONS,
    STATUS_LABELS: STATUS_LABELS,
    BUCKET_LABELS: BUCKET_LABELS,
    BUCKET_ORDER: BUCKET_ORDER,
    normalizeSettings: normalizeSettings,
    parseDateOnly: parseDateOnly,
    addDaysToKey: addDaysToKey,
    daysBetween: daysBetween,
    validateInvoice: validateInvoice,
    createInvoice: createInvoice,
    evaluateInvoice: evaluateInvoice,
    evaluateInvoices: evaluateInvoices,
    parseRupiah: parseRupiah,
    parseInvoicesCsv: parseInvoicesCsv,
    toCsv: toCsv,
    buildSampleInvoices: buildSampleInvoices,
    buildReminderLetter: buildReminderLetter,
    formatNumber: formatNumber,
    formatRupiah: formatRupiah,
    formatPercent: formatPercent,
    formatDate: formatDate,
    formatDaysOverdue: formatDaysOverdue
  };
});
