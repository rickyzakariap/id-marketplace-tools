# Kalkulator Harga Ekspor

Tool web Node.js + Express untuk menghitung harga jual produk di marketplace lintas negara.
Tool memakai kurs, komisi platform, biaya pembayaran, komisi afiliasi, ongkir internasional,
bea masuk, retur, iklan, dan HPP untuk menghasilkan laba per pesanan, margin, harga impas,
harga target, serta batas kurs tempat laba habis. Produk yang sama juga dibandingkan dengan
penjualan di marketplace domestik.

## Masalah yang dipecahkan

Seller Indonesia yang mulai menjual ke luar negeri sering hanya mengalikan harga domestik
dengan kurs, lalu merasa marginnya masih sehat. Padahal biaya ekspor berbeda:

- Komisi lintas negara dan biaya konversi mata uang memotong omzet dalam rupiah.
- Ongkir internasional dihitung per berat tagih, bukan per paket, sehingga kemasan berat
  membuat margin turun tanpa terlihat.
- Bea masuk dan pajak tujuan bisa ditanggung pembeli atau seller, tergantung platform dan
  skema pengiriman.
- Kurs bergerak setiap hari. Harga dalam mata uang tujuan bisa terlihat tetap, tetapi laba
  dalam rupiah berubah.
- Marketplace domestik mungkin memberi margin persen lebih tinggi, tetapi laba rupiah per
  pesanan bisa lebih kecil.

Tool ini menjawab pertanyaan praktis:

- Berapa laba dan margin per pesanan setelah semua biaya ekspor?
- Berapa harga impas dan harga target dalam mata uang tujuan?
- Berapa kenaikan harga yang dibutuhkan untuk mencapai target margin?
- Pada kurs berapa laba habis, dan berapa buffer kurs saat ini?
- Apakah ekspor masih lebih untung dibanding menjual di marketplace domestik?
- Bagaimana laba berubah jika kurs bergerak dari -10 persen sampai +10 persen?

Tool ini berbeda dari [Pemeriksa Efisiensi Iklan](../57-pemeriksa-efisiensi-iklan/) yang
mengaudit ROAS dan ACOS, dari [Kalkulator Biaya Total Marketplace](../36-biaya-total-marketplace/)
yang menjumlahkan biaya domestik, dan dari [Kalkulator Titik Impas Toko](../80-kalkulator-titik-impas-toko/)
yang menghitung biaya tetap bulanan. Tool ini khusus menyusun harga ekspor per pesanan dan
membandingkannya dengan kanal domestik.

## Cara run

```
npm install
npm start
```

Buka http://localhost:8082

Tidak ada build step, tidak ada database, dan tidak ada panggilan jaringan ke marketplace.
Semua perhitungan berjalan di proses lokal.

## Fitur

- Mengisi tujuan ekspor, kode mata uang, kurs, dan harga jual di mata uang tujuan.
- Mengelola biaya per pesanan: HPP, kemasan, ongkir domestik ke gudang ekspor, ongkir
  internasional per kg, biaya tetap ekspor, dan iklan.
- Menghitung berat tagih dengan pembulatan ke atas per 0,1 kg.
- Memisahkan komisi platform, biaya pembayaran dan konversi, komisi afiliasi, cadangan
  retur, dan bea masuk dalam rincian biaya.
- Menghitung omzet rupiah, total biaya, laba per pesanan, margin, dan persentase biaya
  terhadap omzet.
- Menghitung harga impas dan harga target dalam mata uang tujuan serta rupiah.
- Membulatkan harga rekomendasi ke atas per 0,1 mata uang agar mudah dipasang.
- Menghitung kurs impas dan kurs yang dibutuhkan untuk mencapai target margin.
- Menampilkan lima skenario kurs: turun 10 persen, turun 5 persen, kurs sekarang, naik
  5 persen, dan naik 10 persen.
- Membandingkan laba ekspor dengan domestik per pesanan dan per bulan, memakai HPP,
  kemasan, ongkir domestik, iklan, dan cadangan retur yang sama.
- Menandai kanal yang lebih untung dan menghitung selisih laba bulanan.
- Memberi verdict Sehat, Di bawah target, Rugi per pesanan, atau Harga jual belum diisi.
- Memberi peringatan untuk margin di bawah target, ongkir internasional di atas 20 persen
  omzet, biaya persentase di atas 15 persen omzet, bea masuk ditanggung seller, buffer kurs
  di bawah 5 persen, kenaikan harga di atas 15 persen, dan domestik yang lebih untung.
- Menyusun rekomendasi berisi angka nyata, bukan saran umum.
- Ekspor CSV berisi rincian per pesanan, harga, kurs, pembanding domestik, volume bulanan,
  dan seluruh skenario kurs.
- Visual mengikuti DESIGN.md: monokrom, kartu 28px, pill, entrance stagger, reduced motion,
  dan dark mode tanpa flash.

## API

- GET /api/health - status proses.
- GET /api/meta - batas input, skenario kurs, label status, rumus, asumsi, dan disclaimer.
- GET /api/example - contoh blouse linen ke Malaysia dengan 120 pesanan per bulan.
- POST /api/analyze - hitung rincian biaya, harga, kurs impas, skenario, dan pembanding.
- POST /api/export - kembalikan CSV dari data yang sama.

Contoh:

```
curl -s -X POST http://localhost:8082/api/analyze \
  -H 'Content-Type: application/json' \
  -d '{"product_label":"Blouse linen wanita","destination_country":"Malaysia","currency_code":"MYR","fx_rate":3650,"selling_price_foreign":89.9,"unit_cost":65000,"packaging_cost":3500,"domestic_shipping_cost":12000,"intl_shipping_per_kg":185000,"intl_fixed_fee":8000,"weight_grams":350,"platform_fee_pct":12,"payment_fee_pct":2.5,"affiliate_fee_pct":3,"ads_cost_per_order":18000,"import_tax_pct":10,"import_tax_borne_by_seller":false,"return_reserve_pct":4,"target_margin_pct":25,"orders_per_month":120,"domestic_price":189000,"domestic_fee_pct":8}'
```

Hasil utama dari contoh:

- Harga MYR 89,90 setara Rp 328.135 per pesanan.
- Berat tagih 0,4 kg, ongkir internasional Rp 82.000.
- Komisi platform Rp 39.376,20, biaya pembayaran Rp 8.203,38, komisi afiliasi
  Rp 9.844,05, dan cadangan retur Rp 13.125,40.
- HPP, kemasan, ongkir domestik, dan iklan total Rp 98.500. Biaya tetap termasuk ongkir
  internasional Rp 180.500.
- Laba per pesanan Rp 77.085,97 dengan margin 23,49 persen, di bawah target 25 persen.
- Harga impas MYR 63,00 atau Rp 229.936,31.
- Harga target MYR 92,43, dibulatkan menjadi MYR 92,50 atau Rp 337.383,18.
- Selisih ke harga target MYR 2,60 atau 2,89 persen. Tambahan laba jika harga dinaikkan
  ke target sekitar Rp 893.958 per bulan.
- Domestik dengan harga Rp 189.000 menghasilkan laba Rp 67.820 per pesanan dan margin
  35,88 persen. Ekspor tetap lebih untung Rp 9.265,97 per pesanan atau Rp 1.111.916,40
  per bulan pada 120 pesanan.
- Kurs impas Rp 2.557,69 per MYR, dengan buffer 29,93 persen dari kurs sekarang.
- Verdict: Margin di bawah target.

Skenario kurs:

| Perubahan | Kurs | Omzet | Laba | Margin | Selisih laba | Status |
|---|---|---|---|---|---|---|
| Turun 10% | Rp 3.285 | Rp 295.322 | Rp 51.327 | 17,38% | -Rp 25.759 | Di bawah target |
| Turun 5% | Rp 3.468 | Rp 311.728 | Rp 64.207 | 20,60% | -Rp 12.879 | Di bawah target |
| Sekarang | Rp 3.650 | Rp 328.135 | Rp 77.086 | 23,49% | Rp 0 | Di bawah target |
| Naik 5% | Rp 3.833 | Rp 344.542 | Rp 89.965 | 26,11% | +Rp 12.879 | Sehat |
| Naik 10% | Rp 4.015 | Rp 360.949 | Rp 102.845 | 28,49% | +Rp 25.759 | Sehat |

Jika bea masuk 10 persen ditanggung seller, biaya bertambah Rp 32.813,50, laba turun
menjadi Rp 44.272,47, dan margin menjadi 13,49 persen.

## Cara hitung

Untuk setiap pesanan:

- Omzet rupiah = `harga jual x kurs`.
- Komisi platform = `omzet x komisi platform / 100`.
- Biaya pembayaran = `omzet x biaya pembayaran / 100`.
- Komisi afiliasi = `omzet x komisi afiliasi / 100`.
- Cadangan retur = `omzet x cadangan retur / 100`.
- Bea masuk = `omzet x bea masuk / 100`, hanya jika ditanggung seller.
- Berat tagih = `pembulatan ke atas berat gram per 100 gram / 10`.
- Ongkir internasional = `berat tagih x tarif per kg + biaya tetap ekspor`.
- Biaya tetap = `HPP + kemasan + ongkir domestik + ongkir internasional + iklan`.
- Total biaya = `komisi + pembayaran + afiliasi + retur + bea masuk + biaya tetap`.
- Laba = `omzet - total biaya`.
- Margin = `laba / omzet x 100`.

Untuk harga:

- Total biaya persen = `komisi + pembayaran + afiliasi + retur + bea masuk`.
- Harga impas rupiah = `biaya tetap / (1 - total biaya persen / 100)`.
- Harga target rupiah = `biaya tetap / (1 - total biaya persen / 100 - target margin / 100)`.
- Harga impas dan harga target dalam mata uang tujuan = `harga rupiah / kurs`.
- Harga rekomendasi = `harga target` dibulatkan ke atas per 0,1 mata uang.

Untuk kurs:

- Kurs impas = `biaya tetap / (harga jual x (1 - total biaya persen / 100))`.
- Kurs target margin = `biaya tetap / (harga jual x (1 - total biaya persen / 100 -
  target margin / 100))`.
- Buffer kurs = `(kurs sekarang - kurs impas) / kurs sekarang x 100`.

Untuk pembanding domestik:

- Laba domestik = `harga domestik - komisi domestik - cadangan retur - biaya domestik`.
- Biaya domestik = `HPP + kemasan + ongkir domestik + iklan`.
- Harga impas domestik = `biaya domestik / (1 - komisi domestik / 100 - retur / 100)`.
- Harga target domestik = `biaya domestik / (1 - komisi domestik / 100 - retur / 100 -
  target margin / 100)`.

Status:

- Sehat jika laba positif dan margin sama dengan atau di atas target.
- Di bawah target jika laba positif tetapi margin di bawah target.
- Rugi jika laba per pesanan negatif.

## Asumsi

- Perhitungan dilakukan per pesanan berisi satu unit. Pesanan multi unit perlu dihitung
  ulang dengan HPP dan ongkir gabungan.
- Kurs adalah rupiah per satu unit mata uang tujuan dan diisi manual sesuai kurs yang dipakai
  penyedia pembayaran.
- Komisi platform, biaya pembayaran, komisi afiliasi, dan cadangan retur dihitung sebagai
  persentase dari omzet kotor dalam rupiah.
- Cadangan retur adalah perkiraan biaya retur dan refund, bukan tingkat retur barang.
- Ongkir internasional memakai berat tagih yang dibulatkan ke atas per 0,1 kg, lalu dikali
  tarif per kg ditambah biaya tetap ekspor.
- Bea masuk dan pajak tujuan dihitung sebagai persentase dari harga jual. Nilai ini adalah
  penyederhanaan, bukan hitungan bea cukai resmi. Tarif sebenarnya bergantung pada kode
  barang, nilai pabean, negara asal, dan aturan negara tujuan.
- Jika bea masuk ditanggung pembeli, nilainya tidak masuk biaya seller. Jika ditanggung
  seller, nilainya masuk biaya per pesanan.
- HPP, kemasan, ongkir domestik, ongkir internasional, dan iklan adalah biaya tetap per
  pesanan yang tidak berubah saat harga jual berubah.
- Harga impas dan harga target memakai struktur biaya saat ini. Jika tarif ongkir atau
  komisi berubah, hasilnya juga berubah.
- Pembanding domestik memakai HPP, kemasan, ongkir domestik, iklan, dan cadangan retur yang
  sama, dengan satu komisi platform domestik. Perbedaan biaya iklan dan biaya layanan
  domestik tidak dipisahkan.
- Skenario kurs mengubah kurs dengan persentase yang sama dan menganggap harga jual di mata
  uang tujuan tetap. Permintaan pembeli bisa berubah setelah harga disesuaikan.
- Belum termasuk pajak penghasilan, biaya gudang, gaji tetap, dan biaya administrasi lain.
- Tool tidak melakukan panggilan jaringan ke marketplace dan tidak menyimpan data pengguna.

## Test

```
npm test
```

Test memakai node:test dan node:assert/strict, dengan 17 kasus. Cakupan meliputi meta,
perhitungan omzet dan biaya, pembulatan berat tagih, harga impas dan harga target, pembanding
domestik, skenario kurs, kurs impas, bea masuk yang ditanggung seller, verdict, peringatan,
rekomendasi, harga jual nol, harga di atas target, validasi input, normalisasi, CSV, larangan
em dash dan en dash, serta endpoint API termasuk payload terlalu besar.

## Catatan

Angka pada tool adalah estimasi dari input seller, bukan laporan akuntansi atau hitungan
bea cukai resmi. Cocokkan tarif komisi, ongkir, bea masuk, pajak, dan kurs dengan tagihan
serta dokumen resmi sebelum menetapkan harga. Untuk produk yang baru masuk ke negara tujuan,
uji harga secara bertahap dan pantau biaya retur karena biaya kirim balik lintas negara bisa
lebih besar dari nilai produk.

## Lisensi

MIT, mengikuti lisensi repository.
