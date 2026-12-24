# Kalkulator Biaya Label Pengiriman

CLI untuk membandingkan biaya cetak label pengiriman dengan printer label termal dan dengan
stiker A4 yang dicetak memakai printer biasa. Tool ini menghitung biaya bahan per label, biaya
tetap printer termal per bulan, total biaya bulanan pada volume tertentu, titik impas volume,
balik modal printer, dan tabel skenario untuk lima tingkat volume.

Berbeda dari [Kalkulator Biaya Kemasan](../83-kalkulator-biaya-kemasan/) yang membandingkan
bahan kemasan dengan risiko kerusakan, tool ini fokus pada label pengiriman dan biaya alat
cetaknya. Berbeda juga dari
[Kalkulator Kapasitas Packing](../78-kalkulator-kapasitas-packing/) yang menghitung jumlah
packer dan lembur, dari [Pemeriksa Ongkir Volumetrik](../60-pemeriksa-ongkir-volumetrik/) yang
membahas berat volume, dari [Kalkulator Biaya Setor Paket](../90-kalkulator-biaya-setor-paket/)
yang menghitung perjalanan ke kurir, dan dari
[Biaya Total Marketplace](../36-biaya-total-marketplace/) yang memasukkan label sebagai satu
baris biaya. Tool ini menjawab satu keputusan: cetak label dengan printer termal atau dengan
stiker A4, dan mulai volume berapa printer termal lebih hemat.

## Masalah yang dipecahkan

Seller yang mengirim puluhan sampai ribuan paket per bulan biasanya menempel label pengiriman
hasil cetak printer A4 di kertas stiker. Biaya kertas dan tinta terlihat kecil per lembar,
tetapi dibeli terus setiap bulan. Printer label termal menjanjikan biaya bahan yang jauh lebih
murah, tetapi harga printer, umur pakai, dan perawatan jarang dihitung bersama.

Yang sering tidak dihitung:

- Harga printer termal adalah belanja awal, sedangkan penghematannya datang bertahap.
- Roll label yang habis, label gagal cetak, dan kertas terbuang membuat biaya bahan nyata lebih
  tinggi dari harga bagi hasil sederhana.
- Satu lembar A4 bisa memuat lebih dari satu label, sehingga biaya per label A4 bukan harga
  per lembar.
- Pada volume rendah, penyusutan printer termal per label bisa lebih besar dari selisih harga
  bahan, sehingga printer termal belum layak dibeli.
- Printer termal tetap butuh perawatan, pembersihan printhead, dan penggantian suku cadang.
- Volume toko berubah saat promo atau akhir tahun, sehingga titik impas perlu diketahui.

Tool ini menjawab pertanyaan praktis:

- Berapa biaya bahan per label untuk printer termal dan untuk stiker A4?
- Berapa biaya total per label setelah printer termal disusutkan pada volume saat ini?
- Berapa biaya bulanan dan tahunan masing-masing cara?
- Berapa penghematan bulanan jika memakai printer termal?
- Berapa paket per bulan yang dibutuhkan agar printer termal impas?
- Berapa bulan balik modal pembelian printer termal?
- Bagaimana hasilnya pada volume 50, 100, 250, 500, dan 1.000 paket per bulan?

## Cara run

Butuh Python 3.8 atau lebih baru. Tidak ada dependency eksternal dan tidak perlu instalasi.

```bash
cd 96-kalkulator-biaya-label
python3 main.py
```

## Contoh perintah

Pakai contoh bawaan, yaitu 450 paket per bulan, printer termal Rp 550.000 dengan umur pakai 24
bulan, roll label Rp 55.000 isi 500 label, serta stiker A4 Rp 500 per lembar ditambah tinta
Rp 700 per lembar dengan 2 label per lembar:

```bash
python3 main.py
```

Uji volume rendah untuk melihat kapan stiker A4 lebih murah:

```bash
python3 main.py --paket-per-bulan 30
```

Uji printer termal yang lebih murah:

```bash
python3 main.py --paket-per-bulan 120 --harga-printer-termal 350000
```

Uji roll label yang mahal sehingga printer termal tidak akan pernah impas:

```bash
python3 main.py --harga-roll-label 400000
```

Hitung dengan label 100 x 150 mm yang muat 2 per lembar A4 dan tingkat buang 0 persen:

```bash
python3 main.py --label-per-lembar 2 --tingkat-buang-persen 0
```

Keluarkan JSON untuk diproses skrip lain:

```bash
python3 main.py --json
```

Keluarkan CSV untuk spreadsheet:

```bash
python3 main.py --csv > biaya-label.csv
```

Lihat semua opsi:

```bash
python3 main.py --help
```

## Contoh output

Output teks dengan data bawaan:

```text
Kalkulator Biaya Label Pengiriman
=================================

Input:
Paket per bulan                       : 450 paket
Harga printer termal                  : Rp 550.000
Umur printer termal                   : 24 bulan
Biaya perawatan per bulan             : Rp 10.000
Harga roll label termal               : Rp 55.000
Label per roll                        : 500 label
Harga lembar stiker A4                : Rp 500
Biaya tinta per lembar A4             : Rp 700
Label per lembar A4                   : 2 label
Tingkat buang                         : 3,00%

Biaya per label:
Bahan termal (sebelum buang)          : Rp 110
Bahan termal (setelah buang)          : Rp 113
Bahan A4 (sebelum buang)              : Rp 600
Bahan A4 (setelah buang)              : Rp 619
Penyusutan printer per bulan          : Rp 22.917
Biaya tetap termal per bulan          : Rp 32.917
Total termal per label                : Rp 187
Total A4 per label                    : Rp 619
Selisih per label                     : Rp 432 lebih murah termal

Biaya bulanan (450 paket):
Termal                                : Rp 83.948
A4                                    : Rp 278.351
Selisih bulanan                       : Rp 194.403 lebih hemat termal
Selisih per tahun                     : Rp 2.332.835 lebih hemat termal
Titik impas volume                    : 66 paket per bulan
Balik modal printer                   : 2,83 bulan
Status                                : Termal lebih hemat

Skenario volume:
Paket/bulan  Biaya termal  Biaya A4      Hemat termal   Pemenang
         50  Rp 38.587     Rp 30.928     -Rp 7.659      A4
        100  Rp 44.257     Rp 61.856     +Rp 17.599     Termal
        250  Rp 61.267     Rp 154.639    +Rp 93.372     Termal
        500  Rp 89.618     Rp 309.278    +Rp 219.661    Termal
      1.000  Rp 146.319    Rp 618.557    +Rp 472.238    Termal

Catatan:
- Tidak ada peringatan pada parameter ini.

Rekomendasi:
Pada 450 paket per bulan, printer termal lebih hemat Rp 194.403 per bulan dibanding stiker A4. Harga printer Rp 550.000 kembali modal dalam 2,83 bulan, di bawah umur pakai 24 bulan. Titik impas volume 66 paket per bulan, jadi tunda pembelian jika volume rutin turun di bawah angka itu.
```

Contoh saat volume di bawah titik impas:

```bash
python3 main.py --paket-per-bulan 30
```

Bagian ringkasan dan rekomendasi berubah menjadi:

```text
Total termal per label                : Rp 1.211
Total A4 per label                    : Rp 619
Selisih per label                     : Rp 592 lebih murah A4

Biaya bulanan (30 paket):
Termal                                : Rp 36.319
A4                                    : Rp 18.557
Selisih bulanan                       : Rp 17.762 lebih hemat A4
Selisih per tahun                     : Rp 213.144 lebih hemat A4
Titik impas volume                    : 66 paket per bulan
Balik modal printer                   : Tidak kembali
Status                                : A4 lebih hemat

Catatan:
- Volume 30 paket per bulan di bawah titik impas 66 paket per bulan, sehingga A4 lebih murah.

Rekomendasi:
Pada 30 paket per bulan, stiker A4 lebih hemat Rp 17.762 per bulan dibanding label termal. Printer termal baru lebih murah mulai 66 paket per bulan, jadi tunda pembelian sampai volume rutin melewati titik impas itu.
```

Contoh JSON dari `python3 main.py --json`, dipotong setelah skenario pertama:

```json
{
  "config": {
    "packages_per_month": 450,
    "thermal_printer_price": 550000,
    "printer_life_months": 24,
    "thermal_maintenance_monthly": 10000,
    "thermal_roll_price": 55000,
    "labels_per_roll": 500,
    "a4_sticker_sheet_price": 500,
    "a4_ink_per_sheet": 700,
    "labels_per_a4_sheet": 2,
    "waste_pct": 3.0
  },
  "per_label": {
    "thermal_consumable_raw": 110.0,
    "thermal_consumable": 113.4,
    "a4_consumable_raw": 600.0,
    "a4_consumable": 618.56,
    "thermal_depreciation_monthly": 22916.67,
    "thermal_fixed_monthly": 32916.67,
    "thermal_total": 186.55,
    "a4_total": 618.56,
    "savings": 432.01
  },
  "monthly": {
    "volume": 450,
    "thermal": 83948,
    "a4": 278351,
    "savings": 194403,
    "annual_savings": 2332835
  },
  "break_even": {
    "volume_per_month": 66,
    "payback_months": 2.829176
  },
  "verdict": "Termal lebih hemat",
  "warnings": [],
  "scenarios": [
    {
      "volume": 50,
      "thermal_monthly": 38587,
      "a4_monthly": 30928,
      "savings": -7659,
      "verdict": "a4"
    }
  ]
}
```

Output sebenarnya memuat lima objek `scenarios`. Nilai uang di JSON dibulatkan ke rupiah
terdekat, nilai per label memakai dua angka desimal, dan persentase atau rasio memakai enam
angka desimal. Nilai `null` muncul pada `break_even.volume_per_month` dan
`break_even.payback_months` jika printer termal tidak pernah lebih hemat pada volume berapa pun
atau tidak pernah balik modal.

Contoh CSV dari `python3 main.py --csv`:

```csv
baris,paket_per_bulan,biaya_termal,biaya_a4,selisih,pemenang
per_label,450,186.55,618.56,432.01,termal
bulanan,450,83947.59,278350.52,194402.92,termal
tahunan,5400,1007371.13,3340206.19,2332835.05,termal
skenario,50,38586.77,30927.84,-7658.93,a4
skenario,100,44256.87,61855.67,17598.80,termal
skenario,250,61267.18,154639.18,93371.99,termal
skenario,500,89617.70,309278.35,219660.65,termal
skenario,1000,146318.73,618556.70,472237.97,termal
```

CSV memakai titik sebagai desimal, tanpa pemisah ribuan, dan tanpa format rupiah. Kolom
`selisih` adalah biaya A4 dikurangi biaya termal, sehingga angka positif berarti termal lebih
hemat dan angka negatif berarti A4 lebih hemat. Kolom `pemenang` berisi `termal`, `a4`, atau
`impas`. Baris `tahunan` memakai kolom `paket_per_bulan` sebagai 12 kali volume bulanan.

## Format input

Semua input lewat flag. Angka desimal memakai titik, misalnya `3.5`. Setiap flag bisa ditulis
sebagai `--flag nilai` atau `--flag=nilai`.

| Flag | Default | Arti |
|---|---|---|
| `--paket-per-bulan` | `450` | Jumlah paket yang dikirim per bulan, bilangan bulat 1 sampai 1.000.000 |
| `--harga-printer-termal` | `550000` | Harga beli printer label termal, rupiah |
| `--umur-printer-bulan` | `24` | Umur pakai printer termal dalam bulan, bilangan bulat 1 sampai 120 |
| `--biaya-perawatan-bulan` | `10000` | Biaya perawatan, pembersihan, dan suku cadang per bulan, rupiah |
| `--harga-roll-label` | `55000` | Harga satu roll label termal, rupiah |
| `--label-per-roll` | `500` | Jumlah label dalam satu roll, bilangan bulat 1 sampai 100.000 |
| `--harga-lembar-stiker` | `500` | Harga satu lembar kertas stiker A4, rupiah |
| `--biaya-tinta-per-lembar` | `700` | Biaya tinta atau toner untuk satu lembar A4, rupiah |
| `--label-per-lembar` | `2` | Jumlah label yang muat dalam satu lembar A4, bilangan bulat 1 sampai 100.000 |
| `--tingkat-buang-persen` | `3` | Persentase bahan terbuang, 0 sampai 50 persen |
| `--json` | `false` | Output JSON |
| `--csv` | `false` | Output CSV |
| `-h`, `--help` | `false` | Tampilkan bantuan |

Pilih salah satu antara `--json` dan `--csv`. Jika keduanya diisi, tool menolak dengan pesan
error dan exit code 2. Tanpa flag format, output berupa teks biasa.

Aturan validasi:

- Semua biaya harus angka valid antara Rp 0 dan Rp 1.000.000.000.000. Nilai negatif, `nan`,
  `inf`, atau teks ditolak.
- Jumlah paket, umur printer, jumlah label per roll, dan jumlah label per lembar harus bilangan
  bulat di dalam batas masing-masing.
- Tingkat buang harus antara 0 dan 50 persen.
- Semua error ditampilkan ke stderr dengan pesan berbahasa Indonesia dan exit code 2.
- Tool tidak memanggil jaringan, tidak membaca file, tidak menyimpan data, dan tidak mengirim
  data ke mana pun.

## Cara hitung

Notasi:

- `V` = jumlah paket per bulan.
- `b` = tingkat buang dalam persen, sehingga faktor pakai `f = 1 - b / 100`.
- `c_t_raw` = biaya bahan label termal sebelum buang.
- `c_a_raw` = biaya bahan label A4 sebelum buang.
- `c_t` = biaya bahan label termal setelah buang, `c_t_raw / f`.
- `c_a` = biaya bahan label A4 setelah buang, `c_a_raw / f`.
- `D` = penyusutan printer termal per bulan.
- `F` = biaya tetap termal per bulan.

Rumus:

- `c_t_raw = harga_roll / label_per_roll`.
- `c_a_raw = (harga_lembar_stiker + biaya_tinta_per_lembar) / label_per_lembar`.
- `c_t = c_t_raw / f` dan `c_a = c_a_raw / f`.
- `D = harga_printer_termal / umur_printer_bulan`.
- `F = D + biaya_perawatan_bulan`.
- Biaya termal per bulan `= V x c_t + F`.
- Biaya A4 per bulan `= V x c_a`.
- Hemat bulanan `= biaya A4 - biaya termal`. Nilai positif berarti termal lebih hemat.
- Hemat tahunan `= hemat bulanan x 12`.
- Total termal per label pada volume ini `= c_t + F / V`.
- Total A4 per label `= c_a`.
- Selisih per label `= total A4 - total termal`.
- Jika `c_a > c_t`, titik impas volume `= ceil(F / (c_a - c_t))`.
- Jika `c_a > c_t` dan `F = 0`, titik impas volume `= 0`.
- Jika `c_a <= c_t` dan `F > 0`, titik impas volume tidak tercapai pada volume berapa pun.
- Balik modal printer `= harga_printer_termal / hemat_bulanan` jika hemat bulanan positif.
- Jika hemat bulanan nol atau negatif, printer termal tidak kembali modal.

Tabel skenario memakai lima volume tetap: 50, 100, 250, 500, dan 1.000 paket per bulan.
Biaya tetap dan biaya bahan per label sama seperti rumus di atas.

Contoh bawaan:

- `c_t_raw = 55.000 / 500 = Rp 110`.
- `c_a_raw = (500 + 700) / 2 = Rp 600`.
- `f = 1 - 3 / 100 = 0,97`.
- `c_t = 110 / 0,97 = Rp 113,402061...`.
- `c_a = 600 / 0,97 = Rp 618,556701...`.
- `D = 550.000 / 24 = Rp 22.916,666667`.
- `F = 22.916,666667 + 10.000 = Rp 32.916,666667`.
- Pada `V = 450`: biaya termal `= 450 x 113,402061 + 32.916,666667 = Rp 83.947,59`.
- Biaya A4 `= 450 x 618,556701 = Rp 278.350,52`.
- Hemat bulanan `= Rp 194.402,92`, hemat tahunan `= Rp 2.332.835,05`.
- Total termal per label `= 113,402061 + 32.916,666667 / 450 = Rp 186,55`.
- Selisih per label `= 618,556701 - 186,550210 = Rp 432,01`.
- Titik impas `= ceil(32.916,666667 / (618,556701 - 113,402061)) = ceil(65,16) = 66` paket per
  bulan.
- Balik modal `= 550.000 / 194.402,92 = 2,829176` bulan, ditampilkan sebagai 2,83 bulan.

Perhitungan memakai nilai yang belum dibulatkan. Rupiah di teks dan JSON dibulatkan ke rupiah
terdekat hanya untuk tampilan. CSV menampilkan nilai uang dengan dua angka desimal. Persen
ditampilkan dua desimal. Selisih dicatat sebagai `A4 - termal`.

## Status

Status dihitung dari selisih biaya bulanan pada volume saat ini.

| Status | Syarat | Arti dan tindakan |
|---|---|---|
| Termal lebih hemat | Biaya termal bulanan lebih kecil dari biaya A4 | Pertimbangkan membeli printer termal, tetapi periksa balik modal dan titik impas volume |
| A4 lebih hemat | Biaya termal bulanan lebih besar dari biaya A4 | Tunda pembelian printer termal, atau cari harga printer atau roll yang lebih murah |
| Impas | Biaya termal bulanan sama dengan biaya A4 | Kedua cara setara secara biaya; pilih berdasarkan kenyamanan dan kecepatan kerja |

Ambang pembulatan `0,000000001` rupiah dipakai untuk menghindari kesalahan angka desimal.
Nilai yang sama persis dianggap impas.

## Peringatan

Selain status, tool menulis catatan berikut jika kondisinya terpenuhi:

- Volume bulanan saat ini di bawah titik impas volume, sehingga A4 lebih murah.
- Biaya bahan label termal tidak lebih murah dari A4 pada parameter ini, sehingga printer termal
  tidak akan impas pada volume berapa pun.
- Balik modal printer termal melebihi umur pakai yang diasumsikan.
- Tingkat buang lebih dari 10 persen.

Peringatan bukan keputusan otomatis. Periksa harga nyata, kualitas cetak, dan volume rutin
sebelum membeli peralatan.

## Asumsi

- Semua harga dan biaya adalah contoh asumsi untuk ilustrasi, bukan harga resmi marketplace,
  toko, atau merek tertentu. Ganti dengan faktur pembelian atau penawaran nyata.
- Satu paket berarti satu label pengiriman. Jika satu pesanan dikirim dalam beberapa paket,
  hitung jumlah paketnya, bukan jumlah pesanan. Jika satu paket butuh lebih dari satu label
  (misalnya label alamat dan label fragile), kalikan volume atau tambahkan biaya labelnya.
- Printer A4 untuk mencetak stiker dianggap sudah dimiliki, sehingga biaya pembelian printer A4,
  listrik, dan penggantian komponen printer A4 tidak dimasukkan.
- Biaya listrik printer termal tidak dimasukkan karena kecil per label dan sulit dipisahkan dari
  pemakaian harian. Perawatan, pembersihan, dan suku cadang dimasukkan lewat
  `--biaya-perawatan-bulan`.
- Penyusutan printer termal dihitung linear per bulan selama umur pakai. Untuk arus kas, uang
  pembelian printer keluar penuh di awal, sedangkan balik modal dihitung dari penghematan
  bulanan setelah perawatan.
- Tingkat buang mengasumsikan kebutuhan bahan naik secara proporsional untuk setiap label yang
  terpakai. Jika kertas A4 terbuang sebagian karena satu label gagal cetak, angka sebenarnya
  bisa lebih tinggi; perkiraan konservatif bisa memakai tingkat buang lebih besar.
- Ukuran label termal dan ukuran label di kertas A4 tidak dibatasi oleh tool. Pastikan
  `--label-per-roll` dan `--label-per-lembar` sesuai dengan produk yang benar-benar dibeli.
- Kualitas cetak, kecepatan cetak, daya rekat label, ketahanan air, kemudahan sobek, dan
  keramahan printer tidak dinilai. Tool hanya membandingkan biaya yang dimodelkan.
- Harga tinta per lembar A4 diisi sebagai biaya rata-rata. Jika printer memakai toner atau
  tinta isi ulang dengan biaya per lembar berbeda, ganti angkanya langsung.
- Tidak ada pajak, ongkir, biaya penyimpanan stok label, atau nilai sisa printer yang dihitung.
- Semua angka adalah perkiraan perencanaan dari data penjual, bukan laporan akuntansi resmi.

## Test

```bash
cd 96-kalkulator-biaya-label
python3 -m py_compile ./*.py
python3 -m unittest discover -s . -p 'test_*.py'
```

Test memakai `unittest` dan mencakup 51 kasus: contoh bawaan, biaya bahan sebelum dan sesudah
buang, penyusutan dan biaya tetap, total bulanan dan tahunan, titik impas, balik modal, lima
skenario volume, tingkat buang nol dan tinggi, titik impas tepat, volume di bawah dan di atas
titik impas, bahan termal lebih mahal, bahan sama dengan biaya tetap, printer gratis, balik
modal melebihi umur pakai, validasi semua input, nilai batas, format angka dan rupiah, output
teks, JSON, CSV, seluruh jalur CLI termasuk konflik format dan flag tidak dikenal, serta
larangan em dash dan en dash pada output.

## Struktur

```text
96-kalkulator-biaya-label/
├── main.py        Entry point, argparse, pemilihan format output
├── label.py       Logika murni: validasi, perhitungan biaya, titik impas, format angka
├── report.py      Penulis output teks, JSON, dan CSV
├── test_label.py  Test unittest
└── README.md
```

## Catatan

Keputusan beli printer termal sebaiknya tidak hanya memakai total penghematan tahunan. Pada
contoh bawaan, penghematan bulanan terlihat besar, tetapi angka itu tetap bergantung pada
volume. Jika toko sedang sepi dan volume turun menjadi 30 paket per bulan, stiker A4 justru
lebih hemat Rp 17.762 per bulan karena penyusutan printer termal dibagi ke lebih sedikit label.
Titik impas 66 paket per bulan adalah batas aman untuk parameter contoh ini.

Periksa juga harga bahan secara berkala. Pada contoh `--harga-roll-label 400000`, harga bahan
label termal menjadi Rp 800 per label sebelum buang, lebih mahal dari A4 yang Rp 600 per label.
Pada kondisi itu, berapa pun volume paketnya, printer termal tidak akan impas. Perbaiki harga
roll, cari label per roll yang lebih banyak, atau tetap pakai stiker A4.

Setelah mengetahui biaya label per paket, masukkan angka tersebut ke perhitungan biaya all-in
di [Biaya Total Marketplace](../36-biaya-total-marketplace/) bersama komisi, ongkir, kemasan,
dan iklan. Untuk membandingkan bahan kemasan lain di luar label, gunakan
[Kalkulator Biaya Kemasan](../83-kalkulator-biaya-kemasan/).

## Lisensi

MIT, mengikuti lisensi repository.
