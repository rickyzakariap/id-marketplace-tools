# Kalkulator HPP Rata-Rata

CLI untuk menghitung HPP rata-rata bergerak (moving average) dari pembelian dan penjualan
satu SKU, nilai persediaan akhir, laba kotor, margin kotor, harga jual minimum untuk target
margin, serta perbandingan dengan metode FIFO. Tool ini dipakai lewat file CSV pergerakan
stok, jadi cocok untuk batch kerja dan ekspor data.

Berbeda dari [Pemeriksa Selisih Stok Opname](../75-pemeriksa-selisih-stok-opname/) yang
membandingkan stok sistem dengan stok fisik, tool ini menghitung nilai dan biaya barang yang
bergerak. Berbeda juga dari [Kalkulator HPP Produksi](../66-kalkulator-hpp-produksi/) yang
menyusun HPP dari resep dan tenaga kerja, dari
[Kalkulator Stok Mati](../56-kalkulator-stok-mati/) yang menghitung modal tertahan di barang
tidak laku, dari [Kalkulator Titik Pesan Ulang](../74-kalkulator-titik-pesan-ulang/) yang
menghitung kapan harus restock, dan dari
[Pemeriksa Margin Varian](../77-pemeriksa-margin-varian/) yang memakai HPP sebagai angka
masukan. Tool ini fokus pada satu pertanyaan: berapa biaya rata-rata per unit setelah beberapa
kali restock dengan harga beli yang berbeda, dan berapa laba yang sebenarnya.

## Masalah yang dipecahkan

Harga beli jarang tetap. Supplier menaikkan harga, seller pindah supplier, atau membeli
sebagian lebih murah saat diskon. Banyak seller memakai harga beli terakhir untuk menghitung
HPP, sehingga laba terlihat lebih besar atau lebih kecil dari kenyataan. Akibatnya harga jual
tidak pernah disesuaikan, stok lama dan stok baru dicampur, dan nilai persediaan di laporan
tidak cocok dengan uang yang sudah keluar.

Yang sering tidak dihitung:

- HPP seharusnya bergerak setiap kali pembelian baru masuk, bukan hanya saat stok habis.
- Nilai persediaan akhir adalah uang yang masih tertahan, bukan laba.
- Pada harga beli yang naik, metode rata-rata membebankan HPP lebih tinggi daripada FIFO.
- Harga jual terakhir bisa sudah di bawah biaya rata-rata setelah harga beli naik.
- Kenaikan harga beli yang besar sering tidak terlihat karena tidak ada pembanding.
- Harga jual minimum untuk target margin berubah setiap kali biaya rata-rata berubah.

Tool ini menjawab pertanyaan praktis:

- Berapa HPP rata-rata setelah semua pembelian dan penjualan?
- Berapa laba kotor dan margin kotor pada file ini?
- Berapa biaya rata-rata per unit yang tersisa di gudang?
- Berapa nilai persediaan akhir, dan berapa persen dari total pembelian?
- Berapa harga jual minimum untuk mencapai target margin?
- Berapa selisih laba jika memakai FIFO, bukan rata-rata?
- Apakah ada penjualan di bawah biaya rata-rata?
- Apakah ada kenaikan harga beli yang perlu diselidiki?

## Cara run

Butuh Python 3.8 atau lebih baru. Tidak ada dependency eksternal dan tidak perlu instalasi.

```bash
cd 85-kalkulator-hpp-rata-rata
python3 main.py
```

## Contoh perintah

Pakai contoh bawaan, yaitu 4 pembelian dan 4 penjualan satu SKU selama September sampai
Oktober 2026:

```bash
python3 main.py
```

Pakai file CSV sendiri:

```bash
python3 main.py --file gerakan-stok.csv
```

Naikkan target margin menjadi 30 persen:

```bash
python3 main.py --target-margin-persen 30
```

Turunkan ambang kenaikan harga beli menjadi 5 persen agar lebih peka:

```bash
python3 main.py --ambang-kenaikan-persen 5
```

Keluarkan JSON untuk diproses skrip lain:

```bash
python3 main.py --json
```

Keluarkan CSV untuk spreadsheet:

```bash
python3 main.py --csv > hpp-rata-rata.csv
```

Lihat semua opsi:

```bash
python3 main.py --help
```

Contoh file `gerakan-stok.csv` minimal:

```csv
tanggal,jenis,jumlah,harga_satuan
2026-09-02,masuk,100,42000
2026-09-10,keluar,40,79000
2026-09-18,masuk,120,46500
```

## Contoh output

Output teks dengan data bawaan:

```text
Kalkulator HPP Rata-Rata
========================

Input:
Sumber data                       : contoh bawaan
Jumlah pergerakan                 : 8
Target margin kotor               : 25,00%
Ambang kenaikan harga beli        : 10,00%

Ringkasan:
Unit dibeli                       : 360 unit
Nilai pembelian                   : Rp 17.040.000
Unit terjual                      : 310 unit
Omzet penjualan                   : Rp 25.030.000
HPP rata-rata                     : Rp 14.519.412
Laba kotor                        : Rp 10.510.588
Margin kotor                      : 41,99%
Harga jual rata-rata              : Rp 80.742
Biaya rata-rata akhir             : Rp 50.412
Stok akhir                        : 50 unit
Nilai persediaan akhir            : Rp 2.520.588
Harga jual terakhir               : Rp 82.000
Margin per unit di harga terakhir : Rp 31.588
Harga jual minimum (target)       : Rp 67.216
Persediaan terhadap pembelian     : 14,79%
Status                            : Margin sehat

Rincian pergerakan:
No  Tanggal     Jenis   Jumlah  Harga satuan  Stok akhir  Biaya rata-rata
 1  2026-09-02  masuk      100     Rp 42.000         100        Rp 42.000
 2  2026-09-10  keluar      40     Rp 79.000          60        Rp 42.000
 3  2026-09-18  masuk      120     Rp 46.500         180        Rp 45.000
 4  2026-09-25  keluar      90     Rp 79.000          90        Rp 45.000
 5  2026-10-03  masuk       80     Rp 51.000         170        Rp 47.824
 6  2026-10-12  keluar     110     Rp 82.000          60        Rp 47.824
 7  2026-10-20  masuk       60     Rp 53.000         120        Rp 50.412
 8  2026-10-28  keluar      70     Rp 82.000          50        Rp 50.412

Penjualan:
Tanggal     Jumlah  Harga jual         Omzet          COGS    Laba kotor
2026-09-10      40   Rp 79.000  Rp 3.160.000  Rp 1.680.000  Rp 1.480.000
2026-09-25      90   Rp 79.000  Rp 7.110.000  Rp 4.050.000  Rp 3.060.000
2026-10-12     110   Rp 82.000  Rp 9.020.000  Rp 5.260.588  Rp 3.759.412
2026-10-28      70   Rp 82.000  Rp 5.740.000  Rp 3.528.824  Rp 2.211.176

Perbandingan FIFO:
HPP FIFO                          : Rp 14.390.000
Laba kotor FIFO                   : Rp 10.640.000
Margin FIFO                       : 42,51%
Nilai persediaan FIFO             : Rp 2.650.000
Selisih HPP (rata-rata - FIFO)    : +Rp 129.412

Catatan:
- Harga beli naik 10,71% dari Rp 42.000 ke Rp 46.500 pada 2026-09-18.

Rekomendasi:
Margin kotor 41,99% sudah memenuhi target 25,00%. Pada biaya rata-rata akhir Rp 50.412, harga jual minimum untuk target itu adalah Rp 67.216 sebelum potongan platform. Metode rata-rata membebankan HPP Rp 129.412 lebih tinggi daripada FIFO pada file ini, jadi laba yang dilaporkan ikut berbeda.
```

Contoh saat margin berada di bawah target:

```bash
python3 main.py --target-margin-persen 90
```

Baris ringkasan dan rekomendasi berubah menjadi:

```text
Margin kotor                      : 41,99%
Harga jual minimum (target)       : Rp 504.118
Status                            : Margin di bawah target

Catatan:
- Harga beli naik 10,71% dari Rp 42.000 ke Rp 46.500 pada 2026-09-18.
- Margin kotor 41,99% di bawah target 90,00%.

Rekomendasi:
Margin kotor 41,99% belum mencapai target 90,00%. Pada biaya rata-rata akhir Rp 50.412, harga jual minimum untuk target itu adalah Rp 504.118 sebelum potongan platform. Metode rata-rata membebankan HPP Rp 129.412 lebih tinggi daripada FIFO pada file ini, jadi laba yang dilaporkan ikut berbeda.
```

Contoh JSON dari `python3 main.py --json`, dipotong setelah dua pergerakan pertama:

```json
{
  "config": {
    "target_margin_pct": 25.0,
    "price_jump_pct": 10.0
  },
  "summary": {
    "purchase_units": 360,
    "purchase_value": 17040000,
    "sold_units": 310,
    "revenue": 25030000,
    "cogs": 14519412,
    "gross_profit": 10510588,
    "gross_margin_pct": 41.991963,
    "ending_units": 50,
    "ending_value": 2520588,
    "ending_average_cost": 50411.764706,
    "average_sell_price": 80741.935484,
    "last_sell_price": 82000,
    "margin_per_unit_last_price": 31588.235294,
    "required_price": 67215.686275,
    "inventory_share_pct": 14.792184
  },
  "fifo": {
    "cogs": 14390000,
    "gross_profit": 10640000,
    "gross_margin_pct": 42.508989,
    "ending_value": 2650000,
    "cogs_difference": 129412
  },
  "verdict": "Margin sehat",
  "warnings": [
    "Harga beli naik 10,71% dari Rp 42.000 ke Rp 46.500 pada 2026-09-18."
  ],
  "movements": [
    {
      "sequence": 1,
      "date": "2026-09-02",
      "kind": "masuk",
      "quantity": 100,
      "unit_price": 42000,
      "stock_after": 100,
      "average_after": 42000.0,
      "value_after": 4200000,
      "cogs": 0,
      "revenue": 0,
      "gross_profit": 0
    },
    {
      "sequence": 2,
      "date": "2026-09-10",
      "kind": "keluar",
      "quantity": 40,
      "unit_price": 79000,
      "stock_after": 60,
      "average_after": 42000.0,
      "value_after": 2520000,
      "cogs": 1680000,
      "revenue": 3160000,
      "gross_profit": 1480000
    }
  ]
}
```

Output sebenarnya memuat delapan objek pergerakan. Nilai rupiah di JSON sudah dibulatkan ke
rupiah terdekat, sedangkan biaya rata-rata dan persentase memakai enam angka desimal. Nilai
`null` muncul pada `gross_margin_pct`, `average_sell_price`, `fifo_gross_profit`, dan
`fifo_gross_margin_pct` jika belum ada penjualan, serta pada `ending_average_cost`,
`required_price`, dan `margin_per_unit_last_price` jika stok akhir nol.

Contoh CSV dari `python3 main.py --csv`:

```csv
baris,jenis,tanggal,jumlah,harga,stok_akhir,biaya_rata_rata,nilai_stok,cogs,omzet,laba_kotor
1,masuk,2026-09-02,100,42000,100,42000.00,4200000,,,
2,keluar,2026-09-10,40,79000,60,42000.00,2520000,1680000,3160000,1480000
3,masuk,2026-09-18,120,46500,180,45000.00,8100000,,,
4,keluar,2026-09-25,90,79000,90,45000.00,4050000,4050000,7110000,3060000
5,masuk,2026-10-03,80,51000,170,47823.53,8130000,,,
6,keluar,2026-10-12,110,82000,60,47823.53,2869412,5260588,9020000,3759412
7,masuk,2026-10-20,60,53000,120,50411.76,6049412,,,
8,keluar,2026-10-28,70,82000,50,50411.76,2520588,3528824,5740000,2211176
ringkasan,rata_rata,,310,,50,50411.76,2520588,14519412,25030000,10510588
ringkasan,fifo,,310,,50,,2650000,14390000,25030000,10640000
```

CSV memakai titik sebagai desimal, tanpa pemisah ribuan, dan tanpa format rupiah. Pada baris
`ringkasan`, kolom `jumlah` berisi unit terjual, `stok_akhir` berisi unit tersisa, kolom
`biaya_rata_rata` berisi biaya rata-rata akhir (kosong untuk FIFO), dan kolom uang berisi
total seluruh file. Kolom yang tidak relevan pada baris pergerakan dibiarkan kosong.

## Format input

Semua input lewat flag. Angka desimal memakai titik, misalnya `12.5`. Setiap flag bisa ditulis
sebagai `--flag nilai` atau `--flag=nilai`.

| Flag | Default | Arti |
|---|---|---|
| `--file` | `contoh bawaan` | Path file CSV pergerakan stok |
| `--target-margin-persen` | `25` | Target margin kotor, 0 sampai 99 persen |
| `--ambang-kenaikan-persen` | `10` | Batas kenaikan harga beli yang dianggap wajar, 0 sampai 100 persen |
| `--json` | `false` | Output JSON |
| `--csv` | `false` | Output CSV |
| `-h`, `--help` | `false` | Tampilkan bantuan |

Pilih salah satu antara `--json` dan `--csv`. Jika keduanya diisi, tool menolak dengan pesan
error dan exit code 2. Tanpa flag format, output berupa teks.

File CSV wajib punya kolom berikut. Nama kolom tidak peka huruf besar kecil dan spasi di
sekitar nama diabaikan. Kolom lain diabaikan.

| Kolom | Wajib | Arti |
|---|---|---|
| `tanggal` | Ya | Tanggal pergerakan, format `YYYY-MM-DD` |
| `jenis` | Ya | `masuk` untuk pembelian, `keluar` untuk penjualan |
| `jumlah` | Ya | Jumlah unit, bilangan bulat 1 sampai 1.000.000 |
| `harga_satuan` | Ya | Harga beli atau harga jual per unit, bilangan bulat rupiah |

Aturan parsing:

- `jenis` menerima alias `beli` dan `pembelian` untuk masuk, serta `jual` dan `penjualan`
  untuk keluar.
- Angka boleh memakai titik sebagai pemisah ribuan, misalnya `42.000`.
- Baris kosong dan baris yang seluruh kolomnya kosong dilewati.
- Baris diurutkan naik berdasarkan tanggal. Jika tanggalnya sama, urutan file dipertahankan.
- Penjualan tidak boleh melebihi stok pada titik itu. Jika melebihi, tool menolak file dengan
  pesan yang menyebut tanggal, jumlah jual, dan stok tersedia.
- Maksimal 2.000 baris per file. BOM UTF-8 diterima.
- File harus punya minimal satu pembelian.

Input yang tidak valid ditolak dengan pesan error dan exit code 2. Tool tidak memanggil
jaringan, tidak menyimpan data, dan tidak mengirim data ke mana pun.

## Cara hitung

Notasi:

- `S` = unit stok sebelum pergerakan.
- `V` = nilai stok sebelum pergerakan.
- `A` = biaya rata-rata per unit, `V / S`.
- `q` = jumlah unit pada pergerakan.
- `p` = harga satuan pada pergerakan.

Pembelian:

- `S' = S + q`.
- `V' = V + q x p`.
- Biaya rata-rata baru `A' = V' / S'`.

Penjualan:

- `A = V / S`.
- `COGS = q x A`.
- `S' = S - q`, `V' = V - COGS`.
- Omzet `= q x p`.
- Laba kotor `= omzet - COGS`.

Total periode:

- HPP rata-rata = jumlah COGS semua penjualan.
- Laba kotor = omzet total - HPP rata-rata.
- Margin kotor = laba kotor / omzet total x 100.
- Harga jual rata-rata = omzet total / unit terjual.
- Margin per unit di harga terakhir = harga jual terakhir - biaya rata-rata akhir.
- Harga jual minimum = biaya rata-rata akhir / (1 - target margin / 100).
- Persediaan terhadap pembelian = nilai persediaan akhir / total nilai pembelian x 100.

FIFO:

- Setiap pembelian menjadi lot dengan jumlah dan harga sendiri.
- Setiap penjualan mengambil unit dari lot paling lama lebih dulu.
- HPP FIFO = jumlah unit yang diambil dari setiap lot dikali harga lot itu.
- Nilai persediaan FIFO = sisa unit di semua lot dikali harga lot masing-masing.
- Selisih HPP = HPP rata-rata - HPP FIFO. Nilai positif berarti metode rata-rata
  membebankan biaya lebih tinggi, sehingga laba yang dilaporkan lebih rendah.

Contoh bawaan:

1. Beli 100 unit x Rp 42.000. Stok 100, nilai Rp 4.200.000, rata-rata Rp 42.000.
2. Jual 40 x Rp 79.000. COGS Rp 1.680.000, stok 60, nilai Rp 2.520.000.
3. Beli 120 x Rp 46.500. Nilai Rp 8.100.000, stok 180, rata-rata Rp 45.000.
4. Jual 90 x Rp 79.000. COGS Rp 4.050.000, stok 90, nilai Rp 4.050.000.
5. Beli 80 x Rp 51.000. Nilai Rp 8.130.000, stok 170, rata-rata Rp 47.823,53.
6. Jual 110 x Rp 82.000. COGS Rp 5.260.588,24, stok 60, nilai Rp 2.869.411,76.
7. Beli 60 x Rp 53.000. Nilai Rp 6.049.411,76, stok 120, rata-rata Rp 50.411,76.
8. Jual 70 x Rp 82.000. COGS Rp 3.528.823,53, stok 50, nilai Rp 2.520.588,24.

Total:

- Unit dibeli 360, nilai pembelian Rp 17.040.000.
- Unit terjual 310, omzet Rp 25.030.000.
- HPP rata-rata Rp 14.519.411,76, laba kotor Rp 10.510.588,24.
- Margin kotor 41,99 persen.
- Stok akhir 50 unit, nilai Rp 2.520.588,24, rata-rata Rp 50.411,76.
- Harga jual minimum pada target 25 persen = Rp 50.411,76 / 0,75 = Rp 67.215,69.
- Persediaan akhir 14,79 persen dari total pembelian.

FIFO untuk file yang sama:

- Penjualan 40 mengambil lot 42.000, COGS Rp 1.680.000.
- Penjualan 90 mengambil 60 unit lot 42.000 dan 30 unit lot 46.500, COGS Rp 3.915.000.
- Penjualan 110 mengambil 90 unit lot 46.500 dan 20 unit lot 51.000, COGS Rp 5.205.000.
- Penjualan 70 mengambil 60 unit lot 51.000 dan 10 unit lot 53.000, COGS Rp 3.590.000.
- Total HPP FIFO Rp 14.390.000 dan laba kotor FIFO Rp 10.640.000.
- Sisa 50 unit berasal dari lot 53.000, nilai persediaan FIFO Rp 2.650.000.
- Selisih HPP rata-rata terhadap FIFO Rp 129.411,76.

Perhitungan memakai nilai yang belum dibulatkan. Rupiah dibulatkan ke rupiah terdekat hanya
untuk tampilan teks dan JSON. CSV menampilkan biaya rata-rata dengan dua angka desimal.
Persen ditampilkan dua desimal. Pembulatan setengah ke atas dipakai untuk rupiah.

## Status

Status dihitung dari seluruh penjualan pada file, sebelum potongan platform, iklan, ongkir,
kemasan, dan pajak.

| Status | Syarat | Arti dan tindakan |
|---|---|---|
| Margin sehat | Laba kotor positif dan margin kotor minimal sama dengan target | Harga jual masih memberi ruang. Pantau kenaikan harga beli dan hitung ulang setiap restock |
| Margin di bawah target | Laba kotor positif tetapi margin kotor di bawah target | Naikkan harga jual minimal ke angka harga jual minimum, atau turunkan HPP |
| Rugi | Laba kotor negatif | Harga jual di bawah biaya rata-rata. Naikkan harga, negosiasi supplier, atau hentikan diskon |
| Belum ada penjualan | Tidak ada baris keluar | HPP dan margin belum bisa diuji. Catat penjualan lebih dulu |

Ambang pembulatan `0,000000001` rupiah dipakai untuk menghindari kesalahan angka desimal.
Margin yang sama persis dengan target dianggap memenuhi target.

## Peringatan

Selain status, tool menulis catatan berikut jika kondisinya terpenuhi:

- Kenaikan harga beli melebihi `--ambang-kenaikan-persen` dibanding pembelian sebelumnya.
- Ada penjualan dengan harga di bawah biaya rata-rata pada saat penjualan.
- Margin kotor di bawah target.
- Stok akhir nol setelah ada penjualan, sehingga harga jual minimum belum bisa dihitung.
- Nilai persediaan akhir lebih dari 30 persen dari total pembelian.
- Belum ada penjualan.

Peringatan bukan keputusan otomatis. Periksa data dan konteks sebelum mengubah harga.

## Asumsi

- Satu file berisi satu SKU. Jika satu toko punya beberapa SKU dengan harga beli berbeda,
  jalankan tool sekali per SKU lalu jumlahkan hasilnya. Rata-rata biaya tidak boleh dicampur
  antar SKU karena setiap SKU punya nilai dan perputaran sendiri.
- Satu unit berarti satu barang jadi yang dijual. Untuk bundel, ubah dulu komponennya menjadi
  unit setara atau hitung HPP bundel secara terpisah.
- Semua pergerakan diurutkan berdasarkan tanggal. Untuk tanggal yang sama, urutan file dipakai
  karena moving average bergantung pada urutan kejadian.
- Pembelian dan penjualan adalah satu-satunya sumber pergerakan. Retur penjualan yang masuk
  kembali ke stok bisa dicatat sebagai `masuk` dengan harga beli asal. Barang rusak, sampel
  gratis, dan barang hilang tidak dimodelkan; catat terpisah agar tidak mengacaukan omzet dan
  HPP.
- Harga satuan pembelian mencakup harga barang. Ongkir masuk, bea, dan biaya bongkar muat
  sebaiknya ditambahkan ke harga satuan agar nilai persediaan lebih akurat.
- Harga satuan penjualan adalah harga yang dibayar pembeli sebelum potongan platform. HPP
  tidak memuat komisi, biaya layanan, ongkir yang ditanggung seller, iklan, kemasan, dan
  pajak. Untuk biaya all-in, gabungkan hasil tool ini dengan
  [Biaya Total Marketplace](../36-biaya-total-marketplace/).
- Margin kotor di sini adalah margin sebelum biaya operasional. Laba bersih bisa jauh lebih
  kecil setelah biaya platform dan iklan.
- FIFO hanya dipakai sebagai pembanding informasional. Tool tidak menyarankan satu metode
  akuntansi dan tidak menghitung pajak. Pilihan metode pencatatan mengikuti kebijakan usaha
  dan aturan yang berlaku.
- Tidak ada perhitungan musim, permintaan, kadaluwarsa, atau biaya penyimpanan. Tool hanya
  mengolah angka yang ada di file.
- Semua angka adalah perkiraan perencanaan dari data penjual, bukan laporan akuntansi resmi
  atau jaminan hasil.

## Test

```bash
cd 85-kalkulator-hpp-rata-rata
python3 -m py_compile ./*.py
python3 -m unittest discover -s . -p 'test_*.py'
```

Test memakai `unittest` dan mencakup 58 kasus: contoh bawaan, total pembelian, HPP dan margin,
nilai persediaan akhir, harga jual minimum, perbandingan FIFO, status dan peringatan, dua
pembelian dengan satu rata-rata, pengurutan tanggal, penjualan di bawah biaya, kenaikan harga
beli di bawah ambang, tanpa penjualan, stok akhir nol, margin di bawah target, persediaan
tertahan, seluruh validasi input, batas jumlah pergerakan, parsing CSV (header, BOM, kolom
ekstra, titik ribuan, baris kosong, alias jenis), input tidak valid (tanggal, jenis, jumlah,
harga, kolom hilang, file kosong), format angka Indonesia, output teks, JSON, CSV, serta CLI
(default, file, JSON, CSV, konflik format, file tidak ada, konfigurasi tidak valid, flag tidak
dikenal, bantuan), dan larangan em dash serta en dash pada output.

## Struktur

```text
85-kalkulator-hpp-rata-rata/
├── main.py        Entry point, argparse, pemilihan format output
├── hpp.py         Logika murni: validasi, moving average, FIFO, format angka
├── report.py      Penulis output teks, JSON, dan CSV
├── test_hpp.py    Test unittest
└── README.md
```

## Catatan

Jangan memakai harga beli terakhir sebagai HPP jika stok masih bercampur dari beberapa
pembelian. Pada contoh bawaan, harga beli terakhir Rp 53.000, tetapi biaya rata-rata akhir
Rp 50.412 karena masih ada sisa dari pembelian yang lebih murah. Memakai harga terakhir akan
membuat margin terlihat lebih tipis daripada kenyataan, sedangkan memakai harga pertama akan
membuat margin terlihat lebih tebal.

Perbarui file setiap kali ada pembelian atau penjualan. Untuk seller yang mencatat pesanan di
spreadsheet, ekspor dulu pesanan dan pembelian ke CSV, lalu jalankan tool ini. Jika ada
perbedaan dengan stok fisik, selesaikan dulu dengan
[Pemeriksa Selisih Stok Opname](../75-pemeriksa-selisih-stok-opname/), baru hitung ulang HPP.
Selisih stok yang tidak dijelaskan akan membuat nilai persediaan dan HPP berikutnya ikut
salah.

Perhatikan kenaikan harga beli, bukan hanya harga jual. Pada contoh bawaan, kenaikan dari
Rp 42.000 ke Rp 46.500 sudah melewati ambang 10 persen. Kenaikan seperti ini biasanya perlu
diteruskan ke harga jual, tetapi jangan langsung menaikkan harga tanpa melihat harga pesaing
dan elastisitas permintaan.

Gunakan `--target-margin-persen` sebagai batas bawah, bukan angka pasti. Harga jual minimum
yang dihasilkan belum memasukkan komisi platform, ongkir, iklan, dan kemasan. Setelah
mendapat angka dari tool ini, hitung biaya all-in dengan
[Biaya Total Marketplace](../36-biaya-total-marketplace/) sebelum menetapkan harga akhir.

## Lisensi

MIT, mengikuti lisensi repository.
