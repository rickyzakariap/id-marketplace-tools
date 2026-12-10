# Pemeriksa Margin Varian

Tool web Node.js + Express untuk menghitung laba dan margin setiap varian dalam satu
listing marketplace, lalu menandai varian yang rugi atau belum mencapai target margin.
Satu listing sering berisi ukuran atau warna dengan harga dan HPP berbeda, sehingga laba
gabungan bisa terlihat sehat padahal ada varian yang menahan margin.

## Masalah yang dipecahkan

Seller biasanya melihat laba di level produk, bukan di level varian. Padahal dalam satu
listing:

- Varian besar sering punya HPP lebih tinggi, tetapi harganya tidak naik sebanding.
- Varian tertentu punya tingkat retur jauh lebih tinggi karena masalah ukuran.
- Biaya iklan menempel di listing, bukan di varian, sehingga alokasinya tidak terlihat.
- Kemasan dan biaya retur dihitung per unit, bukan per pesanan.
- Satu varian yang rugi bisa tertutup oleh varian lain yang laris.

Tanpa perhitungan per varian, seller bisa terus memproduksi varian yang sebenarnya merugi,
atau menaikkan harga varian yang sudah sehat. Tool ini menjawab pertanyaan praktis:

- Berapa laba dan margin setiap varian setelah komisi, HPP, kemasan, retur, dan iklan?
- Varian mana yang rugi dan berapa besar kerugiannya per bulan?
- Berapa harga impas dan harga target setiap varian?
- Berapa potensi tambahan laba jika varian di bawah target dinaikkan harganya?
- Bagaimana laba gabungan berubah jika semua harga naik atau turun 5 sampai 10 persen?

Tool ini berbeda dari [Kalkulator Harga Bundling](../64-kalkulator-harga-bundling/) yang
menghitung paket beberapa produk, dari [Kalkulator Harga Grosir](../62-kalkulator-harga-grosir/)
yang menyusun harga bertingkat, dari [Pemeriksa Efisiensi Iklan](../57-pemeriksa-efisiensi-iklan/)
yang mengaudit ROAS dan ACOS, dan dari [Kalkulator HPP Produksi](../66-kalkulator-hpp-produksi/)
yang menyusun HPP dari resep. Tool ini khusus membandingkan varian dalam satu listing.

## Cara run

```
npm install
npm start
```

Buka http://localhost:8077

Tidak ada build step, tidak ada database, dan tidak ada panggilan jaringan ke marketplace.
Semua perhitungan berjalan di proses lokal.

## Fitur

- Mengisi biaya listing: komisi platform, kemasan per unit, anggaran iklan per bulan, dan
  target margin.
- Mengelola varian secara langsung: tambah, hapus, dan ubah SKU, nama, harga, HPP, unit
  terjual, tingkat retur, dan biaya retur per unit.
- Menghitung omzet, komisi, HPP, kemasan, unit retur, biaya retur, dan alokasi iklan per
  varian.
- Mengalokasikan anggaran iklan menurut porsi omzet tiap varian, dengan fallback ke porsi
  unit jika omzet nol.
- Menghitung laba bersih, margin, laba per unit, dan porsi omzet serta porsi laba per varian.
- Menghitung harga impas dan harga target per varian.
- Memberi status Sehat, Di bawah target, Rugi, atau Belum ada penjualan.
- Menghitung laba gabungan, margin gabungan, laba per unit gabungan, dan jumlah varian rugi.
- Menghitung potensi tambahan laba jika varian di bawah target dinaikkan ke harga target.
- Menampilkan lima skenario perubahan harga: turun 10 persen, turun 5 persen, harga
  sekarang, naik 5 persen, dan naik 10 persen.
- Memberi peringatan untuk varian rugi, margin di bawah target, retur tinggi, iklan di atas
  10 persen omzet, biaya retur di atas 2 persen omzet, ketergantungan pada satu varian, dan
  anggaran iklan yang tidak teralokasi.
- Menyusun rekomendasi berisi angka nyata, bukan saran umum.
- Ekspor CSV berisi seluruh varian dan satu baris ringkasan.
- Visual mengikuti DESIGN.md: monokrom, kartu 28px, pill, entrance stagger, reduced motion,
  dan dark mode tanpa flash.

## API

- GET /api/health - status proses.
- GET /api/meta - batas input, skenario harga, label status, rumus, asumsi, dan disclaimer.
- GET /api/example - contoh kaos polos dengan lima varian ukuran.
- POST /api/analyze - hitung laba, margin, harga impas, harga target, dan skenario.
- POST /api/export - kembalikan CSV dari data yang sama.

Contoh:

```
curl -s -X POST http://localhost:8077/api/analyze \
  -H 'Content-Type: application/json' \
  -d '{"product_label":"Kaos polos katun 30s","platform_fee_pct":8,"packaging_cost_per_unit":1800,"ad_spend_per_month":4500000,"target_margin_pct":20,"variants":[{"sku":"KAOS-S","name":"Kaos polos S","price":75000,"unit_cost":38000,"units_sold":120,"return_rate_pct":2,"return_cost":22000},{"sku":"KAOS-M","name":"Kaos polos M","price":79000,"unit_cost":40000,"units_sold":260,"return_rate_pct":3,"return_cost":22000},{"sku":"KAOS-L","name":"Kaos polos L","price":85000,"unit_cost":43000,"units_sold":210,"return_rate_pct":4,"return_cost":22000},{"sku":"KAOS-XL","name":"Kaos polos XL","price":92000,"unit_cost":60000,"units_sold":90,"return_rate_pct":7,"return_cost":22000},{"sku":"KAOS-XXL","name":"Kaos polos XXL","price":99000,"unit_cost":82000,"units_sold":45,"return_rate_pct":14,"return_cost":22000}]}'
```

Hasil utama dari contoh:

- Total unit terjual 725 dengan omzet Rp 60.125.000.
- Komisi platform Rp 4.810.000, HPP Rp 33.080.000, kemasan Rp 1.305.000, biaya retur
  Rp 686.400, dan anggaran iklan Rp 4.500.000.
- Laba gabungan Rp 15.743.600 dengan margin 26,18 persen dan laba per unit Rp 21.715,31.
- Tiga varian sehat, satu varian di bawah target, dan satu varian rugi.
- Varian M menyumbang laba terbesar Rp 6.319.903 atau 40,14 persen total laba.
- Varian XL margin 15,67 persen, di bawah target 20 persen. Harga target Rp 97.536.
- Varian XXL rugi Rp 144.430 per bulan. Harga impas Rp 102.489 dan harga target Rp 130.958.
- Potensi tambahan laba jika semua varian dinaikkan ke harga target Rp 1.936.305 per bulan.
- Verdict: Ada varian yang rugi.

Skenario perubahan harga:

| Perubahan | Omzet | Laba | Margin | Selisih laba | Varian rugi | Status |
|---|---|---|---|---|---|---|
| Turun 10% | Rp 54.112.500 | Rp 10.212.100 | 18,87% | -Rp 5.531.500 | 1 | Di bawah target |
| Turun 5% | Rp 57.118.750 | Rp 12.977.850 | 22,72% | -Rp 2.765.750 | 1 | Sehat |
| Harga sekarang | Rp 60.125.000 | Rp 15.743.600 | 26,18% | Rp 0 | 1 | Sehat |
| Naik 5% | Rp 63.131.250 | Rp 18.509.350 | 29,32% | +Rp 2.765.750 | 0 | Sehat |
| Naik 10% | Rp 66.137.500 | Rp 21.275.100 | 32,17% | +Rp 5.531.500 | 0 | Sehat |

## Cara hitung

Untuk setiap varian:

- Omzet = `harga jual x unit terjual`.
- Komisi platform = `omzet x komisi platform / 100`.
- HPP = `HPP per unit x unit terjual`.
- Kemasan = `biaya kemasan per unit x unit terjual`.
- Unit retur = `unit terjual x tingkat retur / 100`.
- Biaya retur = `unit retur x biaya retur per unit`.
- Alokasi iklan = `anggaran iklan x omzet varian / total omzet`.
- Laba bersih = `omzet - komisi - HPP - kemasan - biaya retur - alokasi iklan`.
- Margin = `laba bersih / omzet x 100`.
- Laba per unit = `laba bersih / unit terjual`.
- Porsi omzet = `omzet varian / total omzet x 100`.
- Porsi laba = `laba varian / total laba x 100`.

Untuk harga:

- Biaya per unit = `HPP + kemasan + (tingkat retur / 100 x biaya retur) + iklan per unit`.
- Iklan per unit = `alokasi iklan / unit terjual`.
- Harga impas = `biaya per unit / (1 - komisi platform / 100)`.
- Harga target = `biaya per unit / (1 - komisi platform / 100 - target margin / 100)`.

Status varian:

- Sehat jika laba positif dan margin sama dengan atau di atas target.
- Di bawah target jika laba positif tetapi margin di bawah target.
- Rugi jika laba bersih negatif.
- Belum ada penjualan jika unit terjual nol.

## Asumsi

- Harga jual dan HPP adalah angka per unit untuk setiap varian. Unit terjual adalah jumlah
  unit yang dikirim pada periode yang sama.
- Omzet memakai unit terjual bruto. Unit retur tidak mengurangi omzet, tetapi biaya
  penanganan retur dicatat terpisah.
- Tingkat retur adalah persentase unit terjual yang kembali pada periode yang sama.
- Biaya retur per unit mencakup ongkir dua arah, pemeriksaan, dan pengemasan ulang. Nilai
  barang yang kembali ke stok tidak dihitung sebagai pemulihan.
- Kemasan dihitung untuk semua unit yang dikirim, termasuk unit yang akhirnya diretur.
- Komisi platform adalah persentase omzet. Biaya tetap per pesanan tidak dipisahkan.
- Anggaran iklan dialokasikan menurut porsi omzet. Jika omzet nol, alokasi memakai porsi
  unit terjual. Jika unit juga nol, anggaran dicatat sebagai biaya yang tidak teralokasi.
- Harga impas dan harga target memakai alokasi iklan saat ini. Jika anggaran iklan berubah,
  hasilnya juga berubah.
- Harga impas adalah harga saat laba varian nol. Harga target adalah harga saat margin
  varian sama dengan target margin yang dipilih.
- Skenario harga mengubah harga semua varian dengan persentase yang sama dan menganggap
  unit terjual tetap. Dalam kenyataan, permintaan bisa turun setelah harga naik.
- Potensi tambahan laba adalah selisih harga target dikali unit terjual, bukan perkiraan
  laba setelah perubahan permintaan.
- Belum termasuk pajak, biaya gudang, gaji tetap, dan bunga pinjaman.
- Tool tidak melakukan panggilan jaringan ke marketplace dan tidak menyimpan data pengguna.

## Test

```
npm test
```

Test memakai node:test dan node:assert/strict, dengan 16 kasus. Cakupan meliputi meta,
perhitungan total omzet dan biaya, varian sehat, varian di bawah target, varian rugi,
alokasi iklan, ringkasan, verdict dan rekomendasi, lima skenario harga, unit nol, validasi
seluruh input, normalisasi field opsional, batas jumlah varian, CSV, larangan em dash dan
en dash, serta endpoint API.

## Catatan

Angka pada tool adalah estimasi dari input seller, bukan laporan akuntansi. Cocokkan dengan
laporan penjualan, tagihan iklan, dan data retur sebelum mengubah harga atau menghentikan
varian. Untuk varian yang rugi, pertimbangkan menaikkan harga, menurunkan HPP, memperbaiki
informasi ukuran, atau menghentikan varian tersebut. Simpan CSV hasil perhitungan bersama
laporan penjualan sebagai arsip keputusan.

## Lisensi

MIT, mengikuti lisensi repository.
