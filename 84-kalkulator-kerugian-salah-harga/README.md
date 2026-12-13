# Kalkulator Kerugian Salah Harga

CLI untuk menghitung kerugian tunai ketika harga produk terpasang terlalu rendah, misalnya
satu angka nol hilang saat edit massal atau harga flash sale salah. Tool ini menghitung margin
per pesanan pada harga salah, total kerugian jika semua pesanan dihonori, harga impas, diskon
maksimum sebelum rugi, jumlah pesanan normal untuk menutup kerugian, serta perbandingan biaya
antara menghonori dan membatalkan pesanan.

Berbeda dari [Pemeriksa Program Diskon](../35-program-diskon-checker/) yang menguji margin pada
diskon yang direncanakan, tool ini menangani harga salah yang sudah terlanjur masuk dan
menghasilkan pesanan. Berbeda juga dari [Kalkulator Biaya Promo](../14-promo-cost-calculator/)
yang menghitung biaya promo terencana, dari [Biaya Total Marketplace](../36-biaya-total-marketplace/)
yang menjumlahkan potongan platform sebagai persen, dan dari
[Pemeriksa Potongan Pesanan](../47-pemeriksa-potongan-pesanan/) yang mengaudit potongan pada
pesanan batal atau retur. Fokus tool ini adalah satu insiden harga dan keputusan cepat:
honori, batalkan, atau honorer sebagian.

## Masalah yang dipecahkan

Harga salah biasanya terjadi saat seller sedang cepat: menghapus nol, menyalin harga dari
produk lain, salah memilih varian, atau memasang harga promo tanpa memeriksa ulang. Dalam
beberapa jam, pesanan bisa masuk puluhan sampai ribuan. Saat itu seller harus memilih antara
menghonori pesanan dan menanggung rugi, atau membatalkan dan menghadapi risiko rating serta
sanksi marketplace.

Yang sering tidak dihitung saat panik:

- Omzet yang terlihat besar menutupi fakta bahwa setiap pesanan rugi.
- Biaya platform tetap dipotong dari harga yang dibayar pembeli, bukan dari harga normal.
- HPP, subsidi ongkir, kemasan, dan biaya proses tetap keluar untuk setiap pesanan.
- Biaya membatalkan pesanan tidak nol. Ada admin, refund, dan kompensasi.
- Jumlah pesanan normal yang dibutuhkan untuk menutup kerugian tidak diketahui.
- Batas diskon aman tidak pernah dihitung, sehingga kesalahan yang sama bisa terulang.
- Keputusan honorer atau batalkan diambil tanpa membandingkan biaya kas keduanya.

Tool ini menjawab pertanyaan praktis:

- Berapa margin per pesanan pada harga salah?
- Apakah harga salah masih di atas biaya variabel?
- Berapa total kerugian jika semua pesanan dihonori?
- Berapa harga impas dan diskon maksimum sebelum rugi?
- Berapa pesanan normal yang dibutuhkan untuk menutup kerugian?
- Berapa biaya membatalkan semua pesanan?
- Apakah membatalkan lebih murah daripada menghonori?
- Berapa pesanan yang masih bisa dihonori di dalam batas kerugian?
- Bagaimana kerugian berubah pada diskon 10 sampai 90 persen?

## Cara run

Butuh Rust 1.75 atau lebih baru. Tidak ada dependency dari crates.io.

```bash
cd 84-kalkulator-kerugian-salah-harga
cargo build --release
```

Build menghasilkan binary di `target/release/kalkulator-kerugian-salah-harga`. Jalankan
langsung dengan `cargo run`, atau pakai binary hasil build:

```bash
./target/release/kalkulator-kerugian-salah-harga
```

## Contoh perintah

Pakai contoh bawaan: harga normal Rp 149.000, harga terpasang Rp 14.900, HPP Rp 82.000, 180
pesanan masuk, dan batas kerugian Rp 1.000.000.

```bash
cargo run --quiet
```

Uji harga salah yang masih di atas biaya variabel:

```bash
cargo run --quiet -- --harga-salah 135000 --pesanan-masuk 40
```

Uji kerugian kecil dengan pesanan lebih sedikit:

```bash
cargo run --quiet -- --harga-salah 99000 --pesanan-masuk 80 --batas-kerugian 250000
```

Ubah biaya dan kompensasi pembatalan:

```bash
cargo run --quiet -- --hpp 90000 --subsidi-ongkir 7000 --kemasan 2200 \
  --biaya-proses 2500 --biaya-batal 4000 --kompensasi 6000
```

Keluarkan JSON untuk diproses skrip lain:

```bash
cargo run --quiet -- --json
```

Keluarkan CSV untuk spreadsheet:

```bash
cargo run --quiet -- --csv > kerugian-salah-harga.csv
```

Lihat semua opsi:

```bash
cargo run --quiet -- --help
```

## Contoh output

Output teks dengan data bawaan:

```text
Kalkulator Kerugian Salah Harga
================================

Input:
Harga normal                        : Rp 149.000
Harga yang terpasang                : Rp 14.900
Diskon tidak sengaja                : 90,00%
HPP per pesanan                     : Rp 82.000
Biaya platform                      : 8,00%
Subsidi ongkir per pesanan          : Rp 6.000
Kemasan per pesanan                 : Rp 1.800
Biaya proses per pesanan            : Rp 2.000
Pesanan masuk                       : 180 pesanan
Biaya batal per pesanan             : Rp 3.500
Kompensasi per pesanan batal        : Rp 5.000
Batas kerugian                      : Rp 1.000.000

Ekonomi per pesanan pada harga salah:
Harga diterima                      : Rp 14.900
Biaya platform                      : Rp 1.192
HPP                                 : Rp 82.000
Subsidi ongkir                      : Rp 6.000
Kemasan                             : Rp 1.800
Biaya proses                        : Rp 2.000
Total biaya variabel                : Rp 92.992
Margin per pesanan                  : -Rp 78.092
Margin per pesanan (%)              : -524,11%

Dampak jika semua pesanan dihonori:
Pesanan                             : 180 pesanan
Omzet diterima                      : Rp 2.682.000
Total biaya variabel                : Rp 16.738.560
Hasil kas                           : -Rp 14.056.560
Kerugian                            : Rp 14.056.560
Kerugian per pesanan                : Rp 78.092
Kerugian terhadap omzet normal      : 52,41%
Margin normal yang hilang           : Rp 123.372
Total margin normal yang hilang     : Rp 22.206.960

Ekonomi pada harga normal:
Harga jual                          : Rp 149.000
Biaya platform                      : Rp 11.920
Total biaya variabel                : Rp 103.720
Margin per pesanan                  : Rp 45.280
Margin per pesanan (%)              : 30,39%
Harga impas                         : Rp 99.783
Diskon maksimum sebelum rugi        : 33,03%
Pesanan normal untuk menutup rugi   : 311 pesanan
Omzet normal untuk menutup rugi     : Rp 46.339.000

Opsi penanganan:
Honori semua, kerugian kas          : Rp 14.056.560
Batalkan semua, biaya               : Rp 1.530.000
Selisih kas jika membatalkan        : Rp 12.526.560
Batas honorer dalam anggaran        : 12 pesanan
Sisa yang dibatalkan                : 168 pesanan
Biaya honorer sebagian              : Rp 2.365.104
Status                              : Rugi besar

Skenario diskon:
    Diskon          Harga    Margin/pesanan    Kerugian total  Status
    10,00%     Rp 134.100         Rp 31.572              Rp 0  Aman
    20,00%     Rp 119.200         Rp 17.864              Rp 0  Aman
    30,00%     Rp 104.300          Rp 4.156              Rp 0  Aman
    40,00%      Rp 89.400         -Rp 9.552      Rp 1.719.360  Rugi
    50,00%      Rp 74.500        -Rp 23.260      Rp 4.186.800  Rugi
    60,00%      Rp 59.600        -Rp 36.968      Rp 6.654.240  Rugi
    70,00%      Rp 44.700        -Rp 50.676      Rp 9.121.680  Rugi
    80,00%      Rp 29.800        -Rp 64.384     Rp 11.589.120  Rugi
  90,00% *      Rp 14.900        -Rp 78.092     Rp 14.056.560  Rugi
* = diskon yang sedang berlaku

Rekomendasi:
Jika semua pesanan dihonori, kerugian Rp 14.056.560 (Rp 78.092 per pesanan).
Membatalkan semua pesanan lewat jalur resmi dan memberi kompensasi Rp 8.500
per pesanan memakan biaya Rp 1.530.000. Selisih kas jika dibatalkan Rp
12.526.560. Ajukan pembatalan lewat platform, jelaskan salah harga, dan
tawarkan kompensasi; jangan batalkan sepihak. Jika ingin menjaga rating,
batasi honorer ke 12 pesanan (kerugian Rp 937.104, dalam batas Rp 1.000.000)
dan batalkan 168 sisanya, dengan perkiraan biaya Rp 2.365.104. Butuh 311
pesanan pada harga normal (omzet Rp 46.339.000) untuk menutup kerugian jika
semua dihonori.
```

Contoh JSON dari `cargo run --quiet -- --json`, dipotong pada bagian ladder:

```json
{
  "config": {
    "normal_price": 149000,
    "wrong_price": 14900,
    "cogs": 82000,
    "platform_pct": 8,
    "shipping_subsidy": 6000,
    "packaging": 1800,
    "processing": 2000,
    "orders": 180,
    "cancel_fee": 3500,
    "compensation": 5000,
    "loss_budget": 1000000
  },
  "wrong": {
    "price": 14900,
    "platform_fee": 1192,
    "cogs": 82000,
    "shipping": 6000,
    "packaging": 1800,
    "processing": 2000,
    "fixed_cost": 91800,
    "total_variable": 92992,
    "margin": -78092,
    "margin_pct": -524.107383
  },
  "normal": {
    "price": 149000,
    "platform_fee": 11920,
    "cogs": 82000,
    "shipping": 6000,
    "packaging": 1800,
    "processing": 2000,
    "fixed_cost": 91800,
    "total_variable": 103720,
    "margin": 45280,
    "margin_pct": 30.389262
  },
  "impact": {
    "orders": 180,
    "revenue": 2682000,
    "total_variable": 16738560,
    "result": -14056560,
    "loss": 14056560,
    "loss_per_order": 78092,
    "lost_margin_per_order": 123372,
    "lost_margin_total": 22206960,
    "loss_ratio_pct": 52.410738
  },
  "normal_plan": {
    "break_even_price": 99782.608696,
    "max_discount_pct": 33.031806,
    "actual_discount_pct": 90,
    "recovery_orders": 311,
    "recovery_revenue": 46339000
  },
  "cancel": {
    "cost_per_order": 8500,
    "total": 1530000,
    "savings_vs_honor": 12526560,
    "max_honor_orders": 12,
    "partial_honor_orders": 12,
    "partial_cancel_orders": 168,
    "partial_cost": 2365104
  },
  "verdict": "Rugi besar",
  "ladder": [
    {
      "discount_pct": 90,
      "price": 14900,
      "margin": -78092,
      "total_loss": 14056560,
      "status": "Rugi",
      "is_active": true
    }
  ],
  "recommendation": "Jika semua pesanan dihonori, kerugian Rp 14.056.560 (Rp 78.092 per pesanan). Membatalkan semua pesanan lewat jalur resmi dan memberi kompensasi Rp 8.500 per pesanan memakan biaya Rp 1.530.000. Selisih kas jika dibatalkan Rp 12.526.560. Ajukan pembatalan lewat platform, jelaskan salah harga, dan tawarkan kompensasi; jangan batalkan sepihak. Jika ingin menjaga rating, batasi honorer ke 12 pesanan (kerugian Rp 937.104, dalam batas Rp 1.000.000) dan batalkan 168 sisanya, dengan perkiraan biaya Rp 2.365.104. Butuh 311 pesanan pada harga normal (omzet Rp 46.339.000) untuk menutup kerugian jika semua dihonori."
}
```

Output sebenarnya memuat sembilan baris ladder, yaitu diskon 10 sampai 90 persen. Contoh di atas
hanya menampilkan baris diskon 90 persen yang sedang berlaku. Nilai `null` muncul pada
`break_even_price` dan `max_discount_pct` jika biaya platform 100 persen, serta pada
`recovery_orders` dan `recovery_revenue` jika margin pada harga normal tidak positif.

Contoh CSV dari `cargo run --quiet -- --csv`:

```csv
jenis,harga,diskon_persen,margin_per_pesanan,total_biaya,status
aktual,14900,90.00,-78092,14056560,Rugi besar
normal,149000,0.00,45280,0,Margin normal
honor_semua,,,,14056560,Honor semua
batal_semua,,,,1530000,Batal semua
honor_sebagian,,,,2365104,Honor 12 pesanan
diskon_10.00,134100,10.00,31572,0,Aman
diskon_20.00,119200,20.00,17864,0,Aman
diskon_30.00,104300,30.00,4156,0,Aman
diskon_40.00,89400,40.00,-9552,1719360,Rugi
diskon_50.00,74500,50.00,-23260,4186800,Rugi
diskon_60.00,59600,60.00,-36968,6654240,Rugi
diskon_70.00,44700,70.00,-50676,9121680,Rugi
diskon_80.00,29800,80.00,-64384,11589120,Rugi
diskon_90.00,14900,90.00,-78092,14056560,Rugi
```

CSV memakai titik sebagai desimal, tanpa pemisah ribuan, dan tanpa format rupiah. Kolom
`total_biaya` berisi kerugian tunai untuk baris `aktual` dan baris `diskon_*`, biaya pembatalan
untuk baris `batal_semua`, dan total biaya skenario untuk baris `honor_semua` atau
`honor_sebagian`. Kolom yang tidak relevan dibiarkan kosong.

## Format input

Semua input lewat flag. Angka desimal memakai titik, misalnya `7.5`. Angka rupiah memakai
bilangan bulat tanpa titik, misalnya `149000`. Setiap flag bisa ditulis sebagai `--flag nilai`
atau `--flag=nilai`.

| Flag | Default | Arti |
|---|---|---|
| `--harga-normal` | `149000` | Harga jual yang seharusnya, 1 sampai 1.000.000.000 |
| `--harga-salah` | `14900` | Harga yang terpasang, 1 sampai 1.000.000.000, harus lebih rendah dari harga normal |
| `--hpp` | `82000` | HPP per pesanan, 0 sampai 1.000.000.000 |
| `--biaya-platform-persen` | `8` | Biaya platform dalam persen dari harga diterima, 0 sampai 100 |
| `--subsidi-ongkir` | `6000` | Ongkir yang ditanggung seller per pesanan, 0 sampai 100.000.000 |
| `--kemasan` | `1800` | Biaya kemasan per pesanan, 0 sampai 100.000.000 |
| `--biaya-proses` | `2000` | Biaya proses per pesanan, 0 sampai 100.000.000 |
| `--pesanan-masuk` | `180` | Pesanan yang masuk pada harga salah, 1 sampai 10.000.000 |
| `--biaya-batal` | `3500` | Biaya admin dan refund per pesanan batal, 0 sampai 100.000.000 |
| `--kompensasi` | `5000` | Kompensasi per pesanan batal, 0 sampai 100.000.000 |
| `--batas-kerugian` | `1000000` | Batas kerugian tunai untuk menghonori pesanan, 0 sampai 1.000.000.000.000 |
| `--json` | `false` | Output JSON |
| `--csv` | `false` | Output CSV |
| `-h`, `--help` | `false` | Tampilkan bantuan |

Pilih salah satu antara `--json` dan `--csv`. Jika keduanya diisi, tool menolak dengan pesan
error. Tanpa flag format, output berupa teks.

Input yang tidak valid ditolak dengan pesan error dan exit code 2. Tool tidak memanggil
jaringan, tidak menyimpan data, dan tidak mengirim data ke mana pun.

## Cara hitung

Notasi:

- `Hn` = harga normal.
- `Hs` = harga salah.
- `B` = HPP per pesanan.
- `p` = biaya platform dalam persen.
- `O` = subsidi ongkir per pesanan.
- `K` = biaya kemasan per pesanan.
- `P` = biaya proses per pesanan.
- `N` = jumlah pesanan masuk.
- `F` = biaya batal per pesanan.
- `C` = kompensasi per pesanan batal.
- `L` = batas kerugian.

Biaya tetap per pesanan:

- `T = B + O + K + P`.

Ekonomi satu pesanan pada harga `x`:

- Biaya platform `f(x) = x * p / 100`.
- Total biaya variabel `V(x) = T + f(x)`.
- Margin per pesanan `M(x) = x - V(x)`.
- Margin dalam persen = `M(x) / x * 100`.

Dampak pada harga salah:

- Omzet diterima = `N * Hs`.
- Total biaya variabel = `N * V(Hs)`.
- Hasil kas = `N * M(Hs)`. Angka negatif berarti kerugian.
- Kerugian per pesanan = `max(0, -M(Hs))`.
- Total kerugian = `N * kerugian per pesanan`.
- Margin normal yang hilang per pesanan = `max(0, M(Hn) - M(Hs))`.
- Total margin normal yang hilang = `N * margin normal yang hilang`.
- Kerugian terhadap omzet normal = `total kerugian / (N * Hn) * 100`.

Harga normal dan batas diskon:

- Harga impas = `T / (1 - p / 100)`, hanya jika `p < 100`.
- Diskon maksimum sebelum rugi = `(Hn - harga impas) / Hn * 100`, dibatasi 0 sampai 100.
- Diskon aktual = `(Hn - Hs) / Hn * 100`.
- Pesanan normal untuk menutup rugi = `ceil(total kerugian / M(Hn))`, jika `M(Hn) > 0`.
- Omzet normal untuk menutup rugi = `pesanan normal * Hn`.

Opsi pembatalan:

- Biaya batal per pesanan = `F + C`.
- Total biaya batal = `N * (F + C)`.
- Selisih kas = `total kerugian - total biaya batal`. Nilai positif berarti membatalkan lebih
  murah secara kas.
- Maksimum pesanan yang dihonori dalam anggaran = `min(N, floor(L / kerugian per pesanan))`,
  atau `N` jika kerugian per pesanan nol.
- Sisa yang dibatalkan = `N - maksimum pesanan yang dihonori`.
- Biaya honorer sebagian = `pesanan dihonori * kerugian per pesanan + sisa * (F + C)`.

Contoh bawaan:

- `T = 82.000 + 6.000 + 1.800 + 2.000 = 91.800`.
- Pada harga salah: `f(14.900) = 1.192`, `V(14.900) = 92.992`, `M(14.900) = -78.092`.
- Total kerugian = `180 x 78.092 = 14.056.560`.
- Pada harga normal: `f(149.000) = 11.920`, `V(149.000) = 103.720`, `M(149.000) = 45.280`.
- Harga impas = `91.800 / 0,92 = 99.782,61`, ditampilkan Rp 99.783.
- Diskon maksimum = `(149.000 - 99.782,61) / 149.000 x 100 = 33,03%`.
- Pesanan normal untuk menutup rugi = `ceil(14.056.560 / 45.280) = 311`.
- Omzet normal untuk menutup rugi = `311 x 149.000 = 46.339.000`.
- Biaya batal per pesanan = `3.500 + 5.000 = 8.500`.
- Total biaya batal = `180 x 8.500 = 1.530.000`.
- Selisih kas = `14.056.560 - 1.530.000 = 12.526.560`.
- Maksimum honorer dalam anggaran = `floor(1.000.000 / 78.092) = 12`.
- Sisa yang dibatalkan = `180 - 12 = 168`.
- Biaya honorer sebagian = `12 x 78.092 + 168 x 8.500 = 937.104 + 1.428.000 = 2.365.104`.

Perhitungan memakai nilai yang belum dibulatkan. Rupiah dibulatkan ke rupiah terdekat untuk
tampilan. Persen ditampilkan dua desimal. Pembulatan pesanan normal memakai `ceil` karena
sebagian pesanan tidak bisa dijual.

## Status

Status dihitung dengan asumsi semua pesanan dihonori. Status bukan keputusan akhir, tetapi
penanda seberapa besar paparan kerugian sebelum opsi pembatalan dihitung.

| Status | Syarat | Arti dan tindakan |
|---|---|---|
| Margin tergerus | Margin pada harga salah nol atau positif | Tidak ada kerugian tunai, tetapi margin di bawah harga normal. Honori semua pesanan, kembalikan harga, dan catat margin yang hilang |
| Rugi terkendali | Margin negatif dan total kerugian tidak lebih dari batas kerugian | Kerugian masih di dalam anggaran. Bandingkan biaya batal, honorer semua, atau honorer sebagian |
| Rugi besar | Margin negatif dan total kerugian lebih dari batas kerugian | Paparan kerugian besar. Hitung opsi batal lebih dulu, ajukan pembatalan lewat platform, dan honorer sebagian bila perlu menjaga rating |

Ambang pembulatan `0,000000001` rupiah dipakai untuk menghindari kesalahan angka desimal. Nilai
margin nol dianggap masih di atas biaya variabel.

## Skenario diskon

Tabel selalu memuat diskon 10, 20, 30, 40, 50, 60, 70, 80, dan 90 persen. Jika diskon aktual
tidak ada di daftar itu, angka aktual ditambahkan dan urutannya dirapikan. Tanda bintang
menandai diskon yang sedang berlaku. Harga pada baris aktif memakai `--harga-salah` secara
persis, sedangkan baris lain memakai `Hn x (1 - diskon / 100)`.

Kolom `Margin/pesanan` adalah `M(harga)`. Kolom `Kerugian total` adalah `N x max(0, -M(harga))`.
Status `Aman` berarti margin masih nol atau positif pada jumlah pesanan saat ini. Status `Rugi`
berarti margin negatif.

Tabel ini menunjukkan pada tingkat diskon berapa harga mulai merugi. Pada contoh bawaan, batas
aman berada di 33,03 persen, sehingga diskon 30 persen masih aman dan diskon 40 persen sudah
rugi.

## Asumsi

- Satu insiden dihitung untuk satu harga dan satu jenis produk. Jika harga salah mengenai
  beberapa SKU dengan HPP berbeda, jalankan tool sekali per SKU lalu jumlahkan hasilnya.
- Harga salah harus lebih rendah dari harga normal. Tool tidak memodelkan harga yang terlalu
  tinggi, karena kasus itu tidak memunculkan lonjakan pesanan dengan kerugian tunai.
- Setiap pesanan dianggap berisi satu unit. Jika pembeli membeli beberapa unit, kalikan HPP,
  kemasan, dan biaya proses dengan jumlah unit, atau masukkan nilai rata-rata per pesanan.
- Biaya platform adalah persen dari harga yang benar-benar dibayar pembeli. Angka ini harus
  mencakup seluruh potongan platform yang berlaku, termasuk komisi, biaya admin, dan biaya
  layanan. Jika ada komponen tetap, tambahkan ke biaya proses.
- HPP, subsidi ongkir, kemasan, dan biaya proses adalah biaya variabel per pesanan. Biaya tetap
  seperti sewa, gaji, dan langganan tools tidak dimasukkan karena tidak berubah oleh insiden
  ini.
- Biaya iklan per pesanan, komisi afiliasi, biaya pembayaran, dan pajak tidak dimodelkan. Jika
  relevan, masukkan dampaknya ke HPP atau biaya proses, atau hitung terpisah dengan
  [Biaya Total Marketplace](../36-biaya-total-marketplace/).
- Retur, refund sebagian, dan barang yang tidak kembali tidak dimodelkan. Tool hanya
  membandingkan honorer versus batal. Jika retur mungkin terjadi, tambahkan biaya retur ke
  biaya batal atau ke HPP.
- Biaya batal dan kompensasi adalah input pilihan seller, bukan tarif resmi. Marketplace punya
  aturan pembatalan dan sanksi masing-masing. Tool tidak mengarang tarif atau regulasi.
- Kompensasi dihitung untuk setiap pesanan yang dibatalkan. Jika kompensasi hanya diberikan
  kepada sebagian pembeli, turunkan nilai `--kompensasi`.
- Batas kerugian adalah jumlah kerugian tunai yang bersedia ditanggung dari pesanan yang
  dihonori, bukan total biaya seluruh skenario. Biaya pembatalan dihitung terpisah.
- Perbandingan honorer versus batal hanya memakai biaya kas yang dimodelkan. Rating, ulasan
  negatif, penalti platform, dan kehilangan pembeli berikutnya tidak diberi nilai rupiah.
- Pesanan normal untuk menutup kerugian menganggap harga normal memberi margin positif dan
  biaya per pesanan tidak berubah. Permintaan pasar, musim, dan kapasitas produksi tidak
  dibatasi.
- Semua angka adalah perkiraan perencanaan dari data penjual, bukan laporan akuntansi atau
  jaminan hasil.

## Test

```bash
cd 84-kalkulator-kerugian-salah-harga
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

Test memakai `#[cfg(test)]` dan mencakup 41 kasus: contoh bawaan, ekonomi harga salah, ekonomi
harga normal, dampak total, harga impas, diskon maksimum, pesanan pemulihan, opsi pembatalan,
status Rugi besar, status Rugi terkendali, status Margin tergerus, batas kerugian nol, biaya
platform 100 persen, margin normal negatif, diskon khusus yang ditambahkan ke tabel, seluruh
validasi input, format angka Indonesia, format CSV, output teks, JSON, CSV, parsing flag dengan
spasi dan tanda sama dengan, konflik `--json` dan `--csv`, flag tidak dikenal, nilai yang
hilang, serta larangan em dash dan en dash pada output.

## Struktur

```text
84-kalkulator-kerugian-salah-harga/
├── Cargo.toml
├── src/
│   ├── main.rs        Entry point, pemilihan format output, exit code
│   ├── lib.rs         Modul publik
│   ├── price_error.rs Logika murni: validasi, margin, kerugian, pemulihan, skenario diskon
│   ├── cli.rs         Parsing argumen dan teks bantuan
│   ├── format.rs      Format angka, rupiah, persen, dan desimal CSV
│   └── output.rs      Penulis output teks, JSON, dan CSV
└── README.md
```

## Catatan

Langkah pertama saat harga salah diketahui adalah menghentikan sumber pesanan, bukan menghitung
dengan tenang. Ubah harga kembali, nonaktifkan promo atau voucher yang menumpuk, dan hentikan
iklan yang mengarah ke produk itu. Setelah pesanan berhenti masuk, baru hitung kerugian dengan
angka yang sudah final.

Simpan bukti sebelum mengubah apa pun: tangkapan layar harga salah, riwayat perubahan harga,
jumlah pesanan, waktu pesanan masuk, dan pengaturan promo. Bukti ini berguna saat mengajukan
pembatalan ke platform atau menjelaskan kronologi kepada pembeli.

Jangan membatalkan pesanan secara massal tanpa membaca aturan marketplace. Pembatalan sepihak
bisa menurunkan rating, memicu penalti, atau memengaruhi visibilitas toko. Hubungi seller
support lebih dulu, jelaskan kesalahan harga, dan ikuti jalur pembatalan yang disediakan.
Beberapa platform meminta penjual menghubungi pembeli dan menawarkan kompensasi sebelum
pembatalan disetujui.

Bandingkan keputusan dengan arus kas, bukan hanya dengan laba. Menghonori pesanan berarti
mengeluarkan HPP dan ongkir sekarang, sedangkan pembatalan berarti mengembalikan uang pembeli
dan membayar kompensasi. Jika kas sedang ketat, biaya batal yang lebih kecil bisa lebih penting
daripada menjaga seluruh pesanan.

Setelah insiden selesai, pasang pengaman. Gunakan batas harga minimum di alat edit massal,
wajibkan persetujuan kedua untuk perubahan harga lebih dari 20 persen, dan buat daftar periksa
sebelum kampanye. Hitung ulang diskon maksimum untuk setiap SKU, karena HPP dan biaya platform
yang berbeda menghasilkan batas aman yang berbeda.

Jangan memakai omzet sebagai ukuran kerugian. Pada contoh bawaan, omzet yang diterima
Rp 2.682.000 terlihat besar, tetapi kas yang keluar Rp 16.738.560. Angka yang menentukan
keputusan adalah margin per pesanan dan total kerugian tunai, bukan nilai transaksi di layar
pesanan.

## Lisensi

MIT, mengikuti lisensi repository.
