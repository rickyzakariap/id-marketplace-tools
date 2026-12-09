(function (root, factory) {
  'use strict';

  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.OrdersLib = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DAY_MS = 24 * 60 * 60 * 1000;

  var STATUS_LABELS = Object.freeze({
    completed: 'Selesai',
    cancelled: 'Batal',
    returned: 'Retur',
    pending: 'Diproses',
    unknown: 'Tidak dikenal'
  });

  var CHANNEL_LABELS = Object.freeze({
    shopee: 'Shopee',
    tiktok: 'TikTok Shop',
    tokopedia: 'Tokopedia',
    lainnya: 'Lainnya'
  });

  var CHANNEL_ALIASES = Object.freeze({
    shopee: ['shopee', 'shopee mall', 'shopee indonesia', 'spx'],
    tiktok: ['tiktok', 'tiktok shop', 'tiktokshop', 'tts'],
    tokopedia: ['tokopedia', 'tokped', 'tpd'],
    lainnya: ['lainnya', 'other', 'lain', 'manual', 'website', 'whatsapp', 'instagram']
  });

  var REASON_LABELS = Object.freeze({
    cocok: 'Pencairan cocok',
    belum_cair: 'Dana belum cair',
    kurang_bayar: 'Pencairan kurang',
    lebih_bayar: 'Pencairan lebih',
    saldo_negatif: 'Saldo pesanan negatif',
    pending: 'Pesanan masih diproses',
    batal: 'Pesanan batal',
    retur: 'Pesanan retur'
  });

  var DEFAULT_SETTINGS = Object.freeze({
    tolerance: 1000
  });

  var FIELD_DEFINITIONS = Object.freeze([
    {
      key: 'orderId',
      label: 'ID pesanan',
      required: true,
      aliases: [
        'order id', 'orderid', 'order number', 'order no', 'no pesanan',
        'nomor pesanan', 'id pesanan', 'kode pesanan', 'no invoice',
        'nomor invoice', 'invoice', 'id transaksi', 'no transaksi',
        'transaction id', 'pesanan'
      ]
    },
    {
      key: 'orderDate',
      label: 'Tanggal pesanan',
      required: false,
      aliases: [
        'tanggal pesanan', 'tanggal order', 'order date', 'created time',
        'created at', 'waktu pesanan dibuat', 'waktu pesanan', 'tanggal',
        'tanggal transaksi', 'order time', 'date'
      ]
    },
    {
      key: 'status',
      label: 'Status pesanan',
      required: false,
      aliases: [
        'status pesanan', 'status order', 'order status', 'status transaksi',
        'order state', 'status'
      ]
    },
    {
      key: 'gross',
      label: 'Nilai pesanan',
      required: false,
      aliases: [
        'nilai pesanan', 'total pesanan', 'total penjualan',
        'total harga produk', 'order amount', 'gross amount', 'grand total',
        'total pembayaran', 'order total', 'nilai transaksi',
        'total transaksi', 'subtotal'
      ]
    },
    {
      key: 'fee',
      label: 'Potongan marketplace',
      required: false,
      aliases: [
        'potongan marketplace', 'biaya marketplace', 'biaya layanan',
        'biaya transaksi', 'biaya admin', 'service fee', 'transaction fee',
        'platform fee', 'commission fee', 'commission', 'total potongan',
        'potongan', 'fees', 'fee'
      ]
    },
    {
      key: 'payout',
      label: 'Dana dicairkan',
      required: false,
      aliases: [
        'dana dicairkan', 'dana diterima', 'total penghasilan', 'penghasilan',
        'payout', 'net payout', 'net amount', 'net sales', 'amount released',
        'saldo diterima', 'pencairan', 'total diterima', 'netto'
      ]
    },
    {
      key: 'buyer',
      label: 'Pembeli',
      required: false,
      aliases: [
        'pembeli', 'nama pembeli', 'buyer', 'customer', 'nama penerima',
        'recipient', 'username pembeli', 'buyer username'
      ]
    },
    {
      key: 'channel',
      label: 'Kanal',
      required: false,
      aliases: [
        'kanal', 'channel', 'marketplace', 'platform', 'sumber'
      ]
    }
  ]);

  var MONTHS = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
  ];

  var MONTH_NAMES = {
    jan: 1, januari: 1, january: 1,
    feb: 2, februari: 2, february: 2,
    mar: 3, maret: 3, march: 3,
    apr: 4, april: 4,
    mei: 5, may: 5,
    jun: 6, juni: 6, june: 6,
    jul: 7, juli: 7, july: 7,
    agu: 8, agt: 8, agustus: 8, aug: 8, august: 8,
    sep: 9, september: 9,
    okt: 10, oktober: 10, oct: 10, october: 10,
    nov: 11, november: 11,
    des: 12, desember: 12, dec: 12, december: 12
  };

  function normalizeKey(value) {
    return String(value === undefined || value === null ? '' : value)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function clampNumber(value, minimum, maximum, fallback) {
    var number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.min(maximum, Math.max(minimum, number));
  }

  function normalizeSettings(input) {
    var settings = {
      tolerance: DEFAULT_SETTINGS.tolerance
    };
    if (!input || typeof input !== 'object') return settings;
    settings.tolerance = Math.round(
      clampNumber(input.tolerance, 0, 1000000000, DEFAULT_SETTINGS.tolerance)
    );
    return settings;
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

  function validDateParts(year, month, day) {
    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
      return null;
    }
    if (year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) {
      return null;
    }
    var utcMs = Date.UTC(year, month - 1, day);
    var date = new Date(utcMs);
    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      return null;
    }
    return keyFromUtcMs(utcMs);
  }

  function parseDateValue(value) {
    if (value === undefined || value === null) return null;
    var text = String(value).trim();
    if (!text) return null;

    text = text
      .replace(/\s+\d{1,2}:\d{2}(?::\d{2})?.*$/, '')
      .replace(/T\d{1,2}:\d{2}.*$/, '');

    var iso = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/.exec(text);
    if (iso) {
      return validDateParts(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    }

    var yearFirst = /^(\d{4})[./](\d{1,2})[./](\d{1,2})$/.exec(text);
    if (yearFirst) {
      return validDateParts(
        Number(yearFirst[1]), Number(yearFirst[2]), Number(yearFirst[3])
      );
    }

    var dayFirst = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(text);
    if (dayFirst) {
      return validDateParts(
        Number(dayFirst[3]), Number(dayFirst[2]), Number(dayFirst[1])
      );
    }

    var named = /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/.exec(text);
    if (named) {
      var month = MONTH_NAMES[named[2].toLowerCase()];
      if (!month) return null;
      return validDateParts(Number(named[3]), month, Number(named[1]));
    }

    return null;
  }

  function parseAmount(value) {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : NaN;
    }
    if (typeof value !== 'string') return NaN;

    var text = value.trim();
    if (!text) return NaN;

    var negative = false;
    if (/^\(.*\)$/.test(text)) {
      negative = true;
      text = text.slice(1, -1);
    }

    text = text.replace(/IDR/ig, '').replace(/Rp\.?/ig, '').replace(/\s/g, '');
    text = text.replace(/,-$/, '');
    if (!text) return NaN;

    if (text.charAt(0) === '-') {
      negative = !negative;
      text = text.slice(1);
    } else if (text.charAt(0) === '+') {
      text = text.slice(1);
    }

    if (!/^[0-9.,]+$/.test(text)) return NaN;

    var lastDot = text.lastIndexOf('.');
    var lastComma = text.lastIndexOf(',');

    if (lastDot >= 0 && lastComma >= 0) {
      if (lastComma > lastDot) {
        text = text.replace(/\./g, '').replace(',', '.');
      } else {
        text = text.replace(/,/g, '');
      }
    } else if (lastDot >= 0) {
      if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
        text = text.replace(/\./g, '');
      }
    } else if (lastComma >= 0) {
      if (/^\d{1,3}(,\d{3})+$/.test(text)) {
        text = text.replace(/,/g, '');
      } else {
        text = text.replace(',', '.');
      }
    }

    var number = Number(text);
    if (!Number.isFinite(number)) return NaN;
    return negative ? -number : number;
  }

  function detectDelimiter(text) {
    var counts = { ',': 0, ';': 0, '\t': 0 };
    var quoted = false;
    for (var index = 0; index < text.length; index += 1) {
      var character = text.charAt(index);
      if (character === '"') {
        if (quoted && text.charAt(index + 1) === '"') {
          index += 1;
        } else {
          quoted = !quoted;
        }
      } else if (!quoted && counts[character] !== undefined) {
        counts[character] += 1;
      }
    }
    if (counts['\t'] > counts[','] && counts['\t'] > counts[';']) return '\t';
    if (counts[';'] > counts[',']) return ';';
    return ',';
  }

  function parseCsv(text) {
    var source = String(text === undefined || text === null ? '' : text)
      .replace(/^\uFEFF/, '');
    var delimiter = detectDelimiter(source);
    var rows = [];
    var row = [];
    var cell = '';
    var quoted = false;

    for (var index = 0; index < source.length; index += 1) {
      var character = source.charAt(index);

      if (quoted) {
        if (character === '"') {
          if (source.charAt(index + 1) === '"') {
            cell += '"';
            index += 1;
          } else {
            quoted = false;
          }
        } else {
          cell += character;
        }
        continue;
      }

      if (character === '"') {
        quoted = true;
      } else if (character === delimiter) {
        row.push(cell);
        cell = '';
      } else if (character === '\n') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else if (character === '\r') {
        if (source.charAt(index + 1) === '\n') index += 1;
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += character;
      }
    }

    if (cell !== '' || row.length > 0) {
      row.push(cell);
      rows.push(row);
    }

    rows = rows.filter(function (item) {
      return item.some(function (value) {
        return String(value).trim() !== '';
      });
    });

    return { delimiter: delimiter, rows: rows };
  }

  function aliasScore(headerKey, aliases) {
    if (!headerKey) return 0;
    var best = 0;
    aliases.forEach(function (alias) {
      var aliasKey = normalizeKey(alias);
      if (!aliasKey) return;
      if (headerKey === aliasKey) {
        best = Math.max(best, 100);
      } else if (aliasKey.length >= 6 &&
        (headerKey.indexOf(aliasKey) >= 0 || aliasKey.indexOf(headerKey) >= 0)) {
        best = Math.max(best, 50);
      }
    });
    return best;
  }

  function detectMapping(headers) {
    var mapping = {};
    var used = {};
    var list = Array.isArray(headers) ? headers : [];

    FIELD_DEFINITIONS.forEach(function (definition) {
      var bestIndex = -1;
      var bestScore = 0;

      list.forEach(function (header, index) {
        if (used[index]) return;
        var score = aliasScore(normalizeKey(header), definition.aliases);
        if (score > bestScore) {
          bestScore = score;
          bestIndex = index;
        }
      });

      if (bestIndex >= 0) {
        mapping[definition.key] = bestIndex;
        used[bestIndex] = true;
      } else {
        mapping[definition.key] = -1;
      }
    });

    return mapping;
  }

  function headerFieldMatches(cell) {
    var key = normalizeKey(cell);
    if (!key) return 0;
    return FIELD_DEFINITIONS.some(function (definition) {
      return aliasScore(key, definition.aliases) > 0;
    }) ? 1 : 0;
  }

  function findHeaderRow(rows) {
    var bestIndex = -1;
    var bestScore = 0;
    var limit = Math.min(rows.length, 12);

    for (var index = 0; index < limit; index += 1) {
      var filled = rows[index].filter(function (value) {
        return String(value).trim() !== '';
      }).length;

      if (filled < 2) continue;

      var fields = 0;
      rows[index].forEach(function (cell) {
        if (headerFieldMatches(cell) > 0) fields += 1;
      });

      var score = fields * 10 + Math.min(filled, 9);
      if (fields >= 2 && score > bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    }

    if (bestIndex >= 0) return bestIndex;

    for (var fallback = 0; fallback < rows.length; fallback += 1) {
      var count = rows[fallback].filter(function (value) {
        return String(value).trim() !== '';
      }).length;
      if (count >= 2) return fallback;
    }

    return 0;
  }

  function validIndex(value, length) {
    var index = Number(value);
    return Number.isInteger(index) && index >= 0 && index < length;
  }

  function isMapped(value) {
    var index = Number(value);
    return Number.isInteger(index) && index >= 0;
  }

  function mappingProblems(mapping) {
    var problems = [];
    if (!mapping || !isMapped(mapping.orderId)) {
      problems.push('kolom ID pesanan belum dipetakan');
    }
    var hasAmount = ['gross', 'fee', 'payout'].some(function (key) {
      return mapping && isMapped(mapping[key]);
    });
    if (!hasAmount) {
      problems.push('petakan minimal satu kolom nilai, potongan, atau dana dicairkan');
    }
    return problems;
  }

  function inspectCsv(text) {
    var parsed = parseCsv(text);
    if (parsed.rows.length === 0) {
      return {
        error: 'CSV kosong atau tidak memiliki baris data',
        headers: [],
        mapping: {},
        problems: ['CSV kosong'],
        rowCount: 0,
        headerLine: 0,
        delimiter: parsed.delimiter,
        rows: []
      };
    }

    var headerIndex = findHeaderRow(parsed.rows);
    var headers = parsed.rows[headerIndex].map(function (value) {
      return String(value).trim();
    });
    var rows = parsed.rows.slice(headerIndex + 1);
    var mapping = detectMapping(headers);

    return {
      error: null,
      headers: headers,
      mapping: mapping,
      problems: mappingProblems(mapping),
      rowCount: rows.length,
      headerLine: headerIndex + 1,
      delimiter: parsed.delimiter,
      rows: rows
    };
  }

  function normalizeStatus(value) {
    var key = normalizeKey(value);
    if (!key) return 'unknown';
    if (/(cancel|batal|void)/.test(key)) return 'cancelled';
    if (/(return|retur|refund|pengembalian|kembali)/.test(key)) return 'returned';
    if (/(complete|selesai|berhasil|delivered|diterima|sukses|finish|done)/.test(key)) {
      return 'completed';
    }
    var inProgress = /(pending|proses|process|dikirim|shipped|kirim|menunggu|unpaid)/;
    var notReady = /(belum|packing|awb)/;
    if (inProgress.test(key) || notReady.test(key)) {
      return 'pending';
    }
    return 'unknown';
  }

  function matchChannel(value) {
    var key = normalizeKey(value);
    if (!key) return null;
    var codes = Object.keys(CHANNEL_ALIASES);
    for (var index = 0; index < codes.length; index += 1) {
      var code = codes[index];
      var aliases = CHANNEL_ALIASES[code];
      for (var aliasIndex = 0; aliasIndex < aliases.length; aliasIndex += 1) {
        var alias = aliases[aliasIndex];
        if (key === alias || (alias.length >= 5 && key.indexOf(alias) >= 0)) {
          return code;
        }
      }
    }
    return null;
  }

  function normalizeChannel(value, fallback) {
    var matched = matchChannel(value);
    if (matched) return matched;
    return fallback || 'lainnya';
  }

  function getCell(row, index) {
    if (!validIndex(index, row.length)) return '';
    return String(row[index] === undefined || row[index] === null ? '' : row[index]).trim();
  }

  function validateOrder(input) {
    var errors = [];

    if (!input || typeof input !== 'object') {
      return ['data pesanan tidak valid'];
    }

    var orderId = typeof input.orderId === 'string' ? input.orderId.trim() : '';
    if (!orderId) {
      errors.push('ID pesanan wajib diisi');
    } else if (orderId.length > 100) {
      errors.push('ID pesanan maksimal 100 karakter');
    } else if (/[\r\n]/.test(orderId)) {
      errors.push('ID pesanan tidak boleh berisi baris baru');
    }

    if (input.orderDate !== undefined && input.orderDate !== null &&
      String(input.orderDate).trim() !== '' && !parseDateValue(input.orderDate)) {
      errors.push('tanggal pesanan tidak dikenali');
    }

    var amountLabels = {
      gross: 'nilai pesanan',
      fee: 'potongan',
      payout: 'dana dicairkan'
    };

    ['gross', 'fee', 'payout'].forEach(function (key) {
      if (input[key] === undefined || input[key] === null || input[key] === '') return;
      var number = Number(input[key]);
      if (!Number.isFinite(number)) {
        errors.push(amountLabels[key] + ' harus angka');
      } else if (number < -1000000000000 || number > 1000000000000) {
        errors.push(amountLabels[key] + ' di luar batas yang wajar');
      } else if (key !== 'payout' && number < 0) {
        errors.push(amountLabels[key] + ' tidak boleh negatif');
      }
    });

    var buyer = typeof input.buyer === 'string' ? input.buyer.trim() : '';
    if (buyer.length > 100) {
      errors.push('nama pembeli maksimal 100 karakter');
    } else if (/[\r\n]/.test(buyer)) {
      errors.push('nama pembeli tidak boleh berisi baris baru');
    }

    var source = typeof input.source === 'string' ? input.source.trim() : '';
    if (source.length > 120) {
      errors.push('nama file maksimal 120 karakter');
    }

    return errors;
  }

  function createOrder(input, options) {
    var errors = validateOrder(input);
    if (errors.length > 0) {
      var error = new Error(errors.join('; '));
      error.name = 'ValidationError';
      error.details = errors;
      throw error;
    }

    var nowMs = options && Number.isFinite(options.now) ? options.now : Date.now();
    var providedId = input.id && String(input.id).trim();
    var identifier = providedId ||
      'order-' + Math.random().toString(36).slice(2, 10);
    var orderDate = input.orderDate ? parseDateValue(input.orderDate) : '';
    var rawStatus = typeof input.status === 'string' ? input.status.trim() : '';

    return {
      id: identifier,
      orderId: input.orderId.trim(),
      channel: normalizeChannel(input.channel),
      orderDate: orderDate || '',
      status: normalizeStatus(rawStatus),
      rawStatus: rawStatus,
      gross: Math.round(Number(input.gross) || 0),
      fee: Math.round(Number(input.fee) || 0),
      payout: Math.round(Number(input.payout) || 0),
      buyer: typeof input.buyer === 'string' ? input.buyer.trim() : '',
      source: typeof input.source === 'string' ? input.source.trim() : '',
      createdAt: new Date(nowMs).toISOString()
    };
  }

  function importCsv(text, options) {
    var settings = options || {};
    var inspection = inspectCsv(text);

    if (inspection.error) {
      return {
        orders: [],
        errors: [{ line: 0, message: inspection.error }],
        headers: inspection.headers,
        mapping: inspection.mapping,
        headerLine: inspection.headerLine,
        rowCount: inspection.rowCount,
        delimiter: inspection.delimiter
      };
    }

    var mapping = {};
    FIELD_DEFINITIONS.forEach(function (definition) {
      var raw = settings.mapping && settings.mapping[definition.key] !== undefined
        ? settings.mapping[definition.key]
        : inspection.mapping[definition.key];
      mapping[definition.key] = validIndex(raw, inspection.headers.length)
        ? Number(raw)
        : -1;
    });

    var problems = mappingProblems(mapping);
    if (problems.length > 0) {
      return {
        orders: [],
        errors: problems.map(function (message) {
          return { line: 0, message: message };
        }),
        headers: inspection.headers,
        mapping: mapping,
        headerLine: inspection.headerLine,
        rowCount: inspection.rowCount,
        delimiter: inspection.delimiter
      };
    }

    var fallbackChannel = settings.channel && normalizeKey(settings.channel) !== 'auto'
      ? normalizeChannel(settings.channel)
      : null;
    var nowMs = Number.isFinite(settings.now) ? settings.now : Date.now();
    var orders = [];
    var errors = [];

    inspection.rows.forEach(function (row, index) {
      var line = inspection.headerLine + index + 1;

      var empty = row.every(function (value) {
        return String(value).trim() === '';
      });
      if (empty) return;

      var orderId = getCell(row, mapping.orderId);
      if (!orderId) {
        errors.push({ line: line, message: 'ID pesanan kosong' });
        return;
      }

      var amountCells = ['gross', 'fee', 'payout'].map(function (key) {
        return mapping[key] >= 0 ? getCell(row, mapping[key]) : '';
      });
      if (amountCells.every(function (value) { return value === ''; })) {
        errors.push({
          line: line,
          message: 'nilai, potongan, dan dana dicairkan semuanya kosong'
        });
        return;
      }

      var amounts = {};
      var amountError = null;
      var amountLabels = {
        gross: 'nilai pesanan',
        fee: 'potongan',
        payout: 'dana dicairkan'
      };
      ['gross', 'fee', 'payout'].forEach(function (key) {
        if (mapping[key] < 0 || amountError) return;
        var cell = getCell(row, mapping[key]);
        if (cell === '') {
          amounts[key] = 0;
          return;
        }
        var parsed = parseAmount(cell);
        if (!Number.isFinite(parsed)) {
          amountError = 'kolom ' + amountLabels[key] + ' bukan angka: ' + cell;
          return;
        }
        amounts[key] = parsed;
      });
      if (amountError) {
        errors.push({ line: line, message: amountError });
        return;
      }

      var dateCell = mapping.orderDate >= 0 ? getCell(row, mapping.orderDate) : '';
      if (dateCell && !parseDateValue(dateCell)) {
        errors.push({ line: line, message: 'tanggal tidak dikenali: ' + dateCell });
        return;
      }

      var channelCell = mapping.channel >= 0 ? getCell(row, mapping.channel) : '';
      var channel = 'lainnya';
      if (channelCell) {
        channel = matchChannel(channelCell) || 'lainnya';
      } else if (fallbackChannel) {
        channel = fallbackChannel;
      }

      try {
        orders.push(createOrder({
          orderId: orderId,
          channel: channel,
          orderDate: dateCell,
          status: mapping.status >= 0 ? getCell(row, mapping.status) : '',
          gross: amounts.gross || 0,
          fee: amounts.fee || 0,
          payout: amounts.payout || 0,
          buyer: mapping.buyer >= 0 ? getCell(row, mapping.buyer) : '',
          source: String(settings.source || '').slice(0, 120)
        }, { now: nowMs }));
      } catch (error) {
        var message = error.details ? error.details.join('; ') : error.message;
        errors.push({ line: line, message: message });
      }
    });

    return {
      orders: orders,
      errors: errors,
      headers: inspection.headers,
      mapping: mapping,
      headerLine: inspection.headerLine,
      rowCount: inspection.rowCount,
      delimiter: inspection.delimiter
    };
  }

  function orderKey(order) {
    return normalizeChannel(order.channel) + '|' +
      String(order.orderId || '').trim().toLowerCase();
  }

  function mergeOrders(existing, incoming) {
    var merged = Array.isArray(existing) ? existing.slice() : [];
    var seen = {};
    var duplicates = [];

    merged.forEach(function (order) {
      seen[orderKey(order)] = true;
    });

    (Array.isArray(incoming) ? incoming : []).forEach(function (order) {
      var key = orderKey(order);
      if (seen[key]) {
        duplicates.push({ orderId: order.orderId, channel: normalizeChannel(order.channel) });
        return;
      }
      seen[key] = true;
      merged.push(order);
    });

    return {
      orders: merged,
      added: merged.length - (Array.isArray(existing) ? existing.length : 0),
      duplicates: duplicates
    };
  }

  function evaluateOrder(order, settingsInput) {
    var settings = normalizeSettings(settingsInput);
    var status = order.status || normalizeStatus(order.rawStatus);
    var gross = Number(order.gross) || 0;
    var fee = Number(order.fee) || 0;
    var payout = Number(order.payout) || 0;

    var expected = null;
    if (status === 'completed' || status === 'unknown') {
      expected = gross - fee;
    } else if (status === 'cancelled' || status === 'returned') {
      expected = 0;
    }

    var variance = expected === null ? 0 : payout - expected;
    var reason;

    if (payout < 0) {
      reason = 'saldo_negatif';
    } else if (status === 'pending') {
      reason = 'pending';
    } else if (status === 'cancelled') {
      reason = variance > settings.tolerance ? 'lebih_bayar' : 'batal';
    } else if (status === 'returned') {
      reason = variance > settings.tolerance ? 'lebih_bayar' : 'retur';
    } else if (status === 'completed' && payout === 0 && gross > 0) {
      reason = 'belum_cair';
    } else if (variance > settings.tolerance) {
      reason = 'lebih_bayar';
    } else if (variance < -settings.tolerance) {
      reason = 'kurang_bayar';
    } else {
      reason = 'cocok';
    }

    var flagged = ['belum_cair', 'kurang_bayar', 'lebih_bayar', 'saldo_negatif']
      .indexOf(reason) >= 0;

    return {
      id: order.id,
      orderId: order.orderId,
      channel: normalizeChannel(order.channel),
      channelLabel: CHANNEL_LABELS[normalizeChannel(order.channel)],
      orderDate: order.orderDate || '',
      status: status,
      statusLabel: STATUS_LABELS[status],
      rawStatus: order.rawStatus || '',
      gross: gross,
      fee: fee,
      payout: payout,
      buyer: order.buyer || '',
      source: order.source || '',
      expectedPayout: expected,
      variance: variance,
      reason: reason,
      reasonLabel: REASON_LABELS[reason],
      flagged: flagged
    };
  }

  function evaluateOrders(orders, settingsInput) {
    var settings = normalizeSettings(settingsInput);
    var list = [];
    var invalid = 0;

    (Array.isArray(orders) ? orders : []).forEach(function (order) {
      if (validateOrder(order).length > 0) {
        invalid += 1;
        return;
      }
      list.push(evaluateOrder(order, settings));
    });

    list.sort(function (left, right) {
      if (left.orderDate && right.orderDate && left.orderDate !== right.orderDate) {
        return left.orderDate < right.orderDate ? 1 : -1;
      }
      if (left.orderDate && !right.orderDate) return -1;
      if (!left.orderDate && right.orderDate) return 1;
      return left.orderId.localeCompare(right.orderId);
    });

    var summary = {
      totalOrders: list.length,
      invalid: invalid,
      completedCount: 0,
      cancelledCount: 0,
      returnedCount: 0,
      pendingCount: 0,
      unknownCount: 0,
      grossTotal: 0,
      feeTotal: 0,
      payoutTotal: 0,
      completedGross: 0,
      completedFee: 0,
      completedPayout: 0,
      expectedPayoutTotal: 0,
      varianceTotal: 0,
      attentionCount: 0,
      mismatchCount: 0,
      mismatchAmount: 0,
      shortfallCount: 0,
      shortfallAmount: 0,
      overpayCount: 0,
      overpayAmount: 0,
      missingPayoutCount: 0,
      negativePayoutCount: 0,
      feeOnCancelled: 0,
      feeOnReturned: 0,
      effectiveFeeRate: 0,
      dateFrom: null,
      dateTo: null,
      channels: {
        shopee: { orders: 0, gross: 0, fee: 0, payout: 0, variance: 0, attention: 0 },
        tiktok: { orders: 0, gross: 0, fee: 0, payout: 0, variance: 0, attention: 0 },
        tokopedia: { orders: 0, gross: 0, fee: 0, payout: 0, variance: 0, attention: 0 },
        lainnya: { orders: 0, gross: 0, fee: 0, payout: 0, variance: 0, attention: 0 }
      }
    };

    list.forEach(function (item) {
      summary.grossTotal += item.gross;
      summary.feeTotal += item.fee;
      summary.payoutTotal += item.payout;

      if (item.status === 'completed') {
        summary.completedCount += 1;
        summary.completedGross += item.gross;
        summary.completedFee += item.fee;
        summary.completedPayout += item.payout;
      } else if (item.status === 'cancelled') {
        summary.cancelledCount += 1;
        summary.feeOnCancelled += item.fee;
      } else if (item.status === 'returned') {
        summary.returnedCount += 1;
        summary.feeOnReturned += item.fee;
      } else if (item.status === 'pending') {
        summary.pendingCount += 1;
      } else {
        summary.unknownCount += 1;
      }

      if (item.expectedPayout !== null) {
        summary.expectedPayoutTotal += item.expectedPayout;
        summary.varianceTotal += item.variance;
      }

      if (item.flagged) {
        summary.attentionCount += 1;
        summary.mismatchAmount += Math.abs(item.variance);
        if (item.variance < 0) {
          summary.shortfallCount += 1;
          summary.shortfallAmount += -item.variance;
        } else if (item.variance > 0) {
          summary.overpayCount += 1;
          summary.overpayAmount += item.variance;
        }
      }

      if (item.reason === 'belum_cair') summary.missingPayoutCount += 1;
      if (item.payout < 0) summary.negativePayoutCount += 1;

      if (item.orderDate) {
        if (summary.dateFrom === null || item.orderDate < summary.dateFrom) {
          summary.dateFrom = item.orderDate;
        }
        if (summary.dateTo === null || item.orderDate > summary.dateTo) {
          summary.dateTo = item.orderDate;
        }
      }

      var bucket = summary.channels[item.channel] || summary.channels.lainnya;
      bucket.orders += 1;
      bucket.gross += item.gross;
      bucket.fee += item.fee;
      bucket.payout += item.payout;
      bucket.variance += item.expectedPayout === null ? 0 : item.variance;
      if (item.flagged) bucket.attention += 1;
    });

    summary.mismatchCount = summary.attentionCount;

    if (summary.grossTotal > 0) {
      summary.effectiveFeeRate = Math.round(
        (summary.feeTotal / summary.grossTotal) * 1000
      ) / 10;
    }

    return {
      orders: list,
      summary: summary,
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

  function toCsv(orders, settingsInput) {
    var evaluation = evaluateOrders(orders, settingsInput);
    var lines = [
      'kanal,pesanan,tanggal,status,nilai,potongan,dicairkan,selisih,perhatian,alasan'
    ];

    evaluation.orders.forEach(function (item) {
      lines.push([
        csvCell(item.channel),
        csvCell(item.orderId),
        csvCell(item.orderDate),
        csvCell(item.status),
        String(item.gross),
        String(item.fee),
        String(item.payout),
        String(item.variance),
        item.flagged ? '1' : '0',
        csvCell(item.reason)
      ].join(','));
    });

    return lines.join('\n');
  }

  function buildSampleOrders(nowInput) {
    var nowMs = resolveNow(nowInput);
    var specs = [
      {
        orderId: 'SHP-2026-1001',
        channel: 'shopee',
        orderDate: dateKeyFromOffset(nowMs, -1),
        status: 'Selesai',
        gross: 250000,
        fee: 32500,
        payout: 217500,
        buyer: 'Rina Putri'
      },
      {
        orderId: 'SHP-2026-1002',
        channel: 'shopee',
        orderDate: dateKeyFromOffset(nowMs, -2),
        status: 'Selesai',
        gross: 180000,
        fee: 23400,
        payout: 150000,
        buyer: 'Budi Santoso'
      },
      {
        orderId: 'TTS-2026-2001',
        channel: 'tiktok',
        orderDate: dateKeyFromOffset(nowMs, -3),
        status: 'Selesai',
        gross: 320000,
        fee: 41600,
        payout: 278400,
        buyer: 'Sari Dewi'
      },
      {
        orderId: 'TTS-2026-2002',
        channel: 'tiktok',
        orderDate: dateKeyFromOffset(nowMs, -4),
        status: 'Retur',
        gross: 150000,
        fee: 19500,
        payout: 0,
        buyer: 'Andi Pratama'
      },
      {
        orderId: 'TPD-2026-3001',
        channel: 'tokopedia',
        orderDate: dateKeyFromOffset(nowMs, -5),
        status: 'Selesai',
        gross: 275000,
        fee: 19250,
        payout: 0,
        buyer: 'Maya Sari'
      },
      {
        orderId: 'TPD-2026-3002',
        channel: 'tokopedia',
        orderDate: dateKeyFromOffset(nowMs, -6),
        status: 'Batal',
        gross: 90000,
        fee: 0,
        payout: 0,
        buyer: 'Dedi Kurniawan'
      },
      {
        orderId: 'SHP-2026-1003',
        channel: 'shopee',
        orderDate: dateKeyFromOffset(nowMs, -7),
        status: 'Diproses',
        gross: 120000,
        fee: 15600,
        payout: 0,
        buyer: 'Nina Lestari'
      }
    ];

    return specs.map(function (spec) {
      return createOrder(spec, { now: nowMs, source: 'Contoh' });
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

  function formatVariance(value) {
    var number = Number(value);
    if (!Number.isFinite(number) || number === 0) return 'Rp 0';
    if (number > 0) return '+Rp ' + formatNumber(Math.round(number));
    return '-Rp ' + formatNumber(Math.abs(Math.round(number)));
  }

  function formatPercent(value, digits) {
    var number = Number(value);
    if (!Number.isFinite(number)) return '0%';
    var places = digits === undefined ? 1 : digits;
    return number.toFixed(places).replace('.', ',') + '%';
  }

  function formatDate(value) {
    var key = parseDateValue(value);
    if (!key) return '-';
    var parts = key.split('-');
    return Number(parts[2]) + ' ' + MONTHS[Number(parts[1]) - 1] + ' ' + parts[0];
  }

  return {
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    STATUS_LABELS: STATUS_LABELS,
    CHANNEL_LABELS: CHANNEL_LABELS,
    CHANNEL_ALIASES: CHANNEL_ALIASES,
    REASON_LABELS: REASON_LABELS,
    FIELD_DEFINITIONS: FIELD_DEFINITIONS,
    normalizeSettings: normalizeSettings,
    normalizeKey: normalizeKey,
    parseDateValue: parseDateValue,
    parseAmount: parseAmount,
    detectDelimiter: detectDelimiter,
    parseCsv: parseCsv,
    detectMapping: detectMapping,
    mappingProblems: mappingProblems,
    inspectCsv: inspectCsv,
    normalizeStatus: normalizeStatus,
    normalizeChannel: normalizeChannel,
    matchChannel: matchChannel,
    validateOrder: validateOrder,
    createOrder: createOrder,
    importCsv: importCsv,
    mergeOrders: mergeOrders,
    evaluateOrder: evaluateOrder,
    evaluateOrders: evaluateOrders,
    toCsv: toCsv,
    buildSampleOrders: buildSampleOrders,
    formatNumber: formatNumber,
    formatRupiah: formatRupiah,
    formatVariance: formatVariance,
    formatPercent: formatPercent,
    formatDate: formatDate
  };
});
