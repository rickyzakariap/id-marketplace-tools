# Kalkulator Alokasi Stok Marketplace

CLI untuk membagi stok terbatas ke beberapa marketplace berdasarkan penjualan harian, stok
minimum tampilan, dan buffer hari per kanal. Tool ini menunjukkan berapa unit yang sebaiknya
ditempatkan di tiap kanal, kanal mana yang masih di bawah buffer, dan berapa kekurangan stok
terhadap kebutuhan lantai alokasi.

Berbeda dari [Stock Sync Checker](../20-stock-sync-checker/) yang membandingkan stok tercatat
dengan stok fisik dan menandai risiko oversell, tool ini menghitung pembagian stok sebelum
barang dipasang di listing. Berbeda juga dari
[Pemeriksa Kesiapan Stok Kampanye](../59-pemeriksa-kesiapan-stok-kampanye/) yang mengurus satu
kampanye, dari [Kalkulator Titik Pesan Ulang](../74-kalkulator-titik-pesan-ulang/) yang
menentukan kapan restock, dari [Pelacak Kedaluwarsa Stok](../68-pelacak-kedaluwarsa-stok/)
yang fokus pada tanggal kedaluwarsa, dan dari
[Pemeriksa Selisih Stok Opname](../75-pemeriksa-selisih-stok-opname/) yang menghitung selisih
stok fisik. Tool ini fokus pada satu keputusan: berapa unit stok yang dialokasikan ke tiap
kanal hari ini.

## Masalah yang dipecahkan

Seller yang berjualan di beberapa marketplace sering menaruh stok yang sama di semua listing.
Saat stok terbatas, muncul dua masalah yang sama-sama merugikan:

- Satu kanal kehabisan stok lebih cepat karena penjualannya tinggi, sementara kanal lain
  menyimpan stok yang bergerak lambat.
- Dua pembeli dari kanal berbeda membeli unit terakhir pada saat yang hampir sama, lalu
  seller harus membatalkan salah satu pesanan dan menanggung penalti.

Penyebabnya biasanya bukan satu angka yang salah, tetapi beberapa hal yang tidak dihitung
bersamaan:

- Penjualan harian tiap kanal berbeda jauh. Shopee bisa terjual 8 unit per hari, Tokopedia
  3 unit, dan TikTok Shop 5 unit.
- Setiap kanal punya stok minimum tampilan agar listing tidak terlihat kosong.
- Buffer hari dibutuhkan untuk menutup lead time restock dan lonjakan pesanan.
- Stok minimum tampilan dan buffer bisa saling menggantikan, sehingga menjumlahkan keduanya
  justru membesar-besarkan kebutuhan.
- Saat stok kurang, pembagian berdasarkan penjualan saja bisa membuat kanal kecil ikut
  kekurangan, padahal stok minimumnya belum terpenuhi.
- Sisa stok di atas kebutuhan lantai belum tentu dibagi merata. Kanal dengan penjualan lebih
  tinggi sebaiknya mendapat porsi lebih besar.

Tool ini menjawab pertanyaan praktis:

- Berapa unit yang dialokasikan ke tiap marketplace dari total stok yang ada?
- Apakah tiap kanal sudah memenuhi stok minimum tampilan dan buffer hari?
- Berapa unit yang masih kurang dari kebutuhan lantai?
- Berapa unit sisa yang dibagi proporsional mengikuti penjualan?
- Berapa hari stok di tiap kanal akan bertahan (days of cover)?
- Apakah kondisi keseluruhan aman, sebagian di bawah buffer, atau di bawah minimum?

## Cara run

Butuh Go 1.21 atau lebih baru. Tidak ada dependency eksternal.

```bash
cd 88-kalkulator-alokasi-stok
go run .
```

Build binary:

```bash
go build -o kalkulator-alokasi-stok .
./kalkulator-alokasi-stok
```

## Contoh perintah

Pakai contoh bawaan, yaitu stok 96 unit, buffer 7 hari, dan tiga kanal:

```bash
go run .
```

Naikkan stok menjadi 150 unit sehingga semua kanal masuk status aman:

```bash
go run . -stok 150
```

Ubah daftar kanal. Flag `-kanal` yang diisi akan menggantikan seluruh kanal bawaan:

```bash
go run . -stok 40 -buffer-hari 5 \
  -kanal 'Shopee:10:15' \
  -kanal 'TikTok Shop:6:10' \
  -kanal 'Lazada:2:4'
```

Uji stok yang pas dengan kebutuhan lantai:

```bash
go run . -stok 112
```

Keluarkan JSON untuk diproses skrip lain:

```bash
go run . -json
```

Keluarkan CSV untuk spreadsheet:

```bash
go run . -csv > alokasi-stok.csv
```

Lihat semua opsi:

```bash
go run . -h
```

## Contoh output

Output teks dengan data bawaan:

```text
Kalkulator Alokasi Stok Marketplace
====================================

Input:
Total stok tersedia             : 96 unit
Buffer per kanal                : 7,0 hari
Jumlah kanal                    : 3 kanal
Penjualan harian total          : 16,0 unit
Kebutuhan minimum tampilan      : 26 unit
Kebutuhan buffer                : 112 unit
Lantai alokasi (max min/buffer) : 112 unit

Alokasi per kanal:
Kanal             Jual/hari    Min   Buffer   Lantai  Alokasi  Hari cover  Status
Shopee                  8,0     12       56       56       48         6,0  Di bawah buffer
Tokopedia               3,0      6       21       21       18         6,0  Di bawah buffer
TikTok Shop             5,0      8       35       35       30         6,0  Di bawah buffer

Ringkasan:
Total dialokasikan              : 96 unit
Kekurangan ke lantai            : 16 unit
Sisa di atas lantai             : 0 unit
Hari cover gabungan             : 6,0 hari
Status keseluruhan              : Sebagian di bawah buffer
Saran                           : Stok kurang 16 unit dari kebutuhan lantai 112 unit. Tambah stok atau persingkat buffer bila lead time memungkinkan.
```

Contoh JSON dari `go run . -json`:

```json
{
  "config": {
    "total_stock": 96,
    "buffer_days": 7,
    "channels": [
      {
        "name": "Shopee",
        "daily_sales": 8,
        "min_stock": 12
      },
      {
        "name": "Tokopedia",
        "daily_sales": 3,
        "min_stock": 6
      },
      {
        "name": "TikTok Shop",
        "daily_sales": 5,
        "min_stock": 8
      }
    ]
  },
  "channels": [
    {
      "name": "Shopee",
      "daily_sales": 8,
      "min_stock": 12,
      "buffer_need": 56,
      "floor": 56,
      "allocation": 48,
      "days_of_cover": 6,
      "shortfall_to_floor": 8,
      "surplus_over_floor": 0,
      "status": "Di bawah buffer"
    },
    {
      "name": "Tokopedia",
      "daily_sales": 3,
      "min_stock": 6,
      "buffer_need": 21,
      "floor": 21,
      "allocation": 18,
      "days_of_cover": 6,
      "shortfall_to_floor": 3,
      "surplus_over_floor": 0,
      "status": "Di bawah buffer"
    },
    {
      "name": "TikTok Shop",
      "daily_sales": 5,
      "min_stock": 8,
      "buffer_need": 35,
      "floor": 35,
      "allocation": 30,
      "days_of_cover": 6,
      "shortfall_to_floor": 5,
      "surplus_over_floor": 0,
      "status": "Di bawah buffer"
    }
  ],
  "total_daily_sales": 16,
  "total_min_stock": 26,
  "total_buffer_need": 112,
  "total_floor": 112,
  "total_allocated": 96,
  "shortfall_to_floor": 16,
  "extra_distributed": 0,
  "overall_days_of_cover": 6,
  "overall_status": "Sebagian di bawah buffer",
  "recommendation": "Stok kurang 16 unit dari kebutuhan lantai 112 unit. Tambah stok atau persingkat buffer bila lead time memungkinkan."
}
```

Contoh CSV dari `go run . -csv`:

```csv
jenis,kanal,penjualan_harian,stok_minimum,kebutuhan_buffer,lantai,alokasi,kekurangan_lantai,sisa_hari,status
ringkasan,total,16.0000,26,112,112,96,16,6.000000,Sebagian di bawah buffer
kanal,Shopee,8.0000,12,56,56,48,8,6.000000,Di bawah buffer
kanal,Tokopedia,3.0000,6,21,21,18,3,6.000000,Di bawah buffer
kanal,TikTok Shop,5.0000,8,35,35,30,5,6.000000,Di bawah buffer
```

CSV memakai titik sebagai desimal dan tanpa pemisah ribuan. Baris `ringkasan` memuat total
toko, sedangkan baris `kanal` memuat hasil per marketplace. Kolom `kekurangan_lantai` pada
baris ringkasan adalah total kekurangan terhadap lantai alokasi.

## Format input

Semua input lewat flag. Angka desimal memakai titik, misalnya `7.5`, bukan `7,5`. Setiap flag
bisa ditulis sebagai `-flag nilai` atau `-flag=nilai`.

| Flag | Default | Arti |
|---|---|---|
| `-stok` | `96` | Total stok tersedia dalam unit, bilangan bulat 0 sampai 1.000.000.000 |
| `-buffer-hari` | `7` | Target buffer hari per kanal, lebih dari 0 sampai 365 |
| `-kanal` | 3 kanal bawaan | Format `nama:penjualan_harian:stok_minimum`, boleh diulang |
| `-json` | `false` | Output JSON |
| `-csv` | `false` | Output CSV |
| `-h` | `false` | Tampilkan bantuan |

Kanal bawaan adalah `Shopee:8:12`, `Tokopedia:3:6`, dan `TikTok Shop:5:8`. Jika flag `-kanal`
dipakai satu kali atau lebih, seluruh kanal bawaan diganti dengan daftar yang diberikan.
Setiap kanal wajib punya nama unik (perbandingan tanpa membedakan huruf besar dan kecil),
penjualan harian lebih dari 0 sampai 1.000.000 unit, dan stok minimum bilangan bulat 0 sampai
1.000.000.000. Jumlah kanal minimal 1 dan maksimal 20.

Pilih salah satu antara `-json` dan `-csv`. Jika keduanya diisi, tool menolak dengan pesan
error. Tanpa flag format, output berupa teks. Input yang tidak valid ditolak dengan pesan
error dan exit code 2.

## Cara hitung

Notasi:

- `S` = total stok tersedia.
- `B` = buffer hari.
- `v` = penjualan harian kanal.
- `m` = stok minimum tampilan kanal.
- `N` = kebutuhan buffer kanal.
- `L` = lantai alokasi kanal.

Langkah per kanal:

- `N = ceil(v x B)`.
- `L = max(m, N)`. Buffer dan stok minimum tidak dijumlahkan karena keduanya sama-sama
  menjadi batas bawah stok yang ingin dijaga.
- Total lantai = jumlah `L` semua kanal.
- Hari cover kanal = alokasi kanal / `v`.
- Hari cover gabungan = `S / jumlah v`.

Pembagian stok:

- Jika `S <= total lantai`, seluruh stok dibagi proporsional terhadap `L` tiap kanal.
  Kanal dengan lantai lebih besar mendapat porsi lebih besar, sehingga kekurangan terbagi
  sebanding dengan kebutuhan.
- Jika `S > total lantai`, setiap kanal menerima `L` terlebih dahulu. Sisa `S - total lantai`
  dibagi proporsional terhadap penjualan harian `v` tiap kanal.
- Pembagian memakai metode largest remainder: setiap kanal mendapat bagian bulat ke bawah,
  lalu sisa unit dibagikan satu per satu ke kanal dengan pecahan terbesar.
- Jika pecahan sama besar, kanal yang ditulis lebih dulu mendapat unit sisa. Urutan ini membuat
  hasil selalu sama untuk input yang sama.
- Alokasi selalu bilangan bulat dan jumlahnya tepat sama dengan `S`.

Contoh bawaan:

- Shopee: `N = ceil(8 x 7) = 56`, `L = max(12, 56) = 56`.
- Tokopedia: `N = ceil(3 x 7) = 21`, `L = max(6, 21) = 21`.
- TikTok Shop: `N = ceil(5 x 7) = 35`, `L = max(8, 35) = 35`.
- Total lantai = 56 + 21 + 35 = 112 unit, lebih besar dari stok 96 unit.
- Stok 96 dibagi proporsional terhadap lantai 56 : 21 : 35, hasilnya 48, 18, dan 30 unit.
- Hari cover tiap kanal = 48 / 8 = 6 hari, 18 / 3 = 6 hari, dan 30 / 5 = 6 hari.
- Kekurangan ke lantai = 112 - 96 = 16 unit.

Contoh stok di atas lantai, misalnya `go run . -stok 150`:

- Total lantai tetap 112 unit, sisa di atas lantai = 38 unit.
- Sisa 38 unit dibagi proporsional terhadap penjualan 8 : 3 : 5, menjadi 19, 7, dan 12 unit.
- Alokasi akhir = 56 + 19 = 75, 21 + 7 = 28, dan 35 + 12 = 47 unit.
- Jumlahnya 150 unit, semua kanal berstatus aman.

## Status

Status per kanal ditentukan dengan urutan pengecekan berikut:

| Status | Syarat | Arti |
|---|---|---|
| Di bawah minimum | Alokasi kurang dari stok minimum tampilan | Listing berisiko terlihat kosong atau tidak aktif |
| Di bawah buffer | Alokasi memenuhi minimum, tetapi kurang dari kebutuhan buffer | Stok masih ada, tetapi belum cukup untuk buffer hari yang diminta |
| Aman | Alokasi lebih dari atau sama dengan lantai alokasi | Minimum dan buffer terpenuhi |

Status keseluruhan:

| Status | Syarat |
|---|---|
| Di bawah minimum | Ada minimal satu kanal yang alokasinya kurang dari stok minimum tampilan |
| Sebagian di bawah buffer | Semua kanal memenuhi minimum, tetapi ada kanal yang kurang dari buffer |
| Semua aman | Semua kanal memenuhi lantai alokasi |

## Asumsi

- Penjualan harian adalah rata-rata beberapa periode terakhir, misalnya 14 sampai 30 hari.
  Jangan memakai angka satu hari terbaik atau satu hari promo besar.
- Penjualan tiap kanal dianggap saling independen dan tidak saling menggantikan. Pembeli yang
  pindah kanal tidak dimodelkan.
- Buffer hari adalah kebijakan seller, bukan angka resmi marketplace. Isi dengan perkiraan
  lead time restock ditambah toleransi lonjakan. Contoh bawaan 7 hari hanya ilustrasi.
- Stok minimum tampilan adalah angka yang seller tetapkan sendiri. Tool tidak mengetahui aturan
  minimum stok per kategori dari masing-masing marketplace.
- Kebutuhan buffer dibulatkan ke atas per kanal supaya kekurangan tidak disembunyikan.
- Lantai alokasi memakai nilai terbesar antara stok minimum dan kebutuhan buffer. Jika seller
  ingin keduanya dijumlahkan, masukkan jumlahnya sebagai stok minimum.
- Pembagian proporsional mengasumsikan permintaan tetap stabil selama stok habis. Saat musim
  promo atau setelah tren naik, perbarui penjualan harian sebelum menjalankan tool lagi.
- Model tidak memperhitungkan stok yang sedang dalam perjalanan, stok rusak, atau stok yang
  sudah terikat pesanan. Kurangi `-stok` dengan angka tersebut terlebih dahulu.
- Alokasi ini hanya saran pembagian stok. Tool tidak terhubung ke API marketplace dan tidak
  mengubah listing secara otomatis.
- Semua input divalidasi sebelum dihitung. Tool tidak memanggil jaringan, tidak menyimpan
  data, dan tidak mengirim data ke mana pun.

## Test

```bash
cd 88-kalkulator-alokasi-stok
go vet ./...
go test ./...
```

Test memakai table-driven test dan mencakup contoh bawaan, stok di atas lantai, stok tepat di
lantai, stok nol, satu kanal, stok minimum lebih besar dari buffer, kekurangan di bawah
minimum, kekurangan di atas minimum, seri pecahan yang mengikuti urutan input, penjualan
pecahan dengan pembulatan buffer ke atas, 19 input tidak valid, metode largest remainder,
parsing spesifikasi kanal, format angka Indonesia, output teks, JSON, CSV, parsing flag,
penggantian kanal bawaan, konflik `-json` dan `-csv`, kode keluar untuk input valid, input tidak
valid, dan bantuan, serta pengecekan tidak ada em dash atau en dash pada output.

## Struktur

```text
88-kalkulator-alokasi-stok/
├── go.mod
├── main.go             Entry point, flag, parsing kanal, dan pemilihan output
├── allocation.go       Logika murni: validasi, alokasi proporsional, format angka
├── output.go           Penulis output teks, JSON, dan CSV
├── allocation_test.go  Table-driven test
└── README.md
```

## Catatan

Perbarui penjualan harian masing-masing kanal secara berkala, minimal seminggu sekali atau
setelah kampanye besar. Kanal yang baru dibuka sebaiknya memakai perkiraan penjualan yang
konservatif dan stok minimum yang wajar, lalu dievaluasi setelah 2 sampai 4 minggu.

Jika stok sedang menipis, jangan menaikkan buffer hanya untuk membuat status terlihat aman.
Status "Di bawah buffer" adalah pengingat untuk menambah stok atau mempercepat restock.
Gunakan juga [Kalkulator Titik Pesan Ulang](../74-kalkulator-titik-pesan-ulang/) untuk
menentukan kapan memesan lagi dan berapa jumlah yang perlu dipesan.

Setelah alokasi dijalankan, cocokkan kembali stok fisik dengan stok listing di tiap kanal.
Untuk pengecekan rutin lintas marketplace, gunakan
[Stock Sync Checker](../20-stock-sync-checker/).

## Lisensi

MIT, mengikuti lisensi repository.
