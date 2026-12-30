(function (root, factory) {
  'use strict';

  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.StrikethroughLib = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var STORAGE_KEY = 'strikethroughAuditState';

  var DEFAULT_INPUT = Object.freeze({
    productName: '',
    normalPrice: 149000,
    lowestPrice30d: 129000,
    strikePrice: 299000,
    salePrice: 119000,
    feePct: 8,
    unitCost: 65000,
    targetMarginPct: 15
  });

  var NUMERIC_LIMITS = Object.freeze({
    normalPrice: { min: 1, max: 1000000000, label: 'Harga normal' },
    lowestPrice30d: { min: 1, max: 1000000000, label: 'Harga terendah 30 hari' },
    strikePrice: { min: 1, max: 1000000000, label: 'Harga coret' },
    salePrice: { min: 1, max: 1000000000, label: 'Harga jual setelah diskon' },
    feePct: { min: 0, max: 100, label: 'Biaya marketplace (%)' },
    unitCost: { min: 0, max: 1000000000, label: 'HPP per unit' },
    targetMarginPct: { min: 0, max: 100, label: 'Target margin (%)' }
  });

  var STATUS_LABELS = Object.freeze({
    rugi: 'Rugi setelah biaya',
    gelembung: 'Harga coret digelembungkan',
    acuan: 'Acuan di atas harga terendah',
    tipis: 'Margin di bawah target',
    sehat: 'Harga coret wajar'
  });

  var STATUS_CLASS = Object.freeze({
    rugi: 'ember',
    gelembung: 'ember',
    acuan: 'signal',
    tipis: 'signal',
    sehat: 'ok'
  });

  var SEVERITY_LABELS = Object.freeze({
    high: 'Tinggi',
    medium: 'Sedang',
    low: 'Rendah'
  });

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

  function formatPercent(value) {
    return formatDecimal(value, 1) + '%';
  }

  function cleanText(value, maxLength) {
    if (typeof value !== 'string') return '';
    var text = value.replace(/\s+/g, ' ').trim();
    if (text.length > maxLength) text = text.slice(0, maxLength);
    return text;
  }

  function validateInput(input) {
    if (!input || typeof input !== 'object') {
      return ['Data harga tidak valid'];
    }
    var errors = [];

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

    var strike = toFiniteNumber(input.strikePrice);
    var sale = toFiniteNumber(input.salePrice);
    if (Number.isFinite(strike) && Number.isFinite(sale) && sale > strike) {
      errors.push('Harga jual setelah diskon tidak boleh melebihi harga coret');
    }

    var fee = toFiniteNumber(input.feePct);
    var target = toFiniteNumber(input.targetMarginPct);
    if (Number.isFinite(fee) && Number.isFinite(target) && fee + target >= 100) {
      errors.push('Biaya marketplace ditambah target margin harus kurang dari 100%');
    }

    return errors;
  }

  function normalizeInput(raw) {
    var source = raw && typeof raw === 'object' ? raw : {};
    var result = {
      productName: cleanText(source.productName, 80)
    };

    Object.keys(NUMERIC_LIMITS).forEach(function (key) {
      var limit = NUMERIC_LIMITS[key];
      var number = toFiniteNumber(source[key]);
      if (!Number.isFinite(number)) {
        number = DEFAULT_INPUT[key];
      }
      result[key] = Math.min(limit.max, Math.max(limit.min, number));
    });

    if (result.salePrice > result.strikePrice) {
      result.salePrice = result.strikePrice;
    }
    if (result.feePct + result.targetMarginPct >= 100) {
      result.targetMarginPct = Math.max(0, 99 - result.feePct);
    }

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

  function buildSampleState() {
    return {
      input: normalizeInput({
        productName: 'Sepatu Lari Kanvas',
        normalPrice: 149000,
        lowestPrice30d: 129000,
        strikePrice: 299000,
        salePrice: 119000,
        feePct: 8,
        unitCost: 65000,
        targetMarginPct: 15
      })
    };
  }

  function analyzeStrikethrough(input) {
    var errors = validateInput(input);
    if (errors.length > 0) {
      throw new Error(errors.join('. '));
    }

    var normalized = normalizeInput(input);
    var values = {};
    Object.keys(NUMERIC_LIMITS).forEach(function (key) {
      values[key] = toFiniteNumber(normalized[key]);
    });

    var referencePrice = Math.min(values.normalPrice, values.lowestPrice30d);
    var claimedDiscount = values.strikePrice - values.salePrice;
    var claimedDiscountPct = roundTo(
      (claimedDiscount / values.strikePrice) * 100,
      2
    );
    var honestDiscount = referencePrice - values.salePrice;
    var honestDiscountPct = roundTo((honestDiscount / referencePrice) * 100, 2);
    var inflatedReference = Math.max(0, values.strikePrice - referencePrice);
    var inflationRatio = roundTo(values.strikePrice / referencePrice, 2);

    var netRevenue = Math.round(values.salePrice * (1 - values.feePct / 100));
    var netProfit = netRevenue - Math.round(values.unitCost);
    var marginPct = roundTo((netProfit / values.salePrice) * 100, 2);

    var feeFactor = 1 - values.feePct / 100;
    var breakEvenPrice = Math.ceil(values.unitCost / feeFactor);
    var targetFactor = feeFactor - values.targetMarginPct / 100;
    var targetPrice = Math.ceil(values.unitCost / targetFactor);
    var recommendedStrikePrice = referencePrice;
    var maxDiscountForTargetPct = roundTo(
      ((referencePrice - targetPrice) / referencePrice) * 100,
      2
    );

    var findings = [];
    if (netProfit <= 0) {
      findings.push({
        code: 'loss',
        severity: 'high',
        severityLabel: SEVERITY_LABELS.high,
        label: 'Rugi setelah biaya',
        amount: Math.abs(netProfit),
        note: 'Harga jual ' + formatRupiah(values.salePrice) +
          ' setelah biaya marketplace ' + formatPercent(values.feePct) +
          ' dan HPP ' + formatRupiah(values.unitCost) + ' menghasilkan ' +
          formatRupiah(netProfit) + ' per unit.'
      });
    }
    if (values.strikePrice > values.normalPrice) {
      findings.push({
        code: 'inflated',
        severity: 'high',
        severityLabel: SEVERITY_LABELS.high,
        label: 'Harga coret di atas harga normal',
        amount: values.strikePrice - values.normalPrice,
        note: 'Harga coret ' + formatRupiah(values.strikePrice) + ' lebih tinggi ' +
          formatRupiah(values.strikePrice - values.normalPrice) +
          ' dari harga normal ' + formatRupiah(values.normalPrice) + '.'
      });
    }
    if (values.strikePrice > values.lowestPrice30d) {
      findings.push({
        code: 'high-reference',
        severity: 'medium',
        severityLabel: SEVERITY_LABELS.medium,
        label: 'Acuan di atas harga terendah',
        amount: values.strikePrice - values.lowestPrice30d,
        note: 'Harga coret ' + formatRupiah(values.strikePrice) + ' di atas harga ' +
          'terendah 30 hari ' + formatRupiah(values.lowestPrice30d) + ' sebesar ' +
          formatRupiah(values.strikePrice - values.lowestPrice30d) + '.'
      });
    }
    if (netProfit > 0 && marginPct < values.targetMarginPct) {
      findings.push({
        code: 'thin-margin',
        severity: 'medium',
        severityLabel: SEVERITY_LABELS.medium,
        label: 'Margin di bawah target',
        amount: Math.round(targetPrice - values.salePrice),
        note: 'Margin bersih ' + formatPercent(marginPct) + ' di bawah target ' +
          formatPercent(values.targetMarginPct) + '. Harga jual minimal ' +
          formatRupiah(targetPrice) + ' untuk mencapai target.'
      });
    }
    if (values.salePrice >= referencePrice) {
      findings.push({
        code: 'no-discount',
        severity: 'low',
        severityLabel: SEVERITY_LABELS.low,
        label: 'Tidak ada diskon nyata',
        amount: values.salePrice - referencePrice,
        note: 'Harga jual ' + formatRupiah(values.salePrice) +
          ' tidak lebih rendah dari harga acuan ' + formatRupiah(referencePrice) + '.'
      });
    }

    var highCount = 0;
    var mediumCount = 0;
    var lowCount = 0;
    findings.forEach(function (finding) {
      if (finding.severity === 'high') highCount += 1;
      else if (finding.severity === 'medium') mediumCount += 1;
      else lowCount += 1;
    });
    var riskScore = Math.min(100, highCount * 40 + mediumCount * 15 + lowCount * 5);
    var riskLevel = 'Aman';
    if (riskScore >= 40) {
      riskLevel = 'Bermasalah';
    } else if (riskScore > 0) {
      riskLevel = 'Perlu klarifikasi';
    }

    var status = 'sehat';
    if (netProfit <= 0) {
      status = 'rugi';
    } else if (values.strikePrice > values.normalPrice) {
      status = 'gelembung';
    } else if (values.strikePrice > values.lowestPrice30d) {
      status = 'acuan';
    } else if (marginPct < values.targetMarginPct) {
      status = 'tipis';
    }

    var statusNote;
    if (status === 'rugi') {
      statusNote = 'Diskon ini rugi ' + formatRupiah(Math.abs(netProfit)) +
        ' per unit. Harga impas ' + formatRupiah(breakEvenPrice) + '.';
    } else if (status === 'gelembung') {
      statusNote = 'Harga coret ' + formatRupiah(values.strikePrice) + ' melebihi ' +
        'harga normal ' + formatRupiah(values.normalPrice) + ', padahal acuan wajar ' +
        formatRupiah(referencePrice) + '.';
    } else if (status === 'acuan') {
      statusNote = 'Harga coret memakai acuan di atas harga terendah 30 hari ' +
        formatRupiah(values.lowestPrice30d) + '. Diskon jujur ' +
        formatPercent(honestDiscountPct) + '.';
    } else if (status === 'tipis') {
      statusNote = 'Harga coret masih wajar, tetapi margin bersih ' +
        formatPercent(marginPct) + ' di bawah target ' +
        formatPercent(values.targetMarginPct) + '.';
    } else {
      statusNote = 'Harga coret ' + formatRupiah(values.strikePrice) +
        ' tidak melebihi acuan wajar ' + formatRupiah(referencePrice) +
        ' dan margin bersih ' + formatPercent(marginPct) + '.';
    }

    var actions = [];
    if (highCount > 0 || mediumCount > 0) {
      if (values.strikePrice > referencePrice) {
        actions.push(
          'Turunkan harga coret ke ' + formatRupiah(referencePrice) +
          ' atau pakai harga normal yang benar sebelum promo dipasang.'
        );
      }
    }
    if (netProfit <= 0) {
      actions.push(
        'Naikkan harga jual minimal ke ' + formatRupiah(breakEvenPrice) +
        ' atau negosiasi HPP dan biaya marketplace.'
      );
    } else if (marginPct < values.targetMarginPct) {
      actions.push(
        'Naikkan harga jual ke minimal ' + formatRupiah(targetPrice) +
        ' agar margin mencapai target ' + formatPercent(values.targetMarginPct) + '.'
      );
    }
    if (values.salePrice >= referencePrice) {
      actions.push(
        'Jangan tampilkan label diskon karena harga jual tidak di bawah harga acuan.'
      );
    }
    if (findings.length === 0) {
      actions.push('Harga coret dan margin sudah sesuai. Simpan bukti riwayat harga promo.');
    }
    actions.push(
      'Simpan catatan harga normal, harga terendah 30 hari, dan HPP sebagai bukti.'
    );

    return {
      input: normalized,
      referencePrice: referencePrice,
      claimedDiscount: claimedDiscount,
      claimedDiscountPct: claimedDiscountPct,
      honestDiscount: honestDiscount,
      honestDiscountPct: honestDiscountPct,
      inflatedReference: inflatedReference,
      inflationRatio: inflationRatio,
      netRevenue: netRevenue,
      netProfit: netProfit,
      marginPct: marginPct,
      breakEvenPrice: breakEvenPrice,
      targetPrice: targetPrice,
      recommendedStrikePrice: recommendedStrikePrice,
      maxDiscountForTargetPct: maxDiscountForTargetPct,
      status: status,
      statusLabel: STATUS_LABELS[status],
      statusClass: STATUS_CLASS[status],
      statusNote: statusNote,
      findings: findings,
      findingCount: findings.length,
      highCount: highCount,
      mediumCount: mediumCount,
      lowCount: lowCount,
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
      ['Ringkasan', 'Produk', report.input.productName || '-', ''],
      ['Ringkasan', 'Status', report.statusLabel,
        report.riskLevel + ' | skor risiko ' + report.riskScore + '/100'],
      ['Ringkasan', 'Harga normal', formatRupiah(report.input.normalPrice), ''],
      ['Ringkasan', 'Harga terendah 30 hari',
        formatRupiah(report.input.lowestPrice30d), ''],
      ['Ringkasan', 'Harga coret', formatRupiah(report.input.strikePrice),
        'Rasio ' + formatDecimal(report.inflationRatio, 2) + 'x harga acuan'],
      ['Ringkasan', 'Harga jual', formatRupiah(report.input.salePrice), ''],
      ['Ringkasan', 'Diskon diklaim', formatPercent(report.claimedDiscountPct),
        'Hemat ' + formatRupiah(report.claimedDiscount)],
      ['Ringkasan', 'Diskon jujur', formatPercent(report.honestDiscountPct),
        'Acuan ' + formatRupiah(report.referencePrice) + ', hemat ' +
        formatRupiah(report.honestDiscount)],
      ['Ringkasan', 'Margin bersih', formatRupiah(report.netProfit),
        formatPercent(report.marginPct) + ' dari harga jual'],
      ['Ringkasan', 'Harga impas', formatRupiah(report.breakEvenPrice), ''],
      ['Ringkasan', 'Harga target margin', formatRupiah(report.targetPrice),
        'Target ' + formatPercent(report.input.targetMarginPct)],
      ['Ringkasan', 'Harga coret disarankan',
        formatRupiah(report.recommendedStrikePrice),
        'Diskon maksimal untuk target ' + formatPercent(report.maxDiscountForTargetPct)]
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
    DEFAULT_INPUT: DEFAULT_INPUT,
    NUMERIC_LIMITS: NUMERIC_LIMITS,
    STATUS_LABELS: STATUS_LABELS,
    STATUS_CLASS: STATUS_CLASS,
    SEVERITY_LABELS: SEVERITY_LABELS,
    toFiniteNumber: toFiniteNumber,
    roundTo: roundTo,
    formatDecimal: formatDecimal,
    formatRupiah: formatRupiah,
    formatPercent: formatPercent,
    validateInput: validateInput,
    normalizeInput: normalizeInput,
    normalizeState: normalizeState,
    buildInitialState: buildInitialState,
    buildSampleState: buildSampleState,
    analyzeStrikethrough: analyzeStrikethrough,
    toCsv: toCsv
  };
});
