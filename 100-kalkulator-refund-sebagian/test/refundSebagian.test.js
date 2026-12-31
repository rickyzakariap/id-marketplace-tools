'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../server');
const tool = require('../lib/refundSebagian');

const EM_DASH = String.fromCharCode(0x2014);
const EN_DASH = String.fromCharCode(0x2013);

function analyze(overrides) {
  return tool.analyze(Object.assign({}, tool.example(), overrides || {}));
}

test('meta memuat batas, label, rumus, dan asumsi', () => {
  const data = tool.meta();

  assert.equal(data.limits.max_order_price, 1000000000000);
  assert.equal(data.limits.max_label_length, 80);
  assert.deepEqual(data.scenario_multipliers, [0.5, 0.75, 1, 1.25, 1.5]);
  assert.equal(data.status_labels.partial_refund, 'Refund sebagian');
  assert.equal(data.status_labels.full_return, 'Retur barang');
  assert.equal(data.verdict_labels.partial_refund, 'Terima refund sebagian');
  assert.equal(data.verdict_labels.full_return, 'Minta barang diretur');
  assert.ok(data.normal_formula.indexOf('laba normal') === 0);
  assert.ok(data.partial_formula.indexOf('laba refund sebagian') === 0);
  assert.ok(data.return_formula.indexOf('laba retur') === 0);
  assert.ok(data.break_even_formula.indexOf('refund maksimal') === 0);
  assert.ok(data.assumptions.length >= 10);
  assert.ok(data.scope_note.indexOf('tidak menetapkan tarif') !== -1);
  assert.ok(data.disclaimer.indexOf('Cocokkan komisi') !== -1);
});

test('contoh bawaan menghitung laba normal, refund sebagian, dan retur', () => {
  const result = analyze({});
  const normal = result.normal;
  const partial = result.partial_refund;
  const fullReturn = result.full_return;
  const comparison = result.comparison;

  assert.equal(normal.platform_fee, 23120);
  assert.equal(normal.total_cost, 174120);
  assert.equal(normal.net_profit, 114880);
  assert.equal(normal.margin_pct, 39.75);

  assert.equal(partial.refund_amount, 45000);
  assert.equal(partial.refund_pct_of_price, 15.57);
  assert.equal(partial.fee_remaining, 19520);
  assert.equal(partial.fee_refunded, 3600);
  assert.equal(partial.net_profit, 73480);
  assert.equal(partial.loss_vs_normal, 41400);
  assert.equal(partial.margin_pct, 25.43);

  assert.equal(fullReturn.fee_lost, 0);
  assert.equal(fullReturn.salvage_value, 114750);
  assert.equal(fullReturn.stock_loss, 20250);
  assert.equal(fullReturn.net_profit, -57250);
  assert.equal(fullReturn.loss_vs_normal, 172130);
  assert.equal(fullReturn.margin_pct, -19.81);

  assert.equal(comparison.best_option, 'partial_refund');
  assert.equal(comparison.advantage_vs_return, 130730);
  assert.equal(comparison.break_even_partial_refund, 187097.83);
  assert.equal(comparison.max_safe_partial_refund, 187000);
  assert.equal(comparison.margin_of_safety, 142097.83);
  assert.equal(comparison.extra_orders_to_recover, 0);

  assert.equal(result.verdict.code, 'partial_refund');
  assert.equal(result.verdict.level, 'ok');
  assert.equal(result.verdict.label, 'Terima refund sebagian');
  assert.ok(result.verdict.note.indexOf('Rp 73.480') !== -1);
  assert.ok(result.verdict.note.indexOf('Rp 130.730') !== -1);
});

test('skenario memakai lima nominal di sekitar tawaran pembeli', () => {
  const result = analyze({});

  assert.equal(result.scenarios.length, 5);
  assert.deepEqual(
    result.scenarios.map((item) => item.refund_amount),
    [22500, 33750, 45000, 56250, 67500]
  );
  assert.equal(result.scenarios[2].is_current, true);
  assert.equal(result.scenarios[0].partial_profit, 94180);
  assert.equal(result.scenarios[0].advantage_vs_return, 151430);
  assert.equal(result.scenarios[2].partial_profit, 73480);
  assert.equal(result.scenarios[4].partial_profit, 52780);
  assert.ok(result.scenarios.every((item) => item.status === 'partial_refund'));
});

test('refund sebagian terlalu besar memicu verdict retur', () => {
  const result = analyze({ partial_refund_amount: 200000 });
  const text = result.warnings.join(' | ');

  assert.equal(result.partial_refund.net_profit, -69120);
  assert.equal(result.full_return.net_profit, -57250);
  assert.equal(result.comparison.advantage_vs_return, -11870);
  assert.equal(result.comparison.best_option, 'full_return');
  assert.equal(result.verdict.code, 'full_return');
  assert.equal(result.verdict.level, 'ember');
  assert.equal(result.verdict.label, 'Minta barang diretur');
  assert.ok(result.verdict.note.indexOf('Rp 11.870') !== -1);
  assert.ok(text.indexOf('melebihi batas aman') !== -1);
  assert.ok(text.indexOf('harga jual sudah cukup besar') !== -1);
  assert.ok(
    result.recommendations.join(' ').indexOf('Tolak refund sebagian') !== -1
  );
  assert.ok(
    result.recommendations.join(' ').indexOf('Rp 187.000') !== -1
  );
  assert.equal(result.scenarios[2].status, 'full_return');
  assert.equal(result.scenarios[3].status, 'full_return');
  assert.equal(result.scenarios[4].refund_amount, 289000);
});

test('komisi yang tidak kembali mengubah laba dan batas aman', () => {
  const result = analyze({ fee_refunded_on_refund: false });
  const text = result.warnings.join(' | ');

  assert.equal(result.partial_refund.fee_remaining, 23120);
  assert.equal(result.partial_refund.fee_refunded, 0);
  assert.equal(result.partial_refund.net_profit, 69880);
  assert.equal(result.partial_refund.loss_vs_normal, 45000);
  assert.equal(result.full_return.fee_lost, 23120);
  assert.equal(result.full_return.net_profit, -80370);
  assert.equal(result.full_return.loss_vs_normal, 195250);
  assert.equal(result.comparison.advantage_vs_return, 150250);
  assert.equal(result.comparison.break_even_partial_refund, 195250);
  assert.equal(result.comparison.max_safe_partial_refund, 195000);
  assert.equal(result.verdict.code, 'partial_refund');
  assert.ok(text.indexOf('tetap hangus') !== -1);
});

test('barang rusak total membuat retur mahal dan batas aman mencapai harga jual', () => {
  const result = analyze({ restock_value_pct: 0 });
  const text = result.warnings.join(' | ');

  assert.equal(result.full_return.salvage_value, 0);
  assert.equal(result.full_return.stock_loss, 135000);
  assert.equal(result.full_return.net_profit, -172000);
  assert.equal(result.comparison.advantage_vs_return, 245480);
  assert.equal(result.comparison.break_even_partial_refund, 289000);
  assert.equal(result.comparison.max_safe_partial_refund, 289000);
  assert.equal(result.comparison.margin_of_safety, 244000);
  assert.equal(result.verdict.code, 'partial_refund');
  assert.ok(text.indexOf('Nilai barang kembali hanya 0,00%') !== -1);
  assert.ok(text.indexOf('Nilai barang kembali 0 persen') !== -1);
  assert.ok(
    result.recommendations.join(' ').indexOf('mencapai harga jual penuh') !== -1
  );
});

test('komisi 100 persen menangani kemiringan nol tanpa angka tidak terhingga', () => {
  const returned = analyze({ platform_fee_pct: 100 });
  const lost = analyze({
    platform_fee_pct: 100,
    fee_refunded_on_refund: false,
  });

  assert.equal(returned.partial_refund.net_profit, -151000);
  assert.equal(returned.full_return.net_profit, -57250);
  assert.equal(returned.comparison.break_even_partial_refund, 0);
  assert.equal(returned.comparison.max_safe_partial_refund, 0);
  assert.equal(returned.verdict.code, 'full_return');
  assert.ok(
    returned.recommendations.join(' ').indexOf('Batas aman refund sebagian Rp 0') !== -1
  );

  assert.equal(lost.partial_refund.net_profit, -196000);
  assert.equal(lost.full_return.net_profit, -346250);
  assert.equal(lost.comparison.break_even_partial_refund, 195250);
  assert.equal(lost.comparison.max_safe_partial_refund, 195000);
  assert.equal(lost.verdict.code, 'partial_refund');
});

test('validasi menolak angka, persentase, label, dan boolean tidak valid', () => {
  assert.throws(() => analyze({ order_price: 0 }), /lebih dari 0/);
  assert.throws(() => analyze({ order_price: -5 }), /lebih dari 0/);
  assert.throws(() => analyze({ unit_cost: -1 }), /tidak boleh negatif/);
  assert.throws(() => analyze({ partial_refund_amount: 300000 }), /melebihi harga jual/);
  assert.throws(() => analyze({ partial_refund_amount: -1 }), /tidak boleh negatif/);
  assert.throws(() => analyze({ inspection_cost: 'abc' }), /angka yang valid/);
  assert.throws(() => analyze({ platform_fee_pct: 101 }), /0 dan 100 persen/);
  assert.throws(() => analyze({ restock_value_pct: -1 }), /0 dan 100 persen/);
  assert.throws(() => analyze({ fee_refunded_on_refund: 'mungkin' }), /ya atau tidak/);
  assert.throws(
    () => analyze({ product_label: 'x'.repeat(81) }),
    /maksimal 80 karakter/
  );
  assert.throws(
    () => analyze({ return_shipping_cost: 1000000000001 }),
    /melebihi batas/
  );
  assert.throws(() => analyze({ packaging_cost: true }), /berupa angka/);
});

test('normalisasi mengisi default dan membaca angka serta boolean teks', () => {
  const input = tool.normalizeInput({
    product_label: '  Tas kanvas   hitam  ',
    order_price: '150000',
    partial_refund_amount: '25000',
    fee_refunded_on_refund: 'tidak',
    restock_value_pct: '75',
  });

  assert.equal(input.product_label, 'Tas kanvas hitam');
  assert.equal(input.order_price, 150000);
  assert.equal(input.partial_refund_amount, 25000);
  assert.equal(input.fee_refunded_on_refund, false);
  assert.equal(input.restock_value_pct, 75);
  assert.equal(input.platform_fee_pct, 8);
  assert.equal(input.return_shipping_cost, 18000);
  assert.equal(tool.normalizeInput({}).product_label, 'Sepatu lari mesh');
  assert.equal(tool.example().partial_refund_amount, 45000);
});

test('format angka memakai pemisah Indonesia', () => {
  assert.equal(tool.formatNumber(1250000, 0), '1.250.000');
  assert.equal(tool.formatNumber(39.756, 2), '39,76');
  assert.equal(tool.formatRupiah(187097.83), 'Rp 187.098');
  assert.equal(tool.formatRupiah(-45000), '-Rp 45.000');
  assert.equal(tool.formatPct(39.75), '39,75%');
  assert.equal(tool.formatPct(null), 'tidak tersedia');
  assert.equal(tool.round2(1.005), 1.01);
});

test('CSV memuat ringkasan, keputusan, skenario, dan escape yang benar', () => {
  const csv = tool.csvRows(Object.assign({}, tool.example(), {
    product_label: 'Sepatu, "lari"',
  }));
  const lines = csv.split('\n');

  assert.ok(lines.indexOf('Pesanan,Nama produk,"Sepatu, ""lari"""') !== -1);
  assert.ok(lines.indexOf('Pesanan,Laba normal (Rp),114880') !== -1);
  assert.ok(lines.indexOf('Refund sebagian,Laba bersih (Rp),73480') !== -1);
  assert.ok(lines.indexOf('Retur barang,Laba bersih (Rp),-57250') !== -1);
  assert.ok(lines.indexOf('Keputusan,Verdict,Terima refund sebagian') !== -1);
  assert.ok(lines.indexOf('Keputusan,Batas aman dibulatkan (Rp),187000') !== -1);
  assert.ok(lines.indexOf('Skenario refund 45.000,Laba bersih (Rp),73480') !== -1);
  assert.ok(lines.indexOf('Skenario refund 45.000,Status,Refund sebagian') !== -1);
  assert.ok(lines.length > 30);
  assert.ok(csv.indexOf('\r') === -1);
});

test('tidak ada em dash atau en dash di kode, UI, dan README', () => {
  const root = path.join(__dirname, '..');
  const files = [
    'lib/refundSebagian.js',
    'server.js',
    'public/index.html',
    'README.md',
  ];
  files.forEach((file) => {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    assert.equal(text.indexOf(EM_DASH), -1, file + ' memuat em dash');
    assert.equal(text.indexOf(EN_DASH), -1, file + ' memuat en dash');
  });

  const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
  assert.ok(html.indexOf('--surface: #f7f7f6;') !== -1);
  assert.ok(html.indexOf('--signal: #2231dd;') !== -1);
  assert.ok(html.indexOf('border-radius: 28px;') !== -1);
  assert.ok(html.indexOf('prefers-reduced-motion') !== -1);
  assert.ok(html.indexOf('document.documentElement.dataset.theme') !== -1);
});

test('API mengembalikan hasil analisis dan export CSV', async () => {
  const server = app.listen(0);
  const { port } = server.address();
  const base = 'http://127.0.0.1:' + port;
  try {
    const health = await fetch(base + '/api/health');
    assert.equal(health.status, 200);
    assert.equal((await health.json()).status, 'ok');

    const metaResponse = await fetch(base + '/api/meta');
    assert.equal(metaResponse.status, 200);
    assert.equal((await metaResponse.json()).limits.max_percentage, 100);

    const exampleResponse = await fetch(base + '/api/example');
    assert.equal(exampleResponse.status, 200);
    const exampleData = await exampleResponse.json();
    assert.equal(exampleData.order_price, 289000);

    const analyzeResponse = await fetch(base + '/api/analyze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(exampleData),
    });
    const body = await analyzeResponse.json();
    assert.equal(analyzeResponse.status, 200);
    assert.equal(body.verdict.code, 'partial_refund');
    assert.equal(body.comparison.advantage_vs_return, 130730);

    const exportResponse = await fetch(base + '/api/export', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(exampleData),
    });
    assert.equal(exportResponse.status, 200);
    assert.ok(
      exportResponse.headers.get('content-type').indexOf('text/csv') !== -1
    );
    const buffer = Buffer.from(await exportResponse.arrayBuffer());
    assert.deepEqual(Array.from(buffer.subarray(0, 3)), [0xEF, 0xBB, 0xBF]);
    const csv = buffer.subarray(3).toString('utf8');
    assert.ok(csv.indexOf('Keputusan,Verdict,Terima refund sebagian') !== -1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('API menolak input buruk, JSON rusak, payload besar, dan endpoint asing', async () => {
  const server = app.listen(0);
  const { port } = server.address();
  const base = 'http://127.0.0.1:' + port;
  try {
    const invalid = await fetch(base + '/api/analyze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ order_price: 0 }),
    });
    assert.equal(invalid.status, 400);
    assert.ok((await invalid.json()).error.indexOf('lebih dari 0') !== -1);

    const badJson = await fetch(base + '/api/analyze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"order_price":',
    });
    assert.equal(badJson.status, 400);
    assert.equal((await badJson.json()).error, 'Format JSON tidak valid.');

    const big = await fetch(base + '/api/analyze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ product_label: 'x'.repeat(70000) }),
    });
    assert.equal(big.status, 413);
    assert.ok((await big.json()).error.indexOf('64 KB') !== -1);

    const missing = await fetch(base + '/api/tidak-ada');
    assert.equal(missing.status, 404);
    assert.equal((await missing.json()).error, 'Endpoint tidak ditemukan.');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
