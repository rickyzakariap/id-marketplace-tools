'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../server');
const tool = require('../lib/update-massal');

const EM_DASH = String.fromCharCode(0x2014);
const EN_DASH = String.fromCharCode(0x2013);

function base(overrides) {
  return Object.assign({}, tool.example(), overrides || {});
}

test('meta memuat batas, mode pembulatan, status, rumus, dan asumsi', () => {
  const data = tool.meta();

  assert.equal(data.limits.max_rows, 1000);
  assert.equal(data.limits.max_fee_pct, 60);
  assert.deepEqual(
    data.rounding_modes.map((item) => item.code),
    ['none', 'seratus', 'sembilan_ratus']
  );
  assert.equal(data.row_status_labels.safe, 'Aman');
  assert.equal(data.row_status_labels.below_floor, 'Rugi');
  assert.ok(data.csv_columns.includes('harga_baru'));
  assert.ok(data.csv_columns.includes('status'));
  assert.ok(data.formulas.break_even_price.indexOf('harga impas') === 0);
  assert.ok(data.formulas.target_margin_price.indexOf('harga target') === 0);
  assert.ok(data.assumptions.length >= 10);
  assert.ok(data.scope_note.indexOf('tidak mengunggah') !== -1);
  assert.ok(data.disclaimer.indexOf('Cocokkan harga') !== -1);
});

test('parseTableText membaca CSV, titik koma, tab, kutip, dan angka Indonesia', () => {
  const csv = tool.parseTableText(
    'kode;nama produk;stok;harga;hpp\n' +
    'A-1;"Kaos; Polos";10;"Rp 129.000";62000\n'
  );
  assert.equal(csv.length, 1);
  assert.equal(csv[0].sku, 'A-1');
  assert.equal(csv[0].name, 'Kaos; Polos');
  assert.equal(tool.parseNumber(csv[0].price), 129000);
  assert.equal(tool.parseNumber(csv[0].unit_cost), 62000);

  const tab = tool.parseTableText(
    'sku\tnama\tstok\tharga\thpp\tharga_baru\n' +
    'B-2\tKemeja\t4\t250.000\t135.000\t299000\n'
  );
  assert.equal(tab[0].sku, 'B-2');
  assert.equal(tab[0].target_price, '299000');

  const positional = tool.parseTableText(
    'C-3,Tote,5,89000,66000,10,\n'
  );
  assert.equal(positional[0].target_stock, '10');
  assert.equal(tool.parseNumber('12,5'), 12.5);
});

test('contoh menghitung harga baru, margin, laba, dan status per baris', () => {
  const result = tool.analyze(base());
  const rows = result.rows;

  assert.equal(rows.length, 4);
  assert.equal(rows[0].sku, 'KAOS-POLO-M');
  assert.equal(rows[0].new_price, 135500);
  assert.equal(rows[0].break_even_price, 71739.13);
  assert.equal(rows[0].target_margin_price, 91666.67);
  assert.equal(rows[0].fee_amount, 10840);
  assert.equal(rows[0].profit_per_unit, 58660);
  assert.equal(rows[0].margin_pct, 43.29);
  assert.equal(rows[0].status, 'safe');
  assert.equal(rows[0].new_stock, 60);

  assert.equal(rows[1].new_price, 261500);
  assert.equal(rows[1].margin_pct, 38.85);
  assert.equal(rows[1].status, 'safe');
  assert.equal(rows[1].new_stock, 10);

  assert.equal(rows[2].new_price, 93500);
  assert.equal(rows[2].break_even_price, 76086.96);
  assert.equal(rows[2].target_margin_price, 97222.22);
  assert.equal(rows[2].profit_per_unit, 16020);
  assert.equal(rows[2].margin_pct, 17.13);
  assert.equal(rows[2].status, 'below_target');

  assert.equal(rows[3].new_price, 68300);
  assert.equal(rows[3].break_even_price, 68478.26);
  assert.equal(rows[3].profit_per_unit, -164);
  assert.equal(rows[3].margin_pct, -0.24);
  assert.equal(rows[3].status, 'below_floor');
  assert.equal(rows[3].new_stock, 0);
  assert.ok(rows[3].notes.join(' ').indexOf('harga impas') !== -1);
});

test('ringkasan menghitung jumlah status, stok, nilai stok, dan potensi laba', () => {
  const result = tool.analyze(base());
  const summary = result.summary;

  assert.equal(summary.total_rows, 4);
  assert.equal(summary.valid_rows, 4);
  assert.equal(summary.invalid_rows, 0);
  assert.equal(summary.price_up_count, 4);
  assert.equal(summary.price_down_count, 0);
  assert.equal(summary.safe_count, 2);
  assert.equal(summary.below_target_count, 1);
  assert.equal(summary.below_floor_count, 1);
  assert.equal(summary.out_of_stock_count, 1);
  assert.equal(summary.total_stock_before, 95);
  assert.equal(summary.total_stock_after, 75);
  assert.equal(summary.stock_delta, -20);
  assert.equal(summary.stock_value_before, 11575000);
  assert.equal(summary.stock_value_after, 11212500);
  assert.equal(summary.stock_value_delta, -362500);
  assert.equal(summary.potential_profit_after, 4615500);
  assert.equal(summary.average_price_change_pct, 5.05);
  assert.equal(summary.status, 'perlu_perbaikan');
  assert.equal(result.verdict.level, 'ember');
  assert.ok(result.verdict.note.indexOf('1 produk di bawah harga impas') !== -1);
});

test('mode pembulatan none, seratus, dan sembilan_ratus bekerja ke atas', () => {
  assert.equal(tool.roundPrice(135450, 'none'), 135450);
  assert.equal(tool.roundPrice(135450.6, 'none'), 135451);
  assert.equal(tool.roundPrice(135450, 'seratus'), 135500);
  assert.equal(tool.roundPrice(135400, 'seratus'), 135400);
  assert.equal(tool.roundPrice(135450, 'sembilan_ratus'), 135900);
  assert.equal(tool.roundPrice(135900, 'sembilan_ratus'), 135900);
  assert.equal(tool.roundPrice(135901, 'sembilan_ratus'), 136900);
  assert.equal(tool.roundPrice(450, 'sembilan_ratus'), 900);
  assert.equal(tool.roundPrice(0, 'sembilan_ratus'), 0);
});

test('harga baru manual dipakai apa adanya tanpa perubahan persen dan pembulatan', () => {
  const result = tool.analyze(base({
    price_change_pct: 50,
    rounding_mode: 'seratus',
    table_text:
      'sku,nama,stok,harga,hpp,harga_baru\n' +
      'X-1,Produk X,5,100000,40000,123456\n',
  }));
  assert.equal(result.rows[0].new_price, 123456);
  assert.equal(result.rows[0].price_change_pct, 23.46);
  assert.equal(result.rows[0].stock, 5);
  assert.equal(result.rows[0].new_stock, 5);
});

test('perubahan stok negatif dibulatkan ke 0 dan stok manual menang', () => {
  const result = tool.analyze(base({
    stock_change: -10,
    price_change_pct: 0,
    rounding_mode: 'none',
    table_text:
      'sku,nama,stok,harga,hpp,stok_baru\n' +
      'A-1,Stok kecil,4,100000,50000,\n' +
      'A-2,Stok manual,20,100000,50000,7\n',
  }));
  assert.equal(result.rows[0].new_stock, 0);
  assert.equal(result.rows[0].stock_clamped, true);
  assert.ok(result.rows[0].notes.join(' ').indexOf('Stok negatif') !== -1);
  assert.equal(result.rows[1].new_stock, 7);
  assert.equal(result.summary.stock_clamped_count, 1);
  assert.equal(result.summary.out_of_stock_count, 1);
  assert.ok(
    result.warnings.some((item) => item.indexOf('stok negatif') !== -1)
  );
});

test('baris tidak valid dilewati dan tidak masuk CSV, SKU duplikat terdeteksi', () => {
  const result = tool.analyze(base({
    price_change_pct: 0,
    rounding_mode: 'none',
    table_text:
      'sku,nama,stok,harga,hpp\n' +
      'OK-1,Valid,10,150000,70000\n' +
      'ok-1,Duplikat,5,150000,70000\n' +
      'BAD SKU,Spasi,5,150000,70000\n' +
      'NEG-1,Stok negatif,-2,150000,70000\n' +
      'OK-2,Valid dua,0,180000,80000\n'
  }));
  assert.equal(result.rows.length, 2);
  assert.equal(result.invalid_rows.length, 3);
  assert.ok(result.invalid_rows[0].message.indexOf('duplikat') !== -1);
  assert.ok(result.invalid_rows[1].message.indexOf('SKU hanya boleh') !== -1);
  assert.ok(result.invalid_rows[2].message.indexOf('Stok minimal') !== -1);
  assert.equal(result.summary.status, 'perlu_perbaikan');
  assert.ok(
    result.warnings[0].indexOf('3 baris dilewati') !== -1
  );

  const csv = tool.csvRows(base({
    price_change_pct: 0,
    rounding_mode: 'none',
    table_text:
      'sku,nama,stok,harga,hpp\n' +
      'OK-1,Valid,10,150000,70000\n' +
      'ok-1,Duplikat,5,150000,70000\n'
  }));
  assert.ok(csv.indexOf('OK-1') !== -1);
  assert.equal(csv.indexOf('Duplikat'), -1);
});

test('verdict berubah sesuai status siap, tipis, dan perlu perbaikan', () => {
  const safeTable =
    'sku,nama,stok,harga,hpp,harga_baru\n' +
    'S-1,Aman,10,150000,60000,150000\n';
  const safe = tool.analyze(base({
    table_text: safeTable,
    target_margin_pct: 20,
  }));
  assert.equal(safe.summary.status, 'siap');
  assert.equal(safe.verdict.level, 'ok');
  assert.ok(safe.verdict.label.indexOf('Siap diekspor') !== -1);

  const thinTable =
    'sku,nama,stok,harga,hpp,harga_baru\n' +
    'T-1,Tipis,10,150000,115000,150000\n';
  const thin = tool.analyze(base({
    table_text: thinTable,
    target_margin_pct: 20,
  }));
  assert.equal(thin.summary.status, 'tipis');
  assert.equal(thin.verdict.level, 'signal');
  assert.ok(thin.rows[0].margin_pct < 20);

  const loss = tool.analyze(base({
    table_text:
      'sku,nama,stok,harga,hpp,harga_baru\n' +
      'L-1,Rugi,10,150000,145000,150000\n',
  }));
  assert.equal(loss.summary.status, 'perlu_perbaikan');
  assert.equal(loss.verdict.level, 'ember');
  assert.equal(loss.rows[0].status, 'below_floor');
});

test('rekomendasi menyebut harga impas dan harga target dari baris terburuk', () => {
  const result = tool.analyze(base());
  const text = result.recommendations.join(' | ');

  assert.ok(
    text.indexOf('TOPI-BORDIR-P minimal ke Rp 68.479') !== -1
  );
  assert.ok(
    text.indexOf('TOTE-CANVAS perlu minimal Rp 97.223') !== -1
  );
  assert.ok(
    result.recommendations[result.recommendations.length - 1]
      .indexOf('template ekspor massal') !== -1
  );
});

test('validasi menolak pengaturan tidak valid dan data kosong', () => {
  assert.throws(
    () => tool.analyze(base({ fee_pct: 80 })),
    /Komisi platform terlalu besar/
  );
  assert.throws(
    () => tool.analyze(base({ fee_pct: 60, target_margin_pct: 40 })),
    /kurang dari 100 persen/
  );
  assert.throws(
    () => tool.analyze(base({ rounding_mode: 'acak' })),
    /Mode pembulatan/
  );
  assert.throws(
    () => tool.analyze(base({ stock_change: 1.5 })),
    /bilangan bulat/
  );
  assert.throws(
    () => tool.analyze(base({ price_change_pct: -99 })),
    /Perubahan harga harus/
  );
  assert.throws(
    () => tool.analyze(base({ table_text: '' })),
    /minimal berisi satu baris/
  );
  assert.throws(
    () => tool.analyze(base({
      table_text: 'sku,nama,stok,harga\nA-1,A,1,1000\n',
    })),
    /Header wajib memuat/
  );
  assert.throws(
    () => tool.analyze(base({
      table_text: 'C-3,Tote,5,89000\n',
    })),
    /kurang dari 5 kolom/
  );
  assert.throws(
    () => tool.analyze({
      rows: [{ sku: 'X', stock: -1, price: 1000, unit_cost: 500 }],
    }),
    /tidak ada baris produk yang valid/i
  );
});

test('input JSON rows dan objek kosong memakai contoh bawaan', () => {
  const result = tool.analyze({});
  assert.equal(result.rows.length, 4);
  assert.equal(result.rows[0].sku, 'KAOS-POLO-M');

  const rows = tool.analyze({
    fee_pct: 10,
    packaging_cost: 1000,
    ads_cost: 0,
    target_margin_pct: 15,
    price_change_pct: 10,
    stock_change: 2,
    rounding_mode: 'none',
    rows: [
      { sku: 'J-1', nama: 'Kaos', stok: 3, harga: 100000, hpp: 50000 },
    ],
  });
  assert.equal(rows.rows[0].sku, 'J-1');
  assert.equal(rows.rows[0].price, 100000);
  assert.equal(rows.rows[0].new_price, 110000);
  assert.equal(rows.rows[0].new_stock, 5);
  assert.equal(rows.rows[0].margin_pct, 43.64);
  assert.equal(rows.rows[0].status, 'safe');
});

test('CSV memuat kolom update, status, catatan, dan filter only_safe', () => {
  const csv = tool.csvRows(base());
  const lines = csv.split('\n');
  assert.equal(
    lines[0],
    'sku,nama,harga_lama,harga_baru,stok_lama,stok_baru,harga_impas,' +
    'harga_target,margin_persen,laba_per_unit,status,catatan'
  );
  assert.ok(
    csv.indexOf('KAOS-POLO-M,Kaos Polo Basic,129000,135500,48,60,') !== -1
  );
  assert.ok(csv.indexOf(',Aman,') !== -1);
  assert.ok(csv.indexOf(',Rugi,Harga baru di bawah harga impas') !== -1);

  const safeOnly = tool.csvRows(base(), { only_safe: true });
  const safeLines = safeOnly.split('\n');
  assert.equal(safeLines.length, 3);
  assert.equal(safeOnly.indexOf('TOPI-BORDIR-P'), -1);

  assert.throws(
    () => tool.csvRows(base({
      table_text:
        'sku,nama,stok,harga,hpp,harga_baru\n' +
        'L-1,Rugi,1,100000,90000,100000\n',
    }), { only_safe: true }),
    /Tidak ada baris aman/
  );

  const escaped = tool.csvRows(base({
    table_text:
      'sku,nama,stok,harga,hpp,harga_baru\n' +
      'E-1,"Kaos, Polos",1,100000,50000,100000\n',
  }));
  assert.ok(escaped.indexOf('"Kaos, Polos"') !== -1);
});

test('sumber tidak memakai em dash atau en dash', () => {
  const files = [
    path.join(__dirname, '..', 'lib', 'update-massal.js'),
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
  assert.equal(
    (await health.json()).service,
    'pembuat-ekspor-update-massal'
  );

  const meta = await fetch(root + '/api/meta');
  assert.equal(meta.status, 200);
  assert.equal((await meta.json()).limits.max_rows, 1000);

  const example = await fetch(root + '/api/example');
  assert.equal(example.status, 200);
  assert.equal((await example.json()).rounding_mode, 'seratus');

  const analysis = await fetch(root + '/api/analyze', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(tool.example()),
  });
  const body = await analysis.json();
  assert.equal(analysis.status, 200);
  assert.equal(body.rows[0].new_price, 135500);
  assert.equal(body.summary.status, 'perlu_perbaikan');

  const exported = await fetch(root + '/api/export', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(Object.assign(tool.example(), { only_safe: true })),
  });
  assert.equal(exported.status, 200);
  assert.match(exported.headers.get('content-type'), /text\/csv/);
  const text = await exported.text();
  assert.ok(text.indexOf('KAOS-POLO-M') !== -1);
  assert.equal(text.indexOf('TOPI-BORDIR-P'), -1);
});

test('API menolak input tidak valid, endpoint asing, dan payload besar', async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  const port = server.address().port;
  const root = 'http://127.0.0.1:' + port;

  const invalid = await fetch(root + '/api/analyze', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ fee_pct: 99 }),
  });
  assert.equal(invalid.status, 400);
  assert.match((await invalid.json()).error, /Komisi platform/);

  const missing = await fetch(root + '/api/unknown');
  assert.equal(missing.status, 404);

  const huge = await fetch(root + '/api/analyze', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ table_text: 'x'.repeat(70000) }),
  });
  assert.equal(huge.status, 413);
});
