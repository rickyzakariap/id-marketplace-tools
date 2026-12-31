# Kalkulator Refund Sebagian

Tool web Node.js + Express untuk membandingkan dua pilihan saat pembeli komplain:
memberi refund sebagian tanpa barang dikembalikan, atau meminta retur penuh lalu
menjual lagi barangnya. Tool menghitung laba bersih tiap pilihan, batas aman refund
sebagian, margin keamanan, dan skenario nominal refund di sekitar tawaran pembeli.

## Masalah yang dipecahkan

Pembeli sering menawarkan jalan tengah: "Saya terima barangnya, refund saja sebagian".
Seller lalu harus cepat menjawab. Menolak dan meminta retur berarti membayar ongkir
balik, memeriksa barang, dan menanggung risiko stok rusak. Menerima refund sebagian
memang menyimpan biaya retur, tetapi nominal yang diminta bisa terlalu besar sehingga
lebih rugi daripada retur.

Yang sering tidak dihitung:

- Refund sebagian mengurangi pemasukan, tetapi komisi platform mungkin ikut kembali
  sebanding nominal refund atau tetap hangus.
- Retur penuh mengembalikan seluruh uang pembeli, tetapi barang kembali dengan nilai
  yang belum tentu utuh.
- Ongkir balik dan biaya pemeriksaan adalah pengeluaran nyata yang tidak muncul pada
  refund sebagian.
- Batas aman refund berbeda untuk tiap pesanan karena bergantung pada HPP, komisi,
  ongkir, dan nilai sisa barang.
- Nominal refund yang masih aman bisa dinegosiasikan balik, tidak harus langsung
  ditolak atau langsung diterima.

Tool ini menjawab pertanyaan praktis:

- Berapa laba pesanan normal sebelum komplain?
- Berapa laba bersih jika menerima refund sebagian yang diminta pembeli?
- Berapa laba bersih jika barang diretur penuh dan dijual lagi?
- Berapa selisih laba antara kedua pilihan?
- Berapa refund sebagian maksimal yang masih setara dengan retur?
- Berapa batas aman refund yang dibulatkan ke bawah per Rp 1.000?
- Berapa margin keamanan dari tawaran pembeli saat ini?
- Berapa komisi yang kembali dan berapa yang hangus?
- Bagaimana hasil berubah pada lima nominal refund di sekitar tawaran?

Tool ini berbeda dari [Pemeriksa Refund Tanpa Retur](../50-pemeriksa-refund-tanpa-retur/)
yang mengaudit refund yang sudah terjadi tanpa barang kembali, dari
[Kalkulator Biaya Retur](../31-biaya-retur-tracker/) yang menghitung kerugian retur
barang yang sudah diterima, dari
[Kalkulator Kirim Ulang Paket](../98-kalkulator-kirim-ulang/) yang membahas paket gagal
antar, dan dari [Pemeriksa Tenggat Banding Retur](../51-pemeriksa-tenggat-banding-retur/)
yang mengurus tenggat sengketa retur. Tool ini khusus untuk keputusan sebelum menjawab
permintaan refund sebagian pembeli.

## Cara run

Butuh Node.js 22 dan Express 4.

```
cd 100-kalkulator-refund-sebagian
npm install
npm start
```

Buka http://localhost:8100

Tidak ada build step, tidak ada database, dan tidak ada panggilan jaringan ke
marketplace. Semua perhitungan berjalan di proses lokal.

## Fitur

- Mengisi nama produk, harga jual, HPP, kemasan awal, ongkir awal yang ditanggung
  seller, komisi platform, dan status pengembalian komisi.
- Mengisi nominal refund sebagian yang diminta pembeli.
- Mengisi ongkir balik, biaya pemeriksaan dan packing, serta persentase nilai barang
  kembali yang bisa dijual lagi.
- Menghitung laba normal, laba refund sebagian, dan laba retur penuh.
- Menghitung komisi tersisa, komisi yang kembali, dan komisi yang hangus saat retur.
- Menghitung nilai sisa barang, kerugian stok, dan total kerugian retur dibanding
  pesanan normal.
- Menghitung batas aman refund sebagian, batas yang dibulatkan ke bawah per Rp 1.000,
  dan margin keamanan dari tawaran saat ini.
- Memberi verdict Terima refund sebagian, Minta barang diretur, atau Dua pilihan setara.
- Memberi peringatan dan rekomendasi berisi angka nyata, termasuk jumlah pesanan
  normal tambahan untuk menutup kerugian bila jalur terbaik masih negatif.
- Menampilkan lima skenario nominal refund di sekitar tawaran pembeli, dibatasi sampai
  harga jual.
- Ekspor CSV berisi ringkasan, keputusan, dan seluruh skenario.
- Visual mengikuti DESIGN.md: token warna, kartu 28px, pill, entrance stagger, reduced
  motion, dark mode tanpa flash, dan teks Bahasa Indonesia.

## API

- GET /api/health - status proses.
- GET /api/meta - batas input, label status, rumus, asumsi, dan disclaimer.
- GET /api/example - contoh data bawaan.
- POST /api/analyze - hitung laba normal, refund sebagian, retur penuh, batas aman,
  verdict, peringatan, rekomendasi, dan skenario.
- POST /api/export - kembalikan CSV dari data yang sama.

Contoh:

```
curl -s -X POST http://localhost:8100/api/analyze \
  -H 'Content-Type: application/json' \
  -d '{"product_label":"Sepatu lari mesh","order_price":289000,"unit_cost":135000,"packaging_cost":4000,"outbound_shipping_cost":12000,"platform_fee_pct":8,"fee_refunded_on_refund":true,"partial_refund_amount":45000,"return_shipping_cost":18000,"inspection_cost":3000,"restock_value_pct":85}'
```

Hasil utama dari contoh:

- Pesanan normal: komisi Rp 23.120, total biaya Rp 174.120, laba Rp 114.880,
  margin 39,75 persen.
- Refund sebagian Rp 45.000 atau 15,57 persen harga jual: komisi tersisa Rp 19.520,
  komisi kembali Rp 3.600, laba Rp 73.480, margin 25,43 persen.
- Retur penuh: nilai sisa barang Rp 114.750, kerugian stok Rp 20.250, ongkir balik
  Rp 18.000, biaya pemeriksaan Rp 3.000, laba -Rp 57.250 atau rugi Rp 172.130
  dibanding pesanan normal.
- Selisih refund sebagian vs retur Rp 130.730 lebih baik.
- Batas aman refund sebagian Rp 187.097,83, dibulatkan ke bawah menjadi Rp 187.000.
  Margin keamanan dari tawaran Rp 45.000 adalah Rp 142.097,83.
- Verdict: Terima refund sebagian.

Skenario nominal refund:

| Nominal refund | Porsi harga | Laba bersih | Selisih vs retur | Status |
|---|---|---|---|---|
| Rp 22.500 | 7,79% | Rp 94.180 | Rp 151.430 | Refund sebagian |
| Rp 33.750 | 11,68% | Rp 83.830 | Rp 141.080 | Refund sebagian |
| Rp 45.000 | 15,57% | Rp 73.480 | Rp 130.730 | Refund sebagian |
| Rp 56.250 | 19,46% | Rp 63.130 | Rp 120.380 | Refund sebagian |
| Rp 67.500 | 23,36% | Rp 52.780 | Rp 110.030 | Refund sebagian |

Jika pembeli meminta Rp 200.000, laba refund sebagian menjadi -Rp 69.120, sedangkan
retur -Rp 57.250. Verdict berubah menjadi Minta barang diretur dengan selisih
Rp 11.870. Rekomendasinya menolak refund tersebut atau menawarkan balik maksimal
Rp 187.000.

Jika komisi tidak dikembalikan saat refund, laba refund sebagian turun menjadi
Rp 69.880, rugi retur naik menjadi Rp 80.370, selisih menjadi Rp 150.250, dan batas
aman refund naik menjadi Rp 195.250 karena retur juga kehilangan komisi.

Jika nilai barang kembali 0 persen, rugi retur menjadi Rp 172.000, batas aman refund
mencapai harga jual penuh Rp 289.000, dan refund sebagian tetap lebih baik.

## Cara hitung

Keterangan:

- `P` = harga jual.
- `C` = HPP per unit.
- `K` = kemasan awal.
- `S` = ongkir awal yang ditanggung seller.
- `F` = komisi platform dalam persen.
- `R` = nominal refund sebagian.
- `B` = ongkir balik ke seller.
- `I` = biaya pemeriksaan dan packing retur.
- `W` = nilai barang kembali dalam persen HPP.
- `fee` = komisi platform = `P x F / 100`.

Rumus:

- Laba normal = `P - fee - C - K - S`.
- Margin normal = `laba normal / P x 100`.
- Jika komisi kembali saat refund: `fee sisa = fee x (P - R) / P`. Jika tidak:
  `fee sisa = fee`.
- Laba refund sebagian = `P - R - fee sisa - C - K - S`.
- Kerugian refund sebagian vs normal = `laba normal - laba refund sebagian`.
- Nilai sisa barang = `C x W / 100`.
- Kerugian stok = `C - nilai sisa barang`.
- Komisi hangus saat retur = `0` jika komisi kembali, atau `fee` jika tidak.
- Laba retur = `-fee hangus - kerugian stok - K - S - B - I`.
- Selisih refund vs retur = `laba refund sebagian - laba retur`.
- Kemiringan refund = `1 - F / 100` jika komisi kembali, atau `1` jika tidak.
- Batas aman refund = `(laba normal - laba retur) / kemiringan`, dibatasi antara 0 dan
  `P`.
- Batas siap ditawarkan = batas aman refund dibulatkan ke bawah per Rp 1.000.
- Margin keamanan = `batas aman refund - R`.
- Pesanan tambahan penutup rugi = `ceil(kerugian jalur terbaik / laba normal)` jika
  jalur terbaik negatif dan laba normal positif.

Perhitungan memakai nilai yang belum dibulatkan. Uang di JSON dan CSV ditampilkan dua
angka desimal, persentase dua desimal. Tampilan UI membulatkan rupiah ke satuan
terdekat untuk membaca angka.

## Verdict

Urutan keputusan dari atas ke bawah:

| Verdict | Kode | Kondisi |
|---|---|---|
| Terima refund sebagian | `partial_refund` | Laba refund sebagian lebih tinggi dari laba retur |
| Minta barang diretur | `full_return` | Laba retur lebih tinggi dari laba refund sebagian |
| Dua pilihan setara | `tie` | Selisih laba kedua pilihan nol |

Lima skenario memakai pengali 0.5, 0.75, 1, 1.25, dan 1.5 dari nominal refund saat
ini. Jika nominal refund 0, dasar skenario memakai 10 persen harga jual. Nominal
dibatasi maksimal harga jual dan duplikat dibuang.

## Asumsi

- Satu pesanan berisi satu unit barang dan satu alamat pengiriman. Pesanan multi unit
  perlu dihitung dengan HPP dan ongkir gabungan.
- Refund sebagian berarti pembeli menyimpan barang tanpa retur, sehingga tidak ada
  ongkir tambahan, kemasan baru, atau biaya pemeriksaan.
- Retur penuh berarti seluruh harga jual dikembalikan dan barang kembali ke seller
  tanpa potongan biaya retur.
- HPP dianggap sudah dikeluarkan. Nilai barang kembali adalah persentase HPP yang bisa
  dijual lagi setelah retur, bukan harga jual baru.
- Jika kotak pengembalian komisi aktif, komisi refund sebagian dikembalikan sebanding
  nominal refund. Jika tidak aktif, seluruh komisi hangus pada refund sebagian maupun
  retur penuh. Marketplace bisa memakai aturan lain, jadi cocokkan dengan seller center.
- Ongkir awal, kemasan, ongkir balik, dan biaya pemeriksaan diisi seller dari tagihan
  atau perkiraan nyata.
- Batas aman refund adalah titik setara antara refund sebagian dan retur. Tool tidak
  memodelkan biaya negosiasi, risiko pembeli tetap memberi ulasan buruk, atau biaya
  waktu seller.
- Tidak termasuk pajak penghasilan, biaya iklan, biaya admin bank, dan perubahan
  reputasi toko.
- Tool tidak menetapkan tarif komisi, ongkir, atau kebijakan refund marketplace. Semua
  angka berasal dari input seller.
- Hasil adalah estimasi perencanaan, bukan laporan akuntansi resmi atau keputusan
  platform. Cocokkan komisi, ongkir, dan kondisi barang dengan seller center serta
  bukti pengiriman sebelum memutuskan.

## Test

```
npm test
```

Test memakai `node:test` dan `node:assert/strict` dengan 14 kasus. Cakupan meliputi
meta, perhitungan contoh bawaan, skenario, tawaran refund yang terlalu besar,
komisi yang tidak kembali, barang rusak total, komisi 100 persen dengan kemiringan nol,
validasi semua input, normalisasi angka dan boolean, format angka Indonesia, CSV
termasuk escape koma dan tanda kutip, larangan em dash dan en dash, token desain, serta
endpoint API termasuk JSON rusak, payload terlalu besar, dan endpoint asing.

## Catatan

Angka contoh adalah asumsi untuk ilustrasi. Ganti dengan HPP, komisi, ongkir balik,
dan kondisi barang nyata sebelum menjawab pembeli. Jika pembeli meminta nominal di atas
batas aman, gunakan angka batas yang dibulatkan sebagai tawaran balik atau minta retur.
Untuk mengaudit refund yang sudah dibayarkan tanpa barang kembali, gunakan
[Pemeriksa Refund Tanpa Retur](../50-pemeriksa-refund-tanpa-retur/). Untuk menghitung
kerugian retur yang sudah berjalan, gunakan
[Kalkulator Biaya Retur](../31-biaya-retur-tracker/).

## Lisensi

MIT, mengikuti lisensi repository.
