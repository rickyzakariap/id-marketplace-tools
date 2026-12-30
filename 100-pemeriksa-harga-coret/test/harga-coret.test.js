const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const lib = require('../lib/harga-coret.js');

function baseInput(overrides) {
  return Object.assign({
    productName: 'Produk Uji',
    normalPrice: 100000,
    lowestPrice30d: 95000,
    strikePrice: 95000,
    salePrice: 90000,
    feePct: 10,
    unitCost: 40000,
    targetMarginPct: 15
  }, overrides || {});
}

test('angka, rupiah, dan persen diformat dengan gaya Indonesia', function () {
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
  assert.equal(lib.formatPercent(7.75), '7,8%');
  assert.equal(lib.formatPercent(60.2), '60,2%');
});

test('validateInput menolak angka dan kombinasi harga yang salah', function () {
  assert.deepEqual(lib.validateInput(baseInput()), []);
  assert.match(lib.validateInput(baseInput({ normalPrice: 0 })).join(' '), /Harga normal/);
  assert.match(
    lib.validateInput(baseInput({ lowestPrice30d: -1 })).join(' '),
    /Harga terendah 30 hari/
  );
  assert.match(
    lib.validateInput(baseInput({ salePrice: 120000, strikePrice: 100000 })).join(' '),
    /tidak boleh melebihi harga coret/
  );
  assert.match(
    lib.validateInput(baseInput({ feePct: 90, targetMarginPct: 10 })).join(' '),
    /harus kurang dari 100%/
  );
  assert.match(
    lib.validateInput(baseInput({ targetMarginPct: 101 })).join(' '),
    /Target margin/
  );
  assert.match(
    lib.validateInput(baseInput({ unitCost: -5 })).join(' '),
    /HPP per unit/
  );
  assert.deepEqual(lib.validateInput(null), ['Data harga tidak valid']);
});

test('normalizeInput memakai default, memotong teks, dan membatasi rentang', function () {
  const defaults = lib.normalizeInput(null);
  assert.equal(defaults.productName, '');
  assert.equal(defaults.normalPrice, 149000);
  assert.equal(defaults.lowestPrice30d, 129000);
  assert.equal(defaults.strikePrice, 299000);
  assert.equal(defaults.salePrice, 119000);
  assert.equal(defaults.feePct, 8);
  assert.equal(defaults.unitCost, 65000);
  assert.equal(defaults.targetMarginPct, 15);

  const clamped = lib.normalizeInput({
    productName: '  Sepatu   Lari  ',
    normalPrice: '5000000000',
    feePct: -3,
    targetMarginPct: 150,
    salePrice: '300000',
    strikePrice: '200000'
  });
  assert.equal(clamped.productName, 'Sepatu Lari');
  assert.equal(clamped.normalPrice, 1000000000);
  assert.equal(clamped.feePct, 0);
  assert.equal(clamped.targetMarginPct, 99);
  assert.equal(clamped.salePrice, 200000);

  const longName = lib.normalizeInput({ productName: 'A'.repeat(100) });
  assert.equal(longName.productName.length, 80);

  const normalized = lib.normalizeState({ input: baseInput() });
  assert.equal(normalized.input.productName, 'Produk Uji');
  assert.equal(lib.buildInitialState().input.normalPrice, 149000);

  const sample = lib.buildSampleState();
  assert.equal(sample.input.productName, 'Sepatu Lari Kanvas');
  assert.equal(sample.input.normalPrice, 149000);
  assert.equal(sample.input.strikePrice, 299000);
});

test('contoh bawaan menghasilkan diskon jujur, margin, dan temuan yang tepat', function () {
  const sample = lib.buildSampleState();
  const report = lib.analyzeStrikethrough(sample.input);

  assert.equal(report.referencePrice, 129000);
  assert.equal(report.claimedDiscount, 180000);
  assert.equal(report.claimedDiscountPct, 60.2);
  assert.equal(report.honestDiscount, 10000);
  assert.equal(report.honestDiscountPct, 7.75);
  assert.equal(report.inflatedReference, 170000);
  assert.equal(report.inflationRatio, 2.32);
  assert.equal(report.netRevenue, 109480);
  assert.equal(report.netProfit, 44480);
  assert.equal(report.marginPct, 37.38);
  assert.equal(report.breakEvenPrice, 70653);
  assert.equal(report.targetPrice, 84416);
  assert.equal(report.recommendedStrikePrice, 129000);
  assert.equal(report.maxDiscountForTargetPct, 34.56);
  assert.equal(report.status, 'gelembung');
  assert.equal(report.statusLabel, 'Harga coret digelembungkan');
  assert.equal(report.statusClass, 'ember');
  assert.equal(report.riskScore, 55);
  assert.equal(report.riskLevel, 'Bermasalah');
  assert.equal(report.highCount, 1);
  assert.equal(report.mediumCount, 1);
  assert.equal(report.findingCount, 2);
  assert.deepEqual(
    report.findings.map(function (finding) { return finding.code; }),
    ['inflated', 'high-reference']
  );
  assert.equal(report.actions.length, 2);
  assert.match(report.statusNote, /melebihi harga normal Rp 149.000/);
  assert.match(report.actions[0], /Turunkan harga coret ke Rp 129.000/);
});

test('harga coret wajar dan margin memadai menghasilkan status sehat tanpa temuan', function () {
  const report = lib.analyzeStrikethrough(baseInput());

  assert.equal(report.referencePrice, 95000);
  assert.equal(report.claimedDiscount, 5000);
  assert.equal(report.claimedDiscountPct, 5.26);
  assert.equal(report.honestDiscount, 5000);
  assert.equal(report.honestDiscountPct, 5.26);
  assert.equal(report.inflatedReference, 0);
  assert.equal(report.inflationRatio, 1);
  assert.equal(report.netRevenue, 81000);
  assert.equal(report.netProfit, 41000);
  assert.equal(report.marginPct, 45.56);
  assert.equal(report.breakEvenPrice, 44445);
  assert.equal(report.targetPrice, 53334);
  assert.equal(report.status, 'sehat');
  assert.equal(report.statusLabel, 'Harga coret wajar');
  assert.equal(report.statusClass, 'ok');
  assert.equal(report.riskScore, 0);
  assert.equal(report.riskLevel, 'Aman');
  assert.equal(report.findings.length, 0);
  assert.equal(report.actions.length, 2);
  assert.match(report.statusNote, /tidak melebihi acuan wajar Rp 95.000/);
});

test('rugi setelah biaya menghasilkan status rugi dan temuan tinggi', function () {
  const report = lib.analyzeStrikethrough(baseInput({
    normalPrice: 50000,
    lowestPrice30d: 45000,
    strikePrice: 45000,
    salePrice: 40000,
    feePct: 10,
    unitCost: 40000
  }));

  assert.equal(report.netRevenue, 36000);
  assert.equal(report.netProfit, -4000);
  assert.equal(report.marginPct, -10);
  assert.equal(report.breakEvenPrice, 44445);
  assert.equal(report.status, 'rugi');
  assert.equal(report.statusLabel, 'Rugi setelah biaya');
  assert.equal(report.statusClass, 'ember');
  assert.equal(report.findings.length, 1);
  assert.equal(report.findings[0].code, 'loss');
  assert.equal(report.findings[0].severity, 'high');
  assert.equal(report.riskScore, 40);
  assert.equal(report.riskLevel, 'Bermasalah');
  assert.match(report.statusNote, /rugi Rp 4.000 per unit/);
  assert.match(report.actions[0], /Naikkan harga jual minimal ke Rp 44.445/);
});

test('acuan di atas harga terendah 30 hari ditandai walau di bawah harga normal', function () {
  const report = lib.analyzeStrikethrough(baseInput({
    normalPrice: 100000,
    lowestPrice30d: 90000,
    strikePrice: 100000,
    salePrice: 85000,
    feePct: 8,
    unitCost: 40000,
    targetMarginPct: 15
  }));

  assert.equal(report.referencePrice, 90000);
  assert.equal(report.claimedDiscount, 15000);
  assert.equal(report.claimedDiscountPct, 15);
  assert.equal(report.honestDiscount, 5000);
  assert.equal(report.honestDiscountPct, 5.56);
  assert.equal(report.netRevenue, 78200);
  assert.equal(report.netProfit, 38200);
  assert.equal(report.marginPct, 44.94);
  assert.equal(report.status, 'acuan');
  assert.equal(report.statusLabel, 'Acuan di atas harga terendah');
  assert.equal(report.statusClass, 'signal');
  assert.equal(report.findings.length, 1);
  assert.equal(report.findings[0].code, 'high-reference');
  assert.equal(report.findings[0].severity, 'medium');
  assert.equal(report.riskScore, 15);
  assert.equal(report.riskLevel, 'Perlu klarifikasi');
});

test('margin di bawah target menghasilkan status tipis dan saran harga target', function () {
  const report = lib.analyzeStrikethrough(baseInput({
    normalPrice: 100000,
    lowestPrice30d: 95000,
    strikePrice: 95000,
    salePrice: 70000,
    feePct: 10,
    unitCost: 50000,
    targetMarginPct: 20
  }));

  assert.equal(report.netRevenue, 63000);
  assert.equal(report.netProfit, 13000);
  assert.equal(report.marginPct, 18.57);
  assert.equal(report.breakEvenPrice, 55556);
  assert.equal(report.targetPrice, 71429);
  assert.equal(report.status, 'tipis');
  assert.equal(report.statusLabel, 'Margin di bawah target');
  assert.equal(report.statusClass, 'signal');
  assert.equal(report.findings.length, 1);
  assert.equal(report.findings[0].code, 'thin-margin');
  assert.equal(report.riskScore, 15);
  assert.match(report.actions[0], /Naikkan harga jual ke minimal Rp 71.429/);
});

test('harga jual sama dengan acuan ditandai tidak ada diskon nyata', function () {
  const report = lib.analyzeStrikethrough(baseInput({
    normalPrice: 100000,
    lowestPrice30d: 95000,
    strikePrice: 95000,
    salePrice: 95000,
    feePct: 10,
    unitCost: 40000,
    targetMarginPct: 10
  }));

  assert.equal(report.honestDiscount, 0);
  assert.equal(report.honestDiscountPct, 0);
  assert.equal(report.status, 'sehat');
  assert.equal(report.findings.length, 1);
  assert.equal(report.findings[0].code, 'no-discount');
  assert.equal(report.findings[0].severity, 'low');
  assert.equal(report.riskScore, 5);
  assert.equal(report.riskLevel, 'Perlu klarifikasi');
  assert.match(report.actions[0], /Jangan tampilkan label diskon/);
});

test('skor risiko dibatasi 100 dan analisis menolak input tidak valid', function () {
  const report = lib.analyzeStrikethrough({
    productName: 'Semua salah',
    normalPrice: 100000,
    lowestPrice30d: 90000,
    strikePrice: 300000,
    salePrice: 95000,
    feePct: 10,
    unitCost: 200000,
    targetMarginPct: 50
  });

  assert.equal(report.highCount, 2);
  assert.equal(report.mediumCount, 1);
  assert.equal(report.lowCount, 1);
  assert.equal(report.riskScore, 100);
  assert.equal(report.riskLevel, 'Bermasalah');
  assert.deepEqual(
    report.findings.map(function (finding) { return finding.code; }),
    ['loss', 'inflated', 'high-reference', 'no-discount']
  );

  assert.throws(
    function () {
      lib.analyzeStrikethrough(baseInput({ salePrice: 200000 }));
    },
    /tidak boleh melebihi harga coret/
  );
  assert.throws(
    function () {
      lib.analyzeStrikethrough(baseInput({ feePct: 95, targetMarginPct: 10 }));
    },
    /harus kurang dari 100%/
  );
});

test('toCsv mengekspor ringkasan, temuan, tindakan, dan mengutip sel', function () {
  const sample = lib.buildSampleState();
  const report = lib.analyzeStrikethrough(sample.input);
  const csv = lib.toCsv(report);
  const lines = csv.split('\n');

  assert.equal(lines[0], 'bagian,item,nilai,catatan');
  assert.equal(lines.length, 1 + 12 + 2 + 2);
  assert.ok(csv.includes('Ringkasan,Status,Harga coret digelembungkan,'));
  assert.ok(csv.includes('Ringkasan,Produk,Sepatu Lari Kanvas,'));
  assert.ok(csv.includes('Ringkasan,Diskon diklaim,"60,2%",Hemat Rp 180.000'));
  assert.ok(csv.includes('Ringkasan,Diskon jujur,"7,8%","Acuan Rp 129.000, hemat Rp 10.000"'));
  assert.ok(csv.includes('Ringkasan,Margin bersih,Rp 44.480,"37,4% dari harga jual"'));
  assert.ok(csv.includes('Temuan,Harga coret di atas harga normal,Tinggi,'));
  assert.ok(csv.includes('Tindakan,Langkah 1,Turunkan harga coret ke Rp 129.000'));
  assert.equal(csv.includes('\u2014'), false);
  assert.equal(csv.includes('\u2013'), false);

  const quotedReport = lib.analyzeStrikethrough(baseInput({
    productName: 'Toko "Maju", Jaya'
  }));
  const quoted = lib.toCsv(quotedReport);
  assert.ok(quoted.includes('Ringkasan,Produk,"Toko ""Maju"", Jaya",'));
  assert.equal(lib.toCsv(null), 'bagian,item,nilai,catatan');
});

test('manifest adalah Manifest V3 dengan permission storage saja', function () {
  const root = path.join(__dirname, '..');
  const manifest = JSON.parse(
    fs.readFileSync(path.join(root, 'manifest.json'), 'utf8')
  );

  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.name, 'Pemeriksa Harga Coret');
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
    'lib/harga-coret.js',
    'popup/popup.html',
    'popup/theme.js',
    'popup/popup.js',
    'test/harga-coret.test.js',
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
    'lib/harga-coret.js',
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
