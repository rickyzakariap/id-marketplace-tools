# Kalkulator Titik Impas Toko

CLI untuk menghitung berapa pesanan yang harus masuk setiap bulan dan setiap hari agar biaya
tetap toko tertutup, plus berapa pesanan tambahan yang dibutuhkan untuk mencapai target laba.
Tool ini memisahkan biaya tetap bulanan (sewa, gaji tim, internet, langganan tools) dari biaya
variabel per pesanan (HPP, biaya platform, iklan, ongkir, kemasan), lalu memakai kontribusi per
pesanan untuk menghitung titik impas.

Berbeda dari [Biaya Total Marketplace](../36-biaya-total-marketplace/) yang menghitung biaya
satu produk, tool ini fokus pada biaya tetap bulanan dan target volume. Berbeda juga dari
[Kalkulator Kapasitas Packing](../78-kalkulator-kapasitas-packing/) yang menghitung tenaga
packing, dari [Kalkulator Biaya Gudang](../70-kalkulator-biaya-gudang/) yang menghitung biaya
gudang bulanan, serta dari [Kalkulator Titik Pesan Ulang](../74-kalkulator-titik-pesan-ulang/)
yang mengurus stok. Pertanyaannya di sini sederhana: berapa pesanan per hari supaya toko tidak
rugi dan target laba tercapai.

## Masalah yang dipecahkan

Seller sering menambah karyawan, menyewa tempat, atau berlangganan tools sebelum tahu berapa
pesanan yang harus masuk untuk menutup biaya baru itu. Omzet terlihat naik, tetapi uang di rekening
tidak bertambah. Penyebabnya biasanya beberapa angka yang tidak pernah dihitung bersamaan:

- Biaya tetap bulanan dibayar di muka, sedangkan penjualan datang tidak merata.
- Biaya platform dan iklan dipotong dari harga jual, bukan dari laba.
- HPP, ongkir, dan kemasan dihitung, tetapi sewa dan gaji tim tidak dimasukkan ke keputusan harga.
- Target laba hanya berupa harapan, tanpa jumlah pesanan yang jelas.
- Seller tidak tahu berapa pesanan per hari yang harus masuk agar target masuk akal.
- Kenaikan biaya tetap tidak pernah diterjemahkan menjadi tambahan volume.
- Menambah staf atau gudang dianggap perlu karena "ramai", bukan karena angka.

Tool ini menjawab pertanyaan praktis:

- Berapa kontribusi bersih dari satu pesanan setelah semua biaya variabel?
- Berapa pesanan per bulan dan per hari agar biaya tetap tertutup?
- Berapa pesanan yang dibutuhkan untuk mencapai target laba bulanan?
- Pada volume saat ini, toko untung, tipis, atau rugi?
- Berapa pesanan tambahan yang kurang untuk impas dan untuk target?
- Berapa harga rata-rata minimum agar target tercapai tanpa menambah volume?
- Berapa biaya tetap maksimum yang masih aman pada volume saat ini?
- Bagaimana laba berubah pada volume 50, 100, 150, 200, 250, dan 300 pesanan?

## Cara run

Butuh Rust 1.75 atau lebih baru. Tidak ada dependency dari crates.io.

```bash
cd 80-kalkulator-titik-impas-toko
cargo build --release
```

Build menghasilkan binary di `target/release/kalkulator-titik-impas-toko`. Jalankan langsung
dengan `cargo run`, atau pakai binary hasil build:

```bash
./target/release/kalkulator-titik-impas-toko
```

## Contoh perintah

Pakai contoh bawaan, yaitu biaya tetap Rp 5.500.000 per bulan, harga jual rata-rata Rp 120.000,
dan 150 pesanan per bulan:

```bash
cargo run --quiet
```

Uji volume 250 pesanan per bulan:

```bash
cargo run --quiet -- --pesanan-bulanan 250
```

Ubah biaya tetap dan target laba:

```bash
cargo run --quiet -- --sewa 2500000 --gaji-tim 5000000 --target-laba 15000000
```

Ubah harga, HPP, dan biaya variabel:

```bash
cargo run --quiet -- --harga-jual 150000 --hpp 80000 --biaya-platform-persen 9 \
  --biaya-iklan-persen 6 --ongkir-seller 10000 --kemasan 2000
```

Keluarkan JSON untuk diproses skrip lain:

```bash
cargo run --quiet -- --json
```

Keluarkan CSV untuk spreadsheet:

```bash
cargo run --quiet -- --csv > titik-impas.csv
```

Lihat semua opsi:

```bash
cargo run --quiet -- --help
```

## Contoh output

Output teks dengan data bawaan:

```text
Kalkulator Titik Impas Toko
===========================

Input biaya tetap bulanan:
Sewa tempat                         : Rp 1.500.000
Gaji tim                            : Rp 3.000.000
Internet, listrik, dan air          : Rp 500.000
Langganan tools                     : Rp 300.000
Biaya tetap lain                    : Rp 200.000
Total biaya tetap                   : Rp 5.500.000

Input penjualan:
Harga jual rata-rata                : Rp 120.000
HPP rata-rata                       : Rp 65.000
Biaya platform                      : 8,00%
Biaya iklan                         : 5,00%
Ongkir ditanggung seller            : Rp 8.000
Kemasan per pesanan                 : Rp 1.500
Target laba bulanan                 : Rp 10.000.000
Hari operasional per bulan          : 26 hari
Pesanan saat ini                    : 150 pesanan

Kontribusi per pesanan:
Harga jual                          : Rp 120.000
Biaya platform                      : Rp 9.600
Biaya iklan                         : Rp 6.000
HPP                                 : Rp 65.000
Ongkir                              : Rp 8.000
Kemasan                             : Rp 1.500
Total biaya variabel                : Rp 90.100
Kontribusi per pesanan              : Rp 29.900
Margin kontribusi                   : 24,92%

Titik impas:
Biaya tetap per bulan               : Rp 5.500.000
Pesanan impas                       : 184 pesanan
Omzet impas                         : Rp 22.080.000
Pesanan impas per hari              : 8 pesanan
Pesanan untuk target                : 519 pesanan
Omzet untuk target                  : Rp 62.280.000
Pesanan target per hari             : 20 pesanan

Posisi saat ini:
Pesanan per bulan                   : 150 pesanan
Omzet                               : Rp 18.000.000
Total kontribusi                    : Rp 4.485.000
Laba setelah biaya tetap            : -Rp 1.015.000
Cakupan biaya tetap                 : 81,55%
Status                              : Rugi
Kurang pesanan untuk impas          : 34 pesanan
Kurang pesanan untuk target         : 369 pesanan
Harga minimum untuk target          : Rp 204.407
Biaya tetap maksimum untuk impas    : Rp 4.485.000
Biaya tetap maksimum untuk target   : Tidak tercapai

Skenario volume:
Pesanan/bln  Pesanan/hari            Omzet      Kontribusi              Laba  Status
         50             2     Rp 6.000.000    Rp 1.495.000     -Rp 4.005.000  Rugi
        100             4    Rp 12.000.000    Rp 2.990.000     -Rp 2.510.000  Rugi
      150 *             6    Rp 18.000.000    Rp 4.485.000     -Rp 1.015.000  Rugi
        200             8    Rp 24.000.000    Rp 5.980.000        Rp 480.000  Tipis
        250            10    Rp 30.000.000    Rp 7.475.000      Rp 1.975.000  Tipis
        300            12    Rp 36.000.000    Rp 8.970.000      Rp 3.470.000  Tipis
* = volume saat ini

Rekomendasi:
Dengan 150 pesanan per bulan, toko rugi Rp 1.015.000. Butuh 34 pesanan
tambahan, sekitar 2 per hari operasional, untuk impas. Target laba Rp
10.000.000 baru tercapai pada 519 pesanan per bulan atau sekitar 20 per hari.
Alternatif tanpa menambah volume: harga rata-rata minimal Rp 204.407. Atau
tekan biaya tetap dari Rp 5.500.000 menjadi Rp 4.485.000 atau kurang agar
impas pada volume ini. Komponen biaya tetap terbesar adalah Gaji tim Rp
3.000.000 (54,55% dari total).
```

Contoh JSON dari `cargo run --quiet -- --json`, dipotong setelah satu baris skenario volume:

```json
{
  "config": {
    "rent": 1500000,
    "team": 3000000,
    "utilities": 500000,
    "tools": 300000,
    "other_fixed": 200000,
    "price": 120000,
    "cogs": 65000,
    "platform_pct": 8,
    "ads_pct": 5,
    "seller_shipping": 8000,
    "packaging": 1500,
    "target_profit": 10000000,
    "operating_days": 26,
    "monthly_orders": 150
  },
  "per_order": {
    "price": 120000,
    "cogs": 65000,
    "platform_fee": 9600,
    "ads_cost": 6000,
    "shipping": 8000,
    "packaging": 1500,
    "total_variable": 90100,
    "contribution": 29900,
    "contribution_margin_pct": 24.916667
  },
  "breakeven": {
    "fixed_cost": 5500000,
    "break_even_orders": 184,
    "break_even_revenue": 22080000,
    "break_even_per_day": 8,
    "target_orders": 519,
    "target_revenue": 62280000,
    "target_per_day": 20
  },
  "current": {
    "monthly_orders": 150,
    "revenue": 18000000,
    "contribution_total": 4485000,
    "fixed_cost": 5500000,
    "profit": -1015000,
    "coverage_pct": 81.545455,
    "status": "Rugi",
    "orders_to_break_even": 34,
    "orders_to_target": 369,
    "required_price": 204407,
    "max_fixed_for_target": null,
    "max_fixed_for_break_even": 4485000
  },
  "volume_ladder": [
    {
      "orders": 50,
      "per_day": 2,
      "revenue": 6000000,
      "contribution": 1495000,
      "profit": -4005000,
      "status": "Rugi",
      "is_active": false
    }
  ],
  "recommendation": "Dengan 150 pesanan per bulan, toko rugi Rp 1.015.000. Butuh 34 pesanan tambahan, sekitar 2 per hari operasional, untuk impas. Target laba Rp 10.000.000 baru tercapai pada 519 pesanan per bulan atau sekitar 20 per hari. Alternatif tanpa menambah volume: harga rata-rata minimal Rp 204.407. Atau tekan biaya tetap dari Rp 5.500.000 menjadi Rp 4.485.000 atau kurang agar impas pada volume ini. Komponen biaya tetap terbesar adalah Gaji tim Rp 3.000.000 (54,55% dari total)."
}
```

Output sebenarnya memuat enam baris skenario volume pada contoh ini, yaitu 50, 100, 150, 200,
250, dan 300 pesanan. Jika `--pesanan-bulanan` memakai angka di luar daftar itu, angka tersebut
ditambahkan sehingga jumlahnya menjadi tujuh. Nilai `null` muncul pada target yang tidak tercapai.

Contoh CSV dari `cargo run --quiet -- --csv`:

```csv
jenis,pesanan_bulanan,pesanan_per_hari,omzet,kontribusi,laba,status
ringkasan,150,6,18000000,4485000,-1015000,Rugi
volume,50,2,6000000,1495000,-4005000,Rugi
volume,100,4,12000000,2990000,-2510000,Rugi
volume,150,6,18000000,4485000,-1015000,Rugi
volume,200,8,24000000,5980000,480000,Tipis
volume,250,10,30000000,7475000,1975000,Tipis
volume,300,12,36000000,8970000,3470000,Tipis
```

CSV memakai titik sebagai desimal, tanpa pemisah ribuan, dan tanpa format rupiah. Baris
`ringkasan` memakai volume saat ini, sedangkan baris `volume` memakai skenario volume. Omzet pada
CSV adalah omzet kotor sebelum potongan platform, sama seperti di output teks.

## Format input

Semua input lewat flag. Angka desimal memakai titik, misalnya `7.5`, bukan `7,5`. Angka rupiah
memakai bilangan bulat tanpa titik, misalnya `1500000`. Setiap flag bisa ditulis sebagai
`--flag nilai` atau `--flag=nilai`.

| Flag | Default | Arti |
|---|---|---|
| `--sewa` | `1500000` | Sewa tempat per bulan, 0 sampai 1.000.000.000 |
| `--gaji-tim` | `3000000` | Gaji tim per bulan, 0 sampai 1.000.000.000 |
| `--internet-listrik` | `500000` | Internet, listrik, dan air per bulan, 0 sampai 1.000.000.000 |
| `--langganan-tools` | `300000` | Langganan tools per bulan, 0 sampai 1.000.000.000 |
| `--biaya-tetap-lain` | `200000` | Biaya tetap lain per bulan, 0 sampai 1.000.000.000 |
| `--harga-jual` | `120000` | Harga jual rata-rata per pesanan, 1 sampai 1.000.000.000 |
| `--hpp` | `65000` | HPP rata-rata per pesanan, 0 sampai 1.000.000.000 |
| `--biaya-platform-persen` | `8` | Biaya platform dalam persen dari harga, 0 sampai 100 |
| `--biaya-iklan-persen` | `5` | Biaya iklan dalam persen dari harga, 0 sampai 100 |
| `--ongkir-seller` | `8000` | Ongkir yang ditanggung seller per pesanan, 0 sampai 100.000.000 |
| `--kemasan` | `1500` | Biaya kemasan per pesanan, 0 sampai 100.000.000 |
| `--target-laba` | `10000000` | Target laba bersih per bulan, 0 sampai 1.000.000.000.000 |
| `--hari-operasional` | `26` | Hari operasional per bulan, 1 sampai 31 |
| `--pesanan-bulanan` | `150` | Pesanan aktual per bulan, 1 sampai 10.000.000 |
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
- `d` = biaya iklan dalam persen.
- `O` = ongkir yang ditanggung seller.
- `K` = biaya kemasan per pesanan.
- `F` = total biaya tetap bulanan.
- `T` = target laba bulanan.
- `D` = hari operasional per bulan.
- `V` = pesanan aktual per bulan.

Kontribusi per pesanan:

- Biaya platform = `P x a / 100`.
- Biaya iklan = `P x d / 100`.
- Total biaya variabel = `H + biaya platform + biaya iklan + O + K`.
- Kontribusi per pesanan `C` = `P - total biaya variabel`.
- Margin kontribusi = `C / P x 100`.

Titik impas dan target:

- Pesanan impas = `ceil(F / C)`.
- Omzet impas = `pesanan impas x P`.
- Pesanan impas per hari = `ceil(pesanan impas / D)`.
- Pesanan untuk target = `ceil((F + T) / C)`.
- Omzet untuk target = `pesanan untuk target x P`.
- Pesanan target per hari = `ceil(pesanan untuk target / D)`.

Posisi saat ini:

- Omzet = `V x P`.
- Total kontribusi = `V x C`.
- Laba setelah biaya tetap = `total kontribusi - F`.
- Cakupan biaya tetap = `total kontribusi / F x 100`.
- Kurang pesanan untuk impas = `max(0, pesanan impas - V)`.
- Kurang pesanan untuk target = `max(0, pesanan untuk target - V)`.
- Biaya tetap maksimum untuk impas = `total kontribusi`.
- Biaya tetap maksimum untuk target = `total kontribusi - T`.
- Harga minimum untuk target =
  `(T + F) / V + H + O + K`, lalu dibagi `1 - (a + d) / 100`, dibulatkan ke atas ke rupiah penuh.

Contoh bawaan:

- Biaya tetap = `1.500.000 + 3.000.000 + 500.000 + 300.000 + 200.000 = 5.500.000`.
- Biaya platform = `120.000 x 8 / 100 = 9.600`.
- Biaya iklan = `120.000 x 5 / 100 = 6.000`.
- Total biaya variabel = `65.000 + 9.600 + 6.000 + 8.000 + 1.500 = 90.100`.
- Kontribusi = `120.000 - 90.100 = 29.900`.
- Margin kontribusi = `29.900 / 120.000 x 100 = 24,92%`.
- Pesanan impas = `ceil(5.500.000 / 29.900) = ceil(183,95) = 184`.
- Omzet impas = `184 x 120.000 = 22.080.000`.
- Pesanan impas per hari = `ceil(184 / 26) = ceil(7,08) = 8`.
- Pesanan untuk target = `ceil(15.500.000 / 29.900) = ceil(518,39) = 519`.
- Pesanan target per hari = `ceil(519 / 26) = ceil(19,96) = 20`.
- Total kontribusi saat ini = `150 x 29.900 = 4.485.000`.
- Laba = `4.485.000 - 5.500.000 = -1.015.000`.
- Cakupan biaya tetap = `4.485.000 / 5.500.000 x 100 = 81,55%`.
- Harga minimum untuk target = `103.333,33 + 74.500 = 177.833,33`, dibagi `0,87`, menjadi
  `204.406,13`, lalu dibulatkan ke atas menjadi `Rp 204.407`.

Perhitungan memakai nilai yang belum dibulatkan. Rupiah dibulatkan ke rupiah terdekat untuk
tampilan. Pesanan impas, pesanan target, dan per hari dibulatkan ke atas supaya target tidak
dilebih-lebihkan.

## Status

| Status | Syarat | Arti dan tindakan |
|---|---|---|
| Tercapai | Laba lebih besar atau sama dengan target laba, dan laba tidak negatif | Target bulan ini tercapai, jaga volume dan biaya tetap |
| Tipis | Laba nol atau positif, tetapi di bawah target laba | Toko belum rugi, tetapi target belum tercapai, tambah volume atau perbaiki margin |
| Rugi | Laba negatif | Biaya tetap belum tertutup, tambah pesanan atau tekan biaya |

Jika kontribusi per pesanan nol atau negatif, titik impas tidak bisa dicapai dengan menambah
volume. Tool menandai pesanan impas, omzet impas, dan pesanan target sebagai `Tidak tercapai`,
lalu menyarankan kenaikan harga atau penurunan biaya.

Status dihitung dengan ambang `0,000000001` rupiah untuk menghindari kesalahan pembulatan angka
desimal. Nilai nol dianggap bukan rugi.

## Skenario volume

Tabel selalu memuat 50, 100, 150, 200, 250, dan 300 pesanan per bulan. Jika `--pesanan-bulanan`
memakai angka lain, angka itu ditambahkan dan urutannya dirapikan. Tanda bintang menandai volume
saat ini. Setiap baris hanya mengubah jumlah pesanan. Harga, biaya variabel, biaya tetap, dan
target laba tetap sama.

Kolom `Pesanan/hari` memakai `ceil(pesanan / hari operasional)`, sehingga angka harian adalah
batas bawah yang aman, bukan rata-rata. Kolom `Omzet` adalah omzet kotor sebelum potongan
platform. Kolom `Kontribusi` sudah memperhitungkan biaya platform, iklan, HPP, ongkir, dan
kemasan. Kolom `Laba` adalah kontribusi dikurangi biaya tetap.

## Asumsi

- Semua angka dalam rupiah dan belum termasuk PPN, PPh, atau pajak lain. Jika seller memungut
  PPN atau dikenakan PPh, masukkan dampaknya ke biaya tetap atau ke HPP agar hasilnya realistis.
- Biaya tetap dianggap sama setiap bulan dan tidak berubah mengikuti jumlah pesanan. Biaya
  lembur, bonus tim, dan biaya tambahan saat ramai tidak termasuk.
- Biaya platform dan iklan dihitung sebagai persentase dari harga jual, bukan dari laba. Jika
  biaya iklan dipakai sebagai anggaran bulanan tetap, masukkan anggaran itu ke biaya tetap dan
  isi `--biaya-iklan-persen 0`.
- Persentase biaya platform dan iklan adalah input, bukan tarif resmi. Nilai bawaan hanyalah
  contoh untuk mencoba tool. Ambil angka sebenarnya dari pusat seller, laporan iklan, dan
  settlement masing-masing platform.
- Harga jual, HPP, dan biaya variabel adalah rata-rata tertimbang dari seluruh produk. Jika
  produk punya margin yang sangat berbeda, jalankan tool per kelompok produk atau per toko.
- Kontribusi per pesanan dihitung untuk pesanan yang selesai. Retur, pembatalan, dan refund belum
  dimodelkan terpisah. Jika tingkat retur signifikan, pakai harga jual bersih dan HPP rata-rata
  setelah retur, atau masukkan kerugian retur ke biaya tetap.
- Target laba adalah laba setelah semua biaya variabel dan biaya tetap, sebelum pajak. Tool ini
  tidak menghitung bunga pinjaman, cicilan, atau biaya modal.
- Hari operasional adalah hari toko memproses pesanan, bukan hari kalender. Volume per hari
  dibulatkan ke atas, sehingga total hari operasional bisa sedikit melebihi jumlah pesanan.
- Omzet yang ditampilkan adalah omzet kotor sebelum potongan platform. Uang yang masuk ke
  rekening lebih kecil dari angka omzet.
- Tool ini tidak meramalkan permintaan. Angka volume adalah asumsi perencanaan dari penjual,
  bukan jaminan pesanan akan datang.
- Tidak ada kurs, biaya transfer, atau biaya pencairan di dalam model.
- Pesanan bulanan minimal 1 karena tool membutuhkan volume pembagi untuk menghitung harga minimum
  pada volume saat ini. Untuk toko yang belum berjualan, pakai 1 dan baca hasilnya sebagai
  perencanaan awal.

## Test

```bash
cd 80-kalkulator-titik-impas-toko
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

Test memakai `#[cfg(test)]` dan mencakup 43 kasus: contoh bawaan, kontribusi per pesanan,
margin kontribusi, titik impas, omzet impas, target impas, target per hari, posisi saat ini,
cakupan biaya tetap, kurang pesanan, harga minimum, biaya tetap maksimum, komponen biaya tetap
terbesar, status pada volume 200 dan 600 pesanan, target nol, biaya tetap nol, kontribusi nol,
kontribusi negatif, hari operasional berbeda, persentase biaya 100 persen, seluruh validasi
input, format angka Indonesia, format CSV dengan titik desimal, output teks, JSON, CSV, parsing
flag dengan spasi dan tanda sama dengan, konflik `--json` dan `--csv`, flag tidak dikenal, nilai
yang hilang, serta larangan em dash dan en dash pada output.

## Struktur

```text
80-kalkulator-titik-impas-toko/
├── Cargo.toml
├── src/
│   ├── main.rs        Entry point, pemilihan format output, exit code
│   ├── lib.rs         Modul publik
│   ├── breakeven.rs   Logika murni: validasi, kontribusi, titik impas, skenario volume
│   ├── cli.rs         Parsing argumen dan teks bantuan
│   ├── format.rs      Format angka, rupiah, persen, dan desimal CSV
│   └── output.rs      Penulis output teks, JSON, dan CSV
└── README.md
```

## Catatan

Hitung biaya tetap dari tagihan nyata 3 sampai 6 bulan terakhir, bukan dari perkiraan. Sewa,
gaji, internet, listrik, langganan tools, dan biaya tetap lain harus masuk semua. Biaya yang
muncul hanya saat ramai, seperti lembur dan sewa gudang tambahan, lebih tepat dimasukkan sebagai
biaya variabel per pesanan atau dihitung sebagai skenario terpisah.

Gunakan kontribusi per pesanan, bukan omzet, untuk mengambil keputusan volume. Omzet besar tidak
berguna jika kontribusi per pesanan tipis. Jika kontribusi sudah positif tetapi titik impas
terlalu tinggi, perbaiki margin lebih dulu: naikkan harga, turunkan HPP, atau kurangi biaya iklan
dan ongkir. Menambah volume di atas model yang tipis hanya memperbesar kerugian.

Bandingkan angka pesanan per hari dengan kapasitas nyata tim. Jika titik impas membutuhkan 40
pesanan per hari tetapi tim hanya sanggup packing 25, masalahnya bukan pemasaran, melainkan
kapasitas atau biaya. Gunakan [Kalkulator Kapasitas Packing](../78-kalkulator-kapasitas-packing/)
untuk memeriksa sisi itu.

Perbarui angka setiap bulan. Biaya tetap naik, tarif platform berubah, dan harga jual bergeser.
Titik impas yang dihitung dari data bulan lalu hanya berlaku untuk kondisi bulan lalu.

## Lisensi

MIT, mengikuti lisensi repository.
