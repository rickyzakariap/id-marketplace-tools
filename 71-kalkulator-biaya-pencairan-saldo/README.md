# Kalkulator Biaya Pencairan Saldo

CLI untuk menghitung biaya nyata saat saldo marketplace dicairkan ke rekening bank,
menentukan nominal minimum pencairan agar biaya tetap tidak melebihi target, membandingkan
jadwal pencairan, dan memproyeksikan biaya bulanan serta tahunan.

Berbeda dari [Kalkulator Modal Kerja Pencairan](../69-kalkulator-modal-kerja-pencairan/) yang
menghitung uang tertahan karena jeda pencairan, tool ini menghitung biaya administrasi dan
transfer yang muncul setiap kali saldo dicairkan. Berbeda juga dari
[Biaya Total Marketplace](../36-biaya-total-marketplace/) yang menjumlahkan semua potongan
platform, tool ini fokus pada satu keputusan: seberapa sering saldo sebaiknya dicairkan dan
pada nominal berapa biaya pencairan tetap masuk akal. Untuk biaya komisi penjualan, gunakan
[Kalkulator Fee Marketplace](../01-marketplace-fee-calculator/) atau
[Kalkulator Rincian Fee](../04-fee-breakdown-calculator/).

## Masalah yang dipecahkan

Seller sering melihat saldo bersih di seller center lalu mencairkan sesering mungkin karena
butuh kas untuk restock. Padahal setiap pencairan bisa membawa biaya tetap, misalnya biaya
admin marketplace dan biaya transfer bank. Pada saldo kecil, biaya tetap Rp 9.000 per
pencairan bisa setara satu persen atau lebih dari nominal yang dicairkan.

Masalahnya bertambah karena biaya tetap tidak terlihat sebagai persentase. Seller hanya
melihat saldo berkurang sedikit, lalu mengulanginya 20 sampai 30 kali per bulan. Setelah
setahun, biaya pencairan bisa menjadi biaya yang cukup besar tanpa pernah masuk perhitungan
harga.

Tool ini menjawab pertanyaan praktis:

- Berapa biaya per pencairan dan biaya efektifnya dalam persen?
- Berapa total biaya pencairan per bulan dan per tahun?
- Berapa nominal minimum per pencairan agar biaya tetap di bawah target?
- Berapa kali maksimum pencairan per bulan yang masih aman?
- Apakah frekuensi sekarang sudah memenuhi target biaya?
- Kalau belum, jadwal mana yang paling cepat tetapi masih memenuhi target?
- Berapa biaya pada jadwal bulanan, dua mingguan, mingguan, dua kali seminggu, dan harian?

## Cara run

Butuh Python 3. Tidak ada dependency eksternal dan tidak perlu instalasi.

```bash
cd 71-kalkulator-biaya-pencairan-saldo
python3 main.py
```

## Contoh perintah

Pakai contoh bawaan, yaitu saldo Rp 45.000.000 per bulan yang dicairkan 4 kali:

```bash
python3 main.py
```

Uji saldo lebih kecil dengan biaya tetap yang lebih tinggi:

```bash
python3 main.py --saldo-bulanan 2000000 --frekuensi 4 \
  --biaya-tetap 10000 --biaya-bank 0 --target-persen 0.5
```

Hitung pencairan harian dengan biaya persen:

```bash
python3 main.py --frekuensi 30 --biaya-persen 0.2 --target-persen 0.75
```

Keluarkan JSON untuk diproses skrip lain:

```bash
python3 main.py --json
```

Keluarkan CSV untuk spreadsheet:

```bash
python3 main.py --csv > biaya-pencairan-saldo.csv
```

## Contoh output

Output teks dengan data bawaan:

```text
Kalkulator Biaya Pencairan Saldo
================================
Saldo cair per bulan          : Rp 45.000.000
Pencairan sekarang            : 4 kali per bulan
Biaya tetap marketplace       : Rp 2.500
Biaya bank per transfer       : Rp 6.500
Biaya persen                  : 0,00%
Target biaya maksimum         : 0,50%

Pencairan sekarang:
Nominal per pencairan         : Rp 11.250.000
Biaya persen                  : Rp 0
Biaya tetap + bank            : Rp 9.000
Total biaya per pencairan     : Rp 9.000
Diterima per pencairan        : Rp 11.241.000
Biaya efektif                 : 0,08%
Status                        : Aman

Bulanan dan tahunan:
Total biaya bulanan           : Rp 36.000
Penerimaan bersih bulanan     : Rp 44.964.000
Biaya efektif bulanan         : 0,08%
Total biaya tahunan           : Rp 432.000
Penerimaan bersih tahunan     : Rp 539.568.000
Batas biaya bulanan target    : Rp 225.000
Sisa ruang biaya bulanan      : +Rp 189.000

Nominal minimum dan batas:
Nominal minimum per cair      : Rp 1.800.000
Maksimum pencairan per bulan  : 25 kali
Status minimum                : Tercapai
Rekomendasi frekuensi         : Sesuai sekarang, 4 kali per bulan
Biaya rekomendasi per bulan   : Rp 36.000
Selisih biaya vs sekarang     : Rp 0
Selisih biaya per tahun       : Rp 0

Perbandingan jadwal:
Jadwal               Nominal per cair  Biaya per bulan  Efektif  Status
Bulanan                 Rp 45.000.000         Rp 9.000    0,02%  Aman
Dua mingguan            Rp 22.500.000        Rp 18.000    0,04%  Aman
Mingguan (sekarang)     Rp 11.250.000        Rp 36.000    0,08%  Aman
Dua kali seminggu        Rp 5.625.000        Rp 72.000    0,16%  Aman
Harian                   Rp 1.500.000       Rp 270.000    0,60%  Di atas target

Catatan:
- Tidak ada peringatan.
```

Contoh saat frekuensi sekarang terlalu mahal:

```text
Kalkulator Biaya Pencairan Saldo
================================
Saldo cair per bulan          : Rp 2.000.000
Pencairan sekarang            : 4 kali per bulan
Biaya tetap marketplace       : Rp 10.000
Biaya bank per transfer       : Rp 0
Biaya persen                  : 0,00%
Target biaya maksimum         : 0,50%

Pencairan sekarang:
Nominal per pencairan         : Rp 500.000
Biaya persen                  : Rp 0
Biaya tetap + bank            : Rp 10.000
Total biaya per pencairan     : Rp 10.000
Diterima per pencairan        : Rp 490.000
Biaya efektif                 : 2,00%
Status                        : Mahal

Bulanan dan tahunan:
Total biaya bulanan           : Rp 40.000
Penerimaan bersih bulanan     : Rp 1.960.000
Biaya efektif bulanan         : 2,00%
Total biaya tahunan           : Rp 480.000
Penerimaan bersih tahunan     : Rp 23.520.000
Batas biaya bulanan target    : Rp 10.000
Sisa ruang biaya bulanan      : -Rp 30.000

Nominal minimum dan batas:
Nominal minimum per cair      : Rp 2.000.000
Maksimum pencairan per bulan  : 1 kali
Status minimum                : Tercapai
Rekomendasi frekuensi         : Bulanan, 1 kali per bulan
Biaya rekomendasi per bulan   : Rp 10.000
Selisih biaya vs sekarang     : +Rp 30.000
Selisih biaya per tahun       : +Rp 360.000

Perbandingan jadwal:
Jadwal               Nominal per cair  Biaya per bulan  Efektif  Status
Bulanan                  Rp 2.000.000        Rp 10.000    0,50%  Aman
Dua mingguan             Rp 1.000.000        Rp 20.000    1,00%  Di atas target
Mingguan (sekarang)        Rp 500.000        Rp 40.000    2,00%  Mahal
Dua kali seminggu          Rp 250.000        Rp 80.000    4,00%  Mahal
Harian                      Rp 66.667       Rp 300.000   15,00%  Mahal

Catatan:
- Biaya efektif sekarang 2,00% melebihi target 0,50%.
- Turunkan frekuensi ke Bulanan (1 kali per bulan) untuk menghemat Rp 30.000 per bulan.
```

Contoh JSON singkat dari `python3 main.py --json`:

```json
{
  "config": {
    "monthly_balance": 45000000,
    "withdrawals_per_month": 4,
    "fixed_fee": 2500,
    "bank_fee": 6500,
    "percent_fee": 0.0,
    "target_fee_pct": 0.5
  },
  "amount_per_withdrawal": 11250000,
  "fee_per_withdrawal": 9000,
  "effective_pct": 0.08,
  "status": "Aman",
  "monthly_fee": 36000,
  "monthly_net": 44964000,
  "annual_fee": 432000,
  "minimum_withdrawal": 1800000,
  "maximum_withdrawals": 25,
  "recommended_frequency": 4,
  "recommended_label": "Sesuai sekarang",
  "schedules": [
    {
      "frequency": 1,
      "label": "Bulanan",
      "amount_per_withdrawal": 45000000,
      "monthly_fee": 9000,
      "effective_pct": 0.02,
      "status": "Aman"
    }
  ],
  "warnings": []
}
```

Contoh di atas dipotong supaya ringkas. Output sebenarnya memuat seluruh field perhitungan
dan lima jadwal pencairan.

Contoh CSV dari `python3 main.py --csv`:

```csv
jenis,jadwal,pencairan_per_bulan,nominal_per_cair,biaya_tetap,biaya_persen,biaya_bulanan,biaya_efektif_persen,diterima_bersih,status
ringkasan,sekarang,4,11250000,9000,0,36000,0.08,44964000,Aman
jadwal,Bulanan,1,45000000,9000,0,9000,0.02,44991000,Aman
jadwal,Dua mingguan,2,22500000,9000,0,18000,0.04,44982000,Aman
jadwal,Mingguan,4,11250000,9000,0,36000,0.08,44964000,Aman
jadwal,Dua kali seminggu,8,5625000,9000,0,72000,0.16,44928000,Aman
jadwal,Harian,30,1500000,9000,0,270000,0.60,44730000,Di atas target
```

CSV memakai titik sebagai desimal dan tidak memakai format rupiah. Baris pertama adalah
ringkasan frekuensi sekarang, lima baris berikutnya adalah jadwal pembanding.

## Format input

Semua input lewat flag. Angka rupiah memakai bilangan bulat tanpa titik. Persentase memakai
titik sebagai desimal, misalnya `0.5`, bukan `0,5`.

| Flag | Default | Arti |
|---|---|---|
| `--saldo-bulanan` | `45000000` | Saldo bersih yang dicairkan per bulan dalam rupiah |
| `--frekuensi` | `4` | Jumlah pencairan per bulan saat ini, 1 sampai 100 |
| `--biaya-tetap` | `2500` | Biaya admin marketplace per pencairan dalam rupiah |
| `--biaya-bank` | `6500` | Biaya transfer bank per pencairan dalam rupiah |
| `--biaya-persen` | `0` | Biaya persen dari nominal pencairan |
| `--target-persen` | `0.5` | Batas biaya efektif dalam persen dari nominal |
| `--json` | `false` | Output JSON |
| `--csv` | `false` | Output CSV |

Aturan validasi:

- `--saldo-bulanan` harus lebih dari 0.
- `--frekuensi` harus 1 sampai 100.
- `--biaya-tetap` dan `--biaya-bank` tidak boleh negatif.
- `--biaya-persen` harus 0 sampai kurang dari 100.
- `--target-persen` harus 0 sampai 100.

Nilai yang tidak valid ditolak dengan pesan error dan exit code 2. Tool tidak membaca file
input dan tidak menyimpan data.

## Cara hitung

Biaya per pencairan:

- Nominal per pencairan = `saldo bulanan / frekuensi`, dibulatkan ke rupiah terdekat.
- Biaya persen = `nominal per pencairan x biaya persen / 100`, dibulatkan ke rupiah.
- Biaya tetap = `biaya admin marketplace + biaya bank`.
- Total biaya = biaya persen + biaya tetap.
- Diterima bersih = nominal per pencairan - total biaya.
- Biaya efektif = `total biaya / nominal per pencairan x 100`.

Bulanan dan tahunan:

- Total biaya bulanan = total biaya per pencairan x frekuensi.
- Penerimaan bersih bulanan = saldo bulanan - total biaya bulanan.
- Biaya efektif bulanan = `total biaya bulanan / saldo bulanan x 100`.
- Total biaya tahunan = total biaya bulanan x 12.
- Batas biaya bulanan target = `saldo bulanan x target persen / 100`.
- Sisa ruang biaya = batas biaya bulanan target - total biaya bulanan.

Nominal minimum:

- Tool mencari nominal kelipatan Rp 1.000 terkecil yang membuat
  `biaya persen + biaya tetap` tidak lebih besar dari `nominal x target persen / 100`.
- Jika biaya tetap nol, nominal minimum adalah 0 karena tidak ada biaya yang perlu ditutup.
- Jika biaya persen sudah sama atau lebih besar dari target, nominal minimum tidak ada.
- Maksimum pencairan per bulan = `saldo bulanan / nominal minimum`, dibulatkan ke bawah.
  Nilainya 0 jika saldo bulanan belum mencapai nominal minimum.

Perbandingan jadwal:

- Tool menghitung lima jadwal: 1 kali (bulanan), 2 kali (dua mingguan), 4 kali (mingguan),
  8 kali (dua kali seminggu), dan 30 kali (harian).
- Setiap jadwal memakai biaya tetap yang sama dan membagi saldo bulanan secara merata.
- Rekomendasi mempertahankan frekuensi sekarang jika statusnya aman. Jika tidak aman, tool
  memilih jadwal aman yang paling sering supaya kas tetap cepat.
- Selisih biaya = biaya frekuensi sekarang - biaya rekomendasi. Nilai positif berarti hemat,
  nilai negatif berarti tambahan biaya.

Contoh bawaan: saldo Rp 45.000.000 dibagi 4 menjadi Rp 11.250.000 per pencairan. Biaya
tetap Rp 2.500 + Rp 6.500 = Rp 9.000, sehingga biaya efektif 0,08 persen dan total bulanan
Rp 36.000. Target 0,5 persen setara Rp 225.000 per bulan, jadi masih ada ruang Rp 189.000.
Nominal minimum Rp 1.800.000 dan maksimum 25 pencairan per bulan.

## Status

| Status | Syarat | Arti |
|---|---|---|
| Aman | Biaya efektif sampai target | Frekuensi sekarang masih dalam batas biaya |
| Di atas target | Biaya efektif di atas target sampai dua kali target | Perlu digabung, tetapi belum terlalu mahal |
| Mahal | Biaya efektif di atas dua kali target | Biaya tetap terlalu besar untuk nominal ini |

Status dihitung dari biaya efektif yang belum dibulatkan untuk tampilan. Jadwal dengan biaya
persis sama dengan target dianggap aman.

## Asumsi

- Biaya admin marketplace dan biaya bank adalah input seller. Angka default hanya contoh yang
  wajar untuk menggambarkan biaya tetap per pencairan, bukan tarif resmi marketplace atau bank.
  Cocokkan dengan seller center, mutasi rekening, dan daftar tarif bank yang dipakai.
- Saldo bulanan adalah jumlah bersih yang benar-benar tersedia untuk dicairkan setelah
  komisi, iklan, refund, dan potongan lain. Tool tidak menghitung ulang fee penjualan.
- Saldo dibagi rata di antara semua pencairan dalam satu bulan. Jika nominal pencairan tidak
  sama, hasilnya adalah pendekatan. Untuk angka yang lebih tepat, hitung per kelompok nominal
  atau masukkan rata-rata.
- Satu bulan dianggap 30 hari. Jadwal harian berarti 30 pencairan per bulan.
- Biaya persen dihitung dari nominal yang dicairkan, bukan dari omzet penjualan. Jika biaya
  persen berlaku pada saldo sebelum potongan lain, sesuaikan inputnya.
- Biaya tetap dan biaya bank dianggap sama untuk setiap pencairan. Biaya minimum bulanan,
  biaya transfer antarbank yang berbeda, dan biaya khusus akhir pekan belum termasuk.
- Pajak, biaya kurir, biaya retur, dan biaya operasional lain tidak termasuk. Tool ini hanya
  mengisolasi biaya pencairan saldo.
- Pembulatan rupiah memakai setengah ke atas. Marketplace dan bank bisa membulatkan dengan
  cara lain, sehingga selisih satu atau dua rupiah mungkin terjadi.
- Tool tidak melakukan panggilan jaringan dan tidak menyimpan data pengguna.

## Test

```bash
cd 71-kalkulator-biaya-pencairan-saldo
python3 -m py_compile ./*.py
python3 -m unittest discover -s . -p 'test_*.py'
```

Test memakai `unittest` dan mencakup 39 kasus: perhitungan contoh bawaan, biaya persen,
perbandingan lima jadwal, batas target yang tepat, nominal minimum yang dibulatkan ke atas,
nominal minimum tanpa biaya tetap, biaya persen di atas target, maksimum pencairan, saldo di
bawah nominal minimum, rekomendasi tetap dan turun frekuensi, tidak ada jadwal aman, jadwal
tanpa biaya, ambang status, seluruh validasi input, format rupiah dan persen, output teks,
JSON, CSV, pemanggilan CLI, penolakan input tidak valid, serta larangan em dash dan en dash
pada output.

## Struktur

```text
71-kalkulator-biaya-pencairan-saldo/
├── main.py            Entry point, argparse, dan pemilihan format output
├── pencairan.py       Logika murni: validasi, biaya, minimum, rekomendasi
├── report.py          Penulis output teks, JSON, dan CSV
├── test_pencairan.py  Test unittest
└── README.md
```

## Catatan

Simpan CSV hasil perhitungan sebelum mengubah jadwal pencairan. Cocokkan biaya tetap dengan
mutasi rekening minimal dua sampai tiga bulan supaya biaya yang jarang muncul, misalnya biaya
transfer khusus atau potongan admin tambahan, ikut terhitung. Jika saldo bulanan sering di
bawah nominal minimum, pertimbangkan menggabungkan pencairan dua bulan, menegosiasikan biaya
admin, atau memakai rekening tujuan yang biaya transfernya lebih rendah.

## Lisensi

MIT, mengikuti lisensi repository.
