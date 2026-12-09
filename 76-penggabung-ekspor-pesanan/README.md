# Penggabung Ekspor Pesanan

Extension Chrome Manifest V3 untuk menggabungkan file ekspor pesanan dari beberapa
marketplace menjadi satu daftar, membuang duplikat, dan memeriksa apakah dana yang
dicairkan cocok dengan nilai pesanan dikurangi potongan. Badge di icon extension
menunjukkan jumlah pesanan yang selisihnya di luar toleransi.

Tool ini bekerja dari file CSV yang seller unduh sendiri dari seller center. Extension
tidak masuk ke halaman marketplace, tidak memakai API marketplace, dan tidak mengirim
data ke server mana pun.

## Masalah yang dipecahkan

Seller yang berjualan di Shopee, TikTok Shop, dan Tokopedia biasanya mengunduh laporan
pesanan terpisah untuk setiap kanal. Saat rekonsiliasi muncul masalah berikut:

- Pesanan yang sama masuk dua kali karena file diunduh berulang atau rentang tanggal
  saling tumpang tindih.
- Nilai pesanan, potongan marketplace, dan dana yang dicairkan berada di file berbeda,
  sehingga sulit melihat selisih per pesanan.
- Ada pesanan selesai yang dananya belum masuk, tetapi tidak terlihat karena total
  pencairan bulanan terlihat wajar.
- Potongan pada pesanan batal atau retur tetap dihitung, padahal barang tidak terjual.
- Format tanggal, angka rupiah, dan nama kolom berbeda di setiap ekspor.
- Rekap manual di spreadsheet memakan waktu dan rawan salah tempel.

Tool ini menjawab pertanyaan praktis:

- Berapa total nilai pesanan, potongan, dan dana yang dicairkan dari semua kanal?
- Pesanan mana yang dana cairnya kurang atau lebih dari perkiraan?
- Pesanan mana yang sudah selesai tetapi belum memiliki dana cair?
- Berapa potongan efektif dari nilai pesanan?
- Berapa potongan yang masih melekat pada pesanan batal dan retur?
- File mana yang duplikat dan berapa baris yang dilewati?

Tool ini berbeda dari [Omzet Gabungan Tracker](../26-omzet-gabungan-tracker/) yang
memantau ambang omzet pajak, dari [Profit Tracker](../09-profit-tracker/) yang mencatat
laba, dan dari [Pelacak Piutang Grosir](../72-pelacak-piutang-grosir/) yang mengelola
tagihan tempo ke reseller. Tool ini juga berbeda dari
[Pelacak Dana Tertahan](../29-dana-tertahan-tracker/) yang memantau saldo dibekukan dan
dari [Kalkulator Biaya Pencairan Saldo](../71-kalkulator-biaya-pencairan-saldo/) yang
menghitung biaya tarik saldo. Tool ini fokus pada penggabungan ekspor pesanan dan
rekonsiliasi pencairan per pesanan.

## Install (load unpacked)

1. Buka `chrome://extensions`
2. Aktifkan Developer mode di pojok kanan atas
3. Klik Load unpacked
4. Pilih folder `76-penggabung-ekspor-pesanan`
5. Pin extension ke toolbar supaya badge terlihat

Tidak ada build step, tanpa package manager, dan tanpa proses tambahan. File yang ada di
folder langsung dimuat Chrome.

## Cara pakai

1. Unduh laporan pesanan dari seller center masing-masing marketplace dalam format CSV.
2. Klik icon extension untuk membuka popup.
3. Pilih kanal pada bagian Impor ekspor. Pilihan ini dipakai jika file tidak memiliki
   kolom kanal. Pilih Deteksi dari file jika setiap baris memiliki nama marketplace.
4. Klik file input, pilih satu atau beberapa file CSV, lalu klik Baca file.
5. File dengan header yang dikenali langsung masuk. File yang kolomnya belum yakin
   terbuka di bagian Pemetaan kolom. Pilih kolom yang benar, lalu klik Impor file ini.
6. Ulangi untuk file dari kanal lain. Duplikat berdasarkan kanal dan ID pesanan dilewati.
7. Periksa kartu pesanan. Pesanan dengan selisih di luar toleransi diberi warna ember.
8. Buka Pengaturan untuk mengubah toleransi selisih per pesanan. Default Rp 1.000.
9. Klik Ekspor CSV untuk mengunduh seluruh daftar beserta status, selisih, dan alasan.

Badge di icon extension menampilkan jumlah pesanan yang perlu dicek: dana belum cair,
pencairan kurang, pencairan lebih, atau saldo pesanan negatif. Badge diperbarui saat data
berubah, saat extension dipasang, saat Chrome dibuka, dan saat popup meminta pembaruan.

## Format impor

Format yang didukung adalah CSV dengan satu baris per pesanan. Pemisah koma, titik koma,
dan tab dideteksi otomatis. Baris header dicari pada 12 baris pertama, sehingga baris
judul laporan di atas header tidak mengganggu.

Kolom yang dikenali:

| Kolom internal | Wajib | Contoh nama kolom yang dideteksi |
|---|---|---|
| ID pesanan | Ya | `Order ID`, `No. Pesanan`, `Nomor Invoice`, `Order Number` |
| Tanggal pesanan | Tidak | `Tanggal Pesanan`, `Created Time`, `Order Date` |
| Status pesanan | Tidak | `Status Pesanan`, `Order Status`, `Status` |
| Nilai pesanan | Salah satu dari tiga kolom nilai | `Total Penjualan`, `Order Amount`, `Grand Total` |
| Potongan marketplace | Salah satu dari tiga kolom nilai | `Biaya Layanan`, `Commission`, `Service Fee` |
| Dana dicairkan | Salah satu dari tiga kolom nilai | `Total Penghasilan`, `Payout`, `Net Amount` |
| Pembeli | Tidak | `Pembeli`, `Buyer`, `Nama Penerima` |
| Kanal | Tidak | `Marketplace`, `Channel`, `Platform` |

Minimal harus ada kolom ID pesanan dan satu kolom nilai, potongan, atau dana dicairkan.
Jika kolom kanal tidak ada, kanal diambil dari pilihan di popup. Nama kanal yang tidak
dikenal diberi label Lainnya.

Nama kolom di atas adalah daftar alias umum, bukan kontrak resmi marketplace. Format
ekspor bisa berubah kapan saja. Jika deteksi salah, gunakan Pemetaan kolom untuk memilih
kolom secara manual. Pemetaan manual hanya berlaku untuk satu file dan tidak disimpan
setelah popup ditutup.

Nilai uang boleh memakai format berikut:

- Angka biasa: `250000`
- Format rupiah: `Rp 250.000` atau `Rp 250.000,-`
- Desimal koma: `250.000,50`
- Desimal titik: `250,000.50`
- Nilai negatif: `-1.000` atau `(Rp 1.000)`

Tanggal yang diterima antara lain `2026-12-01`, `01/12/2026`, `01-12-2026`,
`2026/12/01`, `1 Des 2026`, dan `1 Desember 2026`. Tanggal dengan jam seperti
`2026-12-01T10:30:00+07:00` memakai bagian tanggalnya saja. Untuk tanggal angka yang
ambigu seperti `01/02/2026`, urutan yang dipakai adalah hari/bulan/tahun.

Status dipetakan ke lima kelompok:

| Kelompok | Contoh status |
|---|---|
| Selesai | `Selesai`, `Completed`, `Delivered`, `Berhasil` |
| Batal | `Batal`, `Cancelled`, `Dibatalkan` |
| Retur | `Retur`, `Returned`, `Refund`, `Dikembalikan` |
| Diproses | `Diproses`, `Pending`, `Dikirim`, `Menunggu Pembayaran` |
| Tidak dikenal | Status lain yang tidak cocok dengan pola di atas |

## Cara hitung

### Dana yang seharusnya cair

Untuk setiap pesanan:

- Pesanan selesai atau status tidak dikenal:
  `dana seharusnya = nilai pesanan - potongan marketplace`.
- Pesanan batal atau retur: `dana seharusnya = 0`, karena barang tidak terjual.
- Pesanan diproses: dana seharusnya belum dihitung, sehingga tidak masuk selisih.

### Selisih

`selisih = dana dicairkan - dana seharusnya`.

- Selisih negatif berarti pencairan kurang dari perkiraan.
- Selisih positif berarti pencairan lebih dari perkiraan.
- Selisih di dalam toleransi dianggap cocok.
- Toleransi default Rp 1.000 dan bisa diubah dari 0 sampai Rp 1.000.000.000.

Alasan yang dipakai:

| Alasan | Syarat |
|---|---|
| Cocok | Selisih berada di dalam toleransi |
| Dana belum cair | Pesanan selesai, dana dicairkan 0, nilai pesanan lebih dari 0 |
| Pencairan kurang | Selisih negatif di luar toleransi |
| Pencairan lebih | Selisih positif di luar toleransi |
| Saldo pesanan negatif | Dana dicairkan bernilai negatif |
| Pesanan masih diproses | Status Diproses, selisih tidak dihitung |
| Pesanan batal | Status Batal, dana seharusnya 0 |
| Pesanan retur | Status Retur, dana seharusnya 0 |

Pesanan dengan alasan Dana belum cair, Pencairan kurang, Pencairan lebih, atau Saldo
pesanan negatif dihitung sebagai pesanan yang perlu dicek. Jumlah inilah yang muncul di
badge.

### Ringkasan

- Total nilai pesanan = jumlah nilai semua pesanan.
- Total potongan = jumlah potongan semua pesanan.
- Total dana dicairkan = jumlah dana cair semua pesanan.
- Total dana seharusnya = jumlah dana seharusnya untuk pesanan selesai, batal, retur, dan
  status tidak dikenal. Pesanan diproses tidak ikut.
- Total selisih = jumlah selisih semua pesanan yang dihitung.
- Selisih perlu dicek = jumlah nilai absolut selisih pesanan yang perlu dicek.
- Potongan efektif = `total potongan / total nilai pesanan x 100`.
- Potongan batal dan potongan retur dihitung terpisah supaya terlihat biaya yang masih
  melekat pada pesanan yang tidak menghasilkan penjualan.
- Rentang tanggal memakai tanggal pesanan paling awal dan paling akhir.

### Contoh data bawaan

Tombol Muat contoh membuat 7 pesanan dengan tanggal relatif terhadap hari tombol ditekan.
Jika dijalankan pada 9 Desember 2026, hasilnya:

| Pesanan | Kanal | Status | Nilai | Potongan | Dicairkan | Selisih | Alasan |
|---|---|---|---|---|---|---|---|
| SHP-2026-1001 | Shopee | Selesai | Rp 250.000 | Rp 32.500 | Rp 217.500 | Rp 0 | Cocok |
| SHP-2026-1002 | Shopee | Selesai | Rp 180.000 | Rp 23.400 | Rp 150.000 | -Rp 6.600 | Kurang |
| TTS-2026-2001 | TikTok Shop | Selesai | Rp 320.000 | Rp 41.600 | Rp 278.400 | Rp 0 | Cocok |
| TTS-2026-2002 | TikTok Shop | Retur | Rp 150.000 | Rp 19.500 | Rp 0 | Rp 0 | Retur |
| TPD-2026-3001 | Tokopedia | Selesai | Rp 275.000 | Rp 19.250 | Rp 0 | -Rp 255.750 | Belum cair |
| TPD-2026-3002 | Tokopedia | Batal | Rp 90.000 | Rp 0 | Rp 0 | Rp 0 | Batal |
| SHP-2026-1003 | Shopee | Diproses | Rp 120.000 | Rp 15.600 | Rp 0 | Rp 0 | Diproses |

Ringkasan contoh:

| Ukuran | Nilai |
|---|---|
| Total pesanan | 7 |
| Pesanan selesai | 4 |
| Pesanan batal | 1 |
| Pesanan retur | 1 |
| Pesanan diproses | 1 |
| Total nilai pesanan | Rp 1.385.000 |
| Total potongan | Rp 151.850 |
| Total dana dicairkan | Rp 645.900 |
| Total dana seharusnya | Rp 908.250 |
| Total selisih | -Rp 262.350 |
| Pesanan perlu dicek | 2 |
| Selisih perlu dicek | Rp 262.350 |
| Pesanan belum cair | 1 |
| Potongan pesanan retur | Rp 19.500 |
| Potongan efektif | 11,0% |

Dua pesanan yang perlu dicek adalah SHP-2026-1002 dengan selisih -Rp 6.600 dan
TPD-2026-3001 dengan selisih -Rp 255.750. Pesanan retur TTS-2026-2002 tidak masuk
hitungan selisih karena dana seharusnya 0, tetapi potongannya tetap terlihat di ringkasan.

### Contoh satu pesanan

Sebuah pesanan Shopee memiliki nilai Rp 180.000, potongan Rp 23.400, dan dana dicairkan
Rp 150.000. Dana seharusnya adalah Rp 156.600. Selisihnya Rp 150.000 - Rp 156.600 =
-Rp 6.600. Dengan toleransi Rp 1.000, pesanan masuk alasan Pencairan kurang.

## Ekspor CSV

Hasil ekspor memakai kolom berikut:

```csv
kanal,pesanan,tanggal,status,nilai,potongan,dicairkan,selisih,perhatian,alasan
shopee,SHP-2026-1002,2026-12-07,completed,180000,23400,150000,-6600,1,kurang_bayar
```

Kolom `perhatian` bernilai `1` untuk pesanan yang perlu dicek dan `0` untuk yang tidak.
Kolom `alasan` memakai kode `cocok`, `belum_cair`, `kurang_bayar`, `lebih_bayar`,
`saldo_negatif`, `pending`, `batal`, atau `retur`. CSV memakai titik sebagai desimal,
tidak memakai format rupiah, dan diberi BOM UTF-8 agar terbaca rapi di Excel.

## Permission

| Permission | Alasan |
|---|---|
| `storage` | Menyimpan daftar pesanan dan pengaturan toleransi di `chrome.storage.local` pada browser ini. Tidak memakai `storage.sync`, jadi data tidak dikirim ke akun Google. |

Permission yang sengaja tidak diminta:

- Tanpa `host_permissions`, karena extension tidak membaca halaman marketplace, seller
  center, atau situs lain.
- Tanpa `tabs`, `activeTab`, atau `scripting`, karena tidak ada scraping dan tidak ada
  interaksi dengan tab.
- Tanpa `downloads`, karena ekspor CSV memakai unduhan dari halaman popup.
- Tanpa `alarms`, karena badge cukup diperbarui saat data berubah, saat extension
  dipasang, saat Chrome dibuka, dan saat popup meminta pembaruan.
- Tanpa `notifications`, karena peringatan hanya berupa badge dan isi popup.

Tidak ada remote code, CDN, `eval`, atau `new Function`. Semua JavaScript dibundel di
folder ini. Popup memakai font sistem supaya tetap berjalan offline dan tidak melakukan
permintaan jaringan.

## Struktur

```text
76-penggabung-ekspor-pesanan/
├── manifest.json              Manifest V3, permission storage
├── background.js              Service worker, badge pesanan yang perlu dicek
├── lib/orders.js              Logika murni: CSV, pemetaan, gabung, selisih, ekspor
├── popup/popup.html           UI popup sesuai DESIGN.md
├── popup/theme.js             Tema awal dari localStorage tanpa inline script
├── popup/popup.js             Render daftar, impor file, pemetaan, ekspor, pengaturan
├── test/orders.test.js        Unit test node:test
└── README.md
```

## Test

```bash
cd 76-penggabung-ekspor-pesanan
node --test
```

Test memakai `node:test` dan `node:assert/strict`, dengan 16 kasus. Cakupan meliputi
parsing angka rupiah dan tanggal, parsing CSV dengan kutip dan pemisah berbeda, deteksi
header dan pemetaan kolom, impor dengan pemetaan manual, deduplikasi, evaluasi selisih
untuk semua status, ringkasan data contoh, data kosong dan rusak, ekspor CSV, validasi,
pengaturan toleransi, format angka dan tanggal, manifest, serta larangan em dash dan en
dash.

## Asumsi

- File ekspor berisi satu baris per pesanan. Jika ekspor marketplace memecah satu pesanan
  menjadi beberapa baris produk, gabungkan dulu di spreadsheet sebelum diimpor.
- Nama kolom yang dikenali adalah alias umum, bukan kontrak resmi. Seller bertanggung
  jawab memeriksa pemetaan jika hasilnya terlihat aneh.
- ID pesanan dianggap unik di dalam satu kanal. Dua kanal berbeda boleh memiliki ID yang
  sama dan akan disimpan sebagai dua pesanan.
- Kanal diambil dari kolom kanal jika ada. Jika tidak ada, kanal memakai pilihan di popup.
  Nama kanal yang tidak dikenal diberi label Lainnya.
- Tanggal angka yang ambigu `dd/mm/yyyy` dibaca sebagai hari/bulan/tahun. Jam dan zona
  waktu diabaikan.
- Nilai uang disimpan sebagai bilangan bulat rupiah. Pembulatan memakai pembulatan ke
  rupiah terdekat.
- Status pesanan dipetakan dengan pencocokan kata kunci. Status yang tidak cocok menjadi
  Tidak dikenal dan tetap dihitung seperti pesanan selesai untuk perkiraan pencairan.
- Dana dicairkan dianggap sudah bersih setelah potongan marketplace. Jika kolom dana cair
  di ekspor masih memuat penyesuaian lain, selisih bisa muncul dan toleransi perlu
  dinaikkan.
- Pesanan batal dan retur dianggap tidak memiliki dana cair. Potongannya tetap dihitung
  di ringkasan sebagai biaya yang melekat.
- Pesanan diproses tidak masuk hitungan selisih sampai statusnya berubah menjadi selesai
  atau batal di ekspor berikutnya.
- Angka mengikuti file ekspor. Tool tidak menghitung PPN, PPh, biaya iklan, biaya
  affiliate, atau biaya lain yang tidak ada di kolom.
- Tool tidak melakukan panggilan jaringan dan tidak menyimpan data pengguna di server.

## Batasan yang diketahui

- Tidak ada penggabungan baris produk menjadi satu pesanan. Satu baris dianggap satu
  pesanan, jadi ekspor per produk harus dirapikan dulu.
- Pemetaan kolom manual tidak disimpan. Jika popup ditutup sebelum impor selesai, file
  perlu dipilih ulang.
- Deteksi kanal hanya mengenali nama kanal yang ada di daftar alias. Merek toko atau
  kanal lain masuk Lainnya.
- Duplikat hanya dideteksi dari kanal dan ID pesanan. Pesanan tanpa ID yang valid akan
  dilaporkan gagal.
- Tidak ada pelacakan tanggal pencairan, nomor referensi pencairan, atau status refund
  per pesanan.
- Tidak ada sinkronisasi antar perangkat dan tidak ada backend.
- Data disimpan tanpa enkripsi di profil Chrome. Siapa pun yang bisa membuka profil
  tersebut bisa membaca daftar pesanan dan nama pembeli.
- Jumlah pesanan dibatasi kuota `chrome.storage.local` di browser. Untuk arsip besar,
  ekspor CSV lalu hapus pesanan lama dari daftar.
- Data rusak di `chrome.storage.local` dilewati dan dihitung di catatan popup. Tool tidak
  memperbaiki data secara otomatis.
- Popup hanya menampilkan 80 pesanan pertama agar tetap ringan. Ekspor CSV memuat semua
  pesanan.
- File CSV yang sangat besar diproses di popup tanpa worker, sehingga bisa terasa lambat
  di perangkat lama.
- File dibaca sebagai UTF-8. CSV lama yang memakai encoding lain bisa menampilkan
  karakter rusak dan perlu disimpan ulang sebagai UTF-8.
- Baris header harus berada di 12 baris pertama. Jika lebih jauh, pemetaan manual perlu
  dilakukan pada file yang header-nya sudah dirapikan.
- Ekspor CSV memakai file yang diunduh lewat browser. Nama file memakai tanggal perangkat.
- Hanya diuji untuk Chrome dengan Manifest V3. Firefox dan Safari tidak menjadi target.

## Catatan

Cocokkan hasil tool dengan mutasi rekening pencairan dan laporan keuangan marketplace.
Selisih kecil bisa berasal dari pembulatan, biaya promosi, atau penyesuaian yang tidak ada
di file ekspor. Untuk selisih besar, cek detail pesanan di seller center, lalu simpan CSV
hasil ekspor sebagai arsip. Sebelum mengimpor ulang, hapus atau unduh ulang file lama agar
duplikat tidak menumpuk. Tool ini membantu menemukan selisih lebih cepat, bukan
menggantikan pembukuan resmi atau laporan resmi marketplace.

## Lisensi

MIT, mengikuti lisensi repository.
