# Pemeriksa Kata Terlarang

Extension Chrome Manifest V3 untuk memeriksa judul dan deskripsi listing sebelum
diunggah. Tool mencari klaim berlebihan, klaim kesehatan, ajakan transaksi di luar
marketplace, kontak pribadi, dan kata yang mengindikasikan barang tiruan, lalu memberi
skor risiko beserta draf teks yang lebih aman.

Tool ini bekerja dari teks yang seller tempel sendiri. Extension tidak membuka halaman
marketplace, tidak memakai API marketplace, dan tidak mengirim data ke server mana pun.
Semua pemeriksaan berjalan di browser dari file JavaScript yang dibundel di folder ini.

## Masalah yang dipecahkan

Banyak listing diturunkan atau ditolak bukan karena produknya salah, tetapi karena
tulisannya. Masalah yang sering muncul:

- Judul memakai kata seperti termurah, terbaik, nomor 1, atau 100% yang sulit dibuktikan.
- Deskripsi menjanjikan menyembuhkan penyakit, padahal produk bukan obat.
- Seller mencantumkan nomor WhatsApp, tautan, atau email supaya pembeli chat langsung.
- Kata KW, replika, atau mirip original dipakai untuk menarik pembeli.
- Diskon ditulis 90% tanpa harga normal yang jelas.
- Garansi seumur hidup dijanjikan tanpa syarat yang bisa dipenuhi.
- Judul terlalu panjang, kapital semua, atau mengulang kata kunci berkali-kali.
- Seller baru sadar setelah produk diblokir atau toko kena sanksi.

Tool ini menjawab pertanyaan praktis:

- Kata atau frasa mana yang berisiko pada judul dan deskripsi ini?
- Seberapa tinggi risikonya dan bagian mana yang paling bermasalah?
- Frasa apa yang muncul dan berapa kali?
- Seperti apa teks yang lebih aman setelah frasa berisiko diganti?
- Temuan mana yang perlu disimpan sebagai bukti pemeriksaan?

Tool ini bersifat pencegahan. Tool ini berbeda dari
[Banding Produk Diblokir](../41-banding-produk-diblokir/) yang membantu menyusun
banding setelah produk sudah diblokir, dari
[Pemeriksa Kampanye Sepihak](../45-pemeriksa-kampanye-sepihak/) yang mengaudit
pendaftaran promo, dan dari [Pemeriksa Efisiensi Iklan](../57-pemeriksa-efisiensi-iklan/)
yang menghitung biaya iklan. Tool ini juga tidak menggantikan pemeriksaan kebijakan
resmi marketplace atau konsultasi hukum.

## Install (load unpacked)

1. Buka `chrome://extensions`
2. Aktifkan Developer mode di pojok kanan atas
3. Klik Load unpacked
4. Pilih folder `86-pemeriksa-kata-terlarang`
5. Pin extension ke toolbar supaya badge terlihat

Tidak ada build step, tanpa package manager, dan tanpa proses tambahan. File yang ada
di folder langsung dimuat Chrome.

## Cara pakai

1. Klik icon extension untuk membuka popup.
2. Tempel judul produk dan deskripsi yang akan diunggah.
3. Skor dan daftar temuan muncul otomatis sekitar 180 ms setelah berhenti mengetik.
4. Klik Periksa dan simpan untuk menyimpan teks dan memperbarui badge.
5. Buka Versi aman untuk melihat draf judul dan deskripsi setelah frasa berisiko
   diganti. Draf ini masih perlu diperiksa dan disunting manual.
6. Klik Ekspor CSV untuk mengunduh daftar temuan.
7. Buka Pengaturan untuk mengubah batas panjang judul. Default 120 karakter.
8. Klik Muat contoh untuk mencoba data bawaan, lalu Hapus hasil untuk membersihkan.

Badge di icon extension menampilkan jumlah temuan tingkat tinggi dari teks yang terakhir
disimpan. Badge diperbarui saat data berubah, saat extension dipasang, saat Chrome
dibuka, dan saat popup meminta pembaruan. Badge tidak berubah saat seller masih mengetik
sebelum menekan Periksa dan simpan.

## Aturan yang diperiksa

Daftar frasa adalah pola umum yang konservatif, bukan kutipan resmi kebijakan marketplace
atau regulasi. Seller tetap wajib membaca aturan platform yang dipakai.

| Aturan | Tingkat | Contoh frasa yang cocok |
|---|---|---|
| Klaim menyembuhkan | Tinggi | menyembuhkan, mengobati, sembuh total, ampuh membasmi |
| Klaim bukti medis | Sedang | teruji klinis, direkomendasikan dokter, sudah BPOM |
| Klaim superlatif | Sedang | termurah, terbaik, nomor 1, terlaris, paling cepat |
| Klaim mutlak | Sedang | 100%, dijamin 100%, selamanya, tanpa efek samping |
| Garansi berlebihan | Sedang | garansi seumur hidup, garansi selamanya, garansi tanpa syarat |
| Mengarahkan transaksi keluar | Tinggi | transfer langsung, chat WA, COD luar, order lewat WA |
| Indikasi barang tiruan | Tinggi | KW super, KW 1, replika, mirip original, grade ori |
| Diskon menyesatkan | Tinggi | diskon 90%, diskon 99%, harga palsu, coret harga |
| Kontak pribadi atau tautan | Tinggi | nomor HP Indonesia, URL, email |
| Kapital berlebihan | Ringan | lebih dari 60% huruf judul berupa kapital |
| Judul melebihi batas | Ringan | panjang judul di atas batas pengaturan |
| Kata kunci berulang | Ringan | satu kata muncul empat kali atau lebih |

Pencocokan frasa memakai batas kata setelah teks dinormalisasi ke huruf kecil dan tanda
baca diubah menjadi spasi. Artinya `Termurah` cocok, tetapi `Termurahnya` tidak. Angka
dan tanda persen dipertahankan supaya `100%` tidak dianggap sama dengan `100 ml`.

## Cara hitung

### Skor risiko

Setiap aturan yang cocok dihitung sekali, bukan dihitung per kemunculan. Bobotnya:

| Tingkat | Bobot |
|---|---|
| Tinggi | 30 |
| Sedang | 12 |
| Ringan | 5 |

`skor = jumlah bobot semua aturan yang cocok`, lalu dibatasi maksimal 100.

| Skor | Status |
|---|---|
| 0 sampai 19 | Aman |
| 20 sampai 54 | Perlu perbaikan |
| 55 sampai 100 | Berisiko tinggi |

Satu temuan tinggi menghasilkan skor 30 dan status Perlu perbaikan. Dua temuan tinggi
menghasilkan skor 60 dan status Berisiko tinggi. Satu temuan sedang saja masih Aman,
tetapi dua temuan sedang sudah Perlu perbaikan.

### Jumlah temuan

- Tinggi, sedang, dan ringan dihitung dari jumlah aturan yang cocok, bukan jumlah kata.
- `jumlah` pada setiap temuan adalah total kemunculan frasa di judul dan deskripsi.
- Satu aturan yang muncul di judul dan deskripsi tetap menjadi satu kartu temuan, dengan
  daftar bagian `Judul + Deskripsi`.

### Versi aman

Untuk setiap aturan, frasa yang cocok diganti dengan saran:

| Aturan | Pengganti |
|---|---|
| Klaim menyembuhkan | membantu merawat |
| Klaim bukti medis | dipilih banyak pembeli |
| Klaim superlatif | pilihan populer |
| Klaim mutlak | berkualitas |
| Garansi berlebihan | garansi sesuai ketentuan |
| Mengarahkan transaksi keluar | transaksi di marketplace |
| Indikasi barang tiruan | dihapus |
| Diskon menyesatkan | promo resmi |
| Kontak pribadi atau tautan | [hapus kontak] |

Spasi ganda dan tanda baca berulang dirapikan, lalu huruf pertama dikapitalkan. Versi
aman adalah draf mekanis. Kalimat bisa terasa kaku, dan penggantian tidak memahami
konteks. Seller harus membaca ulang sebelum memakai teks tersebut.

### Contoh data bawaan

Tombol Muat contoh memakai teks berikut:

```text
Judul: PROMO Serum Wajah 100% Ampuh Menyembuhkan Jerawat Termurah Garansi Seumur Hidup
Deskripsi: Dijamin 100% sembuh total dalam 3 hari. Teruji klinis dan direkomendasikan
dokter. Stok terbatas, chat WA 081234567890 untuk transfer langsung. KW super mirip
original.
```

Hasil yang diharapkan:

| Aturan | Bagian | Tingkat | Frasa | Jumlah |
|---|---|---|---|---|
| Indikasi barang tiruan | Deskripsi | Tinggi | kw super, mirip original | 2 |
| Klaim menyembuhkan | Judul + Deskripsi | Tinggi | menyembuhkan, sembuh total | 2 |
| Kontak pribadi atau tautan | Deskripsi | Tinggi | 081234567890 | 1 |
| Mengarahkan transaksi keluar | Deskripsi | Tinggi | chat wa, transfer langsung | 2 |
| Garansi berlebihan | Judul | Sedang | garansi seumur hidup | 1 |
| Klaim bukti medis | Deskripsi | Sedang | teruji klinis, direkomendasikan dokter | 2 |
| Klaim mutlak | Judul + Deskripsi | Sedang | 100%, dijamin 100% | 3 |
| Klaim superlatif | Judul | Sedang | termurah | 1 |

Ringkasan contoh:

| Ukuran | Nilai |
|---|---|
| Skor risiko | 100/100 |
| Status | Berisiko tinggi |
| Temuan tinggi | 4 |
| Temuan sedang | 4 |
| Temuan ringan | 0 |
| Total temuan | 8 |

Perhitungan skor: `4 x 30 + 4 x 12 = 168`, dibatasi menjadi 100. Contoh ini sengaja
memuat banyak pelanggaran supaya semua jenis temuan terlihat. Judul contoh masih di
bawah batas 120 karakter, sehingga tidak ada temuan panjang judul.

## Ekspor CSV

Hasil ekspor memakai kolom berikut:

```csv
bagian,aturan,tingkat,kategori,frasa,jumlah,catatan
Deskripsi,Indikasi barang tiruan,Tinggi,Keaslian produk,kw super (1) | mirip original (1),2,Kata yang mengindikasikan tiruan memicu takedown dan sengketa.
```

Kolom `frasa` berisi frasa yang cocok beserta jumlah kemunculannya, dipisah tanda `|`.
Kolom `bagian` berisi `Judul`, `Deskripsi`, atau gabungan keduanya. CSV memakai koma,
mengutip sel yang berisi koma atau kutip, dan diberi BOM UTF-8 agar rapi di Excel.

## Permission

| Permission | Alasan |
|---|---|
| `storage` | Menyimpan teks listing terakhir dan batas judul di `chrome.storage.local` pada browser ini. Tidak memakai `storage.sync`, jadi data tidak dikirim ke akun Google. |

Permission yang sengaja tidak diminta:

- Tanpa `host_permissions`, karena extension tidak membaca halaman marketplace atau situs
  lain. Teks berasal dari tempelan seller.
- Tanpa `tabs`, `activeTab`, atau `scripting`, karena tidak ada scraping dan tidak ada
  interaksi dengan tab.
- Tanpa `downloads`, karena ekspor CSV memakai unduhan dari halaman popup.
- Tanpa `clipboardWrite`, karena tidak ada tombol salin. Seller memilih teks secara
  manual bila perlu.
- Tanpa `notifications`, karena peringatan hanya berupa badge, skor, dan isi popup.
- Tanpa `alarms`, karena badge cukup diperbarui saat data berubah, saat extension
  dipasang, saat Chrome dibuka, dan saat popup meminta pembaruan.

Tidak ada remote code, CDN, `eval`, atau `new Function`. Semua JavaScript dibundel di
folder ini. Popup memakai font sistem supaya tetap berjalan offline dan tidak melakukan
permintaan jaringan.

## Struktur

```text
86-pemeriksa-kata-terlarang/
├── manifest.json                    Manifest V3, permission storage
├── background.js                    Service worker, badge temuan tinggi
├── lib/listing-copy.js              Logika murni: normalisasi, aturan, skor, versi aman, CSV
├── popup/popup.html                 UI popup sesuai DESIGN.md
├── popup/theme.js                   Tema awal dari localStorage tanpa inline script
├── popup/popup.js                   Render skor, temuan, versi aman, ekspor, pengaturan
├── test/listing-copy.test.js        Unit test node:test
└── README.md
```

## Test

```bash
cd 86-pemeriksa-kata-terlarang
node --test
```

Test memakai `node:test` dan `node:assert/strict`, dengan 14 kasus. Cakupan meliputi
normalisasi teks dan pengaturan, validasi panjang, teks bersih, klaim kesehatan dan
superlatif, batas kata, deteksi kontak dan nomor telepon, ambang skor, panjang judul,
kapital berlebihan, kata kunci berulang, penggabungan temuan, angka contoh bawaan,
ekspor CSV, manifest, serta larangan em dash dan en dash.

## Asumsi

- Teks listing diperiksa dari judul dan deskripsi saja. Gambar, varian, kategori, dan
  atribut produk tidak dinilai.
- Daftar frasa adalah pola risiko umum, bukan kutipan resmi kebijakan marketplace atau
  regulasi. Marketplace dapat mengubah aturan kapan saja.
- Pencocokan bersifat literal setelah huruf kecil dan tanda baca dirapikan. Tool tidak
  memakai model bahasa dan tidak memahami makna kalimat.
- Batas judul default 120 karakter adalah batas internal toko, bukan batas resmi
  marketplace. Seller dapat mengubahnya antara 40 dan 300 karakter.
- Satu aturan dihitung sekali untuk skor, sedangkan jumlah kemunculan dipakai untuk
  memberi gambaran seberapa sering frasa muncul.
- Nomor telepon yang dikenali adalah pola ponsel Indonesia yang diawali 08, 628, atau
  +628. Nomor kantor, nomor luar negeri, dan nomor dengan spasi atau titik di tengah
  belum tentu terdeteksi.
- URL dikenali jika diawali `http://`, `https://`, atau `www.`. Tautan tanpa awalan
  tersebut belum tentu terdeteksi.
- Versi aman adalah draf mekanis. Penggantian frasa tidak menjamin listing diterima
  marketplace.
- Teks dan pengaturan disimpan tanpa enkripsi di profil Chrome pada perangkat ini.
- Tool tidak melakukan panggilan jaringan dan tidak menyimpan data pengguna di server.

## Batasan yang diketahui

- Daftar aturan terbatas pada frasa yang tertulis di `lib/listing-copy.js`. Kata baru,
  singkatan lokal, bahasa daerah, atau ejaan kreatif bisa lolos.
- Obfuscation seperti `t.e.r.m.u.r.a.h` atau `t3rmurah` tidak dinormalisasi menjadi
  `termurah`, sehingga tidak terdeteksi.
- Pencocokan tidak memakai stemming. `murah`, `termurah`, dan `semurah` dianggap kata
  berbeda.
- Aturan kapital hanya memeriksa judul, bukan deskripsi.
- Deteksi kata berulang menghitung token apa adanya. Bentuk berimbuhan dianggap kata
  berbeda.
- Tidak ada pemeriksaan ejaan, tata bahasa, atau kualitas SEO.
- Tidak ada integrasi langsung dengan seller center. Seller menempel teks secara manual.
- Tidak ada riwayat pemeriksaan. Hanya teks terakhir yang disimpan.
- Badge menampilkan data yang terakhir disimpan, bukan teks yang sedang diketik.
- Tidak ada sinkronisasi antar perangkat dan tidak ada backend.
- Data disimpan tanpa enkripsi di profil Chrome. Siapa pun yang bisa membuka profil
  tersebut bisa membaca teks listing dan temuan.
- Popup memakai lebar tetap 420 px dan tinggi maksimal 600 px. Teks yang sangat panjang
  tetap bisa digulir, tetapi tidak nyaman dibaca sekaligus.
- Judul dibatasi 400 karakter dan deskripsi 10000 karakter di input popup. Teks yang
  lebih panjang harus dipotong dulu.
- Ekspor CSV memakai file yang diunduh lewat browser. Nama file memakai tanggal
  perangkat.
- Hanya diuji untuk Chrome dengan Manifest V3. Firefox dan Safari tidak menjadi target.

## Catatan

Hasil tool adalah petunjuk awal, bukan keputusan hukum atau jaminan bahwa listing akan
lolos. Kebijakan marketplace berbeda satu sama lain dan bisa berubah. Untuk produk
kesehatan, kosmetik, makanan, dan elektronik, periksa juga izin edar dan dokumen merek
yang berlaku. Simpan CSV temuan sebagai arsip bila seller perlu menunjukkan bahwa teks
sudah diperiksa sebelum diunggah.

## Lisensi

MIT, mengikuti lisensi repository.
