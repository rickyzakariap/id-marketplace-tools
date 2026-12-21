# Pembuat Ekspor Update Massal

Tool web Node.js + Express untuk mengubah daftar produk seller menjadi CSV update massal
harga dan stok. Tool membaca tabel tempelan dari spreadsheet (CSV, titik koma, atau tab),
memvalidasi SKU dan angka, menghitung harga impas serta harga target margin per SKU, lalu
menandai baris yang aman, di bawah target, atau rugi sebelum seller mengunggah apa pun ke
seller center.

Semua perhitungan berjalan di proses lokal. Tool tidak membuka seller center, tidak
mengunggah file, tidak memakai API marketplace, dan tidak mengirim data pengguna ke
server lain.

## Masalah yang dipecahkan

Update harga dan stok massal lewat menu ekspor seller center terdengar cepat, tetapi
sering menimbulkan masalah baru:

- Kolom SKU ada yang duplikat, salah spasi, atau kosong sehingga unggahan ditolak atau
  menimpa produk yang salah.
- Harga dinaikkan persen tertentu tanpa mengecek HPP, kemasan, iklan, dan komisi. Hasilnya
  ada SKU yang ternyata sudah di bawah harga impas.
- Angka dari spreadsheet tercampur format `129.000`, `Rp 129.000`, dan koma desimal untuk
  persentase.
- Stok dikurangi dengan angka yang sama untuk semua SKU, lalu ada stok yang menjadi
  negatif.
- Stok baru diset 0 tanpa sadar sehingga produk berhenti dijual.
- Seller tidak tahu berapa SKU yang marginnya masih di bawah target dan berapa rupiah
  harga minimal yang harus dipasang.
- Perubahan harga di atas 30 persen lolos begitu saja tanpa koreksi manual.

Tool ini menjawab pertanyaan praktis:

- SKU mana yang valid dan mana yang duplikat atau salah format?
- Berapa harga baru tiap SKU setelah perubahan persen dan pembulatan?
- Berapa harga impas dan harga target margin untuk tiap SKU?
- Berapa laba per unit dan margin baru tiap SKU?
- SKU mana yang aman, di bawah target, atau rugi?
- Berapa stok sebelum dan sesudah update, serta berapa nilai stok dan potensi labanya?
- Baris apa saja yang harus diperbaiki sebelum CSV diunggah?

Tool ini berbeda dari [Penggabung Ekspor Pesanan](../76-penggabung-ekspor-pesanan/) yang
menggabungkan ekspor pesanan dan mengecek selisih pembayaran, dari
[Pemeriksa Margin Varian](../77-pemeriksa-margin-varian/) yang mengaudit margin per varian
satu per satu, dari [Kalkulator Harga Grosir](../62-kalkulator-harga-grosir/) yang
menyusun harga grosir bertingkat, dan dari
[Pemeriksa Kata Terlarang](../86-pemeriksa-kata-terlarang/) yang memeriksa teks listing.
Fokus tool ini adalah menyiapkan file update massal harga dan stok yang sudah tervalidasi.

## Cara run

```
npm install
npm start
```

Buka http://localhost:8092

Tidak ada build step, tidak ada database, dan tidak ada panggilan jaringan ke marketplace.
Semua perhitungan berjalan di proses lokal.

## Fitur

- Menempel tabel produk dalam format CSV, titik koma, atau tab, dengan atau tanpa header.
- Mendukung header Indonesia dan Inggris: `sku` atau `kode`, `nama` atau `nama_produk`,
  `stok` atau `stock`, `harga` atau `price`, `hpp` atau `modal`, `stok_baru` atau
  `target_stock`, `harga_baru` atau `target_price`.
- Tanpa header, kolom dibaca berurutan: `sku, nama, stok, harga, hpp, stok_baru,
  harga_baru`.
- Membaca angka format Indonesia: `Rp 129.000`, `129.000`, `12,5`, dan persentase dengan
  tanda persen.
- Mengabaikan baris kosong dan baris komentar yang diawali `#`.
- Memvalidasi SKU unik, panjang maksimal 40 karakter, dan hanya huruf, angka, titik, garis
  bawah, serta tanda hubung.
- Memvalidasi stok, harga, dan HPP sebagai bilangan bulat dalam batas wajar.
- Menghitung harga baru otomatis dari perubahan harga persen dengan tiga mode pembulatan:
  tanpa pembulatan, ke atas kelipatan Rp 100, atau ke atas akhiran 900.
- Memakai harga baru manual apa adanya tanpa pembulatan atau perubahan persen.
- Menghitung stok baru dari perubahan stok massal, membulatkan stok negatif ke 0, dan
  memberi tanda bila stok disesuaikan.
- Menghitung harga impas, harga target margin, komisi per unit, laba per unit, dan margin
  per SKU.
- Menandai tiap SKU: Aman, Di bawah target, atau Rugi.
- Menjumlahkan stok sebelum dan sesudah, nilai stok, potensi laba bila stok terjual,
  jumlah harga naik atau turun, dan rata-rata perubahan harga.
- Memberi verdict keseluruhan: Siap ekspor, Perlu cek margin, atau Perlu diperbaiki.
- Menampilkan peringatan dan rekomendasi berisi angka nyata dari SKU terburuk.
- Menampilkan baris tidak valid terpisah dan memastikan baris itu tidak masuk CSV.
- Ekspor CSV berisi 12 kolom lengkap dengan status dan catatan, plus opsi hanya baris aman.
- Visual mengikuti DESIGN.md: monokrom, kartu 28px, pill, entrance stagger, reduced motion,
  dan dark mode tanpa flash.

## API

- GET /api/health - status proses.
- GET /api/meta - batas input, mode pembulatan, label status, kolom CSV, rumus, asumsi,
  dan disclaimer.
- GET /api/example - contoh tabel dan pengaturan bawaan.
- POST /api/analyze - validasi baris, hitung harga, stok, margin, ringkasan, dan verdict.
- POST /api/export - kembalikan CSV dari data yang sama. Kirim `only_safe: true` untuk
  hanya mengekspor baris berstatus Aman.

Contoh:

```
curl -s -X POST http://localhost:8092/api/analyze \
  -H 'Content-Type: application/json' \
  -d '{
    "fee_pct": 8,
    "packaging_cost": 2500,
    "ads_cost": 1500,
    "target_margin_pct": 20,
    "price_change_pct": 5,
    "stock_change": 0,
    "rounding_mode": "seratus",
    "table_text": "sku,nama,stok,harga,hpp,stok_baru,harga_baru\nKAOS-POLO-M,Kaos Polo Basic,48,129000,62000,60,\nKEMEJA-LINEN-L,Kemeja Linen,12,249000,135000,10,\nTOTE-CANVAS,Tote Bag Kanvas,5,89000,66000,5,\nTOPI-BORDIR-P,Topi Bordir Premium,30,65000,59000,0,"
  }'
```

Permintaan kosong `{}` juga memakai contoh bawaan. Input juga bisa dikirim sebagai
`rows` berupa array objek JSON dengan kunci `sku`, `nama`, `stok`, `harga`, `hpp`, dan
opsional `stok_baru` serta `harga_baru`.

## Contoh data bawaan

Pengaturan contoh:

| Pengaturan | Nilai |
|---|---|
| Komisi platform | 8% |
| Kemasan per unit | Rp 2.500 |
| Iklan per unit | Rp 1.500 |
| Target margin | 20% |
| Perubahan harga massal | 5% |
| Perubahan stok massal | 0 unit |
| Pembulatan harga | Ke atas kelipatan Rp 100 |

Tabel contoh:

| SKU | Nama | Stok | Harga | HPP | Stok baru | Harga baru |
|---|---|---|---|---|---|---|
| KAOS-POLO-M | Kaos Polo Basic | 48 | 129.000 | 62.000 | 60 | kosong |
| KEMEJA-LINEN-L | Kemeja Linen | 12 | 249.000 | 135.000 | 10 | kosong |
| TOTE-CANVAS | Tote Bag Kanvas | 5 | 89.000 | 66.000 | 5 | kosong |
| TOPI-BORDIR-P | Topi Bordir Premium | 30 | 65.000 | 59.000 | 0 | kosong |

Hasil per SKU:

| SKU | Harga baru | Harga impas | Target margin | Laba/unit | Margin | Status |
|---|---|---|---|---|---|---|
| KAOS-POLO-M | Rp 135.500 | Rp 71.739,13 | Rp 91.666,67 | Rp 58.660 | 43,29% | Aman |
| KEMEJA-LINEN-L | Rp 261.500 | Rp 151.086,96 | Rp 193.055,56 | Rp 101.580 | 38,85% | Aman |
| TOTE-CANVAS | Rp 93.500 | Rp 76.086,96 | Rp 97.222,22 | Rp 16.020 | 17,13% | Di bawah target |
| TOPI-BORDIR-P | Rp 68.300 | Rp 68.478,26 | Rp 87.500 | -Rp 164 | -0,24% | Rugi |

Ringkasan contoh:

| Ukuran | Nilai |
|---|---|
| Total baris | 4 |
| Baris valid | 4 |
| Baris tidak valid | 0 |
| Aman | 2 |
| Di bawah target | 1 |
| Rugi | 1 |
| Harga naik / turun / tetap | 4 / 0 / 0 |
| Stok sebelum ke sesudah | 95 ke 75 |
| Perubahan stok | -20 unit |
| Nilai stok sebelum | Rp 11.575.000 |
| Nilai stok sesudah | Rp 11.212.500 |
| Potensi laba bila stok terjual | Rp 4.615.500 |
| Rata-rata perubahan harga | 5,05% |
| Produk berstok 0 | 1 |
| Status keseluruhan | Perlu diperbaiki |

Verdict: Perlu diperbaiki sebelum ekspor, karena ada 1 produk di bawah harga impas.

Rekomendasi utama dari contoh:

- Naikkan harga TOPI-BORDIR-P minimal ke Rp 68.479 agar tidak rugi. Harga saat ini
  Rp 68.300.
- Untuk mencapai target margin 20 persen, harga TOTE-CANVAS perlu minimal Rp 97.223.

## Cara hitung

Untuk setiap baris dengan biaya tetap per unit:

```text
biaya tetap = HPP + kemasan + iklan
faktor komisi = 1 - komisi persen / 100
harga impas = biaya tetap / faktor komisi
harga target = biaya tetap / (faktor komisi - target margin persen / 100)
harga baru otomatis = harga lama x (1 + perubahan harga persen / 100)
stok baru otomatis = maksimal(0, stok lama + perubahan stok)
```

Harga baru otomatis lalu dibulatkan sesuai mode yang dipilih. Bila kolom `harga_baru`
atau `stok_baru` diisi pada baris tersebut, nilai manual itu yang dipakai. Harga manual
tidak dibulatkan dan tidak dikenai perubahan persen. Stok manual tidak dikenai perubahan
stok massal.

Laba dan margin:

```text
komisi per unit = harga baru x komisi persen / 100
laba per unit = harga baru - komisi per unit - biaya tetap
margin = laba per unit / harga baru x 100
```

Status per baris:

- Rugi bila harga baru 0 atau laba per unit negatif. Harga berada di bawah harga impas.
- Di bawah target bila laba tidak negatif tetapi margin di bawah target margin.
- Aman bila margin sama dengan atau di atas target margin.

Status keseluruhan:

- Perlu diperbaiki bila ada baris tidak valid atau ada baris rugi.
- Perlu cek margin bila tidak ada baris tidak valid atau rugi, tetapi ada baris di bawah
  target.
- Siap ekspor bila semua baris valid dan aman.

Pembulatan harga:

- Tanpa pembulatan: dibulatkan ke rupiah terdekat.
- Ke atas kelipatan Rp 100: `ceil(harga / 100) x 100`.
- Ke atas akhiran 900: angka bulat terkecil berakhiran 900 yang tidak lebih kecil dari
  harga. Contoh 135.450 menjadi 135.900, sedangkan 135.900 tetap 135.900.

## Kolom CSV ekspor

```csv
sku,nama,harga_lama,harga_baru,stok_lama,stok_baru,harga_impas,harga_target,margin_persen,laba_per_unit,status,catatan
KAOS-POLO-M,Kaos Polo Basic,129000,135500,48,60,71739.13,91666.67,43.29,58660,Aman,
TOPI-BORDIR-P,Topi Bordir Premium,65000,68300,30,0,68478.26,87500,-0.24,-164,Rugi,Harga baru di bawah harga impas Rp 68.478. Stok baru 0.
```

Catatan penting:

- CSV memakai koma, mengutip sel yang berisi koma atau kutip, dan diberi BOM UTF-8 agar
  rapi di Excel.
- Sel teks yang diawali `=`, `+`, `-`, atau `@` diberi awalan kutip tunggal untuk mencegah
  formula injection. Angka negatif tetap ditulis sebagai angka.
- Baris tidak valid tidak pernah masuk CSV.
- Opsi `only_safe: true` hanya mengekspor baris berstatus Aman. Bila tidak ada baris aman,
  endpoint mengembalikan error 400.
- Nama kolom di CSV ini adalah format kerja tool, bukan template resmi marketplace.
  Salin atau sesuaikan kolom yang diminta template ekspor massal seller center.

## Struktur

```text
92-pembuat-ekspor-update-massal/
├── server.js                        Express app, PORT = 8092
├── lib/update-massal.js             Logika murni: parser, validasi, margin, CSV
├── public/index.html                UI vanilla HTML/CSS/JS sesuai DESIGN.md
├── test/update-massal.test.js       Unit dan integration test node:test
├── package.json                     express, start, test
└── README.md
```

## Test

```
npm test
```

Test memakai `node:test` dan `node:assert/strict`, dengan 16 kasus. Cakupan meliputi meta,
parser CSV, titik koma, tab, kutip, dan angka Indonesia, perhitungan harga dan margin
contoh, ringkasan, mode pembulatan, harga manual, stok negatif, baris tidak valid dan SKU
duplikat, verdict, rekomendasi, validasi input, input JSON, CSV dan filter baris aman,
larangan em dash dan en dash, serta endpoint API termasuk 404 dan payload terlalu besar.

## Asumsi

- Satu baris mewakili satu SKU atau varian. Tool tidak menggabungkan varian ke produk
  induk.
- Komisi platform, biaya kemasan, dan biaya iklan per unit berlaku sama untuk semua baris.
  Bila tiap SKU punya komisi atau biaya berbeda, hitung per kelompok terpisah.
- Harga impas dan harga target hanya memperhitungkan HPP, kemasan, iklan per unit, dan
  komisi persen. Tool tidak memasukkan pajak, biaya retur, biaya penyimpanan, atau biaya
  administrasi lain.
- Harga, stok, HPP, kemasan, dan iklan dianggap bilangan bulat rupiah atau unit. Angka
  desimal ditolak untuk kolom tersebut.
- Perubahan harga persen dibatasi -95 sampai 500 persen. Perubahan stok dibatasi
  -1.000.000 sampai 1.000.000 unit.
- Stok baru tidak boleh negatif. Bila stok lama ditambah perubahan stok negatif, hasilnya
  dibulatkan ke 0 dan diberi catatan.
- Baris dengan harga baru 0 dianggap rugi karena tidak bisa menghasilkan penjualan.
- Pembulatan akhiran 900 menghasilkan angka minimal 900 untuk harga positif di bawah 900.
- SKU dibandingkan tanpa membedakan huruf besar dan kecil untuk mendeteksi duplikat, tetapi
  huruf asli dipertahankan di CSV.
- Format tabel yang ditempel harus satu baris per produk. Kutip ganda didukung untuk sel
  yang berisi pemisah, tetapi baris baru di dalam satu sel tidak didukung.
- Tool tidak mengetahui aturan atau batas unggah seller center. Seller tetap harus
  mencocokkan nama kolom, jumlah baris, dan format file dengan template terbaru.
- Tool tidak melakukan panggilan jaringan ke marketplace dan tidak menyimpan data
  pengguna di server.

## Batasan yang diketahui

- Maksimal 1000 baris per perhitungan. Payload JSON dibatasi 64 KB oleh server.
- Tidak ada riwayat versi, penyimpanan permanen, atau perbandingan beberapa skenario
  sekaligus.
- Tidak ada autentikasi karena tool berjalan lokal dan tidak menyimpan data di server.
- Tidak ada unggah langsung ke seller center atau pembacaan template XLSX. Ekspor hanya
  berupa CSV teks.
- Tidak ada tarif komisi otomatis per kategori atau per marketplace. Semua persentase
  diisi seller.
- Biaya retur, pajak, dan biaya iklan aktual per pesanan tidak dimodelkan secara terpisah.
- Parser tidak mendukung sel dengan baris baru di dalam kutip.
- Tool tidak memeriksa apakah SKU benar-benar ada di seller center. Pastikan daftar SKU
  berasal dari ekspor produk terbaru.

## Catatan

Angka pada tool adalah estimasi dari input seller, bukan laporan keuangan atau jaminan
bahwa unggahan massal akan diterima marketplace. Selalu unduh daftar produk terbaru dari
seller center, simpan salinan sebelum update, dan cocokkan nama kolom dengan template
ekspor massal yang sedang berlaku. Untuk perubahan harga yang besar, uji pada beberapa
SKU lebih dulu dan pantau konversi setelah update.

## Lisensi

MIT, mengikuti lisensi repository.
