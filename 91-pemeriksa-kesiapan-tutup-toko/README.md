# Pemeriksa Kesiapan Tutup Toko

Extension Chrome Manifest V3 untuk memeriksa kesiapan toko sebelum ditutup sementara,
misalnya saat libur Lebaran, cuti, renovasi, atau stok kosong. Tool ini menghitung skor
kesiapan dari checklist operasional, memperkirakan laba kotor yang hilang, membandingkannya
dengan biaya harian yang dihemat, dan menyusun jadwal tindakan dari H-7 sampai hari buka.

Tool ini bekerja dari angka dan checklist yang diisi seller sendiri. Extension tidak
membuka seller center, tidak membaca halaman marketplace, tidak memakai API marketplace,
dan tidak mengirim data ke server mana pun. Semua perhitungan berjalan di browser dari
file JavaScript yang dibundel di folder ini.

## Masalah yang dipecahkan

Menutup toko sementara terlihat sederhana, tetapi sering meninggalkan pekerjaan yang
belum selesai:

- Masih ada pesanan sudah dibayar yang belum dikirim saat toko ditutup.
- Iklan dan promo terjadwal tetap berjalan sehingga pembeli tetap bisa checkout.
- Produk masih aktif dan stok masih tersedia sehingga terjadi oversell saat libur.
- Pembeli tidak tahu toko tutup dan mengira pesanannya diabaikan.
- Seller tidak tahu berapa laba yang hilang selama tutup dan apakah biaya yang dihemat
  sebanding dengan kerugiannya.
- Setelah buka kembali, seller tidak tahu berapa pesanan tambahan yang dibutuhkan untuk
  menutup selisih pendapatan.
- Komplain, retur, dan pencairan saldo terlewat karena tidak ada jadwal yang jelas.

Tool ini menjawab pertanyaan praktis:

- Seberapa siap toko ditutup berdasarkan 12 item checklist?
- Item kritis apa saja yang masih belum selesai?
- Berapa hari toko tutup dan kapan saja langkah penting harus dilakukan?
- Berapa kontribusi tiap pesanan setelah kemasan?
- Berapa pesanan yang hilang setelah memperhitungkan pre-order?
- Berapa laba kotor yang hilang dan berapa biaya yang dihemat?
- Apakah tutup toko lebih hemat atau justru mengurangi laba?
- Berapa pesanan tambahan dan berapa hari yang dibutuhkan untuk pulih?

Tool ini berbeda dari [Pemulih Toko](../37-pemulih-toko/) yang membantu toko terkena
suspend atau akun terkunci, dari [Pelacak Kunci Promosi](../42-pelacak-kunci-promosi/)
yang menangani promo terkunci, dari [Pemantau Tenggat Kirim](../61-pemantau-tenggat-kirim/)
yang memantau tenggat pengiriman pesanan, dari
[Pelacak Kedaluwarsa Stok](../68-pelacak-kedaluwarsa-stok/) yang memantau tanggal
kedaluwarsa batch, dari [Pemeriksa Kata Terlarang](../86-pemeriksa-kata-terlarang/) yang
memeriksa teks listing, dan dari
[Kalkulator Biaya Setor Paket](../90-kalkulator-biaya-setor-paket/) yang menghitung biaya
perjalanan setor paket. Fokus tool ini adalah perencanaan tutup toko sementara dan
dampak ekonominya.

## Install (load unpacked)

1. Buka `chrome://extensions`
2. Aktifkan Developer mode di pojok kanan atas
3. Klik Load unpacked
4. Pilih folder `91-pemeriksa-kesiapan-tutup-toko`
5. Pin extension ke toolbar supaya badge terlihat

Tidak ada build step, tanpa package manager, dan tanpa proses tambahan. File yang ada
di folder langsung dimuat Chrome.

## Cara pakai

1. Klik icon extension untuk membuka popup.
2. Isi tanggal tutup dan tanggal buka kembali.
3. Isi perkiraan pesanan per hari, harga rata-rata, margin kotor, biaya kemasan, biaya
   harian yang bisa dihemat, dan persentase pesanan pre-order yang tetap dilayani.
4. Centang item checklist yang sudah benar-benar selesai.
5. Skor, dampak uang, dan jadwal tindakan muncul otomatis sekitar 180 ms setelah berhenti
   mengetik atau mengubah checklist.
6. Klik Hitung dan simpan untuk menyimpan rencana dan memperbarui badge.
7. Buka Jadwal tindakan untuk melihat tanggal H-7, H-3, H-1, hari tutup, dan hari buka.
8. Klik Ekspor CSV untuk mengunduh ringkasan, checklist, dan jadwal.
9. Klik Muat contoh untuk mencoba data bawaan, lalu Hapus hasil untuk membersihkan.

Badge di icon extension diperbarui setelah seller menekan Hitung dan simpan:

| Kondisi hasil tersimpan | Teks badge | Warna badge |
|---|---|---|
| Ada item kritis belum selesai | jumlah item kritis | ember |
| Tidak ada item kritis kurang dan status Siap | `OK` | hijau |
| Tidak ada item kritis kurang tetapi status Perlu perbaikan | skor kesiapan | sinyal |

Badge juga diperbarui saat extension dipasang, saat Chrome dibuka, saat data lokal
berubah, dan saat popup meminta pembaruan.

## Checklist kesiapan

Setiap item punya tingkat kepentingan dan bobot. Total bobot 12 item adalah 24.

| Item | Tingkat | Bobot |
|---|---|---|
| Pesanan berjalan diselesaikan | Kritis | 3 |
| Mode libur toko dijadwalkan | Kritis | 3 |
| Pembeli terbuka diberi tahu | Kritis | 3 |
| Iklan dan promo dijeda | Kritis | 3 |
| Balasan otomatis aktif | Penting | 2 |
| Stok dibatasi atau dikunci | Penting | 2 |
| Saldo dan tagihan dicek | Penting | 2 |
| Komplain dan retur dipantau | Penting | 2 |
| Kemasan dan label cukup | Opsional | 1 |
| Stok siap untuk buka kembali | Opsional | 1 |
| Tugas dan kontak darurat jelas | Opsional | 1 |
| Rencana iklan buka kembali siap | Opsional | 1 |

## Cara hitung

### Skor kesiapan

```text
bobot didapat = jumlah bobot item yang dicentang
skor = bulatkan((bobot didapat / 24) x 100)
```

Skor berada di rentang 0 sampai 100. Status ditentukan dari skor dan jumlah item kritis
yang belum selesai:

| Status | Syarat |
|---|---|
| Berisiko | 2 item kritis atau lebih belum selesai, atau skor di bawah 55 |
| Siap | 0 item kritis belum selesai dan skor minimal 85 |
| Perlu perbaikan | Semua kondisi lain |

Contoh: semua item kritis dan penting selesai tanpa item opsional menghasilkan bobot 20,
skor 83, dan status Perlu perbaikan. Menambah satu item opsional menghasilkan bobot 21,
skor 88, dan status Siap. Satu item kritis yang belum selesai walaupun skor 88 tetap
menghasilkan status Perlu perbaikan.

### Dampak uang

Istilah yang dipakai:

- `hari tutup` adalah jumlah hari kalender dari tanggal tutup sampai sehari sebelum
  tanggal buka kembali.
- `kontribusi per pesanan` adalah laba kotor per pesanan setelah biaya kemasan.
- `pre-order` adalah porsi pesanan yang tetap dilayani selama toko tutup.

Rumus:

```text
kontribusi per pesanan = harga rata-rata x margin kotor% - biaya kemasan
total pesanan potensial = pesanan per hari x hari tutup
pesanan pre-order = total pesanan potensial x pre-order%
pesanan hilang = total pesanan potensial - pesanan pre-order
laba kotor hilang = pesanan hilang x kontribusi per pesanan
biaya dihemat = biaya harian dihemat x hari tutup
dampak bersih = biaya dihemat - laba kotor hilang
```

Dampak bersih negatif berarti tutup toko mengurangi laba. Dampak bersih positif berarti
biaya yang dihemat lebih besar daripada laba kotor yang hilang. Bila dampak bersih negatif
dan kontribusi per pesanan positif:

```text
pesanan untuk pulih = bulatkan ke atas(|dampak bersih| / kontribusi per pesanan)
hari pulih = bulatkan ke atas(|dampak bersih| / (pesanan per hari x kontribusi per pesanan))
```

Bila kontribusi per pesanan nol atau negatif, tool memberi tanda margin tidak menutup
biaya kemasan dan tidak menghitung angka pemulihan.

### Jadwal tindakan

Jadwal dibuat dari tanggal tutup dan tanggal buka kembali:

| Kode | Tanggal | Tugas |
|---|---|---|
| H-7 | 7 hari sebelum tutup | Konfirmasi tanggal ke tim, hentikan promo atau iklan terjadwal |
| H-3 | 3 hari sebelum tutup | Kurangi iklan, selesaikan pesanan berjalan, cek saldo dan tagihan |
| H-1 | 1 hari sebelum tutup | Aktifkan mode libur, pasang balasan otomatis, pastikan paket diserahkan |
| Hari H | tanggal tutup | Pantau chat, komplain, dan retur, tolak pesanan baru kecuali pre-order |
| Buka | tanggal buka kembali | Buka toko, cek stok, aktifkan iklan bertahap, kirim pengumuman |

Jadwal ini pengingat umum, bukan aturan resmi marketplace.

## Contoh data bawaan

Tombol Muat contoh memakai tanggal hari ini ditambah 10 hari sebagai tanggal tutup dan
7 hari setelahnya sebagai tanggal buka kembali. Untuk contoh di README ini dipakai acuan
20 Desember 2026, sehingga tanggal tutup 30 Desember 2026 dan tanggal buka 6 Januari 2027.

Isian contoh:

| Isian | Nilai |
|---|---|
| Hari tutup | 7 hari |
| Pesanan per hari | 25 |
| Harga rata-rata per pesanan | Rp 150.000 |
| Margin kotor | 25% |
| Biaya kemasan per pesanan | Rp 2.500 |
| Biaya harian yang dihemat | Rp 150.000 |
| Pre-order tetap jalan | 10% |

Checklist contoh mencentang 8 dari 12 item. Yang belum selesai: Pembeli terbuka diberi
tahu (kritis), Saldo dan tagihan dicek (penting), Stok siap untuk buka kembali (opsional),
dan Rencana iklan buka kembali siap (opsional).

Hasil yang diharapkan:

| Ukuran | Nilai |
|---|---|
| Bobot didapat | 17 dari 24 |
| Skor kesiapan | 71/100 |
| Status | Perlu perbaikan |
| Item kritis belum selesai | 1 |
| Item penting belum selesai | 1 |
| Item opsional belum selesai | 2 |
| Kontribusi per pesanan | Rp 35.000 |
| Total pesanan potensial | 175 |
| Pesanan pre-order | 17,5 |
| Pesanan hilang | 157,5 |
| Laba kotor hilang | Rp 5.512.500 |
| Biaya dihemat | Rp 1.050.000 |
| Dampak bersih | -Rp 4.462.500 |
| Pesanan untuk pulih | 128 |
| Hari pulih | 6 |

Perhitungan skor: `(17 / 24) x 100 = 70,83`, dibulatkan menjadi 71. Perhitungan dampak
bersih: `Rp 1.050.000 - Rp 5.512.500 = -Rp 4.462.500`. Pemulihan membutuhkan
`ceil(4.462.500 / 35.000) = 128` pesanan atau `ceil(4.462.500 / 875.000) = 6` hari pada
volume 25 pesanan per hari.

## Ekspor CSV

Hasil ekspor memakai kolom berikut:

```csv
bagian,item,nilai,catatan
Ringkasan,Skor kesiapan,71/100,Perlu perbaikan
Ringkasan,Dampak bersih,-Rp 4.462.500,Tutup toko menambah kerugian
Checklist,Pesanan berjalan diselesaikan,Selesai,Kritis | Semua pesanan yang sudah dibayar dikirim atau diselesaikan sebelum toko tutup.
Jadwal,H-7,2026-12-23,Konfirmasi tanggal tutup dan buka ke tim. Hentikan promo atau iklan yang dijadwalkan mulai masa tutup.
```

Baris ringkasan berisi skor, hari tutup, kontribusi, pesanan hilang, laba kotor hilang,
biaya dihemat, dampak bersih, pesanan untuk pulih, dan hari pulih. Setelah itu ada 12 baris
checklist dan 5 baris jadwal. CSV memakai koma, mengutip sel yang berisi koma atau kutip,
dan diberi BOM UTF-8 agar rapi di Excel.

## Permission

| Permission | Alasan |
|---|---|
| `storage` | Menyimpan rencana tutup toko dan checklist terakhir di `chrome.storage.local` pada browser ini. Tidak memakai `storage.sync`, jadi data tidak dikirim ke akun Google. |

Permission yang sengaja tidak diminta:

- Tanpa `host_permissions`, karena extension tidak membaca halaman marketplace atau situs
  lain. Semua angka berasal dari isian seller.
- Tanpa `tabs`, `activeTab`, atau `scripting`, karena tidak ada scraping dan tidak ada
  interaksi dengan tab.
- Tanpa `downloads`, karena ekspor CSV memakai unduhan dari halaman popup.
- Tanpa `clipboardWrite`, karena tidak ada tombol salin.
- Tanpa `notifications` atau `alarms`, karena pengingat jadwal hanya berupa daftar tanggal
  di popup dan badge yang diperbarui saat data berubah.
- Tanpa `identity` atau `webRequest`, karena tidak ada login dan tidak ada permintaan
  jaringan.

Tidak ada remote code, CDN, `eval`, atau `new Function`. Semua JavaScript dibundel di
folder ini. Popup memakai font sistem supaya tetap berjalan offline dan tidak melakukan
permintaan jaringan.

## Struktur

```text
91-pemeriksa-kesiapan-tutup-toko/
├── manifest.json                    Manifest V3, permission storage
├── background.js                    Service worker, badge item kritis atau skor
├── lib/store-closure.js             Logika murni: tanggal, validasi, skor, ekonomi, CSV
├── popup/popup.html                 UI popup sesuai DESIGN.md
├── popup/theme.js                   Tema awal dari localStorage tanpa inline script
├── popup/popup.js                   Render verdict, checklist, dampak uang, jadwal, ekspor
├── test/store-closure.test.js       Unit test node:test
└── README.md
```

## Test

```bash
cd 91-pemeriksa-kesiapan-tutup-toko
node --test
```

Test memakai `node:test` dan `node:assert/strict`, dengan 15 kasus. Cakupan meliputi
validasi tanggal dan angka, format rupiah dan desimal, normalisasi data tersimpan, contoh
bawaan, skor dan status, ambang kritis dan skor, pre-order, margin negatif, volume nol,
jadwal tindakan, validasi input tidak valid, ekspor CSV, manifest, serta larangan remote
code dan em dash atau en dash.

## Asumsi

- Tanggal dihitung sebagai hari kalender. Toko dianggap tutup mulai tanggal tutup dan
  buka kembali pada tanggal buka, sehingga 30 Desember sampai 6 Januari berarti 7 hari
  tutup.
- Pesanan per hari adalah rata-rata. Tool tidak memodelkan lonjakan akhir pekan, tanggal
  kembar, atau hari libur nasional.
- Pre-order dianggap tetap menghasilkan pesanan dengan kontribusi yang sama per pesanan.
  Tool tidak memodelkan pengiriman tertunda atau risiko komplain karena pre-order.
- Margin kotor adalah asumsi seller terhadap harga jual sebelum dikurangi biaya kemasan.
  Bila seller ingin memasukkan biaya marketplace, iklan, atau HPP, angka margin harus
  disesuaikan sendiri. Tool tidak mencari tarif marketplace secara otomatis.
- Biaya harian yang dihemat hanya biaya yang benar-benar berhenti saat tutup, misalnya
  iklan berbayar atau lembur harian. Biaya tetap seperti sewa toko atau gaji pokok tidak
  boleh dimasukkan sebagai penghematan.
- Bobot checklist adalah prioritas internal tool, bukan kutipan kebijakan resmi
  marketplace.
- Jadwal tindakan adalah pengingat umum. Tool tidak mengubah mode libur, menghentikan
  iklan, atau menghubungi pembeli secara otomatis.
- Data disimpan tanpa enkripsi di profil Chrome pada perangkat ini.
- Tool tidak melakukan panggilan jaringan dan tidak menyimpan data pengguna di server.

## Batasan yang diketahui

- Hanya ada satu rencana tersimpan. Seller tidak bisa menyimpan beberapa skenario tutup
  toko sekaligus.
- Masa tutup dibatasi 1 sampai 120 hari. Tanggal buka harus setelah tanggal tutup.
- Checklist berisi 12 item tetap. Seller tidak bisa menambah item sendiri.
- Dampak uang hanya memperhitungkan laba kotor per pesanan dan biaya harian yang dihemat.
  Tool tidak menghitung pajak, biaya admin marketplace, refund, atau biaya penyimpanan.
- Pesanan dan hari pemulihan dihitung dengan pembulatan ke atas. Angka ini perkiraan,
  bukan jaminan penjualan setelah buka kembali.
- Bila pesanan per hari nol, hari pulih selalu nol karena volume normal tidak bisa dipakai
  sebagai dasar pemulihan.
- Jadwal tindakan dihitung dari tanggal yang dipilih, bukan dari tanggal hari ini. Tool
  tidak menampilkan hitung mundur dan tidak mengirim notifikasi.
- Tidak ada riwayat perubahan checklist atau perbandingan sebelum dan sesudah diperbaiki.
- Tidak ada integrasi dengan seller center, iklan, atau WhatsApp. Semua tindakan dilakukan
  manual oleh seller.
- Tidak ada sinkronisasi antar perangkat dan tidak ada backend.
- Data disimpan tanpa enkripsi di profil Chrome. Siapa pun yang bisa membuka profil
  tersebut bisa membaca rencana dan checklist.
- Popup memakai lebar tetap 420 px dan tinggi maksimal 600 px. Isian yang panjang tetap
  bisa digulir.
- Ekspor CSV memakai file yang diunduh lewat browser. Nama file memakai tanggal perangkat.
- Hanya diuji untuk Chrome dengan Manifest V3. Firefox dan Safari tidak menjadi target.

## Catatan

Hasil tool adalah perkiraan perencanaan, bukan laporan keuangan atau jaminan bahwa toko
aman ditutup. Periksa juga pengumuman terbaru di seller center untuk aturan mode libur,
tenggat pengiriman, dan program promo yang sedang diikuti. Simpan CSV sebagai arsip bila
seller perlu mencatat alasan dan dampak keputusan tutup toko.

## Lisensi

MIT, mengikuti lisensi repository.
