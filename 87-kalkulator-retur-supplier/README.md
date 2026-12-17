# Kalkulator Retur Supplier

CLI untuk membandingkan tiga pilihan saat supplier mengirim barang rusak: klaim retur ke
supplier, jual sebagai barang cacat, atau buang. Tool ini menghitung pemulihan yang diharapkan,
biaya klaim, kerugian bersih per bulan dan per tahun, serta titik impas peluang klaim
disetujui.

Berbeda dari [Pelacak Biaya Retur](../31-biaya-retur-tracker/) yang menghitung kerugian retur
dari pembeli, dari [Klaim Paket Hilang](../40-klaim-paket-hilang/) yang menghitung ganti rugi
paket hilang atau rusak di pengiriman, dari [Pemeriksa Biaya Garansi](../73-pemeriksa-biaya-garansi/)
yang menyiapkan cadangan klaim pembeli, dan dari [Kalkulator Stok Mati](../56-kalkulator-stok-mati/)
yang menghitung modal tertahan di barang tidak laku. Tool ini fokus pada satu keputusan:
barang rusak dari supplier sebaiknya diklaim, dijual cacat, atau dibuang.

## Masalah yang dipecahkan

Barang rusak dari supplier sering hanya dihitung sebagai modal hilang. Padahal ada dua jalur
pemulihan yang bisa dibandingkan: klaim ke supplier dan penjualan barang cacat. Klaim terlihat
menarik karena nilai refund terasa besar, tetapi ada ongkir kirim balik, biaya admin per klaim,
dan peluang klaim ditolak. Menjual barang cacat terlihat cepat, tetapi harganya bisa jauh di
bawah HPP. Membuang barang tidak menghasilkan apa pun selain ruang gudang.

Yang sering tidak dihitung bersamaan:

- Ongkir masuk yang menempel pada unit rusak ikut hilang, bukan hanya harga barang.
- Ongkir kirim balik dan biaya admin tetap keluar walaupun klaim ditolak.
- Peluang klaim disetujui mengubah nilai klaim menjadi nilai harapan, bukan nilai penuh.
- Barang yang dikirim balik ke supplier tidak bisa sekaligus dijual sebagai barang cacat.
- Tingkat barang rusak dari supplier jarang dicatat sebagai persentase dari unit diterima.
- Kerugian per bulan terasa kecil, tetapi setahun bisa cukup besar untuk mengganti supplier.
- Titik impas peluang setuju membantu memutuskan kapan klaim layak diajukan.

Tool ini menjawab pertanyaan praktis:

- Berapa modal yang tertahan di barang rusak bulan ini?
- Berapa nilai klaim yang dicari dan berapa biaya klaimnya?
- Berapa hasil klaim bersih setelah peluang disetujui dihitung?
- Berapa hasil jika barang rusak dijual sebagai barang cacat?
- Opsi mana yang paling menguntungkan pada angka saat ini?
- Berapa kerugian bersih per bulan, per tahun, dan per unit rusak?
- Pada peluang setuju berapa klaim mulai mengalahkan penjualan barang cacat?
- Apakah tingkat barang rusak sudah melewati ambang yang wajar?

## Cara run

Butuh Go 1.21 atau lebih baru. Tidak ada dependency eksternal.

```bash
cd 87-kalkulator-retur-supplier
go run .
```

Build binary:

```bash
go build -o kalkulator-retur-supplier .
./kalkulator-retur-supplier
```

## Contoh perintah

Pakai contoh bawaan, yaitu 500 unit diterima per bulan, 18 unit rusak, 2 klaim per bulan,
HPP Rp 60.000, ongkir masuk Rp 2.500 per unit, ongkir kirim balik Rp 8.000 per unit, biaya admin
Rp 15.000 per klaim, nilai klaim Rp 60.000 per unit, peluang setuju 80 persen, dan harga jual
barang cacat Rp 35.000 per unit:

```bash
go run .
```

Turunkan peluang setuju dan naikkan harga barang cacat:

```bash
go run . -peluang-setuju 60 -harga-cacat 40000
```

Naikkan jumlah barang rusak dan hitung ulang dengan nilai klaim lain:

```bash
go run . -unit-rusak 30 -nilai-klaim 50000
```

Lihat hasil sebagai JSON:

```bash
go run . -json
```

Keluarkan CSV untuk spreadsheet:

```bash
go run . -csv > retur-supplier.csv
```

Lihat semua opsi:

```bash
go run . -h
```

## Contoh output

Output teks dengan data bawaan:

```text
Kalkulator Retur Supplier
==========================

Input:
Unit diterima per bulan         : 500 unit
Unit rusak per bulan            : 18 unit
Klaim per bulan                 : 2 kali
HPP per unit                    : Rp 60.000
Ongkir masuk per unit           : Rp 2.500
Ongkir kirim balik per unit     : Rp 8.000
Biaya admin per klaim           : Rp 15.000
Nilai klaim per unit            : Rp 60.000
Peluang klaim disetujui         : 80,00%
Harga jual barang cacat         : Rp 35.000
Ambang tingkat cacat            : 3,00%

Ringkasan bulanan:
Tingkat barang rusak            : 3,60%
Modal per unit rusak            : Rp 62.500
Modal tertahan di barang rusak  : Rp 1.125.000
Nilai klaim dicari              : Rp 1.080.000
Biaya klaim                     : Rp 174.000
Nilai klaim harapan             : Rp 864.000
Hasil klaim bersih              : Rp 690.000
Hasil jual barang cacat         : Rp 630.000
Hasil buang                     : Rp 0
Opsi terbaik                    : Klaim ke supplier
Pemulihan terbaik               : Rp 690.000
Kerugian bersih per bulan       : Rp 435.000
Kerugian bersih per tahun       : Rp 5.220.000
Kerugian per unit rusak         : Rp 24.167
Rasio pemulihan modal           : 61,33%

Titik impas peluang klaim:
Titik impas lawan jual cacat    : 74,44%
Titik impas lawan buang         : 16,11%

Peringatan:
- Tingkat barang rusak 3,60% melebihi ambang 3,00%. Catat foto, nomor lot, dan tanggal terima sebelum klaim.

Kesimpulan:
Klaim ke supplier adalah opsi terbaik bulan ini. Peluang setuju 80,00% berada di atas titik impas 74,44% dibanding menjual barang cacat. Sisa kerugian Rp 435.000 per bulan.
```

Contoh saat menjual barang cacat lebih menguntungkan, dari
`go run . -peluang-setuju 60 -harga-cacat 40000`:

```text
Nilai klaim harapan             : Rp 648.000
Hasil klaim bersih              : Rp 474.000
Hasil jual barang cacat         : Rp 720.000
Opsi terbaik                    : Jual sebagai barang cacat
Pemulihan terbaik               : Rp 720.000
Kerugian bersih per bulan       : Rp 405.000
Kerugian bersih per tahun       : Rp 4.860.000
Kerugian per unit rusak         : Rp 22.500
Rasio pemulihan modal           : 64,00%

Titik impas peluang klaim:
Titik impas lawan jual cacat    : 82,78%
Titik impas lawan buang         : 16,11%

Peringatan:
- Tingkat barang rusak 3,60% melebihi ambang 3,00%. Catat foto, nomor lot, dan tanggal terima sebelum klaim.
- Peluang klaim disetujui 60,00% di bawah titik impas 82,78% untuk mengalahkan penjualan barang cacat.

Kesimpulan:
Jual sebagai barang cacat lebih menguntungkan. Klaim baru layak jika peluang setuju naik ke 82,78%. Kerugian bersih Rp 405.000 per bulan.
```

Contoh JSON dari `go run . -json`:

```json
{
  "config": {
    "units_received": 500,
    "defective_units": 18,
    "claims_per_month": 2,
    "product_cost": 60000,
    "inbound_shipping": 2500,
    "return_shipping": 8000,
    "claim_admin": 15000,
    "claim_value": 60000,
    "approval_rate_pct": 80,
    "defect_sell_price": 35000,
    "defect_limit_pct": 3
  },
  "defect_rate_pct": 3.5999999999999996,
  "capital_per_unit": 62500,
  "tied_capital": 1125000,
  "claim_value_sought": 1080000,
  "claim_cost": 174000,
  "expected_claim": 864000,
  "claim_net": 690000,
  "sell_as_defect": 630000,
  "discard_value": 0,
  "best_option": "Klaim ke supplier",
  "best_recovery": 690000,
  "monthly_loss": 435000,
  "annual_loss": 5220000,
  "loss_per_unit": 24166.666666666668,
  "recovery_ratio_pct": 61.33333333333333,
  "break_even_vs_sell_pct": 74.44444444444444,
  "break_even_vs_discard_pct": 16.11111111111111,
  "break_even_vs_sell_valid": true,
  "break_even_vs_discard_valid": true,
  "warnings": [
    "Tingkat barang rusak 3,60% melebihi ambang 3,00%. Catat foto, nomor lot, dan tanggal terima sebelum klaim."
  ],
  "verdict": "Klaim ke supplier adalah opsi terbaik bulan ini. Peluang setuju 80,00% berada di atas titik impas 74,44% dibanding menjual barang cacat. Sisa kerugian Rp 435.000 per bulan."
}
```

Contoh CSV dari `go run . -csv`:

```csv
metrik,nilai
unit_diterima,500
unit_rusak,18
klaim_per_bulan,2
hpp_per_unit,60000
ongkir_masuk_per_unit,2500
ongkir_kirim_balik_per_unit,8000
biaya_admin_per_klaim,15000
nilai_klaim_per_unit,60000
peluang_setuju_persen,80.0000
harga_jual_barang_cacat,35000
ambang_tingkat_cacat_persen,3.0000
tingkat_barang_rusak_persen,3.6000
modal_per_unit_rusak,62500
modal_tertahan,1125000
nilai_klaim_dicari,1080000
biaya_klaim,174000
nilai_klaim_harapan,864000
hasil_klaim_bersih,690000
hasil_jual_barang_cacat,630000
hasil_buang,0
opsi_terbaik,Klaim ke supplier
pemulihan_terbaik,690000
kerugian_bulanan,435000
kerugian_tahunan,5220000
kerugian_per_unit_rusak,24166.6667
rasio_pemulihan_persen,61.3333
titik_impas_lawan_jual_persen,74.4444
titik_impas_lawan_jual_valid,true
titik_impas_lawan_buang_persen,16.1111
titik_impas_lawan_buang_valid,true
kesimpulan,"Klaim ke supplier adalah opsi terbaik bulan ini. Peluang setuju 80,00% berada di atas titik impas 74,44% dibanding menjual barang cacat. Sisa kerugian Rp 435.000 per bulan."
peringatan,"Tingkat barang rusak 3,60% melebihi ambang 3,00%. Catat foto, nomor lot, dan tanggal terima sebelum klaim."
```

## Format input

Semua input lewat flag. Angka rupiah memakai bilangan bulat tanpa titik. Angka desimal memakai
titik, misalnya `4.5`, bukan `4,5`. Setiap flag bisa ditulis sebagai `-flag nilai` atau
`-flag=nilai`.

| Flag | Default | Arti |
|---|---|---|
| `-unit-diterima` | `500` | Jumlah unit yang diterima dari supplier per bulan |
| `-unit-rusak` | `18` | Jumlah unit rusak dari supplier per bulan |
| `-klaim-per-bulan` | `2` | Berapa kali klaim diajukan per bulan |
| `-hpp` | `60000` | Modal barang per unit dalam rupiah |
| `-ongkir-masuk` | `2500` | Ongkir masuk yang menempel per unit dalam rupiah |
| `-kirim-balik` | `8000` | Ongkir kirim balik per unit rusak dalam rupiah |
| `-admin-klaim` | `15000` | Biaya admin dan packing per klaim dalam rupiah |
| `-nilai-klaim` | `60000` | Nilai refund atau pengganti dari supplier per unit |
| `-peluang-setuju` | `80` | Peluang klaim disetujui dalam persen, 0 sampai 100 |
| `-harga-cacat` | `35000` | Harga jual barang cacat per unit dalam rupiah |
| `-ambang-cacat` | `3` | Batas tingkat barang rusak yang dianggap wajar dalam persen |
| `-json` | `false` | Output JSON |
| `-csv` | `false` | Output CSV |

Pilih salah satu antara `-json` dan `-csv`. Jika keduanya diisi, tool menolak dengan pesan error
dan exit code 2. Tanpa flag format, output berupa teks.

Batasan input:

- `-unit-diterima` antara 1 dan 10.000.000 unit.
- `-unit-rusak` antara 1 dan jumlah unit diterima.
- `-klaim-per-bulan` antara 1 dan 1.000.
- `-hpp` antara Rp 1 dan Rp 1.000.000.000.
- `-ongkir-masuk`, `-kirim-balik`, `-admin-klaim`, dan `-harga-cacat` boleh nol.
- `-nilai-klaim` minimal Rp 1.
- `-peluang-setuju` antara 0 dan 100 persen.
- `-ambang-cacat` lebih dari 0 dan maksimal 100 persen.

Input yang tidak valid ditolak dengan pesan error dan exit code 2. Tool tidak memanggil
jaringan, tidak menyimpan data, dan tidak mengirim data ke mana pun.

## Cara hitung

Notasi:

- `Q` = unit rusak per bulan.
- `T` = unit diterima per bulan.
- `A` = jumlah klaim per bulan.
- `H` = HPP per unit.
- `M` = ongkir masuk per unit.
- `K` = ongkir kirim balik per unit.
- `D` = biaya admin per klaim.
- `N` = nilai klaim supplier per unit.
- `P` = peluang klaim disetujui dalam persen.
- `C` = harga jual barang cacat per unit.

Modal dan klaim:

- Tingkat barang rusak = `Q / T x 100`.
- Modal per unit rusak = `H + M`.
- Modal tertahan = `Q x (H + M)`.
- Nilai klaim dicari = `Q x N`.
- Biaya klaim = `A x D + Q x K`.
- Nilai klaim harapan = `round(Q x N x P / 100)`.
- Hasil klaim bersih = nilai klaim harapan - biaya klaim.
- Hasil jual barang cacat = `Q x C`.
- Hasil buang = 0.

Opsi terbaik dipilih sebagai berikut:

- Klaim dipilih jika hasil klaim bersih lebih besar dari hasil jual barang cacat dan lebih
  besar dari nol.
- Jual barang cacat dipilih jika nilainya positif dan minimal sama dengan hasil klaim bersih.
- Buang dipilih jika hasil klaim bersih tidak positif dan hasil jual barang cacat nol.

Kerugian:

- Pemulihan terbaik = nilai opsi terpilih.
- Kerugian bersih per bulan = modal tertahan - pemulihan terbaik.
- Kerugian bersih per tahun = kerugian bulanan x 12.
- Kerugian per unit rusak = kerugian bulanan / `Q`.
- Rasio pemulihan = pemulihan terbaik / modal tertahan x 100.

Titik impas peluang klaim:

- Lawan jual cacat: `(Q x C + biaya klaim) / (Q x N) x 100`.
- Lawan buang: `biaya klaim / (Q x N) x 100`.
- Titik impas ditandai valid jika berada antara 0 dan 100 persen. Di atas angka itu, klaim
  memberi hasil lebih besar daripada pembandingnya.

Contoh bawaan:

- Modal per unit rusak = Rp 60.000 + Rp 2.500 = Rp 62.500.
- Modal tertahan = 18 x Rp 62.500 = Rp 1.125.000.
- Tingkat barang rusak = 18 / 500 x 100 = 3,60 persen.
- Nilai klaim dicari = 18 x Rp 60.000 = Rp 1.080.000.
- Biaya klaim = 2 x Rp 15.000 + 18 x Rp 8.000 = Rp 174.000.
- Nilai klaim harapan = Rp 1.080.000 x 80 / 100 = Rp 864.000.
- Hasil klaim bersih = Rp 864.000 - Rp 174.000 = Rp 690.000.
- Hasil jual barang cacat = 18 x Rp 35.000 = Rp 630.000.
- Klaim dipilih karena Rp 690.000 lebih besar dari Rp 630.000.
- Kerugian bersih = Rp 1.125.000 - Rp 690.000 = Rp 435.000 per bulan atau Rp 5.220.000 per
  tahun.
- Titik impas lawan jual cacat = `(Rp 630.000 + Rp 174.000) / Rp 1.080.000 x 100 = 74,44%`.
- Titik impas lawan buang = `Rp 174.000 / Rp 1.080.000 x 100 = 16,11%`.

Perhitungan memakai nilai yang belum dibulatkan. Rupiah dibulatkan ke rupiah terdekat hanya
untuk tampilan teks, JSON, dan CSV. Persen ditampilkan dua desimal. Pembulatan setengah ke atas
dipakai untuk rupiah.

## Cara membaca hasil

| Situasi | Arti | Tindakan |
|---|---|---|
| Klaim ke supplier terpilih | Nilai harapan klaim setelah biaya lebih besar dari jual cacat | Ajukan klaim dengan bukti lengkap. Catat nomor lot, foto, dan tanggal terima |
| Jual barang cacat terpilih | Harga jual cacat lebih tinggi dari nilai klaim bersih | Jual dengan deskripsi kondisi yang jujur. Klaim ulang jika peluang setuju naik |
| Buang dan catat rugi | Klaim dan penjualan cacat sama-sama tidak menutup biaya | Hentikan pesanan dari supplier atau negosiasi ulang syarat retur |
| Titik impas lawan jual cacat di atas 100 persen | Bahkan dengan persetujuan penuh, klaim tidak mengalahkan jual cacat | Fokus jual barang cacat atau negosiasi ongkir kirim balik |
| Kerugian bulanan negatif | Pemulihan melebihi modal tertahan | Periksa kembali nilai klaim. Pastikan supplier benar-benar membayar sebesar itu |
| Tingkat barang rusak di atas ambang | Kualitas dari supplier bermasalah | Kumpulkan bukti dan pertimbangkan ganti supplier |

## Peringatan

Selain pilihan opsi, tool menulis catatan berikut jika kondisinya terpenuhi:

- Tingkat barang rusak melebihi `-ambang-cacat`.
- Peluang setuju di bawah titik impas lawan jual cacat.
- Nilai klaim per unit melebihi modal per unit.
- Opsi terbaik adalah buang.

Peringatan bukan keputusan otomatis. Periksa data dan konteks sebelum mengganti supplier atau
menjual barang cacat.

## Asumsi

- Satu kali jalan menghitung satu supplier atau satu jenis barang rusak per bulan. Jika satu
  supplier mengirim beberapa SKU dengan HPP dan harga cacat berbeda, hitung per SKU lalu
  jumlahkan.
- `-unit-rusak` adalah unit yang benar-benar rusak atau tidak layak jual, bukan retur pembeli.
  Retur pembeli yang masih layak jual dihitung terpisah.
- Ongkir masuk adalah bagian ongkir dari supplier yang menempel per unit. Jika ongkir dibayar
  per pengiriman, bagi dengan jumlah unit dalam pengiriman itu.
- Ongkir kirim balik dan biaya admin dianggap keluar walaupun klaim ditolak. Jika supplier
  menanggung ongkir kirim balik di muka, isi `-kirim-balik 0`.
- Barang yang dikirim balik ke supplier tidak bisa dijual sebagai barang cacat. Tool memilih
  satu opsi, bukan kombinasi klaim sebagian dan jual sisanya. Untuk kombinasi, pecah unit rusak
  menjadi dua kelompok dan hitung terpisah.
- Nilai klaim adalah nilai refund atau pengganti yang dijanjikan supplier, belum termasuk
  ongkir. Jika supplier hanya mengganti harga barang, isi `-nilai-klaim` sama dengan `-hpp`.
- Peluang setuju adalah perkiraan dari pengalaman sendiri atau riwayat klaim. Jika belum ada
  data, mulai dari angka konservatif dan catat hasil setiap klaim.
- Tingkat barang rusak dihitung dari jumlah unit diterima, bukan dari nilai rupiah. Barang
  mahal dan murah dianggap sama sering rusak.
- Harga jual barang cacat dianggap laku semua dalam bulan yang sama. Jika hanya sebagian laku,
  masukkan jumlah unit yang benar-benar terjual atau turunkan harga cacat.
- Semua angka adalah perkiraan perencanaan dari data penjual, bukan laporan akuntansi resmi.
  Tool tidak menghitung pajak, PPN masukan, atau klaim asuransi pengiriman.
- Tool tidak memanggil jaringan, tidak menyimpan data, dan tidak mengirim data ke mana pun.

## Test

```bash
cd 87-kalkulator-retur-supplier
go vet ./...
go test ./...
```

Test memakai table-driven test dan mencakup contoh bawaan, 10 skenario perhitungan (peluang
turun, harga cacat nol, semua opsi tidak menutup biaya, klaim disetujui penuh, biaya klaim nol,
klaim seri dengan jual cacat, tingkat cacat tepat di ambang, nilai klaim melebihi modal,
pemulihan melebihi modal, dan biaya admin tinggi), titik impas tidak valid di atas 100 persen,
19 input tidak valid, output teks (termasuk tanpa peringatan dan titik impas tidak valid),
JSON, CSV, parsing flag, kode keluar, format rupiah, jumlah, desimal, persen, serta larangan
em dash dan en dash pada output teks.

## Struktur

```text
87-kalkulator-retur-supplier/
├── go.mod
├── main.go              Entry point, flag, dan pemilihan format output
├── supplier.go          Logika murni: validasi, perhitungan, dan format angka
├── output.go            Penulis output teks, JSON, dan CSV
├── supplier_test.go     Table-driven test
└── README.md
```

## Catatan

Jangan membandingkan hanya nilai klaim dengan harga barang cacat. Pada contoh bawaan, nilai
klaim dicari Rp 1.080.000 terlihat jauh di atas hasil jual barang cacat Rp 630.000, tetapi
setelah peluang setuju 80 persen dan biaya klaim Rp 174.000, hasil klaim bersih turun menjadi
Rp 690.000. Selisihnya tinggal Rp 60.000 dan bisa berbalik jika ongkir kirim balik naik atau
peluang setuju turun.

Catat alasan penolakan klaim dari supplier. Jika penolakan sering terjadi karena foto kurang
jelas, nomor lot tidak dicatat, atau klaim diajukan lewat batas waktu, perbaiki proses
pencatatan sebelum menyimpulkan supplier tidak mau mengganti. Sebaliknya, jika supplier
konsisten menolak barang yang jelas rusak, angka kerugian tahunan membantu keputusan pindah
supplier.

Sebelum menjual barang cacat, periksa aturan marketplace dan kewajiban deskripsi barang. Jangan
menjual barang rusak sebagai barang baru. Jika barang cacat masih bergaransi resmi, klaim
garansi bisa lebih menguntungkan daripada menjualnya murah. Untuk menghitung harga jual minimum
barang cacat agar menutup sisa modal, bandingkan dengan
[Kalkulator HPP Rata-Rata](../85-kalkulator-hpp-rata-rata/) jika stok berasal dari beberapa
pembelian dengan harga berbeda.

## Lisensi

MIT, mengikuti lisensi repository.
