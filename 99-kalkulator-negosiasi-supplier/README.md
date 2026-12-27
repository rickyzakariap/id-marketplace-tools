# Kalkulator Negosiasi Supplier

CLI untuk membandingkan tawaran supplier (harga beli dan MOQ baru) dengan syarat yang
dipakai sekarang. Tool menghitung margin per unit setelah biaya marketplace, tambahan modal
yang harus disiapkan, laba per pesanan, dampak laba bulanan, biaya modal tambahan, dan
memberi status layak atau tidaknya tawaran diambil.

Berbeda dari [Kalkulator Retur Supplier](../87-kalkulator-retur-supplier/) yang menghitung
klaim stok cacat ke supplier, tool ini dipakai sebelum memesan untuk menilai tawaran harga
dan MOQ. Berbeda juga dari
[Kalkulator Prioritas Restock](../94-kalkulator-prioritas-restock/) yang membagi modal ke
banyak SKU, dari
[Kalkulator Dampak Kenaikan HPP](../95-kalkulator-dampak-kenaikan-hpp/) yang menghitung
dampak kenaikan biaya, dan dari
[Kalkulator Biaya Pinjaman Modal](../58-kalkulator-biaya-pinjaman-modal/) yang membandingkan
produk pinjaman. Tool ini fokus pada satu pertanyaan: tawaran supplier ini untung diambil
atau tidak.

## Masalah yang dipecahkan

Supplier sering menawarkan harga lebih murah dengan syarat MOQ naik, atau MOQ turun dengan
harga yang sedikit lebih mahal. Seller perlu melihat beberapa angka sekaligus sebelum
menjawab:

- Harga beli turun sekian rupiah, tetapi setelah biaya marketplace margin bersihnya berapa.
- MOQ baru membuat modal satu kali pesanan naik, dan apakah kas yang ada cukup.
- Tambahan modal itu menghasilkan tambahan laba berapa per bulan pada kecepatan jual saat ini.
- Jika tambahan modal berasal dari pinjaman atau dana yang punya biaya, apakah penghematan
  masih menutup biaya modal tersebut.
- Berapa lama tambahan modal kembali dari selisih laba bersih bulanan.
- Apakah tawaran hanya memindahkan modal ke stok yang lebih lama habis.

Tool ini menjawab pertanyaan tersebut secara deterministik dan bisa dipakai sebagai bahan
negosiasi balik dengan supplier.

## Cara run

Butuh Go 1.21 atau lebih baru. Tidak ada dependency eksternal.

```bash
cd 99-kalkulator-negosiasi-supplier
go run .
```

Build binary:

```bash
go build -o kalkulator-negosiasi-supplier .
./kalkulator-negosiasi-supplier
```

## Contoh perintah

Pakai contoh bawaan: harga sekarang Rp 35.000 dengan MOQ 12, tawaran Rp 32.000 dengan MOQ
48, harga jual Rp 75.000, biaya marketplace 8%, penjualan 80 unit per bulan, kas
Rp 1.600.000, dan biaya modal 1% per bulan.

```bash
go run .
```

Ubah tawaran supplier:

```bash
go run . -harga-nego 33000 -moq-nego 36
```

Cek apakah kas cukup untuk tawaran dengan MOQ besar:

```bash
go run . -harga-nego 32000 -moq-nego 96 -kas 2000000
```

Nilailah tawaran tanpa biaya modal:

```bash
go run . -biaya-modal-persen 0
```

Keluarkan JSON untuk diproses skrip lain:

```bash
go run . -json
```

Keluarkan CSV untuk spreadsheet:

```bash
go run . -csv > negosiasi-supplier.csv
```

Lihat semua opsi:

```bash
go run . -h
```

## Contoh output

Output teks dengan data bawaan:

```text
Kalkulator Negosiasi Supplier
=============================

Input:
Harga beli sekarang             : Rp 35.000
MOQ sekarang                    : 12 unit
Harga nego                      : Rp 32.000
MOQ nego                        : 48 unit
Harga jual                      : Rp 75.000
Biaya marketplace               : 8,0%
Penjualan bulanan               : 80 unit
Kas tersedia                    : Rp 1.600.000
Biaya modal                     : 1,0% per bulan

Perbandingan per unit:
Omzet bersih per unit           : Rp 69.000
Margin sekarang                 : Rp 34.000 (45,3%)
Margin nego                     : Rp 37.000 (49,3%)
Selisih harga beli              : Rp 3.000 per unit

Perbandingan per pesanan:
Modal pesanan sekarang          : Rp 420.000
Modal pesanan nego              : Rp 1.536.000
Tambahan modal                  : Rp 1.116.000
Modal yang dibebaskan           : Rp 0
Tambahan unit                   : 36 unit
Cover sekarang                  : 0,15 bulan
Cover nego                      : 0,60 bulan
Laba pesanan sekarang           : Rp 408.000
Laba pesanan nego               : Rp 1.776.000
Selisih laba pesanan            : Rp 1.368.000
Kas cukup                       : Ya
Sisa kas setelah beli           : Rp 64.000
Kekurangan kas                  : Rp 0

Dampak bulanan:
Laba bulanan sekarang           : Rp 2.720.000
Laba bulanan nego               : Rp 2.960.000
Tambahan laba kotor bulanan     : Rp 240.000
Biaya modal tambahan            : Rp 11.160
Manfaat bersih bulanan          : Rp 228.840
Batas biaya modal               : 21,5% per bulan
Perkiraan balik tambahan modal  : 4,9 bulan
Status                          : Nego layak diambil
Saran                           : Tawaran layak diambil: tambahan modal Rp 1.116.000, tambahan laba kotor Rp 240.000 per bulan, dan manfaat bersih Rp 228.840 per bulan.
```

Contoh JSON dari `go run . -json`:

```json
{
  "config": {
    "buy_price_now": 35000,
    "moq_now": 12,
    "buy_price_offer": 32000,
    "moq_offer": 48,
    "sell_price": 75000,
    "fee_percent": 8,
    "monthly_sales": 80,
    "cash_available": 1600000,
    "capital_cost_percent": 1
  },
  "net_revenue_per_unit": 69000,
  "margin_now": 34000,
  "margin_offer": 37000,
  "margin_percent_now": 45.33,
  "margin_percent_offer": 49.33,
  "price_saving_per_unit": 3000,
  "cost_batch_now": 420000,
  "cost_batch_offer": 1536000,
  "extra_capital": 1116000,
  "capital_freed": 0,
  "additional_units": 36,
  "coverage_months_now": 0.15,
  "coverage_months_offer": 0.6,
  "batch_profit_now": 408000,
  "batch_profit_offer": 1776000,
  "batch_profit_difference": 1368000,
  "monthly_profit_now": 2720000,
  "monthly_profit_offer": 2960000,
  "monthly_gross_gain": 240000,
  "monthly_capital_cost": 11160,
  "net_monthly_benefit": 228840,
  "max_capital_cost_percent": 21.51,
  "payback_months": 4.88,
  "affordable": true,
  "cash_after_purchase": 64000,
  "cash_shortfall": 0,
  "status": "Nego layak diambil",
  "recommendation": "Tawaran layak diambil: tambahan modal Rp 1.116.000, tambahan laba kotor Rp 240.000 per bulan, dan manfaat bersih Rp 228.840 per bulan."
}
```

Contoh CSV dari `go run . -csv`:

```csv
harga_beli_sekarang,moq_sekarang,harga_beli_nego,moq_nego,harga_jual,biaya_persen,penjualan_bulanan,kas,biaya_modal_persen,omzet_bersih_per_unit,margin_sekarang,margin_nego,margin_persen_sekarang,margin_persen_nego,selisih_harga_beli,modal_pesanan_sekarang,modal_pesanan_nego,tambahan_modal,modal_dibebaskan,tambahan_unit,cover_bulan_sekarang,cover_bulan_nego,laba_pesanan_sekarang,laba_pesanan_nego,selisih_laba_pesanan,laba_bulanan_sekarang,laba_bulanan_nego,tambahan_laba_kotor_bulanan,biaya_modal_tambahan,manfaat_bersih_bulanan,batas_biaya_modal_persen,waktu_balik_bulan,kas_cukup,sisa_kas_setelah_beli,kekurangan_kas,status
35000.00,12,32000.00,48,75000.00,8.00,80.00,1600000.00,1.00,69000.00,34000.00,37000.00,45.33,49.33,3000.00,420000.00,1536000.00,1116000.00,0.00,36,0.1500,0.6000,408000.00,1776000.00,1368000.00,2720000.00,2960000.00,240000.00,11160.00,228840.00,21.51,4.88,true,64000.00,0.00,Nego layak diambil
```

CSV berisi satu baris header dan satu baris data. Angka memakai titik sebagai desimal dan
tanpa pemisah ribuan. Kolom `kas_cukup` berisi `true` atau `false`.

## Format input

Semua input lewat flag. Angka desimal memakai titik, misalnya `6.5`, bukan `6,5`. Setiap
flag bisa ditulis sebagai `-flag nilai` atau `-flag=nilai`.

| Flag | Default | Arti |
|---|---|---|
| `-harga-sekarang` | `35000` | Harga beli per unit dari supplier saat ini, lebih dari 0 sampai 1.000.000.000.000 rupiah |
| `-moq-sekarang` | `12` | MOQ pesanan saat ini, bilangan bulat 1 sampai 1.000.000.000 unit |
| `-harga-nego` | `32000` | Harga beli per unit dari tawaran nego, lebih dari 0 sampai 1.000.000.000.000 rupiah |
| `-moq-nego` | `48` | MOQ tawaran nego, bilangan bulat 1 sampai 1.000.000.000 unit |
| `-harga-jual` | `75000` | Harga jual per unit, lebih dari 0 sampai 1.000.000.000.000 rupiah |
| `-biaya-persen` | `8` | Biaya marketplace dalam persen dari harga jual, 0 sampai 100 |
| `-jual-bulanan` | `80` | Perkiraan penjualan bulanan dalam unit, lebih dari 0 sampai 100.000.000 |
| `-kas` | `1600000` | Kas yang tersedia untuk satu pesanan, 0 sampai 1.000.000.000.000 rupiah |
| `-biaya-modal-persen` | `1` | Biaya modal tambahan dalam persen per bulan, 0 sampai 100 |
| `-json` | `false` | Output JSON |
| `-csv` | `false` | Output CSV |
| `-h` | `false` | Tampilkan bantuan |

Pilih salah satu antara `-json` dan `-csv`. Jika keduanya diisi, tool menolak dengan pesan
error. Tanpa flag format, output berupa teks. Input yang tidak valid ditolak dengan pesan
error dan exit code 2.

## Cara hitung

Notasi:

- `H0` = harga beli sekarang per unit, `H1` = harga beli tawaran per unit.
- `Q0` = MOQ sekarang, `Q1` = MOQ tawaran.
- `J` = harga jual per unit, `f` = biaya marketplace dalam persen.
- `V` = perkiraan penjualan bulanan dalam unit.
- `K` = kas tersedia, `r` = biaya modal tambahan dalam persen per bulan.

Per unit:

- Omzet bersih per unit `N = J x (1 - f / 100)`.
- Margin sekarang `m0 = N - H0`, margin tawaran `m1 = N - H1`.
- Margin persen sekarang `m0 / J x 100`, margin persen tawaran `m1 / J x 100`.
- Selisih harga beli `S = H0 - H1`. Nilai positif berarti tawaran lebih murah.

Per pesanan:

- Modal pesanan sekarang `M0 = H0 x Q0`, modal pesanan tawaran `M1 = H1 x Q1`.
- Tambahan modal `E = max(0, M1 - M0)`, modal yang dibebaskan `B = max(0, M0 - M1)`.
- Tambahan unit `Q1 - Q0`, bisa negatif jika MOQ turun.
- Cover stok sekarang `Q0 / V` bulan, cover tawaran `Q1 / V` bulan.
- Laba pesanan sekarang `Q0 x m0`, laba pesanan tawaran `Q1 x m1`.
- Kas cukup jika `M1 <= K`. Sisa kas `K - M1`, kekurangan kas `max(0, M1 - K)`.

Dampak bulanan:

- Laba bulanan sekarang `V x m0`, laba bulanan tawaran `V x m1`.
- Tambahan laba kotor bulanan `G = V x S`.
- Biaya modal tambahan `C = E x r / 100`.
- Manfaat bersih bulanan `G - C`.
- Batas biaya modal `G / E x 100` persen per bulan jika `E > 0`. Di atas angka ini,
  tambahan modal menyerap seluruh penghematan.
- Perkiraan balik tambahan modal `E / (G - C)` bulan jika `E > 0` dan manfaat bersih
  positif. Angka ini menunjukkan berapa bulan selisih laba bersih menutup tambahan modal.

Contoh bawaan:

- `N = 75000 x 0,92 = 69000`, `m0 = 69000 - 35000 = 34000` (45,33%), dan
  `m1 = 69000 - 32000 = 37000` (49,33%). Selisih harga beli Rp 3.000 per unit.
- `M0 = 12 x 35000 = 420000`, `M1 = 48 x 32000 = 1536000`, sehingga tambahan modal
  Rp 1.116.000 dan tambahan 36 unit. Kas Rp 1.600.000 cukup, sisa kas Rp 64.000.
- Cover naik dari `12 / 80 = 0,15` bulan menjadi `48 / 80 = 0,60` bulan.
- `G = 80 x 3000 = 240000`, `C = 1116000 x 1% = 11160`, dan manfaat bersih bulanan
  Rp 228.840.
- Batas biaya modal `240000 / 1116000 x 100 = 21,51%` per bulan.
- Perkiraan balik `1116000 / 228840 = 4,88` bulan.

## Status

Status ditentukan berurutan dari atas ke bawah, jadi syarat pertama yang cocok yang dipakai:

| Status | Syarat | Arti |
|---|---|---|
| Margin nego tidak sehat | Margin bersih tawaran 0 atau negatif | Jangan setuju sebelum harga atau biaya diperbaiki |
| Kas belum cukup | Modal pesanan tawaran lebih besar dari kas | Kurangi MOQ, tambah kas, atau tolak dulu |
| Harga nego lebih mahal | Harga beli tawaran lebih tinggi dari sekarang | Margin per unit turun, tolak kecuali ada alasan non-harga |
| Tidak ada penghematan | Harga sama dan MOQ tawaran tidak lebih kecil | Tidak ada manfaat dari tawaran |
| MOQ lebih ringan, layak | Harga sama dan MOQ tawaran lebih kecil | Modal per pesanan turun dan kas lebih longgar |
| Biaya modal melebihi penghematan | Harga lebih murah, butuh tambahan modal, manfaat bersih bulanan 0 atau negatif | Penghematan belum menutup biaya modal tambahan |
| Nego layak diambil | Harga lebih murah, kas cukup, dan manfaat bersih positif atau tanpa tambahan modal | Tawaran menguntungkan pada asumsi yang diisi |

## Asumsi

- Tool membandingkan satu tawaran untuk satu SKU, bukan seluruh katalog. Jalankan ulang
  untuk tiap SKU yang dinegosiasikan.
- Penjualan bulanan `V` dianggap stabil. Untuk produk musiman, isi dengan rata-rata beberapa
  bulan atau angka konservatif.
- Biaya marketplace dimodelkan sebagai satu persen rata-rata dari harga jual. Gabungkan
  admin, layanan, affiliate, atau program promo yang memang berlaku untuk akun dan kategori
  Anda. Tool tidak mengetahui tarif aktual tiap akun.
- Margin dan laba dihitung sebelum pajak, biaya iklan, biaya kemasan, ongkir yang ditanggung
  seller, dan biaya operasional tetap.
- Kas dianggap hanya dipakai untuk satu pesanan ini. Jika kas yang sama juga dipakai untuk
  pesanan lain, kurangi `-kas` terlebih dahulu.
- Biaya modal `r` hanya dikenakan pada tambahan modal `E`, bukan pada seluruh modal pesanan.
  Isi `0` jika membeli memakai kas sendiri tanpa biaya. Nilai default `1` hanya contoh yang
  mudah diganti.
- Modal yang dibebaskan `B` tidak otomatis dihitung sebagai laba. Angka itu hanya informasi
  tambahan kas yang tidak jadi terikat.
- Laba pesanan membandingkan isi satu pesanan penuh pada masing-masing MOQ. Karena ukuran
  pesanan bisa berbeda, selisih laba pesanan tidak selalu sama dengan manfaat bulanan.
- Tool tidak memodelkan diskon volume bertingkat, ongkir supplier, kelipatan kemasan, atau
  batas penyimpanan gudang.
- Tool tidak terhubung ke API marketplace atau supplier, tidak menyimpan data, dan tidak
  mengirim data ke mana pun.

## Test

```bash
cd 99-kalkulator-negosiasi-supplier
go vet ./...
go test ./...
```

Test memakai table-driven test dan mencakup contoh bawaan, 10 skenario keputusan termasuk
margin tidak sehat, kas kurang, harga lebih mahal, MOQ lebih ringan, biaya modal terlalu
besar, dan harga turun dengan MOQ lebih kecil, 31 input tidak valid, parsing flag dan
konflik format, format teks, JSON, CSV, kode keluar, bantuan, format angka dan rupiah, serta
pengecekan tidak ada em dash atau en dash pada output.

## Struktur

```text
99-kalkulator-negosiasi-supplier/
├── go.mod
├── main.go             Entry point, flag, dan pemilihan output
├── nego.go             Logika murni: validasi, perbandingan, status, format angka
├── output.go           Penulis output teks, JSON, dan CSV
├── nego_test.go        Table-driven test
└── README.md
```

## Catatan

Nego balik yang baik menyebut angka, bukan hanya meminta diskon. Misalnya, jika supplier
menaikkan MOQ terlalu besar sehingga biaya modal menyerap penghematan, gunakan batas biaya
modal dan cover bulan dari tool ini untuk mengusulkan MOQ antara.

Sebelum memakai hasil tool, pastikan harga jual dan biaya marketplace di lapangan sudah
benar. Kesalahan di dua angka itu sering lebih besar daripada selisih harga yang sedang
dinegosiasikan.

## Lisensi

MIT, mengikuti lisensi repository.
