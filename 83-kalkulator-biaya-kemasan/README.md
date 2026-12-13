# Kalkulator Biaya Kemasan

CLI untuk membandingkan biaya bahan kemasan dengan biaya kerusakan saat pengiriman. Tool ini
menghitung biaya kemasan per pesanan, biaya kerusakan per pesanan, total biaya bulanan dan
tahunan, lalu menunjukkan kemasan mana yang lebih murah setelah kerusakan ikut dihitung.

Berbeda dari [Biaya Total Marketplace](../36-biaya-total-marketplace/) yang memasukkan kemasan
sebagai satu baris biaya, tool ini membedah dua pilihan kemasan dan menghitung dampak kerusakan.
Berbeda juga dari [Kalkulator Kapasitas Packing](../78-kalkulator-kapasitas-packing/) yang
menghitung jumlah packer dan lembur, dari
[Pemeriksa Ongkir Volumetrik](../60-pemeriksa-ongkir-volumetrik/) yang membahas berat volume,
dari [Kalkulator Biaya Gudang](../70-kalkulator-biaya-gudang/) yang menghitung biaya tempat
simpan, dan dari [Kalkulator Stok Mati](../56-kalkulator-stok-mati/) yang menghitung modal
tertahan di barang tidak laku. Tool ini fokus pada satu keputusan: kemasan mana yang paling
murah per pesanan setelah kerusakan dihitung.

## Masalah yang dipecahkan

Seller sering memilih kemasan hanya dari harga bahan. Kemasan murah terlihat menghemat Rp 1.000
sampai Rp 2.000 per paket, tetapi jika tingkat kerusakan naik, biaya penggantian bisa jauh lebih
besar. Sebaliknya, kemasan premium bisa memakan porsi harga jual yang terlalu besar walaupun
kerusakan turun.

Yang jarang dihitung bersamaan:

- Harga bahan kemasan hanya sebagian dari biaya. Box, bubble wrap, lakban, label, dan filler
  sering dibeli terpisah.
- Barang rusak berarti kehilangan HPP, mengirim ulang, dan menanggung biaya admin klaim.
- Tingkat kerusakan berbeda antara kemasan murah dan kemasan tebal, tetapi tidak dicatat.
- Volume pesanan membuat selisih per paket berubah menjadi jutaan rupiah per bulan.
- Batas biaya kemasan sebagai persen dari harga jual tidak pernah ditetapkan.
- Kemasan yang lebih mahal belum tentu lebih murah secara total jika kerusakannya tidak turun.

Tool ini menjawab pertanyaan praktis:

- Berapa biaya kerusakan untuk setiap kejadian rusak?
- Berapa total biaya per pesanan untuk masing-masing kemasan?
- Kemasan mana yang lebih murah setelah kerusakan dihitung?
- Berapa penghematan per bulan dan per tahun?
- Pada tingkat kerusakan berapa kemasan B mulai menang atau kalah?
- Berapa batas biaya bahan kemasan agar tetap di bawah target persen harga jual?

## Cara run

Butuh Go 1.21 atau lebih baru. Tidak ada dependency eksternal.

```bash
cd 83-kalkulator-biaya-kemasan
go run .
```

Build binary:

```bash
go build -o kalkulator-biaya-kemasan .
./kalkulator-biaya-kemasan
```

## Contoh perintah

Pakai contoh bawaan, yaitu 1.200 pesanan per bulan, kemasan A Rp 1.800 dengan kerusakan 4,5
persen, dan kemasan B Rp 3.200 dengan kerusakan 1,2 persen:

```bash
go run .
```

Naikkan volume dan asumsikan kemasan murah lebih sering rusak:

```bash
go run . -pesanan 2500 -rusak-a 6 -rusak-b 0.8
```

Coba kemasan B yang lebih tebal dan lebih aman:

```bash
go run . -kemasan-b 4500 -rusak-b 0.3
```

Ubah harga jual dan target biaya kemasan:

```bash
go run . -harga-jual 200000 -target-kemasan 2.5
```

Lihat hasil sebagai JSON:

```bash
go run . -json
```

Keluarkan CSV untuk spreadsheet:

```bash
go run . -csv > biaya-kemasan.csv
```

## Contoh output

Output teks dengan data bawaan:

```text
Kalkulator Biaya Kemasan
==========================

Input:
Pesanan per bulan               : 1.200 pesanan
Harga jual per pesanan          : Rp 150.000
HPP per pesanan                 : Rp 85.000
Ongkir pengganti                : Rp 18.000
Biaya admin kerusakan           : Rp 5.000
Kemasan A                       : Rp 1.800 per paket
Tingkat rusak A                 : 4,50%
Kemasan B                       : Rp 3.200 per paket
Tingkat rusak B                 : 1,20%
Target biaya kemasan            : 3,00%

Biaya per pesanan:
Biaya kerusakan per kejadian    : Rp 108.000
Kemasan A bahan                 : Rp 1.800 per paket
Kemasan A kerusakan             : Rp 4.860 per pesanan
Kemasan A total                 : Rp 6.660 per pesanan
Kemasan B bahan                 : Rp 3.200 per paket
Kemasan B kerusakan             : Rp 1.296 per pesanan
Kemasan B total                 : Rp 4.496 per pesanan
Kemasan lebih murah             : Kemasan B
Selisih per pesanan             : Rp 2.164

Biaya bulanan dan tahunan:
Kemasan A bahan                 : Rp 2.160.000
Kemasan A kerusakan             : Rp 5.832.000
Kemasan A total                 : Rp 7.992.000 per bulan
Kemasan B bahan                 : Rp 3.840.000
Kemasan B kerusakan             : Rp 1.555.200
Kemasan B total                 : Rp 5.395.200 per bulan
Hemat per bulan                 : Rp 2.596.800
Hemat per tahun                 : Rp 31.161.600
Kejadian rusak A                : 54,0 per bulan
Kejadian rusak B                : 14,4 per bulan
Penurunan kerusakan             : 73,33%

Batas biaya kemasan:
Batas biaya per paket           : Rp 4.500
Sisa ruang kemasan terpilih     : Rp 1.300
Titik impas tingkat rusak A     : 2,50% (B lebih murah di atas angka ini)
Kesimpulan                      : Kemasan B lebih murah per pesanan. Kemasan B baru kalah jika tingkat rusak A turun di bawah 2,50%.
```

Contoh JSON dari `go run . -json`:

```json
{
  "config": {
    "orders_per_month": 1200,
    "selling_price": 150000,
    "product_cost": 85000,
    "shipping_cost": 18000,
    "damage_admin_cost": 5000,
    "material_a": 1800,
    "damage_rate_a_pct": 4.5,
    "material_b": 3200,
    "damage_rate_b_pct": 1.2,
    "target_packaging_pct": 3
  },
  "damage_cost_per_incident": 108000,
  "option_a": {
    "name": "Kemasan A",
    "material_cost": 1800,
    "damage_rate_pct": 4.5,
    "damage_cost_per_order": 4860,
    "effective_cost_per_order": 6660,
    "monthly_material": 2160000,
    "monthly_damage": 5832000,
    "monthly_total": 7992000,
    "annual_total": 95904000,
    "packaging_share_pct": 1.2
  },
  "option_b": {
    "name": "Kemasan B",
    "material_cost": 3200,
    "damage_rate_pct": 1.2,
    "damage_cost_per_order": 1296,
    "effective_cost_per_order": 4496,
    "monthly_material": 3840000,
    "monthly_damage": 1555200,
    "monthly_total": 5395200,
    "annual_total": 64742400,
    "packaging_share_pct": 2.1333333333333333
  },
  "cheaper_option": "Kemasan B",
  "savings_per_order": 2164,
  "savings_monthly": 2596800,
  "savings_annual": 31161600,
  "damage_reduction_pct": 73.33333333333333,
  "break_even_damage_rate_pct": 2.496296296296296,
  "break_even_valid": true,
  "monthly_incidents_a": 54,
  "monthly_incidents_b": 14.4,
  "max_material_cost": 4500,
  "material_headroom": 1300,
  "verdict": "Kemasan B lebih murah per pesanan. Kemasan B baru kalah jika tingkat rusak A turun di bawah 2,50%."
}
```

Contoh CSV dari `go run . -csv`:

```csv
metrik,nilai
pesanan_per_bulan,1200
harga_jual_per_pesanan,150000
hpp_per_pesanan,85000
ongkir_pengganti,18000
biaya_admin_kerusakan,5000
kemasan_a,1800
tingkat_rusak_a_persen,4.5000
kemasan_b,3200
tingkat_rusak_b_persen,1.2000
target_kemasan_persen,3.0000
biaya_kerusakan_per_kejadian,108000
kemasan_a_bahan,1800
kemasan_a_kerusakan,4860
kemasan_a_total,6660
kemasan_a_bulanan,7992000
kemasan_a_tahunan,95904000
kemasan_a_persen_harga,1.2000
kemasan_b_bahan,3200
kemasan_b_kerusakan,1296
kemasan_b_total,4496
kemasan_b_bulanan,5395200
kemasan_b_tahunan,64742400
kemasan_b_persen_harga,2.1333
kemasan_lebih_murah,Kemasan B
selisih_per_pesanan,2164
hemat_per_bulan,2596800
hemat_per_tahun,31161600
kejadian_rusak_a_bulanan,54.0000
kejadian_rusak_b_bulanan,14.4000
penurunan_kerusakan_persen,73.3333
titik_impas_rusak_a_persen,2.4963
titik_impas_valid,true
batas_biaya_per_paket,4500
sisa_ruang_kemasan,1300
kesimpulan,"Kemasan B lebih murah per pesanan. Kemasan B baru kalah jika tingkat rusak A turun di bawah 2,50%."
```

## Format input

Semua input lewat flag. Angka rupiah memakai bilangan bulat tanpa titik. Angka desimal memakai
titik, misalnya `4.5`, bukan `4,5`.

| Flag | Default | Arti |
|---|---|---|
| `-pesanan` | `1200` | Jumlah pesanan yang dikirim per bulan |
| `-harga-jual` | `150000` | Harga jual rata-rata per pesanan dalam rupiah |
| `-hpp` | `85000` | HPP atau nilai barang per pesanan dalam rupiah |
| `-ongkir` | `18000` | Ongkir untuk satu pengiriman pengganti |
| `-admin-rusak` | `5000` | Biaya admin dan komunikasi per kejadian rusak |
| `-kemasan-a` | `1800` | Biaya bahan kemasan A per paket |
| `-rusak-a` | `4.5` | Persentase pesanan rusak dengan kemasan A |
| `-kemasan-b` | `3200` | Biaya bahan kemasan B per paket |
| `-rusak-b` | `1.2` | Persentase pesanan rusak dengan kemasan B |
| `-target-kemasan` | `3` | Batas biaya kemasan dalam persen dari harga jual |
| `-json` | `false` | Output JSON |
| `-csv` | `false` | Output CSV |

Pilih salah satu antara `-json` dan `-csv`. Jika keduanya diisi, tool menolak dengan pesan
error. Tanpa flag format, output berupa teks.

## Cara hitung

Notasi:

- `orders` = pesanan per bulan.
- `P` = harga jual per pesanan.
- `H` = HPP per pesanan.
- `S` = ongkir pengganti.
- `A` = biaya admin kerusakan.
- `mA` dan `mB` = biaya bahan kemasan A dan B.
- `rA` dan `rB` = tingkat rusak A dan B dalam persen.

Biaya kerusakan dan biaya per pesanan:

- Biaya kerusakan per kejadian `D = H + S + A`.
- Biaya kerusakan per pesanan untuk kemasan X = `round(mX + D x rX / 100)`.
- Biaya bahan per bulan = `mX x orders`.
- Biaya kerusakan per bulan = `round(D x rX / 100) x orders`.
- Total per bulan = biaya bahan + biaya kerusakan.
- Total per tahun = total per bulan x 12.
- Penghematan = selisih total biaya per pesanan antara kedua kemasan dikali `orders`.
- Penurunan kerusakan = `(rA - rB) / rA x 100` jika `rA` lebih dari nol.

Titik impas:

- `rA* = rB + (mB - mA) / D x 100`.
- Jika tingkat rusak kemasan A di atas `rA*`, kemasan B lebih murah.
- Jika `mB` lebih kecil dari `mA`, titik impas bisa negatif. Artinya kemasan B sudah lebih murah
  pada tingkat kerusakan berapa pun, selama `rB` tidak lebih tinggi dari `rA`.
- Titik impas hanya ditampilkan sebagai angka valid jika berada di antara 0 dan 100 persen.

Batas biaya kemasan:

- Batas biaya per paket = `round(P x target-kemasan / 100)`.
- Sisa ruang = batas biaya dikurangi biaya bahan kemasan yang lebih murah.
- Jika biaya bahan kemasan terpilih melebihi batas, kesimpulan memperingatkan seller untuk
  menaikkan harga jual atau memilih kemasan yang lebih murah.

Contoh bawaan:

- `D = 85.000 + 18.000 + 5.000 = Rp 108.000`.
- Kemasan A = `1.800 + 108.000 x 4,5 / 100 = Rp 6.660` per pesanan.
- Kemasan B = `3.200 + 108.000 x 1,2 / 100 = Rp 4.496` per pesanan.
- Kemasan B lebih murah Rp 2.164 per pesanan, atau Rp 2.596.800 per bulan pada 1.200 pesanan.
- Titik impas A = `1,2 + (3.200 - 1.800) / 108.000 x 100 = 2,50%`.
- Karena tingkat rusak A sekarang 4,5 persen, kemasan B menang.
- Batas biaya kemasan = `150.000 x 3 / 100 = Rp 4.500` per paket.

## Cara membaca hasil

| Situasi | Arti | Tindakan |
|---|---|---|
| Kemasan B lebih murah | Biaya kerusakan turun lebih besar dari kenaikan harga bahan | Uji kemasan B pada sebagian pesanan sebelum memakai semua |
| Kemasan A lebih murah | Kenaikan harga bahan B tidak sebanding dengan penurunan kerusakan | Tetap di kemasan A, tetapi catat kerusakan secara rutin |
| Kedua kemasan setara | Total biaya per pesanan hampir sama | Pilih yang lebih mudah didapat atau lebih ramah lingkungan |
| Kemasan terpilih melebihi batas | Biaya bahan melewati target persen harga jual | Naikkan harga jual, negosiasi supplier, atau pilih kemasan lain |
| Titik impas tidak valid | Data tidak memungkinkan perbandingan titik impas | Periksa kembali tingkat kerusakan dan biaya bahan |

Untuk kemasan A yang lebih murah, angka titik impas tetap berguna. Angka itu menunjukkan
seberapa besar tingkat kerusakan A boleh naik sebelum kemasan B menjadi pilihan yang lebih
murah. Untuk kemasan B yang lebih murah, angka itu menunjukkan seberapa jauh kerusakan A harus
turun agar kemasan A kembali unggul.

## Asumsi

- Tingkat kerusakan dihitung sebagai persentase dari jumlah pesanan yang dikirim, bukan dari
  jumlah barang per pesanan.
- Biaya kerusakan per kejadian mencakup HPP barang yang hilang, satu kali ongkir pengganti, dan
  biaya admin. Ongkir balik dari pembeli tidak dihitung terpisah. Jika barang rusak harus
  dikembalikan atas biaya seller, naikkan `-ongkir`.
- Biaya admin mencakup balas chat, foto bukti, klaim ke marketplace, dan waktu penanganan.
  Nilai bawaan Rp 5.000 adalah contoh, bukan patokan resmi.
- Biaya bahan kemasan mencakup box, bubble wrap, lakban, label, filler, dan kartu ucapan bila
  ada. Biaya tenaga kerja packing tidak masuk di sini, karena
  [Kalkulator Kapasitas Packing](../78-kalkulator-kapasitas-packing/) sudah menghitung biaya
  tenaga kerja per pesanan.
- Harga bahan dianggap rata-rata setelah pembelian grosir. Jika harga berubah, hitung ulang.
- Tingkat kerusakan adalah estimasi dari data pengiriman sendiri. Jika belum ada data, jalankan
  uji kecil dengan dua jenis kemasan pada jumlah pesanan dan rute yang sebanding.
- Tingkat kerusakan dianggap tidak dipengaruhi musim, kurir, atau jenis barang. Untuk barang
  pecah belah, angka ini bisa sangat berbeda per varian, sehingga hitung ulang per kategori.
- Semua pembulatan biaya dilakukan ke rupiah terdekat. Total bulanan memakai biaya per pesanan
  yang sudah dibulatkan agar angka teks, JSON, dan CSV konsisten.
- Target biaya kemasan 3 persen adalah contoh. Tidak ada angka resmi yang berlaku untuk semua
  kategori. Sesuaikan dengan margin dan harga jual toko.
- Tool tidak memanggil jaringan, tidak menyimpan data, dan tidak mengirim data ke mana pun.

## Test

```bash
cd 83-kalkulator-biaya-kemasan
go vet ./...
go test ./...
```

Test memakai table-driven test dan mencakup contoh bawaan, kemasan B terlalu mahal, kedua
kemasan identik, tanpa kerusakan, kemasan B yang lebih murah dan lebih aman, kemasan melebihi
target harga, semua pesanan rusak, volume kecil, 16 input tidak valid, output teks, JSON, CSV,
parsing flag, kode keluar, dan format rupiah, jumlah, desimal, serta persen.

## Struktur

```text
83-kalkulator-biaya-kemasan/
├── go.mod
├── main.go              Entry point, flag, dan pemilihan format output
├── packaging.go         Logika murni: validasi, perhitungan, dan format angka
├── output.go            Penulis output teks, JSON, dan CSV
├── packaging_test.go    Table-driven test
└── README.md
```

## Catatan

Jangan langsung mengganti seluruh kemasan berdasarkan satu perhitungan. Jalankan uji A/B pada
sebagian pesanan, catat jumlah rusak per jenis kemasan, lalu bandingkan setelah cukup banyak
pesanan. Kerusakan yang dilaporkan pembeli sering lebih rendah dari kerusakan sebenarnya karena
sebagian pembeli tidak mengajukan klaim. Jika kurir berubah atau rute pengiriman bertambah jauh,
hitung ulang. Untuk barang mahal, biaya kerusakan per kejadian bisa jauh lebih besar dari biaya
kemasan, sehingga kemasan yang lebih tebal sering tetap layak. Sebaliknya, untuk barang murah
yang tahan banting, kemasan mahal bisa menghabiskan margin.

## Lisensi

MIT, mengikuti lisensi repository.
