const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const lib = require('../lib/listing-copy.js');

function findingIds(report) {
  return report.findings.map(function (finding) {
    return finding.id;
  });
}

function draft(title, description) {
  return { title: title || '', description: description || '' };
}

test('normalizeText dan normalizeSettings merapikan teks dan batas judul', function () {
  assert.equal(lib.normalizeText('  Harga  TERMURAH!! '), 'harga termurah');
  assert.equal(lib.normalizeText('Diskon 90% hari ini'), 'diskon 90% hari ini');
  assert.equal(lib.normalizeText('wa.me/toko'), 'wa me toko');
  assert.equal(lib.normalizeText(null), '');

  assert.equal(lib.normalizeSettings(null).titleLimit, 120);
  assert.equal(lib.normalizeSettings({ titleLimit: 10 }).titleLimit, 40);
  assert.equal(lib.normalizeSettings({ titleLimit: 999 }).titleLimit, 300);
  assert.equal(lib.normalizeSettings({ titleLimit: '150.6' }).titleLimit, 151);
  assert.equal(lib.normalizeSettings({ titleLimit: 'abc' }).titleLimit, 120);
});

test('validateDraft menolak teks kosong dan teks yang terlalu panjang', function () {
  const empty = lib.validateDraft(draft('', ''));
  assert.equal(empty.length, 1);
  assert.match(empty[0], /judul atau deskripsi/);

  const tooLong = lib.validateDraft(draft(
    'x'.repeat(lib.MAX_TITLE_LENGTH + 1),
    'y'.repeat(lib.MAX_DESCRIPTION_LENGTH + 1)
  ));
  assert.equal(tooLong.length, 2);
  assert.match(tooLong[0], /judul/);
  assert.match(tooLong[1], /deskripsi/);

  assert.deepEqual(lib.validateDraft(draft('Serum wajah', '')), []);
  assert.deepEqual(lib.validateDraft(null), ['data listing tidak valid']);
});

test('analyzeCopy memberi skor nol untuk teks listing yang bersih', function () {
  const report = lib.analyzeCopy(draft(
    'Serum wajah vitamin C 30 ml untuk kulit kering',
    'Kemasan 30 ml, cocok dipakai pagi dan malam.'
  ));

  assert.equal(report.riskScore, 0);
  assert.equal(report.riskLevel, 'aman');
  assert.equal(report.findings.length, 0);
  assert.deepEqual(report.counts, { high: 0, medium: 0, low: 0 });
  assert.equal(report.safeTitle, 'Serum wajah vitamin C 30 ml untuk kulit kering');
});

test('analyzeCopy menemukan klaim kesehatan, superlatif, dan garansi', function () {
  const report = lib.analyzeCopy(draft(
    'Serum Termurah Garansi Seumur Hidup',
    'Ampuh menyembuhkan jerawat.'
  ));

  assert.deepEqual(findingIds(report).sort(), [
    'health_cure',
    'superlative',
    'warranty'
  ]);
  assert.equal(report.counts.high, 1);
  assert.equal(report.counts.medium, 2);
  assert.equal(report.riskScore, 54);
  assert.equal(report.riskLevel, 'perlu_perbaikan');

  const health = report.findings.find(function (finding) {
    return finding.id === 'health_cure';
  });
  assert.equal(health.severity, 'high');
  assert.equal(health.count, 1);

  assert.equal(/termurah/i.test(report.safeTitle), false);
  assert.equal(/menyembuhkan/i.test(report.safeDescription), false);
  assert.match(report.safeTitle, /pilihan populer/);
  assert.match(report.safeDescription, /membantu merawat/);
});

test('pencocokan frasa memakai batas kata, bukan potongan kata', function () {
  const clean = lib.analyzeCopy(draft('Termurahnya Terbaiklah', ''));
  assert.equal(clean.findings.length, 0);

  const exact = lib.analyzeCopy(draft('Harga Termurah', ''));
  assert.deepEqual(findingIds(exact), ['superlative']);
  assert.equal(exact.riskLevel, 'aman');
});

test('analyzeCopy menemukan kontak luar marketplace dan nomor telepon', function () {
  const report = lib.analyzeCopy(draft(
    'Chat WA 081234567890',
    'Buka https://contoh.test atau email toko@contoh.test'
  ));

  assert.deepEqual(findingIds(report).sort(), ['contact', 'external_tx']);
  assert.equal(report.counts.high, 2);
  assert.equal(report.riskScore, 60);
  assert.equal(report.riskLevel, 'berisiko');

  const contact = report.findings.find(function (finding) {
    return finding.id === 'contact';
  });
  assert.equal(contact.count, 3);
  assert.match(report.safeTitle, /[Tt]ransaksi di marketplace/);
  assert.match(report.safeDescription, /\[hapus kontak\]/);
});

test('ambang skor memisahkan aman, perlu perbaikan, dan berisiko', function () {
  const safe = lib.analyzeCopy(draft('Termurah', ''));
  assert.equal(safe.riskScore, 12);
  assert.equal(safe.riskLevel, 'aman');

  const review = lib.analyzeCopy(draft('Menyembuhkan', ''));
  assert.equal(review.riskScore, 30);
  assert.equal(review.riskLevel, 'perlu_perbaikan');

  const risky = lib.analyzeCopy(draft('Menyembuhkan', 'KW super'));
  assert.equal(risky.riskScore, 60);
  assert.equal(risky.riskLevel, 'berisiko');
});

test('judul yang terlalu panjang dan kapital berlebihan diberi temuan ringan', function () {
  const longTitle = 'Serum wajah dengan vitamin C untuk kulit kering dan cerah';
  const lengthReport = lib.analyzeCopy(draft(longTitle, ''), { titleLimit: 40 });
  const lengthFinding = lengthReport.findings.find(function (finding) {
    return finding.id === 'title_length';
  });
  assert.ok(lengthFinding);
  assert.equal(lengthFinding.severity, 'low');
  assert.match(lengthFinding.note, new RegExp(String(longTitle.length)));
  assert.equal(lengthReport.riskScore, 5);

  const capsReport = lib.analyzeCopy(
    draft('PROMO BESAR SERUM WAJAH MURAH SEKALI', '')
  );
  const capsFinding = capsReport.findings.find(function (finding) {
    return finding.id === 'title_all_caps';
  });
  assert.ok(capsFinding);
  assert.equal(capsFinding.severity, 'low');
  assert.match(capsFinding.note, /100%/);
});

test('kata kunci yang berulang empat kali atau lebih dilaporkan', function () {
  const report = lib.analyzeCopy(draft('Serum serum serum serum wajah', ''));
  const repeat = report.findings.find(function (finding) {
    return finding.id === 'keyword_repeat';
  });

  assert.ok(repeat);
  assert.equal(repeat.severity, 'low');
  assert.equal(repeat.matches[0].phrase, 'serum');
  assert.equal(repeat.matches[0].count, 4);
  assert.equal(report.riskScore, 5);
});

test('satu aturan digabung menjadi satu temuan dengan jumlah kemunculan', function () {
  const report = lib.analyzeCopy(draft(
    'Termurah dan termurah',
    'Termurah'
  ));
  const superlative = report.findings.find(function (finding) {
    return finding.id === 'superlative';
  });

  assert.equal(report.findings.length, 1);
  assert.equal(superlative.count, 3);
  assert.equal(superlative.matches.length, 1);
  assert.equal(superlative.matches[0].count, 3);
  assert.deepEqual(superlative.sections, ['Judul', 'Deskripsi']);
});

test('contoh bawaan menghasilkan skor dan versi aman yang pasti', function () {
  const report = lib.analyzeCopy(lib.buildSampleDraft());

  assert.equal(report.riskScore, 100);
  assert.equal(report.riskLevel, 'berisiko');
  assert.deepEqual(report.counts, { high: 4, medium: 4, low: 0 });
  assert.equal(report.findings.length, 8);
  assert.deepEqual(findingIds(report).sort(), [
    'absolute',
    'contact',
    'counterfeit',
    'external_tx',
    'health_cure',
    'health_proof',
    'superlative',
    'warranty'
  ]);

  assert.equal(/termurah/i.test(report.safeTitle), false);
  assert.equal(/menyembuhkan/i.test(report.safeTitle), false);
  assert.equal(/100%/.test(report.safeDescription), false);
  assert.equal(/kw super/i.test(report.safeDescription), false);
  assert.equal(report.safeDescription.includes('081234567890'), false);
  assert.match(report.safeDescription, /transaksi di marketplace/);
  assert.match(report.safeDescription, /\. Dipilih banyak pembeli/);
});

test('toCsv menulis header, baris temuan, dan mengutip koma serta kutip', function () {
  const report = lib.analyzeCopy(lib.buildSampleDraft());
  const csv = lib.toCsv(report);
  const lines = csv.split('\n');

  assert.equal(
    lines[0],
    'bagian,aturan,tingkat,kategori,frasa,jumlah,catatan'
  );
  assert.equal(lines.length, report.findings.length + 1);
  assert.ok(csv.includes('Keaslian produk'));
  assert.ok(csv.includes('Tinggi'));

  const quoted = lib.toCsv({
    findings: [{
      sections: ['Judul'],
      label: 'Uji, "kutip"',
      severityLabel: 'Tinggi',
      category: 'Kategori',
      matches: [{ phrase: 'a,b', count: 2 }],
      count: 2,
      note: 'catatan, "kutip"'
    }]
  });
  assert.ok(quoted.includes('"Uji, ""kutip"""'));
  assert.ok(quoted.includes('"a,b (2)"'));
});

test('manifest adalah Manifest V3 dengan permission storage saja', function () {
  const root = path.join(__dirname, '..');
  const manifest = JSON.parse(
    fs.readFileSync(path.join(root, 'manifest.json'), 'utf8')
  );

  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.name, 'Pemeriksa Kata Terlarang');
  assert.deepEqual(manifest.permissions, ['storage']);
  assert.equal(manifest.background.service_worker, 'background.js');
  assert.equal(manifest.action.default_popup, 'popup/popup.html');
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.content_scripts, undefined);
});

test('file tool tidak memuat em dash atau en dash', function () {
  const root = path.join(__dirname, '..');
  const files = [
    'manifest.json',
    'background.js',
    'lib/listing-copy.js',
    'popup/popup.html',
    'popup/theme.js',
    'popup/popup.js',
    'test/listing-copy.test.js',
    'README.md'
  ];

  files.forEach(function (file) {
    const content = fs.readFileSync(path.join(root, file), 'utf8');
    assert.equal(content.includes('\u2014'), false, file + ' memuat em dash');
    assert.equal(content.includes('\u2013'), false, file + ' memuat en dash');
  });
});
