const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const lib = require('../lib/consignment.js');

function baseInput(overrides) {
  return Object.assign({
    partnerName: 'Kedai Uji',
    itemName: 'Barang Uji',
    dropDate: '2026-12-01',
    termDays: 14,
    unitsDropped: 10,
    consignmentPrice: 100000,
    commissionPct: 10,
    unitCost: 40000,
    unitsSold: 5,
    unitsReturned: 4,
    unitsDamaged: 1,
    cashReceived: 450000
  }, overrides || {});
}

function cocokInput(overrides) {
  return baseInput(Object.assign({
    unitsSold: 5,
    unitsReturned: 5,
    unitsDamaged: 0,
    cashReceived: 450000
  }, overrides || {}));
}

function shortfallInput(overrides) {
  return baseInput(Object.assign({
    unitsSold: 10,
    unitsReturned: 0,
    unitsDamaged: 0,
    cashReceived: 850000
  }, overrides || {}));
}

test('utilitas tanggal memvalidasi format, kabisat, dan penambahan hari', function () {
  assert.equal(lib.isValidDateKey('2026-12-01'), true);
  assert.equal(lib.isValidDateKey('2024-02-29'), true);
  assert.equal(lib.isValidDateKey('2026-02-29'), false);
  assert.equal(lib.isValidDateKey('2026-13-01'), false);
  assert.equal(lib.isValidDateKey('01-12-2026'), false);
  assert.equal(lib.isValidDateKey(null), false);

  assert.equal(lib.addDays('2026-12-01', 14), '2026-12-15');
  assert.equal(lib.addDays('2026-12-01', -24), '2026-11-07');
  assert.equal(lib.addDays('2026-01-01', -1), '2025-12-31');
  assert.equal(lib.addDays('salah', 2), '');
  assert.equal(lib.daysBetween('2026-12-01', '2026-12-25'), 24);
  assert.equal(lib.daysBetween('2026-12-15', '2026-12-01'), -14);
  assert.equal(lib.daysBetween('2026-12-01', 'salah'), null);
  assert.equal(lib.formatDateLabel('2026-12-01'), '1 Des 2026');
  assert.equal(lib.formatDateLabel('2026-12-15'), '15 Des 2026');
  assert.equal(lib.formatDateLabel(''), '-');
});

test('angka dan rupiah diformat dengan gaya Indonesia', function () {
  assert.equal(lib.toFiniteNumber('12,5'), 12.5);
  assert.equal(lib.toFiniteNumber(' 2500 '), 2500);
  assert.equal(Number.isNaN(lib.toFiniteNumber('')), true);
  assert.equal(Number.isNaN(lib.toFiniteNumber('abc')), true);
  assert.equal(lib.formatDecimal(17.5, 2), '17,5');
  assert.equal(lib.formatDecimal(1250, 0), '1.250');
  assert.equal(lib.formatDecimal(-0.5, 2), '-0,5');
  assert.equal(lib.formatRupiah(150000), 'Rp 150.000');
  assert.equal(lib.formatRupiah(-4462500), '-Rp 4.462.500');
  assert.equal(lib.formatRupiah(150000.4), 'Rp 150.000');
});

test('validateInput menolak tanggal, angka, dan kombinasi unit yang salah', function () {
  assert.deepEqual(lib.validateInput(baseInput()), []);
  assert.match(
    lib.validateInput(baseInput({ dropDate: '' })).join(' '),
    /Tanggal titip/
  );
  assert.match(
    lib.validateInput(baseInput({ dropDate: '2026-02-30' })).join(' '),
    /Tanggal titip/
  );
  assert.match(
    lib.validateInput(baseInput({ unitsSold: 2.5 })).join(' '),
    /Unit terjual harus berupa bilangan bulat/
  );
  assert.match(
    lib.validateInput(baseInput({ termDays: 181 })).join(' '),
    /Tempo setor/
  );
  assert.match(
    lib.validateInput(baseInput({ unitsDropped: 0 })).join(' '),
    /Jumlah dititipkan/
  );
  assert.match(
    lib.validateInput(baseInput({ consignmentPrice: 0 })).join(' '),
    /Harga titip per unit/
  );
  assert.match(
    lib.validateInput(baseInput({ commissionPct: 101 })).join(' '),
    /Komisi mitra/
  );
  assert.match(
    lib.validateInput(baseInput({ cashReceived: -1 })).join(' '),
    /Uang disetor/
  );
  assert.match(
    lib.validateInput(baseInput({
      unitsSold: 6,
      unitsReturned: 3,
      unitsDamaged: 2
    })).join(' '),
    /tidak boleh melebihi/
  );
  assert.deepEqual(lib.validateInput(null), ['Data konsinyasi tidak valid']);
});

test('normalizeInput memakai default, memotong input, dan membatasi rentang', function () {
  const defaults = lib.normalizeInput(null);
  assert.equal(defaults.dropDate, '');
  assert.equal(defaults.partnerName, '');
  assert.equal(defaults.termDays, 14);
  assert.equal(defaults.unitsDropped, 24);
  assert.equal(defaults.consignmentPrice, 45000);
  assert.equal(defaults.cashReceived, 500000);

  const clamped = lib.normalizeInput({
    partnerName: '  Toko   Maju  ',
    itemName: 'A'.repeat(90),
    termDays: '999',
    commissionPct: -5,
    unitsSold: 'abc'
  });
  assert.equal(clamped.partnerName, 'Toko Maju');
  assert.equal(clamped.itemName.length, 80);
  assert.equal(clamped.termDays, 180);
  assert.equal(clamped.commissionPct, 0);
  assert.equal(clamped.unitsSold, 15);

  const normalized = lib.normalizeState({ input: baseInput() });
  assert.equal(normalized.input.partnerName, 'Kedai Uji');
  assert.equal(normalized.input.unitsDropped, 10);
  assert.equal(lib.buildInitialState().input.dropDate, '');

  const sample = lib.buildSampleState('2026-12-25');
  assert.equal(sample.input.partnerName, 'Kedai Kopi Nusantara');
  assert.equal(sample.input.itemName, 'Sirup Gula Aren 500 ml');
  assert.equal(sample.input.dropDate, '2026-12-01');
  assert.equal(sample.input.termDays, 14);
});

test('analisis contoh bawaan menghasilkan selisih, stok, dan tempo yang tepat', function () {
  const sample = lib.buildSampleState('2026-12-25');
  const report = lib.analyzeConsignment(sample.input, '2026-12-25');

  assert.equal(report.asOfDate, '2026-12-25');
  assert.equal(report.dropDateLabel, '1 Des 2026');
  assert.equal(report.dueDate, '2026-12-15');
  assert.equal(report.dueDateLabel, '15 Des 2026');
  assert.equal(report.daysSinceDrop, 24);
  assert.equal(report.grossSales, 675000);
  assert.equal(report.commission, 135000);
  assert.equal(report.expectedProceeds, 540000);
  assert.equal(report.cashReceived, 500000);
  assert.equal(report.shortfall, 40000);
  assert.equal(report.accountedUnits, 23);
  assert.equal(report.unaccountedUnits, 1);
  assert.equal(report.accountedPct, 96);
  assert.equal(report.damageLoss, 25000);
  assert.equal(report.unaccountedLoss, 25000);
  assert.equal(report.totalExposure, 90000);
  assert.equal(report.overdueDays, 10);
  assert.equal(report.paymentStatus, 'Terlambat');
  assert.equal(report.status, 'kurang');
  assert.equal(report.statusLabel, 'Kurang setor');
  assert.equal(report.statusClass, 'ember');
  assert.equal(report.riskScore, 100);
  assert.equal(report.riskLevel, 'Bermasalah');
  assert.equal(report.highCount, 2);
  assert.equal(report.mediumCount, 2);
  assert.equal(report.findingCount, 4);
  assert.deepEqual(
    report.findings.map(function (finding) { return finding.code; }),
    ['shortfall', 'unaccounted', 'damaged', 'overdue']
  );
  assert.equal(report.actions.length, 5);
  assert.match(report.statusNote, /kurang menyetor Rp 40.000/);
  assert.match(report.statusNote, /lewat 10 hari/);
});

test('setoran cocok menutup kasus walau tanggal acuan sudah lewat tempo', function () {
  const report = lib.analyzeConsignment(
    cocokInput({ dropDate: '2026-10-01', termDays: 7 }),
    '2026-12-25'
  );

  assert.equal(report.shortfall, 0);
  assert.equal(report.unaccountedUnits, 0);
  assert.equal(report.accountedPct, 100);
  assert.equal(report.totalExposure, 0);
  assert.equal(report.status, 'cocok');
  assert.equal(report.statusLabel, 'Cocok');
  assert.equal(report.statusClass, 'ok');
  assert.equal(report.findings.length, 0);
  assert.equal(report.riskScore, 0);
  assert.equal(report.riskLevel, 'Aman');
  assert.equal(report.overdueDays, 0);
  assert.equal(report.paymentStatus, 'Selesai');
  assert.equal(report.actions.length, 2);
  assert.match(report.actions[0], /Setoran cocok/);
  assert.match(report.statusNote, /Setoran cocok dengan hak bersih Rp 450.000/);
});

test('kurang setor saja menghasilkan satu temuan tinggi dan risiko 40', function () {
  const report = lib.analyzeConsignment(shortfallInput(), '2026-12-10');

  assert.equal(report.grossSales, 1000000);
  assert.equal(report.commission, 100000);
  assert.equal(report.expectedProceeds, 900000);
  assert.equal(report.shortfall, 50000);
  assert.equal(report.totalExposure, 50000);
  assert.equal(report.status, 'kurang');
  assert.equal(report.overdueDays, 0);
  assert.equal(report.paymentStatus, 'Dalam tempo');
  assert.equal(report.findings.length, 1);
  assert.equal(report.findings[0].code, 'shortfall');
  assert.equal(report.findings[0].severity, 'high');
  assert.equal(report.riskScore, 40);
  assert.equal(report.riskLevel, 'Bermasalah');
  assert.equal(report.actions.length, 2);
  assert.match(report.actions[0], /tagih kekurangan Rp 50.000/);
});

test('lebih setor ditandai sebagai temuan sedang dan bukan kerugian', function () {
  const report = lib.analyzeConsignment(
    shortfallInput({ cashReceived: 920000 }),
    '2026-12-10'
  );

  assert.equal(report.shortfall, -20000);
  assert.equal(report.status, 'lebih');
  assert.equal(report.statusLabel, 'Lebih setor');
  assert.equal(report.statusClass, 'signal');
  assert.equal(report.totalExposure, 0);
  assert.equal(report.findings.length, 1);
  assert.equal(report.findings[0].code, 'surplus');
  assert.equal(report.findings[0].severity, 'medium');
  assert.equal(report.riskScore, 15);
  assert.equal(report.riskLevel, 'Perlu klarifikasi');
  assert.match(report.statusNote, /Setoran lebih Rp 20.000/);
  assert.match(report.actions[0], /Konfirmasi kelebihan setor Rp 20.000/);
});

test('unit belum jelas ditandai dan dibedakan dari kekurangan uang', function () {
  const stockOnly = lib.analyzeConsignment(
    baseInput({
      unitsSold: 6,
      unitsReturned: 3,
      unitsDamaged: 0,
      cashReceived: 540000
    }),
    '2026-12-10'
  );

  assert.equal(stockOnly.shortfall, 0);
  assert.equal(stockOnly.unaccountedUnits, 1);
  assert.equal(stockOnly.accountedPct, 90);
  assert.equal(stockOnly.unaccountedLoss, 40000);
  assert.equal(stockOnly.totalExposure, 40000);
  assert.equal(stockOnly.status, 'stok');
  assert.equal(stockOnly.statusLabel, 'Stok belum lengkap');
  assert.equal(stockOnly.findings.length, 1);
  assert.equal(stockOnly.findings[0].code, 'unaccounted');
  assert.equal(stockOnly.riskScore, 40);
  assert.match(stockOnly.statusNote, /Uang sudah cocok/);
  assert.match(stockOnly.actions[0], /mengembalikan 1 unit/);

  const both = lib.analyzeConsignment(
    baseInput({
      unitsSold: 6,
      unitsReturned: 2,
      unitsDamaged: 0,
      cashReceived: 500000
    }),
    '2026-12-10'
  );
  assert.equal(both.shortfall, 40000);
  assert.equal(both.unaccountedUnits, 2);
  assert.equal(both.totalExposure, 120000);
  assert.equal(both.status, 'kurang');
  assert.deepEqual(
    both.findings.map(function (finding) { return finding.code; }),
    ['shortfall', 'unaccounted']
  );
  assert.equal(both.riskScore, 80);
  assert.match(both.statusNote, /Masih ada 2 unit belum jelas/);
});

test('barang rusak saja menghasilkan status rusak dan klaim HPP', function () {
  const report = lib.analyzeConsignment(baseInput(), '2026-12-25');

  assert.equal(report.shortfall, 0);
  assert.equal(report.unaccountedUnits, 0);
  assert.equal(report.damageLoss, 40000);
  assert.equal(report.totalExposure, 40000);
  assert.equal(report.status, 'rusak');
  assert.equal(report.statusLabel, 'Barang rusak');
  assert.equal(report.statusClass, 'signal');
  assert.equal(report.overdueDays, 0);
  assert.equal(report.paymentStatus, 'Selesai');
  assert.equal(report.findings.length, 1);
  assert.equal(report.findings[0].code, 'damaged');
  assert.equal(report.riskScore, 15);
  assert.equal(report.riskLevel, 'Perlu klarifikasi');
  assert.match(report.statusNote, /1 unit rusak atau hilang senilai Rp 40.000/);
  assert.match(report.actions[0], /klaim 1 unit rusak/);
});

test('tempo setor membedakan dalam tempo, jatuh tempo, dan terlambat', function () {
  const within = lib.analyzeConsignment(shortfallInput(), '2026-12-10');
  assert.equal(within.daysSinceDrop, 9);
  assert.equal(within.overdueDays, 0);
  assert.equal(within.paymentStatus, 'Dalam tempo');
  assert.equal(within.findings.some(function (f) { return f.code === 'overdue'; }), false);

  const dueToday = lib.analyzeConsignment(shortfallInput(), '2026-12-15');
  assert.equal(dueToday.overdueDays, 0);
  assert.equal(dueToday.paymentStatus, 'Jatuh tempo');

  const late = lib.analyzeConsignment(shortfallInput(), '2026-12-25');
  assert.equal(late.daysSinceDrop, 24);
  assert.equal(late.overdueDays, 10);
  assert.equal(late.paymentStatus, 'Terlambat');
  assert.deepEqual(
    late.findings.map(function (finding) { return finding.code; }),
    ['shortfall', 'overdue']
  );
  assert.equal(late.riskScore, 55);
  assert.equal(late.riskLevel, 'Bermasalah');
  assert.match(late.actions[1], /Kirim pengingat tempo setor/);

  const sameDay = lib.analyzeConsignment(
    shortfallInput({ termDays: 0 }),
    '2026-12-01'
  );
  assert.equal(sameDay.overdueDays, 0);
  assert.equal(sameDay.paymentStatus, 'Jatuh tempo');

  assert.throws(
    function () {
      lib.analyzeConsignment(shortfallInput(), '2026-11-30');
    },
    /Tanggal titip tidak boleh setelah tanggal acuan/
  );
});

test('skor risiko dibatasi 100 dan analisis menolak input tidak valid', function () {
  const sample = lib.buildSampleState('2026-12-25');
  const report = lib.analyzeConsignment(sample.input, '2026-12-25');
  const rawScore = report.highCount * 40 + report.mediumCount * 15;
  assert.equal(rawScore, 110);
  assert.equal(report.riskScore, 100);

  const mediumOnly = lib.analyzeConsignment(baseInput(), '2026-12-25');
  assert.equal(mediumOnly.riskScore, 15);
  assert.equal(mediumOnly.riskLevel, 'Perlu klarifikasi');

  const clean = lib.analyzeConsignment(cocokInput(), '2026-12-10');
  assert.equal(clean.riskScore, 0);
  assert.equal(clean.riskLevel, 'Aman');

  assert.throws(
    function () {
      lib.analyzeConsignment(baseInput({ dropDate: '' }), '2026-12-25');
    },
    /Tanggal titip/
  );
  assert.throws(
    function () {
      lib.analyzeConsignment(
        baseInput({ unitsSold: 9, unitsReturned: 2, unitsDamaged: 0 }),
        '2026-12-25'
      );
    },
    /tidak boleh melebihi/
  );
});

test('toCsv mengekspor ringkasan, temuan, tindakan, dan mengutip sel', function () {
  const sample = lib.buildSampleState('2026-12-25');
  const report = lib.analyzeConsignment(sample.input, '2026-12-25');
  const csv = lib.toCsv(report);
  const lines = csv.split('\n');

  assert.equal(lines[0], 'bagian,item,nilai,catatan');
  assert.equal(lines.length, 1 + 9 + 4 + 5);
  assert.ok(csv.includes('Ringkasan,Status,Kurang setor,Bermasalah | skor risiko 100/100'));
  assert.ok(csv.includes('Ringkasan,Selisih setoran,Rp 40.000,Masih kurang bayar'));
  assert.ok(csv.includes(
    'Ringkasan,Hak bersih,Rp 540.000,Penjualan Rp 675.000 dikurangi komisi Rp 135.000'
  ));
  assert.ok(csv.includes(
    'Ringkasan,Unit belum jelas,1,"Terjual 15, kembali 7, rusak 1 dari 24"'
  ));
  assert.ok(csv.includes(
    'Ringkasan,Tempo setor,Terlambat,"Jatuh tempo 15 Des 2026, lewat 10 hari"'
  ));
  assert.ok(csv.includes(
    'Temuan,Kurang setor,Tinggi,Uang yang diterima kurang Rp 40.000 dari hak bersih Rp 540.000.'
  ));
  assert.ok(csv.includes(
    'Tindakan,Langkah 1,"Minta rincian penjualan dan bukti transfer'
  ));
  assert.equal(csv.includes('\u2014'), false);
  assert.equal(csv.includes('\u2013'), false);

  const quotedReport = lib.analyzeConsignment(
    cocokInput({
      partnerName: 'Toko "Maju", Jaya',
      itemName: 'Uji, "kutip"'
    }),
    '2026-12-10'
  );
  const quoted = lib.toCsv(quotedReport);
  assert.ok(quoted.includes('"Toko ""Maju"", Jaya","Uji, ""kutip"""'));
  assert.equal(lib.toCsv(null), 'bagian,item,nilai,catatan');
});

test('manifest adalah Manifest V3 dengan permission storage saja', function () {
  const root = path.join(__dirname, '..');
  const manifest = JSON.parse(
    fs.readFileSync(path.join(root, 'manifest.json'), 'utf8')
  );

  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.name, 'Pemeriksa Setoran Konsinyasi');
  assert.equal(manifest.version, '1.0.0');
  assert.ok(manifest.description.length > 20);
  assert.deepEqual(manifest.permissions, ['storage']);
  assert.equal(manifest.background.service_worker, 'background.js');
  assert.equal(manifest.action.default_popup, 'popup/popup.html');
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.content_scripts, undefined);
});

test('file extension lokal tanpa remote code dan tanpa em dash atau en dash', function () {
  const root = path.join(__dirname, '..');
  const files = [
    'manifest.json',
    'background.js',
    'lib/consignment.js',
    'popup/popup.html',
    'popup/theme.js',
    'popup/popup.js',
    'test/consignment.test.js',
    'README.md'
  ];

  files.forEach(function (file) {
    const content = fs.readFileSync(path.join(root, file), 'utf8');
    assert.equal(content.includes('\u2014'), false, file + ' memuat em dash');
    assert.equal(content.includes('\u2013'), false, file + ' memuat en dash');
    assert.equal(
      /https?:\/\/[^"'\s]+\.js/.test(content),
      false,
      file + ' memuat remote script'
    );
  });

  const popup = fs.readFileSync(path.join(root, 'popup/popup.html'), 'utf8');
  const scripts = popup.match(/<script[^>]+src="([^"]+)"/g) || [];
  assert.equal(scripts.length, 3);
  scripts.forEach(function (tag) {
    assert.equal(tag.includes('http'), false);
  });

  const jsFiles = [
    'background.js',
    'lib/consignment.js',
    'popup/theme.js',
    'popup/popup.js'
  ];
  jsFiles.forEach(function (file) {
    const content = fs.readFileSync(path.join(root, file), 'utf8');
    assert.equal(/\beval\s*\(/.test(content), false, file + ' memakai eval');
    assert.equal(
      /new\s+Function\s*\(/.test(content),
      false,
      file + ' memakai new Function'
    );
  });
});
