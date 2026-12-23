# Kalkulator Dampak Kenaikan HPP

CLI untuk menghitung dampak kenaikan HPP atau biaya operasional per pesanan terhadap margin
dan laba bulanan seller marketplace. Tool ini membandingkan ekonomi sebelum dan sesudah
kenaikan biaya, menghitung harga jual baru untuk berbagai porsi penyerapan, menentukan harga
impas, harga untuk menjaga margin rupiah atau persen, harga target margin, dan batas kenaikan
biaya yang masih bisa ditanggung sebelum rugi.

Berbeda dari [Kalkulator HPP Produksi](../66-kalkulator-hpp-produksi/) yang menyusun HPP dari
resep dan tenaga kerja, tool ini mulai dari HPP yang sudah diketahui lalu menghitung dampak
kenaikannya. Berbeda juga dari [Pemeriksa Margin Varian](../77-pemeriksa-margin-varian/) yang
mengaudit margin per varian, dari [Kalkulator Harga Grosir](../62-kalkulator-harga-grosir/)
yang menyusun harga bertingkat, dan dari [Kalkulator Kerugian Salah Harga](../84-kalkulator-kerugian-salah-harga/)
yang menghitung insiden harga terpasang terlalu rendah. Fokus tool ini adalah keputusan ketika
pemasok, bahan baku, kemasan, atau ongkir menaikkan biaya: serap, teruskan ke harga, atau
bagi keduanya.

## Masalah yang dipecahkan

Kenaikan HPP sering datang tanpa hitungan yang jelas. Pemasok mengirim pesan singkat bahwa
harga naik 15 atau 25 persen, atau ongkir dan kemasan naik beberapa ratus rupiah. Seller
langsung mengubah angka HPP di spreadsheet tanpa menghitung apakah harga jual masih menutup
biaya, berapa laba bulanan yang hilang, dan berapa kenaikan harga yang wajar.

Yang sering tidak dihitung:

- Biaya platform ikut naik ketika harga jual dinaikkan karena dihitung dari persen harga.
- Margin per pesanan bisa turun ke bawah target walaupun tetap positif.
- Kenaikan harga Rp 10.000 belum tentu menutup kenaikan biaya Rp 10.000 karena ada potongan
  platform dari harga baru.
- Laba bulanan yang hilang terasa lebih besar daripada kenaikan per pesanan karena dikali
  jumlah pesanan.
- Harga impas baru sering lebih tinggi dari perkiraan.
- Batas kenaikan biaya yang masih bisa diserap tidak diketahui.
- Keputusan menyerap penuh atau meneruskan penuh diambil tanpa membandingkan keduanya.

Tool ini menjawab pertanyaan praktis:

- Berapa margin per pesanan sebelum kenaikan?
- Berapa total kenaikan biaya per pesanan dan per bulan?
- Jika sebagian kenaikan diserap, berapa harga jual baru dan margin barunya?
- Apakah margin baru masih di atas target?
- Berapa harga impas setelah biaya naik?
- Berapa harga untuk menjaga margin rupiah yang sama?
- Berapa harga untuk menjaga persentase margin yang sama?
- Berapa harga untuk mencapai target margin?
- Berapa laba bulanan yang hilang?
- Bagaimana hasilnya jika seller menyerap 0 sampai 100 persen kenaikan?

## Cara run

Butuh Rust 1.75 atau lebih baru. Tidak ada dependency dari crates.io.

```bash
cd 95-kalkulator-dampak-kenaikan-hpp
cargo build --release
```

Build menghasilkan binary di `target/release/kalkulator-dampak-kenaikan-hpp`. Jalankan langsung
dengan `cargo run`, atau pakai binary hasil build:

```bash
./target/release/kalkulator-dampak-kenaikan-hpp
```

## Contoh perintah

Pakai contoh bawaan: harga jual Rp 149.000, HPP Rp 82.000, biaya platform 8 persen, subsidi
ongkir Rp 6.000, kemasan Rp 1.800, biaya proses Rp 2.000, iklan Rp 5.000 per pesanan, 300
pesanan per bulan, HPP naik 25 persen, seller menyerap 50 persen kenaikan, dan target margin
15 persen.

```bash
cargo run --quiet
```

Uji kenaikan yang lebih besar dan seller menyerap seluruhnya:

```bash
cargo run --quiet -- --kenaikan-hpp-persen 40 --serap-persen 100
```

Teruskan seluruh kenaikan ke harga:

```bash
cargo run --quiet -- --serap-persen 0
```

Masukkan kenaikan biaya kemasan atau ongkir sebagai biaya lain:

```bash
cargo run --quiet -- --kenaikan-biaya-lain 2500 --target-margin-persen 20
```

Ubah struktur biaya dan jumlah pesanan:

```bash
cargo run --quiet -- --harga-jual 175000 --hpp 90000 --iklan-per-pesanan 8000 \
  --pesanan-bulan 450
```

Keluarkan JSON untuk diproses skrip lain:

```bash
cargo run --quiet -- --json
```

Keluarkan CSV untuk spreadsheet:

```bash
cargo run --quiet -- --csv > dampak-kenaikan-hpp.csv
```

Lihat semua opsi:

```bash
cargo run --quiet -- --help
```

## Contoh output

Output teks dengan data bawaan:

```text
Kalkulator Dampak Kenaikan HPP
================================

Input:
Harga jual per pesanan                : Rp 149.000
HPP per pesanan                       : Rp 82.000
Biaya platform                        : 8,00% dari harga jual
Subsidi ongkir per pesanan            : Rp 6.000
Kemasan per pesanan                   : Rp 1.800
Biaya proses per pesanan              : Rp 2.000
Iklan per pesanan                     : Rp 5.000
Pesanan per bulan                     : 300 pesanan
Kenaikan HPP                          : 25,00%
Kenaikan biaya lain                   : Rp 0
Porsi kenaikan diserap                : 50,00%
Target margin bersih                  : 15,00%

Ekonomi sebelum kenaikan:
Biaya platform                        : Rp 11.920
Biaya lain per pesanan                : Rp 14.800
Biaya tetap per pesanan               : Rp 96.800
Total biaya per pesanan               : Rp 108.720
Margin per pesanan                    : Rp 40.280
Margin per pesanan (%)                : 27,03%
Laba bulanan sebelum kenaikan         : Rp 12.084.000

Dampak kenaikan biaya:
Kenaikan HPP per pesanan              : Rp 20.500
Total kenaikan per pesanan            : Rp 20.500
Kenaikan terhadap biaya tetap         : 21,18%
Biaya tetap baru per pesanan          : Rp 117.300
Kenaikan biaya per bulan              : Rp 6.150.000

Rencana penyesuaian:
Harga jual baru                       : Rp 160.200
Kenaikan harga                        : Rp 11.200
Kenaikan harga (%)                    : 7,52%
Margin per pesanan                    : Rp 30.084
Margin per pesanan (%)                : 18,78%
Laba bulanan baru                     : Rp 9.025.200
Perubahan laba bulanan                : -Rp 3.058.800
Status                                : Aman

Target harga:
Harga impas biaya baru                : Rp 127.500
Harga jaga margin rupiah              : Rp 171.283
Harga jaga margin persen              : Rp 180.555
Harga target margin                   : Rp 152.400
Batas kenaikan biaya sebelum rugi     : Rp 40.280
Batas kenaikan (% biaya tetap)        : 41,61%

Skenario penyerapan kenaikan:
 Diserap    Harga baru      Kenaikan  Margin/pesanan   Margin %    Laba bulanan  Status
   0,00%    Rp 171.300     Rp 22.300       Rp 40.296     23,52%   Rp 12.088.800  Aman
  25,00%    Rp 165.800     Rp 16.800       Rp 35.236     21,25%   Rp 10.570.800  Aman
50,00% *    Rp 160.200     Rp 11.200       Rp 30.084     18,78%    Rp 9.025.200  Aman
  75,00%    Rp 154.600      Rp 5.600       Rp 24.932     16,13%    Rp 7.479.600  Aman
 100,00%    Rp 149.000          Rp 0       Rp 19.780     13,28%    Rp 5.934.000  Margin tipis
* = porsi diserap yang sedang dipakai

Rekomendasi:
Status Aman. Harga naik Rp 11.200 menjadi Rp 160.200 setelah menyerap 50,00%
dari kenaikan. Margin per pesanan Rp 30.084 (18,78%), di atas target 15,00%.
Laba bulanan Rp 9.025.200 setelah kenaikan biaya bulanan Rp 6.150.000.
Harga impas biaya baru Rp 127.500.
```

Pada contoh bawaan, kenaikan HPP 25 persen menambah biaya Rp 20.500 per pesanan atau
Rp 6.150.000 per bulan. Jika seller menyerap seluruhnya, margin turun dari 27,03 persen ke
13,28 persen dan status berubah menjadi Margin tipis. Dengan menyerap 50 persen, harga naik
Rp 11.200 menjadi Rp 160.200 dan margin menjadi 18,78 persen. Laba bulanan tetap turun
Rp 3.058.800 karena setengah kenaikan masih ditanggung seller.

Contoh JSON dari `cargo run --quiet -- --json`, dipotong pada bagian skenario:

```json
{
  "config": {
    "price": 149000,
    "cogs": 82000,
    "platform_pct": 8,
    "shipping_subsidy": 6000,
    "packaging": 1800,
    "processing": 2000,
    "ads_per_order": 5000,
    "orders_per_month": 300,
    "cogs_increase_pct": 25,
    "extra_cost_increase": 0,
    "absorb_pct": 50,
    "target_margin_pct": 15
  },
  "before": {
    "fee": 11920,
    "other_cost": 14800,
    "fixed_cost": 96800,
    "total_cost": 108720,
    "margin": 40280,
    "margin_pct": 27.033557,
    "monthly_profit": 12084000
  },
  "increase": {
    "cogs_increase": 20500,
    "total_increase": 20500,
    "pct_of_fixed_cost": 21.177686,
    "new_fixed_cost": 117300,
    "monthly_increase": 6150000
  },
  "plan": {
    "absorb_pct": 50,
    "price_increase": 11200,
    "new_price": 160200,
    "margin_per_order": 30084,
    "margin_pct": 18.779026,
    "monthly_profit": 9025200,
    "monthly_profit_change": -3058800
  },
  "targets": {
    "break_even_price": 127500,
    "price_keep_margin_rp": 171282.608696,
    "price_keep_margin_pct": 180554.752066,
    "target_margin_price": 152400,
    "max_cost_increase": 40280,
    "max_cost_increase_pct": 41.61157
  },
  "verdict": "Aman",
  "scenarios": [
    {
      "absorb_pct": 0,
      "price_increase": 22300,
      "new_price": 171300,
      "margin_per_order": 40296,
      "margin_pct": 23.523643,
      "monthly_profit": 12088800,
      "is_actual": false,
      "status": "Aman"
    }
  ],
  "recommendation": "Status Aman. Harga naik Rp 11.200 menjadi Rp 160.200 setelah menyerap 50,00% dari kenaikan. Margin per pesanan Rp 30.084 (18,78%), di atas target 15,00%. Laba bulanan Rp 9.025.200 setelah kenaikan biaya bulanan Rp 6.150.000. Harga impas biaya baru Rp 127.500."
}
```

Output sebenarnya memuat lima baris skenario, yaitu porsi diserap 0 sampai 100 persen.
Nilai `null` muncul pada `targets.price_keep_margin_pct` jika biaya tetap sebelum kenaikan
nol, sehingga harga untuk menjaga persentase margin tidak bisa dihitung.

Contoh CSV dari `cargo run --quiet -- --csv`:

```csv
jenis,harga,kenaikan_harga,diserap_persen,margin_per_pesanan,margin_persen,laba_bulanan,status
sebelum,149000,0,,40280,27.03,12084000,Sebelum kenaikan
aktual,160200,11200,50.00,30084,18.78,9025200,Aman
target_margin,152400,3400,,22908,15.03,6872400,Target margin
impas,127500,,,0,0.00,0,Impas
serap_0.00,171300,22300,0.00,40296,23.52,12088800,Aman
serap_25.00,165800,16800,25.00,35236,21.25,10570800,Aman
serap_50.00,160200,11200,50.00,30084,18.78,9025200,Aman
serap_75.00,154600,5600,75.00,24932,16.13,7479600,Aman
serap_100.00,149000,0,100.00,19780,13.28,5934000,Margin tipis
```

CSV memakai titik sebagai desimal, tanpa pemisah ribuan, dan tanpa format rupiah. Kolom
`jenis` berisi `sebelum`, `aktual`, `target_margin`, `impas`, atau `serap_<porsi>`. Kolom
`kenaikan_harga` adalah selisih harga baru terhadap harga jual awal. Kolom yang tidak relevan
dibiarkan kosong, misalnya `diserap_persen` pada baris ringkasan.

## Format input

Semua input lewat flag. Angka desimal memakai titik, misalnya `12.5`. Angka rupiah memakai
bilangan bulat tanpa titik, misalnya `149000`. Setiap flag bisa ditulis sebagai `--flag nilai`
atau `--flag=nilai`.

| Flag | Default | Arti |
|---|---|---|
| `--harga-jual` | `149000` | Harga jual per pesanan, 1 sampai 1.000.000.000 |
| `--hpp` | `82000` | HPP per pesanan, 0 sampai 1.000.000.000 |
| `--biaya-platform-persen` | `8` | Biaya platform dalam persen dari harga jual, 0 sampai 100 |
| `--subsidi-ongkir` | `6000` | Subsidi ongkir per pesanan, 0 sampai 100.000.000 |
| `--kemasan` | `1800` | Biaya kemasan per pesanan, 0 sampai 100.000.000 |
| `--biaya-proses` | `2000` | Biaya proses per pesanan, 0 sampai 100.000.000 |
| `--iklan-per-pesanan` | `5000` | Biaya iklan per pesanan, 0 sampai 100.000.000 |
| `--pesanan-bulan` | `300` | Pesanan per bulan, 1 sampai 10.000.000 |
| `--kenaikan-hpp-persen` | `25` | Kenaikan HPP dalam persen, 0 sampai 500 |
| `--kenaikan-biaya-lain` | `0` | Kenaikan biaya lain per pesanan, 0 sampai 1.000.000.000 |
| `--serap-persen` | `50` | Porsi kenaikan yang diserap seller, 0 sampai 100 |
| `--target-margin-persen` | `15` | Target margin bersih, 0 sampai 100 |
| `--json` | `false` | Output JSON |
| `--csv` | `false` | Output CSV |
| `-h`, `--help` | `false` | Tampilkan bantuan |

Nilai `biaya-platform-persen` ditambah `target-margin-persen` harus di bawah 100. Jika tidak,
tool menolak karena harga untuk mencapai target margin tidak terhingga atau negatif.

Pilih salah satu antara `--json` dan `--csv`. Jika keduanya diisi, tool menolak dengan pesan
error. Tanpa flag format, output berupa teks.

Input yang tidak valid ditolak dengan pesan error dan exit code 2. Tool tidak memanggil
jaringan, tidak menyimpan data, dan tidak mengirim data ke mana pun.

## Cara hitung

Notasi:

- `P` = harga jual per pesanan.
- `H` = HPP per pesanan.
- `f` = biaya platform dalam persen.
- `O` = subsidi ongkir per pesanan.
- `K` = biaya kemasan per pesanan.
- `R` = biaya proses per pesanan.
- `I` = biaya iklan per pesanan.
- `N` = pesanan per bulan.
- `g` = kenaikan HPP dalam persen.
- `E` = kenaikan biaya lain per pesanan.
- `a` = porsi kenaikan yang diserap seller dalam persen.
- `t` = target margin bersih dalam persen.

Ekonomi sebelum kenaikan:

- Biaya tetap per pesanan `C0 = H + O + K + R + I`.
- Biaya platform `F0 = P x f / 100`.
- Total biaya `T0 = C0 + F0`.
- Margin per pesanan `M0 = P - T0 = P x (1 - f / 100) - C0`.
- Margin persen `= M0 / P x 100`.
- Laba bulanan `= M0 x N`.

Kenaikan biaya:

- Kenaikan HPP per pesanan `= H x g / 100`.
- Total kenaikan `D = H x g / 100 + E`.
- Biaya tetap baru `C1 = C0 + D`.
- Kenaikan terhadap biaya tetap `= D / C0 x 100`, atau 0 jika `C0 = 0`.
- Kenaikan biaya per bulan `= D x N`.

Skenario porsi diserap `a`:

- Porsi diteruskan ke harga `= 1 - a / 100`.
- Kenaikan harga mentah `= (1 - a / 100) x D / (1 - f / 100)`.
- Kenaikan harga dibulatkan ke atas ke kelipatan Rp 100: `x`.
- Harga baru `P1 = P + x`.
- Biaya tetap baru `C1`.
- Margin baru `M1 = P1 x (1 - f / 100) - C1`.
- Margin persen baru `= M1 / P1 x 100`.
- Laba bulanan baru `= M1 x N`.
- Perubahan laba bulanan `= M1 x N - M0 x N`.

Target harga:

- Harga impas `= C1 / (1 - f / 100)`.
- Harga jaga margin rupiah `= P + D / (1 - f / 100)`.
- Harga jaga margin persen `= P x C1 / C0`, hanya jika `C0 > 0`.
- Harga target margin `= C1 / (1 - f / 100 - t / 100)`.
- Batas kenaikan biaya sebelum rugi `= max(0, M0)`.
- Batas kenaikan terhadap biaya tetap `= batas kenaikan / C0 x 100`, atau 0 jika `C0 = 0`.

Contoh bawaan:

- `C0 = 82.000 + 6.000 + 1.800 + 2.000 + 5.000 = 96.800`.
- `F0 = 149.000 x 8 / 100 = 11.920`.
- `M0 = 149.000 - 96.800 - 11.920 = 40.280` atau 27,03 persen dari harga.
- `D = 82.000 x 25 / 100 + 0 = 20.500`.
- `C1 = 96.800 + 20.500 = 117.300`.
- Pada `a = 50`: kenaikan harga mentah `= 0,5 x 20.500 / 0,92 = 11.141,30`, dibulatkan
  menjadi `11.200`.
- `P1 = 160.200`, `M1 = 160.200 x 0,92 - 117.300 = 30.084`, margin 18,78 persen.
- Laba bulanan baru `= 30.084 x 300 = 9.025.200`, turun Rp 3.058.800 dari Rp 12.084.000.
- Harga impas `= 117.300 / 0,92 = 127.500`.
- Harga jaga margin rupiah `= 149.000 + 20.500 / 0,92 = 171.282,61`.
- Harga jaga margin persen `= 149.000 x 117.300 / 96.800 = 180.554,75`.
- Harga target margin `= 117.300 / (1 - 0,08 - 0,15) = 152.337,66`, dibulatkan ke atas
  menjadi Rp 152.400.
- Batas kenaikan biaya sebelum rugi `= 40.280` atau 41,61 persen dari biaya tetap.

Perhitungan memakai nilai yang belum dibulatkan. Rupiah dibulatkan ke rupiah terdekat untuk
tampilan. Persen ditampilkan dua desimal. Kenaikan harga dan harga target dibulatkan ke atas
ke kelipatan Rp 100 karena harga jual biasanya berakhir kelipatan ratusan dan pembulatan ke
atas menjaga margin tidak turun.

Di JSON, `targets.break_even_price` dan `targets.target_margin_price` sudah dibulatkan ke atas
ke Rp 100 karena dipakai sebagai harga rekomendasi. `targets.price_keep_margin_rp` dan
`targets.price_keep_margin_pct` adalah angka mentah sebelum pembulatan.

## Status

Status dihitung dari margin per pesanan pada rencana yang dipakai, setelah pembulatan harga.

| Status | Syarat | Arti dan tindakan |
|---|---|---|
| Aman | Margin positif dan margin persen sama atau di atas target | Harga baru masih memberi margin sesuai target. Pertahankan harga, pantau volume, dan siapkan negosiasi HPP berikutnya |
| Margin tipis | Margin positif tetapi margin persen di bawah target | Laba masih ada tetapi ruang aman menipis. Naikkan harga ke target margin, kurangi biaya iklan atau kemasan, atau minta harga HPP lebih rendah |
| Rugi | Margin nol atau negatif | Harga jual tidak menutup biaya. Naikkan harga minimal ke harga impas, hentikan SKU sementara, atau cari pemasok lain |

Ambang pembulatan `0,000000001` rupiah dipakai untuk menghindari kesalahan angka desimal.
Target margin adalah input seller, bukan ketentuan marketplace.

## Skenario penyerapan

Tabel selalu memuat porsi diserap 0, 25, 50, 75, dan 100 persen. Jika porsi aktual tidak ada
di daftar itu, angka aktual ditambahkan dan urutannya dirapikan. Tanda bintang menandai baris
yang sedang dipakai.

Porsi 0 persen berarti seluruh kenaikan diteruskan ke harga. Porsi 100 persen berarti seller
menyerap seluruh kenaikan dan harga jual tidak berubah. Setiap baris memakai rumus harga dan
margin yang sama, termasuk pembulatan ke atas ke Rp 100.

Tabel ini menunjukkan trade-off antara harga dan laba. Pada contoh bawaan, menyerap 75 persen
masih memberi margin 16,13 persen, sedangkan menyerap 100 persen menurunkan margin ke
13,28 persen dan masuk status Margin tipis. Harga yang lebih tinggi dapat menurunkan jumlah
pesanan, tetapi efek permintaan itu tidak dimodelkan.

## Asumsi

- Satu pesanan dianggap berisi satu unit. Jika satu pesanan berisi beberapa unit, kalikan HPP
  dan biaya per pesanan dengan jumlah unit, atau masukkan nilai rata-rata per pesanan.
- Semua biaya yang dimasukkan adalah biaya variabel per pesanan. Biaya tetap bulanan seperti
  sewa, gaji, langganan, dan listrik tidak dimasukkan karena tidak berubah oleh kenaikan HPP.
- Biaya platform dihitung sebagai persen dari harga jual. Jika platform punya komponen tetap
  per pesanan, masukkan ke biaya proses. Jika persentasenya berbeda per kategori, pakai
  persentase efektif kategori produk tersebut.
- Biaya iklan per pesanan adalah rata-rata biaya iklan dibagi jumlah pesanan. Iklan tidak
  dihitung sebagai persen dari harga baru, sehingga kenaikan harga tidak otomatis menaikkan
  biaya iklan di model ini.
- Kenaikan HPP hanya mengubah HPP dan biaya lain yang dimasukkan. Kenaikan biaya kemasan,
  ongkir, atau biaya proses dimasukkan lewat `--kenaikan-biaya-lain`.
- Pembulatan kenaikan harga ke atas ke Rp 100 adalah asumsi tampilan harga. Seller boleh
  memakai harga lebih rendah atau lebih tinggi, selama margin dihitung ulang.
- Harga target margin dan harga impas mengabaikan permintaan. Model tidak memprediksi berapa
  pesanan yang hilang setelah harga naik.
- Retur, pajak, komisi afiliasi, biaya pembayaran, dan pembatalan tidak dimodelkan. Jika
  komponen itu relevan, masukkan sebagai biaya per pesanan atau hitung terpisah dengan
  [Biaya Total Marketplace](../36-biaya-total-marketplace/).
- Target margin, biaya platform, dan seluruh angka biaya adalah input seller. Tool tidak
  memakai tarif resmi marketplace, pemasok, atau ketentuan pemerintah tertentu.
- Semua angka adalah perkiraan perencanaan, bukan laporan akuntansi atau jaminan laba.

## Test

```bash
cd 95-kalkulator-dampak-kenaikan-hpp
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

Test memakai `#[cfg(test)]` dan mencakup 44 kasus: ekonomi sebelum kenaikan, kenaikan biaya,
rencana penyerapan 50 persen, penyerapan penuh, penerusan penuh, urutan skenario, porsi khusus
yang ditambahkan, target harga, batas kenaikan sebelum rugi, kenaikan nol, kenaikan biaya lain,
kenaikan besar yang membuat rugi, margin awal negatif, biaya tetap nol, target margin nol,
seluruh validasi input termasuk nilai non-finite dan kombinasi persen di atas 100, rekomendasi
per status, format angka Indonesia, output teks, JSON, CSV, parsing flag dengan spasi dan
tanda sama dengan, konflik `--json` dan `--csv`, flag tidak dikenal, nilai yang hilang, serta
larangan em dash dan en dash pada output.

## Struktur

```text
95-kalkulator-dampak-kenaikan-hpp/
├── Cargo.toml
├── src/
│   ├── main.rs     Entry point, pemilihan format output, exit code
│   ├── lib.rs      Modul publik
│   ├── cost.rs     Logika murni: validasi, margin, kenaikan, target harga, skenario
│   ├── cli.rs      Parsing argumen dan teks bantuan
│   ├── format.rs   Format angka, rupiah, persen, dan desimal CSV
│   └── output.rs   Penulis output teks, JSON, dan CSV
└── README.md
```

## Catatan

Mulai dengan memastikan angka HPP baru sudah benar. Tanyakan apakah kenaikan berlaku untuk satu
batch, satu SKU, atau seluruh produk, dan apakah ada minimum pembelian atau syarat pembayaran
yang berubah. Masukkan kenaikan biaya lain secara terpisah agar sumber kenaikan terlihat.

Hitung dampak per SKU, bukan hanya rata-rata toko. SKU dengan margin tipis dan volume tinggi
bisa membuat total laba turun jauh walaupun rata-rata margin terlihat aman. Jalankan tool ini
untuk setiap SKU lalu jumlahkan laba bulanannya.

Sebelum menaikkan harga, cek harga pesaing dan posisi produk. Kenaikan 7 sampai 10 persen
mungkin tidak terasa untuk produk bernilai tinggi, tetapi bisa signifikan untuk produk murah
yang sensitif harga. Jika harga tidak bisa naik penuh, cari penghematan di kemasan, ukuran
paket, atau biaya iklan sebelum menyerap kenaikan dengan margin.

Gunakan hasil JSON atau CSV sebagai catatan keputusan. Simpan tanggal, nama pemasok, persentase
kenaikan, dan porsi yang diserap. Saat pemasok mengirim kenaikan berikutnya, perbandingan
menjadi lebih mudah dan keputusan tidak hanya berdasarkan ingatan.

Jangan menunggu margin negatif untuk bereaksi. Tetapkan target margin minimum per kategori dan
periksa ulang saat HPP, ongkir, atau biaya iklan berubah. Batas kenaikan biaya sebelum rugi
pada output adalah ambang cepat untuk mengetahui seberapa jauh harga bisa ditahan.

## Lisensi

MIT, mengikuti lisensi repository.
