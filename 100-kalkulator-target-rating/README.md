# Kalkulator Target Rating Toko

CLI untuk merencanakan kenaikan rating toko marketplace. Tool menghitung berapa ulasan
baru yang dibutuhkan agar rating tampil di pembeli mencapai target, berapa pembeli yang
harus diminta ulasan, berapa bulan waktu yang dibutuhkan, berapa biaya program
permintaan ulasan, dan berapa ulasan bintang 1 yang masih bisa ditoleransi setelah target
tercapai.

Tool ini fokus pada rencana rating toko secara aritmetika. Berbeda dari
[Pelacak Ulasan Palsu](../43-pelacak-ulasan-palsu/) yang menyelidiki dugaan serangan
ulasan bintang 1, dari [Kalkulator Nilai Pelanggan Ulang](../81-kalkulator-nilai-pelanggan-ulang/)
yang menghitung nilai pelanggan, dan dari [Pemeriksa Kata Terlarang](../86-pemeriksa-kata-terlarang/)
yang memeriksa teks listing. Tool ini tidak membeli ulasan, tidak menghapus ulasan, dan
tidak terhubung ke marketplace.

## Masalah yang dipecahkan

Banyak seller hanya melihat rating toko turun dari 4,80 ke 4,75 lalu menebak-nebak
berapa ulasan bintang 5 yang perlu dikumpulkan. Tebakan sering salah karena rata-rata
rating bersifat tertimbang oleh jumlah ulasan lama:

- Toko dengan 120 ulasan dan rating 4,60 butuh 90 sampai 120 ulasan baru untuk naik ke
  4,80, bukan 5 atau 10 ulasan.
- Rating yang ditampilkan pembeli biasanya dibulatkan dua desimal. Ambang tampil untuk
  target 4,80 adalah 4,795, sehingga jumlah ulasan untuk tampil bisa berbeda dari jumlah
  untuk rata-rata tepat 4,80.
- Semakin dekat target ke 5,00, semakin besar jumlah ulasan yang dibutuhkan. Rata-rata
  ulasan baru 4,90 tidak cukup untuk target 4,95 dengan cepat.
- Program permintaan ulasan punya tingkat respons. Untuk mendapat 115 ulasan dengan
  respons 10 persen, seller harus menghubungi 1.150 pembeli.
- Biaya program bisa dihitung dari biaya per pembeli yang dihubungi, misalnya kartu
  ucapan, stiker, pesan tindak lanjut, atau voucher yang diizinkan platform.
- Setelah target tercapai, satu ulasan bintang 1 bisa langsung menjatuhkan rating tampil
  di bawah target jika bantalannya masih nol.

Tool ini menjawab pertanyaan praktis:

- Berapa rating sekarang, total nilai bintang, dan ambang tampil untuk target?
- Berapa ulasan baru yang dibutuhkan untuk menampilkan target?
- Berapa ulasan baru untuk rata-rata yang tepat sama dengan target?
- Berapa total ulasan setelah target tercapai?
- Berapa pembeli yang harus dihubungi pada tingkat respons tertentu?
- Berapa bulan waktu yang dibutuhkan pada jumlah pesanan per bulan?
- Berapa biaya per ulasan tambahan dan total biaya program?
- Apa yang terjadi jika rata-rata ulasan baru hanya 4,90 atau 4,80?
- Berapa ulasan bintang 1 yang masih ditoleransi sebelum rating tampil turun?
- Berapa ulasan bintang 5 yang dibutuhkan untuk pulih setelah satu bintang 1?

## Cara run

Butuh Rust 1.75 atau lebih baru. Tidak ada dependency dari crates.io.

```bash
cd 100-kalkulator-target-rating
cargo build --release
```

Build menghasilkan binary di `target/release/kalkulator-target-rating`. Jalankan langsung
dengan `cargo run`, atau pakai binary hasil build:

```bash
./target/release/kalkulator-target-rating
```

## Contoh perintah

Pakai contoh bawaan: rating sekarang 4,60 dari 120 ulasan, target tampil 4,80, rata-rata
ulasan baru 5,00 bintang, 200 pesanan selesai per bulan, tingkat respons ulasan 10
persen, dan biaya Rp 1.500 per pembeli yang dihubungi.

```bash
cargo run --quiet
```

Ubah kondisi toko:

```bash
cargo run --quiet -- --rating-sekarang 4.5 --jumlah-ulasan 80 --target-rating 4.85
```

Naikkan tingkat respons dan kurangi biaya per kontak:

```bash
cargo run --quiet -- --respons-persen 20 --biaya-kontak 750
```

Lihat dampak jika ulasan baru hanya rata-rata 4,90:

```bash
cargo run --quiet -- --rating-baru 4.9
```

Lihat toko yang ratingnya sudah di atas target:

```bash
cargo run --quiet -- --rating-sekarang 4.9 --jumlah-ulasan 300 --target-rating 4.8
```

Keluarkan JSON untuk diproses skrip lain:

```bash
cargo run --quiet -- --json
```

Keluarkan CSV untuk spreadsheet:

```bash
cargo run --quiet -- --csv > target-rating.csv
```

Lihat semua opsi:

```bash
cargo run --quiet -- --help
```

## Contoh output

Output teks dengan data bawaan:

```text
Kalkulator Target Rating Toko
=============================

Input:
Rating sekarang                       : 4,60 bintang (120 ulasan)
Target rating tampil                  : 4,80
Rata-rata ulasan baru                 : 5,00 bintang
Pesanan selesai per bulan             : 200 pesanan
Tingkat respons ulasan                : 10,00%
Biaya per pembeli dihubungi           : Rp 1.500

Posisi rating sekarang:
Total nilai bintang                   : 552,00
Ambang tampil target 4,80             : 4,795
Selisih ke target                     : +0,200 poin
Selisih ke ambang tampil              : +0,195 poin

Kebutuhan ulasan:
Ulasan untuk tampil 4,80              : 115 ulasan
Total ulasan setelah tampil           : 235 ulasan
Ulasan untuk rata-rata tepat 4,80     : 120 ulasan
Total ulasan setelah tepat            : 240 ulasan

Program permintaan ulasan:
Pembeli dihubungi (tampil)            : 1.150 pembeli
Waktu ke target tampil                : 5,8 bulan
Biaya per ulasan tambahan             : Rp 15.000
Total biaya ke target tampil          : Rp 1.725.000
Pembeli dihubungi (tepat)             : 1.200 pembeli
Waktu ke target tepat                 : 6,0 bulan
Total biaya ke target tepat           : Rp 1.800.000

Batas bintang 1:
Bintang 1 yang ditoleransi            : 0 ulasan
Pemulihan setelah 1 bintang 1         : 18 ulasan bintang 5
Status                                : Wajar

Skenario rata-rata ulasan baru:
Rata-rata     Ulasan    Pembeli     Bulan           Biaya  Status
  5,00 *  115 ulasan  1.150 pembeli       5,8    Rp 1.725.000  Wajar
    4,90  223 ulasan  2.230 pembeli      11,2    Rp 3.345.000  Lama
    4,80  4.680 ulasan  46.800 pembeli     234,0   Rp 70.200.000  Sangat lama
* = rata-rata ulasan baru yang sedang dipakai

Rekomendasi:
Rating tampil 4,80 tercapai setelah 115 ulasan baru rata-rata 5,00 bintang.
Dengan tingkat respons 10,00%, hubungi 1.150 pembeli selama 5,8 bulan dengan
biaya Rp 1.725.000. Rata-rata tepat 4,80 butuh 120 ulasan (1.200 pembeli, 6,0
bulan). Bantalan masih nol: 1 ulasan bintang 1 langsung menurunkan rating di
bawah target dan butuh 18 ulasan bintang 5 untuk pulih.
```

Pada contoh bawaan, toko perlu 115 ulasan baru agar rating tampil 4,80, atau 120
ulasan baru untuk rata-rata tepat 4,80. Dengan respons 10 persen dan 200 pesanan per
bulan, program memerlukan 1.150 pembeli dihubungi selama 5,8 bulan dengan biaya
Rp 1.725.000. Setelah target tampil tercapai, belum ada bantalan bintang 1: satu
ulasan bintang 1 langsung menurunkan rating tampil di bawah target dan butuh 18
ulasan bintang 5 untuk kembali.

Contoh JSON dari `cargo run --quiet -- --json`:

```json
{
  "config": {
    "current_rating": 4.6,
    "review_count": 120,
    "target_rating": 4.8,
    "new_review_rating": 5,
    "orders_per_month": 200,
    "response_rate_pct": 10,
    "cost_per_contact": 1500
  },
  "current": {
    "rating_sum": 552,
    "display_threshold": 4.795,
    "gap_to_target": 0.2,
    "gap_to_display_target": 0.195
  },
  "display_target": {
    "required_reviews": 115,
    "total_reviews_after": 235,
    "contacts": 1150,
    "months": 5.75,
    "total_cost": 1725000,
    "status": "Wajar",
    "cost_per_review": 15000
  },
  "exact_target": {
    "required_reviews": 120,
    "total_reviews_after": 240,
    "contacts": 1200,
    "months": 6,
    "total_cost": 1800000,
    "status": "Wajar"
  },
  "buffer": {
    "tolerated_one_star": 0,
    "recovery_five_star": 18
  },
  "verdict": "Wajar",
  "scenarios": [
    {
      "new_review_rating": 5,
      "required_reviews": 115,
      "contacts": 1150,
      "months": 5.75,
      "total_cost": 1725000,
      "is_actual": true,
      "status": "Wajar"
    },
    {
      "new_review_rating": 4.9,
      "required_reviews": 223,
      "contacts": 2230,
      "months": 11.15,
      "total_cost": 3345000,
      "is_actual": false,
      "status": "Lama"
    },
    {
      "new_review_rating": 4.8,
      "required_reviews": 4680,
      "contacts": 46800,
      "months": 234,
      "total_cost": 70200000,
      "is_actual": false,
      "status": "Sangat lama"
    }
  ],
  "recommendation": "Rating tampil 4,80 tercapai setelah 115 ulasan baru rata-rata 5,00 bintang. Dengan tingkat respons 10,00%, hubungi 1.150 pembeli selama 5,8 bulan dengan biaya Rp 1.725.000. Rata-rata tepat 4,80 butuh 120 ulasan (1.200 pembeli, 6,0 bulan). Bantalan masih nol: 1 ulasan bintang 1 langsung menurunkan rating di bawah target dan butuh 18 ulasan bintang 5 untuk pulih."
}
```

Nilai `null` muncul jika target tidak mungkin dicapai dengan rata-rata ulasan baru yang
diisi, misalnya `--rating-baru 4.5` untuk target 4,80. Contoh CSV dari
`cargo run --quiet -- --csv`:

```csv
jenis,target,rating_baru,ulasan_dibutuhkan,pembeli_dihubungi,bulan,biaya_total,status
tampil,4.80,5.00,115,1150,5.75,1725000,Wajar
tepat,4.80,5.00,120,1200,6.00,1800000,Wajar
skenario_5.00,4.80,5.00,115,1150,5.75,1725000,Wajar
skenario_4.90,4.80,4.90,223,2230,11.15,3345000,Lama
skenario_4.80,4.80,4.80,4680,46800,234.00,70200000,Sangat lama
```

CSV memakai titik sebagai desimal, tanpa pemisah ribuan, dan tanpa format rupiah. Kolom
`jenis` berisi `tampil`, `tepat`, atau `skenario_<rata-rata>`. Baris `tampil` adalah
rencana ke rating yang tampil di pembeli, baris `tepat` adalah rencana ke rata-rata tepat
target, dan baris `skenario_` adalah pembanding rata-rata ulasan baru. Sel yang tidak
tersedia pada target yang tidak mungkin dibiarkan kosong.

## Format input

Semua input lewat flag. Angka desimal memakai titik, misalnya `4.8`, bukan `4,8`. Angka
rupiah memakai bilangan bulat tanpa titik, misalnya `1500`. Setiap flag bisa ditulis
sebagai `--flag nilai` atau `--flag=nilai`.

| Flag | Default | Arti |
|---|---|---|
| `--rating-sekarang` | `4.6` | Rating rata-rata sekarang, 0 sampai 5. Isi 0 hanya jika jumlah ulasan 0 |
| `--jumlah-ulasan` | `120` | Jumlah ulasan sekarang, bilangan bulat 0 sampai 1.000.000.000 |
| `--target-rating` | `4.8` | Target rating yang tampil di pembeli, 1 sampai 5, biasanya dua desimal |
| `--rating-baru` | `5.0` | Perkiraan rata-rata rating ulasan baru, 1 sampai 5 |
| `--pesanan-bulan` | `200` | Pesanan selesai per bulan, bilangan bulat 1 sampai 10.000.000 |
| `--respons-persen` | `10` | Persentase pembeli yang meninggalkan ulasan setelah diminta, 0,1 sampai 100 |
| `--biaya-kontak` | `1500` | Biaya per pembeli yang dihubungi dalam rupiah, 0 sampai 1.000.000.000 |
| `--json` | `false` | Output JSON |
| `--csv` | `false` | Output CSV |
| `-h`, `--help` | `false` | Tampilkan bantuan |

Aturan validasi:

- Jika `--jumlah-ulasan` 0, `--rating-sekarang` harus 0. Jika ada ulasan, rating sekarang
  harus antara 1 dan 5.
- Target rating di bawah rating sekarang diperbolehkan dan menghasilkan status
  `Sudah tercapai`.
- Target rating 5,00 diperbolehkan. Rata-rata tepat 5,00 tidak mungkin dicapai jika ada
  ulasan di bawah 5, tetapi tampilan 5,00 bisa dicapai dengan cukup banyak ulasan
  bintang 5.
- Pilih salah satu antara `--json` dan `--csv`. Jika keduanya diisi, tool menolak dengan
  pesan error.
- Input yang tidak valid ditolak dengan pesan error dan exit code 2.

## Cara hitung

Notasi:

- `R` = rating sekarang, `N` = jumlah ulasan sekarang.
- `S = R x N` = total nilai bintang sekarang.
- `T` = target rating, `r` = rata-rata rating ulasan baru.
- `A = T - 0,005` = ambang minimum agar rating tampil dibulatkan menjadi `T` pada dua
  desimal.
- `q` = tingkat respons dalam persen, `O` = pesanan selesai per bulan, `c` = biaya per
  pembeli yang dihubungi.

Ulasan yang dibutuhkan untuk mencapai ambang `X`:

- Jika toko sudah punya ulasan dan `S / N >= X`, kebutuhan ulasan 0.
- Jika `r <= X`, target tidak mungkin dicapai dengan rata-rata ulasan baru tersebut.
- Selain itu, kebutuhan ulasan mentah `= (X x N - S) / (r - X)`, dibulatkan ke atas ke
  bilangan bulat, minimal 1 jika target belum tercapai.
- Kebutuhan untuk tampil memakai `X = A`. Kebutuhan untuk rata-rata tepat memakai `X = T`.

Program permintaan ulasan (memakai rencana tampil):

- Pembeli dihubungi `= ceil(ulasan dibutuhkan x 100 / q)`.
- Waktu `= pembeli dihubungi / O` bulan.
- Biaya per ulasan tambahan `= c / (q / 100)`.
- Total biaya `= pembeli dihubungi x c`.
- Total ulasan setelah target `= N + ulasan dibutuhkan`.

Bantalan bintang 1 (memakai state setelah rencana tampil tercapai):

- Jumlah ulasan setelah target `N' = N + x`, total nilai `S' = S + x x r`.
- Ulasan bintang 1 yang ditoleransi `= floor((S' - A x N') / (A - 1))`, minimal 0. Ini
  adalah jumlah ulasan bintang 1 berturut-turut yang masih menjaga rating tampil di
  bawah atau sama dengan target.
- Jika satu ulasan bintang 1 membuat rating di bawah ambang, jumlah ulasan bintang 5
  untuk pulih `= ceil((A x (N' + 1) - (S' + 1)) / (5 - A))`.

Contoh bawaan:

- `S = 4,60 x 120 = 552`. Ambang tampil `A = 4,80 - 0,005 = 4,795`.
- Ulasan untuk tampil `= ceil((4,795 x 120 - 552) / (5 - 4,795))`
  `= ceil(23,4 / 0,205) = ceil(114,146) = 115`.
- Total ulasan `= 120 + 115 = 235`. Rata-rata baru `= 1.127 / 235 = 4,79574`, tampil 4,80.
- Ulasan untuk tepat 4,80 `= ceil((4,80 x 120 - 552) / (5 - 4,80))`
  `= ceil(24 / 0,2) = 120`. Total ulasan menjadi 240.
- Pembeli dihubungi `= ceil(115 x 100 / 10) = 1.150`.
- Waktu `= 1.150 / 200 = 5,75` bulan. Total biaya `= 1.150 x Rp 1.500 = Rp 1.725.000`.
  Biaya per ulasan `= Rp 1.500 / 0,10 = Rp 15.000`.
- Bantalan setelah tampil: `N' = 235`, `S' = 1.127`. Bintang 1 ditoleransi
  `= floor((1.127 - 4,795 x 235) / (4,795 - 1)) = floor(0,175 / 3,795) = 0`.
- Pulih setelah satu bintang 1: state menjadi `N = 236`, `S = 1.128`. Ulasan bintang 5
  dibutuhkan `= ceil((4,795 x 236 - 1.128) / (5 - 4,795))`
  `= ceil(3,62 / 0,205) = ceil(17,659) = 18`.

Perhitungan memakai nilai yang belum dibulatkan. Rupiah dibulatkan ke rupiah terdekat
untuk tampilan. Persen ditampilkan dua desimal. Waktu ditampilkan satu desimal di teks
dan dua desimal di CSV. Nilai bintang dan rupiah di JSON adalah angka mentah sebelum
pembulatan tampilan.

## Status

Status utama diambil dari rencana tampil, berurutan dari atas ke bawah:

| Status | Syarat | Arti dan tindakan |
|---|---|---|
| Sudah tercapai | Rating sekarang dengan ulasan sudah di atas atau sama dengan ambang tampil target | Tidak perlu menambah ulasan. Jaga kualitas dan bantalan bintang 1 |
| Tidak mungkin | Rata-rata ulasan baru sama atau di bawah ambang tampil, atau kebutuhan melebihi batas hitung | Naikkan kualitas layanan agar ulasan baru lebih tinggi, atau turunkan target |
| Cepat | Waktu sampai target tampil 2 bulan atau kurang | Program permintaan ulasan bisa dijalankan singkat |
| Wajar | Waktu lebih dari 2 sampai 6 bulan | Perlu program rutin, bukan kampanye sekali jalan |
| Lama | Waktu lebih dari 6 sampai 12 bulan | Tinjau apakah target terlalu tinggi atau respons terlalu rendah |
| Sangat lama | Waktu lebih dari 12 bulan | Target mahal untuk dikejar. Fokus ke perbaikan layanan dan ulasan organik |

Batas hitung adalah 1.000.000.000 ulasan dan 1.000.000.000.000 pembeli dihubungi agar
output tetap wajar. Jika kebutuhan melewati batas itu, nilainya dianggap tidak tersedia.

## Skenario rata-rata ulasan baru

Tabel selalu memuat rata-rata 5,00, 4,90, dan 4,80. Jika `--rating-baru` tidak ada di
daftar itu, nilai aktual ditambahkan dan urutannya dirapikan dari tinggi ke rendah. Tanda
bintang menandai baris yang sedang dipakai.

Tabel ini menunjukkan bahwa target yang dekat ke 5,00 sangat sensitif terhadap kualitas
ulasan baru. Pada contoh bawaan, rata-rata 4,90 membutuhkan 223 ulasan atau 11,2 bulan,
sedangkan rata-rata 4,80 membutuhkan 4.680 ulasan atau 234 bulan. Jika ulasan baru sering
bintang 4, target 4,80 lebih realistis dikejar dengan memperbaiki layanan daripada
menambah volume permintaan ulasan.

## Asumsi

- Rating toko dihitung sebagai rata-rata aritmetika sederhana dari semua ulasan yang
  dihitung marketplace. Beberapa platform bisa menyembunyikan, menghapus, atau memberi
  bobot berbeda pada ulasan tertentu. Tool tidak memodelkan bobot internal tersebut.
- Rating yang tampil di pembeli dibulatkan ke dua desimal. Ambang tampil memakai
  `target - 0,005`, misalnya target 4,80 berarti rata-rata minimal 4,795. Jika platform
  Anda menampilkan satu desimal atau memakai aturan pembulatan lain, sesuaikan target
  atau hitung ulang manual.
- Semua ulasan baru dianggap punya rata-rata `r` yang sama. Dalam praktik, sebagian
  pembeli memberi bintang 4 atau lebih rendah. Skenario tabel membantu melihat rentangnya.
- Jumlah ulasan lama tidak berubah. Ulasan yang dihapus, disembunyikan, atau kedaluwarsa
  tidak dimodelkan.
- Tingkat respons `q` adalah persentase pembeli yang benar-benar meninggalkan ulasan
  setelah dihubungi. Pembeli yang sudah pernah memberi ulasan tidak dihitung terpisah.
  Jika program hanya menyasar pembeli baru, kurangi `--pesanan-bulan` sesuai target.
- Biaya per kontak `c` mencakup semua biaya rata-rata untuk satu pembeli yang diminta
  ulasan, misalnya kartu, stiker, pesan, atau voucher yang diizinkan platform. Total
  biaya mengasumsikan semua pembeli yang dihubungi dikenai biaya yang sama.
- Tool tidak memodelkan ulasan bintang 2, 3, atau 4 secara terpisah. Satu ulasan bintang
  1 dihitung sebagai nilai 1, dan pemulihan memakai ulasan bintang 5.
- Tool tidak menyarankan membeli ulasan palsu, menyuap pembeli, atau memanipulasi ulasan.
  Periksa aturan marketplace Anda sebelum memberi insentif atau menghubungi pembeli.
  Biaya program sebaiknya hanya untuk hal yang diizinkan.
- Program permintaan ulasan tidak mengubah jumlah pesanan. Model tidak memprediksi
  kenaikan penjualan setelah rating naik.
- Tool tidak terhubung ke API marketplace, tidak menyimpan data, dan tidak mengirim data
  ke mana pun.

## Test

```bash
cd 100-kalkulator-target-rating
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

Test memakai `#[cfg(test)]` dan mencakup 38 kasus: rencana bawaan, perbedaan target
tampil dan target tepat, bantalan bintang 1, urutan skenario dan penambahan rata-rata
khusus, target yang sudah tercapai, toko tanpa ulasan, target 5,00, rata-rata ulasan
baru yang sama dengan target, rata-rata di bawah ambang, biaya nol, respons tinggi,
respons minimum, batas status, seluruh validasi input termasuk nilai non-finite dan
kombinasi tidak valid, rekomendasi, format angka Indonesia, output teks, JSON, CSV,
parsing flag dengan spasi dan tanda sama dengan, konflik `--json` dan `--csv`, flag
tidak dikenal, nilai yang hilang, serta larangan em dash dan en dash pada output.

## Struktur

```text
100-kalkulator-target-rating/
├── Cargo.toml
├── src/
│   ├── main.rs     Entry point, pemilihan format output, exit code
│   ├── lib.rs      Modul publik
│   ├── rating.rs   Logika murni: validasi, kebutuhan ulasan, program, bantalan, skenario
│   ├── cli.rs      Parsing argumen dan teks bantuan
│   ├── format.rs   Format angka, rupiah, persen, dan desimal CSV
│   └── output.rs   Penulis output teks, JSON, dan CSV
└── README.md
```

## Catatan

Naikkan rating dengan memperbaiki hal yang dikeluhkan pembeli: kecepatan kirim, kualitas
packing, keakuratan deskripsi, dan respons komplain. Program permintaan ulasan hanya
mempercepat pengumpulan ulasan dari pembeli yang memang puas. Jika ulasan baru sering
bernilai rendah, menambah jumlah kontak tidak akan menutup selisih menuju target.

Selalu hitung dua angka sebelum menyetujui target: jumlah ulasan minimum dan waktu yang
dibutuhkan. Target 4,90 dari toko dengan 100 ulasan dan rating 4,60 butuh ratusan ulasan,
sedangkan target 4,75 bisa tercapai dalam puluhan ulasan. Pilih target yang bisa
dijalankan dengan tenaga dan kas yang tersedia.

Simpan output JSON atau CSV sebagai catatan rencana. Saat jumlah ulasan bertambah,
jalankan ulang tool dengan angka terbaru. Perbandingan bulanan menunjukkan apakah
kualitas ulasan baru sesuai asumsi atau perlu perbaikan layanan.

## Lisensi

MIT, mengikuti lisensi repository.
