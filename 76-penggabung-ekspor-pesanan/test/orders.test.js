const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const lib = require('../lib/orders.js');

const NOW = new Date(2026, 11, 9, 12, 0, 0).getTime();

function dateKey(offsetDays) {
  const base = new Date(Date.UTC(2026, 11, 9));
  base.setUTCDate(base.getUTCDate() + offsetDays);
  return base.toISOString().slice(0, 10);
}

function order(overrides) {
  return lib.createOrder(Object.assign({
    orderId: 'SHP-TEST',
    channel: 'shopee',
    orderDate: '2026-12-01',
    status: 'Selesai',
    gross: 100000,
    fee: 10000,
    payout: 90000,
    buyer: 'Toko Uji'
  }, overrides || {}));
}

test('parseAmount membaca rupiah, ribuan, desimal, dan nilai negatif', function () {
  assert.equal(lib.parseAmount('Rp 250.000'), 250000);
  assert.equal(lib.parseAmount('1.250.000'), 1250000);
  assert.equal(lib.parseAmount('Rp 5.250.000,00'), 5250000);
  assert.equal(lib.parseAmount('12,5'), 12.5);
  assert.equal(lib.parseAmount('1,250.00'), 1250);
  assert.equal(lib.parseAmount('(Rp 1.000)'), -1000);
  assert.equal(lib.parseAmount('Rp 1.000,-'), 1000);
  assert.equal(lib.parseAmount('-2.500'), -2500);
  assert.equal(lib.parseAmount(1500), 1500);
  assert.ok(Number.isNaN(lib.parseAmount('')));
  assert.ok(Number.isNaN(lib.parseAmount('seratus ribu')));
});

test('parseDateValue menerima format tanggal yang umum dipakai ekspor', function () {
  assert.equal(lib.parseDateValue('2026-12-01'), '2026-12-01');
  assert.equal(lib.parseDateValue('2026-12-01T10:30:00+07:00'), '2026-12-01');
  assert.equal(lib.parseDateValue('01/12/2026'), '2026-12-01');
  assert.equal(lib.parseDateValue('01/12/2026 10:30'), '2026-12-01');
  assert.equal(lib.parseDateValue('01-12-2026'), '2026-12-01');
  assert.equal(lib.parseDateValue('2026/12/01'), '2026-12-01');
  assert.equal(lib.parseDateValue('1 Des 2026'), '2026-12-01');
  assert.equal(lib.parseDateValue('27 November 2026'), '2026-11-27');
  assert.equal(lib.parseDateValue('2026-02-30'), null);
  assert.equal(lib.parseDateValue('2026-13-01'), null);
  assert.equal(lib.parseDateValue(''), null);
});

test('parseCsv menangani kutip, koma di dalam sel, baris baru, BOM, dan pemisah', function () {
  const comma = lib.parseCsv('\uFEFFa,b\n"x,y",z\n"baris\nbaru",2\n');
  assert.equal(comma.delimiter, ',');
  assert.equal(comma.rows.length, 3);
  assert.equal(comma.rows[0][0], 'a');
  assert.equal(comma.rows[1][0], 'x,y');
  assert.equal(comma.rows[1][1], 'z');
  assert.equal(comma.rows[2][0], 'baris\nbaru');

  const escaped = lib.parseCsv('a,b\n"x""y",z');
  assert.equal(escaped.rows[1][0], 'x"y');
  assert.equal(escaped.rows[1][1], 'z');

  const semicolon = lib.parseCsv('a;b;c\n1;2;3');
  assert.equal(semicolon.delimiter, ';');
  assert.equal(semicolon.rows[1][2], '3');

  const tab = lib.parseCsv('a\tb\n1\t2');
  assert.equal(tab.delimiter, '\t');
  assert.equal(tab.rows[1][1], '2');

  assert.equal(lib.parseCsv('').rows.length, 0);
});

test('inspectCsv menemukan baris header dan memetakan kolom umum', function () {
  const csv = [
    'Laporan Pesanan',
    'No. Pesanan,Tanggal Pesanan,Status Pesanan,Total Penjualan (Rp),Biaya Layanan,' +
      'Total Penghasilan (Rp),Pembeli',
    'SHP-1,2026-12-01,Selesai,250000,32500,217500,Rina'
  ].join('\n');

  const inspection = lib.inspectCsv(csv);
  assert.equal(inspection.error, null);
  assert.equal(inspection.headerLine, 2);
  assert.equal(inspection.rowCount, 1);
  assert.equal(inspection.mapping.orderId, 0);
  assert.equal(inspection.mapping.orderDate, 1);
  assert.equal(inspection.mapping.status, 2);
  assert.equal(inspection.mapping.gross, 3);
  assert.equal(inspection.mapping.fee, 4);
  assert.equal(inspection.mapping.payout, 5);
  assert.equal(inspection.mapping.buyer, 6);
  assert.deepEqual(inspection.problems, []);
});

test('importCsv membaca rupiah, status, kanal cadangan, dan melaporkan baris rusak', function () {
  const csv = [
    'Laporan Pesanan',
    'No. Pesanan,Tanggal Pesanan,Status Pesanan,Total Penjualan,Biaya Layanan,' +
      'Total Penghasilan,Pembeli',
    'SHP-1,2026-12-01,Selesai,"Rp 250.000","Rp 32.500","Rp 217.500",Rina',
    '"SHP,2",02/12/2026,Batal,"Rp 180.000","Rp 23.400","Rp 0",Budi',
    'SHP-3,2026-13-01,Selesai,100000,10000,90000,Tanggal Salah'
  ].join('\n');

  const result = lib.importCsv(csv, { channel: 'shopee', source: 'shopee.csv' });
  assert.equal(result.orders.length, 2);
  assert.equal(result.errors.length, 1);
  assert.equal(result.errors[0].line, 5);
  assert.match(result.errors[0].message, /tanggal/);

  assert.equal(result.orders[0].orderId, 'SHP-1');
  assert.equal(result.orders[0].channel, 'shopee');
  assert.equal(result.orders[0].status, 'completed');
  assert.equal(result.orders[0].gross, 250000);
  assert.equal(result.orders[0].fee, 32500);
  assert.equal(result.orders[0].payout, 217500);
  assert.equal(result.orders[0].buyer, 'Rina');
  assert.equal(result.orders[0].source, 'shopee.csv');

  assert.equal(result.orders[1].orderId, 'SHP,2');
  assert.equal(result.orders[1].status, 'cancelled');
  assert.equal(result.orders[1].gross, 180000);
  assert.equal(result.orders[1].orderDate, '2026-12-02');
});

test('importCsv mendukung pemisah titik koma dan pemetaan manual', function () {
  const semicolon = lib.importCsv([
    'order_id;order_date;order_status;order_amount;commission;payout',
    'TTS-1;2026-12-03;completed;320000;41600;278400',
    'TTS-2;2026-12-04;returned;150.000;19.500;0'
  ].join('\n'), { channel: 'tiktok' });

  assert.equal(semicolon.errors.length, 0);
  assert.equal(semicolon.orders.length, 2);
  assert.equal(semicolon.orders[0].channel, 'tiktok');
  assert.equal(semicolon.orders[0].gross, 320000);
  assert.equal(semicolon.orders[1].status, 'returned');
  assert.equal(semicolon.orders[1].gross, 150000);
  assert.equal(semicolon.orders[1].fee, 19500);

  const manual = lib.importCsv([
    'A,B,C,D,E',
    'X-1,2026-12-01,Selesai,100000,90000'
  ].join('\n'), {
    channel: 'tokopedia',
    mapping: { orderId: 0, orderDate: 1, status: 2, gross: 3, fee: -1, payout: 4 }
  });

  assert.equal(manual.errors.length, 0);
  assert.equal(manual.orders.length, 1);
  assert.equal(manual.orders[0].gross, 100000);
  assert.equal(manual.orders[0].fee, 0);
  assert.equal(manual.orders[0].payout, 90000);

  const incomplete = lib.importCsv('A,B\nX-1,100000', {
    mapping: { orderId: 0, gross: -1, fee: -1, payout: -1 }
  });
  assert.equal(incomplete.orders.length, 0);
  assert.match(incomplete.errors[0].message, /minimal satu kolom/);
});

test('mergeOrders membuang duplikat berdasarkan kanal dan ID pesanan', function () {
  const existing = [order({ id: 'a', orderId: 'SHP-1', channel: 'shopee' })];
  const incoming = [
    order({ id: 'b', orderId: 'SHP-1', channel: 'shopee' }),
    order({ id: 'c', orderId: 'SHP-1', channel: 'tiktok' }),
    order({ id: 'd', orderId: 'SHP-2', channel: 'shopee' })
  ];

  const merged = lib.mergeOrders(existing, incoming);
  assert.equal(merged.added, 2);
  assert.equal(merged.orders.length, 3);
  assert.equal(merged.duplicates.length, 1);
  assert.equal(merged.duplicates[0].orderId, 'SHP-1');
  assert.equal(merged.duplicates[0].channel, 'shopee');

  const none = lib.mergeOrders([], []);
  assert.equal(none.added, 0);
  assert.deepEqual(none.duplicates, []);
});

test('evaluateOrder membedakan cocok, kurang, lebih, dan status khusus', function () {
  const exact = lib.evaluateOrder(order({ payout: 90000 }), lib.DEFAULT_SETTINGS);
  assert.equal(exact.variance, 0);
  assert.equal(exact.reason, 'cocok');
  assert.equal(exact.flagged, false);

  const short = lib.evaluateOrder(order({ payout: 85000 }), lib.DEFAULT_SETTINGS);
  assert.equal(short.variance, -5000);
  assert.equal(short.reason, 'kurang_bayar');
  assert.equal(short.flagged, true);

  const over = lib.evaluateOrder(order({ payout: 95000 }), lib.DEFAULT_SETTINGS);
  assert.equal(over.variance, 5000);
  assert.equal(over.reason, 'lebih_bayar');
  assert.equal(over.flagged, true);

  const boundary = lib.evaluateOrder(order({ payout: 89000 }), lib.DEFAULT_SETTINGS);
  assert.equal(boundary.variance, -1000);
  assert.equal(boundary.reason, 'cocok');

  const missing = lib.evaluateOrder(order({ payout: 0 }), lib.DEFAULT_SETTINGS);
  assert.equal(missing.reason, 'belum_cair');
  assert.equal(missing.flagged, true);

  const returned = lib.evaluateOrder(
    order({ status: 'Retur', gross: 150000, fee: 10000, payout: 0 }),
    lib.DEFAULT_SETTINGS
  );
  assert.equal(returned.reason, 'retur');
  assert.equal(returned.expectedPayout, 0);
  assert.equal(returned.flagged, false);

  const negative = lib.evaluateOrder(
    order({ status: 'Retur', payout: -5000 }),
    lib.DEFAULT_SETTINGS
  );
  assert.equal(negative.reason, 'saldo_negatif');
  assert.equal(negative.flagged, true);

  const returnedPaid = lib.evaluateOrder(
    order({ status: 'Retur', payout: 5000 }),
    lib.DEFAULT_SETTINGS
  );
  assert.equal(returnedPaid.reason, 'lebih_bayar');
  assert.equal(returnedPaid.flagged, true);

  const cancelled = lib.evaluateOrder(
    order({ status: 'Batal', gross: 50000, fee: 0, payout: 0 }),
    lib.DEFAULT_SETTINGS
  );
  assert.equal(cancelled.reason, 'batal');
  assert.equal(cancelled.expectedPayout, 0);

  const pending = lib.evaluateOrder(
    order({ status: 'Diproses', payout: 0 }),
    lib.DEFAULT_SETTINGS
  );
  assert.equal(pending.reason, 'pending');
  assert.equal(pending.expectedPayout, null);
  assert.equal(pending.variance, 0);
});

test('evaluateOrders meringkas tujuh contoh pesanan dengan angka pasti', function () {
  const result = lib.evaluateOrders(
    lib.buildSampleOrders(NOW),
    lib.DEFAULT_SETTINGS
  );
  const summary = result.summary;

  assert.deepEqual(result.orders.map(function (item) {
    return item.orderId;
  }), [
    'SHP-2026-1001',
    'SHP-2026-1002',
    'TTS-2026-2001',
    'TTS-2026-2002',
    'TPD-2026-3001',
    'TPD-2026-3002',
    'SHP-2026-1003'
  ]);

  assert.equal(result.orders[1].reason, 'kurang_bayar');
  assert.equal(result.orders[4].reason, 'belum_cair');
  assert.equal(result.orders[5].reason, 'batal');
  assert.equal(result.orders[6].reason, 'pending');

  assert.equal(summary.totalOrders, 7);
  assert.equal(summary.invalid, 0);
  assert.equal(summary.completedCount, 4);
  assert.equal(summary.cancelledCount, 1);
  assert.equal(summary.returnedCount, 1);
  assert.equal(summary.pendingCount, 1);
  assert.equal(summary.grossTotal, 1385000);
  assert.equal(summary.feeTotal, 151850);
  assert.equal(summary.payoutTotal, 645900);
  assert.equal(summary.completedGross, 1025000);
  assert.equal(summary.completedFee, 116750);
  assert.equal(summary.completedPayout, 645900);
  assert.equal(summary.expectedPayoutTotal, 908250);
  assert.equal(summary.varianceTotal, -262350);
  assert.equal(summary.attentionCount, 2);
  assert.equal(summary.mismatchCount, 2);
  assert.equal(summary.mismatchAmount, 262350);
  assert.equal(summary.shortfallCount, 2);
  assert.equal(summary.shortfallAmount, 262350);
  assert.equal(summary.overpayCount, 0);
  assert.equal(summary.missingPayoutCount, 1);
  assert.equal(summary.negativePayoutCount, 0);
  assert.equal(summary.feeOnCancelled, 0);
  assert.equal(summary.feeOnReturned, 19500);
  assert.equal(summary.effectiveFeeRate, 11);
  assert.equal(summary.dateFrom, dateKey(-7));
  assert.equal(summary.dateTo, dateKey(-1));

  assert.equal(summary.channels.shopee.orders, 3);
  assert.equal(summary.channels.shopee.gross, 550000);
  assert.equal(summary.channels.shopee.variance, -6600);
  assert.equal(summary.channels.shopee.attention, 1);
  assert.equal(summary.channels.tiktok.orders, 2);
  assert.equal(summary.channels.tiktok.attention, 0);
  assert.equal(summary.channels.tokopedia.orders, 2);
  assert.equal(summary.channels.tokopedia.variance, -255750);
  assert.equal(summary.channels.tokopedia.attention, 1);
});

test('evaluateOrders menangani daftar kosong dan data rusak', function () {
  const empty = lib.evaluateOrders([], lib.DEFAULT_SETTINGS);
  assert.equal(empty.summary.totalOrders, 0);
  assert.equal(empty.summary.mismatchAmount, 0);
  assert.equal(empty.summary.dateFrom, null);
  assert.equal(empty.summary.dateTo, null);

  const mixed = lib.evaluateOrders([
    { orderId: '', gross: 1000 },
    order({ id: 'ok', orderId: 'OK-1' })
  ], lib.DEFAULT_SETTINGS);
  assert.equal(mixed.summary.totalOrders, 1);
  assert.equal(mixed.summary.invalid, 1);
  assert.equal(mixed.orders[0].orderId, 'OK-1');
});

test('toCsv menulis header, kode status, dan mengutip nilai berbahaya', function () {
  const csv = lib.toCsv([
    order({
      orderId: 'SHP,"A"',
      gross: 100000,
      fee: 10000,
      payout: 90000
    })
  ], lib.DEFAULT_SETTINGS);

  const lines = csv.split('\n');
  assert.equal(
    lines[0],
    'kanal,pesanan,tanggal,status,nilai,potongan,dicairkan,selisih,perhatian,alasan'
  );
  assert.ok(lines[1].startsWith('shopee,"SHP,""A"""'));
  assert.ok(lines[1].includes(',completed,100000,10000,90000,0,0,cocok'));
});

test('validasi menolak pesanan tanpa ID, tanggal salah, dan angka negatif', function () {
  const errors = lib.validateOrder({
    orderId: '',
    orderDate: '2026-13-01',
    gross: -1,
    fee: -2,
    payout: 'bukan angka',
    buyer: 'A\nB',
    source: 'x'.repeat(121)
  });

  assert.ok(errors.length >= 6);
  assert.ok(errors.some(function (message) { return /ID pesanan/.test(message); }));
  assert.ok(errors.some(function (message) { return /tanggal/.test(message); }));
  assert.ok(errors.some(function (message) { return /nilai pesanan/.test(message); }));
  assert.ok(errors.some(function (message) { return /dana dicairkan/.test(message); }));
  assert.ok(errors.some(function (message) { return /pembeli/.test(message); }));

  assert.deepEqual(lib.validateOrder(order()), []);
  assert.throws(function () {
    lib.createOrder({ orderId: '', gross: 1 });
  }, function (error) {
    return error.name === 'ValidationError' && error.details.length > 0;
  });
});

test('normalizeSettings membatasi toleransi dan memakai nilai default', function () {
  assert.equal(lib.normalizeSettings(null).tolerance, 1000);
  assert.equal(lib.normalizeSettings({ tolerance: -5 }).tolerance, 0);
  assert.equal(lib.normalizeSettings({ tolerance: 999999999999 }).tolerance, 1000000000);
  assert.equal(lib.normalizeSettings({ tolerance: '2500.6' }).tolerance, 2501);
  assert.equal(lib.normalizeSettings({ tolerance: 'abc' }).tolerance, 1000);
});

test('format angka, rupiah, selisih, persen, dan tanggal', function () {
  assert.equal(lib.formatNumber(1385000), '1.385.000');
  assert.equal(lib.formatNumber(11.05, 1), '11,1');
  assert.equal(lib.formatRupiah(1250000), 'Rp 1.250.000');
  assert.equal(lib.formatRupiah(-6600), '-Rp 6.600');
  assert.equal(lib.formatVariance(5000), '+Rp 5.000');
  assert.equal(lib.formatVariance(-5000), '-Rp 5.000');
  assert.equal(lib.formatVariance(0), 'Rp 0');
  assert.equal(lib.formatPercent(10.96), '11,0%');
  assert.equal(lib.formatDate('2026-12-01'), '1 Des 2026');
  assert.equal(lib.formatDate(''), '-');
  assert.equal(lib.normalizeStatus('Dibatalkan'), 'cancelled');
  assert.equal(lib.normalizeStatus('Dikembalikan'), 'returned');
  assert.equal(lib.normalizeStatus('Selesai'), 'completed');
  assert.equal(lib.normalizeStatus('Menunggu Pembayaran'), 'pending');
  assert.equal(lib.normalizeStatus('Entah'), 'unknown');
  assert.equal(lib.normalizeChannel('TikTok Shop'), 'tiktok');
  assert.equal(lib.normalizeChannel('Tokped'), 'tokopedia');
  assert.equal(lib.normalizeChannel('Shopee Indonesia'), 'shopee');
  assert.equal(lib.normalizeChannel('Lazada'), 'lainnya');
});

test('manifest adalah Manifest V3 dengan permission storage saja', function () {
  const root = path.join(__dirname, '..');
  const manifest = JSON.parse(
    fs.readFileSync(path.join(root, 'manifest.json'), 'utf8')
  );

  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.name, 'Penggabung Ekspor Pesanan');
  assert.deepEqual(manifest.permissions, ['storage']);
  assert.equal(manifest.background.service_worker, 'background.js');
  assert.equal(manifest.action.default_popup, 'popup/popup.html');
});

test('file tool tidak memuat em dash atau en dash', function () {
  const root = path.join(__dirname, '..');
  const files = [
    'manifest.json',
    'background.js',
    'lib/orders.js',
    'popup/popup.html',
    'popup/theme.js',
    'popup/popup.js',
    'README.md'
  ];

  files.forEach(function (file) {
    const content = fs.readFileSync(path.join(root, file), 'utf8');
    assert.equal(content.includes('\u2014'), false, file + ' memuat em dash');
    assert.equal(content.includes('\u2013'), false, file + ' memuat en dash');
  });
});
