# Pemeriksa Biaya Garansi

Tool web Node.js + Express untuk menghitung biaya klaim garansi per unit, cadangan yang
perlu disiapkan, batas tingkat klaim agar target margin tetap tercapai, dan skenario
kenaikan klaim. Tool ini membantu seller melihat garansi sebagai biaya nyata, bukan
kejutan di bulan berikutnya.

## Masalah yang dipecahkan

Seller produk bergaransi sering menghitung HPP, komisi, iklan, dan ongkir, tetapi lupa
memasukkan biaya klaim. Padahal setiap klaim bisa berarti:

- Unit pengganti dengan HPP penuh.
- Biaya perbaikan, suku cadang, dan teknisi.
- Ongkir dua arah untuk mengirim unit rusak dan mengirim unit pengganti.
- Waktu admin untuk verifikasi, komunikasi, dan pencatatan.
- Cadangan kas yang harus disiapkan karena klaim datang setelah penjualan.

Tanpa perhitungan ini, laba terlihat lebih besar dari kenyataan. Seller juga tidak tahu
berapa tingkat klaim yang masih aman, kapan harus menaikkan harga, dan berapa cadangan
yang cukup.

Tool ini menjawab pertanyaan praktis:

- Berapa biaya garansi per unit dan per bulan?
- Berapa biaya rata-rata untuk satu klaim?
- Berapa cadangan yang perlu disiapkan untuk 3, 6, atau 12 bulan?
- Berapa selisih cadangan saat ini dengan target?
- Berapa estimasi kewajiban garansi sepanjang masa garansi?
- Berapa batas tingkat klaim agar target margin tetap tercapai?
- Pada tingkat klaim berapa penjualan mulai rugi?
- Berapa harga minimum untuk mencapai target margin setelah garansi?
- Bagaimana margin berubah pada tingkat klaim 2 sampai 18 persen?

Tool ini berbeda dari [Kalkulator Biaya Retur](../31-biaya-retur-tracker/) yang menghitung
kerugian retur dan pengiriman dua arah, dari [Klaim Paket Hilang](../40-klaim-paket-hilang/)
yang menghitung kompensasi paket hilang atau rusak, dari
[Refund Tanpa Retur](../50-pemeriksa-refund-tanpa-retur/) yang mengaudit refund tanpa
barang kembali, dan dari [Pelacak Komplain](../19-komplain-tracker/) yang memantau SLA
komplain. Tool ini khusus biaya klaim garansi setelah produk terjual, termasuk penggantian,
perbaikan, ongkir klaim, dan cadangan.

## Cara run

```
npm install
npm start
```

Buka http://localhost:8073

Tidak ada build step, tidak ada database, dan tidak ada panggilan jaringan ke marketplace.
Semua perhitungan berjalan di proses lokal.

## Fitur

- Menghitung jumlah klaim per bulan dari unit terjual dan tingkat klaim.
- Memisahkan klaim penggantian dan klaim perbaikan sesuai porsi penggantian.
- Menghitung biaya penggantian, biaya perbaikan, ongkir dua arah, dan biaya admin.
- Menghitung total biaya garansi per bulan dan per tahun.
- Menghitung biaya garansi per unit dan persentasenya terhadap harga jual.
- Menghitung biaya rata-rata per klaim.
- Menghitung omzet, komisi platform, HPP, biaya lain, laba kotor, laba setelah garansi,
  dan margin setelah garansi.
- Menghitung margin kotor per unit dan target margin per unit.
- Menghitung batas klaim per bulan dan batas tingkat klaim agar target margin tercapai.
- Menghitung titik balik tingkat klaim, yaitu tingkat klaim saat laba menjadi nol.
- Menghitung harga minimum untuk mencapai target margin setelah garansi.
- Menghitung target cadangan dari biaya garansi bulanan dikali bulan cadangan.
- Menghitung selisih cadangan saat ini dengan target.
- Menghitung estimasi kewajiban garansi dari biaya garansi bulanan dikali masa garansi.
- Menghitung berapa bulan biaya garansi yang bisa ditutup cadangan saat ini.
- Menampilkan enam skenario tingkat klaim: 2, 4, 6, 8, 12, dan 18 persen.
- Memberi status cadangan aman, tipis, atau kurang.
- Memberi status skenario aman, di atas target margin, atau rugi.
- Memberi peringatan untuk cadangan kurang, kewajiban lebih besar dari cadangan, masa
  garansi lebih panjang dari kebijakan cadangan, biaya pengganti mahal, biaya garansi di
  atas 5 persen harga, klaim di atas batas target, klaim melewati titik balik, dan margin
  di bawah target.
- Menyusun rekomendasi berisi angka nyata, bukan saran umum.
- Ekspor CSV berisi seluruh skenario.
- Visual mengikuti DESIGN.md: monokrom, kartu 28px, pill, entrance stagger, reduced motion,
  dan dark mode tanpa flash.

## API

- GET /api/health - status proses.
- GET /api/meta - batas input, skenario klaim, label status, rumus, asumsi, dan disclaimer.
- GET /api/example - contoh produk lampu meja dengan 300 unit per bulan.
- POST /api/analyze - hitung biaya garansi, margin, cadangan, batas klaim, dan skenario.
- POST /api/export - kembalikan CSV dari data yang sama.

Contoh:

```
curl -s -X POST http://localhost:8073/api/analyze \
  -H 'Content-Type: application/json' \
  -d '{"product_label":"Lampu meja portabel","units_sold_per_month":300,"selling_price":250000,"unit_cost":140000,"warranty_months":12,"claim_rate_pct":6,"replacement_share_pct":60,"replacement_cost":150000,"repair_cost":45000,"shipping_cost_per_claim":24000,"admin_cost_per_claim":8000,"reserve_months":3,"current_reserve":3000000,"target_margin_pct":25,"platform_fee_pct":8,"other_cost_per_unit":6000}'
```

Hasil utama dari contoh:

- Klaim 18 per bulan, terdiri dari 10,8 klaim penggantian dan 7,2 klaim perbaikan.
- Biaya penggantian Rp 1.620.000, perbaikan Rp 324.000, ongkir Rp 432.000, dan admin
  Rp 144.000.
- Total biaya garansi Rp 2.520.000 per bulan atau Rp 30.240.000 per tahun.
- Biaya garansi Rp 8.400 per unit, yaitu 3,36 persen dari harga jual.
- Biaya rata-rata per klaim Rp 140.000.
- Omzet Rp 75.000.000, komisi platform Rp 6.000.000, HPP Rp 42.000.000, dan biaya lain
  Rp 1.800.000.
- Laba kotor sebelum garansi Rp 25.200.000. Laba setelah garansi Rp 22.680.000 dengan
  margin 30,24 persen.
- Margin kotor per unit Rp 84.000. Target margin 25 persen setara Rp 62.500 per unit.
  Sisa anggaran garansi Rp 21.500 per unit.
- Batas klaim agar target margin tercapai 15,36 persen atau 46,07 klaim per bulan. Klaim
  saat ini 6 persen, jadi masih di bawah batas.
- Titik balik klaim 60 persen. Di atas tingkat itu penjualan mulai rugi.
- Harga minimum untuk target margin setelah garansi Rp 230.448. Harga sekarang Rp 250.000,
  jadi masih ada ruang Rp 19.552.
- Target cadangan 3 bulan Rp 7.560.000. Cadangan saat ini Rp 3.000.000, kurang
  Rp 4.560.000.
- Estimasi kewajiban garansi 12 bulan Rp 30.240.000. Cadangan saat ini baru menutup
  9,92 persen dari kewajiban tersebut.
- Cadangan saat ini menutup 1,19 bulan biaya garansi.
- Verdict: Cadangan garansi kurang.

Skenario tingkat klaim:

| Klaim | Klaim per bulan | Biaya bulanan | Biaya per unit | % harga | Laba setelah garansi | Margin | Status |
|---|---|---|---|---|---|---|---|
| 2% | 6,00 | Rp 840.000 | Rp 2.800 | 1,12% | Rp 24.360.000 | 32,48% | Aman |
| 4% | 12,00 | Rp 1.680.000 | Rp 5.600 | 2,24% | Rp 23.520.000 | 31,36% | Aman |
| 6% | 18,00 | Rp 2.520.000 | Rp 8.400 | 3,36% | Rp 22.680.000 | 30,24% | Aman |
| 8% | 24,00 | Rp 3.360.000 | Rp 11.200 | 4,48% | Rp 21.840.000 | 29,12% | Aman |
| 12% | 36,00 | Rp 5.040.000 | Rp 16.800 | 6,72% | Rp 20.160.000 | 26,88% | Aman |
| 18% | 54,00 | Rp 7.560.000 | Rp 25.200 | 10,08% | Rp 17.640.000 | 23,52% | Di atas target |

Pada skenario 18 persen, laba masih positif, tetapi margin 23,52 persen sudah di bawah
target 25 persen. Tool menandainya sebagai Di atas target, bukan Rugi. Status Rugi baru
muncul ketika laba setelah garansi negatif, yaitu di atas titik balik 60 persen.

## Cara hitung

Untuk setiap bulan:

- Klaim = `unit terjual x tingkat klaim / 100`.
- Klaim penggantian = `klaim x porsi penggantian / 100`.
- Klaim perbaikan = `klaim - klaim penggantian`.
- Biaya penggantian = `klaim penggantian x biaya unit pengganti`.
- Biaya perbaikan = `klaim perbaikan x biaya perbaikan`.
- Ongkir klaim = `klaim x ongkir per klaim`.
- Admin klaim = `klaim x biaya admin per klaim`.
- Total biaya garansi = jumlah keempat komponen di atas.
- Biaya per unit = `total biaya garansi / unit terjual`.
- Biaya per klaim = `total biaya garansi / klaim`.
- Persentase harga = `biaya per unit / harga jual x 100`.

Untuk margin:

- Omzet = `unit terjual x harga jual`.
- Komisi platform = `omzet x komisi platform / 100`.
- HPP = `unit terjual x HPP per unit`.
- Biaya lain = `unit terjual x biaya lain per unit`.
- Laba kotor sebelum garansi = `omzet - komisi - HPP - biaya lain`.
- Laba setelah garansi = `laba kotor sebelum garansi - total biaya garansi`.
- Margin setelah garansi = `laba setelah garansi / omzet x 100`.
- Margin kotor per unit = `harga jual x (1 - komisi/100) - HPP - biaya lain per unit`.
- Anggaran garansi per unit = `margin kotor per unit - harga jual x target margin / 100`.
- Batas klaim per bulan = `anggaran garansi per unit x unit terjual / biaya per klaim`.
- Batas tingkat klaim = `batas klaim per bulan / unit terjual x 100`.
- Titik balik klaim = `margin kotor per unit / biaya per klaim x 100`.
- Harga minimum target = `(HPP + biaya lain + biaya garansi per unit) / (1 - komisi/100 - target margin/100)`.

Untuk cadangan:

- Target cadangan = `total biaya garansi x bulan cadangan`.
- Selisih cadangan = `target cadangan - cadangan saat ini`. Nilai positif berarti kurang.
- Estimasi kewajiban = `total biaya garansi x masa garansi`.
- Cadangan menutup = `cadangan saat ini / total biaya garansi` dalam bulan.
- Status cadangan aman jika cadangan memenuhi target, tipis jika minimal 60 persen target,
  dan kurang jika di bawah 60 persen target.

## Asumsi

- Tingkat klaim adalah persentase unit terjual per bulan yang mengajukan garansi. Angka ini
  bukan tingkat klaim sepanjang masa garansi. Jika klaim menumpuk di bulan tertentu, pakai
  rata-rata beberapa bulan.
- Klaim dianggap terbagi rata antara penggantian dan perbaikan sesuai porsi penggantian.
  Tool tidak memodelkan antrean servis atau waktu tunggu perbaikan.
- Biaya unit pengganti adalah HPP unit baru. Ongkir dan admin dihitung terpisah per klaim.
- Biaya perbaikan mencakup suku cadang, teknisi, dan biaya servis lain. Tidak ada biaya
  diagnosa terpisah.
- Ongkir per klaim mencakup pengiriman unit rusak ke seller dan unit pengganti ke pembeli.
  Jika pembeli menanggung sebagian ongkir, turunkan angka ini.
- Biaya admin per klaim adalah perkiraan waktu CS dan pencatatan, bukan biaya gaji penuh.
- Target cadangan adalah kebijakan seller, bukan kewajiban akuntansi. Estimasi kewajiban
  memakai asumsi volume dan tingkat klaim tetap sepanjang masa garansi.
- Margin memakai komisi platform, HPP, dan biaya lain per unit. Belum termasuk pajak, retur,
  refund, biaya penyimpanan, dan bunga pinjaman.
- Harga minimum target menganggap komisi dan biaya lain tetap. Jika harga naik, komisi
  dalam rupiah ikut naik sesuai persentase.
- Pembulatan memakai dua angka desimal untuk persentase dan nilai antara. Tampilan rupiah
  dibulatkan ke rupiah terdekat.
- Tool tidak melakukan panggilan jaringan ke marketplace dan tidak menyimpan data pengguna.

## Test

```
npm test
```

Test memakai node:test dan node:assert/strict, dengan 15 kasus. Cakupan meliputi meta,
perhitungan klaim dan komponen biaya, operasional dan laba setelah garansi, margin dan
batas klaim, target cadangan dan estimasi kewajiban, enam skenario klaim, verdict cadangan
kurang, klaim di atas target margin, klaim melewati titik balik, unit nol, validasi seluruh
input, normalisasi field opsional, CSV, larangan em dash dan en dash, serta endpoint API.

## Catatan

Angka pada tool adalah estimasi dari input seller, bukan laporan akuntansi atau cadangan
resmi. Cocokkan dengan riwayat klaim, tagihan perbaikan, biaya pengganti, dan laporan
keuangan sebelum menetapkan harga atau masa garansi. Untuk produk dengan klaim mahal,
pertimbangkan garansi lebih pendek, syarat klaim yang jelas, pemeriksaan kualitas sebelum
kirim, atau cadangan yang lebih besar. Simpan CSV hasil perhitungan bersama data klaim
sebagai arsip keputusan.

## Lisensi

MIT, mengikuti lisensi repository.
