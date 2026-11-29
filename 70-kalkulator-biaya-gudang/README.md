# Kalkulator Biaya Gudang

CLI untuk menghitung biaya gudang per bulan, per pesanan, dan per unit simpan. Tool ini juga
memeriksa kapasitas ruang dari ukuran karton dan tumpukan, lalu membandingkan biaya gudang
sendiri dengan tarif fulfillment 3PL.

Berbeda dari [Kalkulator Stok Mati](../56-kalkulator-stok-mati/) yang menghitung modal yang
tertahan di barang tidak laku, tool ini menghitung biaya tempat menyimpan stok. Berbeda juga
dari [Kalkulator Modal Kerja Pencairan](../69-kalkulator-modal-kerja-pencairan/) yang membahas
uang tertahan karena pencairan marketplace, dan dari
[Biaya Total Marketplace](../36-biaya-total-marketplace/) yang menjumlahkan potongan platform.
Tool ini fokus pada sewa, listrik, staf, peralatan, serta biaya handling barang masuk dan
pesanan keluar.

## Masalah yang dipecahkan

Banyak seller menyimpan stok di rumah, ruko, atau gudang kecil dan merasa biaya gudang hampir
nol. Padahal biaya sebenarnya muncul dari hal yang jarang dihitung:

- Sewa tempat dan service charge dibayar per bulan, bukan per pesanan.
- Listrik, air, internet, dan keamanan ikut menambah biaya tetap.
- Gaji staf gudang tetap berjalan walaupun pesanan sedang sepi.
- Rak, troli, timbangan, dan peralatan lain perlu diganti secara berkala.
- Barang masuk dan pesanan keluar butuh tenaga dan biaya handling.
- Ruang terbatas membuat stok tidak muat atau lorong menjadi sempit.
- Tarif 3PL terlihat mahal per pesanan, tetapi bisa lebih murah setelah biaya tetap dihitung.

Tool ini menjawab pertanyaan praktis:

- Berapa total biaya gudang per bulan?
- Berapa biaya gudang untuk setiap pesanan?
- Berapa biaya menyimpan satu unit selama satu bulan atau satu hari?
- Berapa kapasitas unit yang benar-benar muat di gudang?
- Apakah stok sekarang masih muat atau sudah melebihi kapasitas?
- Pada volume pesanan berapa gudang sendiri mulai lebih murah dari 3PL?
- Berapa selisih biaya bulanan antara gudang sendiri dan 3PL?

## Cara run

Butuh Go 1.21 atau lebih baru. Tidak ada dependency eksternal.

```bash
cd 70-kalkulator-biaya-gudang
go run .
```

Build binary:

```bash
go build -o kalkulator-biaya-gudang .
./kalkulator-biaya-gudang
```

## Contoh perintah

Pakai contoh bawaan, yaitu gudang 48 m2 dengan 15.000 unit stok dan 1.200 pesanan per bulan:

```bash
go run .
```

Ubah luas, sewa, stok, dan jumlah pesanan:

```bash
go run . -luas 72 -sewa-m2 150000 -stok 20000 -pesanan 1800
```

Bandingkan dengan tarif 3PL yang lebih tinggi:

```bash
go run . -3pl-pesanan 9000 -3pl-karton 4000
```

Lihat biaya gudang sendiri tanpa perbandingan 3PL:

```bash
go run . -3pl-pesanan 0 -3pl-karton 0
```

Keluarkan JSON untuk diproses skrip lain:

```bash
go run . -json
```

Keluarkan CSV rincian biaya bulanan untuk spreadsheet:

```bash
go run . -csv > biaya-gudang.csv
```

## Contoh output

Output teks dengan data bawaan:

```text
Kalkulator Biaya Gudang
=======================

Luas gudang                 : 48,0 m2
Sewa per m2                 : Rp 125.000
Service, listrik, air       : Rp 750.000
Gaji staf gudang            : Rp 2.800.000
Penyusutan peralatan        : Rp 350.000
Biaya lain                  : Rp 150.000
Pesanan per bulan           : 1.200
Stok rata-rata              : 15.000 unit
Isi per karton              : 24 unit
Dimensi karton              : 50,0 x 40,0 x 40,0 cm
Volume karton               : 80,0 liter
Tumpukan per posisi         : 5 karton
Lorong dan gang             : 25,00%

Biaya bulanan:
Sewa gudang                 : Rp 6.000.000
Biaya tetap bulanan         : Rp 10.050.000
Handling barang masuk       : Rp 240.000
Handling pesanan keluar     : Rp 1.440.000
Total biaya bulanan         : Rp 11.730.000
Biaya tetap per m2          : Rp 209.375
Biaya per pesanan           : Rp 9.775
Simpan per unit per bulan   : Rp 670
Simpan per unit per hari    : Rp 22
Handling per pesanan        : Rp 1.400

Kapasitas ruang:
Luas lantai per karton      : 0,20 m2
Luas efektif                : 36,0 m2
Posisi karton               : 180
Kapasitas karton            : 900
Kapasitas unit              : 21.600
Karton terpakai             : 625
Luas dibutuhkan             : 33,3 m2
Sisa luas                   : 14,7 m2
Pemakaian ruang             : 69,44%
Status ruang                : Cukup

Perbandingan 3PL:
Biaya 3PL per bulan         : Rp 9.360.000
3PL per pesanan efektif     : Rp 7.800
3PL lebih hemat             : Rp 2.370.000
Kesimpulan                  : 3PL lebih murah
Titik impas volume          : 1.577 pesanan per bulan
Status titik impas          : belum tercapai, perlu 377 pesanan lagi
```

Contoh JSON singkat dari:

```bash
go run . -json
```

```json
{
  "total_monthly": 11730000,
  "cost_per_order": 9775,
  "storage_per_unit_month": 670,
  "storage_per_unit_day": 22,
  "capacity_units": 21600,
  "cartons_stored": 625,
  "area_needed_m2": 33.333333333333336,
  "utilization_pct": 69.44444444444446,
  "space_status": "Cukup",
  "third_party_total": 9360000,
  "difference": 2370000,
  "cheaper": "3PL lebih murah",
  "break_even_orders": 1577,
  "break_even_possible": true,
  "break_even_reached": false
}
```

Output sebenarnya juga memuat objek `config` dan field biaya lain. Contoh di atas dipotong
supaya ringkas.

Contoh CSV dari `go run . -csv`:

```csv
komponen,biaya_bulanan
sewa,6000000
service_listrik_air,750000
gaji_staf,2800000
penyusutan_peralatan,350000
biaya_lain,150000
handling_masuk,240000
handling_keluar,1440000
total,11730000
```

CSV berisi rincian biaya bulanan. Ringkasan per pesanan, kapasitas, dan perbandingan 3PL ada
di output teks dan JSON.

## Format input

Semua input lewat flag. Angka rupiah memakai bilangan bulat tanpa titik. Angka desimal memakai
titik, misalnya `48.5`, bukan `48,5`.

| Flag | Default | Arti |
|---|---|---|
| `-luas` | `48` | Luas lantai gudang dalam m2 |
| `-sewa-m2` | `125000` | Sewa per m2 per bulan dalam rupiah |
| `-service` | `750000` | Service charge, listrik, air, dan internet per bulan |
| `-gaji` | `2800000` | Gaji staf gudang per bulan |
| `-peralatan` | `350000` | Penyusutan rak, troli, dan timbangan per bulan |
| `-lain` | `150000` | Biaya gudang lain per bulan |
| `-isi-karton` | `24` | Jumlah unit dalam satu karton |
| `-panjang` | `50` | Panjang karton dalam cm |
| `-lebar` | `40` | Lebar karton dalam cm |
| `-tinggi` | `40` | Tinggi karton dalam cm |
| `-tumpuk` | `5` | Jumlah karton per tumpukan |
| `-lorong` | `25` | Persentase luas lantai untuk lorong dan gang |
| `-stok` | `15000` | Stok rata-rata dalam unit |
| `-pesanan` | `1200` | Pesanan per bulan |
| `-karton-masuk` | `120` | Karton yang masuk per bulan |
| `-biaya-masuk` | `2000` | Biaya handling per karton masuk |
| `-biaya-keluar` | `1200` | Biaya handling per pesanan keluar |
| `-3pl-pesanan` | `7500` | Tarif 3PL per pesanan, isi `0` untuk melewati perbandingan |
| `-3pl-karton` | `3000` | Tarif 3PL per karton masuk |
| `-json` | `false` | Output JSON |
| `-csv` | `false` | Output CSV rincian biaya bulanan |

Isi `-3pl-pesanan 0 -3pl-karton 0` jika hanya ingin menghitung biaya gudang sendiri.
Perbandingan 3PL dilewati dan output tetap menampilkan biaya gudang.

## Cara hitung

Biaya bulanan:

- Sewa gudang = `luas x sewa per m2`.
- Biaya tetap = sewa + service + gaji + peralatan + biaya lain.
- Handling masuk = `karton masuk x biaya masuk per karton`.
- Handling keluar = `pesanan x biaya keluar per pesanan`.
- Total biaya = biaya tetap + handling masuk + handling keluar.
- Biaya tetap per m2 = biaya tetap / luas.
- Biaya per pesanan = total biaya / jumlah pesanan.
- Biaya simpan per unit per bulan = biaya tetap / stok rata-rata.
- Biaya simpan per unit per hari = biaya simpan per bulan / 30.
- Biaya handling per pesanan = (handling masuk + handling keluar) / jumlah pesanan.

Kapasitas ruang:

- Luas lantai per karton = `panjang x lebar / 10.000` dalam m2.
- Volume karton = `panjang x lebar x tinggi / 1.000` dalam liter.
- Luas efektif = `luas x (1 - lorong / 100)`.
- Posisi karton = luas efektif / luas lantai per karton, dibulatkan ke bawah.
- Kapasitas karton = posisi karton x tumpukan.
- Kapasitas unit = kapasitas karton x isi per karton.
- Karton terpakai = stok rata-rata / isi per karton, dibulatkan ke atas.
- Luas dibutuhkan = `(karton terpakai / tumpukan) x luas lantai per karton / (1 - lorong / 100)`.
- Pemakaian ruang = luas dibutuhkan / luas gudang x 100.

Perbandingan 3PL:

- Biaya 3PL = `pesanan x tarif 3PL per pesanan + karton masuk x tarif 3PL per karton`.
- Selisih = total biaya gudang sendiri - biaya 3PL. Selisih positif berarti 3PL lebih murah.
- Titik impas volume hanya dihitung jika tarif 3PL per pesanan lebih tinggi dari biaya keluar
  per pesanan. Rumusnya: `(biaya tetap + handling masuk sendiri - handling masuk 3PL)`
  dibagi `(tarif 3PL per pesanan - biaya keluar per pesanan)`, dibulatkan ke atas.

Contoh bawaan: sewa Rp 6.000.000 ditambah service, gaji, peralatan, dan biaya lain menjadi
biaya tetap Rp 10.050.000. Handling masuk Rp 240.000 dan handling keluar Rp 1.440.000 membuat
total Rp 11.730.000 per bulan. Dibagi 1.200 pesanan, biaya gudang menjadi Rp 9.775 per
pesanan. Biaya 3PL Rp 9.360.000, sehingga 3PL lebih hemat Rp 2.370.000 per bulan. Gudang
sendiri baru lebih murah di atas 1.577 pesanan per bulan.

## Status

Status ruang:

| Status | Syarat | Arti |
|---|---|---|
| Lega | Pemakaian sampai 60% | Masih banyak ruang untuk pertumbuhan stok |
| Cukup | Pemakaian di atas 60% sampai 85% | Masih aman, sisakan ruang untuk lorong |
| Padat | Pemakaian di atas 85% sampai 100% | Hampir penuh, siapkan perluasan atau kurangi stok |
| Tidak muat | Pemakaian di atas 100% | Stok melebihi kapasitas gudang |

Perbandingan biaya:

| Status | Syarat | Arti |
|---|---|---|
| 3PL lebih murah | Total gudang sendiri lebih besar dari 3PL | Pertimbangkan pindah ke 3PL |
| Gudang sendiri lebih murah | Total sendiri lebih kecil dari 3PL | Pertahankan gudang sendiri |
| Biaya sama | Total gudang sendiri sama dengan 3PL | Pilih berdasarkan kontrol dan fleksibilitas |
| 3PL belum diisi | Tarif 3PL per pesanan dan per karton sama dengan 0 | Perbandingan dilewati |

## Asumsi

- Semua biaya adalah biaya bulanan. Sewa per m2 dianggap harga sewa bersih. Jika sewa sudah
  termasuk service charge, isi `-service` dengan komponen lain atau `0` supaya tidak dihitung
  dua kali.
- Luas gudang adalah luas lantai bersih yang bisa dipakai. Lorong dan gang mengurangi luas
  efektif sesuai persentase di `-lorong`.
- Tumpukan dihitung dalam jumlah karton, bukan tinggi cm. Tinggi karton hanya dipakai untuk
  menampilkan volume karton.
- Stok rata-rata adalah jumlah unit barang jadi, bukan jumlah karton. Jika stok berubah cepat,
  pakai rata-rata mingguan atau bulanan yang wajar.
- Karton masuk dan biaya handling adalah angka per bulan. Biaya handling bisa berupa upah
  bongkar, transport dari drop point, atau biaya tenaga kerja internal.
- Biaya keluar per pesanan hanya untuk pekerjaan gudang, misalnya mengambil barang, memeriksa,
  dan menyerahkan ke kurir. Ongkir, komisi marketplace, dan kemasan produk tidak termasuk.
- Penyusutan peralatan adalah biaya bulanan. Jika membeli rak Rp 3.600.000 dan dipakai 36 bulan,
  isi `-peralatan 100000`.
- Perbandingan 3PL memakai jumlah pesanan dan karton masuk yang sama. Biaya minimum bulanan,
  biaya penyimpanan 3PL, biaya retur, dan surcharge belum termasuk.
- Titik impas hanya berlaku untuk perubahan volume pesanan. Jika tarif 3PL per pesanan tidak
  lebih tinggi dari biaya keluar sendiri, tidak ada titik impas volume yang bisa dihitung.
- Pembulatan dilakukan ke rupiah terdekat. Luas ditampilkan dengan satu desimal, persentase
  dengan dua desimal. Hasil bisa berbeda satu atau dua rupiah dari spreadsheet yang membulatkan
  di akhir.
- Tool tidak melakukan panggilan jaringan dan tidak menyimpan data pengguna.

## Test

```bash
cd 70-kalkulator-biaya-gudang
go vet ./...
go test ./...
```

Test memakai table-driven test dan mencakup perhitungan contoh bawaan, sewa lebih tinggi,
tanpa staf, stok melebihi kapasitas, 3PL tanpa biaya karton, 3PL belum diisi, 3PL lebih mahal,
biaya keluar lebih tinggi dari 3PL, validasi luas, sewa, service, gaji, peralatan, biaya lain,
isi karton, dimensi karton, tumpukan, lorong, stok, pesanan, karton masuk, biaya masuk, biaya
keluar, tarif 3PL, batas status ruang, format rupiah, format desimal, format persen, output
teks, output tanpa 3PL, JSON, CSV, dan parsing flag.

## Struktur

```text
70-kalkulator-biaya-gudang/
├── go.mod
├── main.go           Entry point, flag, dan pemilihan format output
├── warehouse.go      Logika murni: validasi, perhitungan, dan format angka
├── output.go         Penulis output teks, JSON, dan CSV
├── warehouse_test.go Table-driven test
└── README.md
```

## Catatan

Ukur luas gudang dengan meteran dan kurangi area yang benar-benar tidak bisa dipakai, misalnya
pintu, tangga, atau tumpukan barang pribadi. Hitung stok rata-rata dari catatan stok, bukan dari
perasaan. Jika gudang berada di rumah, tetap pisahkan biaya listrik, air, dan internet dengan
porsi yang wajar supaya biaya toko tidak tercampur biaya rumah tangga. Sebelum pindah ke 3PL,
minta rincian tarif tertulis karena biaya minimum, penyimpanan, dan retur bisa mengubah
perbandingan.

## Lisensi

MIT, mengikuti lisensi repository.
