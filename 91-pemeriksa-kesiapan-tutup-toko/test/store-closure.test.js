const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const lib = require('../lib/store-closure.js');

function baseInput(overrides) {
  return Object.assign({
    closeDate: '2026-12-24',
    reopenDate: '2026-12-31',
    ordersPerDay: 25,
    avgOrderValue: 150000,
    grossMarginPct: 25,
    packagingCostPerOrder: 2500,
    dailySavedCost: 150000,
    preorderPct: 10
  }, overrides || {});
}

function checklistWith(value) {
  const result = {};
  lib.CHECKLIST_ITEMS.forEach(function (item) {
    result[item.id] = value;
  });
  return result;
}

function checklistExcept(predicate) {
  const result = checklistWith(true);
  lib.CHECKLIST_ITEMS.forEach(function (item) {
    if (predicate(item)) result[item.id] = false;
  });
  return result;
}

test('utilitas tanggal memvalidasi format, kabisat, dan penambahan hari', function () {
  assert.equal(lib.isValidDateKey('2026-12-20'), true);
  assert.equal(lib.isValidDateKey('2024-02-29'), true);
  assert.equal(lib.isValidDateKey('2026-02-29'), false);
  assert.equal(lib.isValidDateKey('2026-13-01'), false);
  assert.equal(lib.isValidDateKey('20-12-2026'), false);
  assert.equal(lib.isValidDateKey(null), false);

  assert.equal(lib.addDays('2026-12-30', 7), '2027-01-06');
  assert.equal(lib.addDays('2026-01-01', -1), '2025-12-31');
  assert.equal(lib.addDays('salah', 2), '');
  assert.equal(lib.daysBetween('2026-12-30', '2027-01-06'), 7);
  assert.equal(lib.daysBetween('2026-12-30', 'salah'), null);
  assert.equal(lib.formatDateLabel('2026-12-30'), '30 Des 2026');
  assert.equal(lib.formatDateLabel('2027-01-06'), '6 Jan 2027');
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

test('validateInput menolak tanggal, rentang, dan angka yang salah', function () {
  assert.deepEqual(lib.validateInput(baseInput()), []);
  assert.deepEqual(
    lib.validateInput(baseInput({ ordersPerDay: '25', grossMarginPct: '25,5' })),
    []
  );

  const missing = lib.validateInput(baseInput({ closeDate: '', reopenDate: '' }));
  assert.equal(missing.length, 2);

  const reversed = lib.validateInput(baseInput({ reopenDate: '2026-12-24' }));
  assert.equal(reversed.length, 1);
  assert.match(reversed[0], /setelah tanggal tutup/);

  const tooLong = lib.validateInput(baseInput({ reopenDate: '2027-12-31' }));
  assert.equal(tooLong.length, 1);
  assert.match(tooLong[0], /120 hari/);

  const badNumbers = lib.validateInput(baseInput({
    ordersPerDay: -1,
    avgOrderValue: 'abc',
    grossMarginPct: 101,
    packagingCostPerOrder: -5,
    dailySavedCost: 2000000000,
    preorderPct: 120
  }));
  assert.equal(badNumbers.length, 6);
  assert.equal(lib.validateInput(null).length, 1);
});

test('normalizeInput dan normalizeState membersihkan data tersimpan', function () {
  const normalized = lib.normalizeInput({
    closeDate: '2026-12-24',
    reopenDate: 'salah',
    ordersPerDay: 99999,
    avgOrderValue: -500,
    grossMarginPct: '30',
    dailySavedCost: 'tidak valid'
  });

  assert.equal(normalized.closeDate, '2026-12-24');
  assert.equal(normalized.reopenDate, '');
  assert.equal(normalized.ordersPerDay, 10000);
  assert.equal(normalized.avgOrderValue, 0);
  assert.equal(normalized.grossMarginPct, 30);
  assert.equal(normalized.dailySavedCost, 150000);

  const state = lib.normalizeState({
    input: { closeDate: '2026-12-24', reopenDate: '2026-12-31' },
    checklist: { pending_orders: true, vacation_mode: 'ya' }
  });
  assert.equal(state.checklist.pending_orders, true);
  assert.equal(state.checklist.vacation_mode, false);
  assert.equal(Object.keys(state.checklist).length, 12);

  const initial = lib.buildInitialState();
  assert.equal(initial.input.closeDate, '');
  assert.equal(initial.input.ordersPerDay, 25);
  assert.equal(initial.checklist.pending_orders, false);
});

test('contoh bawaan memakai tanggal relatif dan nilai yang dapat diulang', function () {
  const sample = lib.buildSampleState('2026-12-20');
  assert.equal(sample.input.closeDate, '2026-12-30');
  assert.equal(sample.input.reopenDate, '2027-01-06');
  assert.equal(sample.input.ordersPerDay, 25);
  assert.equal(sample.input.preorderPct, 10);
  assert.equal(sample.checklist.pending_orders, true);
  assert.equal(sample.checklist.buyer_notice, false);
  assert.equal(sample.checklist.payout_schedule, false);

  const fromDate = lib.buildSampleState(new Date(2026, 11, 20));
  assert.equal(fromDate.input.closeDate, '2026-12-30');
});

test('analyzeClosure pada contoh menghasilkan skor dan ekonomi yang pasti', function () {
  const sample = lib.buildSampleState('2026-12-20');
  const report = lib.analyzeClosure(sample.input, sample.checklist);

  assert.equal(report.closedDays, 7);
  assert.equal(report.score, 71);
  assert.equal(report.status, 'perbaikan');
  assert.equal(report.statusLabel, 'Perlu perbaikan');
  assert.equal(report.earnedWeight, 17);
  assert.equal(report.totalWeight, 24);
  assert.equal(report.criticalMissing, 1);
  assert.deepEqual(report.counts, { critical: 1, important: 1, optional: 2 });
  assert.equal(report.completedCount, 8);
  assert.equal(report.checklist.length, 12);

  const economics = report.economics;
  assert.equal(economics.contributionPerOrder, 35000);
  assert.equal(economics.totalPotentialOrders, 175);
  assert.equal(economics.retainedOrders, 17.5);
  assert.equal(economics.lostOrders, 157.5);
  assert.equal(economics.lostContribution, 5512500);
  assert.equal(economics.savedCost, 1050000);
  assert.equal(economics.netImpact, -4462500);
  assert.equal(economics.recoveryOrders, 128);
  assert.equal(economics.recoveryDays, 6);
  assert.equal(economics.lowMargin, false);
});

test('status mengikuti ambang skor dan item kritis yang belum selesai', function () {
  const input = baseInput();

  const allDone = lib.analyzeClosure(input, checklistWith(true));
  assert.equal(allDone.score, 100);
  assert.equal(allDone.status, 'siap');

  const criticalAndImportant = lib.analyzeClosure(
    input,
    checklistExcept(function (item) { return item.severity === 'optional'; })
  );
  assert.equal(criticalAndImportant.score, 83);
  assert.equal(criticalAndImportant.status, 'perbaikan');

  const plusOneOptional = lib.analyzeClosure(
    input,
    checklistExcept(function (item) {
      return item.severity === 'optional' && item.id !== 'reopen_stock';
    })
  );
  assert.equal(plusOneOptional.score, 88);
  assert.equal(plusOneOptional.status, 'siap');

  const oneCriticalMissing = lib.analyzeClosure(
    input,
    checklistExcept(function (item) { return item.id === 'buyer_notice'; })
  );
  assert.equal(oneCriticalMissing.score, 88);
  assert.equal(oneCriticalMissing.criticalMissing, 1);
  assert.equal(oneCriticalMissing.status, 'perbaikan');

  const twoCriticalMissing = lib.analyzeClosure(
    input,
    checklistExcept(function (item) {
      return item.id === 'buyer_notice' || item.id === 'ad_pause';
    })
  );
  assert.equal(twoCriticalMissing.score, 75);
  assert.equal(twoCriticalMissing.criticalMissing, 2);
  assert.equal(twoCriticalMissing.status, 'berisiko');

  const criticalOnly = lib.analyzeClosure(
    input,
    checklistExcept(function (item) { return item.severity !== 'critical'; })
  );
  assert.equal(criticalOnly.score, 50);
  assert.equal(criticalOnly.criticalMissing, 0);
  assert.equal(criticalOnly.status, 'berisiko');

  const noneDone = lib.analyzeClosure(input, checklistWith(false));
  assert.equal(noneDone.score, 0);
  assert.equal(noneDone.status, 'berisiko');
});

test('pre-order penuh menghilangkan pesanan hilang dan kerugian', function () {
  const report = lib.analyzeClosure(
    baseInput({ preorderPct: 100 }),
    checklistWith(true)
  );

  assert.equal(report.economics.retainedOrders, 175);
  assert.equal(report.economics.lostOrders, 0);
  assert.equal(report.economics.lostContribution, 0);
  assert.equal(report.economics.netImpact, 1050000);
  assert.equal(report.economics.recoveryOrders, 0);
  assert.equal(report.economics.recoveryDays, 0);
});

test('margin tipis memberi tanda lowMargin dan tidak menghitung pemulihan', function () {
  const report = lib.analyzeClosure(
    baseInput({
      avgOrderValue: 100000,
      grossMarginPct: 2,
      packagingCostPerOrder: 3000,
      ordersPerDay: 10,
      preorderPct: 0
    }),
    checklistWith(true)
  );

  assert.equal(report.economics.contributionPerOrder, -1000);
  assert.equal(report.economics.lowMargin, true);
  assert.equal(report.economics.lostOrders, 70);
  assert.equal(report.economics.lostContribution, -70000);
  assert.equal(report.economics.netImpact, 1120000);
  assert.equal(report.economics.recoveryOrders, 0);
  assert.equal(report.economics.recoveryDays, 0);
});

test('volume nol tetap aman dan tidak membagi dengan nol', function () {
  const report = lib.analyzeClosure(
    baseInput({ ordersPerDay: 0, dailySavedCost: 50000 }),
    checklistWith(true)
  );

  assert.equal(report.economics.lostOrders, 0);
  assert.equal(report.economics.savedCost, 350000);
  assert.equal(report.economics.netImpact, 350000);
  assert.equal(report.economics.recoveryDays, 0);
  assert.equal(report.timeline.length, 5);
});

test('buildTimeline membuat lima langkah dengan tanggal yang benar', function () {
  const timeline = lib.buildTimeline('2026-12-30', '2027-01-06');
  assert.equal(timeline.length, 5);
  assert.deepEqual(timeline.map(function (entry) { return entry.code; }), [
    'H-7', 'H-3', 'H-1', 'Hari H', 'Buka'
  ]);
  assert.deepEqual(timeline.map(function (entry) { return entry.date; }), [
    '2026-12-23',
    '2026-12-27',
    '2026-12-29',
    '2026-12-30',
    '2027-01-06'
  ]);
  assert.equal(timeline[0].dateLabel, '23 Des 2026');
  assert.equal(timeline[4].dateLabel, '6 Jan 2027');
  assert.deepEqual(lib.buildTimeline('', '2027-01-06'), []);
  assert.deepEqual(lib.buildTimeline('2026-12-30', '2026-12-30'), []);
});

test('analyzeClosure melempar pesan validasi untuk input tidak valid', function () {
  assert.throws(
    function () {
      lib.analyzeClosure(baseInput({ reopenDate: '2026-12-01' }), {});
    },
    /setelah tanggal tutup/
  );
});

test('toCsv mengekspor ringkasan, checklist, jadwal, dan mengutip sel', function () {
  const sample = lib.buildSampleState('2026-12-20');
  const report = lib.analyzeClosure(sample.input, sample.checklist);
  const csv = lib.toCsv(report);
  const lines = csv.split('\n');

  assert.equal(lines[0], 'bagian,item,nilai,catatan');
  assert.equal(lines.length, 1 + 9 + 12 + 5);
  assert.ok(csv.includes('Ringkasan,Skor kesiapan,71/100,Perlu perbaikan'));
  assert.ok(csv.includes('Ringkasan,Dampak bersih,-Rp 4.462.500,Tutup toko menambah kerugian'));
  assert.ok(csv.includes('Checklist,Pesanan berjalan diselesaikan,Selesai,Kritis'));
  assert.ok(csv.includes('Jadwal,H-7,2026-12-23'));
  assert.equal(csv.includes('\u2014'), false);
  assert.equal(csv.includes('\u2013'), false);

  const quoted = lib.toCsv({
    score: 1,
    statusLabel: 'Uji',
    closedDays: 1,
    closeDateLabel: '1 Jan 2026',
    reopenDateLabel: '2 Jan 2026',
    economics: {
      contributionPerOrder: 0,
      lostOrders: 0,
      lostContribution: 0,
      savedCost: 0,
      netImpact: 0,
      recoveryOrders: 0,
      recoveryDays: 0,
      lowMargin: false
    },
    checklist: [{
      label: 'Uji, "kutip"',
      checked: false,
      severityLabel: 'Kritis',
      note: 'catatan, "kutip"'
    }],
    timeline: []
  });
  assert.ok(quoted.includes('"Uji, ""kutip"""'));
  assert.equal(lib.toCsv(null), 'bagian,item,nilai,catatan');
});

test('manifest adalah Manifest V3 dengan permission storage saja', function () {
  const root = path.join(__dirname, '..');
  const manifest = JSON.parse(
    fs.readFileSync(path.join(root, 'manifest.json'), 'utf8')
  );

  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.name, 'Pemeriksa Kesiapan Tutup Toko');
  assert.equal(manifest.version, '1.0.0');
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
    'lib/store-closure.js',
    'popup/popup.html',
    'popup/theme.js',
    'popup/popup.js',
    'test/store-closure.test.js',
    'README.md'
  ];

  files.forEach(function (file) {
    const content = fs.readFileSync(path.join(root, file), 'utf8');
    assert.equal(content.includes('\u2014'), false, file + ' memuat em dash');
    assert.equal(content.includes('\u2013'), false, file + ' memuat en dash');
    assert.equal(/https?:\/\/[^"'\s]+\.js/.test(content), false, file + ' memuat remote script');
  });

  const popup = fs.readFileSync(path.join(root, 'popup/popup.html'), 'utf8');
  const scripts = popup.match(/<script[^>]+src="([^"]+)"/g) || [];
  assert.equal(scripts.length, 3);
  scripts.forEach(function (tag) {
    assert.equal(tag.includes('http'), false);
  });

  const jsFiles = ['background.js', 'lib/store-closure.js', 'popup/theme.js', 'popup/popup.js'];
  jsFiles.forEach(function (file) {
    const content = fs.readFileSync(path.join(root, file), 'utf8');
    assert.equal(/\beval\s*\(/.test(content), false, file + ' memakai eval');
    assert.equal(/new\s+Function\s*\(/.test(content), false, file + ' memakai new Function');
  });
});
