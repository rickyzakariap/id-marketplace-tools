# Pemeriksa Setoran Konsinyasi

Extension Chrome Manifest V3 untuk mengaudit setoran penjualan barang titip jual
(konsinyasi). Tool membandingkan hak bersih seller dengan uang yang benar-benar disetor
mitra, memeriksa jumlah unit yang terjual, kembali, rusak, atau belum jelas, lalu menilai
tempo setor dan menyusun tindak lanjut.

Tool ini bekerja dari angka yang diisi seller sendiri. Extension tidak membuka seller
center, tidak membaca mutasi bank, tidak memakai API marketplace, dan tidak mengirim data
ke server mana pun. Semua perhitungan berjalan di browser dari file JavaScript yang
dibundel di folder ini.

## Masalah yang dipecahkan

Menitipkan barang ke kedai, kafe, koperasi, atau reseller sering dihitung dengan catatan
manual. Ketika setoran datang, seller sulit memastikan apakah uang dan stoknya sudah
cocok. Masalah yang sering muncul:

- Uang yang disetor mitra lebih kecil dari harga jual dikurangi komisi, tetapi selisihnya
  tidak langsung terlihat.
- Barang yang tidak laku tidak dikembalikan utuh dan tidak dilaporkan sebagai rusak.
- Mitra memotong komisi dari harga yang salah atau memakai persentase yang berbeda.
- Barang rusak atau hilang dicatat tanpa nilai kerugian, sehingga klaim terasa sepele.
- Seller lupa tempo setor dan baru menagih setelah berminggu-minggu.
- Setoran sebagian dicampur dengan setoran periode lain sehingga sulit ditelusuri.
- Tidak ada catatan tertulis yang bisa dipakai saat meminta rincian penjualan.

Tool ini menjawab pertanyaan praktis:

- Berapa penjualan kotor, komisi mitra, dan hak bersih seller?
- Berapa selisih antara hak bersih dan uang yang disetor?
- Berapa unit yang sudah tercatat dan berapa yang belum jelas?
- Berapa nilai HPP barang rusak atau hilang?
- Berapa total nilai yang berisiko dari catatan ini?
- Apakah setoran sudah lewat tempo?
- Temuan apa yang perlu ditagih atau diklarifikasi lebih dulu?
- Langkah tindak lanjut apa yang perlu dikirim ke mitra?

Tool ini berbeda dari [Pelacak Piutang Grosir](../72-pelacak-piutang-grosir/) yang
mencatat tagihan penjualan grosir dengan umur piutang. Tool ini fokus pada satu catatan
titip jual: mencocokkan setoran uang dengan pergerakan unit barang. Berbeda juga dari
[Kalkulator Biaya Retur](../31-biaya-retur-tracker/) yang menghitung kerugian retur
pelanggan marketplace, dari
[Kalkulator Retur Supplier](../87-kalkulator-retur-supplier/) yang menghitung klaim ke
supplier, dan dari
[Penggabung Ekspor Pesanan](../76-penggabung-ekspor-pesanan/) yang menggabungkan ekspor
pesanan marketplace. Tool ini tidak menghitung pajak, biaya iklan, atau laba bersih toko.

## Install (load unpacked)

1. Buka `chrome://extensions`
2. Aktifkan Developer mode di pojok kanan atas
3. Klik Load unpacked
4. Pilih folder `97-pemeriksa-setoran-konsinyasi`
5. Pin extension ke toolbar supaya badge terlihat

Tidak ada build step, tanpa package manager, dan tanpa proses tambahan. File yang ada
di folder langsung dimuat Chrome.

## Cara pakai

1. Klik icon extension untuk membuka popup.
2. Isi nama mitra, nama barang, dan tanggal titip.
3. Isi tempo setor, jumlah unit dititipkan, harga titip per unit, komisi mitra, dan HPP
   per unit.
4. Isi unit terjual, unit kembali utuh, unit rusak atau hilang, dan uang yang benar-benar
   disetor.
5. Status, selisih uang, total berisiko, temuan, dan tindak lanjut muncul otomatis sekitar
   180 ms setelah berhenti mengetik.
6. Klik Periksa dan simpan untuk menyimpan catatan dan memperbarui badge.
7. Buka Tindak lanjut untuk melihat langkah yang disarankan.
8. Klik Ekspor CSV untuk mengunduh ringkasan, temuan, dan tindak lanjut.
9. Klik Muat contoh untuk mencoba data bawaan, lalu Hapus hasil untuk membersihkan.

Badge di icon extension diperbarui setelah seller menekan Periksa dan simpan:

| Kondisi hasil tersimpan | Teks badge | Warna badge |
|---|---|---|
| Status Cocok | `OK` | hijau |
| Ada temuan tingkat Tinggi | jumlah temuan Tinggi | ember |
| Tidak ada temuan Tinggi tetapi ada temuan lain | jumlah semua temuan | sinyal |
| Belum ada catatan valid | kosong | - |

Badge juga diperbarui saat extension dipasang, saat Chrome dibuka, saat data lokal
berubah, dan saat popup meminta pembaruan.

## Status audit

Status ditentukan berurutan dari atas ke bawah. Status pertama yang cocok dipakai.

| Status | Syarat | Arti |
|---|---|---|
| Kurang setor | Hak bersih lebih besar dari uang disetor | Mitra masih kurang bayar |
| Stok belum lengkap | Selisih tidak positif, unit belum jelas | Uang cukup, stok belum lengkap |
| Lebih setor | Selisih negatif dan unit sudah lengkap | Uang disetor melebihi hak bersih |
| Barang rusak | Selisih nol, unit lengkap, ada unit rusak | Perlu klaim barang rusak |
| Cocok | Selisih nol, unit lengkap, tidak ada yang rusak | Catatan selesai |

## Temuan dan skor risiko

Setiap kondisi yang terpenuhi menjadi satu temuan. Bobot temuan dipakai untuk skor risiko.

| Kode | Temuan | Tingkat | Kondisi | Bobot |
|---|---|---|---|---|
| `shortfall` | Kurang setor | Tinggi | Selisih lebih dari nol | 40 |
| `unaccounted` | Unit belum jelas | Tinggi | Unit belum jelas lebih dari nol | 40 |
| `surplus` | Lebih setor | Sedang | Selisih kurang dari nol | 15 |
| `damaged` | Barang rusak | Sedang | Unit rusak lebih dari nol | 15 |
| `overdue` | Lewat tempo | Sedang | Hari lewat tempo lebih dari nol | 15 |

```text
skor risiko = min(100, jumlah bobot semua temuan)
```

| Skor risiko | Level |
|---|---|
| 0 | Aman |
| 1 sampai 39 | Perlu klarifikasi |
| 40 sampai 100 | Bermasalah |

Contoh: satu temuan Tinggi saja sudah menghasilkan skor 40 dan level Bermasalah. Satu
temuan Sedang saja menghasilkan skor 15 dan level Perlu klarifikasi. Dua temuan Tinggi
dan dua temuan Sedang menghasilkan 110, dibatasi menjadi 100.

## Cara hitung

Istilah yang dipakai:

- `harga titip` adalah harga jual konsumen per unit yang disepakati saat barang dititipkan.
- `komisi mitra` adalah persentase yang diambil mitra dari penjualan kotor.
- `hak bersih` adalah uang yang seharusnya diterima seller setelah komisi mitra.
- `selisih` adalah hak bersih dikurangi uang yang benar-benar disetor mitra.
- `unit belum jelas` adalah unit dititipkan yang bukan terjual, bukan kembali utuh, dan
  bukan rusak atau hilang menurut laporan.
- `tanggal acuan` adalah tanggal hari ini di perangkat seller saat data diperiksa.

Rumus:

```text
penjualan kotor = unit terjual x harga titip
komisi mitra = bulatkan(penjualan kotor x komisi mitra%)
hak bersih = penjualan kotor - komisi mitra
selisih = hak bersih - uang disetor
unit tercatat = unit terjual + unit kembali utuh + unit rusak
unit belum jelas = unit dititipkan - unit tercatat
persen tercatat = bulatkan(unit tercatat / unit dititipkan x 100)
nilai barang rusak = unit rusak x HPP per unit
nilai unit belum jelas = unit belum jelas x HPP per unit
total berisiko = max(selisih, 0) + nilai barang rusak + nilai unit belum jelas
```

Nilai uang dan komisi dibulatkan ke rupiah terdekat. Selisih positif berarti mitra masih
kurang menyetor. Selisih negatif berarti seller menerima kelebihan setoran dan tidak
dimasukkan ke total berisiko, tetapi tetap muncul sebagai temuan Sedang.

### Tempo setor

```text
jatuh tempo = tanggal titip + tempo setor (hari)
hari sejak titip = tanggal acuan - tanggal titip
lewat tempo = max(0, tanggal acuan - jatuh tempo)
```

Keterlambatan hanya ditandai bila catatan masih terbuka, yaitu ada selisih setoran atau
unit belum jelas. Catatan yang uang dan stoknya sudah cocok dianggap Selesai walaupun
tanggal acuan sudah melewati jatuh tempo. Untuk catatan terbuka:

| Status tempo | Syarat |
|---|---|
| Selesai | Tidak ada selisih dan tidak ada unit belum jelas |
| Terlambat | Hari lewat tempo lebih dari nol |
| Jatuh tempo | Tanggal acuan sama dengan atau setelah jatuh tempo dan lewat tempo nol |
| Dalam tempo | Tanggal acuan masih sebelum jatuh tempo |

Tanggal titip tidak boleh setelah tanggal acuan. Bila tanggal titip di masa depan, tool
menolak menghitung dan menampilkan pesan validasi.

### Tindak lanjut

Tindak lanjut dibentuk dari temuan yang ada:

- Kurang setor: minta rincian penjualan dan bukti transfer, lalu tagih kekurangan.
- Unit belum jelas: minta mitra mengembalikan unit atau menjelaskan statusnya tertulis.
- Lebih setor: konfirmasi kelebihan sebelum dicatat sebagai koreksi.
- Barang rusak: sepakati klaim sebesar nilai HPP dan catat penyebabnya.
- Lewat tempo: kirim pengingat dan minta tanggal pembayaran yang pasti.
- Tanpa temuan: simpan bukti setor dan tutup catatan konsinyasi.
- Selalu ada pengingat untuk menyimpan berita acara dan foto kondisi barang saat
  penyerahan berikutnya.

Daftar ini pengingat umum, bukan naskah penagihan resmi.

## Contoh data bawaan

Tombol Muat contoh memakai tanggal acuan hari ini, tanggal titip 24 hari sebelumnya, dan
tempo setor 14 hari. Untuk contoh di README ini dipakai acuan 25 Desember 2026, sehingga
tanggal titip 1 Desember 2026 dan jatuh tempo 15 Desember 2026.

Isian contoh:

| Isian | Nilai |
|---|---|
| Nama mitra | Kedai Kopi Nusantara |
| Nama barang | Sirup Gula Aren 500 ml |
| Tanggal titip | 1 Desember 2026 |
| Tempo setor | 14 hari |
| Unit dititipkan | 24 |
| Harga titip per unit | Rp 45.000 |
| Komisi mitra | 20% |
| HPP per unit | Rp 25.000 |
| Unit terjual | 15 |
| Unit kembali utuh | 7 |
| Unit rusak atau hilang | 1 |
| Uang disetor | Rp 500.000 |

Hasil yang diharapkan:

| Ukuran | Nilai |
|---|---|
| Penjualan kotor | Rp 675.000 |
| Komisi mitra | Rp 135.000 |
| Hak bersih | Rp 540.000 |
| Uang disetor | Rp 500.000 |
| Selisih | Rp 40.000 |
| Unit tercatat | 23 dari 24 |
| Persen tercatat | 96% |
| Unit belum jelas | 1 |
| Nilai barang rusak | Rp 25.000 |
| Nilai unit belum jelas | Rp 25.000 |
| Total berisiko | Rp 90.000 |
| Hari sejak titip | 24 |
| Jatuh tempo | 15 Desember 2026 |
| Lewat tempo | 10 hari |
| Status tempo | Terlambat |
| Status audit | Kurang setor |
| Skor risiko | 100/100 |
| Level risiko | Bermasalah |
| Jumlah temuan | 4 |
| Jumlah tindak lanjut | 5 |

Perhitungan:

```text
penjualan kotor = 15 x Rp 45.000 = Rp 675.000
komisi = 20% x Rp 675.000 = Rp 135.000
hak bersih = Rp 675.000 - Rp 135.000 = Rp 540.000
selisih = Rp 540.000 - Rp 500.000 = Rp 40.000
unit belum jelas = 24 - (15 + 7 + 1) = 1 unit
persen tercatat = 23 / 24 x 100 = 95,83%, dibulatkan menjadi 96%
nilai rusak = 1 x Rp 25.000 = Rp 25.000
nilai belum jelas = 1 x Rp 25.000 = Rp 25.000
total berisiko = Rp 40.000 + Rp 25.000 + Rp 25.000 = Rp 90.000
skor risiko = min(100, 2 x 40 + 2 x 15) = min(100, 110) = 100
```

Temuan contoh: Kurang setor (Tinggi), Unit belum jelas (Tinggi), Barang rusak (Sedang),
dan Lewat tempo (Sedang).

## Ekspor CSV

Hasil ekspor memakai kolom berikut:

```csv
bagian,item,nilai,catatan
Ringkasan,Mitra,Kedai Kopi Nusantara,Sirup Gula Aren 500 ml
Ringkasan,Status,Kurang setor,Bermasalah | skor risiko 100/100
Ringkasan,Selisih setoran,Rp 40.000,Masih kurang bayar
Ringkasan,Hak bersih,Rp 540.000,Penjualan Rp 675.000 dikurangi komisi Rp 135.000
Ringkasan,Uang disetor,Rp 500.000,Diterima seller
Ringkasan,Total berisiko,Rp 90.000,Kurang setor + rusak + unit belum jelas
Ringkasan,Unit belum jelas,1,"Terjual 15, kembali 7, rusak 1 dari 24"
Ringkasan,Tempo setor,Terlambat,"Jatuh tempo 15 Des 2026, lewat 10 hari"
Ringkasan,Hari sejak titip,24,Per 25 Des 2026
Temuan,Kurang setor,Tinggi,Uang yang diterima kurang Rp 40.000 dari hak bersih Rp 540.000.
Temuan,Unit belum jelas,Tinggi,"1 dari 24 unit belum tercatat sebagai terjual, kembali, atau rusak."
Temuan,Barang rusak,Sedang,1 unit rusak atau hilang dengan nilai HPP Rp 25.000.
Temuan,Lewat tempo,Sedang,"Tempo setor lewat 10 hari, jatuh tempo 15 Des 2026."
Tindakan,Langkah 1,"Minta rincian penjualan dan bukti transfer, lalu tagih kekurangan Rp 40.000.",
```

Urutan lengkapnya: satu baris header, sembilan baris ringkasan, baris temuan, lalu baris
tindakan. CSV memakai koma, mengutip sel yang berisi koma, kutip, atau baris baru, dan
diberi BOM UTF-8 agar rapi di Excel.

## Permission

| Permission | Alasan |
|---|---|
| `storage` | Menyimpan catatan terakhir di `chrome.storage.local` browser ini. |

Tool tidak memakai `storage.sync`, jadi data tidak dikirim ke akun Google.

Permission yang sengaja tidak diminta:

- Tanpa `host_permissions`, karena extension tidak membaca halaman marketplace, mutasi
  bank, atau situs lain. Semua angka berasal dari isian seller.
- Tanpa `tabs`, `activeTab`, atau `scripting`, karena tidak ada scraping dan tidak ada
  interaksi dengan tab.
- Tanpa `downloads`, karena ekspor CSV memakai unduhan dari halaman popup.
- Tanpa `clipboardWrite`, karena tidak ada tombol salin.
- Tanpa `notifications` atau `alarms`, karena pengingat tempo hanya tampil di popup dan
  badge saat data diperiksa.
- Tanpa `identity` atau `webRequest`, karena tidak ada login dan tidak ada permintaan
  jaringan.

Tidak ada remote code, CDN, `eval`, atau `new Function`. Semua JavaScript dibundel di
folder ini. Popup memakai font sistem supaya tetap berjalan offline dan tidak melakukan
permintaan jaringan.

## Struktur

```text
97-pemeriksa-setoran-konsinyasi/
├── manifest.json                    Manifest V3, permission storage
├── background.js                    Service worker, badge temuan
├── lib/consignment.js               Logika murni: tanggal, validasi, hitung, temuan, CSV
├── popup/popup.html                 UI popup sesuai DESIGN.md
├── popup/theme.js                   Tema awal dari localStorage tanpa inline script
├── popup/popup.js                   Render status, metrik, temuan, tindak lanjut, ekspor
├── test/consignment.test.js         Unit test node:test
└── README.md
```

## Test

```bash
cd 97-pemeriksa-setoran-konsinyasi
node --test
```

Test memakai `node:test` dan `node:assert/strict`, dengan 15 kasus. Cakupan meliputi
utilitas tanggal dan format angka, validasi input dan kombinasi unit, normalisasi dan
contoh bawaan, hasil audit contoh, setoran cocok, kurang setor, lebih setor, unit belum
jelas, barang rusak, status tempo, batas skor risiko, penolakan input tidak valid, ekspor
CSV, manifest, serta larangan remote code dan em dash atau en dash.

## Asumsi

- Harga titip adalah harga jual konsumen yang disepakati. Komisi mitra dihitung dari
  penjualan kotor, bukan dari HPP.
- Nilai uang, komisi, dan kerugian dibulatkan ke rupiah terdekat pada setiap langkah.
- Jumlah unit harus bilangan bulat. Total unit terjual, kembali, dan rusak tidak boleh
  melebihi unit yang dititipkan. Selisihnya dianggap unit belum jelas, bukan angka negatif.
- HPP per unit hanya dipakai untuk menilai barang rusak dan unit belum jelas. Tool tidak
  menghitung laba kotor, laba bersih, atau margin setelah ongkir dan biaya operasional.
- Tempo setor dihitung dalam hari kalender sejak tanggal titip. Tool tidak memodelkan
  jatuh tempo per faktur, setoran bertahap, atau bunga keterlambatan.
- Catatan yang masih memiliki selisih uang atau unit belum jelas dianggap belum selesai,
  sehingga tanggal acuan yang lewat dipakai untuk menghitung keterlambatan.
- Kelebihan setor tidak dihitung sebagai kerugian, tetapi tetap menjadi temuan yang perlu
  dikonfirmasi agar tidak dicatat sebagai koreksi tanpa bukti.
- Temuan, status, dan tindak lanjut adalah panduan internal tool, bukan pernyataan
  hukum, bukan audit resmi, dan bukan bukti klaim yang sempurna.
- Data disimpan tanpa enkripsi di profil Chrome pada perangkat ini.
- Tool tidak melakukan panggilan jaringan dan tidak menyimpan data pengguna di server.

## Batasan yang diketahui

- Hanya ada satu catatan konsinyasi tersimpan. Seller tidak bisa menyimpan banyak mitra,
  banyak barang, atau riwayat setoran bertahap sekaligus.
- Harga titip dianggap tetap selama periode titip. Perubahan harga di tengah periode harus
  dihitung sebagai catatan terpisah.
- Komisi tunggal per catatan. Tool tidak memodelkan komisi berjenjang, bonus volume, atau
  potongan biaya lain.
- Satuan barang harus sama untuk satu catatan. Barang dengan satuan berbeda perlu dicatat
  terpisah.
- Tempo setor dibatasi 0 sampai 180 hari. Jumlah unit dibatasi 1 sampai 1.000.000 per
  catatan.
- Tanggal titip tidak boleh setelah tanggal acuan. Untuk memeriksa rencana titip di masa
  depan, tunggu tanggal titip tercapai atau catat manual di luar tool.
- Tidak ada unggah foto, bukti transfer, berita acara, atau lampiran lain. Semua angka dan
  catatan diisi manual.
- Tidak ada integrasi dengan mesin kasir, aplikasi akuntansi, mutasi bank, atau seller
  center. Tool tidak bisa memverifikasi pembayaran secara otomatis.
- Hanya memakai Rupiah. Tidak ada mata uang lain atau konversi kurs.
- Tidak ada riwayat perubahan status atau perbandingan beberapa skenario setoran.
- Badge dihitung ulang saat catatan disimpan, saat extension dipasang, saat Chrome dibuka,
  dan saat data berubah. Badge tidak berubah otomatis tengah malam bila Chrome dibiarkan
  terbuka tanpa membuka popup atau menyimpan data.
- Tidak ada notifikasi push, pengingat terjadwal, atau pesan otomatis ke mitra.
- Setelah catatan disimpan, tanggal acuan selalu hari ini di perangkat. Hasil bisa berbeda
  besok karena status tempo bertambah, walaupun angka setoran tidak berubah.
- Ekspor CSV memakai file yang diunduh lewat browser. Nama file memakai tanggal perangkat.
- Popup memakai lebar tetap 420 px dan tinggi maksimal 600 px. Isian panjang tetap bisa
  digulir.
- Tidak ada sinkronisasi antar perangkat. Data yang disimpan tanpa enkripsi di profil
  Chrome bisa dibaca siapa pun yang membuka profil tersebut.
- Hanya diuji untuk Chrome dengan Manifest V3. Firefox dan Safari tidak menjadi target.

## Catatan

Hasil tool adalah pemeriksaan awal dari angka yang seller isi sendiri, bukan laporan
keuangan atau bukti hukum. Simpan CSV, bukti transfer, dan berita acara serah terima
barang sebagai arsip. Bila mitra memakai sistem pencatatan sendiri, minta rincian
penjualan per unit sebelum menyepakati klaim atau koreksi.

## Lisensi

MIT, mengikuti lisensi repository.
