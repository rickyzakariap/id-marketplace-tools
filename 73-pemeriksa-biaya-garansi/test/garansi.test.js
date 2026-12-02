'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const tool = require('../lib/garansi');

function base(overrides) {
  return Object.assign({}, tool.example(), overrides || {});
}

function analyze(overrides) {
  return tool.analyze(base(overrides));
}

test('meta memuat batas, skenario, rumus, dan asumsi', () => {
  const data = tool.meta();
  assert.deepEqual(data.scenario_claim_rates, [2, 4, 6, 8, 12, 18]);
  assert.equal(data.limits.max_warranty_months, 60);
  assert.equal(data.limits.max_claim_rate_pct, 100);
  assert.equal(data.reserve_status_labels.short, 'Cadangan kurang');
  assert.equal(data.claim_status_labels.above_target, 'Di atas target');
  assert.ok(data.formula.indexOf('biaya klaim') !== -1);
  assert.ok(data.unit_formula.indexOf('biaya per unit') !== -1);
  assert.ok(data.reserve_formula.indexOf('target cadangan') !== -1);
  assert.ok(data.limit_formula.indexOf('batas klaim') !== -1);
  assert.ok(data.assumptions.length >= 10);
  assert.ok(data.scope_note.indexOf('tidak menetapkan') !== -1);
  assert.ok(data.disclaimer.indexOf('bukan laporan akuntansi') !== -1);
});

test('contoh menghitung klaim, komponen biaya, dan biaya per unit', () => {
  const result = analyze({});
  const current = result.current;

  assert.equal(current.claims_per_month, 18);
  assert.equal(current.replacement_claims, 10.8);
  assert.equal(current.repair_claims, 7.2);
  assert.equal(current.replacement_cost_total, 1620000);
  assert.equal(current.repair_cost_total, 324000);
  assert.equal(current.shipping_cost_total, 432000);
  assert.equal(current.admin_cost_total, 144000);
  assert.equal(current.monthly_cost, 2520000);
  assert.equal(current.annual_cost, 30240000);
  assert.equal(current.cost_per_unit, 8400);
  assert.equal(current.cost_pct_of_price, 3.36);
  assert.equal(current.cost_per_claim, 140000);
});

test('operasional dan profit setelah garansi dihitung', () => {
  const result = analyze({});
  const operations = result.operations;

  assert.equal(operations.revenue, 75000000);
  assert.equal(operations.platform_fee, 6000000);
  assert.equal(operations.product_cost, 42000000);
  assert.equal(operations.other_cost, 1800000);
  assert.equal(operations.gross_profit_before_warranty, 25200000);
  assert.equal(result.profit.net_profit, 22680000);
  assert.equal(result.profit.net_margin_pct, 30.24);
});

test('margin dan batas klaim dihitung dari target margin', () => {
  const result = analyze({});
  const margins = result.margins;

  assert.equal(margins.gross_margin_per_unit, 84000);
  assert.equal(margins.target_margin_per_unit, 62500);
  assert.equal(margins.warranty_budget_per_unit, 21500);
  assert.equal(margins.max_claims_per_month, 46.07);
  assert.equal(margins.max_claim_rate_pct, 15.36);
  assert.equal(margins.break_even_claim_rate_pct, 60);
  assert.equal(margins.required_price_for_target, 230447.76);
  assert.equal(margins.price_gap, -19552.24);
});

test('target cadangan dan estimasi kewajiban garansi dipisahkan', () => {
  const result = analyze({});
  const reserve = result.reserve;

  assert.equal(reserve.target, 7560000);
  assert.equal(reserve.gap, 4560000);
  assert.equal(reserve.coverage_months, 1.19);
  assert.equal(reserve.full_liability, 30240000);
  assert.equal(reserve.liability_gap, 27240000);
  assert.equal(reserve.liability_coverage_pct, 9.92);
  assert.equal(reserve.status, 'short');
  assert.equal(reserve.status_label, 'Cadangan kurang');
});

test('enam skenario klaim menandai aman, di atas target, dan rugi', () => {
  const result = analyze({});
  assert.deepEqual(
    result.scenarios.map((item) => item.claim_rate_pct),
    [2, 4, 6, 8, 12, 18]
  );
  assert.deepEqual(
    result.scenarios.map((item) => item.monthly_cost),
    [840000, 1680000, 2520000, 3360000, 5040000, 7560000]
  );
  assert.deepEqual(
    result.scenarios.map((item) => item.net_profit),
    [24360000, 23520000, 22680000, 21840000, 20160000, 17640000]
  );
  assert.deepEqual(
    result.scenarios.map((item) => item.net_margin_pct),
    [32.48, 31.36, 30.24, 29.12, 26.88, 23.52]
  );
  assert.deepEqual(
    result.scenarios.map((item) => item.status),
    ['safe', 'safe', 'safe', 'safe', 'safe', 'above_target']
  );
  assert.equal(result.scenarios[2].is_actual, true);
});

test('cadangan kurang menghasilkan verdict merah dan saran nominal', () => {
  const result = analyze({});
  assert.equal(result.verdict.level, 'ember');
  assert.equal(result.verdict.label, 'Cadangan garansi kurang');
  assert.ok(result.verdict.note.indexOf('Rp 4.560.000') !== -1);
  assert.ok(result.verdict.note.indexOf('Rp 30.240.000') !== -1);
  assert.ok(
    result.warnings.some((item) => item.indexOf('Rp 4.560.000') !== -1)
  );
  assert.ok(
    result.warnings.some((item) => item.indexOf('masa garansi 12 bulan') !== -1)
  );
  assert.ok(
    result.recommendations.some((item) => item.indexOf('Sisihkan Rp 4.560.000') !== -1)
  );
  assert.ok(
    result.recommendations.some((item) => item.indexOf('15,36 persen') !== -1)
  );
});

test('klaim tinggi dengan cadangan cukup memberi verdict kuning', () => {
  const result = analyze({ claim_rate_pct: 18, current_reserve: 30000000 });
  assert.equal(result.reserve.status, 'ok');
  assert.equal(result.profit.net_profit, 17640000);
  assert.equal(result.verdict.level, 'signal');
  assert.equal(result.verdict.label, 'Klaim di atas target margin');
  assert.ok(
    result.warnings.some((item) => item.indexOf('di atas batas') !== -1)
  );
});

test('klaim melewati titik balik menghasilkan rugi', () => {
  const result = analyze({ claim_rate_pct: 70, current_reserve: 100000000 });
  assert.equal(result.current.monthly_cost, 29400000);
  assert.equal(result.profit.net_profit, -4200000);
  assert.equal(result.profit.net_margin_pct, -5.6);
  assert.equal(result.verdict.level, 'ember');
  assert.equal(result.verdict.label, 'Rugi setelah klaim garansi');
  assert.ok(
    result.warnings.some((item) => item.indexOf('melewati titik balik') !== -1)
  );
});

test('unit nol tidak menghasilkan NaN atau pembagian nol', () => {
  const result = analyze({ units_sold_per_month: 0 });
  assert.equal(result.current.claims_per_month, 0);
  assert.equal(result.current.monthly_cost, 0);
  assert.equal(result.current.cost_per_unit, null);
  assert.equal(result.current.cost_per_claim, null);
  assert.equal(result.reserve.target, 0);
  assert.equal(result.reserve.coverage_months, null);
  assert.equal(result.reserve.status, 'ok');
  assert.equal(result.profit.net_profit, 0);
  assert.equal(result.profit.net_margin_pct, 0);
  assert.equal(result.verdict.label, 'Belum ada penjualan');
  assert.ok(
    result.warnings.some((item) => item.indexOf('Belum ada unit terjual') !== -1)
  );
});

test('input salah ditolak dengan pesan yang jelas', () => {
  assert.throws(
    () => analyze({ units_sold_per_month: 1.5 }),
    /Unit terjual per bulan harus bilangan bulat/
  );
  assert.throws(
    () => analyze({ selling_price: 0 }),
    /Harga jual harus lebih dari 0/
  );
  assert.throws(
    () => analyze({ unit_cost: -1 }),
    /HPP per unit harus berupa angka/
  );
  assert.throws(
    () => analyze({ warranty_months: 0 }),
    /Masa garansi harus bilangan bulat 1/
  );
  assert.throws(
    () => analyze({ warranty_months: 61 }),
    /Masa garansi maksimal 60 bulan/
  );
  assert.throws(
    () => analyze({ claim_rate_pct: 101 }),
    /Tingkat klaim maksimal 100 persen/
  );
  assert.throws(
    () => analyze({ replacement_share_pct: 101 }),
    /Porsi penggantian maksimal 100 persen/
  );
  assert.throws(
    () => analyze({ replacement_cost: -1 }),
    /Biaya unit pengganti harus berupa angka/
  );
  assert.throws(
    () => analyze({ repair_cost: -1 }),
    /Biaya perbaikan harus berupa angka/
  );
  assert.throws(
    () => analyze({ shipping_cost_per_claim: -1 }),
    /Ongkir per klaim harus berupa angka/
  );
  assert.throws(
    () => analyze({ admin_cost_per_claim: -1 }),
    /Biaya admin per klaim harus berupa angka/
  );
  assert.throws(
    () => analyze({ reserve_months: 37 }),
    /Bulan cadangan maksimal 36 bulan/
  );
  assert.throws(
    () => analyze({ current_reserve: -1 }),
    /Cadangan saat ini harus berupa angka/
  );
  assert.throws(
    () => analyze({ target_margin_pct: 91 }),
    /Target margin maksimal 90 persen/
  );
  assert.throws(
    () => analyze({ platform_fee_pct: 41 }),
    /Komisi platform maksimal 40 persen/
  );
  assert.throws(
    () => analyze({ other_cost_per_unit: -1 }),
    /Biaya lain per unit harus berupa angka/
  );
  assert.throws(
    () => analyze({ target_margin_pct: 85, platform_fee_pct: 20 }),
    /harus kurang dari 100 persen/
  );
});

test('normalisasi memberi nilai aman untuk field opsional', () => {
  const input = tool.normalizeInput({});
  assert.equal(input.product_label, '');
  assert.equal(input.units_sold_per_month, 300);
  assert.equal(input.selling_price, 250000);
  assert.equal(input.unit_cost, 140000);
  assert.equal(input.warranty_months, 12);
  assert.equal(input.claim_rate_pct, 6);
  assert.equal(input.replacement_share_pct, 60);
  assert.equal(input.replacement_cost, 150000);
  assert.equal(input.repair_cost, 45000);
  assert.equal(input.shipping_cost_per_claim, 24000);
  assert.equal(input.admin_cost_per_claim, 8000);
  assert.equal(input.reserve_months, 3);
  assert.equal(input.current_reserve, 3000000);
  assert.equal(input.target_margin_pct, 25);
  assert.equal(input.platform_fee_pct, 8);
  assert.equal(input.other_cost_per_unit, 6000);
});

test('CSV memuat enam skenario dan menetralkan formula', () => {
  const csv = tool.csvRows(base({ product_label: '=SUM(A1)' }));
  const lines = csv.split('\n');
  assert.equal(lines.length, 7);
  assert.ok(lines[0].indexOf('biaya_per_unit') !== -1);
  assert.ok(lines[0].indexOf('cadangan_target') !== -1);
  assert.ok(csv.indexOf("'=SUM(A1)") !== -1);
  assert.ok(csv.indexOf('2520000') !== -1);
  assert.ok(csv.indexOf('above_target') !== -1);
});

test('semua keluaran bebas em dash dan en dash', () => {
  const texts = [
    JSON.stringify(tool.meta()),
    JSON.stringify(tool.example()),
    JSON.stringify(tool.analyze(tool.example())),
    tool.csvRows(tool.example()),
    tool.analyze(base({ claim_rate_pct: 70 })).recommendations.join(' '),
    tool.analyze(base({ current_reserve: 30000000 })).warnings.join(' '),
  ];
  texts.forEach((text) => {
    assert.equal(text.indexOf('\u2014'), -1, 'em dash ditemukan');
    assert.equal(text.indexOf('\u2013'), -1, 'en dash ditemukan');
  });
});

test('API mengembalikan contoh, analisis, dan CSV', async () => {
  const app = require('../server');
  const server = app.listen(0);
  const { port } = server.address();

  try {
    const health = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(health.status, 200);

    const example = await fetch(
      `http://127.0.0.1:${port}/api/example`
    ).then((res) => res.json());
    assert.equal(example.units_sold_per_month, 300);

    const analyzed = await fetch(`http://127.0.0.1:${port}/api/analyze`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(example),
    }).then((res) => res.json());
    assert.equal(analyzed.current.monthly_cost, 2520000);
    assert.equal(analyzed.verdict.label, 'Cadangan garansi kurang');

    const exported = await fetch(`http://127.0.0.1:${port}/api/export`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(example),
    });
    assert.equal(exported.status, 200);
    assert.ok(exported.headers.get('content-type').indexOf('text/csv') !== -1);

    const invalid = await fetch(`http://127.0.0.1:${port}/api/analyze`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ units_sold_per_month: -1 }),
    });
    assert.equal(invalid.status, 400);
  } finally {
    server.close();
  }
});
