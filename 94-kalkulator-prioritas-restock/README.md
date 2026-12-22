# Kalkulator Prioritas Restock

CLI untuk membagi modal belanja restock yang terbatas ke beberapa SKU berdasarkan kebutuhan
stok, margin bersih setelah biaya marketplace, dan kecepatan perputaran modal. Tool ini
menunjukkan SKU mana yang diprioritaskan, berapa unit yang dipesan, berapa modal yang
terpakai, dan SKU mana yang belum terdanai.

Berbeda dari [Kalkulator Titik Pesan Ulang](../74-kalkulator-titik-pesan-ulang/) yang menghitung
kapan dan berapa unit harus dipesan dari sisi stok, tool ini mengurus keputusan berikutnya:
jika modal tidak cukup untuk semua SKU, pesanan mana yang dibayar lebih dulu. Berbeda juga
dari [Kalkulator Alokasi Stok Marketplace](../88-kalkulator-alokasi-stok/) yang membagi stok
yang sudah ada ke tiap kanal, dari
[Kalkulator Biaya Pinjaman Modal](../58-kalkulator-biaya-pinjaman-modal/) yang menghitung biaya
pinjaman untuk restock, dari
[Pemeriksa Kesiapan Stok Kampanye](../59-pemeriksa-kesiapan-stok-kampanye/) yang fokus pada satu
kampanye, dan dari [Kalkulator HPP Produksi](../66-kalkulator-hpp-produksi/) yang menghitung
biaya produksi per unit.

## Masalah yang dipecahkan

Seller dengan puluhan SKU sering mendapat modal belanja yang tidak cukup untuk menutup semua
kebutuhan restock. Jika setiap SKU dipesan sedikit-sedikit tanpa prioritas, uang habis untuk
SKU yang laku lambat atau marginnya tipis, sementara SKU dengan perputaran cepat justru
kehabisan stok.

Masalah ini muncul karena beberapa angka harus dilihat bersamaan:

- Kebutuhan restock tiap SKU berbeda, tergantung penjualan harian, stok yang masih ada, dan
  target cover hari.
- MOQ supplier bisa lebih besar dari kebutuhan sebenarnya, sehingga satu SKU menelan modal
  lebih besar.
- Margin bersih per unit berbeda setelah biaya marketplace dipotong.
- Kecepatan perputaran modal berbeda. SKU dengan margin kecil tetapi laku cepat bisa
  menghasilkan laba per rupiah per hari yang lebih besar daripada SKU bermargin besar tetapi
  laku lambat.
- Sisa modal yang terlalu kecil untuk memenuhi MOQ tidak bisa dipakai walaupun saldo masih
  ada di tangan.

Tool ini menjawab pertanyaan praktis:

- SKU mana yang harus dipesan lebih dulu?
- Berapa unit yang perlu dipesan agar stok menutup target hari?
- Berapa modal yang terserap tiap SKU dan berapa sisanya?
- SKU mana yang kebutuhannya hanya terdanai sebagian?
- SKU mana yang dilewati karena margin tidak sehat, stok sudah cukup, atau modal kurang untuk
  MOQ?
- Berapa proyeksi omzet, laba kotor, dan ROI dari belanja restock ini?

## Cara run

Butuh Go 1.21 atau lebih baru. Tidak ada dependency eksternal.

```bash
cd 94-kalkulator-prioritas-restock
go run .
```

Build binary:

```bash
go build -o kalkulator-prioritas-restock .
./kalkulator-prioritas-restock
```

## Contoh perintah

Pakai contoh bawaan, yaitu modal Rp 3.000.000, target cover 14 hari, biaya marketplace 8%,
dan empat SKU:

```bash
go run .
```

Turunkan modal dan perpendek target cover:

```bash
go run . -modal 1500000 -hari 10
```

Ganti seluruh SKU bawaan. Setiap flag `-sku` yang diisi menggantikan daftar bawaan:

```bash
go run . -modal 500000 -hari 7 -biaya-persen 6 \
  -sku 'Kaos Polos:35000:75000:6:10:12' \
  -sku 'Kaus Kaki:8000:18000:5:8:10'
```

Keluarkan JSON untuk diproses skrip lain:

```bash
go run . -json
```

Keluarkan CSV untuk spreadsheet:

```bash
go run . -csv > prioritas-restock.csv
```

Lihat semua opsi:

```bash
go run . -h
```

## Contoh output

Output teks dengan data bawaan:

```text
Kalkulator Prioritas Restock
============================

Input:
Modal tersedia                  : Rp 3.000.000
Target cover                    : 14,0 hari
Biaya marketplace               : 8,0%
Jumlah SKU                      : 4 SKU

Prioritas restock:
Prio SKU                Jual/hari  Harga beli  Margin/unit   Skor  Kebutuhan   MOQ  Target  Pesan Biaya          Status
1    Kaos Polos               6,0      35.000       34.000   5,83         74    12      74     74 Rp 2.590.000   Dipesan penuh
3    Topi Baseball            4,0      20.000       21.400   4,28         36    12      36      0 Rp 0           Modal tidak cukup untuk MOQ
2    Kaus Kaki                5,0       8.000        8.560   5,35         62    10      62     51 Rp 408.000     Dipesan sebagian
-    Jaket Denim              1,0     120.000       54.800   0,46          0     5       0      0 Rp 0           Stok cukup

Ringkasan:
SKU kandidat restock            : 3 SKU
SKU dipesan                     : 2 SKU
Total kebutuhan restock         : 172 unit
Total target pesan              : 172 unit
Total unit dipesan              : 125 unit
Total modal terpakai            : Rp 2.998.000
Sisa modal                      : Rp 2.000
Proyeksi omzet                  : Rp 6.468.000
Proyeksi laba kotor             : Rp 2.952.560
Proyeksi ROI modal              : 98,5%
Status keseluruhan              : Restock sebagian terdanai
Saran                           : Modal terpakai untuk 125 dari 172 unit target restock. Prioritaskan SKU berperingkat atas dan tambah modal untuk SKU yang belum terdanai.
```

Contoh JSON dari `go run . -json`:

```json
{
  "config": {
    "budget": 3000000,
    "coverage_days": 14,
    "fee_percent": 8,
    "skus": [
      {
        "name": "Kaos Polos",
        "buy_price": 35000,
        "sell_price": 75000,
        "daily_sales": 6,
        "stock": 10,
        "moq": 12
      },
      {
        "name": "Topi Baseball",
        "buy_price": 20000,
        "sell_price": 45000,
        "daily_sales": 4,
        "stock": 20,
        "moq": 12
      },
      {
        "name": "Kaus Kaki",
        "buy_price": 8000,
        "sell_price": 18000,
        "daily_sales": 5,
        "stock": 8,
        "moq": 10
      },
      {
        "name": "Jaket Denim",
        "buy_price": 120000,
        "sell_price": 190000,
        "daily_sales": 1,
        "stock": 20,
        "moq": 5
      }
    ]
  },
  "skus": [
    {
      "name": "Kaos Polos",
      "buy_price": 35000,
      "sell_price": 75000,
      "daily_sales": 6,
      "stock": 10,
      "moq": 12,
      "target_stock": 84,
      "restock_need": 74,
      "order_target": 74,
      "margin_per_unit": 34000,
      "margin_percent": 45.33,
      "profit_per_rupiah_day": 5.828571428571428,
      "priority": 1,
      "ordered_qty": 74,
      "cost": 2590000,
      "projected_revenue": 5550000,
      "projected_profit": 2516000,
      "status": "Dipesan penuh"
    },
    {
      "name": "Topi Baseball",
      "buy_price": 20000,
      "sell_price": 45000,
      "daily_sales": 4,
      "stock": 20,
      "moq": 12,
      "target_stock": 56,
      "restock_need": 36,
      "order_target": 36,
      "margin_per_unit": 21400,
      "margin_percent": 47.56,
      "profit_per_rupiah_day": 4.28,
      "priority": 3,
      "ordered_qty": 0,
      "cost": 0,
      "projected_revenue": 0,
      "projected_profit": 0,
      "status": "Modal tidak cukup untuk MOQ"
    },
    {
      "name": "Kaus Kaki",
      "buy_price": 8000,
      "sell_price": 18000,
      "daily_sales": 5,
      "stock": 8,
      "moq": 10,
      "target_stock": 70,
      "restock_need": 62,
      "order_target": 62,
      "margin_per_unit": 8560,
      "margin_percent": 47.56,
      "profit_per_rupiah_day": 5.35,
      "priority": 2,
      "ordered_qty": 51,
      "cost": 408000,
      "projected_revenue": 918000,
      "projected_profit": 436560,
      "status": "Dipesan sebagian"
    },
    {
      "name": "Jaket Denim",
      "buy_price": 120000,
      "sell_price": 190000,
      "daily_sales": 1,
      "stock": 20,
      "moq": 5,
      "target_stock": 14,
      "restock_need": 0,
      "order_target": 0,
      "margin_per_unit": 54800,
      "margin_percent": 28.84,
      "profit_per_rupiah_day": 0.45666666666666667,
      "priority": 0,
      "ordered_qty": 0,
      "cost": 0,
      "projected_revenue": 0,
      "projected_profit": 0,
      "status": "Stok cukup"
    }
  ],
  "candidate_count": 3,
  "ordered_sku_count": 2,
  "total_need_units": 172,
  "total_target_units": 172,
  "total_ordered_units": 125,
  "total_spent": 2998000,
  "remaining_budget": 2000,
  "total_projected_revenue": 6468000,
  "total_projected_profit": 2952560,
  "projected_roi_percent": 98.48,
  "overall_status": "Restock sebagian terdanai",
  "recommendation": "Modal terpakai untuk 125 dari 172 unit target restock. Prioritaskan SKU berperingkat atas dan tambah modal untuk SKU yang belum terdanai."
}
```

Contoh CSV dari `go run . -csv`:

```csv
jenis,nama,harga_beli,harga_jual,jual_harian,stok_awal,target_stok,kebutuhan_restock,moq,margin_per_unit,margin_persen,skor_prioritas,prioritas,qty_dipesan,biaya,sisa_modal,laba_proyeksi,status
ringkasan,total,,,,,,,,,,,,125,2998000.00,2000.00,2952560.00,Restock sebagian terdanai
sku,Kaos Polos,35000.00,75000.00,6.0000,10,84,74,12,34000.00,45.3300,5.828571,1,74,2590000.00,,2516000.00,Dipesan penuh
sku,Topi Baseball,20000.00,45000.00,4.0000,20,56,36,12,21400.00,47.5600,4.280000,3,0,0.00,,0.00,Modal tidak cukup untuk MOQ
sku,Kaus Kaki,8000.00,18000.00,5.0000,8,70,62,10,8560.00,47.5600,5.350000,2,51,408000.00,,436560.00,Dipesan sebagian
sku,Jaket Denim,120000.00,190000.00,1.0000,20,14,0,5,54800.00,28.8400,0.456667,0,0,0.00,,0.00,Stok cukup
```

CSV memakai titik sebagai desimal dan tanpa pemisah ribuan. Baris `ringkasan` memuat total
unit dipesan, total biaya, sisa modal, proyeksi laba kotor, dan status keseluruhan. Kolom
`sisa_modal` hanya terisi pada baris ringkasan. Kolom `prioritas` berisi `0` untuk SKU yang
tidak masuk kandidat restock.

## Format input

Semua input lewat flag. Angka desimal memakai titik, misalnya `7.5`, bukan `7,5`. Setiap flag
bisa ditulis sebagai `-flag nilai` atau `-flag=nilai`.

| Flag | Default | Arti |
|---|---|---|
| `-modal` | `3000000` | Modal belanja restock dalam rupiah, 0 sampai 1.000.000.000.000 |
| `-hari` | `14` | Target stok dalam jumlah hari penjualan, lebih dari 0 sampai 365 |
| `-biaya-persen` | `8` | Biaya marketplace dalam persen dari harga jual, 0 sampai 100 |
| `-sku` | 4 SKU bawaan | Format `nama:harga_beli:harga_jual:jual_harian:stok:moq`, boleh diulang |
| `-json` | `false` | Output JSON |
| `-csv` | `false` | Output CSV |
| `-h` | `false` | Tampilkan bantuan |

SKU bawaan:

- `Kaos Polos:35000:75000:6:10:12`
- `Topi Baseball:20000:45000:4:20:12`
- `Kaus Kaki:8000:18000:5:8:10`
- `Jaket Denim:120000:190000:1:20:5`

Jika flag `-sku` dipakai satu kali atau lebih, seluruh SKU bawaan diganti dengan daftar yang
diberikan. Aturan validasi:

- Nama SKU wajib diisi, maksimal 60 karakter, dan unik tanpa membedakan huruf besar dan kecil.
- Nama SKU tidak boleh mengandung titik dua karena titik dua adalah pemisah kolom.
- Harga beli dan harga jual lebih dari 0 sampai 1.000.000.000.000 rupiah.
- Penjualan harian lebih dari 0 sampai 1.000.000 unit dan boleh berupa pecahan.
- Stok awal bilangan bulat 0 sampai 1.000.000.000 unit.
- MOQ bilangan bulat 1 sampai 1.000.000 unit.
- Jumlah SKU minimal 1 dan maksimal 50.

Pilih salah satu antara `-json` dan `-csv`. Jika keduanya diisi, tool menolak dengan pesan
error. Tanpa flag format, output berupa teks. Input yang tidak valid ditolak dengan pesan
error dan exit code 2.

## Cara hitung

Notasi untuk satu SKU:

- `H` = harga beli per unit.
- `J` = harga jual per unit.
- `f` = biaya marketplace dalam persen.
- `v` = penjualan harian.
- `s` = stok awal.
- `h` = target cover dalam hari.
- `M` = MOQ.

Langkah per SKU:

- Target stok `T = ceil(v x h)`.
- Kebutuhan restock `K = max(0, T - s)`.
- Omzet bersih per unit `N = J x (1 - f / 100)`.
- Margin bersih per unit `m = N - H`.
- Margin persen `m% = m / J x 100`.
- Skor prioritas `P = m x v / H`. Nilai ini adalah perkiraan laba kotor per rupiah modal per
  hari. Semakin besar skornya, semakin cepat modal berputar dan menghasilkan laba.
- Target pesan `Q = max(K, M)` untuk SKU dengan `K > 0` dan `m > 0`. Jika `K < M`, pesanan
  minimum mengikuti MOQ sehingga stok bisa melebihi target.

Urutan prioritas:

- SKU dengan `K = 0` berstatus `Stok cukup` dan tidak ikut antrean.
- SKU dengan `K > 0` dan `m <= 0` berstatus `Margin tidak sehat` dan tidak ikut antrean.
- Kandidat lain diurutkan dari skor `P` terbesar.
- Jika skor sama, margin per unit lebih besar didahulukan.
- Jika skor dan margin sama, urutan input dipertahankan sehingga hasil selalu sama.

Pembagian modal:

- Modal dipakai berurutan sesuai peringkat.
- Untuk kandidat berikutnya, biaya minimum satu kali pesan adalah `M x H`.
- Jika sisa modal kurang dari `M x H`, SKU dilewati dengan status
  `Modal tidak cukup untuk MOQ`.
- Jika sisa modal cukup, jumlah unit yang bisa dibeli adalah
  `min(Q, floor(sisa modal / H))`.
- Jumlah pesanan boleh sebagian dari target asalkan tidak kurang dari MOQ dan tidak melebihi
  sisa modal.
- Sisa modal setelah setiap pembelian dipakai untuk kandidat berikutnya.

Contoh bawaan:

- Kaos Polos: `T = ceil(6 x 14) = 84`, `K = 74`, `N = 75000 x 0,92 = 69000`,
  `m = 34000`, `P = 34000 x 6 / 35000 = 5,83`. Modal cukup untuk 74 unit sebesar
  Rp 2.590.000. Sisa modal Rp 410.000.
- Kaus Kaki: `T = 70`, `K = 62`, `N = 16560`, `m = 8560`, `P = 5,35`. Sisa modal
  Rp 410.000 hanya cukup untuk 51 unit sebesar Rp 408.000. Sisa modal Rp 2.000.
- Topi Baseball: `T = 56`, `K = 36`, `N = 41400`, `m = 21400`, `P = 4,28`. Sisa modal
  Rp 2.000 kurang dari `12 x 20000 = Rp 240.000`, sehingga dilewati.
- Jaket Denim: `T = 14`, stok 20, kebutuhan 0, berstatus `Stok cukup`.

Ringkasan:

- Total modal terpakai adalah jumlah biaya semua SKU yang dipesan.
- Sisa modal adalah modal awal dikurangi total modal terpakai.
- Proyeksi omzet adalah jumlah `unit dipesan x J`.
- Proyeksi laba kotor adalah jumlah `unit dipesan x m`.
- Proyeksi ROI modal adalah `proyeksi laba kotor / total modal terpakai x 100`.

## Status

Status per SKU:

| Status | Syarat | Arti |
|---|---|---|
| Stok cukup | Kebutuhan restock 0 | Stok awal sudah memenuhi target cover |
| Margin tidak sehat | Kebutuhan lebih dari 0 dan margin bersih 0 atau negatif | Jangan restock sebelum harga atau biaya diperbaiki |
| Dipesan penuh | Unit dipesan sama dengan target pesan dan kebutuhan minimal MOQ | Kebutuhan stok terdanai penuh |
| Dipesan sesuai MOQ | Unit dipesan sama dengan target pesan karena kebutuhan lebih kecil dari MOQ | Pesanan minimum supplier dipenuhi, stok melebihi target |
| Dipesan sebagian | Unit dipesan minimal MOQ tetapi kurang dari target pesan | Modal habis sebelum kebutuhan terpenuhi |
| Modal tidak cukup untuk MOQ | Sisa modal kurang dari MOQ x harga beli | SKU dilewati pada putaran ini |

Status keseluruhan:

| Status | Syarat |
|---|---|
| Semua stok cukup | Semua SKU memiliki kebutuhan restock 0 |
| Tidak ada SKU layak restock | Ada kebutuhan restock tetapi semua SKU bermargin tidak sehat |
| Modal belum cukup untuk restock | Ada kandidat sehat tetapi tidak ada SKU yang bisa dipesan karena MOQ |
| Semua kebutuhan restock terpenuhi | Semua kandidat sehat mendapat target pesan penuh atau sesuai MOQ |
| Restock sebagian terdanai | Ada SKU yang dipesan dan masih ada kandidat yang belum terdanai penuh |

## Asumsi

- Penjualan harian adalah rata-rata beberapa periode terakhir, misalnya 14 sampai 30 hari.
  Jangan memakai satu hari terbaik atau satu hari promo besar.
- Biaya marketplace dimodelkan sebagai satu persen rata-rata dari harga jual. Isi dengan
  gabungan biaya yang memang berlaku untuk akun dan kategori Anda, misalnya admin, layanan,
  affiliate, atau program promo. Tool tidak mengetahui tarif aktual tiap akun atau kategori.
- Margin bersih dan laba kotor dihitung sebelum pajak, biaya iklan, biaya kemasan, ongkir
  yang ditanggung seller, dan biaya operasional tetap.
- Modal yang dihitung hanya harga beli barang. Biaya pengiriman dari supplier, bongkar muat,
  dan biaya lain di luar harga beli tidak dimasukkan. Kurangi `-modal` terlebih dahulu jika
  biaya tersebut harus dibayar dari kantong yang sama.
- Harga beli dan harga jual dianggap tetap selama periode cover. Perubahan harga supplier
  atau diskon marketplace perlu dimasukkan ke input sebelum menjalankan tool lagi.
- MOQ adalah jumlah minimum per satu kali pesan. Tool tidak memodelkan kelipatan kemasan,
  diskon volume bertingkat, atau ongkir supplier bertingkat.
- Alokasi memakai strategi rakus (greedy) berdasarkan skor prioritas, bukan solver knapsack
  optimal. Hasilnya deterministik, mudah dijelaskan, dan cocok untuk keputusan restock
  harian, tetapi bukan jaminan laba maksimum secara matematis.
- Stok awal adalah stok fisik yang siap dijual. Kurangi stok yang sedang dalam perjalanan,
  rusak, atau sudah terikat pesanan sebelum memasukkannya ke input.
- Tool tidak terhubung ke API marketplace atau supplier, tidak menyimpan data, dan tidak
  mengirim data ke mana pun.

## Test

```bash
cd 94-kalkulator-prioritas-restock
go vet ./...
go test ./...
```

Test memakai table-driven test dan mencakup contoh bawaan, modal cukup untuk semua kebutuhan,
MOQ yang memaksa pesanan melebihi kebutuhan, pesanan sebagian, modal di bawah biaya MOQ, stok
sudah cukup, margin negatif, urutan prioritas berdasarkan perputaran modal, seri skor yang
mengikuti urutan input, modal nol, pembulatan target pecahan, 18 input tidak valid, parsing
spesifikasi SKU, parsing flag dan konflik format, format angka dan rupiah, output teks, JSON,
CSV, kode keluar, bantuan, serta pengecekan tidak ada em dash atau en dash pada output.

## Struktur

```text
94-kalkulator-prioritas-restock/
├── go.mod
├── main.go             Entry point, flag, parsing SKU, dan pemilihan output
├── restock.go          Logika murni: validasi, skor prioritas, alokasi modal, format angka
├── output.go           Penulis output teks, JSON, dan CSV
├── restock_test.go     Table-driven test
└── README.md
```

## Catatan

Perbarui penjualan harian secara berkala, minimal seminggu sekali atau setelah kampanye besar.
SKU baru sebaiknya memakai perkiraan penjualan yang konservatif sampai ada data cukup.

Jika sisa modal terlalu kecil untuk MOQ SKU berikutnya, pertimbangkan menahan sisa tersebut
sampai terkumpul cukup, atau negosiasi MOQ yang lebih kecil dengan supplier. Jangan memaksa
membeli SKU prioritas rendah hanya karena saldo masih ada.

Gunakan [Kalkulator Titik Pesan Ulang](../74-kalkulator-titik-pesan-ulang/) untuk menentukan
titik pesan ulang tiap SKU, lalu pakai tool ini saat beberapa SKU perlu restock bersamaan
tetapi modal terbatas. Untuk mencatat biaya pinjaman jika restock dibiayai pinjaman, gunakan
[Kalkulator Biaya Pinjaman Modal](../58-kalkulator-biaya-pinjaman-modal/).

## Lisensi

MIT, mengikuti lisensi repository.
