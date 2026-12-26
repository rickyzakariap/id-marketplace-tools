# Kalkulator Kirim Ulang Paket Gagal Antar

Tool web Node.js + Express untuk memutuskan apakah paket yang gagal diterima sebaiknya
dikirim ulang atau direfund. Tool menghitung biaya hangus percobaan pertama, rugi refund,
laba harapan kirim ulang, titik impas peluang berhasil, ongkir tambahan minimum dari pembeli,
dan skenario peluang berhasil.

## Masalah yang dipecahkan

Paket gagal antar sering dianggap kerugian kecil karena barang kembali ke seller. Padahal
percobaan pertama sudah membakar kemasan, ongkir yang ditanggung seller, dan ongkir balik.
Mengirim ulang menambah ongkir baru, kemasan baru, biaya penanganan, dan risiko gagal lagi.
Merefund pesanan menghapus peluang penjualan, tetapi menutup risiko ongkir kedua.

Yang sering tidak dihitung:

- Ongkir balik dan ongkir kirim ulang adalah dua pengeluaran berbeda.
- Komisi platform mungkin kembali saat refund, tetapi bisa juga tetap hangus.
- Barang yang kembali bisa rusak, sehingga sebagian HPP ikut hilang.
- Kirim ulang gratis belum tentu lebih baik dari refund jika peluang berhasil rendah.
- Membebani pembeli ongkir tambahan bisa membuat kirim ulang lebih baik, tetapi perlu angka
  minimum yang masuk akal.
- Laba harapan perlu dibandingkan dengan laba pesanan normal, bukan hanya dengan nol.

Tool ini menjawab pertanyaan praktis:

- Berapa laba pesanan normal sebelum paket gagal?
- Berapa biaya hangus percobaan pertama dan risiko barang rusak?
- Berapa kerugian total jika memilih refund?
- Berapa laba jika kirim ulang berhasil, rugi jika gagal, dan laba harapannya?
- Berapa peluang berhasil minimum agar kirim ulang setara dengan refund?
- Berapa ongkir tambahan minimum yang perlu diminta dari pembeli?
- Apakah lebih baik kirim ulang gratis, minta ongkir tambahan, atau refund?
- Berapa ongkir tambahan yang masih dianggap wajar?
- Bagaimana hasil berubah pada lima tingkat peluang berhasil?

Tool ini berbeda dari [Kalkulator Biaya Retur](../31-biaya-retur-tracker/) yang menghitung
barang yang sudah diterima pembeli lalu diretur, dari
[Klaim Paket Hilang](../40-klaim-paket-hilang/) yang menghitung kompensasi paket hilang atau
rusak, dari [Pemeriksa Refund Tanpa Retur](../50-pemeriksa-refund-tanpa-retur/) yang mengaudit
refund tanpa barang kembali, dari
[Kalkulator Biaya Setor Paket](../90-kalkulator-biaya-setor-paket/) yang membandingkan setor sendiri dan jemput kurir, dan dari
[Pemeriksa Ongkir Volumetrik](../60-pemeriksa-ongkir-volumetrik/) yang membahas berat tagih.
Tool ini khusus untuk satu keputusan setelah paket gagal antar: kirim ulang atau refund.

## Cara run

Butuh Node.js 22 dan Express 4.

```
cd 98-kalkulator-kirim-ulang
npm install
npm start
```

Buka http://localhost:8098

Tidak ada build step, tidak ada database, dan tidak ada panggilan jaringan ke marketplace.
Semua perhitungan berjalan di proses lokal.

## Fitur

- Mengisi nama produk, harga jual, HPP, kemasan awal, ongkir awal yang ditanggung seller,
  komisi platform, dan status pengembalian komisi.
- Mengisi ongkir balik ke seller dan risiko barang rusak sebagai persentase HPP.
- Mengisi ongkir kirim ulang, kemasan ulang, biaya penanganan ulang, ongkir tambahan dari
  pembeli, dan peluang kirim ulang berhasil.
- Menghitung laba pesanan normal, margin normal, total biaya hangus, dan risiko rusak.
- Menghitung laba kirim ulang jika berhasil, rugi jika gagal, laba harapan, margin harapan,
  dan selisih terhadap refund.
- Menghitung titik impas peluang berhasil dan ongkir tambahan minimum, dibulatkan ke atas
  per Rp 1.000.
- Membatasi ongkir tambahan yang dianggap wajar pada 25 persen harga jual.
- Memberi verdict Kirim ulang gratis lebih untung, Kirim ulang dengan ongkir tambahan,
  Minta ongkir tambahan sebelum kirim ulang, atau Refund lebih aman.
- Memberi peringatan dan rekomendasi berisi angka nyata.
- Menampilkan lima skenario peluang berhasil di sekitar input: turun 20, turun 10, saat ini,
  naik 10, dan naik 20 poin persen, dibatasi 0 sampai 100 persen.
- Ekspor CSV berisi ringkasan, keputusan, dan seluruh skenario.
- Visual mengikuti DESIGN.md: token warna, kartu 28px, pill, entrance stagger, reduced
  motion, dark mode tanpa flash, dan teks Bahasa Indonesia.

## API

- GET /api/health - status proses.
- GET /api/meta - batas input, label status, rumus, asumsi, dan disclaimer.
- GET /api/example - contoh data bawaan.
- POST /api/analyze - hitung laba normal, refund, kirim ulang, titik impas, verdict,
  peringatan, rekomendasi, dan skenario.
- POST /api/export - kembalikan CSV dari data yang sama.

Contoh:

```
curl -s -X POST http://localhost:8098/api/analyze \
  -H 'Content-Type: application/json' \
  -d '{"product_label":"Jaket denim oversize","order_price":249000,"unit_cost":110000,"packaging_cost":3500,"original_shipping_subsidy":12000,"platform_fee_pct":8,"platform_fee_refunded_on_cancel":true,"return_shipping_cost":7000,"damage_pct":5,"reship_shipping_cost":15000,"repackaging_cost":3500,"handling_cost":2000,"buyer_reship_fee":0,"reship_success_pct":80}'
```

Hasil utama dari contoh:

- Pesanan normal: harga Rp 249.000, komisi platform Rp 19.920, total biaya Rp 145.420,
  laba Rp 103.580, margin 41,60 persen.
- Percobaan pertama gagal: kemasan Rp 3.500, ongkir awal Rp 12.000, ongkir balik Rp 7.000,
  total biaya hangus Rp 22.500. Risiko rusak 5 persen dari HPP menjadi Rp 5.500.
- Refund: total kerugian Rp 28.000 dan laba -Rp 28.000.
- Kirim ulang berhasil: laba Rp 76.080. Gagal: rugi Rp 55.500. Pada peluang 80 persen,
  laba harapan Rp 49.764 dengan margin harapan 19,99 persen.
- Kirim ulang lebih baik Rp 77.764 daripada refund. Biaya tambahan dibanding pesanan normal
  saat berhasil adalah Rp 27.500.
- Titik impas peluang berhasil 20,90 persen. Ongkir tambahan minimum Rp 0 atau tidak perlu.
- Verdict: Kirim ulang gratis lebih untung.
- Peringatan: kirim ulang gratis menurunkan laba dari Rp 103.580 pada pesanan normal
  menjadi Rp 49.764 secara harapan.

Skenario peluang berhasil:

| Peluang berhasil | Laba harapan | Margin harapan | Selisih vs refund | Status |
|---|---|---|---|---|
| 60% | Rp 23.448 | 9,42% | Rp 51.448 | Kirim ulang |
| 70% | Rp 36.606 | 14,70% | Rp 64.606 | Kirim ulang |
| 80% | Rp 49.764 | 19,99% | Rp 77.764 | Kirim ulang |
| 90% | Rp 62.922 | 25,27% | Rp 90.922 | Kirim ulang |
| 100% | Rp 76.080 | 30,55% | Rp 104.080 | Kirim ulang |

Jika peluang turun menjadi 15 persen tanpa ongkir tambahan, laba harapan menjadi -Rp 35.763,
lebih buruk Rp 7.763 dari refund. Tool menyarankan ongkir tambahan minimal Rp 52.000. Jika
pembeli mau membayar Rp 60.000, laba harapan menjadi -Rp 26.763 dan verdict berubah menjadi
Kirim ulang dengan ongkir tambahan tingkat ok.

Jika peluang hanya 10 persen, ongkir tambahan yang dibutuhkan Rp 144.000, di atas batas wajar
25 persen harga jual sebesar Rp 62.250. Verdict menjadi Refund lebih aman.

Jika komisi platform tidak dikembalikan saat refund, kerugian refund naik dari Rp 28.000
menjadi Rp 47.920, rugi gagal menjadi Rp 75.420, laba harapan turun menjadi Rp 45.780, dan
titik impas peluang berubah menjadi 18,15 persen.

## Cara hitung

Keterangan:

- `P` = harga jual.
- `F` = komisi platform dalam persen.
- `C` = HPP per unit.
- `K` = kemasan awal.
- `S` = ongkir awal yang ditanggung seller.
- `B` = ongkir balik ke seller.
- `D` = risiko barang rusak dalam persen.
- `R` = ongkir kirim ulang.
- `M` = kemasan ulang.
- `H` = biaya penanganan ulang.
- `T` = ongkir tambahan dari pembeli.
- `p` = peluang kirim ulang berhasil dalam desimal.
- `fee` = komisi platform = `P x F / 100`.
- `fee_hangus` = `0` jika komisi dikembalikan saat refund, atau `fee` jika tidak.

Rumus:

- Rugi rusak = `C x D / 100`.
- Biaya hangus awal = `K + S + B`.
- Laba normal = `P - fee - C - K - S`.
- Margin normal = `laba normal / P x 100`.
- Rugi refund = `K + S + B + fee_hangus + rugi rusak`.
- Biaya tetap kirim ulang = `R + M + H`.
- Laba berhasil = `P - fee - C - K - S - B - R - M - H + T`.
- Rugi gagal = `K + S + B + R + M + H + B + fee_hangus + rugi rusak`.
- Laba harapan = `p x laba berhasil + (1 - p) x rugi gagal`.
- Selisih vs refund = `laba harapan - rugi refund`.
- Titik impas peluang = `(rugi refund - rugi gagal) / (laba berhasil - rugi gagal) x 100`.
- Ongkir tambahan minimum = `(rugi refund - laba harapan tanpa T) / p`, lalu dibulatkan ke
  atas per Rp 1.000 dan tidak pernah negatif.
- Batas ongkir wajar = `25% x P`.
- Pesanan tambahan untuk menutup kerugian = `ceil(kerugian jalur terpilih / laba normal)`
  jika jalur terpilih masih negatif dan laba normal positif.

Perhitungan memakai nilai yang belum dibulatkan. Uang di JSON dan CSV ditampilkan dua angka
desimal, persentase dua desimal. Tampilan UI membulatkan rupiah ke satuan terdekat untuk
membaca angka.

## Verdict

Urutan keputusan dari atas ke bawah:

| Verdict | Kode | Kondisi |
|---|---|---|
| Refund lebih aman | `refund` | Laba kirim ulang berhasil nol atau negatif |
| Refund lebih aman | `refund` | Laba harapan di bawah refund dan ongkir minimum tidak wajar atau peluang nol |
| Kirim ulang gratis lebih untung | `reship_free` | Laba berhasil positif, T = 0, dan laba harapan minimal sama dengan refund |
| Kirim ulang dengan ongkir tambahan | `reship_with_fee` | Laba berhasil positif, T lebih dari 0, dan laba harapan minimal sama dengan refund |
| Minta ongkir tambahan sebelum kirim ulang | `reship_with_fee` | Laba berhasil positif, laba harapan di bawah refund, ongkir minimum positif dan tidak lebih dari 25 persen harga jual |

Ongkir tambahan yang dibutuhkan di atas 25 persen harga jual dianggap tidak wajar, sehingga
tool memilih refund.

## Asumsi

- Satu pesanan berisi satu unit barang dan satu alamat pengiriman. Pesanan multi unit perlu
  dihitung dengan HPP dan ongkir gabungan.
- Paket percobaan pertama sudah dikirim, gagal diterima, dan kembali ke seller.
- HPP tidak dianggap hangus saat refund karena barang kembali ke stok, kecuali bagian yang
  rusak sesuai risiko barang rusak.
- Risiko barang rusak adalah persentase HPP dan hanya muncul saat order berakhir refund atau
  kirim ulang gagal. Kirim ulang yang berhasil tidak dikenai risiko rusak.
- Ongkir awal, ongkir balik, ongkir kirim ulang, kemasan ulang, dan biaya penanganan diisi
  seller dari tagihan atau perkiraan nyata.
- Komisi platform dihitung dari harga jual. Komisi kembali penuh saat refund jika kotak
  centang aktif, atau hangus penuh jika tidak aktif.
- Ongkir tambahan dari pembeli dianggap diterima hanya jika kirim ulang berhasil dan tidak
  dikenai komisi tambahan.
- Peluang berhasil adalah perkiraan seller untuk satu kali kirim ulang, bukan angka resmi
  marketplace atau kurir.
- Tool hanya membandingkan satu kali kirim ulang dengan refund. Kirim ulang berkali-kali
  perlu dihitung ulang dengan angka baru.
- Batas ongkir tambahan yang wajar adalah 25 persen harga jual.
- Tidak termasuk pajak penghasilan, biaya iklan, biaya admin bank, nilai waktu seller, dan
  perubahan reputasi toko.
- Tool tidak menetapkan tarif ongkir, komisi, atau kebijakan retur marketplace. Semua angka
  berasal dari input seller.
- Hasil adalah estimasi perencanaan, bukan laporan akuntansi resmi atau keputusan platform.
  Cocokkan ongkir, komisi, dan kondisi barang dengan bukti kurir serta seller center sebelum
  memilih kirim ulang atau refund.

## Test

```
npm test
```

Test memakai `node:test` dan `node:assert/strict` dengan 17 kasus. Cakupan meliputi meta,
perhitungan contoh bawaan, rincian biaya hangus dan risiko rusak, titik impas peluang,
skenario, peluang rendah, ongkir tambahan pembeli, verdict rugi saat berhasil, komisi yang
tidak kembali, peringatan, peluang nol, validasi semua input, normalisasi angka dan boolean,
format rupiah Indonesia, CSV termasuk escape koma dan tanda kutip, larangan em dash dan en
dash, token desain, serta endpoint API termasuk JSON rusak dan payload terlalu besar.

## Catatan

Angka contoh adalah asumsi untuk ilustrasi. Ganti dengan tagihan ongkir dan komisi nyata
sebelum memutuskan. Jika peluang berhasil sulit diperkirakan, pakai skenario peluang rendah
dan pertimbangkan ongkir tambahan atau refund. Untuk menghitung kerugian retur barang yang
sudah diterima pembeli, gunakan [Kalkulator Biaya Retur](../31-biaya-retur-tracker/). Untuk
klaim paket hilang atau rusak ke kurir, gunakan
[Pemeriksa Klaim Paket Hilang](../40-klaim-paket-hilang/).

## Lisensi

MIT, mengikuti lisensi repository.
