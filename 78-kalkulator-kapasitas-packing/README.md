# Kalkulator Kapasitas Packing

CLI untuk menghitung kapasitas packing harian dari jumlah pesanan, waktu packing per pesanan,
jumlah packer, jam kerja, dan shift. Tool ini menunjukkan apakah tim cukup saat lonjakan,
berapa packer tambahan yang dibutuhkan, berapa jam lembur yang masuk akal, berapa pesanan yang
masih menjadi backlog, dan berapa biaya tenaga kerja per pesanan.

Berbeda dari [Pemantau Tenggat Kirim](../61-pemantau-tenggat-kirim/) yang mengurutkan tenggat
per pesanan, tool ini menghitung kapasitas orang dan waktu untuk menyelesaikan seluruh antrean.
Berbeda juga dari [Kalkulator Biaya Gudang](../70-kalkulator-biaya-gudang/) yang menghitung
sewa dan biaya tempat, dari [Kalkulator HPP Produksi](../66-kalkulator-hpp-produksi/) yang
menghitung biaya produksi per unit, dan dari
[Biaya Total Marketplace](../36-biaya-total-marketplace/) yang menjumlahkan potongan platform.
Tool ini fokus pada satu keputusan: berapa orang dan berapa jam yang dibutuhkan untuk packing.

## Masalah yang dipecahkan

Saat pesanan naik, seller biasanya menambah packer berdasarkan perasaan. Akibatnya muncul dua
masalah yang sama-sama mahal:

- Packer terlalu sedikit, sehingga pesanan telat dikirim, toko kena penalti, dan pembeli
  membatalkan pesanan.
- Packer terlalu banyak, sehingga upah membengkak padahal lonjakan hanya berlangsung beberapa
  hari.

Penyebabnya biasanya bukan satu angka yang salah, tetapi beberapa hal yang tidak dihitung
bersamaan:

- Waktu packing per pesanan berbeda antara produk kecil, produk besar, dan produk yang perlu
  bubble wrap.
- Jam kerja tidak seluruhnya dipakai untuk packing karena ada istirahat, cetak label, dan
  mengambil stok.
- Satu shift tidak sama dengan dua shift, terutama bila jumlah packer di tiap shift berbeda.
- Lembur punya batas. Menambah dua jam lembur tidak selalu cukup untuk mengejar lonjakan.
- Backlog tidak hilang pada hari yang sama. Setelah lonjakan, sisa pesanan masih harus
  dikerjakan pada hari berikutnya.
- Biaya tenaga kerja per pesanan tidak pernah dibandingkan dengan nilai pesanan.
- Target utilisasi sering diabaikan, sehingga kapasitas di atas kertas terlihat cukup padahal
  sehari-hari sudah penuh.

Tool ini menjawab pertanyaan praktis:

- Berapa pesanan yang bisa dipacking per hari dengan tim sekarang?
- Apakah kapasitas cukup untuk lonjakan 150, 200, atau 300 persen?
- Berapa packer minimum yang dibutuhkan saat lonjakan?
- Berapa jam lembur per packer yang diperlukan?
- Jika lembur dibatasi, berapa packer tambahan yang harus disiapkan?
- Berapa sisa backlog dan berapa hari untuk membersihkannya?
- Berapa biaya tenaga kerja per pesanan saat lonjakan?

## Cara run

Butuh Rust 1.75 atau lebih baru. Tidak ada dependency dari crates.io.

```bash
cd 78-kalkulator-kapasitas-packing
cargo build --release
```

Build menghasilkan binary di `target/release/kalkulator-kapasitas-packing`. Jalankan langsung
dengan `cargo run`, atau pakai binary hasil build:

```bash
./target/release/kalkulator-kapasitas-packing
```

## Contoh perintah

Pakai contoh bawaan, yaitu 180 pesanan per hari, lonjakan 250 persen, 6 menit per pesanan,
dan 3 packer:

```bash
cargo run --quiet
```

Naikkan volume menjadi 300 pesanan per hari dan uji lonjakan 300 persen:

```bash
cargo run --quiet -- --pesanan-harian 300 --lonjakan-persen 300
```

Tambah packer dan lembur, lalu lihat hasilnya:

```bash
cargo run --quiet -- --packer 5 --lembur-jam 3
```

Hitung dengan dua shift dan jam kerja 7,5 jam per shift:

```bash
cargo run --quiet -- --shift 2 --jam-kerja 7.5
```

Keluarkan JSON untuk diproses skrip lain:

```bash
cargo run --quiet -- --json
```

Keluarkan CSV untuk spreadsheet:

```bash
cargo run --quiet -- --csv > kapasitas-packing.csv
```

Lihat semua opsi:

```bash
cargo run --quiet -- --help
```

## Contoh output

Output teks dengan data bawaan:

```text
Kalkulator Kapasitas Packing
============================

Input:
Pesanan harian rata-rata        : 180 pesanan
Lonjakan yang diuji             : 250,00%
Permintaan saat lonjakan        : 450 pesanan
Waktu packing per pesanan       : 6,0 menit
Jumlah packer                   : 3 orang
Jam kerja per shift             : 8,0 jam
Jumlah shift                    : 1
Istirahat per shift             : 45 menit
Target utilisasi                : 85,00%
Lembur tersedia                 : 2,0 jam per packer
Upah per jam                    : Rp 25.000

Kapasitas:
Menit efektif per packer/hari   : 435 menit
Kapasitas per packer            : 72 pesanan
Kapasitas dasar                 : 216 pesanan
Kapasitas berguna (target)      : 183 pesanan
Utilisasi rata-rata             : 83,33%
Utilisasi saat lonjakan         : 208,33%
Status                          : Kurang
Kekurangan kapasitas            : 234 pesanan
Packer dibutuhkan               : 7 orang
Packer tambahan                 : 4 orang

Lembur:
Lembur perlu per packer         : 7,8 jam
Lembur tersedia per packer      : 2,0 jam
Lembur terpakai per packer      : 2,0 jam
Kapasitas dengan lembur         : 276 pesanan
Sisa backlog                    : 174 pesanan
Hari membersihkan backlog       : 2 hari
Packer cukup dengan lembur      : 5 orang
Packer tambahan dengan lembur   : 2 orang
Biaya lembur                    : Rp 150.000

Biaya:
Upah reguler per hari           : Rp 600.000
Total biaya tenaga kerja        : Rp 750.000
Biaya tenaga kerja per pesanan  : Rp 1.667

Skenario lonjakan:
Lonjakan     Permintaan  Utilisasi  Status   Packer  Kurang  Lembur/packer
   100,00%         180     83,33%  Aman          3       0        0,0 jam
   150,00%         270    125,00%  Kurang        4      54        1,8 jam
   200,00%         360    166,67%  Kurang        5     144        4,8 jam
 250,00% *         450    208,33%  Kurang        7     234        7,8 jam
   300,00%         540    250,00%  Kurang        8     324       10,8 jam
* = skenario yang diuji

Rekomendasi:
Tambah 2 packer dan pakai 2,0 jam lembur per packer. Kapasitas menjadi 460
pesanan.
```

Contoh JSON dari `cargo run --quiet -- --json`, dipotong pada bagian skenario:

```json
{
  "config": {
    "daily_orders": 180,
    "surge_pct": 250,
    "minutes_per_order": 6,
    "packers": 3,
    "work_hours": 8,
    "shifts": 1,
    "break_minutes": 45,
    "target_utilization_pct": 85,
    "overtime_hours": 2,
    "hourly_wage": 25000
  },
  "minutes_per_packer_day": 435,
  "capacity_per_packer": 72,
  "base_capacity": 216,
  "usable_capacity": 183,
  "peak_demand": 450,
  "average_utilization_pct": 83.333333,
  "peak_utilization_pct": 208.333333,
  "status": "Kurang",
  "shortfall": 234,
  "packers_needed": 7,
  "extra_packers_needed": 4,
  "overtime_needed_per_packer": 7.8,
  "overtime_used_per_packer": 2,
  "capacity_with_overtime": 276,
  "packers_needed_with_overtime": 5,
  "extra_packers_with_overtime": 2,
  "backlog_after_overtime": 174,
  "days_to_clear": 2,
  "regular_labor_cost": 600000,
  "overtime_cost": 150000,
  "total_labor_cost": 750000,
  "labor_cost_per_order": 1666.666667,
  "recommendation": "Tambah 2 packer dan pakai 2,0 jam lembur per packer. Kapasitas menjadi 460 pesanan.",
  "scenarios": [
    {
      "surge_pct": 100,
      "demand": 180,
      "capacity": 216,
      "utilization_pct": 83.333333,
      "status": "Aman",
      "packers_needed": 3,
      "shortfall": 0,
      "overtime_per_packer": 0,
      "labor_cost": 600000,
      "is_active": false
    }
  ]
}
```

Output sebenarnya memuat lima skenario dan field yang sama untuk setiap skenario.

Contoh CSV dari `cargo run --quiet -- --csv`:

```csv
jenis,lonjakan_persen,permintaan,kapasitas_dasar,utilisasi_persen,status,packer_dibutuhkan,kekurangan_pesanan,lembur_per_packer_jam,biaya_tenaga_kerja
ringkasan,250.00,450,216,208.33,Kurang,7,234,7.80,750000
skenario,100.00,180,216,83.33,Aman,3,0,0.00,600000
skenario,150.00,270,216,125.00,Kurang,4,54,1.80,735000
skenario,200.00,360,216,166.67,Kurang,5,144,4.80,750000
skenario,250.00,450,216,208.33,Kurang,7,234,7.80,750000
skenario,300.00,540,216,250.00,Kurang,8,324,10.80,750000
```

CSV memakai titik sebagai desimal, tanpa pemisah ribuan, dan tanpa format rupiah. Baris
`ringkasan` memakai input yang diuji, sedangkan baris `skenario` memakai lonjakan 100, 150,
200, 250, dan 300 persen.

## Format input

Semua input lewat flag. Angka desimal memakai titik, misalnya `7.5`, bukan `7,5`. Angka rupiah
memakai bilangan bulat tanpa titik, misalnya `25000`. Setiap flag bisa ditulis sebagai
`--flag nilai` atau `--flag=nilai`.

| Flag | Default | Arti |
|---|---|---|
| `--pesanan-harian` | `180` | Rata-rata pesanan per hari, bilangan bulat 1 sampai 1.000.000 |
| `--lonjakan-persen` | `250` | Lonjakan yang diuji relatif terhadap rata-rata, 1 sampai 1000 |
| `--menit-per-pesanan` | `6` | Waktu packing per pesanan dalam menit, 0,1 sampai 600 |
| `--packer` | `3` | Jumlah packer per shift, 1 sampai 1000 |
| `--jam-kerja` | `8` | Jam kerja per shift, 0,5 sampai 24 |
| `--shift` | `1` | Jumlah shift per hari, 1 sampai 3 |
| `--istirahat-menit` | `45` | Istirahat per shift dalam menit, maksimal 600 dan harus lebih kecil dari jam kerja |
| `--target-utilisasi` | `85` | Target pemakaian kapasitas dalam persen, 1 sampai 100 |
| `--lembur-jam` | `2` | Lembur yang tersedia per packer per hari, 0 sampai 8 jam |
| `--upah-per-jam` | `25000` | Upah langsung per packer per jam dalam rupiah, 0 sampai 10.000.000 |
| `--json` | `false` | Output JSON |
| `--csv` | `false` | Output CSV |
| `-h`, `--help` | `false` | Tampilkan bantuan |

Pilih salah satu antara `--json` dan `--csv`. Jika keduanya diisi, tool menolak dengan pesan
error. Tanpa flag format, output berupa teks.

Input yang tidak valid ditolak dengan pesan error dan exit code 2. Tool tidak memanggil
jaringan, tidak menyimpan data, dan tidak mengirim data ke mana pun.

## Cara hitung

Notasi:

- `N` = rata-rata pesanan per hari.
- `P` = lonjakan dalam persen.
- `D` = permintaan saat lonjakan.
- `t` = menit packing per pesanan.
- `K` = jumlah packer per shift.
- `H` = jam kerja per shift.
- `S` = jumlah shift.
- `B` = istirahat per shift dalam menit.
- `M` = target utilisasi dalam persen.
- `L` = lembur per packer dalam jam.
- `W` = upah per packer per jam.

Kapasitas:

- Menit efektif per packer per hari = `(H x 60 - B) x S`.
- Kapasitas per packer = `floor(menit efektif / t)`.
- Kapasitas dasar = `K x kapasitas per packer`.
- Kapasitas berguna = `floor(kapasitas dasar x M / 100)`.
- Permintaan saat lonjakan `D = ceil(N x P / 100)`.
- Utilisasi rata-rata = `N / kapasitas dasar x 100`.
- Utilisasi saat lonjakan = `D / kapasitas dasar x 100`.
- Kekurangan kapasitas = `max(D - kapasitas dasar, 0)`.
- Packer dibutuhkan = `ceil(D / kapasitas per packer)`.
- Packer tambahan = `max(packer dibutuhkan - K, 0)`.

Lembur dan backlog:

- Lembur perlu per packer = `kekurangan kapasitas x t / 60 / K`.
- Lembur terpakai per packer = `min(lembur perlu, L)`.
- Kapasitas per packer dengan lembur = `floor((menit efektif + L x 60) / t)`.
- Kapasitas dengan lembur = `K x kapasitas per packer dengan lembur`.
- Packer cukup dengan lembur = `ceil(D / kapasitas per packer dengan lembur)`.
- Sisa backlog = `max(D - kapasitas dengan lembur, 0)`.
- Ruang harian setelah lonjakan = `kapasitas dengan lembur - N`.
- Hari membersihkan backlog = `ceil(sisa backlog / ruang harian)` jika sisa backlog lebih dari
  0 dan ruang harian lebih dari 0. Jika tidak, tidak ada backlog atau backlog tidak terkejar.

Biaya:

- Upah reguler per hari = `K x S x H x W`.
- Biaya lembur = `lembur terpakai per packer x K x W`.
- Total biaya tenaga kerja = upah reguler + biaya lembur.
- Biaya tenaga kerja per pesanan = total biaya tenaga kerja / `D`.

Contoh bawaan:

- Menit efektif per packer = `(8 x 60 - 45) x 1 = 435` menit.
- Kapasitas per packer = `floor(435 / 6) = 72` pesanan.
- Kapasitas dasar = `3 x 72 = 216` pesanan.
- Kapasitas berguna = `floor(216 x 85 / 100) = 183` pesanan.
- Permintaan saat lonjakan = `ceil(180 x 250 / 100) = 450` pesanan.
- Kekurangan = `450 - 216 = 234` pesanan.
- Packer dibutuhkan = `ceil(450 / 72) = 7` orang, sehingga perlu 4 packer tambahan.
- Lembur perlu = `234 x 6 / 60 / 3 = 7,8` jam per packer.
- Karena lembur hanya 2 jam, kapasitas dengan lembur = `3 x floor((435 + 120) / 6) = 276`
  pesanan, sehingga sisa backlog 174 pesanan.
- Ruang harian setelah lonjakan = `276 - 180 = 96` pesanan, jadi backlog selesai dalam
  `ceil(174 / 96) = 2` hari.
- Dengan 5 packer dan lembur 2 jam, kapasitas menjadi `5 x 92 = 460` pesanan, cukup untuk
  450 pesanan.

Pembulatan kapasitas selalu ke bawah supaya kapasitas tidak dilebih-lebihkan. Permintaan
dibulatkan ke atas supaya kekurangan tidak disembunyikan. Rupiah dibulatkan ke rupiah terdekat.

## Status

| Status | Syarat | Arti dan tindakan |
|---|---|---|
| Aman | Permintaan kurang dari atau sama dengan kapasitas berguna | Masih ada ruang terhadap target utilisasi |
| Ketat | Permintaan di atas kapasitas berguna tetapi masih di bawah atau sama dengan kapasitas dasar | Kapasitas cukup, tetapi hampir penuh dan rawan terganggu |
| Kurang | Permintaan di atas kapasitas dasar | Sebagian pesanan tidak selesai pada hari itu |

Status memakai nilai yang belum dibulatkan untuk perhitungan, lalu ditampilkan sebagai label.
Batas memakai kurang dari atau sama dengan. Contoh, dengan kapasitas berguna 183, permintaan
tepat 183 pesanan masih berstatus Aman.

## Skenario lonjakan

Tabel skenario selalu memuat 100, 150, 200, 250, dan 300 persen. Jika `--lonjakan-persen`
memakai angka lain, angka itu ditambahkan ke tabel dan urutannya dirapikan. Tanda bintang
menandai skenario yang sedang diuji.

Skenario memakai jumlah packer, jam kerja, dan lembur yang sama. Skenario adalah alternatif,
bukan akumulasi. Untuk melihat dampak penambahan packer, jalankan ulang tool dengan `--packer`
yang lebih besar.

## Asumsi

- Waktu packing per pesanan adalah rata-rata yang mencakup mengambil barang, memeriksa varian,
  membungkus, memberi label, dan menyerahkan paket. Waktu mengisi ulang stok, membalas chat,
  dan menangani retur tidak termasuk.
- Pesanan dianggap tersebar cukup merata sepanjang shift. Jika pesanan datang menumpuk pada
  jam tertentu, pakai waktu packing yang lebih konservatif atau turunkan target utilisasi.
- Istirahat tetap dibayar dan mengurangi kapasitas. Cetak label, ganti kertas, dan gangguan
  kecil lainnya sebaiknya masuk ke target utilisasi, bukan ke waktu packing.
- Jumlah packer adalah jumlah per shift. Jika tiap shift punya jumlah packer berbeda, hitung
  tiap shift terpisah lalu jumlahkan kapasitasnya.
- Lembur adalah tambahan jam setelah shift normal. Produktivitas pada jam lembur dianggap sama
  dengan jam normal. Pada kenyataannya packer bisa lebih lambat karena lelah, jadi pakai angka
  yang lebih konservatif bila lembur panjang.
- Upah per jam adalah biaya langsung. BPJS, THR, uang makan, transport, dan bonus belum
  termasuk. Jika ingin biaya penuh, masukkan semua komponen itu ke `--upah-per-jam`.
- Biaya tenaga kerja per pesanan memakai total biaya dibagi permintaan saat lonjakan. Pada hari
  normal, biaya per pesanan bisa lebih tinggi karena biaya tetap dibagi volume yang lebih kecil.
- Kapasitas tidak memperhitungkan mesin, printer label, meja packing, atau ruang gudang yang
  terbatas. Jika alat menjadi penghambat, kapasitas sebenarnya lebih rendah.
- Tidak ada hari libur, absensi, atau kerusakan mesin dalam model. Untuk perencanaan yang lebih
  aman, naikkan `--menit-per-pesanan` atau turunkan `--target-utilisasi`.
- Lonjakan adalah asumsi perencanaan, bukan ramalan penjualan. Ganti dengan data kampanye
  sebelumnya bila tersedia.
- Tool ini hanya menghitung tenaga kerja packing. Komisi marketplace, ongkir, kemasan, dan
  pajak tidak termasuk. Untuk biaya all-in, gabungkan dengan
  [Biaya Total Marketplace](../36-biaya-total-marketplace/).

## Test

```bash
cd 78-kalkulator-kapasitas-packing
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

Test memakai `#[cfg(test)]` dan mencakup 34 kasus: contoh bawaan, kapasitas per packer,
kapasitas dua shift, status Aman, Ketat, dan Kurang, batas tepat di kapasitas berguna dan
kapasitas dasar, lembur nol, lembur yang cukup menutup kekurangan, backlog yang tidak
terkejar, biaya reguler dan lembur, skenario lonjakan khusus, urutan skenario, validasi
seluruh input, istirahat yang sama dengan jam kerja, waktu packing yang tidak menghasilkan
satu pesanan pun, format angka Indonesia, format CSV dengan titik desimal, output teks, JSON,
CSV, parsing flag dengan spasi dan tanda sama dengan, konflik `--json` dan `--csv`, flag tidak
dikenal, nilai yang hilang, dan larangan em dash serta en dash pada output.

## Struktur

```text
78-kalkulator-kapasitas-packing/
├── Cargo.toml
├── src/
│   ├── main.rs        Entry point, pemilihan format output, exit code
│   ├── lib.rs         Modul publik
│   ├── capacity.rs    Logika murni: validasi, kapasitas, lembur, biaya
│   ├── cli.rs         Parsing argumen dan teks bantuan
│   ├── format.rs      Format angka, rupiah, persen, dan desimal CSV
│   └── output.rs      Penulis output teks, JSON, dan CSV
└── README.md
```

## Catatan

Ukur waktu packing dengan stopwatch untuk 20 sampai 30 pesanan, bukan mengira-ngira. Pisahkan
hasilnya per jenis kemasan karena produk besar dan produk pecah belah bisa memakan waktu dua
kali lipat. Setelah itu, baru masukkan angka rata-ratanya ke `--menit-per-pesanan`.

Sebelum kampanye besar, uji kapasitas dengan volume dari kampanye sebelumnya. Jika belum pernah
ada kampanye, pakai lonjakan konservatif dan siapkan packer cadangan. Jangan mengandalkan lembur
sebagai satu-satunya solusi: lembur yang panjang menurunkan kecepatan dan menaikkan risiko salah
packing.

Hitung ulang setiap kali jam kerja, jumlah shift, atau susunan kemasan berubah. Untuk toko yang
memakai jasa fulfillment, bandingkan kapasitas internal dengan biaya per pesanan dari 3PL
menggunakan [Kalkulator Biaya Gudang](../70-kalkulator-biaya-gudang/), lalu pilih yang lebih
murah setelah mempertimbangkan kecepatan kirim.

## Lisensi

MIT, mengikuti lisensi repository.
