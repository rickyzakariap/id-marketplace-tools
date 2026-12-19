# Kalkulator Biaya Setor Paket

CLI untuk memutuskan apakah seller sebaiknya setor paket sendiri ke kurir atau memakai
layanan pickup. Tool ini menghitung biaya BBM, parkir, tol, biaya lain kendaraan, dan nilai
waktu per setoran, lalu membandingkannya dengan biaya pickup per paket dan per penjemputan.
Hasilnya berupa status Setor sendiri, Pickup, atau Seimbang, biaya per paket, titik impas,
tabel skenario nilai waktu, dan rekomendasi.

Berbeda dari [Pemeriksa Ongkir Volumetrik](../60-pemeriksa-ongkir-volumetrik/) yang mengaudit
tagihan berat dan dimensi, tool ini menghitung biaya perjalanan seller ke titik setor.
Berbeda juga dari [Pemantau Tenggat Kirim](../61-pemantau-tenggat-kirim/) yang memantau batas
waktu kirim, dari [Kalkulator Biaya Gudang](../70-kalkulator-biaya-gudang/) yang menghitung
biaya ruang simpan, dari [Kalkulator Kapasitas Packing](../78-kalkulator-kapasitas-packing/)
yang menghitung tenaga dan waktu packing, dan dari
[Kalkulator Asuransi Pengiriman](../89-kalkulator-asuransi-pengiriman/) yang membandingkan
premi asuransi dengan risiko klaim. Fokus tool ini adalah biaya perjalanan setor paket
sendiri versus biaya pickup kurir.

## Masalah yang dipecahkan

Banyak seller memilih setor paket sendiri karena dianggap gratis. Padahal perjalanan ke
kurir atau agen punya biaya nyata: bensin, parkir, tol, keausan kendaraan, dan terutama
waktu. Jika setor tiga kali seminggu dengan waktu 45 menit per perjalanan, seller bisa
kehilangan hampir 10 jam per bulan yang sebenarnya bisa dipakai untuk packing, membalas
chat, atau mengurus iklan.

Sebaliknya, pickup kurir juga tidak selalu murah. Biaya pickup per paket terlihat kecil,
tetapi pada 300 paket per bulan biaya Rp 1.500 per paket menjadi Rp 450.000 per bulan.
Ada juga kurir yang menagih biaya tetap per penjemputan atau punya syarat jumlah paket
minimum. Tanpa perhitungan, seller hanya menebak berdasarkan rasa hemat atau malas.

Tool ini menjawab pertanyaan praktis:

- Berapa biaya setor sendiri per setoran, per bulan, dan per paket?
- Berapa biaya pickup per bulan dan biaya efektif per paket?
- Apakah setor sendiri atau pickup yang lebih murah pada kondisi sekarang?
- Pada tarif pickup per paket berapa pickup mulai lebih mahal?
- Pada nilai waktu per jam berapa keputusan berubah?
- Berapa jumlah paket minimum agar setor sendiri mulai lebih murah?
- Bagaimana keputusan berubah pada nilai waktu Rp 0 sampai Rp 40.000 per jam?
- Berapa perkiraan selisih biaya per tahun dari keputusan ini?

## Cara run

Butuh Python 3. Tidak ada dependency eksternal dan tidak perlu instalasi.

```bash
cd 90-kalkulator-biaya-setor-paket
python3 main.py
```

## Contoh perintah

Pakai contoh bawaan: 300 paket per bulan, setor 3 kali per minggu, jarak pulang pergi
12 km, konsumsi 40 km per liter, BBM Rp 10.000 per liter, parkir Rp 2.000 per setoran,
waktu 45 menit per setoran, nilai waktu Rp 15.000 per jam, dan pickup Rp 1.500 per paket.

```bash
python3 main.py
```

Uji pickup dengan biaya tetap per penjemputan:

```bash
python3 main.py --biaya-pickup-per-paket 1000 \
  --biaya-pickup-per-penjemputan 10000
```

Uji nilai waktu yang lebih tinggi, misalnya saat waktu seller dihargai Rp 40.000 per jam:

```bash
python3 main.py --nilai-waktu-per-jam 40000
```

Uji rute yang lebih jauh dan lebih lama:

```bash
python3 main.py --jarak-pulang-pergi-km 25 --waktu-per-setor-menit 90 \
  --parkir-per-setor 3000 --tol-per-setor 5000
```

Uji produk dengan paket lebih sedikit tetapi setor lebih sering:

```bash
python3 main.py --paket-per-bulan 80 --setoran-per-minggu 4
```

Keluarkan JSON untuk diproses skrip lain:

```bash
python3 main.py --json
```

Keluarkan CSV untuk spreadsheet:

```bash
python3 main.py --csv > biaya-setor-paket.csv
```

Lihat semua opsi:

```bash
python3 main.py --help
```

## Contoh output

Output teks dengan data bawaan:

```text
Kalkulator Biaya Setor Paket
============================

Input:
Paket per bulan                   : 300 paket
Setoran per minggu                : 3,00 kali
Setoran per bulan                 : 13,00 kali
Paket per setoran                 : 23,08 paket
Jarak pulang pergi                : 12,00 km
Konsumsi BBM                      : 40,00 km per liter
Harga BBM                         : Rp 10.000 per liter
Parkir per setoran                : Rp 2.000
Tol per setoran                   : Rp 0
Waktu per setoran                 : 45,00 menit
Nilai waktu per jam               : Rp 15.000
Biaya lain per setoran            : Rp 0
Biaya pickup per paket            : Rp 1.500
Biaya pickup per penjemputan      : Rp 0

Biaya setor sendiri:
BBM per setoran                   : Rp 3.000
Parkir, tol, dan biaya lain       : Rp 2.000
Nilai waktu per setoran           : Rp 11.250
Total biaya per setoran           : Rp 16.250
Total biaya per bulan             : Rp 211.250
Biaya per paket                   : Rp 704

Biaya pickup:
Biaya paket per bulan             : Rp 450.000
Biaya penjemputan per bulan       : Rp 0
Total biaya pickup per bulan      : Rp 450.000
Biaya efektif per paket           : Rp 1.500

Perbandingan:
Selisih pickup - setor per bulan  : +Rp 238.750
Selisih pickup - setor per tahun  : +Rp 2.865.000
Status                            : Setor sendiri

Titik impas:
Pickup maksimum per paket         : Rp 704
Nilai waktu maksimum per jam      : Rp 39.487
Minimum paket untuk setor         : 141 paket per bulan

Skenario nilai waktu:
Nilai waktu/jam  Biaya setor  Biaya pickup      Selisih  Status
           Rp 0    Rp 65.000    Rp 450.000  +Rp 385.000  Setor sendiri
       Rp 5.000   Rp 113.750    Rp 450.000  +Rp 336.250  Setor sendiri
      Rp 10.000   Rp 162.500    Rp 450.000  +Rp 287.500  Setor sendiri
    Rp 15.000 *   Rp 211.250    Rp 450.000  +Rp 238.750  Setor sendiri
      Rp 25.000   Rp 308.750    Rp 450.000  +Rp 141.250  Setor sendiri
      Rp 40.000   Rp 455.000    Rp 450.000    -Rp 5.000  Pickup
* = nilai waktu yang sedang dipakai

Rekomendasi:
Setor sendiri diperkirakan lebih murah Rp 238.750 per bulan atau Rp 2.865.000 per
tahun. Biaya setor sendiri Rp 704 per paket, sedangkan pickup Rp 1.500 per paket.
Setor sendiri tetap lebih murah selama nilai waktu tidak lebih dari Rp 39.487 per
jam. Dengan biaya penjemputan yang sama, pickup masih setara atau lebih murah jika
tarif per paket paling tinggi Rp 704. Setor sendiri mulai setara atau lebih murah
pada 141 paket per bulan.

Catatan:
- Pickup dimodelkan tanpa biaya tetap per penjemputan. Jika kurir menagih biaya per
  penjemputan, isi --biaya-pickup-per-penjemputan.
```

Pada contoh bawaan, setor sendiri menelan Rp 16.250 per setoran: Rp 3.000 BBM,
Rp 2.000 parkir, dan Rp 11.250 nilai waktu. Dengan 13 setoran per bulan, totalnya
Rp 211.250 atau Rp 704 per paket. Pickup Rp 1.500 per paket menjadi Rp 450.000 per bulan,
sehingga setor sendiri menghemat Rp 238.750 per bulan atau Rp 2.865.000 per tahun.

Jika nilai waktu dinaikkan ke Rp 40.000 per jam, biaya setor sendiri naik menjadi
Rp 455.000 per bulan dan pickup berubah menjadi lebih murah Rp 5.000 per bulan. Tabel
skenario menunjukkan peralihan itu: setor sendiri masih unggul sampai nilai waktu
sekitar Rp 39.487 per jam. Pada tarif pickup yang sama, pickup tetap setara atau lebih
murah selama tarif per paket tidak lebih dari Rp 704.

Contoh JSON dari `python3 main.py --json`:

```json
{
  "config": {
    "packages_per_month": 300,
    "trips_per_week": 3.0,
    "distance_km": 12.0,
    "consumption_km_per_liter": 40.0,
    "fuel_price": 10000,
    "parking_per_trip": 2000,
    "toll_per_trip": 0,
    "minutes_per_trip": 45.0,
    "hourly_value": 15000,
    "other_per_trip": 0,
    "pickup_per_package": 1500,
    "pickup_per_pickup": 0
  },
  "summary": {
    "monthly_trips": 13.0,
    "packages_per_trip": 23.0769,
    "fuel_per_trip": 3000,
    "fixed_per_trip": 2000,
    "time_cost_per_trip": 11250,
    "dropoff_per_trip": 16250,
    "dropoff_monthly": 211250,
    "dropoff_per_package": 704,
    "pickup_package_monthly": 450000,
    "pickup_visit_monthly": 0,
    "pickup_monthly": 450000,
    "pickup_per_package": 1500,
    "time_hours_monthly": 9.75,
    "savings_monthly": 238750,
    "savings_yearly": 2865000
  },
  "break_even": {
    "max_pickup_per_package": 704,
    "max_hourly_value": 39487,
    "min_packages_for_dropoff": 141
  },
  "status": "Setor sendiri",
  "recommendation": "Setor sendiri diperkirakan lebih murah Rp 238.750 per bulan atau Rp 2.865.000 per tahun. Biaya setor sendiri Rp 704 per paket, sedangkan pickup Rp 1.500 per paket. Setor sendiri tetap lebih murah selama nilai waktu tidak lebih dari Rp 39.487 per jam. Dengan biaya penjemputan yang sama, pickup masih setara atau lebih murah jika tarif per paket paling tinggi Rp 704. Setor sendiri mulai setara atau lebih murah pada 141 paket per bulan.",
  "scenarios": [
    {
      "hourly_value": 0,
      "dropoff_monthly": 65000,
      "pickup_monthly": 450000,
      "savings_monthly": 385000,
      "dropoff_per_package": 217,
      "pickup_per_package": 1500,
      "is_actual": false,
      "status": "Setor sendiri"
    }
  ],
  "warnings": [
    "Pickup dimodelkan tanpa biaya tetap per penjemputan. Jika kurir menagih biaya per penjemputan, isi --biaya-pickup-per-penjemputan."
  ]
}
```

JSON di atas dipotong pada bagian `scenarios` agar mudah dibaca. Output sebenarnya memuat
baris skenario 0, 5.000, 10.000, 15.000, 25.000, dan 40.000 rupiah per jam, ditambah nilai
aktual jika belum ada di daftar. Nilai `break_even` bisa bernilai `null` jika titik impas
tidak ada pada kondisi yang dimasukkan.

Contoh CSV dari `python3 main.py --csv`:

```csv
jenis,nilai_waktu_per_jam,setoran_per_bulan,paket_per_setoran,biaya_setor_bulanan,biaya_pickup_bulanan,selisih_bulanan,biaya_setor_per_paket,biaya_pickup_per_paket,status
skenario_0,0,13.00,23.08,65000,450000,385000,217,1500,Setor sendiri
skenario_5000,5000,13.00,23.08,113750,450000,336250,379,1500,Setor sendiri
skenario_10000,10000,13.00,23.08,162500,450000,287500,542,1500,Setor sendiri
aktual,15000,13.00,23.08,211250,450000,238750,704,1500,Setor sendiri
skenario_25000,25000,13.00,23.08,308750,450000,141250,1029,1500,Setor sendiri
skenario_40000,40000,13.00,23.08,455000,450000,-5000,1517,1500,Pickup
```

CSV memakai titik sebagai desimal, tanpa pemisah ribuan, dan tanpa format rupiah. Kolom
`jenis` berisi `aktual` untuk nilai waktu yang sedang dipakai atau `skenario_<nilai>` untuk
baris pembanding. Nilai negatif pada `selisih_bulanan` berarti pickup lebih murah.

## Format input

Semua input lewat flag. Angka desimal memakai titik, misalnya `40.0`. Angka rupiah memakai
bilangan bulat tanpa titik, misalnya `10000`. Setiap flag bisa ditulis sebagai
`--flag nilai` atau `--flag=nilai`.

| Flag | Default | Arti |
|---|---|---|
| `--paket-per-bulan` | `300` | Rata-rata paket per bulan, 1 sampai 1.000.000 |
| `--setoran-per-minggu` | `3` | Frekuensi setor per minggu, 0,25 sampai 21 |
| `--jarak-pulang-pergi-km` | `12` | Jarak pulang pergi ke titik setor, 0 sampai 1.000 km |
| `--konsumsi-km-per-liter` | `40` | Konsumsi BBM kendaraan, 1 sampai 200 km per liter |
| `--harga-bbm` | `10000` | Harga BBM per liter, 0 sampai 1.000.000 |
| `--parkir-per-setor` | `2000` | Parkir per setoran, 0 sampai 1.000.000 |
| `--tol-per-setor` | `0` | Tol per setoran, 0 sampai 10.000.000 |
| `--waktu-per-setor-menit` | `45` | Waktu pulang pergi per setoran, 0 sampai 1.440 menit |
| `--nilai-waktu-per-jam` | `15000` | Nilai waktu seller per jam, 0 sampai 10.000.000 |
| `--biaya-lain-per-setor` | `0` | Biaya lain per setoran, 0 sampai 10.000.000 |
| `--biaya-pickup-per-paket` | `1500` | Biaya pickup per paket, 0 sampai 1.000.000 |
| `--biaya-pickup-per-penjemputan` | `0` | Biaya tetap per penjemputan, 0 sampai 10.000.000 |
| `--json` | `false` | Output JSON |
| `--csv` | `false` | Output CSV |
| `-h`, `--help` | `false` | Tampilkan bantuan |

Pilih salah satu antara `--json` dan `--csv`. Jika keduanya diisi, tool menolak dengan pesan
error. Tanpa flag format, output berupa teks.

Input yang tidak valid ditolak dengan pesan error dan exit code 2. Tool tidak memanggil
jaringan, tidak menyimpan data, dan tidak mengirim data ke mana pun.

## Cara hitung

Notasi:

- `N` = paket per bulan.
- `T` = setoran per minggu.
- `S` = setoran per bulan = `T x 52 / 12`.
- `X` = paket per setoran = `N / S`.
- `D` = jarak pulang pergi dalam km.
- `K` = konsumsi BBM dalam km per liter.
- `H` = harga BBM per liter.
- `P` = parkir per setoran.
- `L` = tol per setoran.
- `M` = waktu per setoran dalam menit.
- `W` = nilai waktu per jam.
- `O` = biaya lain per setoran.
- `F` = biaya pickup per paket.
- `V` = biaya pickup per penjemputan.

Biaya setor sendiri:

- BBM per setoran `= D / K x H`.
- Nilai waktu per setoran `= M / 60 x W`.
- Biaya tetap per setoran `= P + L + O`.
- Total per setoran `= BBM + nilai waktu + biaya tetap`.
- Total per bulan `= S x total per setoran`.
- Biaya per paket `= total per bulan / N`.

Biaya pickup:

- Biaya paket per bulan `= N x F`.
- Biaya penjemputan per bulan `= S x V`.
- Total pickup per bulan `= N x F + S x V`.
- Biaya efektif per paket `= total pickup per bulan / N`.

Perbandingan:

- Selisih bulanan `= total pickup per bulan - total setor per bulan`.
- Selisih tahunan `= selisih bulanan x 12`.
- Selisih positif berarti setor sendiri lebih murah. Selisih negatif berarti pickup lebih
  murah. Selisih nol setelah pembulatan rupiah berarti Seimbang.

Titik impas:

- Pickup maksimum per paket `= floor((total setor per bulan - S x V) / N)`. Jika hasilnya
  negatif, biaya penjemputan saja sudah lebih besar dari total setor, sehingga pickup tidak
  bisa lebih murah dengan tarif per paket berapa pun. Nilainya ditampilkan sebagai Tidak
  tercapai.
- Nilai waktu maksimum per jam `= floor((total pickup per bulan - biaya non-waktu setor per
  bulan) / jam setor per bulan)`. Biaya non-waktu adalah BBM, parkir, tol, dan biaya lain.
  Jika jam setor nol atau biaya non-waktu sudah lebih besar dari pickup, nilainya Tidak
  tercapai.
- Minimum paket untuk setor: jika `F > 0`, `ceil(S x (total per setoran - V) / F)`, minimal
  0. Jika `F = 0`, nilainya 0 saat `V` sama atau lebih besar dari total per setoran, dan
  Tidak ada ambang saat `V` lebih kecil karena pickup selalu lebih murah berapa pun jumlah
  paketnya.

Contoh bawaan:

- `S = 3 x 52 / 12 = 13` setoran per bulan.
- `X = 300 / 13 = 23,08` paket per setoran.
- BBM `= 12 / 40 x 10.000 = 3.000`.
- Nilai waktu `= 45 / 60 x 15.000 = 11.250`.
- Biaya tetap `= 2.000 + 0 + 0 = 2.000`.
- Total per setoran `= 3.000 + 11.250 + 2.000 = 16.250`.
- Total setor per bulan `= 13 x 16.250 = 211.250`.
- Biaya setor per paket `= 211.250 / 300 = 704,17`, ditampilkan Rp 704.
- Pickup `= 300 x 1.500 + 13 x 0 = 450.000`.
- Selisih `= 450.000 - 211.250 = 238.750` per bulan atau `2.865.000` per tahun.
- Pickup maksimum per paket `= floor(211.250 / 300) = 704`.
- Jam setor per bulan `= 45 / 60 x 13 = 9,75` jam. Nilai waktu maksimum
  `= floor((450.000 - 65.000) / 9,75) = 39.487`.
- Minimum paket untuk setor `= ceil(13 x 16.250 / 1.500) = ceil(140,83) = 141`.

Perhitungan memakai nilai yang belum dibulatkan. Rupiah dibulatkan ke rupiah terdekat untuk
tampilan. Batas maksimum pickup per paket dan nilai waktu maksimum dibulatkan ke bawah agar
tetap aman, sedangkan minimum paket dibulatkan ke atas. Rasio seperti setoran per bulan dan
paket per setoran ditampilkan dua desimal. Pembulatan dapat menggeser status Seimbang pada
selisih di bawah Rp 1.

## Status

Status dihitung dari selisih pickup dikurangi setor setelah pembulatan rupiah.

| Status | Syarat | Arti dan tindakan |
|---|---|---|
| Setor sendiri | Selisih positif | Setor sendiri diperkirakan lebih murah. Pertahankan rute yang sekarang, gabungkan setoran dengan keperluan lain, dan catat biaya nyata |
| Pickup | Selisih negatif | Pickup diperkirakan lebih murah. Periksa syarat minimum paket, area layanan, dan biaya per penjemputan sebelum memakainya |
| Seimbang | Selisih nol | Biaya keduanya sama setelah pembulatan. Pilih pickup jika waktu dan tenaga lebih berharga, atau setor sendiri jika rute dekat dan bisa digabung |

## Skenario nilai waktu

Tabel selalu memuat nilai waktu Rp 0, 5.000, 10.000, 15.000, 25.000, dan 40.000 per jam.
Jika nilai waktu aktual tidak ada di daftar itu, angka aktual ditambahkan dan urutannya
dirapikan. Tanda bintang menandai baris yang sedang dipakai.

Pada setiap baris, biaya setor dihitung ulang dengan nilai waktu tersebut, sedangkan biaya
pickup tetap karena tidak bergantung pada nilai waktu. Kolom Selisih adalah pickup dikurangi
setor. Tabel ini menunjukkan pada nilai waktu berapa keputusan mulai berubah. Pada contoh
bawaan, setor sendiri masih unggul di Rp 25.000 per jam, tetapi pickup sudah lebih murah di
Rp 40.000 per jam.

## Asumsi

- Satu setoran adalah satu perjalanan pulang pergi ke satu titik setor. Semua paket pada
  setoran itu dibawa bersama, dan frekuensi setoran dianggap tetap tidak bergantung pada
  jumlah paket.
- Biaya BBM dihitung dari jarak, konsumsi kendaraan, dan harga BBM. Kemacetan, kondisi
  jalan, dan perbedaan konsumsi tidak dimodelkan secara terpisah.
- Parkir dan tol dimasukkan per setoran. Keausan kendaraan, biaya servis, atau biaya lain
  bisa dimasukkan ke `--biaya-lain-per-setor` atau dengan menurunkan angka konsumsi.
- Nilai waktu adalah biaya peluang seller per jam. Angka ini bukan upah resmi atau tarif
  baku. Isi Rp 0 jika waktu setor dianggap tidak mengurangi pekerjaan lain.
- Biaya pickup dimodelkan per paket ditambah biaya tetap opsional per penjemputan.
  Frekuensi penjemputan diasumsikan sama dengan frekuensi setor. Syarat minimum paket,
  biaya area tertentu, promo, atau tarif bertingkat tidak dimodelkan.
- Jumlah paket per bulan adalah rata-rata. Lonjakan musiman, hari libur, dan perubahan
  volume per minggu tidak dimodelkan.
- Pajak, komisi marketplace, biaya kemasan, dan harga produk tidak dimasukkan karena tidak
  berubah oleh keputusan setor sendiri atau pickup. Untuk melihat biaya total, gabungkan
  hasil tool ini dengan [Biaya Total Marketplace](../36-biaya-total-marketplace/).
- Tarif pickup, harga BBM, parkir, dan tol adalah input dari seller, bukan tarif resmi kurir
  atau marketplace. Tool ini tidak memakai tarif tertentu dan tidak membaca dokumen kurir.
- Semua angka adalah perkiraan perencanaan, bukan laporan akuntansi atau jaminan biaya.

## Test

```bash
cd 90-kalkulator-biaya-setor-paket
python3 -m py_compile ./*.py
python3 -m unittest discover -s . -p 'test_*.py'
```

Test memakai `unittest` dan mencakup 53 kasus: perhitungan bawaan, titik impas, tabel
skenario, biaya pickup per penjemputan, nilai waktu kustom, kondisi seimbang, pickup lebih
mahal karena biaya penjemputan, pickup gratis, biaya per paket nol, nilai waktu nol, waktu
nol, peringatan, seluruh validasi input termasuk nilai tidak terhingga, format angka
Indonesia, output teks, JSON, CSV, parsing semua flag, konflik `--json` dan `--csv`, input
tidak valid, serta larangan em dash dan en dash pada output.

## Struktur

```text
90-kalkulator-biaya-setor-paket/
├── main.py          Entry point, parsing argumen, pemilihan format output
├── setor.py         Logika murni: biaya setor, pickup, titik impas, skenario, peringatan
├── report.py        Penulis output teks, JSON, dan CSV
├── test_setor.py    Unit test dan test CLI
└── README.md
```

## Catatan

Ukur jarak dan waktu setor selama satu sampai dua minggu sebelum mengandalkan angka default.
Catat odometer, waktu berangkat dan pulang, parkir, dan tol yang benar-benar dibayar. Data
nyata biasanya berbeda dari perkiraan, terutama waktu tunggu di agen atau kurir.

Nilai waktu sering menjadi penentu utama. Jika setor dikerjakan pemilik toko di sela
pekerjaan lain, tentukan apakah waktu itu benar-benar hilang atau hanya perjalanan pulang
yang bisa digabung dengan belanja bahan baku. Uji dua skenario, nilai waktu Rp 0 dan nilai
waktu yang jujur, untuk melihat rentang keputusan.

Jangan membandingkan pickup hanya dengan bensin. Pickup juga menghemat parkir, tol, dan
waktu, tetapi bisa lebih mahal karena tarif per paket dan syarat minimum. Sebaliknya, setor
sendiri bisa lebih murah jika memakai kurir yang letaknya di rute harian atau mendekat ke
agen di sekitar rumah.

Tinjau keputusan setiap kuartal atau saat harga BBM, tarif pickup, atau volume paket
berubah. Simpan hasil JSON atau CSV per periode agar perubahan biaya terlihat jelas.

## Lisensi

MIT, mengikuti lisensi repository.


