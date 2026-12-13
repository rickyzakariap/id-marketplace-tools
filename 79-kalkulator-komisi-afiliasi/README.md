# Kalkulator Komisi Afiliasi

CLI untuk menghitung laba bersih per pesanan setelah komisi afiliasi, biaya platform, biaya
layanan, HPP, ongkir yang ditanggung seller, kemasan, dan risiko retur. Tool ini juga menghitung
komisi maksimum yang masih memenuhi target margin, harga minimum, HPP maksimum, serta ROI dari
program sampel kreator.

Berbeda dari [Biaya Total Marketplace](../36-biaya-total-marketplace/) yang menjumlahkan semua
komponen biaya untuk satu harga, tool ini fokus pada satu keputusan: berapa komisi afiliasi yang
masih aman dan apakah biaya sampel kreator terbayar. Berbeda juga dari
[Pemeriksa Efisiensi Iklan](../57-pemeriksa-efisiensi-iklan/) yang mengurus iklan berbayar dan
ROAS, serta dari [Kalkulator Biaya Live Selling](../65-kalkulator-biaya-live-selling/) yang
menghitung satu sesi live.

## Masalah yang dipecahkan

Seller sering menaikkan komisi afiliasi untuk menarik kreator tanpa menghitung dampaknya ke laba.
Penjualan naik, tetapi pesanan bisa menjadi tipis atau rugi. Penyebabnya biasanya beberapa angka
yang tidak dihitung bersamaan:

- Komisi afiliasi dipotong dari harga jual, bukan dari laba.
- Biaya platform dan biaya layanan program afiliasi tetap berjalan di atas komisi.
- HPP, kemasan, dan ongkir yang ditanggung seller tidak pernah digabung dengan komisi.
- Retur membuat sebagian pendapatan hilang, sementara barang sudah dikirim dan dibungkus.
- Sampel ke kreator dianggap biaya kecil, padahal jumlahnya bisa puluhan juta per bulan.
- Tidak ada batas komisi yang jelas, sehingga negosiasi dengan kreator berjalan tanpa angka.
- Jumlah pesanan per kreator tidak pernah dibandingkan dengan biaya sampel.

Tool ini menjawab pertanyaan praktis:

- Berapa laba bersih per pesanan pada komisi afiliasi saat ini?
- Berapa komisi maksimum agar target margin tetap tercapai?
- Pada komisi berapa pesanan mulai impas?
- Berapa harga minimum atau HPP maksimum untuk mencapai target margin?
- Berapa laba program sampel kreator dan berapa ROI-nya?
- Berapa pesanan yang harus dihasilkan satu kreator agar sampelnya terbayar?
- Bagaimana laba berubah pada komisi 0, 5, 10, 15, 20, 25, dan 30 persen?

## Cara run

Butuh Rust 1.75 atau lebih baru. Tidak ada dependency dari crates.io.

```bash
cd 79-kalkulator-komisi-afiliasi
cargo build --release
```

Build menghasilkan binary di `target/release/kalkulator-komisi-afiliasi`. Jalankan langsung
dengan `cargo run`, atau pakai binary hasil build:

```bash
./target/release/kalkulator-komisi-afiliasi
```

## Contoh perintah

Pakai contoh bawaan, yaitu harga Rp 150.000, HPP Rp 80.000, komisi afiliasi 10 persen, dan 20
kreator:

```bash
cargo run --quiet
```

Uji komisi 20 persen:

```bash
cargo run --quiet -- --komisi-afiliasi-persen 20
```

Ubah harga, HPP, dan target margin:

```bash
cargo run --quiet -- --harga-jual 200000 --hpp 110000 --target-margin-persen 18
```

Ubah skala program sampel:

```bash
cargo run --quiet -- --kreator 30 --biaya-sampel 120000 --pesanan-per-kreator 10
```

Keluarkan JSON untuk diproses skrip lain:

```bash
cargo run --quiet -- --json
```

Keluarkan CSV untuk spreadsheet:

```bash
cargo run --quiet -- --csv > komisi-afiliasi.csv
```

Lihat semua opsi:

```bash
cargo run --quiet -- --help
```

## Contoh output

Output teks dengan data bawaan:

```text
Kalkulator Komisi Afiliasi
===========================

Input:
Harga jual                        : Rp 150.000
HPP per pesanan                   : Rp 80.000
Biaya platform                    : 8,00%
Komisi afiliasi                   : 10,00%
Biaya layanan afiliasi            : 2,00%
Subsidi ongkir                    : Rp 10.000
Kemasan per pesanan               : Rp 2.000
Tingkat retur                     : 5,00%
Biaya retur per kejadian          : Rp 15.000
Target margin                     : 15,00%
Jumlah kreator                    : 20 orang
Biaya sampel per kreator          : Rp 100.000
Pesanan per kreator               : 15 pesanan

Ekonomi per pesanan:
Pendapatan bersih setelah retur   : Rp 142.500
Biaya platform                    : Rp 11.400
Komisi afiliasi                   : Rp 14.250
Biaya layanan afiliasi            : Rp 2.850
HPP                               : Rp 80.000
Kemasan                           : Rp 2.000
Subsidi ongkir                    : Rp 10.000
Biaya retur diperkirakan          : Rp 750
Total biaya                       : Rp 121.250
Laba bersih per pesanan           : Rp 21.250
Margin terhadap harga jual        : 14,17%
Status                            : Tipis

Batas komisi:
Komisi saat ini                   : 10,00%
Komisi maksimum di target         : 9,12%
Komisi impas                      : 24,91%
Harga minimum di target           : Rp 152.050
HPP maksimum di target            : Rp 78.750

Program kreator:
Jumlah kreator                    : 20 orang
Total pesanan                     : 300 pesanan
Total biaya sampel                : Rp 2.000.000
Laba per kreator                  : Rp 218.750
Laba program                      : Rp 4.375.000
ROI program                       : 218,75%
Biaya sampel per pesanan          : Rp 6.667
Pesanan impas per kreator         : 5 pesanan
Status program                    : Untung

Komisi dan margin:
    Komisi   Komisi/pesanan    Laba/pesanan    Margin  Status   Impas/kreator
     0,00%             Rp 0       Rp 35.500    23,67%  Sehat                3
     5,00%         Rp 7.125       Rp 28.375    18,92%  Sehat                4
  10,00% *        Rp 14.250       Rp 21.250    14,17%  Tipis                5
    15,00%        Rp 21.375       Rp 14.125     9,42%  Tipis                8
    20,00%        Rp 28.500        Rp 7.000     4,67%  Tipis               15
    25,00%        Rp 35.625         -Rp 125    -0,08%  Rugi                 -
    30,00%        Rp 42.750       -Rp 7.250    -4,83%  Rugi                 -
* = komisi yang diuji

Rekomendasi:
Margin 14,17% masih di bawah target 15,00%. Komisi aman maksimum 9,12%,
turunkan komisi 0,88 poin atau naikkan harga ke minimal Rp 152.050. Program 20
kreator menghasilkan laba Rp 4.375.000 (ROI 218,75%). Setiap kreator perlu 5
pesanan untuk menutup biaya sampel.
```

Contoh JSON dari `cargo run --quiet -- --json`, dipotong setelah satu baris tangga komisi:

```json
{
  "config": {
    "price": 150000,
    "cogs": 80000,
    "platform_pct": 8,
    "affiliate_pct": 10,
    "service_pct": 2,
    "seller_shipping": 10000,
    "packaging": 2000,
    "return_pct": 5,
    "return_cost": 15000,
    "target_margin_pct": 15,
    "creators": 20,
    "sample_cost": 100000,
    "orders_per_creator": 15
  },
  "per_order": {
    "net_revenue": 142500,
    "platform_fee": 11400,
    "affiliate_commission": 14250,
    "service_fee": 2850,
    "cogs": 80000,
    "packaging": 2000,
    "shipping": 10000,
    "expected_return_cost": 750,
    "total_cost": 121250,
    "net_profit": 21250,
    "margin_pct": 14.166667,
    "status": "Tipis"
  },
  "limits": {
    "max_at_target_pct": 9.122807,
    "break_even_pct": 24.912281,
    "required_price": 152050,
    "max_cogs": 78750
  },
  "program": {
    "total_orders": 300,
    "sample_total": 2000000,
    "net_per_creator": 218750,
    "profit": 4375000,
    "roi_pct": 218.75,
    "cost_per_order": 6666.666667,
    "break_even_orders_per_creator": 5,
    "status": "Untung"
  },
  "commission_ladder": [
    {
      "rate_pct": 0,
      "commission": 0,
      "net_profit": 35500,
      "margin_pct": 23.666667,
      "status": "Sehat",
      "break_even_orders_per_creator": 3,
      "program_profit": 8650000,
      "is_active": false
    }
  ],
  "recommendation": "Margin 14,17% masih di bawah target 15,00%. Komisi aman maksimum 9,12%, turunkan komisi 0,88 poin atau naikkan harga ke minimal Rp 152.050. Program 20 kreator menghasilkan laba Rp 4.375.000 (ROI 218,75%). Setiap kreator perlu 5 pesanan untuk menutup biaya sampel."
}
```

Output sebenarnya memuat tujuh baris tangga komisi pada contoh ini, yaitu 0, 5, 10, 15, 20, 25,
dan 30 persen. Jika `--komisi-afiliasi-persen` memakai angka di luar daftar itu, angka tersebut
ditambahkan sehingga jumlahnya menjadi delapan. Nilai `null` muncul pada batas yang tidak
tercapai.

Contoh CSV dari `cargo run --quiet -- --csv`:

```csv
jenis,komisi_persen,harga_jual,laba_per_pesanan,margin_persen,status,pesanan_impas_per_kreator,laba_program
ringkasan,10.00,150000,21250,14.17,Tipis,5,4375000
komisi,0.00,150000,35500,23.67,Sehat,3,8650000
komisi,5.00,150000,28375,18.92,Sehat,4,6512500
komisi,10.00,150000,21250,14.17,Tipis,5,4375000
komisi,15.00,150000,14125,9.42,Tipis,8,2237500
komisi,20.00,150000,7000,4.67,Tipis,15,100000
komisi,25.00,150000,-125,-0.08,Rugi,,-2037500
komisi,30.00,150000,-7250,-4.83,Rugi,,-4175000
```

CSV memakai titik sebagai desimal, tanpa pemisah ribuan, dan tanpa format rupiah. Baris
`ringkasan` memakai komisi yang diuji, sedangkan baris `komisi` memakai tangga komisi. Kolom
`pesanan_impas_per_kreator` dikosongkan bila laba per pesanan tidak positif.

## Format input

Semua input lewat flag. Angka desimal memakai titik, misalnya `7.5`, bukan `7,5`. Angka rupiah
memakai bilangan bulat tanpa titik, misalnya `150000`. Setiap flag bisa ditulis sebagai
`--flag nilai` atau `--flag=nilai`.

| Flag | Default | Arti |
|---|---|---|
| `--harga-jual` | `150000` | Harga jual per pesanan, 1 sampai 1.000.000.000 |
| `--hpp` | `80000` | HPP per pesanan, 0 sampai 1.000.000.000 |
| `--biaya-platform-persen` | `8` | Biaya platform dalam persen, 0 sampai 100 |
| `--komisi-afiliasi-persen` | `10` | Komisi afiliasi dalam persen, 0 sampai 100 |
| `--biaya-layanan-persen` | `2` | Biaya layanan program afiliasi dalam persen, 0 sampai 100 |
| `--subsidi-ongkir` | `10000` | Ongkir yang ditanggung seller per pesanan, 0 sampai 100.000.000 |
| `--kemasan` | `2000` | Biaya kemasan per pesanan, 0 sampai 100.000.000 |
| `--retur-persen` | `5` | Tingkat retur dalam persen, 0 sampai 99 |
| `--biaya-retur` | `15000` | Biaya kirim balik dan penanganan per pesanan retur, 0 sampai 100.000.000 |
| `--target-margin-persen` | `15` | Target margin terhadap harga jual, 0 sampai 100 |
| `--kreator` | `20` | Jumlah kreator yang disampel, 1 sampai 100.000 |
| `--biaya-sampel` | `100000` | Biaya satu sampel per kreator, 0 sampai 1.000.000.000 |
| `--pesanan-per-kreator` | `15` | Pesanan yang dihasilkan satu kreator per bulan, 1 sampai 1.000.000 |
| `--json` | `false` | Output JSON |
| `--csv` | `false` | Output CSV |
| `-h`, `--help` | `false` | Tampilkan bantuan |

Pilih salah satu antara `--json` dan `--csv`. Jika keduanya diisi, tool menolak dengan pesan
error. Tanpa flag format, output berupa teks.

Input yang tidak valid ditolak dengan pesan error dan exit code 2. Tool tidak memanggil
jaringan, tidak menyimpan data, dan tidak mengirim data ke mana pun.

## Cara hitung

Notasi:

- `P` = harga jual.
- `H` = HPP per pesanan.
- `a` = biaya platform dalam persen.
- `f` = komisi afiliasi dalam persen.
- `s` = biaya layanan afiliasi dalam persen.
- `O` = ongkir yang ditanggung seller.
- `K` = biaya kemasan.
- `r` = tingkat retur dalam persen.
- `R` = biaya per pesanan retur.
- `T` = target margin dalam persen.
- `C` = jumlah kreator.
- `S` = biaya sampel per kreator.
- `N` = pesanan per kreator per bulan.

Ekonomi per pesanan:

- Tingkat pesanan selesai `q = 1 - r / 100`.
- Pendapatan bersih = `P x q`.
- Biaya platform = `P x q x a / 100`.
- Komisi afiliasi = `P x q x f / 100`.
- Biaya layanan = `P x q x s / 100`.
- Biaya retur yang diperkirakan = `r / 100 x R`.
- Biaya tetap = `H + O + K + biaya retur yang diperkirakan`.
- Laba bersih = pendapatan bersih - biaya platform - komisi - biaya layanan - biaya tetap.
- Margin = `laba bersih / P x 100`.
- Total biaya = pendapatan bersih - laba bersih.

Batas komisi:

- Komisi maksimum di target =
  `100 x (1 - (a + s) / 100 - (biaya tetap + T / 100 x P) / (P x q))`.
- Komisi impas = `100 x (1 - (a + s) / 100 - biaya tetap / (P x q))`.
- Harga minimum =
  `biaya tetap / (q x (1 - (a + s + f) / 100) - T / 100)`, dibulatkan ke atas ke rupiah penuh.
- HPP maksimum =
  `P x q x (1 - (a + s + f) / 100) - T / 100 x P - (K + O + biaya retur)`.

Komisi maksimum, komisi impas, harga minimum, dan HPP maksimum ditampilkan sebagai
`Tidak tercapai` bila hasilnya negatif atau penyebutnya tidak positif. Artinya target margin
tidak bisa dicapai hanya dengan menyesuaikan angka itu.

Program kreator:

- Total pesanan = `C x N`.
- Total biaya sampel = `C x S`.
- Laba per kreator = `N x laba bersih - S`.
- Laba program = `C x N x laba bersih - C x S`.
- ROI program = `laba program / total biaya sampel x 100`.
- Biaya sampel per pesanan = `S / N`.
- Pesanan impas per kreator = `ceil(S / laba bersih)` bila laba bersih lebih dari 0.

Contoh bawaan:

- `q = 1 - 5 / 100 = 0,95`.
- Pendapatan bersih = `150.000 x 0,95 = 142.500`.
- Biaya platform = `142.500 x 8 / 100 = 11.400`.
- Komisi afiliasi = `142.500 x 10 / 100 = 14.250`.
- Biaya layanan = `142.500 x 2 / 100 = 2.850`.
- Biaya retur = `0,05 x 15.000 = 750`.
- Biaya tetap = `80.000 + 10.000 + 2.000 + 750 = 92.750`.
- Laba bersih = `142.500 - 11.400 - 14.250 - 2.850 - 92.750 = 21.250`.
- Margin = `21.250 / 150.000 x 100 = 14,17%`.
- Komisi maksimum di target = `100 x (0,90 - 115.250 / 142.500) = 9,12%`.
- Komisi impas = `100 x (0,90 - 92.750 / 142.500) = 24,91%`.
- Harga minimum = `92.750 / 0,61 = 152.049,18`, dibulatkan ke atas menjadi `Rp 152.050`.
- HPP maksimum = `114.000 - 22.500 - 12.750 = 78.750`.
- Laba program = `20 x 15 x 21.250 - 20 x 100.000 = 4.375.000`.
- ROI program = `4.375.000 / 2.000.000 x 100 = 218,75%`.
- Pesanan impas per kreator = `ceil(100.000 / 21.250) = 5`.

Perhitungan memakai nilai yang belum dibulatkan. Rupiah dibulatkan ke rupiah terdekat untuk
tampilan. Pesanan impas dan harga minimum dibulatkan ke atas supaya target tidak dilebih-lebihkan.

## Status

| Status | Syarat | Arti dan tindakan |
|---|---|---|
| Sehat | Laba bersih lebih dari 0 dan margin lebih besar atau sama dengan target | Komisi masih aman, tetapi tetap pantau retur dan biaya iklan |
| Tipis | Laba bersih lebih dari 0 dan margin di bawah target | Masih untung, tetapi target belum tercapai, kurangi komisi atau naikkan harga |
| Rugi | Laba bersih nol atau negatif | Pesanan tidak menghasilkan laba, turunkan komisi atau perbaiki biaya |

Status program memakai ambang setengah rupiah:

| Status | Syarat |
|---|---|
| Untung | Laba program lebih dari Rp 0,005 |
| Impas | Laba program antara -Rp 0,005 dan Rp 0,005 |
| Rugi | Laba program kurang dari -Rp 0,005 |

## Tangga komisi

Tabel selalu memuat komisi 0, 5, 10, 15, 20, 25, dan 30 persen. Jika
`--komisi-afiliasi-persen` memakai angka lain, angka itu ditambahkan dan urutannya dirapikan.
Tanda bintang menandai komisi yang sedang diuji.

Setiap baris hanya mengubah komisi. Harga, HPP, biaya platform, biaya layanan, retur, dan
program sampel tetap sama. Laba program pada setiap baris memakai jumlah kreator dan pesanan per
kreator yang sama, sehingga baris itu menunjukkan dampak komisi ke seluruh program.

## Asumsi

- Semua angka dalam rupiah dan belum termasuk PPN, PPh, atau pajak lain. Jika seller memungut
  PPN atau dikenakan PPh, tambahkan pajak itu ke HPP atau biaya tetap agar hasilnya realistis.
- Biaya platform, komisi afiliasi, dan biaya layanan hanya dikenakan pada pesanan yang selesai,
  bukan pada pesanan yang diretur. Jika platform tetap memotong biaya pada pesanan retur, laba
  sebenarnya lebih rendah.
- Barang yang diretur dianggap tidak dijual kembali pada periode yang sama, sehingga HPP dan
  kemasan dihitung untuk setiap pesanan yang dikirim. Jika barang kembali dalam kondisi layak
  jual, laba sebenarnya lebih tinggi.
- Biaya retur hanya mencakup ongkir balik dan penanganan. Harga yang dikembalikan ke pembeli
  sudah tercermin pada pendapatan bersih setelah retur.
- Biaya sampel mencakup HPP dan ongkir satu sampel. Jika ada biaya tetap per kreator, biaya
  konten, atau hadiah tambahan, masukkan semuanya ke `--biaya-sampel`.
- Pesanan per kreator adalah asumsi perencanaan, bukan jaminan. Pakai data kampanye sebelumnya
  atau kode kreator bila tersedia.
- Program kreator memakai ekonomi per pesanan yang sama. Biaya iklan, biaya admin, gaji tim,
  dan biaya konten belum termasuk.
- Margin dihitung terhadap harga jual, bukan terhadap pendapatan bersih setelah retur. Dengan
  begitu, margin bisa langsung dibandingkan dengan target yang biasa dipakai seller.
- Persentase biaya platform dan biaya layanan adalah input, bukan tarif resmi. Nilai bawaan
  hanyalah contoh untuk mencoba tool. Ambil angka sebenarnya dari pusat seller atau kontrak
  afiliasi masing-masing platform.
- Tingkat retur 100 persen ditolak karena membuat pendapatan bersih nol dan pembagian tidak
  valid. Untuk kondisi ekstrem, pakai 99 persen dan baca hasilnya sebagai skenario hampir gagal.
- Tool ini tidak memodelkan diskon pembeli, voucher platform, cashback, atau subsidi ongkir dari
  platform. Jika ada, sesuaikan harga jual atau biaya tetap.
- Tidak ada kurs, biaya transfer, atau biaya pencairan di dalam model.

## Test

```bash
cd 79-kalkulator-komisi-afiliasi
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

Test memakai `#[cfg(test)]` dan mencakup 43 kasus: contoh bawaan, ekonomi per pesanan, batas
komisi, harga minimum, HPP maksimum, program kreator, ROI, pesanan impas, komisi nol, retur nol,
target margin nol, rugi karena HPP tinggi, target yang tidak tercapai meski komisi nol, sampel
tanpa biaya, program rugi meski pesanan untung, seluruh validasi input, format angka Indonesia,
format CSV dengan titik desimal, output teks, JSON, CSV, parsing flag dengan spasi dan tanda sama
dengan, konflik `--json` dan `--csv`, flag tidak dikenal, nilai yang hilang, dan larangan em dash
serta en dash pada output.

## Struktur

```text
79-kalkulator-komisi-afiliasi/
├── Cargo.toml
├── src/
│   ├── main.rs        Entry point, pemilihan format output, exit code
│   ├── lib.rs         Modul publik
│   ├── affiliate.rs   Logika murni: validasi, laba, batas komisi, program kreator
│   ├── cli.rs         Parsing argumen dan teks bantuan
│   ├── format.rs      Format angka, rupiah, persen, dan desimal CSV
│   └── output.rs      Penulis output teks, JSON, dan CSV
└── README.md
```

## Catatan

Ambil angka biaya platform dan biaya layanan dari pusat seller, bukan dari ingatan. Tarif bisa
berbeda menurut kategori, status toko, metode pembayaran, dan jenis program afiliasi. Setelah
angka itu masuk, baru bandingkan komisi dengan batas aman.

Hitung tingkat retur dari data 30 sampai 90 hari terakhir, bukan dari perasaan. Pisahkan retur
karena barang rusak, salah kirim, dan pembeli berubah pikiran karena biaya penanganannya bisa
berbeda. Jika biaya retur berbeda per alasan, pakai rata-rata tertimbang atau jalankan tool
beberapa kali.

Untuk program sampel, catat pesanan dari setiap kreator memakai kode atau tautan yang bisa
dilacak. Bandingkan pesanan impas per kreator dengan hasil nyata setelah satu bulan. Kreator yang
tidak mencapai titik impas dua bulan berturut-turut sebaiknya dievaluasi, bukan ditambah sampelnya.

Komisi yang lebih tinggi bisa menaikkan minat kreator, tetapi juga menurunkan margin. Gunakan
batas komisi sebagai titik negosiasi, bukan angka mati. Jika kreator meminta komisi di atas batas,
naikkan harga, kurangi biaya kirim, atau pilih produk dengan HPP lebih rendah terlebih dahulu.

## Lisensi

MIT, mengikuti lisensi repository.
