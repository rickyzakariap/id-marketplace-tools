(function (root, factory) {
  'use strict';

  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.ListingsLib = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DEFAULT_SETTINGS = Object.freeze({
    titleLimit: 120
  });

  var MAX_TITLE_LENGTH = 400;
  var MAX_DESCRIPTION_LENGTH = 10000;
  var MIN_TITLE_LIMIT = 40;
  var MAX_TITLE_LIMIT = 300;

  var SEVERITY_WEIGHTS = Object.freeze({
    high: 30,
    medium: 12,
    low: 5
  });

  var SEVERITY_LABELS = Object.freeze({
    high: 'Tinggi',
    medium: 'Sedang',
    low: 'Ringan'
  });

  var RISK_LABELS = Object.freeze({
    aman: 'Aman',
    perlu_perbaikan: 'Perlu perbaikan',
    berisiko: 'Berisiko tinggi'
  });

  var RISK_THRESHOLDS = Object.freeze({
    perluPerbaikan: 20,
    berisiko: 55
  });

  var SECTION_LABELS = Object.freeze({
    title: 'Judul',
    description: 'Deskripsi'
  });

  var STOPWORDS = Object.freeze([
    'yang', 'dengan', 'untuk', 'dari', 'atau', 'dan', 'ini', 'itu', 'tidak',
    'anda', 'bisa', 'akan', 'pada', 'juga', 'lebih', 'sudah', 'agar', 'dalam',
    'adalah', 'serta', 'karena', 'sangat', 'kami', 'kamu', 'para', 'serta'
  ]);

  // These rules are general risk patterns, not a quotation of any marketplace
  // policy or regulation. They are intentionally conservative and easy to edit.
  var RULES = Object.freeze([
    {
      id: 'health_cure',
      label: 'Klaim menyembuhkan',
      category: 'Klaim kesehatan',
      severity: 'high',
      phrases: [
        'menyembuhkan', 'mengobati', 'sembuh total', 'ampuh membasmi',
        'ampuh menghilangkan', 'obat jerawat', 'obat kuat', 'menghilangkan penyakit'
      ],
      replacement: 'membantu merawat',
      note: 'Klaim medis pada produk non-obat sering dianggap menyesatkan. ' +
        'Gunakan bahasa perawatan dan cantumkan izin edar bila ada.'
    },
    {
      id: 'health_proof',
      label: 'Klaim bukti medis',
      category: 'Klaim kesehatan',
      severity: 'medium',
      phrases: [
        'teruji klinis', 'dokter merekomendasikan', 'direkomendasikan dokter',
        'sudah bpom', 'bersertifikat bpom', 'rekomendasi dokter'
      ],
      replacement: 'dipilih banyak pembeli',
      note: 'Klaim uji klinis atau rekomendasi dokter perlu bukti tertulis. ' +
        'Untuk BPOM, cantumkan nomor izin edar, bukan hanya kata BPOM.'
    },
    {
      id: 'superlative',
      label: 'Klaim superlatif',
      category: 'Klaim berlebihan',
      severity: 'medium',
      phrases: [
        'termurah', 'paling murah', 'terbaik', 'paling bagus', 'nomor 1',
        'no 1', 'terlaris', 'paling ampuh', 'paling cepat', 'paling lengkap'
      ],
      replacement: 'pilihan populer',
      note: 'Kata paling, terbaik, atau nomor 1 sulit dibuktikan dan sering ' +
        'masuk kategori klaim berlebihan.'
    },
    {
      id: 'absolute',
      label: 'Klaim mutlak',
      category: 'Klaim berlebihan',
      severity: 'medium',
      phrases: [
        '100%', 'dijamin 100%', 'selamanya', 'pasti berhasil',
        'tidak pernah gagal', 'dijamin sembuh', 'tanpa efek samping'
      ],
      replacement: 'berkualitas',
      note: 'Janji mutlak seperti 100% atau tanpa efek samping sulit dipenuhi ' +
        'untuk semua pembeli dan produk.'
    },
    {
      id: 'warranty',
      label: 'Garansi berlebihan',
      category: 'Klaim berlebihan',
      severity: 'medium',
      phrases: [
        'garansi seumur hidup', 'garansi selamanya', 'garansi tanpa syarat',
        'garansi tanpa batas'
      ],
      replacement: 'garansi sesuai ketentuan',
      note: 'Tulis durasi dan syarat garansi secara jelas. Hindari janji ' +
        'seumur hidup bila tidak benar-benar bisa dipenuhi.'
    },
    {
      id: 'external_tx',
      label: 'Mengarahkan transaksi keluar',
      category: 'Transaksi di luar marketplace',
      severity: 'high',
      phrases: [
        'transfer langsung', 'bayar di luar', 'chat wa', 'hubungi wa',
        'wa.me', 'cod luar', 'transaksi langsung', 'order lewat wa'
      ],
      replacement: 'transaksi di marketplace',
      note: 'Mengarahkan pembeli bertransaksi di luar marketplace melanggar ' +
        'aturan banyak platform dan menghilangkan perlindungan pembeli.'
    },
    {
      id: 'counterfeit',
      label: 'Indikasi barang tiruan',
      category: 'Keaslian produk',
      severity: 'high',
      phrases: [
        'kw super', 'kw 1', 'replika', 'mirip original', 'tiruan',
        'grade ori', 'fake', 'barang palsu', 'produk palsu', 'bukan original'
      ],
      replacement: '',
      note: 'Kata yang mengindikasikan tiruan memicu takedown dan sengketa. ' +
        'Jual hanya produk asli dengan izin merek yang jelas.'
    },
    {
      id: 'misleading_discount',
      label: 'Diskon menyesatkan',
      category: 'Promosi',
      severity: 'high',
      phrases: [
        'diskon 90%', 'diskon 99%', 'harga palsu', 'coret harga',
        'promo palsu', 'harga fiktif'
      ],
      replacement: 'promo resmi',
      note: 'Diskon harus dihitung dari harga normal yang benar-benar berlaku. ' +
        'Harga coret fiktif termasuk praktik yang dilarang.'
    }
  ]);

  var PATTERN_RULES = Object.freeze([
    {
      id: 'contact',
      label: 'Kontak pribadi atau tautan',
      category: 'Transaksi di luar marketplace',
      severity: 'high',
      patterns: [
        { source: '(?:\\+62|62|0)8[1-9][0-9]{7,11}', flags: 'g' },
        { source: '(?:https?:\\/\\/|www\\.)[^\\s<>"\']+', flags: 'gi' },
        { source: '[a-z0-9._%+-]+@[a-z0-9.-]+\\.[a-z]{2,}', flags: 'gi' }
      ],
      replacement: '[hapus kontak]',
      note: 'Nomor telepon, tautan, dan email di teks listing mengarahkan ' +
        'pembeli keluar dari marketplace.'
    }
  ]);

  function normalizeText(value) {
    return String(value === undefined || value === null ? '' : value)
      .toLowerCase()
      .replace(/[^a-z0-9%]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function escapeRegex(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
  }

  function clampNumber(value, minimum, maximum, fallback) {
    var number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.min(maximum, Math.max(minimum, number));
  }

  function normalizeSettings(input) {
    var settings = {
      titleLimit: DEFAULT_SETTINGS.titleLimit
    };
    if (!input || typeof input !== 'object') return settings;
    settings.titleLimit = Math.round(
      clampNumber(
        input.titleLimit,
        MIN_TITLE_LIMIT,
        MAX_TITLE_LIMIT,
        DEFAULT_SETTINGS.titleLimit
      )
    );
    return settings;
  }

  function validateDraft(input) {
    var errors = [];

    if (!input || typeof input !== 'object') {
      return ['data listing tidak valid'];
    }

    var title = input.title === undefined || input.title === null
      ? ''
      : String(input.title);
    var description = input.description === undefined || input.description === null
      ? ''
      : String(input.description);

    if (title.length > MAX_TITLE_LENGTH) {
      errors.push('judul maksimal ' + MAX_TITLE_LENGTH + ' karakter');
    }
    if (description.length > MAX_DESCRIPTION_LENGTH) {
      errors.push('deskripsi maksimal ' + MAX_DESCRIPTION_LENGTH + ' karakter');
    }
    if (!title.trim() && !description.trim()) {
      errors.push('isi judul atau deskripsi terlebih dahulu');
    }

    return errors;
  }

  function phraseCount(normalizedText, normalizedPhrase) {
    if (!normalizedText || !normalizedPhrase) return 0;
    var haystack = ' ' + normalizedText + ' ';
    var needle = ' ' + normalizedPhrase + ' ';
    var count = 0;
    var start = 0;

    while (start <= haystack.length) {
      var index = haystack.indexOf(needle, start);
      if (index < 0) break;
      count += 1;
      start = index + needle.length - 1;
    }

    return count;
  }

  function phraseMatches(text, rule) {
    var normalized = normalizeText(text);
    var matches = [];

    rule.phrases.forEach(function (phrase) {
      var needle = normalizeText(phrase);
      var count = phraseCount(normalized, needle);
      if (count > 0) {
        matches.push({ phrase: phrase, count: count });
      }
    });

    return matches;
  }

  function patternMatches(text, rule) {
    var matches = [];

    rule.patterns.forEach(function (pattern) {
      var regex = new RegExp(pattern.source, pattern.flags || 'g');
      var found = String(text).match(regex) || [];
      found.forEach(function (value) {
        matches.push({ phrase: value, count: 1 });
      });
    });

    return matches;
  }

  function addMatches(accumulator, rule, section, matches) {
    if (matches.length === 0) return;

    var entry = accumulator[rule.id];
    if (!entry) {
      entry = accumulator[rule.id] = {
        id: rule.id,
        label: rule.label,
        category: rule.category,
        severity: rule.severity,
        note: rule.note,
        sections: [],
        matches: {},
        count: 0
      };
    }

    if (entry.sections.indexOf(section) < 0) {
      entry.sections.push(section);
    }

    matches.forEach(function (match) {
      var key = match.phrase;
      entry.matches[key] = (entry.matches[key] || 0) + match.count;
      entry.count += match.count;
    });
  }

  function toFinding(entry) {
    var matches = Object.keys(entry.matches).map(function (phrase) {
      return { phrase: phrase, count: entry.matches[phrase] };
    });

    matches.sort(function (left, right) {
      if (right.count !== left.count) return right.count - left.count;
      return left.phrase.localeCompare(right.phrase, 'id');
    });

    return {
      id: entry.id,
      label: entry.label,
      category: entry.category,
      severity: entry.severity,
      severityLabel: SEVERITY_LABELS[entry.severity],
      sections: entry.sections.slice(),
      matches: matches,
      count: entry.count,
      note: entry.note
    };
  }

  function uppercaseRatio(text) {
    var letters = String(text).replace(/[^A-Za-z]/g, '');
    if (letters.length < 10) return 0;
    var uppercase = String(text).replace(/[^A-Z]/g, '');
    return uppercase.length / letters.length;
  }

  function repeatedKeywords(title, description) {
    var tokens = (normalizeText(title) + ' ' + normalizeText(description)).split(' ');
    var counts = {};
    var results = [];

    tokens.forEach(function (token) {
      if (token.length < 4) return;
      if (STOPWORDS.indexOf(token) >= 0) return;
      counts[token] = (counts[token] || 0) + 1;
    });

    Object.keys(counts).forEach(function (token) {
      if (counts[token] >= 4) {
        results.push({ phrase: token, count: counts[token] });
      }
    });

    results.sort(function (left, right) {
      return right.count - left.count;
    });

    return results.slice(0, 3);
  }

  function buildSafeText(text, phraseRules, patternRules) {
    var output = String(text === undefined || text === null ? '' : text);

    phraseRules.forEach(function (rule) {
      var alternatives = rule.phrases
        .slice()
        .sort(function (left, right) { return right.length - left.length; })
        .map(function (phrase) {
          return normalizeText(phrase)
            .split(' ')
            .filter(Boolean)
            .map(escapeRegex)
            .join('[^a-zA-Z0-9%]+');
        })
        .filter(Boolean);

      if (alternatives.length === 0) return;
      var regex = new RegExp(
        '(?<![a-zA-Z0-9])(?:' + alternatives.join('|') + ')(?![a-zA-Z0-9])',
        'gi'
      );
      output = output.replace(regex, rule.replacement);
    });

    patternRules.forEach(function (rule) {
      rule.patterns.forEach(function (pattern) {
        var regex = new RegExp(pattern.source, pattern.flags || 'g');
        output = output.replace(regex, rule.replacement);
      });
    });

    output = output
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\s+([,.;:!?])/g, '$1')
      .replace(/([,.;:!?])\1+/g, '$1')
      .trim();

    if (!output) return '';
    output = output.replace(
      /(^|[.!?]\s+)([a-z])/g,
      function (match, prefix, letter) {
        return prefix + letter.toUpperCase();
      }
    );
    return output;
  }

  function analyzeCopy(input, settingsInput) {
    var errors = validateDraft(input);
    if (errors.length > 0) {
      var error = new Error(errors.join('; '));
      error.name = 'ValidationError';
      error.details = errors;
      throw error;
    }

    var settings = normalizeSettings(settingsInput);
    var title = String(input.title === undefined || input.title === null
      ? ''
      : input.title).trim();
    var description = String(
      input.description === undefined || input.description === null
        ? ''
        : input.description
    ).trim();

    var accumulator = {};

    RULES.forEach(function (rule) {
      addMatches(accumulator, rule, SECTION_LABELS.title, phraseMatches(title, rule));
      addMatches(
        accumulator,
        rule,
        SECTION_LABELS.description,
        phraseMatches(description, rule)
      );
    });

    PATTERN_RULES.forEach(function (rule) {
      addMatches(accumulator, rule, SECTION_LABELS.title, patternMatches(title, rule));
      addMatches(
        accumulator,
        rule,
        SECTION_LABELS.description,
        patternMatches(description, rule)
      );
    });

    var findings = Object.keys(accumulator).map(function (id) {
      return toFinding(accumulator[id]);
    });

    if (title.length > settings.titleLimit) {
      findings.push({
        id: 'title_length',
        label: 'Judul melebihi batas',
        category: 'Keterbacaan',
        severity: 'low',
        severityLabel: SEVERITY_LABELS.low,
        sections: [SECTION_LABELS.title],
        matches: [],
        count: 1,
        note: 'Judul ' + title.length + ' karakter, batas yang dipakai ' +
          settings.titleLimit + ' karakter. Judul panjang memotong informasi ' +
          'penting di daftar produk.'
      });
    }

    var ratio = uppercaseRatio(title);
    if (ratio > 0.6) {
      findings.push({
        id: 'title_all_caps',
        label: 'Kapital berlebihan',
        category: 'Keterbacaan',
        severity: 'low',
        severityLabel: SEVERITY_LABELS.low,
        sections: [SECTION_LABELS.title],
        matches: [],
        count: 1,
        note: Math.round(ratio * 100) + '% huruf judul berupa kapital. ' +
          'Gunakan huruf kapital hanya di awal kata agar judul mudah dibaca.'
      });
    }

    var repeated = repeatedKeywords(title, description);
    if (repeated.length > 0) {
      findings.push({
        id: 'keyword_repeat',
        label: 'Kata kunci berulang',
        category: 'Keterbacaan',
        severity: 'low',
        severityLabel: SEVERITY_LABELS.low,
        sections: [SECTION_LABELS.title, SECTION_LABELS.description],
        matches: repeated,
        count: repeated.reduce(function (total, item) {
          return total + item.count;
        }, 0),
        note: 'Kata yang sama muncul empat kali atau lebih. Pengulangan ' +
          'kata kunci terlihat seperti spam dan mengganggu pembaca.'
      });
    }

    var severityOrder = { high: 0, medium: 1, low: 2 };
    findings.sort(function (left, right) {
      if (severityOrder[left.severity] !== severityOrder[right.severity]) {
        return severityOrder[left.severity] - severityOrder[right.severity];
      }
      return left.label.localeCompare(right.label, 'id');
    });

    var counts = { high: 0, medium: 0, low: 0 };
    var score = 0;

    findings.forEach(function (finding) {
      counts[finding.severity] += 1;
      score += SEVERITY_WEIGHTS[finding.severity];
    });

    score = Math.min(100, score);

    var riskLevel = 'aman';
    if (score >= RISK_THRESHOLDS.berisiko) {
      riskLevel = 'berisiko';
    } else if (score >= RISK_THRESHOLDS.perluPerbaikan) {
      riskLevel = 'perlu_perbaikan';
    }

    return {
      title: title,
      description: description,
      titleLength: title.length,
      titleLimit: settings.titleLimit,
      titleOverLimit: title.length > settings.titleLimit,
      findings: findings,
      counts: counts,
      riskScore: score,
      riskLevel: riskLevel,
      riskLabel: RISK_LABELS[riskLevel],
      safeTitle: buildSafeText(title, RULES, PATTERN_RULES),
      safeDescription: buildSafeText(description, RULES, PATTERN_RULES),
      settings: settings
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
    var lines = ['bagian,aturan,tingkat,kategori,frasa,jumlah,catatan'];
    var findings = report && Array.isArray(report.findings) ? report.findings : [];

    findings.forEach(function (finding) {
      var phrases = finding.matches.map(function (match) {
        return match.phrase + ' (' + match.count + ')';
      }).join(' | ');

      lines.push([
        csvCell(finding.sections.join(' + ')),
        csvCell(finding.label),
        csvCell(finding.severityLabel),
        csvCell(finding.category),
        csvCell(phrases),
        String(finding.count),
        csvCell(finding.note)
      ].join(','));
    });

    return lines.join('\n');
  }

  function buildSampleDraft() {
    return {
      title: 'PROMO Serum Wajah 100% Ampuh Menyembuhkan Jerawat Termurah ' +
        'Garansi Seumur Hidup',
      description: 'Dijamin 100% sembuh total dalam 3 hari. Teruji klinis dan ' +
        'direkomendasikan dokter. Stok terbatas, chat WA 081234567890 untuk ' +
        'transfer langsung. KW super mirip original.'
    };
  }

  return {
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    MAX_TITLE_LENGTH: MAX_TITLE_LENGTH,
    MAX_DESCRIPTION_LENGTH: MAX_DESCRIPTION_LENGTH,
    MIN_TITLE_LIMIT: MIN_TITLE_LIMIT,
    MAX_TITLE_LIMIT: MAX_TITLE_LIMIT,
    SEVERITY_WEIGHTS: SEVERITY_WEIGHTS,
    SEVERITY_LABELS: SEVERITY_LABELS,
    RISK_LABELS: RISK_LABELS,
    RISK_THRESHOLDS: RISK_THRESHOLDS,
    RULES: RULES,
    PATTERN_RULES: PATTERN_RULES,
    normalizeText: normalizeText,
    normalizeSettings: normalizeSettings,
    validateDraft: validateDraft,
    analyzeCopy: analyzeCopy,
    buildSafeText: buildSafeText,
    toCsv: toCsv,
    buildSampleDraft: buildSampleDraft
  };
});
