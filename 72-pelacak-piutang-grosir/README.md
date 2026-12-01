# Pelacak Piutang Grosir

Extension Chrome Manifest V3 untuk mencatat tagihan tempo kepada reseller atau toko
langganan, menghitung piutang yang terlambat, menyiapkan penyisihan piutang, dan membuat
surat penagihan. Badge di icon extension menunjukkan jumlah faktur yang terlambat atau
mendekati jatuh tempo.

Tool ini bukan pembukuan resmi dan tidak menarik data dari marketplace. Semua faktur
dimasukkan sendiri oleh seller, lalu dihitung ulang setiap kali popup dibuka.

## Masalah yang dipecahkan

Seller grosir sering mengirim barang dulu dan menagih kemudian, dengan termin 7, 14, atau
30 hari. Catatan tagihan biasanya tersebar di chat, buku, dan spreadsheet, sehingga muncul
masalah berikut:

- Lupa faktur mana yang sudah lewat jatuh tempo dan berapa sisa tagihannya.
- Tidak tahu total piutang berjalan, sehingga kas terlihat lebih besar dari kenyataan.
- Pembeli yang sama punya beberapa faktur, tetapi penagihan dilakukan satu per satu.
- Tidak ada perkiraan uang yang akan masuk dalam 7 atau 30 hari ke depan.
- Piutang lama tetap dihitung penuh, padahal sebagian berisiko tidak tertagih.
- Surat penagihan ditulis ulang dari nol setiap kali dibutuhkan.

Tool ini menjawab pertanyaan praktis:

- Berapa total sisa tagihan yang belum dibayar?
- Faktur mana yang terlambat dan sudah berapa hari?
- Berapa piutang yang jatuh tempo dalam beberapa hari ke depan?
- Berapa perkiraan penyisihan piutang berdasarkan umur tagihan?
- Berapa rata-rata umur piutang dan DSO sederhana?
- Apa isi surat penagihan untuk pembeli tertentu?

Tool ini berbeda dari [Kalkulator Harga Grosir](../62-kalkulator-harga-grosir/) yang
menghitung harga per tier, dari [Kalkulator Biaya Pinjaman Modal](../58-kalkulator-biaya-pinjaman-modal/)
yang menghitung biaya utang ke lender, dan dari
[Kalkulator Modal Kerja Pencairan](../69-kalkulator-modal-kerja-pencairan/) yang membahas
dana tertahan di marketplace. Tool ini khusus piutang penjualan kepada pembeli grosir.

## Install (load unpacked)

1. Buka `chrome://extensions`
2. Aktifkan Developer mode di pojok kanan atas
3. Klik Load unpacked
4. Pilih folder `72-pelacak-piutang-grosir`
5. Pin extension ke toolbar supaya badge terlihat

Tidak ada build step, tanpa package manager, dan tanpa proses tambahan. File yang ada di
folder langsung dimuat Chrome.

## Cara pakai

1. Klik icon extension untuk membuka popup.
2. Isi nomor faktur, pembeli, tanggal faktur, termin dalam hari, nilai tagihan, dan jumlah
   yang sudah dibayar. Klik Tambah faktur.
3. Atau buka Impor CSV, tempel data faktur, lalu klik Impor CSV.
4. Klik Muat contoh untuk melihat cara kerja dengan 5 faktur contoh.
5. Faktur diurutkan dari yang paling terlambat. Setiap kartu menampilkan status, sisa
   tagihan, umur piutang, dan penyisihan.
6. Klik Lunas untuk menandai satu faktur sudah dibayar penuh, atau Hapus untuk membuang
   faktur yang salah masuk.
7. Buka Surat penagihan, pilih pembeli, klik Buat surat, lalu Salin surat.
8. Atur nama toko, ambang pengingat, dan tarif penyisihan di bagian Pengaturan.
9. Klik Ekspor CSV untuk mengunduh seluruh faktur beserta status dan penyisihan.

Badge di icon extension menampilkan jumlah faktur terlambat. Jika tidak ada yang
terlambat, badge menampilkan jumlah faktur yang jatuh tempo dalam ambang pengingat. Badge
diperbarui setiap jam selama Chrome berjalan, saat data berubah, dan saat popup dibuka.
Warna badge oranye untuk faktur terlambat dan biru untuk faktur yang mendekati jatuh tempo.

## Status

| Status | Syarat | Arti dan tindakan |
|---|---|---|
| Lunas | Sisa tagihan 0 | Tidak perlu ditagih, faktur tetap tersimpan sebagai riwayat |
| Terlambat | Tanggal jatuh tempo sudah lewat satu hari atau lebih | Prioritaskan penagihan, cek bukti kirim dan kesepakatan tempo |
| Jatuh tempo | Jatuh tempo hari ini sampai ambang pengingat | Kirim pengingat sebelum lewat |
| Berjalan | Jatuh tempo masih lebih dari ambang pengingat | Pantau, belum perlu ditagih |

Batas status memakai aturan berikut. Faktur yang jatuh tempo hari ini belum dihitung
terlambat. Status Terlambat baru muncul ketika tanggal jatuh tempo sudah lewat satu hari
atau lebih. Faktur lunas selalu berstatus Lunas, walaupun tanggal jatuh temponya sudah
lewat.

Ambang pengingat default adalah 7 hari dan bisa diubah dari 0 sampai 365 hari. Nilai 0
berarti hanya faktur yang jatuh tempo hari itu yang masuk kelompok Jatuh tempo.

## Format CSV

```csv
faktur,pembeli,tanggal,termin_hari,jumlah,dibayar
INV-2026-006,Toko Berkah,2026-11-20,14,2400000,0
INV-2026-007,CV Sumber Rejeki,2026-11-10,30,"Rp 5.250.000","Rp 1.000.000"
```

Aturan impor:

- Header opsional. Kolom wajib berurutan: nomor faktur, pembeli, tanggal faktur, termin
  dalam hari, nilai tagihan, jumlah dibayar.
- Tanggal memakai format `YYYY-MM-DD`, misalnya `2026-11-20`.
- Termin harus bilangan bulat 0 sampai 365.
- Nilai tagihan dan jumlah dibayar boleh angka biasa atau format rupiah seperti
  `Rp 5.250.000`. Jumlah dibayar boleh kosong dan dianggap 0.
- Jumlah dibayar tidak boleh melebihi nilai tagihan.
- Nomor faktur yang sudah ada di daftar dilewati saat impor supaya tidak dobel.
- Baris yang gagal dilaporkan dengan nomor baris dan alasan singkat.

## Cara hitung

Untuk setiap faktur, dengan tanggal hari ini dihitung dari zona waktu perangkat:

- Jatuh tempo = tanggal faktur + termin.
- Sisa tagihan = `nilai tagihan - jumlah dibayar`. Nilai negatif tidak dipakai, sisa
  tagihan minimal 0.
- Hari menuju jatuh tempo = selisih tanggal jatuh tempo dengan hari ini. Jatuh tempo hari
  ini bernilai 0, besok bernilai 1, kemarin bernilai -1.
- Hari terlambat = `maksimal(0, -hari menuju jatuh tempo)`. Faktur yang jatuh tempo kemarin
  terlambat 1 hari.
- Umur piutang = selisih hari ini dengan tanggal faktur, minimal 0.
- Status mengikuti tabel Status di atas.
- Kelompok umur memakai hari terlambat: belum jatuh tempo, 1-30, 31-60, 61-90, dan lebih
  dari 90 hari. Faktur lunas memakai kelompok Lunas.
- Penyisihan = `sisa tagihan x tarif kelompok umur / 100`.
- Rata-rata umur piutang = jumlah `sisa tagihan x umur piutang` dibagi total sisa tagihan.
  Nilainya kosong jika tidak ada sisa tagihan.
- DSO sederhana = `total sisa tagihan / (nilai faktur 30 hari terakhir / 30)`. Nilai faktur
  30 hari terakhir menjumlahkan semua faktur yang tanggalnya 30 hari ke belakang, termasuk
  yang sudah lunas. DSO kosong jika tidak ada faktur dalam 30 hari terakhir.
- Perkiraan masuk 7 hari = sisa tagihan faktur yang jatuh tempo hari ini sampai 7 hari ke
  depan. Faktur yang sudah terlambat tidak ikut dihitung.
- Perkiraan masuk 30 hari memakai jendela 30 hari dengan aturan yang sama.
- Jatuh tempo terdekat = tanggal jatuh tempo paling awal di antara faktur yang belum lewat.

Ringkasan daftar:

- Total tagihan = jumlah nilai semua faktur.
- Total dibayar = jumlah pembayaran semua faktur.
- Total piutang = jumlah sisa tagihan semua faktur yang belum lunas.
- Terlambat = jumlah dan nilai sisa tagihan faktur berstatus Terlambat.
- Jatuh tempo = jumlah dan nilai sisa tagihan faktur berstatus Jatuh tempo.
- Penyisihan = jumlah penyisihan semua faktur yang belum lunas.
- Tarif penyisihan gabungan = `penyisihan / total piutang x 100`.

### Contoh satu faktur

Hari ini 27 November 2026. Sebuah faktur memiliki data:

- Tanggal faktur 1 November 2026, termin 30 hari, nilai Rp 6.000.000.
- Sudah dibayar Rp 1.000.000, ambang pengingat 7 hari.

Hasil:

| Ukuran | Nilai |
|---|---|
| Jatuh tempo | 1 Desember 2026 |
| Hari menuju jatuh tempo | 4 hari |
| Sisa tagihan | Rp 5.000.000 |
| Status | Jatuh tempo |
| Kelompok umur | Belum jatuh tempo |
| Umur piutang | 26 hari |
| Penyisihan 1% | Rp 50.000 |

Faktur ini masuk kelompok Jatuh tempo karena 4 hari tidak lebih dari ambang 7 hari.
Tindakan yang disarankan adalah mengirim pengingat sekarang, sebelum statusnya berubah
menjadi Terlambat pada 2 Desember 2026.

Contoh faktur terlambat: tanggal faktur 1 Oktober 2026, termin 14 hari, nilai Rp 2.000.000,
belum dibayar. Jatuh temponya 15 Oktober 2026, sehingga pada 27 November 2026 faktur
terlambat 43 hari dan masuk kelompok 31-60 hari. Dengan tarif penyisihan 15%, penyisihan
menjadi Rp 300.000.

### Contoh data bawaan

Tombol Muat contoh membuat 5 faktur dengan tanggal relatif terhadap hari ini. Jika
dijalankan pada 27 November 2026, datanya menjadi:

| Faktur | Pembeli | Jatuh tempo | Status | Terlambat | Sisa tagihan | Penyisihan |
|---|---|---|---|---|---|---|
| INV-2026-001 | Toko Sinar Jaya | 2026-08-29 | Terlambat | 90 hari | Rp 4.000.000 | Rp 1.200.000 |
| INV-2026-002 | CV Maju Bersama | 2026-10-18 | Terlambat | 40 hari | Rp 6.000.000 | Rp 900.000 |
| INV-2026-003 | Reseller Rina | 2026-11-16 | Terlambat | 11 hari | Rp 1.500.000 | Rp 75.000 |
| INV-2026-004 | Toko Berkah | 2026-12-02 | Jatuh tempo | 0 hari | Rp 2.400.000 | Rp 24.000 |
| INV-2026-005 | Koperasi Sejahtera | 2026-11-17 | Lunas | 0 hari | Rp 0 | Rp 0 |

Ringkasan contoh:

| Ukuran | Nilai |
|---|---|
| Total tagihan | Rp 17.900.000 |
| Total dibayar | Rp 4.000.000 |
| Total piutang | Rp 13.900.000 |
| Faktur terlambat | 3 faktur, Rp 11.500.000 |
| Faktur jatuh tempo | 1 faktur, Rp 2.400.000 |
| Penyisihan | Rp 2.199.000 (15,8%) |
| Rata-rata umur piutang | 69 hari |
| DSO sederhana | 99,3 hari |
| Perkiraan masuk 7 hari | Rp 2.400.000 |
| Perkiraan masuk 30 hari | Rp 2.400.000 |
| Faktur terlama | 90 hari |
| Jatuh tempo terdekat | 2026-12-02 |

Angka DSO terlihat besar karena piutang lama masih terbuka, sementara penjualan 30 hari
terakhir hanya Rp 4.200.000. DSO bukan ukuran resmi marketplace, hanya ringkasan internal
dari data yang dimasukkan.

Contoh CSV hasil ekspor:

```csv
faktur,pembeli,tanggal,jatuh_tempo,termin_hari,jumlah,dibayar,sisa,hari_terlambat,status,umur_hari,kelompok_umur,penyisihan
INV-2026-001,Toko Sinar Jaya,2026-07-30,2026-08-29,30,4500000,500000,4000000,90,overdue,120,d61_90,1200000
INV-2026-002,CV Maju Bersama,2026-09-18,2026-10-18,30,6000000,0,6000000,40,overdue,70,d31_60,900000
INV-2026-003,Reseller Rina,2026-11-02,2026-11-16,14,1800000,300000,1500000,11,overdue,25,d1_30,75000
INV-2026-004,Toko Berkah,2026-11-18,2026-12-02,14,2400000,0,2400000,0,dueSoon,9,current,24000
INV-2026-005,Koperasi Sejahtera,2026-10-18,2026-11-17,30,3200000,3200000,0,0,paid,40,paid,0
```

CSV memakai titik sebagai desimal dan tidak memakai format rupiah. Kolom `status` memakai
kode `paid`, `current`, `dueSoon`, atau `overdue`. Kolom `kelompok_umur` memakai kode
`current`, `d1_30`, `d31_60`, `d61_90`, `d90_plus`, atau `paid`.

## Penyisihan piutang

Tarif penyisihan default adalah asumsi manajemen, bukan standar akuntansi:

| Kelompok umur | Tarif default |
|---|---|
| Belum jatuh tempo | 1% |
| 1-30 hari | 5% |
| 31-60 hari | 15% |
| 61-90 hari | 30% |
| Lebih dari 90 hari | 60% |

Seller bisa mengubah kelima tarif di popup. Naikkan tarif jika pembeli sulit dihubungi atau
toko pembeli berhenti beroperasi. Turunkan tarif jika ada jaminan atau riwayat pembayaran
yang kuat. Tool tidak memakai tarif ini untuk jurnal akuntansi, hanya untuk gambaran
risiko dan keputusan penagihan.

## Surat penagihan

Surat dibuat per pembeli, berisi semua faktur yang masih memiliki sisa tagihan, tanggal
jatuh tempo, jumlah terlambat, dan total sisa tagihan. Surat memakai nama toko dari
Pengaturan. Teks surat bisa disalin ke WhatsApp, email, atau dokumen lain.

Surat tidak memuat nomor rekening karena tool tidak menyimpan data rekening. Tambahkan
nomor rekening secara manual sebelum dikirim. Surat juga tidak memuat ancaman, denda, atau
langkah hukum. Untuk sengketa yang serius, gunakan proses formal dan bukti tertulis.

## Permission

| Permission | Alasan |
|---|---|
| `storage` | Menyimpan daftar faktur dan pengaturan di `chrome.storage.local` pada browser ini. Tidak memakai `storage.sync`, jadi data tidak dikirim ke akun Google. |
| `alarms` | Menjalankan pemeriksaan piutang setiap jam untuk memperbarui badge di icon extension. |

Permission yang sengaja tidak diminta:

- Tanpa `host_permissions`, karena extension tidak membaca halaman marketplace, email,
  atau WhatsApp.
- Tanpa `tabs`, `activeTab`, atau `scripting`, karena tidak ada scraping dan tidak ada
  interaksi dengan tab.
- Tanpa `downloads`, karena ekspor CSV memakai unduhan dari halaman popup.
- Tanpa `notifications`, karena peringatan hanya berupa badge dan isi popup. Ini menjaga
  permission tetap minimal dan tidak mengganggu saat seller bekerja.
- Tanpa `clipboardWrite`, karena tombol Salin surat memakai clipboard API dari gesture
  pengguna di popup.

Tidak ada remote code, CDN, `eval`, atau `new Function`. Semua JavaScript dibundel di folder
ini. Popup memakai font sistem supaya tetap berjalan offline dan tidak melakukan permintaan
jaringan.

## Struktur

```text
72-pelacak-piutang-grosir/
├── manifest.json              Manifest V3, permission storage dan alarms
├── background.js              Service worker, alarm per jam, badge
├── lib/receivables.js         Logika murni: tanggal, validasi, hitung, CSV, surat
├── popup/popup.html           UI popup sesuai DESIGN.md
├── popup/theme.js             Tema awal dari localStorage tanpa inline script
├── popup/popup.js             Render daftar, form, impor, ekspor, surat, pengaturan
├── test/receivables.test.js   Unit test node:test
└── README.md
```

## Test

```bash
cd 72-pelacak-piutang-grosir
node --test
```

Test memakai `node:test` dan `node:assert/strict`, dengan 16 kasus. Cakupan meliputi
parsing tanggal dan penambahan hari, validasi seluruh input, normalisasi faktur, batas
status Lunas, Terlambat, Jatuh tempo, dan Berjalan, kelompok umur dan penyisihan, ringkasan
piutang, DSO, perkiraan arus masuk, data rusak, impor CSV dengan kutip dan rupiah, ekspor
CSV, data contoh, pengaturan, format angka dan tanggal, surat penagihan, serta larangan em
dash dan en dash.

## Asumsi

- Faktur dimasukkan manual atau lewat CSV. Extension tidak mengambil data dari marketplace,
  aplikasi kasir, atau chat.
- Nilai transaksi dalam rupiah dan disimpan sebagai bilangan bulat. Pembulatan memakai
  pembulatan ke rupiah terdekat.
- Jumlah dibayar adalah total kumulatif, bukan riwayat cicilan. Tool tidak menyimpan
  tanggal pembayaran sebagian.
- Termin dihitung sebagai jumlah hari kalender dari tanggal faktur. Tidak ada aturan hari
  kerja, hari libur, atau akhir pekan.
- Tanggal mengikuti zona waktu perangkat. Perbedaan zona waktu antar perangkat bisa
  menggeser satu hari pada tampilan hari terlambat.
- Faktur dengan sisa tagihan 0 dianggap lunas, walaupun jumlah dibayar dicatat sebelum
  tanggal jatuh tempo.
- Rata-rata umur piutang dan DSO adalah ringkasan internal tool, bukan laporan akuntansi.
- Perkiraan arus masuk menganggap pembeli membayar tepat pada tanggal jatuh tempo. Faktur
  yang sudah terlambat tidak dimasukkan ke perkiraan 7 atau 30 hari.
- Tarif penyisihan default adalah asumsi manajemen, bukan ketentuan pajak atau standar
  akuntansi. Seller bertanggung jawab memilih tarif yang wajar.
- Tool tidak menghitung bunga, denda keterlambatan, PPN, PPh, atau biaya penagihan. Semua
  angka adalah nilai tagihan sebelum pajak dan biaya lain.
- Surat penagihan adalah templat umum, bukan nasihat hukum. Keabsahan penagihan mengikuti
  kesepakatan tertulis antara seller dan pembeli.
- Tool tidak melakukan panggilan jaringan dan tidak menyimpan data pengguna di server.

## Batasan yang diketahui

- Input faktur dilakukan manual atau lewat CSV. Tidak ada sinkronisasi dengan marketplace,
  spreadsheet, atau aplikasi akuntansi.
- Badge hanya diperbarui saat Chrome berjalan. Jika Chrome ditutup total, tidak ada
  pembaruan sampai browser dibuka lagi. Popup selalu menghitung ulang saat dibuka.
- Tidak ada notifikasi desktop dan tidak ada pengingat otomatis ke pembeli. Pengingat
  dikirim manual lewat kanal yang dipilih seller.
- Tidak ada sinkronisasi antar perangkat dan tidak ada backend.
- Data disimpan tanpa enkripsi di profil Chrome. Siapa pun yang bisa membuka profil tersebut
  bisa membaca daftar faktur dan nama pembeli.
- Data rusak di `chrome.storage.local` dilewati dan dihitung di catatan popup. Tool tidak
  memperbaiki data secara otomatis.
- Satu faktur hanya memiliki satu nilai dan satu total pembayaran. Belum ada pembayaran
  sebagian dengan tanggal, nomor referensi, atau lampiran bukti transfer.
- Tool tidak menghitung sisa utang dalam mata uang asing dan tidak memakai kurs.
- Ekspor CSV memakai file yang diunduh lewat browser. Nama file memakai tanggal perangkat.
- Tombol Salin surat bergantung pada izin clipboard browser. Jika ditolak, teks tetap bisa
  disalin manual dari kotak surat.
- Hanya diuji untuk Chrome dengan Manifest V3. Firefox dan Safari tidak menjadi target.

## Catatan

Simpan bukti pesanan, surat jalan, dan kesepakatan tempo untuk setiap pembeli grosir.
Sebelum memberi termin baru, cek apakah faktur lama sudah dibayar. Untuk pembeli yang
sering terlambat, pertimbangkan termin lebih pendek, pembayaran sebagian di muka, atau
batas kredit. Cocokkan angka piutang dengan mutasi rekening dan catatan penjualan setiap
akhir bulan, lalu simpan CSV hasil ekspor sebagai arsip. Tool ini membantu memantau, bukan
menggantikan pembukuan atau penagihan hukum.

## Lisensi

MIT, mengikuti lisensi repository.
