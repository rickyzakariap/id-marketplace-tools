# Kalkulator Nilai Pelanggan Ulang

CLI untuk menghitung nilai pelanggan seumur hidup (CLV) dari pembelian ulang, biaya akuisisi
per pembeli baru (CAC), batas CAC yang masih aman, tingkat pembelian ulang minimum, dan ekonomi
satu kohort pembeli baru. Tool ini menjawab satu pertanyaan yang sering terlewat: apakah biaya
iklan untuk mendapatkan satu pembeli baru terbayar oleh pesanan berikutnya.

Berbeda dari [Pemeriksa Efisiensi Iklan](../57-pemeriksa-efisiensi-iklan/) yang mengukur ROAS,
ACOS, dan CPA satu kampanye, tool ini mengukur nilai pembeli setelah kampanye selesai. Berbeda
juga dari [Kalkulator Komisi Afiliasi](../79-kalkulator-komisi-afiliasi/) yang menghitung komisi
per pesanan, dari [Kalkulator Biaya Live Selling](../65-kalkulator-biaya-live-selling/) yang
menghitung satu sesi live, dan dari [Kalkulator Titik Impas Toko](../80-kalkulator-titik-impas-toko/)
yang menghitung biaya tetap bulanan. Fokus tool ini adalah hubungan antara CAC, margin per
pesanan, dan pembelian ulang.

## Masalah yang dipecahkan

Seller sering menilai iklan dari pesanan pertama. Jika pesanan pertama masih untung, kampanye
dianggap berhasil. Padahal keputusan yang benar bergantung pada berapa kali pembeli itu kembali
dan berapa margin yang tersisa di setiap pesanan. Beberapa masalah yang muncul:

- CAC dihitung per pesanan, bukan per pembeli baru, sehingga angkanya terlihat lebih murah.
- Laba pesanan pertama dipakai sebagai patokan, padahal pembeli bisa kembali dua atau tiga kali.
- Tingkat pembelian ulang tidak pernah diukur, sehingga nilai pelanggan hanya perkiraan.
- Batas CAC tidak diketahui, sehingga tim iklan terus menaikkan anggaran tanpa angka aman.
- Diskon untuk pembeli lama diberikan tanpa tahu apakah nilainya masih di atas CAC.
- Pesanan ulang dianggap gratis, padahal ongkir, kemasan, dan biaya platform tetap keluar.
- Laporan bulanan mencampur pembeli baru dengan pesanan ulang dari kohort lama.

Tool ini menjawab pertanyaan praktis:

- Berapa pesanan yang diharapkan dari satu pembeli baru?
- Berapa margin seumur pelanggan (CLV) dari satu pembeli baru?
- Berapa CAC saat ini dan berapa rasio CLV terhadap CAC?
- Berapa laba pesanan pertama setelah CAC?
- Pada pesanan ke berapa modal iklan kembali?
- Berapa batas CAC per pembeli baru agar target rasio tercapai?
- Berapa tingkat pembelian ulang minimum agar target rasio tercapai?
- Berapa anggaran iklan maksimum untuk jumlah pembeli baru saat ini?
- Bagaimana CLV dan rasio berubah pada tingkat ulang 10 sampai 60 persen?

## Cara run

Butuh Rust 1.75 atau lebih baru. Tidak ada dependency dari crates.io.

```bash
cd 81-kalkulator-nilai-pelanggan-ulang
cargo build --release
```

Build menghasilkan binary di `target/release/kalkulator-nilai-pelanggan-ulang`. Jalankan
langsung dengan `cargo run`, atau pakai binary hasil build:

```bash
./target/release/kalkulator-nilai-pelanggan-ulang
```

## Contoh perintah

Pakai contoh bawaan, yaitu 200 pembeli baru per bulan, tingkat ulang 30 persen, dua pesanan
ulang per pembeli ulang, dan belanja iklan Rp 4.500.000:

```bash
cargo run --quiet
```

Uji tingkat pembelian ulang 45 persen:

```bash
cargo run --quiet -- --tingkat-ulang-persen 45
```

Uji anggaran iklan yang lebih kecil dan target rasio 2,5 kali:

```bash
cargo run --quiet -- --belanja-iklan 3000000 --target-rasio 2.5
```

Ubah harga, HPP, dan biaya per pesanan:

```bash
cargo run --quiet -- --harga-jual 150000 --hpp 80000 --biaya-platform-persen 9 \
  --subsidi-ongkir 6000 --kemasan 2000
```

Ubah jumlah pembeli baru dan pesanan ulang:

```bash
cargo run --quiet -- --pembeli-baru 300 --pesanan-ulang 3
```

Keluarkan JSON untuk diproses skrip lain:

```bash
cargo run --quiet -- --json
```

Keluarkan CSV untuk spreadsheet:

```bash
cargo run --quiet -- --csv > nilai-pelanggan-ulang.csv
```

Lihat semua opsi:

```bash
cargo run --quiet -- --help
```

## Contoh output

Output teks dengan data bawaan:

```text
Kalkulator Nilai Pelanggan Ulang
================================

Input per pesanan:
Harga jual rata-rata              : Rp 120.000
HPP per pesanan                   : Rp 70.000
Biaya platform                    : 8,00%
Subsidi ongkir per pesanan        : Rp 5.000
Kemasan per pesanan               : Rp 1.500

Margin per pesanan:
Biaya platform                    : Rp 9.600
Total biaya variabel              : Rp 86.100
Margin per pesanan                : Rp 33.900
Margin per pesanan (%)            : 28,25%

Input program pembeli:
Pembeli baru per bulan            : 200 pembeli
Tingkat pembelian ulang           : 30,00%
Pesanan ulang per pembeli ulang   : 2,00 pesanan
Belanja iklan per bulan           : Rp 4.500.000
Target rasio CLV/CAC              : 3,00 kali

Nilai per pembeli baru:
Pesanan yang diharapkan           : 1,60 pesanan
Omzet seumur pelanggan            : Rp 192.000
Margin seumur pelanggan (CLV)     : Rp 54.240
Biaya akuisisi per pembeli (CAC)  : Rp 22.500
Laba pembeli pertama              : Rp 11.400
Nilai bersih per pembeli          : Rp 31.740
Rasio CLV/CAC                     : 2,41 kali
Pesanan untuk balik modal         : 1 pesanan
Batas CAC pada target             : Rp 18.080
Tingkat ulang minimum             : 49,56%
Status                            : Tipis

Ekonomi satu kohort pembeli baru:
Pembeli baru                      : 200 pembeli
Total pesanan diharapkan          : 320 pesanan
Omzet seumur kohort               : Rp 38.400.000
Margin seumur kohort              : Rp 10.848.000
Belanja iklan                     : Rp 4.500.000
Laba bersih kohort                : Rp 6.348.000
Anggaran iklan maksimum           : Rp 3.616.000
Kelebihan anggaran iklan          : Rp 884.000

Skenario tingkat pembelian ulang:
Tingkat ulang  Pesanan/pembeli     Omzet/pembeli              CLV       Rasio  Status
       10,00%             1,20        Rp 144.000        Rp 40.680        1,81  Tipis
       20,00%             1,40        Rp 168.000        Rp 47.460        2,11  Tipis
     30,00% *             1,60        Rp 192.000        Rp 54.240        2,41  Tipis
       40,00%             1,80        Rp 216.000        Rp 61.020        2,71  Tipis
       50,00%             2,00        Rp 240.000        Rp 67.800        3,01  Sehat
       60,00%             2,20        Rp 264.000        Rp 74.580        3,31  Sehat
* = tingkat pembelian ulang saat ini

Rekomendasi:
Margin seumur pelanggan Rp 54.240 memberi rasio 2,41 kali CAC Rp 22.500, masih
di bawah target 3,00 kali. Batas CAC Rp 18.080 per pembeli baru. Dengan 200
pembeli baru, anggaran iklan maksimum Rp 3.616.000, sedangkan anggaran saat
ini Rp 4.500.000, kelebihan Rp 884.000. Alternatif lain, naikkan tingkat
pembelian ulang dari 30,00% menjadi minimal 49,56%. Pembeli pertama memberi
laba Rp 11.400 setelah CAC, jadi modal iklan kembali pada pesanan ke-1.
```

Contoh JSON dari `cargo run --quiet -- --json`, dipotong setelah satu baris skenario:

```json
{
  "config": {
    "new_customers": 200,
    "repeat_rate_pct": 30,
    "repeat_orders": 2,
    "price": 120000,
    "cogs": 70000,
    "platform_pct": 8,
    "shipping_subsidy": 5000,
    "packaging": 1500,
    "ads_spend": 4500000,
    "target_ratio": 3
  },
  "per_order": {
    "price": 120000,
    "cogs": 70000,
    "platform_fee": 9600,
    "shipping": 5000,
    "packaging": 1500,
    "total_variable": 86100,
    "margin": 33900,
    "margin_pct": 28.25
  },
  "per_customer": {
    "expected_orders": 1.6,
    "revenue": 192000,
    "clv": 54240,
    "cac": 22500,
    "first_order_profit": 11400,
    "net_value": 31740,
    "ratio": 2.410667,
    "payback_orders": 1,
    "max_cac": 18080,
    "min_repeat_rate_pct": 49.557522
  },
  "cohort": {
    "new_customers": 200,
    "expected_orders": 320,
    "revenue": 38400000,
    "margin": 10848000,
    "ads_spend": 4500000,
    "net_value": 6348000,
    "affordable_ads": 3616000,
    "ads_over_budget": 884000
  },
  "status": "Tipis",
  "ladder": [
    {
      "repeat_rate_pct": 10,
      "expected_orders": 1.2,
      "revenue": 144000,
      "clv": 40680,
      "ratio": 1.808,
      "status": "Tipis",
      "is_active": false
    }
  ],
  "recommendation": "Margin seumur pelanggan Rp 54.240 memberi rasio 2,41 kali CAC Rp 22.500, masih di bawah target 3,00 kali. Batas CAC Rp 18.080 per pembeli baru. Dengan 200 pembeli baru, anggaran iklan maksimum Rp 3.616.000, sedangkan anggaran saat ini Rp 4.500.000, kelebihan Rp 884.000. Alternatif lain, naikkan tingkat pembelian ulang dari 30,00% menjadi minimal 49,56%. Pembeli pertama memberi laba Rp 11.400 setelah CAC, jadi modal iklan kembali pada pesanan ke-1."
}
```

Output sebenarnya memuat enam baris skenario pada contoh ini, yaitu 10, 20, 30, 40, 50, dan
60 persen. Jika `--tingkat-ulang-persen` memakai angka di luar daftar itu, angka tersebut
ditambahkan sehingga jumlahnya menjadi tujuh. Nilai `null` muncul pada CAC, rasio, laba
pembeli pertama, dan nilai bersih jika `--belanja-iklan 0`.

Contoh CSV dari `cargo run --quiet -- --csv`:

```csv
jenis,tingkat_ulang_persen,pesanan_per_pembeli,omzet_per_pembeli,margin_per_pembeli,cac,rasio_clv_cac,status
ringkasan,30.00,1.60,192000,54240,22500,2.410667,Tipis
skenario,10.00,1.20,144000,40680,22500,1.808000,Tipis
skenario,20.00,1.40,168000,47460,22500,2.109333,Tipis
skenario,30.00,1.60,192000,54240,22500,2.410667,Tipis
skenario,40.00,1.80,216000,61020,22500,2.712000,Tipis
skenario,50.00,2.00,240000,67800,22500,3.013333,Sehat
skenario,60.00,2.20,264000,74580,22500,3.314667,Sehat
```

CSV memakai titik sebagai desimal, tanpa pemisah ribuan, dan tanpa format rupiah. Baris
`ringkasan` memakai tingkat ulang saat ini, sedangkan baris `skenario` memakai tingkat ulang
pada tabel. Jika belanja iklan nol, kolom `cac` dan `rasio_clv_cac` dibiarkan kosong karena
biaya akuisisi tidak ada dan rasio tidak bisa dihitung.

## Format input

Semua input lewat flag. Angka desimal memakai titik, misalnya `7.5`, bukan `7,5`. Angka rupiah
memakai bilangan bulat tanpa titik, misalnya `4500000`. Setiap flag bisa ditulis sebagai
`--flag nilai` atau `--flag=nilai`.

| Flag | Default | Arti |
|---|---|---|
| `--pembeli-baru` | `200` | Pembeli baru yang diperoleh per bulan, 1 sampai 10.000.000 |
| `--tingkat-ulang-persen` | `30` | Persentase pembeli baru yang membeli lagi, 0 sampai 100 |
| `--pesanan-ulang` | `2` | Rata-rata pesanan tambahan per pembeli yang kembali, 0 sampai 100 |
| `--harga-jual` | `120000` | Harga jual rata-rata per pesanan, 1 sampai 1.000.000.000 |
| `--hpp` | `70000` | HPP rata-rata per pesanan, 0 sampai 1.000.000.000 |
| `--biaya-platform-persen` | `8` | Biaya platform dalam persen dari harga, 0 sampai 100 |
| `--subsidi-ongkir` | `5000` | Ongkir yang ditanggung seller per pesanan, 0 sampai 100.000.000 |
| `--kemasan` | `1500` | Biaya kemasan per pesanan, 0 sampai 100.000.000 |
| `--belanja-iklan` | `4500000` | Belanja iklan per bulan untuk mendapatkan pembeli baru, 0 sampai 1.000.000.000.000 |
| `--target-rasio` | `3` | Target rasio CLV/CAC, 0,1 sampai 20 |
| `--json` | `false` | Output JSON |
| `--csv` | `false` | Output CSV |
| `-h`, `--help` | `false` | Tampilkan bantuan |

Pilih salah satu antara `--json` dan `--csv`. Jika keduanya diisi, tool menolak dengan pesan
error. Tanpa flag format, output berupa teks.

Input yang tidak valid ditolak dengan pesan error dan exit code 2. Tool tidak memanggil
jaringan, tidak menyimpan data, dan tidak mengirim data ke mana pun.

## Cara hitung

Notasi:

- `P` = harga jual rata-rata.
- `H` = HPP rata-rata per pesanan.
- `a` = biaya platform dalam persen.
- `O` = ongkir yang ditanggung seller.
- `K` = biaya kemasan per pesanan.
- `r` = tingkat pembelian ulang dalam persen.
- `q` = pesanan tambahan per pembeli yang kembali.
- `N` = pembeli baru per bulan.
- `A` = belanja iklan per bulan.
- `T` = target rasio CLV/CAC.

Margin per pesanan:

- Biaya platform = `P x a / 100`.
- Total biaya variabel = `H + biaya platform + O + K`.
- Margin per pesanan `M` = `P - total biaya variabel`.
- Margin per pesanan dalam persen = `M / P x 100`.

Nilai per pembeli baru:

- Pesanan yang diharapkan `Q` = `1 + (r / 100) x q`. Angka 1 adalah pesanan pertama.
- Omzet seumur pelanggan = `Q x P`.
- Margin seumur pelanggan (CLV) = `Q x M`.
- CAC = `A / N`, atau kosong jika `A` nol.
- Laba pembeli pertama = `M - CAC`.
- Nilai bersih per pembeli = `CLV - CAC`.
- Rasio CLV/CAC = `CLV / CAC`.
- Pesanan untuk balik modal = `ceil(CAC / M)`, atau 0 jika CAC nol.
- Batas CAC pada target = `max(0, CLV) / T`.
- Tingkat ulang minimum = `((T x CAC / M) - 1) / q x 100`, dibatasi 0 sampai 100.

Ekonomi satu kohort:

- Total pesanan = `N x Q`.
- Omzet kohort = `N x Q x P`.
- Margin kohort = `N x CLV`.
- Laba bersih kohort = `margin kohort - A`.
- Anggaran iklan maksimum = `N x batas CAC`.
- Kelebihan anggaran = `max(0, A - anggaran iklan maksimum)`.

Contoh bawaan:

- Biaya platform = `120.000 x 8 / 100 = 9.600`.
- Total biaya variabel = `70.000 + 9.600 + 5.000 + 1.500 = 86.100`.
- Margin per pesanan = `120.000 - 86.100 = 33.900`, atau `28,25%`.
- Pesanan yang diharapkan = `1 + 0,30 x 2 = 1,60`.
- CLV = `1,60 x 33.900 = 54.240`.
- CAC = `4.500.000 / 200 = 22.500`.
- Laba pembeli pertama = `33.900 - 22.500 = 11.400`.
- Nilai bersih per pembeli = `54.240 - 22.500 = 31.740`.
- Rasio CLV/CAC = `54.240 / 22.500 = 2,41`.
- Pesanan balik modal = `ceil(22.500 / 33.900) = 1`.
- Batas CAC = `54.240 / 3 = 18.080`.
- Tingkat ulang minimum = `((3 x 22.500 / 33.900) - 1) / 2 x 100 = 49,56%`.
- Margin kohort = `200 x 54.240 = 10.848.000`.
- Laba kohort = `10.848.000 - 4.500.000 = 6.348.000`.
- Anggaran iklan maksimum = `200 x 18.080 = 3.616.000`.
- Kelebihan anggaran = `4.500.000 - 3.616.000 = 884.000`.

Perhitungan memakai nilai yang belum dibulatkan. Rupiah dibulatkan ke rupiah terdekat untuk
tampilan. Rasio ditampilkan dua desimal. Pesanan balik modal dibulatkan ke atas karena sebagian
pesanan tidak bisa dijual.

## Status

| Status | Syarat | Arti dan tindakan |
|---|---|---|
| Sehat | CLV minimal sama dengan target rasio dikali CAC | Nilai pelanggan menutup biaya akuisisi dengan margin target, jaga CAC dan kualitas produk |
| Tipis | CLV minimal sama dengan CAC, tetapi di bawah target rasio | Iklan belum rugi, tetapi nilai pelanggan belum cukup tebal, tekan CAC atau naikkan pembelian ulang |
| Rugi | CLV di bawah CAC, atau margin per pesanan nol atau negatif | Setiap pembeli baru merugikan, perbaiki harga, HPP, atau biaya akuisisi lebih dulu |

Status `Sehat` juga dipakai saat belanja iklan nol dan CLV positif, karena tidak ada biaya
akuisisi yang perlu ditutup. Jika CLV negatif, status tetap `Rugi`.

Ambang pembulatan `0,000000001` rupiah dipakai untuk menghindari kesalahan angka desimal. Nilai
nol dianggap bukan rugi.

## Skenario tingkat pembelian ulang

Tabel selalu memuat tingkat ulang 10, 20, 30, 40, 50, dan 60 persen. Jika
`--tingkat-ulang-persen` memakai angka lain, angka itu ditambahkan dan urutannya dirapikan.
Tanda bintang menandai tingkat ulang saat ini. Setiap baris hanya mengubah tingkat ulang.
Harga, margin, pesanan ulang per pembeli, CAC, dan target rasio tetap sama.

Kolom `Pesanan/pembeli` memakai `1 + tingkat ulang x pesanan ulang`. Kolom `Omzet/pembeli`
adalah omzet kotor sebelum potongan platform. Kolom `CLV` adalah margin per pesanan dikali
pesanan yang diharapkan. Kolom `Rasio` adalah CLV dibagi CAC, dan `Tanpa CAC` muncul jika
belanja iklan nol.

## Asumsi

- Satu pembeli baru dianggap selalu menyelesaikan satu pesanan pertama. Pembeli yang membatalkan
  pesanan pertama tidak dimodelkan terpisah.
- Tingkat pembelian ulang adalah bagian pembeli baru yang membuat minimal satu pesanan lagi
  dalam periode pengamatan yang sama, misalnya 12 bulan. Pesanan ulang adalah rata-rata pesanan
  tambahan per pembeli yang kembali. Kedua angka harus diukur pada periode yang sama.
- Model tidak menghitung waktu pembelian ulang, penurunan retensi dari bulan ke bulan, atau
  diskonto nilai uang. Semua pesanan ulang dianggap terjadi dalam horizon yang sama.
- Margin per pesanan adalah kontribusi setelah biaya platform, HPP, ongkir, dan kemasan, tetapi
  belum dikurangi biaya tetap bulanan seperti sewa, gaji, dan langganan tools. CLV bukan laba
  bersih toko.
- CAC hanya berasal dari belanja iklan dibagi pembeli baru. Komisi afiliasi, biaya sampel,
  biaya konten, dan biaya akuisisi lain tidak termasuk. Untuk komisi afiliasi, pakai
  [Kalkulator Komisi Afiliasi](../79-kalkulator-komisi-afiliasi/).
- Jumlah pembeli baru per bulan adalah input, bukan hasil ramalan. Jika iklan juga mendatangkan
  pembeli lama, pisahkan pembeli baru dari pesanan ulang sebelum menghitung CAC.
- Laba kohort adalah nilai seumur hidup dari pembeli baru satu bulan, bukan laba bulanan tunai.
  Pesanan ulang dari kohort bulan sebelumnya tidak ditambahkan ke angka ini. Karena itu, jangan
  membaca `Laba bersih kohort` sebagai arus kas satu bulan.
- Retur, refund, dan pesanan yang tidak dibayar tidak dimodelkan. Jika retur signifikan, pakai
  margin per pesanan setelah retur atau kurangi tingkat pembelian ulang.
- Pajak, PPN, PPh, bunga pinjaman, dan biaya pencairan tidak termasuk. Jika relevan, masukkan
  dampaknya ke HPP atau ke margin per pesanan.
- Target rasio 3 kali adalah pilihan kebijakan seller, bukan aturan resmi. Angka 2 sampai 4
  sering dipakai sebagai patokan internal. Gunakan target yang sesuai struktur biaya dan
  toleransi risiko toko.
- Belanja iklan dan pembeli baru dianggap dari bulan yang sama. Jika ada jeda atribusi atau
  pembelian lintas bulan, hasilnya hanya perkiraan arah, bukan angka akuntansi.
- Semua angka adalah perkiraan perencanaan dari data penjual, bukan jaminan pembeli akan
  kembali.

## Test

```bash
cd 81-kalkulator-nilai-pelanggan-ulang
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

Test memakai `#[cfg(test)]` dan mencakup 40 kasus: contoh bawaan, margin per pesanan, pesanan
yang diharapkan, CLV, CAC, laba pembeli pertama, nilai bersih, rasio, pesanan balik modal, batas
CAC, tingkat ulang minimum, ekonomi kohort, status Tipis dan Sehat, belanja iklan tinggi yang
membuat Rugi, belanja iklan nol, tingkat ulang nol, pesanan ulang nol, margin negatif, skenario
khusus yang ditambahkan ke tabel, seluruh validasi input, format angka Indonesia, format CSV
dengan titik desimal, output teks, JSON, CSV, parsing flag dengan spasi dan tanda sama dengan,
konflik `--json` dan `--csv`, flag tidak dikenal, nilai yang hilang, serta larangan em dash dan
en dash pada output.

## Struktur

```text
81-kalkulator-nilai-pelanggan-ulang/
├── Cargo.toml
├── src/
│   ├── main.rs      Entry point, pemilihan format output, exit code
│   ├── lib.rs       Modul publik
│   ├── customer.rs  Logika murni: validasi, CLV, CAC, batas CAC, skenario tingkat ulang
│   ├── cli.rs       Parsing argumen dan teks bantuan
│   ├── format.rs    Format angka, rupiah, persen, dan desimal CSV
│   └── output.rs    Penulis output teks, JSON, dan CSV
└── README.md
```

## Catatan

Ukur tingkat pembelian ulang dari data nyata, bukan dari perasaan. Ekspor pesanan marketplace
biasanya memuat ID pembeli, tanggal, dan status. Hitung pembeli baru per bulan, lalu hitung
berapa di antaranya yang muncul lagi dalam 6 sampai 12 bulan. Jika ID pembeli tidak tersedia,
pakai nomor telepon atau alamat pengiriman yang sudah dinormalisasi, dengan hati-hati terhadap
duplikasi dan privasi data.

Pisahkan analisis per kelompok produk. Produk sekali beli, seperti perlengkapan acara, punya
tingkat ulang rendah. Produk habis pakai, seperti skincare atau kopi, punya tingkat ulang
tinggi. Satu angka toko mencampur keduanya dan menghasilkan keputusan yang salah untuk
kampanye masing-masing.

Jangan memakai laba pesanan pertama sebagai satu-satunya dasar keputusan iklan. Jika margin
pesanan pertama tipis, program iklan masih bisa sehat karena pembelian ulang. Sebaliknya,
laba pesanan pertama yang besar bisa menutupi CLV yang rendah dan membuat seller terlalu berani
menaikkan CAC.

Periksa juga arus kas. CLV adalah nilai seumur hidup, sedangkan iklan dibayar di muka. Jika CAC
tinggi dan pembelian ulang baru terjadi beberapa bulan kemudian, toko bisa kehabisan kas
sebelum CLV terwujud. Untuk sisi ini, pakai
[Kalkulator Modal Kerja Pencairan](../69-kalkulator-modal-kerja-pencairan/).

Perbarui angka setiap bulan. Harga, HPP, tarif platform, biaya iklan, dan perilaku pembeli
berubah. Nilai pelanggan yang dihitung dari data tahun lalu hanya berlaku untuk kondisi tahun
lalu.

## Lisensi

MIT, mengikuti lisensi repository.
