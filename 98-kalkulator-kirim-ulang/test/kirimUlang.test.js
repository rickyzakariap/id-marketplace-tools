'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../server');
const tool = require('../lib/kirimUlang');

const EM_DASH = String.fromCharCode(0x2014);
const EN_DASH = String.fromCharCode(0x2013);

function analyze(overrides) {
  return tool.analyze(Object.assign({}, tool.example(), overrides || {}));
}

test('meta memuat batas, label status, rumus, dan asumsi', () => {
  const data = tool.meta();

  assert.equal(data.limits.max_order_price, 1000000000000);
  assert.equal(data.limits.max_buyer_fee_pct, 25);
  assert.deepEqual(data.scenario_offsets, [-20, -10, 10, 20]);
  assert.equal(data.status_labels.reship, 'Kirim ulang');
  assert.equal(data.status_labels.refund, 'Refund');
  assert.equal(data.verdict_labels.reship_with_fee, 'Minta ongkir tambahan');
  assert.ok(data.formula.indexOf('laba normal') === 0);
  assert.ok(data.refund_formula.indexOf('rugi refund') === 0);
  assert.ok(data.reship_formula.indexOf('laba harapan') === 0);
  assert.ok(data.break_even_success_formula.indexOf('peluang impas') === 0);
  assert.ok(data.break_even_fee_formula.indexOf('ongkir tambahan minimum') === 0);
  assert.ok(data.assumptions.length >= 10);
  assert.ok(data.scope_note.indexOf('tidak menetapkan tarif') !== -1);
  assert.ok(data.disclaimer.indexOf('Cocokkan ongkir') !== -1);
});

test('contoh menghitung laba normal, rugi refund, dan kirim ulang', () => {
  const result = analyze({});
  const normal = result.normal;
  const refund = result.refund;
  const reship = result.reship;

  assert.equal(normal.platform_fee, 19920);
  assert.equal(normal.total_cost, 145420);
  assert.equal(normal.net_profit, 103580);
  assert.equal(normal.margin_pct, 41.6);
  assert.equal(refund.total_loss, 28000);
  assert.equal(refund.net_profit, -28000);
  assert.equal(reship.success_profit, 76080);
  assert.equal(reship.fail_profit, -55500);
  assert.equal(reship.expected_profit, 49764);
  assert.equal(reship.expected_margin_pct, 19.99);
  assert.equal(reship.advantage_vs_refund, 77764);
  assert.equal(reship.extra_cost_vs_normal, 27500);
  assert.equal(result.verdict.code, 'reship_free');
  assert.equal(result.verdict.level, 'ok');
  assert.ok(result.verdict.note.indexOf('Rp 49.764') !== -1);
  assert.ok(result.verdict.note.indexOf('Rp 28.000') !== -1);
  assert.equal(result.comparison.best_option, 'reship');
  assert.equal(result.comparison.extra_orders_to_recover, 0);
});

test('rincian percobaan gagal memisahkan biaya hangus dan risiko rusak', () => {
  const result = analyze({});
  const failed = result.failed_attempt;

  assert.equal(failed.packaging_cost, 3500);
  assert.equal(failed.original_shipping_subsidy, 12000);
  assert.equal(failed.return_shipping_cost, 7000);
  assert.equal(failed.platform_fee_lost, 0);
  assert.equal(failed.damage_loss, 5500);
  assert.equal(failed.total_sunk_cost, 22500);
  assert.equal(result.reship.reship_fixed_cost, 20500);
  assert.equal(result.reship.success_profit_before_fee, 76080);
});

test('titik impas peluang dan skenario memakai peluang saat ini', () => {
  const result = analyze({});

  assert.equal(result.reship.break_even_success_pct, 20.9);
  assert.equal(result.comparison.success_probability_needed_pct, 20.9);
  assert.equal(result.reship.minimum_buyer_fee, 0);
  assert.equal(result.reship.fee_limit, 62250);
  assert.equal(result.scenarios.length, 5);
  assert.deepEqual(
    result.scenarios.map((item) => item.success_pct),
    [60, 70, 80, 90, 100]
  );
  assert.equal(result.scenarios[2].is_current, true);
  assert.equal(result.scenarios[2].expected_profit, 49764);
  assert.equal(result.scenarios[0].expected_profit, 23448);
  assert.equal(result.scenarios[4].expected_profit, 76080);
  assert.equal(result.scenarios[0].status, 'reship');
  assert.equal(result.scenarios[0].advantage_vs_refund, 51448);
});

test('peluang rendah mengubah verdict menjadi refund', () => {
  const result = analyze({ reship_success_pct: 10 });

  assert.equal(result.reship.expected_profit, -42342);
  assert.equal(result.reship.advantage_vs_refund, -14342);
  assert.equal(result.reship.minimum_buyer_fee, 144000);
  assert.equal(result.verdict.code, 'refund');
  assert.equal(result.verdict.level, 'ember');
  assert.equal(result.verdict.label, 'Refund lebih aman');
  assert.equal(result.comparison.best_option, 'refund');
  assert.equal(result.comparison.extra_orders_to_recover, 1);
  assert.ok(result.warnings.join(' ').indexOf('di bawah titik impas') !== -1);
  assert.ok(result.recommendations.join(' ').indexOf('melebihi batas wajar') !== -1);
});

test('ongkir tambahan pembeli dapat menyelamatkan peluang kirim ulang', () => {
  const basic = analyze({ reship_success_pct: 15 });
  const withFee = analyze({ reship_success_pct: 15, buyer_reship_fee: 60000 });
  const highFee = analyze({ buyer_reship_fee: 20000 });

  assert.equal(basic.reship.expected_profit, -35763);
  assert.equal(basic.reship.minimum_buyer_fee, 52000);
  assert.equal(basic.verdict.code, 'reship_with_fee');
  assert.equal(basic.verdict.level, 'signal');
  assert.equal(basic.verdict.label, 'Minta ongkir tambahan sebelum kirim ulang');
  assert.ok(basic.recommendations.join(' ').indexOf('Rp 52.000') !== -1);

  assert.equal(withFee.reship.success_profit, 136080);
  assert.equal(withFee.reship.expected_profit, -26763);
  assert.equal(withFee.reship.advantage_vs_refund, 1237);
  assert.equal(withFee.verdict.code, 'reship_with_fee');
  assert.equal(withFee.verdict.level, 'ok');
  assert.equal(withFee.verdict.label, 'Kirim ulang dengan ongkir tambahan');
  assert.equal(withFee.comparison.best_option, 'reship');
  assert.equal(withFee.warnings.length, 0);

  assert.equal(highFee.reship.success_profit, 96080);
  assert.equal(highFee.reship.expected_profit, 65764);
  assert.equal(highFee.verdict.code, 'reship_with_fee');
  assert.equal(highFee.verdict.level, 'ok');
  assert.equal(highFee.reship.minimum_buyer_fee, 0);
});

test('kirim ulang yang berhasil pun rugi memaksa verdict refund', () => {
  const result = analyze({ unit_cost: 200000 });

  assert.equal(result.normal.net_profit, 13580);
  assert.equal(result.normal.margin_pct, 5.45);
  assert.equal(result.reship.success_profit, -13920);
  assert.equal(result.reship.expected_profit, -23136);
  assert.equal(result.verdict.code, 'refund');
  assert.equal(result.verdict.label, 'Refund lebih aman');
  assert.equal(result.comparison.best_option, 'refund');
  assert.equal(result.comparison.extra_orders_to_recover, 3);
  assert.ok(result.warnings.join(' ').indexOf('berhasil pun rugi') !== -1);
});

test('komisi yang tidak kembali menambah rugi refund dan gagal', () => {
  const result = analyze({ platform_fee_refunded_on_cancel: false });

  assert.equal(result.failed_attempt.platform_fee_lost, 19920);
  assert.equal(result.refund.total_loss, 47920);
  assert.equal(result.reship.fail_profit, -75420);
  assert.equal(result.reship.success_profit, 76080);
  assert.equal(result.reship.expected_profit, 45780);
  assert.equal(result.reship.break_even_success_pct, 18.15);
  assert.ok(result.warnings.join(' ').indexOf('tetap hangus') !== -1);
});

test('risiko rusak, ongkir mahal, margin tipis memicu peringatan', () => {
  const result = analyze({
    damage_pct: 20,
    return_shipping_cost: 20000,
    unit_cost: 240000,
  });
  const text = result.warnings.join(' | ');

  assert.equal(result.failed_attempt.damage_loss, 48000);
  assert.equal(result.refund.total_loss, 83500);
  assert.ok(text.indexOf('Risiko barang rusak 20,00%') !== -1);
  assert.ok(text.indexOf('melebihi 10 persen harga jual') !== -1);
  assert.ok(text.indexOf('Margin pesanan normal hanya') !== -1);
  assert.ok(text.indexOf('Pesanan normal sudah rugi') !== -1);
  assert.equal(result.verdict.code, 'refund');
  assert.equal(result.comparison.extra_orders_to_recover, null);
});

test('peluang nol menangani pembagian tanpa angka tidak terhingga', () => {
  const result = analyze({ reship_success_pct: 0 });

  assert.equal(result.reship.expected_profit, -55500);
  assert.equal(result.reship.break_even_buyer_fee, null);
  assert.equal(result.reship.minimum_buyer_fee, null);
  assert.equal(result.reship.fee_gap, null);
  assert.equal(result.verdict.code, 'refund');
  assert.equal(result.scenarios.length, 3);
  assert.ok(result.warnings.join(' ').indexOf('Peluang berhasil 0 persen') !== -1);
});

test('validasi menolak harga, biaya, persentase, label, dan boolean tidak valid', () => {
  assert.throws(() => analyze({ order_price: 0 }), /lebih dari 0/);
  assert.throws(() => analyze({ order_price: -5 }), /lebih dari 0/);
  assert.throws(() => analyze({ packaging_cost: -1 }), /tidak boleh negatif/);
  assert.throws(() => analyze({ reship_shipping_cost: 'abc' }), /angka yang valid/);
  assert.throws(() => analyze({ platform_fee_pct: 101 }), /0 dan 100 persen/);
  assert.throws(() => analyze({ damage_pct: -1 }), /0 dan 100 persen/);
  assert.throws(() => analyze({ reship_success_pct: 120 }), /0 dan 100 persen/);
  assert.throws(
    () => analyze({ platform_fee_refunded_on_cancel: 'mungkin' }),
    /ya atau tidak/
  );
  assert.throws(
    () => analyze({ product_label: 'x'.repeat(81) }),
    /maksimal 80 karakter/
  );
  assert.throws(
    () => analyze({ handling_cost: 1000000000001 }),
    /melebihi batas/
  );
  assert.throws(() => analyze({ buyer_reship_fee: true }), /berupa angka/);
});

test('normalisasi mengisi default dan membaca angka serta boolean teks', () => {
  const input = tool.normalizeInput({
    product_label: '  Tas kanvas   hitam  ',
    platform_fee_pct: '10.5',
    platform_fee_refunded_on_cancel: 'tidak',
    reship_success_pct: '65',
    handling_cost: '',
  });

  assert.equal(input.product_label, 'Tas kanvas hitam');
  assert.equal(input.platform_fee_pct, 10.5);
  assert.equal(input.platform_fee_refunded_on_cancel, false);
  assert.equal(input.reship_success_pct, 65);
  assert.equal(input.handling_cost, 2000);
  assert.equal(input.order_price, 249000);

  const fromEmpty = tool.normalizeInput(null);
  assert.equal(fromEmpty.product_label, 'Jaket denim oversize');
  assert.equal(fromEmpty.platform_fee_refunded_on_cancel, true);
});

test('format angka dan rupiah memakai aturan Indonesia', () => {
  assert.equal(tool.formatRupiah(49764), 'Rp 49.764');
  assert.equal(tool.formatRupiah(-28000), '-Rp 28.000');
  assert.equal(tool.formatPct(20.9), '20,90%');
  assert.equal(tool.formatPct(null), 'tidak tersedia');
  assert.equal(tool.formatNumber(1234567.8, 1), '1.234.567,8');
  assert.equal(tool.round2(19.994), 19.99);
});

test('CSV memuat ringkasan, keputusan, dan lima skenario', () => {
  const csv = tool.csvRows(tool.example());
  const lines = csv.split('\n');

  assert.equal(lines[0], 'Pesanan,Nama produk,Jaket denim oversize');
  assert.ok(csv.indexOf('Pesanan,Laba normal (Rp),103580') !== -1);
  assert.ok(csv.indexOf('Refund,Total kerugian (Rp),28000') !== -1);
  assert.ok(csv.indexOf('Kirim ulang,Laba harapan (Rp),49764') !== -1);
  assert.ok(csv.indexOf('Kirim ulang,Titik impas peluang berhasil (%),20.9') !== -1);
  assert.ok(csv.indexOf('Keputusan,Verdict,Kirim ulang gratis lebih untung') !== -1);
  assert.equal(
    lines.filter((line) => line.indexOf('Skenario peluang 80%') === 0).length,
    3
  );
  assert.equal(
    lines.filter((line) => line.indexOf('Skenario peluang ') === 0).length,
    15
  );

  const escaped = tool.csvRows(
    Object.assign({}, tool.example(), { product_label: 'Jaket, denim "premium"' })
  );
  assert.ok(escaped.indexOf('Pesanan,Nama produk,"Jaket, denim ""premium"""') !== -1);
});

test('sumber tidak memakai em dash atau en dash dan UI mematuhi token', () => {
  const files = [
    path.join(__dirname, '..', 'lib', 'kirimUlang.js'),
    path.join(__dirname, '..', 'server.js'),
    path.join(__dirname, '..', 'public', 'index.html'),
    path.join(__dirname, '..', 'README.md'),
  ];

  files.forEach((file) => {
    const text = fs.readFileSync(file, 'utf8');
    assert.equal(text.indexOf(EM_DASH), -1, file + ' memakai em dash');
    assert.equal(text.indexOf(EN_DASH), -1, file + ' memakai en dash');
  });

  const html = fs.readFileSync(
    path.join(__dirname, '..', 'public', 'index.html'), 'utf8'
  );
  assert.ok(html.indexOf('--signal: #2231dd') !== -1);
  assert.ok(html.indexOf('prefers-reduced-motion') !== -1);
  assert.ok(html.indexOf('localStorage.getItem(\'theme\')') !== -1);
  assert.ok(html.indexOf('border-radius: 28px') !== -1);
});

test('API menyajikan health, meta, contoh, analisis, indeks, dan CSV', async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  const port = server.address().port;
  const root = 'http://127.0.0.1:' + port;

  const index = await fetch(root + '/');
  assert.equal(index.status, 200);
  assert.ok((await index.text()).indexOf('Kalkulator Kirim Ulang Paket') !== -1);

  const health = await fetch(root + '/api/health');
  assert.equal(health.status, 200);
  assert.equal((await health.json()).service, 'kalkulator-kirim-ulang');

  const meta = await fetch(root + '/api/meta');
  assert.equal(meta.status, 200);
  assert.equal((await meta.json()).limits.max_buyer_fee_pct, 25);

  const example = await fetch(root + '/api/example');
  assert.equal(example.status, 200);
  assert.equal((await example.json()).order_price, 249000);

  const analysis = await fetch(root + '/api/analyze', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(tool.example()),
  });
  const body = await analysis.json();
  assert.equal(analysis.status, 200);
  assert.equal(body.reship.expected_profit, 49764);
  assert.equal(body.scenarios.length, 5);

  const exported = await fetch(root + '/api/export', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(tool.example()),
  });
  assert.equal(exported.status, 200);
  assert.match(exported.headers.get('content-type'), /text\/csv/);
  assert.ok((await exported.text()).indexOf('Refund,Total kerugian (Rp),28000') !== -1);
});

test('API menolak input tidak valid, JSON rusak, dan payload besar', async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  const port = server.address().port;
  const root = 'http://127.0.0.1:' + port;

  const invalid = await fetch(root + '/api/analyze', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ order_price: 0 }),
  });
  assert.equal(invalid.status, 400);
  assert.match((await invalid.json()).error, /lebih dari 0/);

  const badJson = await fetch(root + '/api/analyze', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{"order_price":',
  });
  assert.equal(badJson.status, 400);
  assert.match((await badJson.json()).error, /JSON tidak valid/);

  const missing = await fetch(root + '/api/tidak-ada');
  assert.equal(missing.status, 404);
  assert.match((await missing.json()).error, /tidak ditemukan/);

  const huge = await fetch(root + '/api/analyze', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ product_label: 'x'.repeat(70000) }),
  });
  assert.equal(huge.status, 413);
  assert.match((await huge.json()).error, /terlalu besar/);
});
