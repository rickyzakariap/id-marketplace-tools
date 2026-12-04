# Pemeriksa Selisih Stok Opname

CLI untuk memeriksa selisih antara stok yang tercatat di sistem dan stok fisik hasil hitung
ulang (opname). Tool ini menghitung nilai barang yang kurang, nilai surplus, tingkat selisih,
proyeksi kerugian tahunan, dan berapa unit yang perlu terjual untuk menutup kerugian tersebut.

Berbeda dari [Stock Sync Checker](../20-stock-sync-checker/) yang membandingkan stok listing
antar marketplace, tool ini membandingkan catatan stok internal dengan hasil hitung fisik di
gudang. Berbeda juga dari [Pelacak Kedaluwarsa Stok](../68-pelacak-kedaluwarsa-stok/) yang
fokus pada tanggal kedaluwarsa, dari [Kalkulator Stok Mati](../56-kalkulator-stok-mati/) yang
menghitung modal tertahan di barang tidak laku, dari
[Kalkulator Titik Pesan Ulang](../74-kalkulator-titik-pesan-ulang/) yang menentukan waktu
restock, dan dari [Kalkulator Biaya Gudang](../70-kalkulator-biaya-gudang/) yang menghitung
biaya tempat penyimpanan. Tool ini fokus pada satu pertanyaan: berapa uang yang hilang karena
angka stok tidak cocok, dan seberapa serius selisihnya.

## Masalah yang dipecahkan

Banyak seller baru menghitung stok secara fisik saat stok sudah menipis atau saat ada pesanan
yang tidak bisa dikirim. Hasil hitungnya sering berbeda dari catatan sistem, tetapi selisihnya
hanya dicatat sebagai "beda sedikit" tanpa diterjemahkan ke rupiah.

Padahal selisih stok bisa berasal dari beberapa hal yang berbeda:

- Barang keluar tanpa pesanan tercatat, misalnya salah ambil saat packing.
- Barang rusak atau kedaluwarsa yang belum dimasukkan ke catatan penyusutan.
- Retur pembeli yang sudah diterima tetapi belum ditambahkan kembali ke stok.
- Barang masuk dari supplier yang belum dicatat, sehingga stok fisik lebih besar.
- Salah scan barcode, salah SKU, atau satu paket dihitung dua kali.
- Barang hilang di gudang, di kurir, atau saat pindah lokasi.
- Stok sistem sudah dipotong marketplace, tetapi barangnya masih ada di rak.

Tanpa nilai rupiah, seller sulit menentukan mana yang perlu dibereskan lebih dulu. Selisih
lima unit pada barang murah dan selisih lima unit pada barang mahal terlihat sama di layar,
tetapi dampaknya bisa berbeda puluhan kali.

Tool ini menjawab pertanyaan praktis:

- Berapa nilai barang yang kurang dan berapa nilai surplus?
- Berapa tingkat selisih terhadap nilai stok, dan apakah masih dalam toleransi?
- SKU mana yang menyumbang kerugian terbesar?
- Berapa proyeksi kerugian jika selisih yang sama terulang setiap opname?
- Berapa unit yang harus terjual untuk menutup kerugian itu?
- Berapa omzet tambahan yang setara dengan kerugian tersebut?
- Apakah ada SKU dengan stok sistem nol tetapi stok fisiknya masih ada?

## Cara run

Butuh Python 3. Tidak ada dependency eksternal dan tidak perlu instalasi.

```bash
cd 75-pemeriksa-selisih-stok-opname
python3 main.py
```

## Contoh perintah

Pakai contoh bawaan, yaitu 8 SKU dengan selisih 29 unit dan toleransi 1 persen:

```bash
python3 main.py
```

Longgarkan toleransi menjadi 3 persen supaya contoh yang sama dinilai aman:

```bash
python3 main.py --toleransi-persen 3
```

Baca file CSV hasil opname sendiri:

```bash
python3 main.py --file stok-opname-desember.csv
```

Hitung proyeksi dengan opname mingguan dan toleransi 0,5 persen:

```bash
python3 main.py --file stok-opname-desember.csv \
  --toleransi-persen 0.5 --opname-per-tahun 52
```

Keluarkan JSON untuk diproses skrip lain:

```bash
python3 main.py --json
```

Keluarkan CSV untuk spreadsheet:

```bash
python3 main.py --csv > selisih-stok-opname.csv
```

## Contoh output

Output teks dengan data bawaan:

```text
Pemeriksa Selisih Stok Opname
=============================

Input:
Jumlah SKU                      : 8
Toleransi selisih               : 1,00% dari nilai stok
Frekuensi opname                : 12 kali per tahun
Sumber data                     : contoh bawaan

Ringkasan:
Unit stok sistem                : 1.215 unit
Unit stok fisik                 : 1.186 unit
Selisih unit (fisik - sistem)   : -29 unit
SKU kurang / surplus / cocok    : 5 / 2 / 1
Nilai stok sistem               : Rp 42.030.000
Nilai stok fisik                : Rp 41.024.000
Nilai barang kurang             : Rp 1.167.000
Nilai surplus                   : Rp 161.000
Dampak neto                     : -Rp 1.006.000
Tingkat selisih                 : 2,78%
Akurasi nilai stok              : 97,22%
Batas toleransi                 : Rp 420.300
Kelebihan di atas toleransi     : Rp 746.700
Status                          : Kritis

Rincian per SKU:
SKU      Nama                   Sistem  Fisik  Selisih  Nilai selisih  Status
SKU-001  Kaos Polos Katun 30s      240    232       -8    -Rp 224.000  Kurang
SKU-002  Celana Jogger             120    121       +1     +Rp 65.000  Surplus
SKU-003  Topi Baseball             180    176       -4     -Rp 88.000  Kurang
SKU-004  Tas Kanvas                 90     84       -6    -Rp 330.000  Kurang
SKU-005  Dompet Kulit Sintetis     150    150        0           Rp 0  Cocok
SKU-006  Sepatu Sneakers            60     57       -3    -Rp 435.000  Kurang
SKU-007  Kaus Kaki Sport           300    288      -12     -Rp 90.000  Kurang
SKU-008  Botol Minum                75     78       +3     +Rp 96.000  Surplus

Proyeksi dan pemulihan:
Proyeksi kerugian per tahun     : Rp 14.004.000
Proyeksi neto per tahun         : Rp 12.072.000
Rata-rata laba kotor per unit   : Rp 38.556
Margin kotor                    : 52,71%
Unit terjual untuk menutup      : 31 unit
Omzet tambahan setara           : Rp 2.267.593
SKU kerugian terbesar           : SKU-006 Sepatu Sneakers (Rp 435.000)
SKU surplus terbesar            : SKU-008 Botol Minum (Rp 96.000)

Catatan:
- Barang kurang melebihi toleransi sebesar Rp 746.700.
- Tingkat selisih melewati dua kali toleransi.
- Barang SKU-004 kehilangan 6,67% dari stok sistem.
- Barang SKU-006 kehilangan 5,00% dari stok sistem.
```

Contoh saat toleransi dilonggarkan menjadi 3 persen, potongan bagian ringkasan:

```text
Toleransi selisih               : 3,00% dari nilai stok
Batas toleransi                 : Rp 1.260.900
Kelebihan di atas toleransi     : Rp 0
Status                          : Aman
```

Contoh JSON singkat dari `python3 main.py --json`:

```json
{
  "config": {
    "tolerance_pct": 1.0,
    "opname_per_year": 12
  },
  "items": [
    {
      "item": {
        "sku": "SKU-001",
        "name": "Kaos Polos Katun 30s",
        "system_stock": 240,
        "physical_stock": 232,
        "cost_price": 28000,
        "sell_price": 59000
      },
      "variance_units": -8,
      "variance_pct": -3.3333333333333335,
      "shortage_units": 8,
      "surplus_units": 0,
      "loss_value": 224000,
      "surplus_value": 0,
      "net_value": -224000,
      "status": "Kurang"
    }
  ],
  "sku_count": 8,
  "shortage_sku_count": 5,
  "surplus_sku_count": 2,
  "match_sku_count": 1,
  "system_units": 1215,
  "physical_units": 1186,
  "variance_units": -29,
  "loss_value": 1167000,
  "surplus_value": 161000,
  "net_value": -1006000,
  "loss_rate_pct": 2.7765881513680695,
  "status": "Kritis",
  "annual_loss_value": 14004000,
  "units_to_recover": 31,
  "revenue_to_recover": 2267593,
  "warnings": [
    "Barang kurang melebihi toleransi sebesar Rp 746.700.",
    "Tingkat selisih melewati dua kali toleransi."
  ]
}
```

Contoh di atas dipotong supaya ringkas. Output sebenarnya memuat seluruh field perhitungan,
delapan baris barang, dan daftar peringatan lengkap.

Contoh CSV dari `python3 main.py --csv`:

```csv
jenis,sku,nama,stok_sistem,stok_fisik,selisih_unit,selisih_persen,nilai_kurang,nilai_surplus,proyeksi_tahunan,status
item,SKU-001,Kaos Polos Katun 30s,240,232,-8,-3.33,224000,0,2688000,Kurang
item,SKU-002,Celana Jogger,120,121,1,0.83,0,65000,0,Surplus
item,SKU-003,Topi Baseball,180,176,-4,-2.22,88000,0,1056000,Kurang
item,SKU-004,Tas Kanvas,90,84,-6,-6.67,330000,0,3960000,Kurang
item,SKU-005,Dompet Kulit Sintetis,150,150,0,0.00,0,0,0,Cocok
item,SKU-006,Sepatu Sneakers,60,57,-3,-5.00,435000,0,5220000,Kurang
item,SKU-007,Kaus Kaki Sport,300,288,-12,-4.00,90000,0,1080000,Kurang
item,SKU-008,Botol Minum,75,78,3,4.00,0,96000,0,Surplus
ringkasan,,,1215,1186,-29,2.78,1167000,161000,14004000,Kritis
```

CSV memakai titik sebagai desimal dan tidak memakai format rupiah. Baris `item` adalah hasil
per SKU, sedangkan baris `ringkasan` adalah total. Pada baris ringkasan, `selisih_persen`
berisi tingkat selisih, bukan persentase selisih unit terhadap stok sistem.

## Format input

Semua input lewat flag. Angka rupiah memakai bilangan bulat tanpa titik. Persentase memakai
titik sebagai desimal, misalnya `0.5`, bukan `0,5`.

| Flag | Default | Arti |
|---|---|---|
| `--file` | contoh bawaan | Path file CSV hasil opname |
| `--toleransi-persen` | `1` | Batas selisih yang dianggap wajar, 0 sampai 100 persen dari nilai stok sistem |
| `--opname-per-tahun` | `12` | Berapa kali opname dilakukan per tahun, 1 sampai 365 |
| `--json` | `false` | Output JSON |
| `--csv` | `false` | Output CSV |

Pilih salah satu antara `--json` dan `--csv`. Jika keduanya diisi, tool menolak dengan pesan
error. Tanpa flag format, output berupa teks.

### Format CSV

File CSV wajib punya header dengan kolom berikut. Urutan kolom bebas, nama kolom tidak peka
huruf besar kecil, dan spasi di awal atau akhir nama kolom diabaikan:

| Kolom | Arti |
|---|---|
| `sku` | Kode unik barang, tidak boleh kosong dan tidak boleh duplikat |
| `nama` | Nama barang untuk ditampilkan |
| `stok_sistem` | Jumlah stok menurut catatan sistem, bilangan bulat |
| `stok_fisik` | Jumlah stok hasil hitung fisik, bilangan bulat |
| `harga_beli` | Harga beli per unit dalam rupiah, lebih dari 0 |
| `harga_jual` | Harga jual normal per unit dalam rupiah, lebih dari 0 |

Kolom tambahan diabaikan. Baris kosong dilewati. Angka boleh memakai titik atau spasi sebagai
pemisah ribuan, misalnya `12.000` atau `12 000`, tetapi tidak boleh memakai koma desimal.
Contoh file:

```csv
sku,nama,stok_sistem,stok_fisik,harga_beli,harga_jual
SKU-001,Kaos Polos Katun 30s,240,232,28000,59000
SKU-002,Celana Jogger,120,121,65000,129000
SKU-003,Topi Baseball,180,176,22000,49000
```

Aturan validasi:

- File harus ada dan bisa dibaca. File dengan encoding UTF-8 atau UTF-8 with BOM diterima.
- Header wajib memuat keenam kolom di atas.
- `stok_sistem` dan `stok_fisik` tidak boleh negatif.
- `harga_beli` dan `harga_jual` harus lebih dari 0.
- SKU dan nama tidak boleh kosong.
- SKU duplikat ditolak, termasuk duplikat yang hanya berbeda huruf besar kecil.
- Maksimal 500 SKU per file.
- Jumlah stok maksimal 1.000.000 unit per SKU.

Input yang tidak valid ditolak dengan pesan error dan exit code 2. Tool tidak memanggil
jaringan dan tidak menyimpan data.

## Cara hitung

Notasi:

- `S` = stok sistem per SKU.
- `F` = stok fisik per SKU.
- `H` = harga beli per unit.
- `J` = harga jual per unit.

Per SKU:

- Selisih unit = `F - S`. Angka negatif berarti barang kurang, angka positif berarti surplus.
- Unit kurang = `max(S - F, 0)`.
- Unit surplus = `max(F - S, 0)`.
- Nilai kurang = unit kurang x `H`.
- Nilai surplus = unit surplus x `H`.
- Nilai selisih = `(F - S) x H`. Angka negatif berarti kerugian.
- Persentase selisih unit = `(F - S) / S x 100` jika `S` lebih dari 0, selain itu 0.

Total:

- Nilai stok sistem = jumlah `S x H`.
- Nilai stok fisik = jumlah `F x H`.
- Nilai barang kurang = jumlah nilai kurang semua SKU.
- Nilai surplus = jumlah nilai surplus semua SKU.
- Dampak neto = nilai stok fisik - nilai stok sistem.
- Kerugian neto = nilai barang kurang - nilai surplus.
- Tingkat selisih = nilai barang kurang / nilai stok sistem x 100.
- Akurasi nilai stok = 100 - tingkat selisih.
- Batas toleransi = nilai stok sistem x toleransi persen / 100.
- Kelebihan di atas toleransi = `max(nilai barang kurang - batas toleransi, 0)`.

Proyeksi dan pemulihan:

- Proyeksi kerugian per tahun = nilai barang kurang x frekuensi opname per tahun.
- Proyeksi neto per tahun = kerugian neto x frekuensi opname per tahun.
- Rata-rata laba kotor per unit = `(total omzet potensial - nilai stok sistem) / total unit
  sistem`. Omzet potensial memakai harga jual dan stok sistem.
- Margin kotor = `(total omzet potensial - nilai stok sistem) / total omzet potensial x 100`.
- Unit terjual untuk menutup = `ceil(nilai barang kurang / rata-rata laba kotor per unit)`,
  jika laba kotor per unit lebih dari 0.
- Omzet tambahan setara = unit terjual untuk menutup x rata-rata harga jual per unit.
- SKU kerugian terbesar dan SKU surplus terbesar dipilih dari nilai rupiah tertinggi.

Contoh bawaan:

- Total unit sistem 1.215 dan total unit fisik 1.186, sehingga selisih neto 29 unit kurang.
- Ada 33 unit kurang dan 4 unit surplus di seluruh SKU.
- Nilai stok sistem Rp 42.030.000, nilai barang kurang Rp 1.167.000, dan surplus Rp 161.000.
- Tingkat selisih 1.167.000 / 42.030.000 = 2,78 persen.
- Toleransi 1 persen setara Rp 420.300, sehingga kelebihan Rp 746.700 dan status Kritis.
- Dengan opname bulanan, proyeksi kerugian Rp 14.004.000 per tahun.
- Rata-rata laba kotor Rp 38.556 per unit, jadi 31 unit perlu terjual untuk menutup
  kerugian barang kurang. Omzet tambahan setara sekitar Rp 2.267.593.

## Status

| Status | Syarat | Arti |
|---|---|---|
| Aman | Tingkat selisih kurang dari atau sama dengan toleransi | Selisih masih dalam batas yang dipilih |
| Perlu diperiksa | Tingkat selisih di atas toleransi sampai dua kali toleransi | Ada kebocoran, tetapi belum besar |
| Kritis | Tingkat selisih di atas dua kali toleransi | Selisih besar dan perlu ditelusuri segera |

Status dihitung dari tingkat selisih yang belum dibulatkan untuk tampilan. Jika toleransi 0,
selisih barang kurang berapa pun langsung masuk status Kritis, sedangkan stok yang benar-benar
cocok tetap Aman.

## Asumsi

- Stok sistem adalah angka yang dianggap benar oleh seller sebelum opname, misalnya dari
  seller center, aplikasi kasir, atau spreadsheet internal. Stok fisik adalah hasil hitung ulang
  di gudang pada waktu yang sama.
- Hitung fisik dan ekspor stok sistem harus memakai batas waktu yang sama. Jika ada pesanan
  yang sedang diproses atau barang dalam perjalanan, keluarkan dari salah satu sisi agar tidak
  dihitung dua kali atau hilang dari kedua sisi.
- Nilai kerugian memakai harga beli per unit, bukan harga jual. Harga jual hanya dipakai untuk
  menghitung laba kotor dan omzet pemulihan.
- Surplus dinilai dengan harga beli. Surplus bukan keuntungan otomatis karena bisa berasal dari
  salah hitung, retur yang belum dicatat, atau barang milik pesanan lain.
- Proyeksi tahunan mengasumsikan selisih yang sama terulang di setiap opname. Angka ini adalah
  ilustrasi kebocoran, bukan ramalan. Jika selisih berasal dari satu kejadian, jangan
  mengalikannya.
- Frekuensi opname 12 berarti bulanan, 4 berarti triwulanan, 52 berarti mingguan, dan 1 berarti
  tahunan. Tool tidak menghitung tanggal opname berikutnya.
- Rata-rata laba kotor memakai campuran stok sistem saat ini. Jika bauran produk berubah,
  angka unit pemulihan juga berubah.
- Laba kotor di sini belum dipotong komisi marketplace, biaya iklan, ongkir, biaya packing,
  pajak, dan retur. Karena itu unit yang perlu terjual di kenyataan bisa lebih banyak dari
  angka tool. Untuk angka setelah semua potongan, gabungkan dengan
  [Biaya Total Marketplace](../36-biaya-total-marketplace/) atau
  [Kalkulator Fee Marketplace](../01-marketplace-fee-calculator/).
- Harga beli dianggap tetap untuk semua unit. Jika memakai metode rata-rata bergerak atau FIFO,
  pakai harga beli rata-rata yang paling mendekati nilai persediaan.
- Pembulatan rupiah memakai setengah ke atas. Persentase ditampilkan dua angka desimal, tetapi
  perhitungan memakai nilai penuh.
- Tool tidak menjelaskan penyebab selisih. Tool hanya menghitung dampak dan menandai SKU yang
  perlu diperiksa lebih dulu.

## Test

```bash
cd 75-pemeriksa-selisih-stok-opname
python3 -m py_compile ./*.py
python3 -m unittest discover -s . -p 'test_*.py'
```

Test memakai `unittest` dan mencakup 64 kasus: perhitungan contoh bawaan, nilai per SKU,
surplus, stok cocok, stok sistem nol, surplus yang menutup kekurangan, margin negatif, proyeksi
mingguan, ambang status, toleransi nol, validasi seluruh input, parsing CSV dengan header
berbeda huruf, kolom tambahan, pemisah ribuan, nama berisi koma, baris kosong, kolom hilang,
angka tidak valid, stok negatif, SKU duplikat, sel kosong, format rupiah dan persen, output
teks, JSON, CSV, pemanggilan CLI, penolakan input tidak valid, file yang tidak ada, serta
larangan em dash dan en dash pada output.

## Struktur

```text
75-pemeriksa-selisih-stok-opname/
├── main.py            Entry point, argparse, dan pemilihan format output
├── opname.py          Logika murni: validasi, parsing CSV, perhitungan
├── report.py          Penulis output teks, JSON, dan CSV
├── test_opname.py     Test unittest
└── README.md
```

## Catatan

Lakukan hitung fisik tanpa menampilkan angka stok sistem ke petugas hitung. Setelah hitung
selesai, baru bandingkan dengan sistem. Cara ini mengurangi kebiasaan menyesuaikan angka fisik
dengan angka layar.

Sebelum opname, hentikan sementara proses packing, pisahkan barang retur yang belum diperiksa,
dan catat barang yang sedang dalam perjalanan. Selisih yang terlihat besar sering berasal dari
waktu potong yang tidak rapi, bukan dari barang hilang.

Gunakan toleransi yang berbeda per kategori. Barang bernilai tinggi seperti elektronik atau
sepatu sebaiknya memakai toleransi lebih ketat daripada aksesori murah. Untuk produk dengan
banyak varian warna atau ukuran, periksa juga kemungkinan tertukar antar SKU, bukan hanya
jumlah totalnya.

Simpan CSV hasil opname setiap bulan. Bandingkan SKU yang berulang kali muncul di daftar
kerugian terbesar. Jika satu SKU terus muncul, masalahnya biasanya ada di proses gudang, bukan
di angka stok. Untuk barang yang sering rusak, gabungkan hasil tool ini dengan perhitungan
biaya penyusutan atau kedaluwarsa.

## Lisensi

MIT, mengikuti lisensi repository.
