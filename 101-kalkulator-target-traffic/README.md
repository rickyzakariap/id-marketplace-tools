# Kalkulator Target Traffic dan Konversi

CLI untuk merencanakan omzet bulanan toko marketplace dari jumlah pengunjung dan
tingkat konversi. Tool menghitung omzet sekarang, kekurangan menuju target, jumlah
pesanan yang dibutuhkan, konversi yang dibutuhkan, pengunjung tambahan jika konversi
tetap, biaya iklan tambahan, batas biaya per kunjungan agar tetap untung, tiga
skenario rencana, dan rekomendasi tindakan.

Tool ini berbeda dari
[Pemeriksa Efisiensi Iklan](../57-pemeriksa-efisiensi-iklan/) yang mengaudit ROAS,
ACOS, dan CPA dari data iklan yang sudah berjalan, dari
[Kalkulator Target Rating Toko](../100-kalkulator-target-rating/) yang merencanakan
ulasan untuk target rating, dari
[Pemeriksa Kesiapan Stok Kampanye](../59-pemeriksa-kesiapan-stok-kampanye/) yang
menghitung kebutuhan stok saat lonjakan permintaan, dan dari
[Kalkulator Modal Kerja Pencairan](../69-kalkulator-modal-kerja-pencairan/) yang
menghitung kas tertahan akibat pencairan saldo. Tool ini khusus untuk aritmetika
corong penjualan: berapa pengunjung atau berapa konversi yang harus didapat untuk
mencapai target omzet.

## Masalah yang dipecahkan

Seller sering menetapkan target omzet tanpa tahu apakah target itu masuk akal dari
traffic dan konversi yang ada. Misalnya toko dengan 12.000 pengunjung dan konversi
1,80 persen menghasilkan sekitar Rp 18.360.000 per bulan. Untuk naik ke
Rp 25.000.000, seller harus menambah pengunjung, menaikkan konversi, atau
menggabungkan keduanya. Tanpa hitungan, keputusan sering hanya menebak:

- Menambah pengunjung 4.389 orang dengan biaya Rp 250 per kunjungan berarti tambahan
  biaya iklan Rp 1.097.250. Seller perlu tahu angka ini sebelum menaikkan budget.
- Menaikkan konversi dari 1,80 persen ke 2,46 persen terlihat kecil, tetapi itu
  kenaikan relatif 36,57 persen. Tidak semua toko bisa mencapainya cepat.
- Biaya per kunjungan yang tampak murah bisa tetap rugi jika margin per pesanan
  tipis atau konversinya rendah. Batas biaya per kunjungan membuat hal ini terlihat.
- Target yang sudah tercapai tidak perlu ditambah traffic. Tool menandainya
  `Tercapai` dan menunjukkan tambahan biaya nol.
- Target yang sangat jauh bisa membutuhkan pengunjung atau konversi di luar batas
  wajar. Tool menandainya `Sangat berat` atau `Tidak mungkin` agar seller mengubah
  target, nilai pesanan, atau proposisi jualannya.

Tool ini menjawab pertanyaan praktis:

- Berapa omzet bulan ini dari pengunjung, konversi, dan nilai pesanan rata-rata?
- Berapa kekurangan omzet dan celah relatif terhadap target?
- Berapa pesanan per bulan yang dibutuhkan untuk mencapai target?
- Berapa konversi yang dibutuhkan jika pengunjung tidak ditambah?
- Berapa pengunjung yang dibutuhkan jika konversi tidak dinaikkan?
- Berapa tambahan biaya iklan dan total biaya kunjungan di target?
- Berapa batas biaya per kunjungan agar iklan tetap untung?
- Berapa konversi minimum agar iklan tidak rugi pada biaya per kunjungan sekarang?
- Apa status iklan sekarang, sehat atau rugi?
- Bagaimana perbandingan rencana fokus pengunjung, fokus konversi, dan seimbang?

## Cara run

Butuh Rust 1.75 atau lebih baru. Tidak ada dependency dari crates.io.

```bash
cd 101-kalkulator-target-traffic
cargo build --release
```

Build menghasilkan binary di `target/release/kalkulator-target-traffic`. Jalankan
langsung dengan `cargo run`, atau pakai binary hasil build:

```bash
./target/release/kalkulator-target-traffic
```

## Contoh perintah

Pakai contoh bawaan: 12.000 pengunjung per bulan, konversi 1,80 persen, nilai
pesanan rata-rata Rp 85.000, target omzet Rp 25.000.000, biaya per kunjungan
Rp 250, dan margin kotor 30 persen.

```bash
cargo run --quiet
```

Ubah traffic, konversi, dan target:

```bash
cargo run --quiet -- --pengunjung 20000 --konversi-persen 2.2 --target-omzet 40000000
```

Lihat dampak biaya kunjungan yang lebih mahal:

```bash
cargo run --quiet -- --biaya-kunjungan 400
```

Lihat target yang sudah tercapai:

```bash
cargo run --quiet -- --target-omzet 15000000
```

Lihat target yang tidak mungkin dicapai hanya dengan menaikkan konversi:

```bash
cargo run --quiet -- --pengunjung 100 --konversi-persen 1 --nilai-pesanan 50000 --target-omzet 10000000
```

Keluarkan JSON untuk diproses skrip lain:

```bash
cargo run --quiet -- --json
```

Keluarkan CSV untuk spreadsheet:

```bash
cargo run --quiet -- --csv > target-traffic.csv
```

Lihat semua opsi:

```bash
cargo run --quiet -- --help
```

## Contoh output

Output teks dengan data bawaan:

```text
Kalkulator Target Traffic dan Konversi
======================================

Input:
Pengunjung per bulan                  : 12.000 pengunjung
Konversi sekarang                     : 1,80%
Nilai pesanan rata-rata               : Rp 85.000
Target omzet bulanan                  : Rp 25.000.000
Biaya per kunjungan                   : Rp 250
Margin kotor                          : 30,00%

Posisi sekarang:
Pengunjung per hari                   : 400 pengunjung
Pesanan per bulan (perkiraan)         : 216 pesanan
Pesanan per hari                      : 7,2 pesanan
Omzet bulan ini                       : Rp 18.360.000
Kekurangan ke target                  : Rp 6.640.000
Celah ke target                       : 26,56% dari target

Kebutuhan target:
Pesanan dibutuhkan                    : 295 pesanan
Konversi dibutuhkan                   : 2,46%
Selisih konversi                      : +0,66 poin (+36,57%)
Pengunjung dibutuhkan (konversi tetap): 16.389 pengunjung
Tambahan pengunjung                   : 4.389 pengunjung
Kelipatan pengunjung                  : 1,37x
Biaya iklan tambahan                  : Rp 1.097.250
Total biaya kunjungan di target       : Rp 4.097.250

Margin dan iklan:
Laba kotor per pesanan                : Rp 25.500
Batas biaya per kunjungan             : Rp 459
Konversi impas iklan                  : 0,98%
Biaya kunjungan bulan ini             : Rp 3.000.000
Kontribusi bulan ini                  : Rp 2.508.000
Kontribusi tambahan ke target         : Rp 894.750
Kontribusi di target                  : Rp 3.402.750
Status iklan                          : Sehat

Status                                : Sedang

Skenario rencana:
Skenario               Konversi    Pengunjung    Tambahan           Biaya  Status
Fokus pengunjung          1,80%        16.389       4.389    Rp 1.097.250  Sedang
Fokus konversi            2,46%        12.000           0            Rp 0  Sedang
Seimbang (+25%)           1,97%        15.000       3.000      Rp 750.000  Ringan

Rekomendasi:
Untuk mencapai omzet Rp 25.000.000 dibutuhkan 295 pesanan per bulan. Dengan
konversi tetap, butuh 16.389 pengunjung (tambahan 4.389 pengunjung), yaitu
biaya iklan tambahan Rp 1.097.250. Alternatifnya naikkan konversi ke 2,46%
(0,66 poin) atau pakai rencana seimbang. Biaya per kunjungan saat ini Rp 250
dan batas agar tetap untung Rp 459. Status iklan Sehat. Rencana seimbang
memakai 15.000 pengunjung dengan konversi 1,97%.
```

Pada contoh bawaan, omzet bulan ini Rp 18.360.000, kurang Rp 6.640.000 dari target
Rp 25.000.000. Target tercapai dengan 295 pesanan: tambah pengunjung menjadi 16.389
orang (biaya iklan tambahan Rp 1.097.250), naikkan konversi menjadi 2,46 persen, atau
pakai rencana seimbang 15.000 pengunjung dengan konversi 1,97 persen. Biaya per
kunjungan Rp 250 masih di bawah batas untung Rp 459, sehingga status iklan Sehat.

Contoh JSON dari `cargo run --quiet -- --json`:

```json
{
  "config": {
    "visitors": 12000,
    "conversion_pct": 1.8,
    "average_order_value": 85000,
    "target_revenue": 25000000,
    "cost_per_visit": 250,
    "gross_margin_pct": 30
  },
  "current": {
    "expected_orders": 216,
    "revenue": 18360000,
    "visitors_per_day": 400,
    "orders_per_day": 7.2,
    "gap_to_target": 6640000,
    "gap_to_target_pct": 26.56
  },
  "target": {
    "orders_needed": 295,
    "required_conversion_pct": 2.458333,
    "conversion_uplift_points": 0.658333,
    "conversion_uplift_pct": 36.574074,
    "visitors_needed": 16389,
    "extra_visitors": 4389,
    "visitor_multiple": 1.36575,
    "extra_visit_budget": 1097250,
    "planned_visit_budget": 4097250
  },
  "profit": {
    "profit_per_order": 25500,
    "max_cost_per_visit": 459,
    "break_even_conversion_pct": 0.980392,
    "current_visit_budget": 3000000,
    "current_contribution": 2508000,
    "incremental_contribution": 894750,
    "planned_contribution": 3402750,
    "status": "Sehat"
  },
  "verdict": "Sedang",
  "scenarios": [
    {
      "key": "fokus_pengunjung",
      "name": "Fokus pengunjung",
      "conversion_pct": 1.8,
      "visitors_needed": 16389,
      "extra_visitors": 4389,
      "extra_visit_budget": 1097250,
      "status": "Sedang"
    },
    {
      "key": "fokus_konversi",
      "name": "Fokus konversi",
      "conversion_pct": 2.458333,
      "visitors_needed": 12000,
      "extra_visitors": 0,
      "extra_visit_budget": 0,
      "status": "Sedang"
    },
    {
      "key": "seimbang_25",
      "name": "Seimbang (+25%)",
      "conversion_pct": 1.966667,
      "visitors_needed": 15000,
      "extra_visitors": 3000,
      "extra_visit_budget": 750000,
      "status": "Ringan"
    }
  ],
  "recommendation": "Untuk mencapai omzet Rp 25.000.000 dibutuhkan 295 pesanan per bulan. Dengan konversi tetap, butuh 16.389 pengunjung (tambahan 4.389 pengunjung), yaitu biaya iklan tambahan Rp 1.097.250. Alternatifnya naikkan konversi ke 2,46% (0,66 poin) atau pakai rencana seimbang. Biaya per kunjungan saat ini Rp 250 dan batas agar tetap untung Rp 459. Status iklan Sehat. Rencana seimbang memakai 15.000 pengunjung dengan konversi 1,97%."
}
```

Nilai `null` muncul jika kebutuhan pengunjung melewati batas hitung 1 triliun
pengunjung. Contoh CSV dari `cargo run --quiet -- --csv`:

```csv
skenario,konversi_persen,pengunjung_dibutuhkan,pengunjung_tambahan,biaya_tambahan,status
fokus_pengunjung,1.80,16389,4389,1097250,Sedang
fokus_konversi,2.46,12000,0,0,Sedang
seimbang_25,1.97,15000,3000,750000,Ringan
```

CSV memakai titik sebagai desimal, tanpa pemisah ribuan, dan tanpa format rupiah.
Baris `fokus_pengunjung` memakai konversi sekarang, baris `fokus_konversi` memakai
pengunjung sekarang, dan baris `seimbang_25` menambah pengunjung 25 persen lalu
menaikkan konversi secukupnya. Sel yang tidak tersedia dibiarkan kosong.

## Format input

Semua input lewat flag. Angka desimal memakai titik, misalnya `1.8`, bukan `1,8`.
Angka rupiah memakai bilangan bulat tanpa titik, misalnya `85000`. Setiap flag bisa
ditulis sebagai `--flag nilai` atau `--flag=nilai`.

| Flag | Default | Arti |
|---|---|---|
| `--pengunjung` | `12000` | Pengunjung toko per bulan, bilangan bulat 1 sampai 1.000.000.000 |
| `--konversi-persen` | `1.8` | Persentase pengunjung yang menjadi pesanan, 0,01 sampai 100 |
| `--nilai-pesanan` | `85000` | Nilai rata-rata per pesanan dalam rupiah, 1 sampai 1.000.000.000 |
| `--target-omzet` | `25000000` | Target omzet bulanan dalam rupiah, 1 sampai 1.000.000.000.000 |
| `--biaya-kunjungan` | `250` | Biaya rata-rata per kunjungan dalam rupiah, 0 sampai 1.000.000.000 |
| `--margin-persen` | `30` | Margin kotor per pesanan dalam persen dari nilai pesanan, 1 sampai 100 |
| `--json` | `false` | Output JSON |
| `--csv` | `false` | Output CSV |
| `-h`, `--help` | `false` | Tampilkan bantuan |

Aturan validasi:

- Semua angka harus valid dan berada dalam rentang di atas. Nilai negatif, nol di
  luar rentang, `NaN`, dan `inf` ditolak.
- Target omzet di bawah omzet sekarang diperbolehkan dan menghasilkan status
  `Tercapai`.
- Pilih salah satu antara `--json` dan `--csv`. Jika keduanya diisi, tool menolak
  dengan pesan error.
- Input yang tidak valid ditolak dengan pesan error dan exit code 2.

## Cara hitung

Notasi:

- `V` = pengunjung per bulan, `c` = konversi dalam persen, `f = c / 100`.
- `A` = nilai pesanan rata-rata, `T` = target omzet bulanan, `p` = biaya per
  kunjungan, `m` = margin kotor dalam persen, `mf = m / 100`.

Posisi sekarang:

- Pesanan perkiraan `= V x f`.
- Omzet `= pesanan x A`.
- Kekurangan omzet `= max(0, T - omzet)`.
- Celah ke target `= kekurangan / T x 100%`.
- Pengunjung per hari `= V / 30`, pesanan per hari `= pesanan / 30`.

Kebutuhan target:

- Pesanan dibutuhkan `= ceil(T / A)`.
- Konversi dibutuhkan `= pesanan dibutuhkan / V x 100%`.
- Selisih konversi `= konversi dibutuhkan - c` dalam poin persen, beserta persentase
  relatif terhadap `c`.
- Pengunjung dibutuhkan `= ceil(pesanan dibutuhkan / f)`.
  Jika target sudah tercapai, pengunjung dibutuhkan diisi `V` dan tambahan 0.
- Tambahan pengunjung `= max(0, pengunjung dibutuhkan - V)`.
- Kelipatan pengunjung `= pengunjung dibutuhkan / V`.
- Biaya iklan tambahan `= tambahan pengunjung x p`.
- Total biaya kunjungan di target `= pengunjung dibutuhkan x p`.

Margin dan iklan:

- Laba kotor per pesanan `= A x mf`.
- Batas biaya per kunjungan `= laba kotor per pesanan x f`.
- Konversi impas iklan `= p / laba kotor per pesanan x 100%`.
- Biaya kunjungan bulan ini `= V x p`.
- Kontribusi bulan ini `= omzet x mf - V x p`.
- Kontribusi di target `= max(omzet, T) x mf - pengunjung dibutuhkan x p`.
- Kontribusi tambahan ke target `= (max(omzet, T) - omzet) x mf - biaya iklan tambahan`.
- Status iklan `Sehat` jika `p <= batas biaya per kunjungan`, selain itu `Rugi`.
  Status `Sehat` juga dipakai jika `p = 0`.

Contoh bawaan:

- `f = 0,018`. Pesanan `= 12.000 x 0,018 = 216`. Omzet
  `= 216 x Rp 85.000 = Rp 18.360.000`. Kekurangan `= Rp 6.640.000` atau
  26,56 persen dari target.
- Pesanan dibutuhkan `= ceil(25.000.000 / 85.000) = ceil(294,1176) = 295`.
- Konversi dibutuhkan `= 295 / 12.000 x 100% = 2,4583%`, naik 0,6583 poin atau
  36,57 persen relatif.
- Pengunjung dibutuhkan `= ceil(295 / 0,018) = ceil(16.388,89) = 16.389`.
  Tambahan `= 16.389 - 12.000 = 4.389` pengunjung dan `4.389 x Rp 250 = Rp 1.097.250`.
  Total biaya kunjungan `= 16.389 x Rp 250 = Rp 4.097.250`.
- Laba kotor per pesanan `= Rp 85.000 x 30% = Rp 25.500`. Batas biaya per kunjungan
  `= Rp 25.500 x 0,018 = Rp 459`. Karena Rp 250 <= Rp 459, status iklan Sehat.
- Konversi impas `= Rp 250 / Rp 25.500 x 100% = 0,98%`.
- Kontribusi bulan ini `= Rp 18.360.000 x 30% - 12.000 x Rp 250`
  `= Rp 5.508.000 - Rp 3.000.000 = Rp 2.508.000`.
- Kontribusi tambahan `= (Rp 25.000.000 - Rp 18.360.000) x 30% - Rp 1.097.250`
  `= Rp 1.992.000 - Rp 1.097.250 = Rp 894.750`.
- Kontribusi di target `= Rp 25.000.000 x 30% - Rp 4.097.250 = Rp 3.402.750`.

Perhitungan memakai nilai yang belum dibulatkan. Rupiah dibulatkan ke rupiah terdekat
untuk tampilan. Persen ditampilkan dua desimal di teks dan CSV. Nilai di JSON adalah
angka mentah yang dibulatkan enam desimal.

## Status

Status utama diambil dari rencana fokus pengunjung, berurutan dari atas ke bawah:

| Status | Syarat | Arti dan tindakan |
|---|---|---|
| Tercapai | Omzet sekarang sama atau lebih besar dari target | Tidak perlu tambahan traffic. Jaga konversi minimum dan kualitas layanan |
| Ringan | Kebutuhan pengunjung paling banyak 1,25 kali pengunjung sekarang | Target dekat. Optimasi listing, iklan kecil, atau perbaikan konversi sudah cukup |
| Sedang | Kebutuhan pengunjung lebih dari 1,25 sampai 2 kali | Perlu rencana traffic dan konversi yang dijalankan rutin |
| Berat | Kebutuhan pengunjung lebih dari 2 sampai 4 kali | Tinjau harga, nilai pesanan, channel traffic, dan proposisi produk |
| Sangat berat | Kebutuhan pengunjung lebih dari 4 kali | Target mahal. Pecah target bulanan atau naikkan nilai pesanan rata-rata |
| Tidak mungkin | Kebutuhan pengunjung melewati batas hitung 1 triliun | Ubah target atau perbaiki data konversi dan nilai pesanan |

Status skenario:

- `Fokus pengunjung` memakai status utama.
- `Fokus konversi` berstatus `Tidak mungkin` jika konversi dibutuhkan di atas 100
  persen atau pengunjung tidak tersedia. Selain itu status mengikuti kelipatan
  konversi dibutuhkan terhadap konversi sekarang.
- `Seimbang (+25%)` menambah pengunjung 25 persen, lalu menghitung konversi yang
  dibutuhkan. Status memakai rasio terbesar antara kelipatan pengunjung dan kelipatan
  konversi. Skenario ini juga berstatus `Tidak mungkin` jika konversinya di atas 100
  persen.

Batas rasio status sama dengan tabel utama: paling banyak 1,25 Ringan, sampai 2
Sedang, sampai 4 Berat, lebih dari 4 Sangat berat.

Batas hitung adalah 1.000.000.000.000 pengunjung dan 1.000.000.000.000 pesanan agar
output tetap wajar. Jika kebutuhan melewati batas itu, nilainya dianggap tidak
tersedia.

## Asumsi

- Pengunjung adalah jumlah kunjungan atau sesi bulanan yang dilaporkan seller center
  atau dashboard iklan. Jika platform menghitung pengunjung unik dengan cara berbeda,
  angka konversi juga mengikuti definisi platform tersebut.
- Konversi dihitung sebagai pesanan dibagi pengunjung pada periode yang sama. Semua
  pengunjung dianggap punya peluang konversi yang sama dan konversi tidak berubah
  setelah traffic ditambah.
- Nilai pesanan rata-rata dianggap tetap. Jika tambahan traffic membawa pembeli dengan
  nilai pesanan lebih rendah, omzet aktual bisa di bawah perkiraan.
- Biaya per kunjungan adalah biaya rata-rata gabungan untuk semua kunjungan, misalnya
  iklan, affiliate, atau biaya promosi lain dibagi jumlah kunjungan. Kunjungan organik
  juga diberi biaya rata-rata yang sama agar perhitungan tetap sederhana. Jika Anda
  hanya ingin menghitung kunjungan berbayar, isi pengunjung dan biaya dari channel
  berbayar saja.
- Margin kotor adalah persentase nilai pesanan yang tersisa setelah HPP, kemasan,
  biaya marketplace, dan biaya variabel lain, sebelum biaya iklan. Jika Anda memasukkan
  margin sebelum biaya marketplace, kontribusi dan batas biaya per kunjungan akan
  terlihat lebih besar dari kenyataan.
- Status iklan hanya membandingkan biaya per kunjungan dengan laba kotor per pesanan
  dikali konversi. Tool tidak memodelkan biaya tetap, biaya admin bulanan, atau pajak.
- Target dianggap linear dalam satu bulan dan tidak memodelkan musim, hari besar,
  flash sale, atau kenaikan konversi dari pengunjung berulang.
- Pembulatan pesanan dan pengunjung memakai pembulatan ke atas agar target tidak
  kurang. Nilai uang dan persen yang ditampilkan dibulatkan untuk tampilan, sedangkan
  perhitungan internal memakai nilai mentah.
- Tool tidak menyarankan membeli traffic palsu, memanipulasi pesanan, atau melanggar
  aturan marketplace. Periksa kebijakan iklan dan promosi platform Anda sebelum
  menaikkan budget atau memberi insentif pesanan.
- Tool tidak terhubung ke API marketplace, tidak menyimpan data, dan tidak mengirim
  data ke mana pun.

## Test

```bash
cd 101-kalkulator-target-traffic
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

Test memakai `#[cfg(test)]` dan mencakup 29 kasus: perhitungan bawaan, konsistensi
margin dan kontribusi, tiga skenario rencana, target yang sudah tercapai, target dekat,
konversi fokus yang tidak mungkin, kebutuhan pengunjung melewati batas hitung, biaya
kunjungan mahal, biaya kunjungan nol, target sangat berat, seluruh validasi input
termasuk nilai negatif dan non-finite, rekomendasi tanpa em dash atau en dash, format
angka Indonesia, output teks, JSON, CSV, sel kosong saat nilai tidak tersedia, parsing
flag dengan spasi dan tanda sama dengan, konflik `--json` dan `--csv`, flag tidak
dikenal, nilai yang hilang, dan teks bantuan.

## Struktur

```text
101-kalkulator-target-traffic/
├── Cargo.toml
├── src/
│   ├── main.rs     Entry point, pemilihan format output, exit code
│   ├── lib.rs      Modul publik
│   ├── funnel.rs   Logika murni: validasi, hitungan target, profit, skenario
│   ├── cli.rs      Parsing argumen dan teks bantuan
│   ├── format.rs   Format angka, rupiah, persen, dan desimal CSV
│   └── output.rs   Penulis output teks, JSON, dan CSV
└── README.md
```

## Catatan

Hitung dua jalur sebelum menaikkan budget: tambahan pengunjung dan kenaikan konversi.
Pada contoh bawaan, menambah 4.389 pengunjung dengan Rp 250 per kunjungan butuh
Rp 1.097.250, sedangkan menaikkan konversi ke 2,46 persen tidak menambah biaya iklan
tetapi menuntut perbaikan foto, harga, deskripsi, ulasan, dan kecepatan kirim. Rencana
seimbang sering lebih realistis karena tidak menaruh semua beban pada satu tuas.

Selalu cek batas biaya per kunjungan. Jika biaya per kunjungan melewati batas untung,
menambah traffic hanya memperbesar rugi. Turunkan biaya iklan, naikkan nilai pesanan,
atau perbaiki konversi lebih dulu.

Simpan output JSON atau CSV sebagai catatan rencana bulanan. Saat pengunjung, konversi,
atau nilai pesanan berubah, jalankan ulang tool dengan angka terbaru. Bandingkan
realisasi dengan rencana untuk melihat apakah target perlu diubah.

## Lisensi

MIT, mengikuti lisensi repository.
