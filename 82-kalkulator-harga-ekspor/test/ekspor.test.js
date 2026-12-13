'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../server');
const tool = require('../lib/ekspor');

const EM_DASH = String.fromCharCode(0x2014);
const EN_DASH = String.fromCharCode(0x2013);

function base(overrides) {
  return Object.assign({}, tool.example(), overrides || {});
}

function analyze(overrides) {
  return tool.analyze(base(overrides));
}

test('meta memuat batas, skenario kurs, label status, rumus, dan asumsi', () => {
  const data = tool.meta();

  assert.deepEqual(data.fx_scenario_changes, [-10, -5, 0, 5, 10]);
  assert.equal(data.limits.max_weight_grams, 100000);
  assert.equal(data.limits.max_orders, 1000000);
  assert.equal(data.status_labels.below_target, 'Di bawah target');
  assert.ok(data.formula.indexOf('laba = omzet') === 0);
  assert.ok(data.break_even_formula.indexOf('harga impas') === 0);
  assert.ok(data.target_price_formula.indexOf('harga target') === 0);
  assert.ok(data.fx_break_even_formula.indexOf('kurs impas') === 0);
  assert.ok(data.assumptions.length >= 12);
  assert.ok(data.scope_note.indexOf('tidak menetapkan tarif') !== -1);
  assert.ok(data.disclaimer.indexOf('Cocokkan tarif') !== -1);
});

test('contoh menghitung omzet, biaya, laba, dan margin per pesanan', () => {
  const result = analyze({});
  const order = result.order;

  assert.equal(order.gross_revenue_idr, 328135);
  assert.equal(order.platform_fee, 39376.2);
  assert.equal(order.payment_fee, 8203.38);
  assert.equal(order.affiliate_fee, 9844.05);
  assert.equal(order.total_fees, 57423.63);
  assert.equal(order.return_reserve, 13125.4);
  assert.equal(order.import_tax, 0);
  assert.equal(order.chargeable_weight_kg, 0.4);
  assert.equal(order.intl_shipping, 82000);
  assert.equal(order.fixed_costs, 180500);
  assert.equal(order.total_cost, 251049.03);
  assert.equal(order.net_profit, 77085.97);
  assert.equal(order.margin_pct, 23.49);
  assert.equal(order.fee_pct_of_revenue, 17.5);
  assert.equal(order.shipping_pct_of_revenue, 24.99);
});

test('berat tagih dibulatkan ke atas per 0,1 kg', () => {
  assert.equal(tool.chargeableWeightKg(1), 0.1);
  assert.equal(tool.chargeableWeightKg(100), 0.1);
  assert.equal(tool.chargeableWeightKg(101), 0.2);
  assert.equal(tool.chargeableWeightKg(350), 0.4);
  assert.equal(tool.chargeableWeightKg(1001), 1.1);
});

test('harga impas dan harga target memakai persentase biaya omzet', () => {
  const result = analyze({});
  const pricing = result.pricing;

  assert.equal(pricing.current_price_foreign, 89.9);
  assert.equal(pricing.current_price_idr, 328135);
  assert.equal(pricing.break_even_price_foreign, 63);
  assert.equal(pricing.break_even_price_idr, 229936.31);
  assert.equal(pricing.target_price_foreign, 92.43);
  assert.equal(pricing.target_price_idr, 337383.18);
  assert.equal(pricing.recommended_price_foreign, 92.5);
  assert.equal(pricing.price_gap_foreign, 2.6);
  assert.equal(pricing.price_gap_pct, 2.89);
});

test('pembanding domestik memakai biaya yang sama dan komisi domestik', () => {
  const result = analyze({});
  const domestic = result.domestic;

  assert.equal(domestic.price, 189000);
  assert.equal(domestic.fee, 15120);
  assert.equal(domestic.return_reserve, 7560);
  assert.equal(domestic.fixed_costs, 98500);
  assert.equal(domestic.net_profit, 67820);
  assert.equal(domestic.margin_pct, 35.88);
  assert.equal(domestic.break_even_price, 111931.82);
  assert.equal(domestic.target_price, 156349.21);
  assert.equal(result.monthly.export_net_profit_idr, 9250316.4);
  assert.equal(result.monthly.domestic_net_profit_idr, 8138400);
  assert.equal(result.monthly.export_vs_domestic_idr, 1111916.4);
  assert.equal(result.summary.best_channel, 'export');
});

test('skenario kurs menghitung ulang laba dan margin', () => {
  const result = analyze({});
  const scenarios = result.fx.scenarios;

  assert.equal(scenarios.length, 5);
  assert.deepEqual(
    scenarios.map((item) => item.fx_change_pct),
    [-10, -5, 0, 5, 10]
  );
  assert.equal(scenarios[2].is_actual, true);
  assert.equal(scenarios[2].net_profit, 77085.97);
  assert.equal(scenarios[0].net_profit, 51327.37);
  assert.equal(scenarios[3].net_profit, 89965.28);
  assert.equal(scenarios[4].margin_pct, 28.49);
  assert.equal(scenarios[1].status, 'below_target');
  assert.equal(scenarios[3].status, 'healthy');
  assert.equal(scenarios[0].profit_delta, -25758.6);
});

test('kurs impas dan kurs target margin dihitung dari harga jual tetap', () => {
  const result = analyze({});
  const fx = result.fx;

  assert.equal(fx.break_even_rate, 2557.69);
  assert.equal(fx.target_margin_rate, 3752.87);
  assert.equal(fx.buffer_pct, 29.93);
  assert.equal(fx.target_rate_gap_pct, 2.82);
});

test('bea masuk yang ditanggung seller masuk biaya dan menurunkan margin', () => {
  const buyerPays = analyze({ import_tax_borne_by_seller: false });
  const sellerPays = analyze({ import_tax_borne_by_seller: true });

  assert.equal(sellerPays.order.import_tax, 32813.5);
  assert.equal(sellerPays.order.total_cost, 283862.53);
  assert.equal(sellerPays.order.net_profit, 44272.47);
  assert.equal(sellerPays.order.margin_pct, 13.49);
  assert.equal(sellerPays.order.variable_pct, 31.5);
  assert.ok(sellerPays.order.net_profit < buyerPays.order.net_profit);
});

test('verdict, peringatan, dan rekomendasi memakai angka nyata', () => {
  const result = analyze({});

  assert.equal(result.verdict.level, 'signal');
  assert.equal(result.verdict.label, 'Margin di bawah target');
  assert.ok(result.verdict.note.indexOf('23,49') !== -1);
  assert.equal(result.warnings.length, 3);
  assert.ok(result.warnings[0].indexOf('1,51 poin') !== -1);
  assert.ok(result.warnings[1].indexOf('82.000') !== -1);
  assert.ok(result.recommendations[1].indexOf('92,50 MYR') !== -1);
  assert.ok(result.recommendations[2].indexOf('893.958') !== -1);
  assert.ok(result.recommendations[4].indexOf('2.558') !== -1);
  assert.equal(result.summary.status, 'below_target');
  assert.equal(result.summary.target_gap_points, -1.51);
  assert.equal(result.summary.profit_uplift_to_target_monthly, 893958);
});

test('harga jual nol memberi verdict belum diisi dan harga patokan', () => {
  const result = analyze({ selling_price_foreign: 0 });

  assert.equal(result.order.gross_revenue_idr, 0);
  assert.equal(result.order.net_profit, -180500);
  assert.equal(result.order.margin_pct, null);
  assert.equal(result.verdict.level, 'muted');
  assert.equal(result.verdict.label, 'Harga jual belum diisi');
  assert.equal(result.pricing.break_even_price_foreign, 63);
  assert.equal(result.pricing.recommended_price_foreign, 92.5);
  assert.ok(result.warnings[0].indexOf('Harga jual belum diisi') !== -1);
});

test('harga di atas target menghasilkan verdict sehat', () => {
  const result = analyze({ selling_price_foreign: 99.9 });

  assert.equal(result.summary.status, 'healthy');
  assert.equal(result.verdict.level, 'ok');
  assert.equal(result.verdict.label, 'Harga ekspor sehat');
  assert.equal(result.pricing.price_gap_foreign, -7.4);
  assert.equal(result.summary.profit_uplift_to_target_monthly, 0);
});

test('validasi menolak mata uang, berat, persentase, dan pesanan tidak valid', () => {
  assert.throws(
    () => analyze({ currency_code: 'MYR1' }),
    /3 huruf/
  );
  assert.throws(
    () => analyze({ weight_grams: 0 }),
    /Berat paket harus/
  );
  assert.throws(
    () => analyze({ platform_fee_pct: 50, payment_fee_pct: 30,
      affiliate_fee_pct: 20, return_reserve_pct: 4 }),
    /kurang dari 100 persen/
  );
  assert.throws(
    () => analyze({ target_margin_pct: 90 }),
    /target margin harus kurang dari 100 persen/
  );
  assert.throws(
    () => analyze({ orders_per_month: 1.5 }),
    /bilangan bulat/
  );
  assert.throws(
    () => analyze({ fx_rate: 0 }),
    /Kurs harus/
  );
});

test('normalisasi mengisi default dan membaca boolean teks', () => {
  const input = tool.normalizeInput({
    product_label: '  Tas kanvas  ',
    currency_code: 'sgd',
    import_tax_borne_by_seller: 'ya',
    orders_per_month: '40',
  });

  assert.equal(input.product_label, 'Tas kanvas');
  assert.equal(input.currency_code, 'SGD');
  assert.equal(input.import_tax_borne_by_seller, true);
  assert.equal(input.orders_per_month, 40);
  assert.equal(input.fx_rate, 3650);
  assert.equal(input.unit_cost, 65000);
});

test('CSV memuat ringkasan, pembanding domestik, dan skenario kurs', () => {
  const csv = tool.csvRows(tool.example());
  const lines = csv.split('\n');

  assert.equal(lines[0], 'Bagian,Metrik,Nilai');
  assert.ok(csv.indexOf('Per pesanan,Laba (Rp),77085.97') !== -1);
  assert.ok(csv.indexOf('Harga,Harga rekomendasi,92.5') !== -1);
  assert.ok(csv.indexOf('Domestik,Laba (Rp),67820') !== -1);
  assert.ok(csv.indexOf('Bulanan,Selisih ekspor dan domestik (Rp),1111916.4') !== -1);
  assert.equal(
    lines.filter((line) => line.indexOf('Skenario kurs') === 0).length,
    15
  );
});

test('sumber tidak memakai em dash atau en dash', () => {
  const files = [
    path.join(__dirname, '..', 'lib', 'ekspor.js'),
    path.join(__dirname, '..', 'server.js'),
    path.join(__dirname, '..', 'public', 'index.html'),
    path.join(__dirname, '..', 'README.md'),
  ];

  files.forEach((file) => {
    const text = fs.readFileSync(file, 'utf8');
    assert.equal(text.indexOf(EM_DASH), -1, file + ' memakai em dash');
    assert.equal(text.indexOf(EN_DASH), -1, file + ' memakai en dash');
  });
});

test('API menyajikan health, meta, contoh, analisis, dan CSV', async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  const port = server.address().port;
  const root = 'http://127.0.0.1:' + port;

  const health = await fetch(root + '/api/health');
  assert.equal(health.status, 200);
  assert.equal((await health.json()).service, 'kalkulator-harga-ekspor');

  const meta = await fetch(root + '/api/meta');
  assert.equal(meta.status, 200);
  assert.equal((await meta.json()).limits.max_orders, 1000000);

  const example = await fetch(root + '/api/example');
  assert.equal(example.status, 200);
  assert.equal((await example.json()).currency_code, 'MYR');

  const analysis = await fetch(root + '/api/analyze', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(tool.example()),
  });
  const body = await analysis.json();
  assert.equal(analysis.status, 200);
  assert.equal(body.order.net_profit, 77085.97);
  assert.equal(body.fx.scenarios.length, 5);

  const exported = await fetch(root + '/api/export', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(tool.example()),
  });
  assert.equal(exported.status, 200);
  assert.match(exported.headers.get('content-type'), /text\/csv/);
  assert.ok((await exported.text()).indexOf('Harga,Harga impas,63') !== -1);
});

test('API menolak input tidak valid dan payload terlalu besar', async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  const port = server.address().port;
  const root = 'http://127.0.0.1:' + port;

  const invalid = await fetch(root + '/api/analyze', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ currency_code: 'X' }),
  });
  assert.equal(invalid.status, 400);
  assert.match((await invalid.json()).error, /3 huruf/);

  const missing = await fetch(root + '/api/unknown');
  assert.equal(missing.status, 404);

  const huge = await fetch(root + '/api/analyze', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ product_label: 'x'.repeat(70000) }),
  });
  assert.equal(huge.status, 413);
});
