'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const tool = require('../lib/varian');

function base(overrides) {
  return Object.assign({}, tool.example(), overrides || {});
}

function analyze(overrides) {
  return tool.analyze(base(overrides));
}

function variant(result, sku) {
  return result.variants.find((item) => item.sku === sku);
}

test('meta memuat batas, skenario, label status, rumus, dan asumsi', () => {
  const data = tool.meta();
  assert.deepEqual(data.price_scenario_changes, [-10, -5, 0, 5, 10]);
  assert.equal(data.limits.max_variants, 30);
  assert.equal(data.limits.max_price, 10000000000);
  assert.equal(data.status_labels.loss, 'Rugi');
  assert.equal(data.status_labels.below_target, 'Di bawah target');
  assert.ok(data.formula.indexOf('alokasi iklan') !== -1);
  assert.ok(data.allocation_formula.indexOf('omzet varian') !== -1);
  assert.ok(data.break_even_formula.indexOf('harga impas') !== -1);
  assert.ok(data.target_price_formula.indexOf('target margin') !== -1);
  assert.ok(data.assumptions.length >= 11);
  assert.ok(data.scope_note.indexOf('tidak menetapkan harga') !== -1);
  assert.ok(data.disclaimer.indexOf('bukan laporan akuntansi') !== -1);
});

test('contoh menghitung total omzet, biaya, laba, dan margin', () => {
  const result = analyze({});
  const totals = result.totals;

  assert.equal(totals.units_sold, 725);
  assert.equal(totals.revenue, 60125000);
  assert.equal(totals.platform_fee, 4810000);
  assert.equal(totals.product_cost, 33080000);
  assert.equal(totals.packaging_cost, 1305000);
  assert.equal(totals.return_units, 31.2);
  assert.equal(totals.return_cost_total, 686400);
  assert.equal(totals.ad_spend, 4500000);
  assert.equal(totals.ad_allocated, 4500000);
  assert.equal(totals.unallocated_ad_spend, 0);
  assert.equal(totals.net_profit, 15743600);
  assert.equal(totals.margin_pct, 26.18);
  assert.equal(totals.profit_per_unit, 21715.31);
});

test('varian sehat menghitung laba, margin, harga impas, dan harga target', () => {
  const result = analyze({});
  const small = variant(result, 'KAOS-S');

  assert.equal(small.revenue, 9000000);
  assert.equal(small.platform_fee, 720000);
  assert.equal(small.product_cost, 4560000);
  assert.equal(small.packaging_cost, 216000);
  assert.equal(small.return_units, 2.4);
  assert.equal(small.return_cost_total, 52800);
  assert.equal(small.ad_cost, 673596.67);
  assert.equal(small.net_profit, 2777603.33);
  assert.equal(small.margin_pct, 30.86);
  assert.equal(small.profit_per_unit, 23146.69);
  assert.equal(small.break_even_price, 49840.55);
  assert.equal(small.target_price, 63685.15);
  assert.equal(small.price_gap_to_target, -11314.85);
  assert.equal(small.revenue_share_pct, 14.97);
  assert.equal(small.profit_share_pct, 17.64);
  assert.equal(small.status, 'healthy');
  assert.equal(small.status_label, 'Sehat');
});

test('varian di bawah target punya margin kecil dan harga target di atas harga', () => {
  const result = analyze({});
  const extraLarge = variant(result, 'KAOS-XL');

  assert.equal(extraLarge.net_profit, 1297291.06);
  assert.equal(extraLarge.margin_pct, 15.67);
  assert.equal(extraLarge.profit_per_unit, 14414.35);
  assert.equal(extraLarge.break_even_price, 76332.23);
  assert.equal(extraLarge.target_price, 97535.63);
  assert.equal(extraLarge.price_gap_to_target, 5535.63);
  assert.equal(extraLarge.status, 'below_target');
  assert.equal(extraLarge.status_label, 'Di bawah target');
  assert.equal(result.summary.below_target_count, 1);
});

test('varian rugi menghasilkan laba negatif dan harga impas di atas harga', () => {
  const result = analyze({});
  const doubleExtraLarge = variant(result, 'KAOS-XXL');

  assert.equal(doubleExtraLarge.net_profit, -144430.35);
  assert.equal(doubleExtraLarge.margin_pct, -3.24);
  assert.equal(doubleExtraLarge.profit_per_unit, -3209.56);
  assert.equal(doubleExtraLarge.break_even_price, 102488.66);
  assert.equal(doubleExtraLarge.target_price, 130957.73);
  assert.equal(doubleExtraLarge.price_gap_to_target, 31957.73);
  assert.equal(doubleExtraLarge.status, 'loss');
  assert.equal(doubleExtraLarge.status_label, 'Rugi');
  assert.equal(result.summary.loss_count, 1);
});

test('alokasi iklan mengikuti porsi omzet dan berjumlah sama dengan anggaran', () => {
  const result = analyze({});
  const totalAd = result.variants.reduce((sum, item) => sum + item.ad_cost, 0);

  assert.equal(tool.round2(totalAd), 4500000);
  assert.equal(result.totals.ad_allocated, 4500000);
  assert.equal(result.totals.unallocated_ad_spend, 0);
  assert.ok(variant(result, 'KAOS-M').ad_cost > variant(result, 'KAOS-S').ad_cost);
});

test('ringkasan menghitung status, laba terbaik, dan potensi kenaikan', () => {
  const result = analyze({});
  const summary = result.summary;

  assert.equal(summary.healthy_count, 3);
  assert.equal(summary.below_target_count, 1);
  assert.equal(summary.loss_count, 1);
  assert.equal(summary.no_sales_count, 0);
  assert.equal(summary.best_sku, 'KAOS-M');
  assert.equal(summary.best_name, 'Kaos polos M');
  assert.equal(summary.best_profit_share_pct, 40.14);
  assert.equal(summary.worst_sku, 'KAOS-XXL');
  assert.equal(summary.worst_margin_pct, -3.24);
  assert.equal(summary.loss_amount, 144430.35);
  assert.equal(summary.profit_uplift_to_target, 1936304.55);
  assert.equal(summary.return_cost_pct, 1.14);
  assert.equal(summary.ad_pct_of_revenue, 7.48);
});

test('verdict dan rekomendasi memakai angka varian yang rugi', () => {
  const result = analyze({});

  assert.equal(result.verdict.level, 'ember');
  assert.equal(result.verdict.label, 'Ada varian yang rugi');
  assert.ok(result.verdict.note.indexOf('Rp 144.430') !== -1);
  assert.ok(result.verdict.note.indexOf('Kaos polos XXL') !== -1);

  assert.ok(
    result.warnings.some((item) => item.indexOf('Kaos polos XL') !== -1)
  );
  assert.ok(
    result.warnings.some((item) => item.indexOf('14 persen') !== -1)
  );
  assert.ok(
    result.recommendations.some((item) => item.indexOf('Rp 102.489') !== -1)
  );
  assert.ok(
    result.recommendations.some((item) => item.indexOf('Rp 130.958') !== -1)
  );
  assert.ok(
    result.recommendations.some((item) => item.indexOf('Kaos polos M') !== -1)
  );
  assert.ok(
    result.recommendations.some((item) => item.indexOf('Rp 1.936.305') !== -1)
  );
});

test('lima skenario harga mengubah laba dan margin total', () => {
  const result = analyze({});

  assert.deepEqual(
    result.scenarios.map((item) => item.price_change_pct),
    [-10, -5, 0, 5, 10]
  );
  assert.deepEqual(
    result.scenarios.map((item) => item.net_profit),
    [10212100, 12977850, 15743600, 18509350, 21275100]
  );
  assert.deepEqual(
    result.scenarios.map((item) => item.net_margin_pct),
    [18.87, 22.72, 26.18, 29.32, 32.17]
  );
  assert.deepEqual(
    result.scenarios.map((item) => item.status),
    ['below_target', 'healthy', 'healthy', 'healthy', 'healthy']
  );
  assert.equal(result.scenarios[2].is_actual, true);
  assert.equal(result.scenarios[2].profit_delta, 0);
  assert.equal(result.scenarios[0].loss_variant_count, 1);
  assert.equal(result.scenarios[4].loss_variant_count, 0);
  assert.equal(result.scenarios[4].profit_delta, 5531500);
});

test('unit nol menghitung iklan sebagai rugi dan tidak membagi nol', () => {
  const result = tool.analyze({
    variants: [
      {
        sku: 'KOSONG',
        name: 'Varian kosong',
        price: 10000,
        unit_cost: 5000,
        units_sold: 0,
        return_rate_pct: 0,
        return_cost: 0,
      },
    ],
    ad_spend_per_month: 100000,
  });

  assert.equal(result.totals.units_sold, 0);
  assert.equal(result.totals.net_profit, -100000);
  assert.equal(result.totals.unallocated_ad_spend, 100000);
  assert.equal(result.totals.margin_pct, null);
  assert.equal(result.totals.profit_per_unit, null);
  assert.equal(result.totals.return_rate_pct, null);
  assert.equal(result.variants[0].status, 'no_sales');
  assert.equal(result.variants[0].break_even_price, null);
  assert.equal(result.variants[0].target_price, null);
  assert.equal(result.verdict.label, 'Belum ada penjualan');
  assert.ok(
    result.warnings.some((item) => item.indexOf('Belum ada unit terjual') !== -1)
  );
});

test('input salah ditolak dengan pesan yang jelas', () => {
  assert.throws(
    () => analyze({ variants: [] }),
    /Minimal satu varian harus diisi/
  );
  assert.throws(
    () => analyze({
      variants: [
        { sku: 'DUP', name: 'A', price: 10000, unit_cost: 1000 },
        { sku: 'dup', name: 'B', price: 10000, unit_cost: 1000 },
      ],
    }),
    /duplikat/
  );
  assert.throws(
    () => analyze({ variants: [{ sku: 'A', name: 'A', price: 0 }] }),
    /Harga jual harus lebih dari 0/
  );
  assert.throws(
    () => analyze({ variants: [{ sku: 'A', name: 'A', units_sold: 1.5 }] }),
    /Unit terjual harus bilangan bulat/
  );
  assert.throws(
    () => analyze({ variants: [{ sku: 'A', name: 'A', return_rate_pct: 101 }] }),
    /Tingkat retur maksimal 100 persen/
  );
  assert.throws(
    () => analyze({ platform_fee_pct: 41 }),
    /Komisi platform maksimal 40 persen/
  );
  assert.throws(
    () => analyze({ target_margin_pct: 91 }),
    /Target margin maksimal 90 persen/
  );
  assert.throws(
    () => analyze({ platform_fee_pct: 40, target_margin_pct: 60 }),
    /kurang dari 100 persen/
  );
  assert.throws(
    () => analyze({ packaging_cost_per_unit: -1 }),
    /Biaya kemasan per unit/
  );
  assert.throws(
    () => analyze({ ad_spend_per_month: -1 }),
    /Anggaran iklan per bulan/
  );
});

test('normalisasi mengisi field opsional dan membuat SKU otomatis', () => {
  const input = tool.normalizeInput({});
  assert.equal(input.product_label, '');
  assert.equal(input.platform_fee_pct, 8);
  assert.equal(input.packaging_cost_per_unit, 1800);
  assert.equal(input.ad_spend_per_month, 4500000);
  assert.equal(input.target_margin_pct, 20);
  assert.equal(input.variants.length, 5);

  const one = tool.normalizeInput({ variants: [{}] });
  assert.equal(one.variants[0].sku, 'VAR-1');
  assert.equal(one.variants[0].name, 'Varian 1');
  assert.equal(one.variants[0].price, 75000);
  assert.equal(one.variants[0].unit_cost, 38000);
  assert.equal(one.variants[0].units_sold, 100);
  assert.equal(one.variants[0].return_rate_pct, 2);
  assert.equal(one.variants[0].return_cost, 22000);
});

test('batas jumlah varian dan nilai maksimum divalidasi', () => {
  const many = [];
  for (let index = 0; index < 31; index += 1) {
    many.push({ sku: 'V' + index, name: 'Varian ' + index });
  }
  assert.throws(
    () => tool.analyze({ variants: many }),
    /Jumlah varian maksimal 30/
  );

  assert.throws(
    () => tool.analyze({
      variants: [{ sku: 'A', name: 'A', price: 10000000001 }],
    }),
    /Harga jual terlalu besar/
  );
  assert.throws(
    () => tool.analyze({
      variants: [{ sku: 'A', name: 'A', units_sold: 1000001 }],
    }),
    /Unit terjual maksimal 1000000/
  );
});

test('CSV memuat semua varian, ringkasan, dan menetralkan formula', () => {
  const csv = tool.csvRows(base({ product_label: '=SUM(A1)' }));
  const lines = csv.split('\n');

  assert.equal(lines.length, 7);
  assert.ok(lines[0].indexOf('laba_bersih') !== -1);
  assert.ok(lines[0].indexOf('harga_impas') !== -1);
  assert.ok(lines[0].indexOf('alokasi_iklan') !== -1);
  assert.ok(csv.indexOf("'=SUM(A1)") !== -1);
  assert.ok(csv.indexOf('KAOS-XXL') !== -1);
  assert.ok(csv.indexOf('ringkasan') !== -1);
  assert.ok(csv.indexOf('-144430.35') !== -1);
  assert.ok(csv.indexOf('loss') !== -1);
});

test('semua keluaran bebas em dash dan en dash', () => {
  const html = fs.readFileSync(
    path.join(__dirname, '..', 'public', 'index.html'),
    'utf8'
  );
  const texts = [
    JSON.stringify(tool.meta()),
    JSON.stringify(tool.example()),
    JSON.stringify(tool.analyze(tool.example())),
    tool.csvRows(tool.example()),
    tool.analyze({
      variants: [
        {
          sku: 'KOSONG',
          name: 'Kosong',
          price: 10000,
          unit_cost: 5000,
          units_sold: 0,
          return_rate_pct: 0,
          return_cost: 0,
        },
      ],
    }).recommendations.join(' '),
    html,
  ];

  texts.forEach((text) => {
    assert.equal(text.indexOf('\u2014'), -1, 'em dash ditemukan');
    assert.equal(text.indexOf('\u2013'), -1, 'en dash ditemukan');
  });
});

test('API mengembalikan meta, contoh, analisis, CSV, dan error yang benar', async () => {
  const app = require('../server');
  const server = app.listen(0);
  const { port } = server.address();

  try {
    const health = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(health.status, 200);
    const healthBody = await health.json();
    assert.equal(healthBody.service, 'pemeriksa-margin-varian');

    const meta = await fetch(`http://127.0.0.1:${port}/api/meta`)
      .then((res) => res.json());
    assert.equal(meta.limits.max_variants, 30);

    const example = await fetch(`http://127.0.0.1:${port}/api/example`)
      .then((res) => res.json());
    assert.equal(example.variants.length, 5);

    const analyzed = await fetch(`http://127.0.0.1:${port}/api/analyze`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(example),
    }).then((res) => res.json());
    assert.equal(analyzed.totals.net_profit, 15743600);
    assert.equal(analyzed.verdict.label, 'Ada varian yang rugi');

    const exported = await fetch(`http://127.0.0.1:${port}/api/export`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(example),
    });
    assert.equal(exported.status, 200);
    assert.ok(exported.headers.get('content-type').indexOf('text/csv') !== -1);
    const csv = await exported.text();
    assert.ok(csv.indexOf('laba_bersih') !== -1);

    const invalid = await fetch(`http://127.0.0.1:${port}/api/analyze`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ variants: [] }),
    });
    assert.equal(invalid.status, 400);
    const invalidBody = await invalid.json();
    assert.ok(invalidBody.error.indexOf('Minimal satu varian') !== -1);

    const malformed = await fetch(`http://127.0.0.1:${port}/api/analyze`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{bad json',
    });
    assert.equal(malformed.status, 400);

    const missing = await fetch(`http://127.0.0.1:${port}/api/tidak-ada`);
    assert.equal(missing.status, 404);
  } finally {
    server.close();
  }
});
