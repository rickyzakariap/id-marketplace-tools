# Kalkulator Gabung Paket

CLI Python untuk menghitung apakah menggabungkan beberapa paket ke satu alamat tetap
menguntungkan setelah ongkir, kemasan tambahan, biaya penanganan, dan cadangan risiko.
Tool menghitung total ongkir terpisah, total paket gabungan, selisih ongkir kotor, hemat
bersih, hemat per pesanan, batas ongkir gabung agar impas, batas biaya tambahan, dan
empat skenario perubahan ongkir gabung.

Tool ini berbeda dari
[Kalkulator Biaya Setor Paket](../90-kalkulator-biaya-setor-paket/) yang membandingkan
setor sendiri dan jemput kurir, dari
[Pemeriksa Ongkir Volumetrik](../60-pemeriksa-ongkir-volumetrik/) yang membahas berat tagih,
dari [Kalkulator Kirim Ulang](../98-kalkulator-kirim-ulang/) yang memutuskan kirim ulang
atau refund setelah paket gagal antar, dan dari
[Penggabung Ekspor Pesanan](../76-penggabung-ekspor-pesanan/) yang menggabungkan file ekspor
pesanan. Tool ini khusus untuk satu keputusan: beberapa paket ke alamat yang sama sebaiknya
dikirim terpisah atau digabung.

## Masalah yang dipecahkan

Ongkir gabung yang lebih murah belum tentu lebih untung. Sering seller hanya melihat
selisih ongkir kotor lalu lupa menghitung biaya lain:

- Paket gabungan butuh kardus lebih besar, bubble wrap tambahan, lakban, dan mungkin dus
  baru. Kemasan ini adalah biaya nyata.
- Menggabungkan paket membutuhkan waktu memeriksa barang, menata ulang, menimbang, dan
  mencetak label. Nilai waktu itu bisa diisi sebagai biaya penanganan.
- Paket yang lebih berat dan berisi banyak barang punya risiko kerusakan atau salah kirim
  yang lebih besar. Cadangan risiko dapat dihitung sebagai persen dari nilai barang.
- Ongkir gabung yang tampak hemat Rp 18.000 bisa berubah menjadi rugi setelah biaya
  kemasan, penanganan, dan cadangan risiko.
- Harga gabung dari kurir atau aplikasi bisa berubah. Seller perlu tahu batas ongkir gabung
  maksimal agar tetap impas dan perlu melihat skenario naik atau turun 10 sampai 20 persen.
- Hemat bersih yang sangat tipis tidak sebanding dengan risiko komplain dan kerumitan
  penanganan.

Tool ini menjawab pertanyaan praktis:

- Berapa total ongkir jika semua paket dikirim terpisah?
- Berapa total biaya jika paket digabung, termasuk kemasan, penanganan, dan risiko?
- Berapa selisih ongkir kotor dan hemat bersih setelah semua biaya tambahan?
- Berapa hemat bersih per pesanan jika hasilnya positif?
- Berapa ongkir gabung maksimal agar tetap impas?
- Berapa biaya tambahan maksimal sebelum penggabungan merugi?
- Bagaimana hasil jika ongkir gabung turun 10 persen atau naik 10 sampai 20 persen?
- Apakah gabung paket layak, hanya impas, rugi setelah biaya tambahan, atau justru lebih
  murah dikirim terpisah?

## Cara run

Butuh Python 3, tanpa package eksternal. Semua pustaka yang dipakai adalah pustaka bawaan.

```bash
cd 100-kalkulator-gabung-paket
python3 main.py
```

Tidak ada port, server, database, atau panggilan jaringan. Tool membaca argumen, menghitung,
lalu menulis hasil ke stdout.

## Contoh perintah

Pakai contoh bawaan: tiga paket dengan ongkir terpisah masing-masing Rp 18.000, ongkir
gabung Rp 36.000, biaya kemasan tambahan Rp 4.000, biaya penanganan Rp 1.500, nilai barang
Rp 450.000, dan cadangan risiko 1 persen dari nilai barang.

```bash
python3 main.py
```

Ubah ongkir dan jumlah paket:

```bash
python3 main.py --ongkir-terpisah 18000,18000 --ongkir-gabung 25000
```

Uji ongkir gabung yang lebih mahal sehingga menjadi rugi:

```bash
python3 main.py --ongkir-terpisah 18000,18000,18000 --ongkir-gabung 42000
```

Coba tanpa biaya penanganan dan tanpa cadangan risiko:

```bash
python3 main.py --biaya-tangani 0 --risiko-persen 0
```

Keluarkan JSON untuk diproses skrip lain:

```bash
python3 main.py --json
```

Keluarkan CSV untuk spreadsheet:

```bash
python3 main.py --csv > gabung-paket.csv
```

Lihat semua opsi:

```bash
python3 main.py --help
```

## Contoh output

Output teks dengan data bawaan:

```text
Kalkulator Gabung Paket
=======================

Input:
Ongkir terpisah                  : Rp 18.000 + Rp 18.000 + Rp 18.000
Jumlah paket terpisah            : 3 paket
Total ongkir terpisah            : Rp 54.000
Ongkir gabung                    : Rp 36.000
Biaya kemasan tambahan           : Rp 4.000
Biaya penanganan tambahan        : Rp 1.500
Nilai barang                     : Rp 450.000
Cadangan risiko                  : 1,0% x Rp 450.000 = Rp 4.500

Hasil:
Total kalau tetap terpisah       : Rp 54.000
Total kalau digabung             : Rp 46.000
Selisih ongkir kotor             : Rp 18.000
Total biaya tambahan             : Rp 10.000
Hemat bersih                     : Rp 8.000
Hemat per pesanan                : Rp 2.667
Persen hemat                      : 14,8%
Batas ongkir gabung impas        : Rp 44.000
Batas biaya tambahan             : Rp 18.000
Rasio biaya tambahan vs selisih  : 55,6%
Status                           : Gabung paket menghemat
Saran                            : Gabung paket menghemat Rp 8.000 (14,8%) dibanding kirim terpisah. Batas ongkir gabung agar tetap impas Rp 44.000. Pastikan marketplace mengizinkan penggabungan dan kemasan cukup kuat.

Skenario ongkir gabung:
Ongkir gabung turun 10%          : Rp 32.400, hemat Rp 11.600 (21,5%), Gabung paket menghemat
Sesuai input                     : Rp 36.000, hemat Rp 8.000 (14,8%), Gabung paket menghemat
Ongkir gabung naik 10%           : Rp 39.600, hemat Rp 4.400 (8,2%), Gabung paket menghemat
Ongkir gabung naik 20%           : Rp 43.200, hemat Rp 800 (1,5%), Gabung paket menghemat

Peringatan:
Tidak ada.
```

Contoh JSON dari `python3 main.py --json`:

```json
{
  "config": {
    "shipping_separate": [18000.0, 18000.0, 18000.0],
    "combined_shipping": 36000.0,
    "packaging_cost": 4000.0,
    "handling_cost": 1500.0,
    "goods_value": 450000.0,
    "risk_percent": 1.0
  },
  "package_count": 3,
  "separate_total": 54000.0,
  "combined_total": 46000.0,
  "risk_reserve": 4500.0,
  "extra_cost": 10000.0,
  "gross_shipping_saving": 18000.0,
  "net_saving": 8000.0,
  "saving_percent": 14.81,
  "saving_per_order": 2666.67,
  "max_combined_shipping": 44000.0,
  "max_extra_cost": 18000.0,
  "extra_cost_ratio_percent": 55.56,
  "status_code": "gabung_hemat",
  "status": "Gabung paket menghemat",
  "recommendation": "Gabung paket menghemat Rp 8.000 (14,8%) dibanding kirim terpisah. Batas ongkir gabung agar tetap impas Rp 44.000. Pastikan marketplace mengizinkan penggabungan dan kemasan cukup kuat.",
  "warnings": [],
  "scenarios": [
    {
      "label": "Ongkir gabung turun 10%",
      "ratio": 0.9,
      "combined_shipping": 32400.0,
      "net_saving": 11600.0,
      "saving_percent": 21.48,
      "status_code": "gabung_hemat",
      "status": "Gabung paket menghemat"
    },
    {
      "label": "Sesuai input",
      "ratio": 1.0,
      "combined_shipping": 36000.0,
      "net_saving": 8000.0,
      "saving_percent": 14.81,
      "status_code": "gabung_hemat",
      "status": "Gabung paket menghemat"
    },
    {
      "label": "Ongkir gabung naik 10%",
      "ratio": 1.1,
      "combined_shipping": 39600.0,
      "net_saving": 4400.0,
      "saving_percent": 8.15,
      "status_code": "gabung_hemat",
      "status": "Gabung paket menghemat"
    },
    {
      "label": "Ongkir gabung naik 20%",
      "ratio": 1.2,
      "combined_shipping": 43200.0,
      "net_saving": 800.0,
      "saving_percent": 1.48,
      "status_code": "gabung_hemat",
      "status": "Gabung paket menghemat"
    }
  ]
}
```

Contoh CSV dari `python3 main.py --csv`:

```csv
jumlah_paket,ongkir_terpisah_total,ongkir_gabung,biaya_kemasan,biaya_penanganan,nilai_barang,risiko_persen,cadangan_risiko,biaya_tambahan_total,total_gabung,selisih_ongkir_kotor,hemat_bersih,hemat_per_pesanan,persen_hemat,batas_ongkir_gabung,batas_biaya_tambahan,rasio_biaya_tambahan_persen,status_kode,status,peringatan
3,54000.00,36000.00,4000.00,1500.00,450000.00,1.00,4500.00,10000.00,46000.00,18000.00,8000.00,2666.67,14.81,44000.00,18000.00,55.56,gabung_hemat,Gabung paket menghemat,
```

CSV berisi satu baris header dan satu baris data. Angka memakai titik sebagai desimal dan
tanpa pemisah ribuan. Kolom kosong pada `rasio_biaya_tambahan_persen` muncul jika selisih
ongkir kotor nol atau negatif. Kolom `peringatan` menggabungkan beberapa peringatan dengan
pemisah ` | ` dan dikutip oleh modul `csv` jika perlu.

## Format input

Semua input lewat flag. Argumen angka boleh memakai titik desimal, misalnya `1.5`, bukan
`1,5`. Setiap flag bisa ditulis sebagai `--flag nilai` atau `--flag=nilai`.

| Flag | Default | Arti |
|---|---|---|
| `--ongkir-terpisah` | `18000,18000,18000` | Daftar ongkir tiap paket jika dikirim terpisah, dipisahkan koma, 2 sampai 20 paket, tiap nilai lebih dari 0 sampai 10.000.000 rupiah |
| `--ongkir-gabung` | `36000` | Ongkir satu paket gabungan, 0 sampai 10.000.000 rupiah |
| `--biaya-kemasan` | `4000` | Biaya kemasan tambahan untuk paket gabungan, 0 sampai 10.000.000 rupiah |
| `--biaya-tangani` | `1500` | Biaya waktu dan tenaga untuk menggabungkan paket, 0 sampai 10.000.000 rupiah |
| `--nilai-barang` | `450000` | Total nilai barang dalam paket gabungan, lebih dari 0 sampai 100.000.000.000 rupiah |
| `--risiko-persen` | `1` | Cadangan risiko kerusakan atau komplain dalam persen dari nilai barang, 0 sampai 100 |
| `--json` | `false` | Output JSON |
| `--csv` | `false` | Output CSV |

Pilih salah satu antara `--json` dan `--csv`. Jika keduanya diisi, tool menolak dengan pesan
error dan exit code 2. Tanpa flag format, output berupa teks rapi. Input yang tidak valid,
termasuk daftar paket kurang dari dua, entri kosong, angka negatif, atau nilai di atas batas,
ditolak dengan pesan error Bahasa Indonesia dan exit code 2.

## Cara hitung

Notasi:

- `S` = daftar ongkir paket terpisah, `n` = jumlah paket.
- `T` = total ongkir terpisah = jumlah semua `S`.
- `G` = ongkir gabung.
- `K` = biaya kemasan tambahan.
- `H` = biaya penanganan tambahan.
- `V` = nilai barang, `r` = risiko dalam persen.
- `R` = cadangan risiko = `V x r / 100`.
- `E` = total biaya tambahan = `K + H + R`.

Rumus:

- Selisih ongkir kotor `B = T - G`.
- Total kalau digabung `C = G + E`.
- Hemat bersih `N = T - (G + E) = B - E`.
- Persen hemat = `N / T x 100`.
- Hemat per pesanan = `N / n`.
- Batas ongkir gabung impas = `max(0, T - E)`.
- Batas biaya tambahan = `max(0, B)`.
- Rasio biaya tambahan terhadap selisih ongkir kotor = `E / B x 100` jika `B > 0`,
  kosong jika tidak.
- Skenario memakai ongkir gabung `G` dikali 0,9, 1,0, 1,1, dan 1,2 lalu menghitung ulang
  `N`, persen hemat, dan status. Biaya tambahan dan cadangan risiko tidak berubah.

Contoh bawaan:

- `T = 3 x 18000 = 54000`, `R = 450000 x 1% = 4500`, dan `E = 4000 + 1500 + 4500 = 10000`.
- `B = 54000 - 36000 = 18000`, `C = 36000 + 10000 = 46000`, dan `N = 54000 - 46000 = 8000`.
- Persen hemat `8000 / 54000 x 100 = 14,81%`, hemat per pesanan `8000 / 3 = 2666,67`.
- Batas ongkir gabung impas `54000 - 10000 = 44000`. Di atas Rp 44.000, gabung paket rugi.
- Rasio biaya tambahan `10000 / 18000 x 100 = 55,56%` dari selisih ongkir kotor.
- Pada skenario ongkir gabung naik 20 persen menjadi Rp 43.200, hemat bersih tinggal
  `54000 - 43200 - 10000 = 800` atau 1,48 persen.

Perhitungan memakai nilai yang belum dibulatkan. JSON dan CSV menampilkan uang dan persen
dua angka desimal. Tampilan teks membulatkan rupiah ke satuan terdekat dan persen ke satu
angka desimal.

## Status

Status ditentukan berurutan dari atas ke bawah:

| Status | Kode | Syarat | Arti |
|---|---|---|---|
| Gabung paket menghemat | `gabung_hemat` | Hemat bersih lebih dari 0,005 | Gabung paket layak dipertimbangkan |
| Gabung paket impas | `gabung_impas` | Hemat bersih antara -0,005 dan 0,005 dan ongkir gabung tidak lebih mahal dari total ongkir terpisah | Biaya gabung sama dengan kirim terpisah |
| Pisah paket lebih murah | `pisah_lebih_murah` | Hemat bersih negatif dan selisih ongkir kotor nol atau negatif, atau ongkir gabung minimal sama dengan total ongkir terpisah | Ongkir gabung tidak lebih murah |
| Gabung paket rugi setelah biaya tambahan | `gabung_rugi` | Hemat bersih negatif, selisih ongkir kotor positif, dan ongkir gabung lebih murah dari total ongkir terpisah | Ongkir lebih murah tetapi biaya tambahan dan risiko menghapus hematan |

Peringatan ditambahkan jika ongkir gabung tidak lebih murah dari total ongkir terpisah, biaya
tambahan melebihi selisih ongkir, cadangan risiko memakan lebih dari separuh selisih ongkir,
hemat bersih kurang dari 3 persen ongkir terpisah, atau biaya tambahan sudah menutup seluruh
ongkir terpisah sehingga batas ongkir gabung impas nol.

## Asumsi

- Semua paket dalam satu perhitungan ditujukan ke satu pembeli dan satu alamat yang sama.
  Jika alamat berbeda, hitung per kelompok alamat.
- Paket dikirim oleh seller yang sama dan dapat digabung menjadi satu kemasan. Tool tidak
  memeriksa apakah marketplace mengizinkan satu resi untuk beberapa pesanan. Jika aturan
  marketplace melarang, jangan gabungkan pesanan tersebut meskipun hasil hitungan positif.
- Ongkir terpisah diisi seller dari tarif nyata atau perkiraan per paket. Nilai tiap paket
  boleh berbeda.
- Ongkir gabung adalah satu angka dari aplikasi kurir, timbangan, atau perkiraan seller.
  Tool tidak menetapkan tarif kurir dan tidak menghitung berat volumetrik secara otomatis.
- Biaya kemasan tambahan dan biaya penanganan diisi seller. Nilai default adalah contoh,
  bukan angka resmi.
- Cadangan risiko adalah persen dari total nilai barang, bukan persen dari ongkir. Angka ini
  mewakili perkiraan biaya kerusakan, komplain, atau penggantian yang meningkat karena paket
  lebih besar dan lebih berat. Isi 0 jika seller tidak ingin memasukkan risiko.
- Biaya tambahan dan cadangan risiko dianggap muncul setiap kali paket digabung dan tidak
  berubah pada skenario perubahan ongkir gabung.
- Perhitungan sebelum pajak, biaya iklan, biaya operasional tetap, dan nilai waktu yang tidak
  dimasukkan ke biaya penanganan.
- Tidak termasuk penghematan dari pengurangan jumlah label, plastik, atau waktu kurir yang
  tidak dimasukkan seller ke input.
- Hemat per pesanan hanya pembagian rata dari hemat bersih, bukan alokasi akuntansi per
  pesanan.
- Hasil adalah estimasi perencanaan, bukan laporan akuntansi resmi atau keputusan platform.
  Cocokkan ongkir, aturan penggabungan, dan kondisi kemasan sebelum memilih.

## Test

```bash
cd 100-kalkulator-gabung-paket
python3 -m py_compile ./*.py
python3 -m unittest discover -s . -p 'test_*.py'
```

Test memakai `unittest` dan mencakup parsing daftar ongkir, nilai bawaan, contoh perhitungan,
empat skenario ongkir gabung, status hemat, rugi setelah biaya tambahan, pisah lebih murah,
impas, risiko nol, peringatan hemat tipis, peringatan risiko, biaya tambahan melebihi ongkir
terpisah, format angka Indonesia, output teks, JSON, CSV, input tidak valid, konflik format,
kode keluar, dan pengecekan tidak ada karakter em dash atau en dash pada file utama dan
README.

## Struktur

```text
100-kalkulator-gabung-paket/
├── main.py             Entry point CLI, argparse, output teks, JSON, dan CSV
├── packages.py         Logika murni: parsing, validasi, perhitungan, status, format
├── test_packages.py    Test unittest
└── README.md
```

## Catatan

Gunakan batas ongkir gabung impas sebagai angka negosiasi atau patokan saat mengecek ulang
tarif kurir. Jika ongkir gabung dari aplikasi melebihi batas itu, tetap kirim terpisah atau
cari kemasan yang lebih ringkas. Jika hemat bersih positif tetapi sangat tipis, pertimbangkan
risiko salah kirim dan beban komplain sebelum menggabungkan paket.

## Lisensi

MIT, mengikuti lisensi repository.
