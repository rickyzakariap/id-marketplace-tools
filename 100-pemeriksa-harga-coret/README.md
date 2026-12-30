# Pemeriksa Harga Coret

Extension Chrome Manifest V3 untuk memeriksa kewajaran harga coret dan diskon sebelum
promo dipasang. Tool membandingkan harga coret yang direncanakan dengan harga normal dan
harga terendah 30 hari, lalu menghitung diskon jujur, margin bersih per unit, harga impas,
harga untuk target margin, dan harga coret yang disarankan.

Tool ini bekerja dari angka yang diisi seller sendiri. Extension tidak membuka seller
center, tidak membaca halaman marketplace, dan tidak mengirim data ke server mana pun.
Semua perhitungan berjalan di browser dari file JavaScript yang dibundel di folder ini.

## Masalah yang dipecahkan

Harga coret yang terlalu tinggi sering dipakai untuk membuat diskon terlihat besar. Bagi
pembeli, itu terasa menipu. Bagi seller, harga coret yang salah juga bisa membuat promo
tampak tidak wajar, memicu komplain, atau menutupi margin yang sebenarnya tipis. Masalah
yang sering muncul:

- Harga coret dipasang jauh di atas harga normal, padahal harga itu tidak pernah berlaku.
- Diskon dihitung dari harga coret yang digelembungkan, bukan dari harga yang benar-benar
  berlaku dalam 30 hari terakhir.
- Seller hanya melihat persentase diskon besar, lalu lupa mengecek margin setelah biaya
  marketplace dan HPP.
- Harga jual setelah diskon ternyata di bawah harga impas.
- Harga coret masih di bawah harga normal, tetapi di atas harga terendah 30 hari sehingga
  klaim diskonnya tetap berlebihan.
- Harga jual sama dengan harga acuan, tetapi tetap diberi label diskon.

Tool ini menjawab pertanyaan praktis:

- Berapa harga acuan wajar dari harga normal dan harga terendah 30 hari?
- Berapa diskon yang diklaim dan berapa diskon jujur dari harga acuan?
- Berapa kelebihan acuan harga coret dibanding harga wajar?
- Berapa margin bersih per unit setelah biaya marketplace dan HPP?
- Berapa harga impas dan harga minimum untuk mencapai target margin?
- Berapa harga coret yang masih wajar dipasang?
- Temuan apa yang perlu diperbaiki sebelum promo diterbitkan?

Tool ini berbeda dari [Kalkulator Biaya Promo](../14-promo-cost-calculator/) yang menghitung
biaya program promo, dari [Pemeriksa Program Diskon](../35-program-diskon-checker/) yang
mengecek dampak diskon marketplace terhadap margin, dan dari
[Pemeriksa Realisasi Diskon](../48-pemeriksa-realisasi-diskon/) yang mengaudit potongan
setelah transaksi. Tool ini fokus pada satu hal sebelum promo dibuat: apakah harga coret
dan diskon yang akan ditampilkan masuk akal serta masih menguntungkan.

## Install (load unpacked)

1. Buka `chrome://extensions`
2. Aktifkan Developer mode di pojok kanan atas
3. Klik Load unpacked
4. Pilih folder `100-pemeriksa-harga-coret`
5. Pin extension ke toolbar supaya badge terlihat

Tidak ada build step, tanpa package manager, dan tanpa proses tambahan. File yang ada
di folder langsung dimuat Chrome.

## Cara pakai

1. Klik icon extension untuk membuka popup.
2. Isi nama produk, harga normal saat ini, dan harga terendah 30 hari terakhir.
3. Isi harga coret yang mau dipasang dan harga jual setelah diskon.
4. Isi biaya marketplace dalam persen, HPP per unit, dan target margin bersih.
5. Status, diskon diklaim, diskon jujur, margin, temuan, dan tindak lanjut muncul otomatis
   sekitar 180 ms setelah berhenti mengetik.
6. Klik Periksa dan simpan untuk menyimpan data dan memperbarui badge.
7. Klik Ekspor CSV untuk mengunduh ringkasan, temuan, dan tindak lanjut.
8. Klik Muat contoh untuk mencoba data bawaan, lalu Hapus hasil untuk membersihkan.

Badge di icon extension diperbarui setelah seller menekan Periksa dan simpan:

| Kondisi hasil tersimpan | Teks badge | Warna badge |
|---|---|---|
| Status Harga coret wajar | `OK` | hijau |
| Ada temuan tingkat Tinggi | jumlah temuan Tinggi | ember |
| Tidak ada temuan Tinggi tetapi ada temuan lain | jumlah semua temuan | sinyal |
| Belum ada data valid | kosong | - |

Badge juga diperbarui saat extension dipasang, saat Chrome dibuka, saat data lokal
berubah, dan saat popup meminta pembaruan.

## Status audit

Status ditentukan berurutan dari atas ke bawah. Status pertama yang cocok dipakai.

| Status | Syarat | Arti |
|---|---|---|
| Rugi setelah biaya | Margin bersih 0 atau negatif | Harga jual di bawah harga impas |
| Harga coret digelembungkan | Harga coret lebih tinggi dari harga normal | Acuan diskon tidak masuk akal |
| Acuan di atas harga terendah | Harga coret lebih tinggi dari harga terendah 30 hari | Klaim diskon memakai acuan lama yang lebih tinggi |
| Margin di bawah target | Margin bersih positif tetapi di bawah target | Promo jalan tetapi target laba tidak tercapai |
| Harga coret wajar | Tidak ada syarat di atas | Harga coret dan margin masih sesuai |

## Temuan dan skor risiko

Setiap kondisi yang terpenuhi menjadi satu temuan. Bobot temuan dipakai untuk skor risiko.

| Kode | Temuan | Tingkat | Kondisi | Bobot |
|---|---|---|---|---|
| `loss` | Rugi setelah biaya | Tinggi | Margin bersih 0 atau negatif | 40 |
| `inflated` | Harga coret di atas harga normal | Tinggi | Harga coret lebih besar dari harga normal | 40 |
| `high-reference` | Acuan di atas harga terendah | Sedang | Harga coret lebih besar dari harga terendah 30 hari | 15 |
| `thin-margin` | Margin di bawah target | Sedang | Margin positif tetapi di bawah target margin | 15 |
| `no-discount` | Tidak ada diskon nyata | Rendah | Harga jual sama atau lebih tinggi dari harga acuan | 5 |

```text
skor risiko = min(100, jumlah bobot semua temuan)
```

| Skor risiko | Level |
|---|---|
| 0 | Aman |
| 1 sampai 39 | Perlu klarifikasi |
| 40 sampai 100 | Bermasalah |

Contoh: satu temuan Tinggi saja sudah menghasilkan skor 40 dan level Bermasalah. Satu
temuan Sedang saja menghasilkan skor 15 dan level Perlu klarifikasi.

## Cara hitung

Istilah yang dipakai:

- `harga normal` adalah harga jual produk saat ini tanpa promo.
- `harga terendah 30 hari` adalah harga jual terendah yang benar-benar berlaku dalam 30
  hari terakhir.
- `harga acuan wajar` adalah harga terendah antara harga normal dan harga terendah 30 hari.
- `harga coret` adalah harga sebelum diskon yang ditampilkan di halaman produk.
- `harga jual` adalah harga yang benar-benar dibayar pembeli setelah diskon.
- `diskon jujur` adalah selisih harga acuan wajar dengan harga jual. Nilai negatif berarti
  harga jual di atas acuan.

Rumus:

```text
harga acuan wajar = min(harga normal, harga terendah 30 hari)
diskon diklaim = harga coret - harga jual
persen diskon diklaim = diskon diklaim / harga coret x 100
diskon jujur = harga acuan wajar - harga jual
persen diskon jujur = diskon jujur / harga acuan wajar x 100
kelebihan acuan = max(0, harga coret - harga acuan wajar)
rasio harga coret = harga coret / harga acuan wajar
omzet bersih = bulatkan(harga jual x (1 - biaya marketplace%))
margin bersih = omzet bersih - HPP
persen margin = margin bersih / harga jual x 100
harga impas = ceil(HPP / (1 - biaya marketplace%))
harga target = ceil(HPP / (1 - biaya marketplace% - target margin%))
harga coret disarankan = harga acuan wajar
diskon maksimal untuk target = (harga acuan wajar - harga target) / harga acuan wajar x 100
```

Nilai uang dibulatkan ke rupiah terdekat, kecuali harga impas dan harga target yang
dibulatkan ke atas agar tidak kurang dari batas. Persen dibulatkan dua angka di belakang
koma untuk perhitungan dan satu angka di belakang koma untuk tampilan. `ceil` berarti
pembulatan ke atas ke rupiah penuh.

## Contoh data bawaan

Tombol Muat contoh memakai data berikut:

| Isian | Nilai |
|---|---|
| Nama produk | Sepatu Lari Kanvas |
| Harga normal saat ini | Rp 149.000 |
| Harga terendah 30 hari | Rp 129.000 |
| Harga coret yang mau dipasang | Rp 299.000 |
| Harga jual setelah diskon | Rp 119.000 |
| Biaya marketplace | 8% |
| HPP per unit | Rp 65.000 |
| Target margin bersih | 15% |

Hasil yang diharapkan:

| Ukuran | Nilai |
|---|---|
| Harga acuan wajar | Rp 129.000 |
| Diskon diklaim | Rp 180.000 (60,2%) |
| Diskon jujur | Rp 10.000 (7,75%) |
| Kelebihan acuan | Rp 170.000 |
| Rasio harga coret | 2,32x |
| Omzet bersih per unit | Rp 109.480 |
| Margin bersih per unit | Rp 44.480 (37,38%) |
| Harga impas | Rp 70.653 |
| Harga untuk target margin | Rp 84.416 |
| Harga coret disarankan | Rp 129.000 |
| Diskon maksimal untuk target 15% | 34,56% |
| Status | Harga coret digelembungkan |
| Skor risiko | 55/100 |
| Level risiko | Bermasalah |
| Jumlah temuan | 2 |

Perhitungan:

```text
harga acuan wajar = min(Rp 149.000, Rp 129.000) = Rp 129.000
diskon diklaim = Rp 299.000 - Rp 119.000 = Rp 180.000
persen diskon diklaim = Rp 180.000 / Rp 299.000 x 100 = 60,2%
diskon jujur = Rp 129.000 - Rp 119.000 = Rp 10.000
persen diskon jujur = Rp 10.000 / Rp 129.000 x 100 = 7,75%
kelebihan acuan = Rp 299.000 - Rp 129.000 = Rp 170.000
rasio harga coret = Rp 299.000 / Rp 129.000 = 2,32x
omzet bersih = bulatkan(Rp 119.000 x 0,92) = Rp 109.480
margin bersih = Rp 109.480 - Rp 65.000 = Rp 44.480
persen margin = Rp 44.480 / Rp 119.000 x 100 = 37,38%
harga impas = ceil(Rp 65.000 / 0,92) = Rp 70.653
harga target = ceil(Rp 65.000 / 0,77) = Rp 84.416
skor risiko = min(100, 40 + 15) = 55
```

Temuan contoh: Harga coret di atas harga normal (Tinggi) dan Acuan di atas harga terendah
(Sedang).

## Ekspor CSV

Hasil ekspor memakai kolom berikut:

```csv
bagian,item,nilai,catatan
```

Urutan lengkapnya: satu baris header, dua belas baris ringkasan, baris temuan, lalu baris
tindakan. CSV memakai koma, mengutip sel yang berisi koma, kutip, atau baris baru, dan
diberi BOM UTF-8 agar rapi di Excel. Nama file memakai tanggal perangkat, misalnya
`harga-coret-2026-12-30.csv`.

## Permission

| Permission | Alasan |
|---|---|
| `storage` | Menyimpan data terakhir di `chrome.storage.local` browser ini. |

Tool tidak memakai `storage.sync`, jadi data tidak dikirim ke akun Google.

Permission yang sengaja tidak diminta:

- Tanpa `host_permissions`, karena extension tidak membaca halaman marketplace atau situs
  lain. Semua angka berasal dari isian seller.
- Tanpa `tabs`, `activeTab`, atau `scripting`, karena tidak ada scraping dan tidak ada
  interaksi dengan tab.
- Tanpa `downloads`, karena ekspor CSV memakai unduhan dari halaman popup.
- Tanpa `clipboardWrite`, karena tidak ada tombol salin.
- Tanpa `notifications` atau `alarms`, karena tidak ada pengingat terjadwal.
- Tanpa `identity` atau `webRequest`, karena tidak ada login dan tidak ada permintaan
  jaringan.

Tidak ada remote code, CDN, `eval`, atau `new Function`. Semua JavaScript dibundel di
folder ini. Popup memakai font sistem supaya tetap berjalan offline dan tidak melakukan
permintaan jaringan.

## Struktur

```text
100-pemeriksa-harga-coret/
├── manifest.json                    Manifest V3, permission storage
├── background.js                    Service worker, badge temuan
├── lib/harga-coret.js               Logika murni: validasi, hitung, temuan, CSV
├── popup/popup.html                 UI popup sesuai DESIGN.md
├── popup/theme.js                   Tema awal dari localStorage tanpa inline script
├── popup/popup.js                   Render status, metrik, temuan, tindak lanjut, ekspor
├── test/harga-coret.test.js         Unit test node:test
└── README.md
```

## Test

```bash
cd 100-pemeriksa-harga-coret
node --test
```

Test memakai `node:test` dan `node:assert/strict`. Cakupan meliputi format angka, validasi
input, normalisasi, contoh bawaan, harga coret wajar, rugi, acuan di atas harga terendah,
margin di bawah target, tidak ada diskon nyata, batas skor risiko, ekspor CSV, manifest,
serta larangan remote code dan em dash atau en dash.

## Asumsi

- Harga acuan wajar diambil dari nilai terendah antara harga normal saat ini dan harga
  terendah 30 hari. Tool tidak mengakses riwayat harga marketplace, jadi seller harus
  mengisi angka riwayat yang benar.
- Diskon diklaim dihitung dari harga coret yang direncanakan. Diskon jujur dihitung dari
  harga acuan wajar. Keduanya bukan pernyataan hukum dan bukan audit resmi.
- Biaya marketplace dimodelkan sebagai satu persen dari harga jual. Gabungkan admin,
  layanan, affiliate, dan program promo yang berlaku untuk akun dan kategori Anda.
- Margin bersih dihitung sebelum pajak, biaya iklan, biaya kemasan, ongkir yang
  ditanggung seller, dan biaya operasional tetap.
- Harga impas dan harga target mengabaikan pembulatan harga ke kelipatan tertentu. Seller
  tetap perlu membulatkan harga jual ke atas.
- Target margin diisi dalam persen dari harga jual. Biaya marketplace ditambah target
  margin harus kurang dari 100% agar harga target bisa dihitung.
- Harga coret disarankan sama dengan harga acuan wajar. Tool tidak memodelkan aturan
  khusus tiap marketplace, kebijakan periode promo, atau ketentuan hukum setempat.
- Data disimpan tanpa enkripsi di profil Chrome pada perangkat ini.
- Tool tidak melakukan panggilan jaringan dan tidak menyimpan data pengguna di server.

## Batasan yang diketahui

- Hanya ada satu data promo tersimpan. Seller tidak bisa menyimpan banyak produk atau
  membandingkan beberapa skenario harga sekaligus.
- Tool tidak membaca riwayat harga dari marketplace. Harga normal dan harga terendah 30
  hari diisi manual.
- Harga coret dan harga jual harus dalam Rupiah. Tidak ada mata uang lain atau konversi
  kurs.
- Tidak ada unggah foto, tangkapan layar produk, atau lampiran lain.
- Tidak ada integrasi dengan seller center, spreadsheet, atau sistem ERP.
- Badge dihitung ulang saat data disimpan, saat extension dipasang, saat Chrome dibuka,
  dan saat data berubah. Badge tidak berubah sendiri tanpa ada perubahan data.
- Tidak ada notifikasi push, pengingat terjadwal, atau riwayat perubahan harga.
- Setelah data disimpan, hasil tidak berubah kecuali seller mengubah isian.
- Ekspor CSV memakai file yang diunduh lewat browser. Nama file memakai tanggal perangkat.
- Popup memakai lebar tetap 420 px dan tinggi maksimal 600 px. Isian panjang tetap bisa
  digulir.
- Tidak ada sinkronisasi antar perangkat. Data yang disimpan tanpa enkripsi di profil
  Chrome bisa dibaca siapa pun yang membuka profil tersebut.
- Hanya diuji untuk Chrome dengan Manifest V3. Firefox dan Safari tidak menjadi target.

## Catatan

Harga coret yang wajar membantu pembeli memahami nilainya dan menjaga kepercayaan toko.
Gunakan angka riwayat harga yang benar, lalu pastikan harga jual setelah diskon tetap
menutup HPP, biaya marketplace, dan target margin sebelum promo diterbitkan.

## Lisensi

MIT, mengikuti lisensi repository.
