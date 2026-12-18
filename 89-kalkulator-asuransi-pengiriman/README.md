# Kalkulator Asuransi Pengiriman

CLI untuk memutuskan apakah asuransi pengiriman layak dibeli. Tool ini menghitung premi per
pesanan, perkiraan insiden dan klaim yang disetujui, pemulihan dari asuransi, biaya
administrasi klaim, lalu membandingkan total biaya bulanan dengan dan tanpa asuransi. Hasilnya
berupa status Layak, Layak tipis, atau Tidak layak, titik impas risiko, premi maksimum yang
masih masuk akal, dan tabel skenario risiko.

Berbeda dari [Klaim Paket Hilang](../40-klaim-paket-hilang/) yang menghitung kerugian satu
paket dan menyusun surat klaim, tool ini menjawab pertanyaan sebelum insiden terjadi: beli
asuransi atau tanggung risiko sendiri. Berbeda juga dari
[Biaya Retur Tracker](../31-biaya-retur-tracker/) yang menghitung biaya retur setelah barang
kembali, dari [Pemeriksa Ongkir Volumetrik](../60-pemeriksa-ongkir-volumetrik/) yang mengaudit
tagihan berat dan dimensi, dan dari [Biaya Total Marketplace](../36-biaya-total-marketplace/)
yang menjumlahkan semua potongan platform. Fokus tool ini adalah premi asuransi, ekspektasi
klaim, dan titik impas risiko per pesanan.

## Masalah yang dipecahkan

Asuransi pengiriman dijual per pesanan dengan premi kecil, sering 0,3 sampai 1 persen dari
nilai barang, kadang dengan minimum tertentu. Karena kecil, premi sering dianggap biaya yang
wajib dibayar. Padahal totalnya bisa puluhan juta rupiah per tahun, sementara klaim yang
disetujui belum tentu menutup premi dan biaya mengurus klaim.

Yang sering tidak dihitung seller:

- Premi dihitung dari nilai barang, bukan dari HPP, sehingga terasa lebih besar dari margin.
- Tidak semua klaim disetujui. Klaim ditolak tetap memakan waktu dan biaya administrasi.
- Ganti rugi dibatasi nilai barang, batas ganti polis, dan kerugian sebenarnya.
- Potongan klaim dan biaya administrasi mengurangi manfaat asuransi.
- Risiko klaim berbeda per kategori. Produk pecah belah dan elektronik jauh lebih rentan
  daripada pakaian.
- Titik impas risiko jarang diketahui, sehingga seller tidak punya ambang keputusan.
- Premi maksimum yang masih layak tidak pernah dihitung sebelum memperpanjang polis.
- Keputusan diperpanjang atau tidak sering hanya berdasarkan perasaan setelah satu insiden.

Tool ini menjawab pertanyaan praktis:

- Berapa premi asuransi per pesanan dan per bulan?
- Berapa insiden dan klaim disetujui yang diperkirakan setiap bulan?
- Berapa pemulihan dari asuransi setelah potongan dan batas ganti?
- Berapa biaya tanpa asuransi dan dengan asuransi?
- Apakah asuransi menghemat uang atau justru menambah biaya?
- Pada risiko berapa asuransi mulai impas?
- Berapa premi maksimum yang masih layak dibayar?
- Bagaimana keputusan berubah pada risiko 0,2 sampai 5 persen?
- Berapa selisih biaya per tahun jika polis diperpanjang?

## Cara run

Butuh Rust 1.75 atau lebih baru. Tidak ada dependency dari crates.io.

```bash
cd 89-kalkulator-asuransi-pengiriman
cargo build --release
```

Build menghasilkan binary di `target/release/kalkulator-asuransi-pengiriman`. Jalankan
langsung dengan `cargo run`, atau pakai binary hasil build:

```bash
./target/release/kalkulator-asuransi-pengiriman
```

## Contoh perintah

Pakai contoh bawaan: 2.000 pesanan per bulan, nilai barang Rp 250.000, premi 0,5 persen,
risiko klaim 1 persen, dan klaim disetujui 85 persen.

```bash
cargo run --quiet
```

Uji produk yang lebih murah dengan risiko rendah:

```bash
cargo run --quiet -- --nilai-barang 120000 --risiko-persen 0.3
```

Uji produk rentan dengan nilai tinggi dan batas ganti kecil:

```bash
cargo run --quiet -- --nilai-barang 800000 --kerugian-rata 850000 \
  --batas-ganti 500000 --risiko-persen 2.5
```

Ubah premi dan biaya klaim:

```bash
cargo run --quiet -- --premi-persen 0.8 --premi-minimum 2000 --biaya-klaim 25000
```

Lihat dampak potongan klaim:

```bash
cargo run --quiet -- --potongan-klaim 50000 --disetujui-persen 70
```

Keluarkan JSON untuk diproses skrip lain:

```bash
cargo run --quiet -- --json
```

Keluarkan CSV untuk spreadsheet:

```bash
cargo run --quiet -- --csv > asuransi-pengiriman.csv
```

Lihat semua opsi:

```bash
cargo run --quiet -- --help
```

## Contoh output

Output teks dengan data bawaan:

```text
Kalkulator Asuransi Pengiriman
================================

Input:
Pesanan per bulan                     : 2.000 pesanan
Nilai barang per pesanan              : Rp 250.000
Premi asuransi                        : 0,50% dari nilai barang
Premi minimum per pesanan             : Rp 1.000
Batas ganti per klaim                 : Rp 1.000.000
Potongan klaim                        : Rp 0
Risiko klaim per pesanan              : 1,00%
Kerugian rata-rata per insiden        : Rp 260.000
Klaim disetujui                       : 85,00%
Biaya administrasi klaim              : Rp 15.000

Premi dan klaim:
Premi per pesanan                     : Rp 1.250
Premi per bulan                       : Rp 2.500.000
Premi per tahun                       : Rp 30.000.000
Insiden per bulan                     : 20,00 insiden
Klaim disetujui per bulan             : 17,00 klaim
Klaim ditolak per bulan               : 3,00 klaim
Ganti per klaim disetujui             : Rp 250.000
Kekurangan ganti per klaim            : Rp 10.000
Pemulihan per bulan                   : Rp 4.250.000
Biaya administrasi klaim per bulan    : Rp 300.000

Perbandingan biaya per bulan:
Tanpa asuransi                        : Rp 5.200.000
Dengan asuransi                       : Rp 3.750.000
Selisih                               : Rp 1.450.000
Selisih per tahun                     : Rp 17.400.000
Status                                : Layak

Titik impas:
Titik impas risiko                    : 0,63%
Risiko saat ini                       : 1,00%
Premi maksimum per pesanan            : Rp 1.975
Premi maksimum per bulan              : Rp 3.950.000
Rasio premi terhadap maksimum         : 63,29%

Skenario risiko:
  Risiko   Insiden    Tanpa asuransi   Dengan asuransi           Selisih  Status
   0,20%      4,00      Rp 1.040.000      Rp 2.750.000     -Rp 1.710.000  Tidak layak
   0,50%     10,00      Rp 2.600.000      Rp 3.125.000       -Rp 525.000  Tidak layak
 1,00% *     20,00      Rp 5.200.000      Rp 3.750.000      Rp 1.450.000  Layak
   1,50%     30,00      Rp 7.800.000      Rp 4.375.000      Rp 3.425.000  Layak
   2,00%     40,00     Rp 10.400.000      Rp 5.000.000      Rp 5.400.000  Layak
   3,00%     60,00     Rp 15.600.000      Rp 6.250.000      Rp 9.350.000  Layak
   5,00%    100,00     Rp 26.000.000      Rp 8.750.000     Rp 17.250.000  Layak
* = risiko yang sedang dipakai

Rekomendasi:
Asuransi layak dibeli untuk data ini. Perkiraan penghematan Rp 1.450.000 per
bulan atau Rp 17.400.000 per tahun setelah premi dan biaya klaim. Titik impas
risiko 0,63% per pesanan, sedangkan risiko saat ini 1,00%. Premi maksimum yang
masih layak Rp 1.975 per pesanan atau Rp 3.950.000 per bulan.
```

Pada contoh bawaan, premi Rp 1.250 per pesanan terlihat kecil, tetapi totalnya Rp 2.500.000
per bulan. Dengan risiko 1 persen, pemulihan yang diharapkan Rp 4.250.000, sehingga asuransi
masih menghemat Rp 1.450.000 per bulan. Jika risiko turun ke 0,3 persen, pemulihan hanya
Rp 1.275.000 dan asuransi berubah menjadi Tidak layak dengan selisih -Rp 1.315.000 per bulan.

Contoh JSON dari `cargo run --quiet -- --json`, dipotong pada bagian skenario:

```json
{
  "config": {
    "orders_per_month": 2000,
    "item_value": 250000,
    "premium_pct": 0.5,
    "premium_min": 1000,
    "coverage_cap": 1000000,
    "deductible": 0,
    "risk_pct": 1,
    "average_loss": 260000,
    "approval_pct": 85,
    "claim_admin": 15000
  },
  "premium": {
    "per_order": 1250,
    "monthly": 2500000,
    "yearly": 30000000
  },
  "claims": {
    "incidents_monthly": 20,
    "approved_monthly": 17,
    "rejected_monthly": 3,
    "compensation_per_claim": 250000,
    "coverage_gap_per_claim": 10000,
    "recovery_monthly": 4250000,
    "admin_monthly": 300000
  },
  "comparison": {
    "without_insurance_monthly": 5200000,
    "with_insurance_monthly": 3750000,
    "savings_monthly": 1450000,
    "savings_yearly": 17400000
  },
  "break_even": {
    "risk_pct": 0.632911,
    "max_premium_per_order": 1975,
    "max_premium_monthly": 3950000,
    "premium_ratio": 0.632911
  },
  "verdict": "Layak",
  "scenarios": [
    {
      "risk_pct": 1,
      "incidents_monthly": 20,
      "premium_monthly": 2500000,
      "admin_monthly": 300000,
      "recovery_monthly": 4250000,
      "cost_without": 5200000,
      "cost_with": 3750000,
      "savings": 1450000,
      "is_actual": true,
      "status": "Layak"
    }
  ],
  "recommendation": "Asuransi layak dibeli untuk data ini. Perkiraan penghematan Rp 1.450.000 per bulan atau Rp 17.400.000 per tahun setelah premi dan biaya klaim. Titik impas risiko 0,63% per pesanan, sedangkan risiko saat ini 1,00%. Premi maksimum yang masih layak Rp 1.975 per pesanan atau Rp 3.950.000 per bulan."
}
```

Output sebenarnya memuat tujuh baris skenario, yaitu risiko 0,2 sampai 5 persen, ditambah
risiko aktual jika belum ada di daftar. Nilai `null` muncul pada `break_even.risk_pct` dan
`break_even.premium_ratio` jika biaya administrasi klaim per insiden sama dengan atau lebih
besar dari pemulihan per insiden, atau jika premi terlalu tinggi untuk ditutup pada risiko
sampai 100 persen.

Contoh CSV dari `cargo run --quiet -- --csv`:

```csv
jenis,risiko_persen,insiden_bulanan,premi_bulanan,biaya_klaim_bulanan,pemulihan_bulanan,biaya_tanpa_asuransi,biaya_dengan_asuransi,selisih_bulanan,status
skenario_0.20,0.20,4.00,2500000,60000,850000,1040000,2750000,-1710000,Tidak layak
skenario_0.50,0.50,10.00,2500000,150000,2125000,2600000,3125000,-525000,Tidak layak
aktual,1.00,20.00,2500000,300000,4250000,5200000,3750000,1450000,Layak
skenario_1.50,1.50,30.00,2500000,450000,6375000,7800000,4375000,3425000,Layak
skenario_2.00,2.00,40.00,2500000,600000,8500000,10400000,5000000,5400000,Layak
skenario_3.00,3.00,60.00,2500000,900000,12750000,15600000,6250000,9350000,Layak
skenario_5.00,5.00,100.00,2500000,1500000,21250000,26000000,8750000,17250000,Layak
```

CSV memakai titik sebagai desimal, tanpa pemisah ribuan, dan tanpa format rupiah. Kolom
`jenis` berisi `aktual` untuk risiko yang dipakai atau `skenario_<risiko>` untuk baris
pembanding. Angka negatif pada `selisih_bulanan` berarti asuransi lebih mahal dari risiko
yang ditanggung sendiri.

## Format input

Semua input lewat flag. Angka desimal memakai titik, misalnya `0.5`. Angka rupiah memakai
bilangan bulat tanpa titik, misalnya `250000`. Setiap flag bisa ditulis sebagai `--flag nilai`
atau `--flag=nilai`.

| Flag | Default | Arti |
|---|---|---|
| `--pesanan-bulan` | `2000` | Pesanan per bulan, 1 sampai 10.000.000 |
| `--nilai-barang` | `250000` | Nilai barang yang diasuransikan per pesanan, 1 sampai 1.000.000.000 |
| `--premi-persen` | `0.5` | Premi dalam persen dari nilai barang, 0 sampai 100 |
| `--premi-minimum` | `1000` | Premi minimum per pesanan, 0 sampai 100.000.000 |
| `--batas-ganti` | `1000000` | Batas ganti per klaim, 1 sampai 1.000.000.000 |
| `--potongan-klaim` | `0` | Potongan per klaim, 0 sampai 1.000.000.000, tidak boleh melebihi batas ganti |
| `--risiko-persen` | `1` | Insiden klaim per pesanan, 0 sampai 100 |
| `--kerugian-rata` | `260000` | Kerugian rata-rata per insiden, termasuk ongkir dan kemasan, 0 sampai 1.000.000.000 |
| `--disetujui-persen` | `85` | Klaim yang disetujui, 0 sampai 100 |
| `--biaya-klaim` | `15000` | Biaya administrasi per klaim yang diajukan, 0 sampai 100.000.000 |
| `--json` | `false` | Output JSON |
| `--csv` | `false` | Output CSV |
| `-h`, `--help` | `false` | Tampilkan bantuan |

Pilih salah satu antara `--json` dan `--csv`. Jika keduanya diisi, tool menolak dengan pesan
error. Tanpa flag format, output berupa teks.

Input yang tidak valid ditolak dengan pesan error dan exit code 2. Tool tidak memanggil
jaringan, tidak menyimpan data, dan tidak mengirim data ke mana pun.

## Cara hitung

Notasi:

- `N` = pesanan per bulan.
- `V` = nilai barang per pesanan.
- `p` = premi dalam persen.
- `Pm` = premi minimum per pesanan.
- `B` = batas ganti per klaim.
- `D` = potongan klaim.
- `r` = risiko klaim dalam persen.
- `L` = kerugian rata-rata per insiden.
- `q` = klaim disetujui dalam persen.
- `A` = biaya administrasi per klaim.

Premi dan ganti rugi:

- Premi per pesanan `P = max(Pm, V * p / 100)`.
- Ganti rugi per klaim `C = max(0, min(V, B, L) - D)`.
- Kekurangan ganti per klaim `= max(0, L - C)`.

Ekspektasi bulanan:

- Insiden `I = N * r / 100`.
- Klaim disetujui `Q = I * q / 100`.
- Klaim ditolak `= I - Q`.
- Pemulihan `R = Q * C`.
- Biaya administrasi `K = I * A`.
- Biaya tanpa asuransi `T = I * L`.
- Biaya dengan asuransi `S = N * P + K + T - R`.
- Selisih `= T - S`. Nilai positif berarti asuransi lebih murah.

Titik impas:

- Pemulihan bersih per insiden `= q / 100 * C - A`.
- Titik impas risiko `= P / pemulihan bersih per insiden * 100`, hanya jika pemulihan bersih
  positif dan hasilnya tidak lebih dari 100 persen.
- Premi maksimum per pesanan `= max(0, r / 100 * pemulihan bersih per insiden)`.
- Premi maksimum per bulan `= premi maksimum per pesanan * N`.
- Rasio premi terhadap maksimum `= P / premi maksimum per pesanan`, jika maksimum positif.

Contoh bawaan:

- `P = max(1.000, 250.000 x 0,5 / 100) = 1.250`.
- `C = min(250.000, 1.000.000, 260.000) = 250.000`.
- `I = 2.000 x 1 / 100 = 20`.
- `Q = 20 x 85 / 100 = 17`.
- `R = 17 x 250.000 = 4.250.000`.
- `K = 20 x 15.000 = 300.000`.
- `T = 20 x 260.000 = 5.200.000`.
- `S = 2.000 x 1.250 + 300.000 + 5.200.000 - 4.250.000 = 3.750.000`.
- Selisih `= 5.200.000 - 3.750.000 = 1.450.000`.
- Pemulihan bersih per insiden `= 0,85 x 250.000 - 15.000 = 197.500`.
- Titik impas risiko `= 1.250 / 197.500 x 100 = 0,63%`.
- Premi maksimum per pesanan `= 0,01 x 197.500 = 1.975`.

Perhitungan memakai nilai yang belum dibulatkan. Rupiah dibulatkan ke rupiah terdekat untuk
tampilan. Persen ditampilkan dua desimal. Jumlah insiden dan klaim ditampilkan dua desimal
karena nilainya bisa pecahan, misalnya 5,1 klaim per bulan.

## Status

Status dihitung dari selisih biaya bulanan pada risiko yang dipakai.

| Status | Syarat | Arti dan tindakan |
|---|---|---|
| Layak | Selisih positif dan minimal 20 persen dari premi bulanan | Asuransi diperkirakan menghemat uang. Pertahankan polis, tetapi periksa ulang risiko dan premi setiap bulan |
| Layak tipis | Selisih positif tetapi kurang dari 20 persen premi bulanan | Manfaat kecil dan mudah berubah. Pertimbangkan hanya untuk produk rentan atau negosiasi premi yang lebih rendah |
| Tidak layak | Selisih nol atau negatif | Premi dan biaya klaim lebih besar dari pemulihan. Tanggung risiko sendiri, naikkan batas ganti, atau cari premi yang lebih murah |

Ambang pembulatan `0,000000001` rupiah dipakai untuk menghindari kesalahan angka desimal.
Status Layak tipis memakai 20 persen dari premi bulanan sebagai batas, bukan angka resmi
marketplace atau perusahaan asuransi.

## Skenario risiko

Tabel selalu memuat risiko 0,2, 0,5, 1, 1,5, 2, 3, dan 5 persen. Jika risiko aktual tidak ada
di daftar itu, angka aktual ditambahkan dan urutannya dirapikan. Tanda bintang menandai baris
yang sedang dipakai.

Kolom `Tanpa asuransi` adalah `I x L`. Kolom `Dengan asuransi` adalah `N x P + K + T - R`.
Kolom `Selisih` adalah `T - S`. Status pada setiap baris memakai aturan yang sama dengan
status utama.

Tabel ini menunjukkan pada tingkat risiko berapa asuransi mulai berguna. Pada contoh bawaan,
titik impas berada di 0,63 persen, sehingga risiko 0,5 persen masih Tidak layak dan risiko
1 persen sudah Layak.

## Asumsi

- Satu insiden menghasilkan paling banyak satu klaim. Kejadian dianggap saling bebas dan
  risiko adalah rata-rata per pesanan.
- Premi dihitung dari nilai barang yang dideklarasikan, bukan dari HPP atau harga jual.
  Premi minimum dipakai jika hasil persentase lebih kecil.
- Ganti rugi tidak pernah melebihi nilai barang, batas ganti polis, atau kerugian sebenarnya.
  Potongan klaim dikurangkan setelah batas tersebut.
- Kerugian rata-rata mencakup nilai barang, ongkir yang tidak kembali, kemasan, dan biaya
  lain yang tidak diganti asuransi. Jika polis juga mengganti ongkir, turunkan nilai
  kerugian rata-rata atau naikkan ganti rugi secara manual.
- Biaya administrasi klaim dihitung untuk setiap insiden yang diajukan, termasuk klaim yang
  ditolak. Waktu seller tidak diberi nilai rupiah kecuali dimasukkan ke biaya klaim.
- Tidak ada pengembalian premi jika tidak ada klaim. Tidak ada masa tunggu, pengecualian
  barang, atau penolakan karena keterlambatan laporan yang dimodelkan.
- Risiko, tingkat persetujuan, dan kerugian rata-rata adalah input dari pengalaman seller
  atau data klaim sendiri, bukan angka resmi marketplace, kurir, atau perusahaan asuransi.
- Tool tidak memakai tarif polis tertentu dan tidak membaca dokumen asuransi. Masukkan premi,
  batas ganti, potongan, dan syarat klaim sesuai polis yang sedang dipertimbangkan.
- Pajak, biaya pembayaran, dan biaya platform tidak dimodelkan karena tidak berubah oleh
  keputusan membeli asuransi. Jika ingin melihat biaya total, gabungkan hasil tool ini dengan
  [Biaya Total Marketplace](../36-biaya-total-marketplace/).
- Semua angka adalah perkiraan perencanaan, bukan laporan akuntansi, jaminan klaim, atau
  jaminan hasil.

## Test

```bash
cd 89-kalkulator-asuransi-pengiriman
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

Test memakai `#[cfg(test)]` dan mencakup 39 kasus: premi bawaan, jumlah klaim, perbandingan
biaya, titik impas, premi maksimum, rasio premi, tabel skenario, penambahan risiko khusus,
risiko nol, biaya klaim di atas pemulihan, potongan klaim, batas ganti, ganti rugi yang tidak
melebihi kerugian, persetujuan nol, premi minimum, premi persentase, seluruh validasi input,
format angka Indonesia, output teks, JSON, CSV, parsing flag dengan spasi dan tanda sama
dengan, konflik `--json` dan `--csv`, flag tidak dikenal, nilai yang hilang, serta larangan em
dash dan en dash pada output.

## Struktur

```text
89-kalkulator-asuransi-pengiriman/
├── Cargo.toml
├── src/
│   ├── main.rs        Entry point, pemilihan format output, exit code
│   ├── lib.rs         Modul publik
│   ├── insurance.rs   Logika murni: premi, klaim, titik impas, skenario
│   ├── cli.rs         Parsing argumen dan teks bantuan
│   ├── format.rs      Format angka, rupiah, persen, dan desimal CSV
│   └── output.rs      Penulis output teks, JSON, dan CSV
└── README.md
```

## Catatan

Mulai dari data klaim sendiri, bukan dari brosur asuransi. Hitung jumlah paket yang hilang
atau rusak selama tiga sampai enam bulan terakhir, lalu bagi dengan jumlah pesanan pada
periode yang sama. Angka itu adalah risiko aktual yang lebih jujur daripada perkiraan.

Pisahkan risiko per kategori dan kurir. Produk pecah belah, cairan, dan elektronik punya
risiko berbeda dari pakaian. Kurir dengan jaringan terbatas di luar Jawa juga berbeda.
Menghitung semua pesanan dengan satu angka risiko bisa menutupi kategori yang benar-benar
butuh asuransi.

Periksa isi polis sebelum membandingkan premi. Batas ganti, potongan, barang yang dikecualikan,
tenggat laporan, dan syarat bukti foto menentukan apakah klaim benar-benar dibayar. Premi
murah dengan batas ganti kecil atau pengecualian barang pecah belah bisa lebih mahal dari
tidak berasuransi.

Jangan memakai premi sebagai pengganti pengemasan. Sebagian besar kerusakan bisa dicegah
dengan bubble wrap, kardus yang lebih tebal, dan pemisahan barang. Biaya pengemasan tambahan
sering lebih murah daripada premi tahunan, dan pencegahannya mengurangi klaim sekaligus
menjaga rating toko.

Tinjau keputusan setiap kuartal. Risiko berubah karena musim, kurir, kategori, dan kualitas
pengemasan. Premi juga berubah saat polis diperpanjang. Simpan hasil JSON atau CSV per
periode agar perbandingan tidak hanya mengandalkan ingatan.

## Lisensi

MIT, mengikuti lisensi repository.
