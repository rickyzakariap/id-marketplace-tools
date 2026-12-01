const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const lib = require('../lib/receivables.js');

const NOW = new Date(2026, 10, 27, 12, 0, 0).getTime();

function dateKey(offsetDays) {
  const base = new Date(Date.UTC(2026, 10, 27));
  base.setUTCDate(base.getUTCDate() + offsetDays);
  return base.toISOString().slice(0, 10);
}

function invoice(overrides) {
  return Object.assign({
    id: 'invoice-test',
    invoiceNumber: 'INV-1',
    buyer: 'Toko Uji',
    issueDate: dateKey(-30),
    termDays: 30,
    amount: 1000000,
    paidAmount: 0,
    createdAt: new Date(NOW).toISOString()
  }, overrides || {});
}

test('parseDateOnly, addDaysToKey, dan daysBetween memakai tanggal kalender', function () {
  assert.equal(lib.parseDateOnly('2026-11-27').key, '2026-11-27');
  assert.equal(lib.parseDateOnly('2026-02-30'), null);
  assert.equal(lib.parseDateOnly('27-11-2026'), null);
  assert.equal(lib.parseDateOnly(''), null);

  assert.equal(lib.addDaysToKey('2026-11-27', 5), '2026-12-02');
  assert.equal(lib.addDaysToKey('2026-12-31', 1), '2027-01-01');
  assert.equal(lib.addDaysToKey('2026-11-27', 0), '2026-11-27');
  assert.equal(lib.addDaysToKey('2026-13-01', 1), null);

  assert.equal(lib.daysBetween(dateKey(0), NOW), 0);
  assert.equal(lib.daysBetween(dateKey(1), NOW), 1);
  assert.equal(lib.daysBetween(dateKey(-1), NOW), -1);
  assert.ok(Number.isNaN(lib.daysBetween('2026-13-01', NOW)));
});

test('validateInvoice menolak seluruh input yang tidak lengkap', function () {
  const errors = lib.validateInvoice({
    invoiceNumber: '',
    buyer: '',
    issueDate: '2026-13-01',
    termDays: -1,
    amount: 0,
    paidAmount: 2000000
  });

  assert.equal(errors.length, 6);
  assert.deepEqual(lib.validateInvoice(invoice()), []);

  const newline = lib.validateInvoice(invoice({
    invoiceNumber: 'INV\n1',
    buyer: 'Toko\nUji'
  }));
  assert.equal(newline.length, 2);
});

test('createInvoice menormalkan field dan memakai id yang diberikan', function () {
  const created = lib.createInvoice({
    id: 'fixed-id',
    invoiceNumber: '  INV-9  ',
    buyer: '  Toko Uji  ',
    issueDate: '2026-11-01',
    termDays: '30',
    amount: '1500000.6',
    paidAmount: '500000.4'
  }, { now: NOW });

  assert.equal(created.id, 'fixed-id');
  assert.equal(created.invoiceNumber, 'INV-9');
  assert.equal(created.buyer, 'Toko Uji');
  assert.equal(created.issueDate, '2026-11-01');
  assert.equal(created.termDays, 30);
  assert.equal(created.amount, 1500001);
  assert.equal(created.paidAmount, 500000);
  assert.equal(created.createdAt, new Date(NOW).toISOString());

  const withoutPaid = lib.createInvoice(invoice({ paidAmount: undefined }));
  assert.equal(withoutPaid.paidAmount, 0);
});

test('createInvoice melempar ValidationError dengan daftar masalah', function () {
  assert.throws(function () {
    lib.createInvoice({ invoiceNumber: '', buyer: '', amount: 0 });
  }, function (error) {
    return error.name === 'ValidationError' && error.details.length > 0;
  });
});

test('evaluateInvoice memakai batas jatuh tempo dan terlambat yang tepat', function () {
  const dueToday = lib.evaluateInvoice(
    invoice({ issueDate: dateKey(-14), termDays: 14 }),
    lib.DEFAULT_SETTINGS,
    NOW
  );
  assert.equal(dueToday.dueDate, dateKey(0));
  assert.equal(dueToday.daysUntilDue, 0);
  assert.equal(dueToday.daysOverdue, 0);
  assert.equal(dueToday.status, 'dueSoon');
  assert.equal(dueToday.bucket, 'current');

  const tomorrow = lib.evaluateInvoice(
    invoice({ issueDate: dateKey(-13), termDays: 14 }),
    lib.DEFAULT_SETTINGS,
    NOW
  );
  assert.equal(tomorrow.daysUntilDue, 1);
  assert.equal(tomorrow.status, 'dueSoon');

  const yesterday = lib.evaluateInvoice(
    invoice({ issueDate: dateKey(-15), termDays: 14 }),
    lib.DEFAULT_SETTINGS,
    NOW
  );
  assert.equal(yesterday.daysUntilDue, -1);
  assert.equal(yesterday.daysOverdue, 1);
  assert.equal(yesterday.status, 'overdue');
  assert.equal(yesterday.bucket, 'd1_30');

  const paid = lib.evaluateInvoice(
    invoice({ paidAmount: 1000000, issueDate: dateKey(-60) }),
    lib.DEFAULT_SETTINGS,
    NOW
  );
  assert.equal(paid.outstanding, 0);
  assert.equal(paid.status, 'paid');
  assert.equal(paid.bucket, 'paid');
  assert.equal(paid.provisionRate, 0);
  assert.equal(paid.provisionAmount, 0);

  const later = lib.evaluateInvoice(
    invoice({ issueDate: dateKey(0), termDays: 30 }),
    lib.DEFAULT_SETTINGS,
    NOW
  );
  assert.equal(later.daysUntilDue, 30);
  assert.equal(later.status, 'current');
});

test('evaluateInvoice mengelompokkan umur piutang dan penyisihan', function () {
  function evaluateAt(daysOverdue) {
    return lib.evaluateInvoice(
      invoice({ issueDate: dateKey(-daysOverdue), termDays: 0 }),
      lib.DEFAULT_SETTINGS,
      NOW
    );
  }

  assert.equal(evaluateAt(30).bucket, 'd1_30');
  assert.equal(evaluateAt(30).provisionAmount, 50000);
  assert.equal(evaluateAt(31).bucket, 'd31_60');
  assert.equal(evaluateAt(31).provisionAmount, 150000);
  assert.equal(evaluateAt(60).bucket, 'd31_60');
  assert.equal(evaluateAt(61).bucket, 'd61_90');
  assert.equal(evaluateAt(61).provisionAmount, 300000);
  assert.equal(evaluateAt(90).bucket, 'd61_90');
  assert.equal(evaluateAt(91).bucket, 'd90_plus');
  assert.equal(evaluateAt(91).provisionAmount, 600000);
});

test('evaluateInvoices meringkas piutang dan mengurutkan yang terlambat dulu', function () {
  const result = lib.evaluateInvoices(
    lib.buildSampleInvoices(NOW),
    lib.DEFAULT_SETTINGS,
    NOW
  );
  const summary = result.summary;

  assert.deepEqual(result.invoices.map(function (item) {
    return item.invoiceNumber;
  }), [
    'INV-2026-001',
    'INV-2026-002',
    'INV-2026-003',
    'INV-2026-004',
    'INV-2026-005'
  ]);

  assert.equal(summary.totalInvoices, 5);
  assert.equal(summary.paidCount, 1);
  assert.equal(summary.unpaidCount, 4);
  assert.equal(summary.totalBilled, 17900000);
  assert.equal(summary.totalPaid, 4000000);
  assert.equal(summary.totalOutstanding, 13900000);
  assert.equal(summary.overdueCount, 3);
  assert.equal(summary.overdueAmount, 11500000);
  assert.equal(summary.dueSoonCount, 1);
  assert.equal(summary.dueSoonAmount, 2400000);
  assert.equal(summary.currentCount, 0);
  assert.equal(summary.provisionAmount, 2199000);
  assert.equal(summary.provisionRate, 15.8);
  assert.equal(summary.weightedAgeDays, 69);
  assert.equal(summary.oldestOverdueDays, 90);
  assert.equal(summary.expectedInflow7, 2400000);
  assert.equal(summary.expectedInflow30, 2400000);
  assert.equal(summary.creditSales30, 4200000);
  assert.equal(summary.dsoDays, 99.3);
  assert.equal(summary.nextDueDate, dateKey(5));
  assert.equal(summary.buckets.current.amount, 2400000);
  assert.equal(summary.buckets.d1_30.amount, 1500000);
  assert.equal(summary.buckets.d31_60.amount, 6000000);
  assert.equal(summary.buckets.d61_90.amount, 4000000);
  assert.equal(summary.buckets.d90_plus.amount, 0);
});

test('evaluateInvoices menangani daftar kosong dan data rusak', function () {
  const empty = lib.evaluateInvoices([], lib.DEFAULT_SETTINGS, NOW);
  assert.equal(empty.summary.totalInvoices, 0);
  assert.equal(empty.summary.totalOutstanding, 0);
  assert.equal(empty.summary.weightedAgeDays, null);
  assert.equal(empty.summary.dsoDays, null);
  assert.equal(empty.summary.nextDueDate, null);
  assert.equal(empty.summary.provisionRate, 0);

  const mixed = lib.evaluateInvoices([
    invoice({ invoiceNumber: '' }),
    invoice({ id: 'ok', invoiceNumber: 'OK-1' })
  ], lib.DEFAULT_SETTINGS, NOW);

  assert.equal(mixed.summary.totalInvoices, 1);
  assert.equal(mixed.summary.invalid, 1);
  assert.equal(mixed.invoices[0].invoiceNumber, 'OK-1');
});

test('parseInvoicesCsv membaca header, kutip, rupiah, dan kolom dibayar kosong', function () {
  const csv = [
    'faktur,pembeli,tanggal,termin_hari,jumlah,dibayar',
    'INV-1,Selai Kurma,2026-11-01,30,18000,0',
    '"INV,2",Madu Hutan,2026-11-02,14,"Rp 42.000","Rp 10.000"',
    'INV-3,Kopi Arabika,2026-11-03,0,9000,'
  ].join('\n');

  const result = lib.parseInvoicesCsv(csv);
  assert.equal(result.errors.length, 0);
  assert.equal(result.invoices.length, 3);
  assert.equal(result.invoices[0].invoiceNumber, 'INV-1');
  assert.equal(result.invoices[0].issueDate, '2026-11-01');
  assert.equal(result.invoices[1].invoiceNumber, 'INV,2');
  assert.equal(result.invoices[1].amount, 42000);
  assert.equal(result.invoices[1].paidAmount, 10000);
  assert.equal(result.invoices[2].paidAmount, 0);
});

test('parseInvoicesCsv menerima CSV tanpa header dan melaporkan baris salah', function () {
  const withoutHeader = lib.parseInvoicesCsv(
    'INV-4,Produk,2026-11-04,7,15000,5000'
  );
  assert.equal(withoutHeader.invoices.length, 1);
  assert.equal(withoutHeader.invoices[0].termDays, 7);

  const broken = lib.parseInvoicesCsv([
    'faktur,pembeli,tanggal,termin_hari,jumlah,dibayar',
    'INV-5,Produk,2026-11-05,7,15000,0,extra',
    'INV-6,Produk,2026-13-01,7,15000,0',
    'INV-7,Produk,2026-11-06,7,15000,20000'
  ].join('\n'));

  assert.equal(broken.invoices.length, 0);
  assert.deepEqual(broken.errors.map(function (item) {
    return item.line;
  }), [2, 3, 4]);
  assert.match(broken.errors[0].message, /tepat 6 kolom/);

  const empty = lib.parseInvoicesCsv('   ');
  assert.equal(empty.invoices.length, 0);
  assert.equal(empty.errors[0].line, 0);
});

test('toCsv memakai header lengkap dan mengutip nilai yang memuat koma', function () {
  const csv = lib.toCsv([
    invoice({
      invoiceNumber: 'INV,"A"',
      buyer: 'Toko, Besar',
      issueDate: dateKey(-40),
      termDays: 30
    })
  ], lib.DEFAULT_SETTINGS, NOW);

  const lines = csv.split('\n');
  assert.equal(
    lines[0],
    'faktur,pembeli,tanggal,jatuh_tempo,termin_hari,jumlah,dibayar,sisa,' +
    'hari_terlambat,status,umur_hari,kelompok_umur,penyisihan'
  );
  assert.ok(lines[1].startsWith('"INV,""A"""'));
  assert.ok(lines[1].includes('"Toko, Besar"'));
  assert.ok(lines[1].includes(',overdue,'));
  assert.ok(lines[1].endsWith(',d1_30,50000'));
});

test('buildSampleInvoices menghasilkan lima faktur dengan status berbeda', function () {
  const result = lib.evaluateInvoices(
    lib.buildSampleInvoices(NOW),
    lib.DEFAULT_SETTINGS,
    NOW
  );

  assert.deepEqual(result.invoices.map(function (item) {
    return item.status;
  }), ['overdue', 'overdue', 'overdue', 'dueSoon', 'paid']);

  assert.equal(result.invoices[0].buyer, 'Toko Sinar Jaya');
  assert.equal(result.invoices[0].dueDate, dateKey(-90));
  assert.equal(result.invoices[0].daysOverdue, 90);
  assert.equal(result.invoices[0].outstanding, 4000000);
  assert.equal(result.invoices[3].daysUntilDue, 5);
  assert.equal(result.invoices[4].outstanding, 0);
});

test('normalizeSettings membatasi ambang dan tarif penyisihan', function () {
  const tight = lib.normalizeSettings({
    storeName: '  Toko Maju  ',
    warnDays: -5,
    provisions: { current: -1, d1_30: 150 }
  });

  assert.equal(tight.storeName, 'Toko Maju');
  assert.equal(tight.warnDays, 0);
  assert.equal(tight.provisions.current, 0);
  assert.equal(tight.provisions.d1_30, 100);
  assert.equal(tight.provisions.d31_60, 15);

  const loose = lib.normalizeSettings({ warnDays: 999 });
  assert.equal(loose.warnDays, 365);
  assert.equal(loose.storeName, 'Toko Kami');

  const fallback = lib.normalizeSettings(null);
  assert.equal(fallback.warnDays, 7);
  assert.equal(fallback.provisions.d90_plus, 60);
});

test('format angka, rupiah, persen, tanggal, dan keterlambatan', function () {
  assert.equal(lib.formatNumber(13900000), '13.900.000');
  assert.equal(lib.formatNumber(13900000.5, 1), '13.900.000,5');
  assert.equal(lib.formatRupiah(1250000), 'Rp 1.250.000');
  assert.equal(lib.formatRupiah(0), 'Rp 0');
  assert.equal(lib.formatRupiah(-1000), '-Rp 1.000');
  assert.equal(lib.formatPercent(15.82), '15,8%');
  assert.equal(lib.formatPercent(60, 0), '60%');
  assert.equal(lib.formatDate('2026-12-02'), '2 Des 2026');
  assert.equal(lib.formatDaysOverdue(0), 'Jatuh tempo hari ini');
  assert.equal(lib.formatDaysOverdue(11), 'Terlambat 11 hari');
  assert.equal(lib.formatDaysOverdue(-1), 'Tidak terlambat');
  assert.equal(lib.parseRupiah('Rp 185.000'), 185000);
  assert.equal(lib.parseRupiah('1.250.000'), 1250000);
  assert.equal(lib.parseRupiah('12,5'), 12.5);
  assert.ok(Number.isNaN(lib.parseRupiah('')));
});

test('buildReminderLetter memuat rincian pembeli dan menolak tanpa tagihan', function () {
  const invoices = lib.buildSampleInvoices(NOW);
  const settings = lib.normalizeSettings({ storeName: 'Toko Maju Jaya' });
  const letter = lib.buildReminderLetter(invoices, 'Toko Sinar Jaya', settings, NOW);

  assert.match(letter, /Kepada Yth\./);
  assert.match(letter, /Toko Sinar Jaya/);
  assert.match(letter, /INV-2026-001/);
  assert.match(letter, /jatuh tempo 29 Agu 2026/);
  assert.match(letter, /terlambat 90 hari/);
  assert.match(letter, /Total sisa tagihan: Rp 4\.000\.000/);
  assert.match(letter, /Hormat kami,\nToko Maju Jaya/);

  assert.equal(lib.buildReminderLetter(invoices, 'Koperasi Sejahtera', settings, NOW), '');
  assert.equal(lib.buildReminderLetter(invoices, 'Toko Tidak Ada', settings, NOW), '');
  assert.equal(lib.buildReminderLetter(invoices, '', settings, NOW), '');
});

test('file tool tidak memuat em dash atau en dash', function () {
  const root = path.join(__dirname, '..');
  const files = [
    'manifest.json',
    'background.js',
    'lib/receivables.js',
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
