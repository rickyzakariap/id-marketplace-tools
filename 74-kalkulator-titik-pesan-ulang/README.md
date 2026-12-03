# Kalkulator Titik Pesan Ulang

CLI untuk menghitung safety stock, titik pesan ulang (reorder point atau ROP), dan jumlah
pesanan ekonomis dari rata-rata penjualan harian, lead time supplier, dan naik turunnya
permintaan. Tool ini memberi tahu kapan harus restock dan berapa unit yang sebaiknya dipesan.

Berbeda dari [Pemeriksa Kesiapan Stok Kampanye](../59-pemeriksa-kesiapan-stok-kampanye/) yang
menghitung kesiapan stok untuk satu kampanye, tool ini menghitung titik pesan ulang harian yang
dipakai terus-menerus. Berbeda juga dari [Pelacak Kedaluwarsa Stok](../68-pelacak-kedaluwarsa-stok/)
yang fokus pada tanggal kedaluwarsa, dari [Stock Sync Checker](../20-stock-sync-checker/) yang
membandingkan stok antar marketplace, dari [Kalkulator Stok Mati](../56-kalkulator-stok-mati/)
yang menghitung modal tertahan di barang tidak laku, dan dari
[Kalkulator Biaya Gudang](../70-kalkulator-biaya-gudang/) yang menghitung biaya tempat
penyimpanan. Tool ini fokus pada satu keputusan: kapan memesan lagi dan berapa banyak.

## Masalah yang dipecahkan

Seller yang restock dari supplier sering memesan berdasarkan perasaan. Akibatnya muncul dua
masalah yang sama-sama mahal:

- Stok habis saat permintaan naik, pesanan terlambat dikirim, dan listing kehilangan penjualan.
- Stok menumpuk terlalu banyak, modal kerja tertahan, dan barang lama menurun nilainya.

Penyebabnya biasanya bukan satu angka yang salah, tetapi beberapa hal yang tidak dihitung
bersamaan:

- Lead time supplier tidak selalu 2 atau 3 hari, apalagi saat musim promo.
- Penjualan harian naik turun, sehingga rata-rata saja tidak cukup untuk menjaga buffer.
- Stok yang sudah dipesan tetapi belum datang sering dianggap tidak ada.
- Jumlah pesanan tidak mengikuti kelipatan kemasan dari supplier.
- Biaya pesan dan biaya simpan tidak pernah dibandingkan, sehingga ukuran pesanan asal besar.
- Tingkat layanan yang diinginkan tidak diterjemahkan menjadi angka stok yang konkret.

Tool ini menjawab pertanyaan praktis:

- Berapa safety stock yang perlu dijaga untuk tingkat layanan tertentu?
- Pada posisi stok berapa harus memesan lagi?
- Apakah stok sekarang masih aman, sudah waktunya pesan, atau sudah terlambat?
- Berapa hari lagi stok bertahan sebelum habis?
- Berapa unit yang sebaiknya dipesan sekali kirim?
- Berapa nilai pesanan dan berapa biaya persediaan per tahun?
- Bagaimana perubahan lead time atau tingkat layanan memengaruhi titik pesan?

## Cara run

Butuh Go 1.21 atau lebih baru. Tidak ada dependency eksternal.

```bash
cd 74-kalkulator-titik-pesan-ulang
go run .
```

Build binary:

```bash
go build -o kalkulator-titik-pesan-ulang .
./kalkulator-titik-pesan-ulang
```

## Contoh perintah

Pakai contoh bawaan, yaitu penjualan 35 unit per hari, lead time 7 hari, dan stok 260 unit:

```bash
go run .
```

Naikkan permintaan dan lead time, lalu minta tingkat layanan 97,5 persen:

```bash
go run . -jual-harian 50 -lead-time 10 -layanan 97.5
```

Hitung dengan stok di tangan 500 unit dan 240 unit yang sedang dikirim:

```bash
go run . -stok 500 -dalam-perjalanan 240 -json
```

Ubah harga beli, biaya pesan, dan kelipatan kemasan:

```bash
go run . -harga-beli 18500 -biaya-pesan 60000 -kelipatan 24
```

Lihat dampak permintaan yang lebih fluktuatif:

```bash
go run . -deviasi 15 -layanan 99
```

Keluarkan CSV untuk spreadsheet:

```bash
go run . -csv > titik-pesan-ulang.csv
```

## Contoh output

Output teks dengan data bawaan:

```text
Kalkulator Titik Pesan Ulang
============================

Input:
Permintaan harian           : 35,0 unit
Deviasi permintaan harian   : 9,0 unit
Lead time supplier          : 7,0 hari
Tingkat layanan             : 95,00%
Stok di tangan              : 260 unit
Stok dalam perjalanan       : 0 unit
Harga beli per unit         : Rp 12.000
Biaya simpan per tahun      : 18,00%
Biaya per pesanan           : Rp 75.000
Kelipatan pesanan           : 12 unit

Hasil:
Faktor layanan (z)          : 1,6449
Safety stock                : 40 unit
Titik pesan ulang (ROP)     : 285 unit
Posisi stok                 : 260 unit
Sisa hari ke ROP            : lewat 0,7 hari
Perkiraan stok habis        : 7,4 hari
Status stok                 : Waktunya pesan
Kekurangan ke ROP           : 25 unit
Saran                       : Pesan 948 unit sekarang

Rencana pesanan:
Permintaan tahunan          : 12.775 unit
EOQ                         : 942 unit
Jumlah pesan sekali kirim   : 948 unit
Nilai pesanan               : Rp 11.376.000
Pesanan per tahun           : 13,5 kali
Siklus pesan                : 27,1 hari
Biaya pesan per tahun       : Rp 1.010.680
Biaya simpan per tahun      : Rp 1.023.840
Total biaya persediaan      : Rp 2.034.520
```

Contoh JSON dari `go run . -json`:

```json
{
  "config": {
    "daily_demand": 35,
    "lead_time_days": 7,
    "demand_deviation": 9,
    "service_level_pct": 95,
    "current_stock": 260,
    "incoming_stock": 0,
    "unit_price": 12000,
    "holding_pct": 18,
    "order_cost": 75000,
    "order_multiple": 12
  },
  "service_factor": 1.644853625133699,
  "safety_stock": 40,
  "reorder_point": 285,
  "inventory_position": 260,
  "days_of_cover": 7.428571428571429,
  "days_until_reorder": -0.7142857142857143,
  "stock_status": "Waktunya pesan",
  "shortfall_to_reorder": 25,
  "recommendation": "Pesan 948 unit sekarang",
  "annual_demand": 12775,
  "economic_order_quantity": 942,
  "order_quantity": 948,
  "order_value": 11376000,
  "orders_per_year": 13.475738396624472,
  "order_cycle_days": 27.085714285714285,
  "holding_cost_per_unit": 2160,
  "annual_order_cost": 1010680,
  "annual_holding_cost": 1023840,
  "annual_inventory_cost": 2034520
}
```

Contoh CSV dari `go run . -csv`:

```csv
metrik,nilai
permintaan_harian,35.0000
deviasi_permintaan_harian,9.0000
lead_time_hari,7.0000
tingkat_layanan_persen,95.0000
stok_di_tangan,260
stok_dalam_perjalanan,0
harga_beli_per_unit,12000
biaya_simpan_persen,18.0000
biaya_per_pesanan,75000
kelipatan_pesanan,12
faktor_layanan,1.644854
safety_stock,40
titik_pesan_ulang,285
posisi_stok,260
sisa_hari_ke_rop,-0.714286
perkiraan_stok_habis_hari,7.428571
status_stok,Waktunya pesan
kekurangan_ke_rop,25
saran,Pesan 948 unit sekarang
permintaan_tahunan,12775.0000
eoq,942
jumlah_pesan,948
nilai_pesanan,11376000
pesanan_per_tahun,13.475738
siklus_pesan_hari,27.085714
biaya_simpan_per_unit,2160
biaya_pesan_tahunan,1010680
biaya_simpan_tahunan,1023840
total_biaya_persediaan,2034520
```

## Format input

Semua input lewat flag. Angka rupiah memakai bilangan bulat tanpa titik. Angka desimal memakai
titik, misalnya `97.5`, bukan `97,5`.

| Flag | Default | Arti |
|---|---|---|
| `-jual-harian` | `35` | Rata-rata unit terjual per hari |
| `-lead-time` | `7` | Lama menunggu barang dari supplier dalam hari |
| `-deviasi` | `9` | Deviasi standar permintaan harian dalam unit |
| `-layanan` | `95` | Tingkat layanan yang ingin dijaga dalam persen |
| `-stok` | `260` | Stok yang ada di tangan dalam unit |
| `-dalam-perjalanan` | `0` | Stok yang sudah dipesan dan sedang dikirim |
| `-harga-beli` | `12000` | Harga beli per unit dalam rupiah |
| `-simpan-persen` | `18` | Biaya simpan per tahun dalam persen dari harga beli |
| `-biaya-pesan` | `75000` | Biaya tetap untuk setiap pesanan dalam rupiah |
| `-kelipatan` | `12` | Kelipatan jumlah pesanan dari supplier |
| `-json` | `false` | Output JSON |
| `-csv` | `false` | Output CSV |

Pilih salah satu antara `-json` dan `-csv`. Jika keduanya diisi, tool menolak dengan pesan
error. Tanpa flag format, output berupa teks.

## Cara hitung

Notasi:

- `d` = permintaan harian.
- `L` = lead time dalam hari.
- `sigma` = deviasi standar permintaan harian.
- `z` = faktor layanan dari distribusi normal.
- `SS` = safety stock.
- `ROP` = titik pesan ulang.

Safety stock dan ROP:

- `z` dihitung dari tingkat layanan memakai inverse normal CDF. Contoh: 95 persen menghasilkan
  `z` sekitar 1,6449, dan 99 persen menghasilkan `z` sekitar 2,3263.
- `SS = ceil(z x sigma x akar(L))`.
- `ROP = ceil(d x L + SS)`.
- Posisi stok = stok di tangan + stok dalam perjalanan.
- Perkiraan stok habis = posisi stok / `d`.
- Sisa hari ke ROP = `(posisi stok - ROP) / d`. Angka negatif berarti titik pesan sudah lewat.
- Kekurangan ke ROP = `ROP - posisi stok` jika posisi stok di bawah ROP, selain itu nol.

Jumlah pesanan:

- Permintaan tahunan `D = d x 365`.
- Biaya simpan per unit per tahun `H = harga beli x simpan-persen / 100`.
- EOQ = `ceil(akar(2 x D x biaya-pesan / H))`.
- Jumlah pesan = EOQ dibulatkan ke atas ke kelipatan pesanan.
- Jika kekurangan ke ROP lebih besar dari jumlah pesan, jumlah pesan dinaikkan ke kelipatan
  berikutnya yang cukup untuk mencapai ROP.
- Nilai pesanan = jumlah pesan x harga beli.
- Pesanan per tahun = `D / jumlah pesan`.
- Siklus pesan = jumlah pesan / `d`.
- Biaya pesan per tahun = pesanan per tahun x biaya pesan.
- Biaya simpan per tahun = `(jumlah pesan / 2) x H`.
- Total biaya persediaan = biaya pesan per tahun + biaya simpan per tahun.

Contoh bawaan:

- Safety stock = ceil(1,6449 x 9 x akar(7)) = 40 unit.
- ROP = ceil(35 x 7 + 40) = 285 unit.
- Posisi stok = 260 unit, jadi kekurangan ke ROP = 25 unit.
- Stok bertahan sekitar 7,4 hari, masih di atas lead time 7 hari, sehingga statusnya
  "Waktunya pesan", bukan "Lewat titik pesan".
- EOQ = ceil(akar(2 x 12.775 x 75.000 / 2.160)) = 942 unit.
- Karena kelipatan pesanan 12, jumlah pesan menjadi 948 unit.
- Nilai pesanan = 948 x Rp 12.000 = Rp 11.376.000.

## Status stok

| Status | Syarat | Arti | Tindakan |
|---|---|---|---|
| Stok kritis | Posisi stok kurang dari atau sama dengan safety stock | Buffer sudah habis | Pesan sekarang, jangan menunggu ROP |
| Lewat titik pesan | Posisi stok di bawah ROP dan stok habis sebelum lead time selesai | Barang bisa datang setelah stok habis | Pesan sekarang dan minta pengiriman dipercepat |
| Waktunya pesan | Posisi stok di bawah atau sama dengan ROP, tetapi stok masih cukup sampai lead time | Titik pesan sudah tercapai | Pesan sekarang |
| Aman | Posisi stok di atas ROP | Masih ada ruang sebelum titik pesan | Pesan lagi saat posisi stok menyentuh ROP |

Urutan pengecekan adalah stok kritis, lewat titik pesan, waktunya pesan, lalu aman.

## Asumsi

- Permintaan harian adalah rata-rata dari periode yang wajar, misalnya 30 sampai 90 hari
  terakhir. Jangan memakai satu hari terbaik atau satu hari terburuk.
- Deviasi standar dihitung dari penjualan harian pada periode yang sama. Jika seller belum
  punya data, pakai perkiraan konservatif dan naikkan `-deviasi`.
- Lead time dianggap tetap. Jika supplier sering terlambat, tambahkan keterlambatan rata-rata
  ke `-lead-time` atau naikkan tingkat layanan.
- Permintaan harian dianggap mendekati distribusi normal. Untuk produk yang sangat musiman,
  hitung ulang menjelang musim promo.
- Tingkat layanan 95 persen berarti sekitar 5 persen siklus berpotensi kehabisan stok. Angka
  ini bukan jaminan, hanya target buffer.
- Stok dalam perjalanan langsung dihitung sebagai posisi stok, walaupun barangnya belum tiba.
  Jika pengiriman sering terlambat, kurangi angka ini atau perluas lead time.
- Perkiraan stok habis memakai posisi stok, sehingga bisa terlihat lebih lama dari kenyataan
  jika barang dalam perjalanan tertunda.
- Biaya simpan per tahun mencakup modal tertahan, ruang, penyusutan, kerusakan, dan risiko
  barang tidak laku. Angka 18 persen adalah contoh, bukan patokan resmi.
- EOQ mengasumsikan permintaan relatif stabil, harga beli tetap, dan tidak ada diskon jumlah.
  Minimum order quantity dari supplier belum dihitung kecuali melalui `-kelipatan`.
- Biaya pesan mencakup administrasi, transfer, dan ongkos komunikasi. Ongkir masuk dan biaya
  marketplace tidak termasuk.
- Semua pembulatan dilakukan ke rupiah terdekat atau ke unit di atasnya. Safety stock, ROP,
  dan jumlah pesanan dibulatkan ke atas supaya buffer tidak berkurang.
- Tool tidak memanggil jaringan, tidak menyimpan data, dan tidak mengirim data ke mana pun.

## Test

```bash
cd 74-kalkulator-titik-pesan-ulang
go vet ./...
go test ./...
```

Test memakai table-driven test dan mencakup contoh bawaan, stok aman, stok tepat di ROP, stok
di bawah safety stock, stok habis sebelum lead time, deviasi nol, lead time dua minggu, tingkat
layanan 99 persen, stok dalam perjalanan, kelipatan pesanan besar, 22 input tidak valid, nilai
`z` untuk beberapa tingkat layanan, pembulatan kelipatan, format rupiah dan desimal, output
teks, JSON, CSV, parsing flag, serta kode keluar untuk input valid, input tidak valid, dan
bantuan.

## Struktur

```text
74-kalkulator-titik-pesan-ulang/
├── go.mod
├── main.go            Entry point, flag, dan pemilihan format output
├── reorder.go         Logika murni: validasi, perhitungan, dan format angka
├── output.go          Penulis output teks, JSON, dan CSV
├── reorder_test.go    Table-driven test
└── README.md
```

## Catatan

Hitung ulang titik pesan setiap kali lead time supplier berubah, saat masuk musim promo, atau
saat pola penjualan bergeser. Jangan memakai angka default sebagai kebenaran: ganti dengan data
toko sendiri. Jika supplier punya minimum order yang lebih besar dari EOQ, pakai `-kelipatan`
atau naikkan jumlah pesan secara manual, lalu cek kembali biaya simpan per tahun. Untuk produk
yang mudah rusak atau cepat kedaluwarsa, kurangi siklus pesan dan jangan mengejar EOQ besar.

## Lisensi

MIT, mengikuti lisensi repository.
