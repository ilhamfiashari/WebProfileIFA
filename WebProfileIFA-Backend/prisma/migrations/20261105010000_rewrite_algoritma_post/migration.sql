-- Rewrites the "Belajar Algoritma dan Pemrograman dari Nol" article (clearer explanations, worked
-- examples, diagrams under /images/blog/algoritma/). Guarded: the row is updated only while its content
-- is still the original text, so an article edited later in the admin is never overwritten, and a
-- re-run is a no-op because the content no longer matches after the first run.
-- The comparison drops carriage returns and trailing newlines/spaces first, so the same original
-- saved with CRLF line endings or a trailing newline still matches; any other edit does not.
-- The cover image, title and seoTitle are left as they are.

UPDATE "Post"
SET "content" = 'Coba jawab soal ini dulu: dari angka 3, 7, 2, 9, dan 4, mana yang paling besar? Kamu pasti langsung bilang 9, mungkin malah sebelum selesai membaca deretannya. Sekarang soalnya saya ubah sedikit. Tuliskan langkah yang barusan kamu kerjakan di kepala sampai ketemu angka 9 itu, cukup rinci sampai orang yang belum pernah melihat soal ini bisa mengikutinya tanpa bertanya apa pun. Bagian kedua ini yang biasanya bikin bingung, padahal justru bagian itulah yang dipelajari di mata kuliah Algoritma dan Pemrograman.

Waktu pertama kali diajar algoritma, saya sempat mengira ini pelajaran hafalan. Ternyata salah besar. Sintaks bahasa pemrograman memang perlu diingat, tapi sintaks bisa dicari di dokumentasi kapan saja. Yang tidak bisa dicari adalah kebiasaan memecah pekerjaan menjadi langkah yang runtut, dan kebiasaan itu yang akan saya jelaskan di tulisan ini, pelan-pelan dan dengan contoh yang bisa kamu jalankan sendiri.

## Algoritma itu sebenarnya apa

Bayangkan kamu sedang mengajari adikmu bikin mie instan. Kamu nggak langsung bilang "ya udah, masak aja", tapi kamu kasih langkahnya: rebus air, masukkan mie, tunggu 3 menit, tiriskan, lalu campur dengan bumbu. Urutan langkah yang jelas untuk menyelesaikan suatu masalah seperti itu yang disebut algoritma.

Supaya layak disebut algoritma, urutan langkah itu harus memenuhi empat syarat. Jumlah langkahnya terbatas, jadi bisa ditulis sampai habis. Setiap langkah tidak ambigu, artinya dua orang yang membacanya akan mengerjakan hal yang sama persis. Ada masukan (*input*) yang diolah dan keluaran (*output*) yang dihasilkan; pada contoh tadi, masukannya sebungkus mie dan air, keluarannya semangkuk mie yang siap dimakan. Syarat terakhir, algoritmanya pasti berhenti. Resep yang menyuruh "aduk terus sampai enak" gugur di syarat ini, karena tidak ada yang tahu kapan "enak" itu tercapai.

Adikmu masih bisa menebak maksudmu kalau instruksinya kurang lengkap, sedangkan komputer tidak bisa. Saat kamu bilang "rebus air", manusia otomatis menuang air ke panci, menyalakan kompor, lalu menunggu sampai mendidih. Komputer hanya mengerjakan apa yang tertulis, sehingga "tunggu sampai mendidih" harus menjadi langkah tersendiri, lengkap dengan cara mengeceknya. Kata "secukupnya" juga tidak bisa dipakai, karena komputer butuh ukuran yang pasti, misalnya 400 ml.

![Instruksi singkat untuk manusia dibandingkan langkah rinci untuk komputer saat memasak mie instan](/images/blog/algoritma/instruksi-mie-instan.png)

Dari pengalaman mengajar beberapa semester, kesalahan yang paling sering saya lihat pada mahasiswa baru ada di kebiasaan melompat. Hasil akhirnya sudah terbayang, tapi langkah kecil yang membawa komputer sampai ke sana lupa ditulis karena terasa "sudah jelas".

## Tiga cara menulis algoritma

Algoritma yang sama bisa ditulis dalam beberapa bentuk. Di kuliah, yang paling sering dipakai ada tiga: kalimat biasa, pseudocode, dan flowchart (diagram alir). Isinya sama, yang berbeda hanya seberapa dekat bentuknya dengan kode program.

Kalimat biasa paling gampang ditulis dan cocok dipakai di awal, waktu kamu masih mencari cara menyelesaikan masalahnya:

> Tuang 400 ml air ke panci, lalu nyalakan kompor. Tunggu sampai airnya mendidih. Masukkan mie, tunggu 3 menit, tiriskan, lalu campur dengan bumbu.

Pseudocode ditulis mirip program, tapi tidak terikat aturan bahasa pemrograman tertentu. Standarnya tidak tunggal karena tiap buku punya gaya sendiri, yang penting percabangan dan perulangannya kelihatan jelas:

```text
ALGORITMA MasakMie
INPUT  : 1 bungkus mie, 400 ml air
1. tuang air ke panci
2. nyalakan kompor
3. SELAMA air belum mendidih:
       tunggu 30 detik
4. masukkan mie
5. tunggu 3 menit
6. tiriskan mie, campur dengan bumbu
OUTPUT : semangkuk mie
```

Flowchart menggambarkan alur yang sama dengan simbol. Oval dipakai untuk mulai dan selesai, jajar genjang untuk input dan output, persegi panjang untuk proses, dan belah ketupat untuk keputusan yang jawabannya ya atau tidak. Panahnya menunjukkan langkah mana yang dikerjakan berikutnya.

![Algoritma memasak mie instan yang sama ditulis sebagai kalimat, pseudocode, dan flowchart](/images/blog/algoritma/tiga-notasi.png)

Coba perhatikan langkah 3 pada pseudocode. Dalam kalimat biasa, "tunggu sampai airnya mendidih" terlihat seperti satu langkah saja. Begitu ditulis sebagai pseudocode atau flowchart, langkah itu ternyata berisi pengecekan yang diulang: cek airnya, kalau belum mendidih tunggu sebentar, lalu cek lagi. Pola "cek, lalu ulangi kalau belum" ini akan kamu temui di hampir semua program yang kamu tulis nanti.

## Contoh lengkap: mencari angka terbesar

Sekarang kembali ke soal pembuka. Kalau ditulis sebagai langkah, logikanya kira-kira begini:

1. Anggap angka pertama sebagai yang terbesar sementara.
2. Cek satu per satu angka di daftar.
3. Kalau ketemu angka yang lebih besar, ganti "yang terbesar sementara" dengan angka itu.
4. Setelah semua angka dicek, angka yang tersimpan itulah jawabannya.

Dalam bentuk flowchart, keempat langkah itu menjadi dua keputusan. Keputusan pertama mengecek apakah masih ada angka yang belum diperiksa, sedangkan keputusan kedua membandingkan angka yang sedang diperiksa dengan yang terbesar sementara. Panah yang kembali ke atas itulah perulangannya.

![Flowchart mencari angka terbesar dengan simbol mulai, input, proses, keputusan, dan output](/images/blog/algoritma/flowchart-maksimum.png)

### Jalankan dulu dengan tangan

Sebelum menulis kode, biasakan menjalankan algoritmamu di kertas memakai angka contoh. Alat bantunya disebut tabel trace, yaitu tabel yang setiap barisnya mencatat satu putaran dan setiap kolomnya mencatat nilai variabel pada putaran itu. Kita pakai dua variabel: `n` untuk angka yang sedang dicek dan `maks` untuk angka terbesar sementara.

![Tabel trace pencarian angka terbesar pada daftar 3, 7, 2, 9, 4, putaran demi putaran](/images/blog/algoritma/tabel-trace.png)

Di kertas, tabelnya cukup ditulis seperti ini:

| Putaran | n | n > maks? | maks sesudahnya |
|---|---|---|---|
| awal | | | 3 |
| 1 | 3 | tidak | 3 |
| 2 | 7 | ya | 7 |
| 3 | 2 | tidak | 7 |
| 4 | 9 | ya | 9 |
| 5 | 4 | tidak | 9 |

Untuk lima angka, tabel ini memang terasa merepotkan. Tapi dengan tabel seperti ini kamu bisa menangkap kesalahan logika sebelum ada satu baris kode pun, dan nanti di bagian kesalahan umum kamu akan melihat bahwa tabel yang sama juga dipakai untuk melacak bug. Ada satu hal kecil yang terlihat di putaran pertama: angka 3 dibandingkan dengan dirinya sendiri. Hasilnya tidak salah, hanya ada satu perbandingan yang sebenarnya tidak perlu.

### Dari langkah ke kode Python

Setelah tabelnya cocok, menerjemahkannya ke Python tinggal memindahkan langkah satu per satu:

```python
def cari_maksimum(angka):
    maks = angka[0]          # langkah 1
    for n in angka:          # langkah 2
        if n > maks:         # langkah 3
            maks = n
    return maks              # langkah 4

print(cari_maksimum([3, 7, 2, 9, 4]))  # 9
```

Baris `maks = angka[0]` adalah langkah 1. Baris `for n in angka:` adalah langkah 2, dan di sini Python mengambil isi daftar satu per satu lalu menyimpannya di variabel `n`. Pasangan `if n > maks:` dan `maks = n` adalah langkah 3, sedangkan `return maks` adalah langkah 4. Perulangannya dimulai dari `angka[0]`, dan itu sebabnya putaran pertama di tabel membandingkan 3 dengan 3. Kalau ingin membuang perbandingan itu, tulis `for n in angka[1:]:` supaya perulangan mulai dari angka kedua.

Python sebenarnya sudah punya fungsi bawaan `max()`. Menulis versi sendiri tetap berguna karena pola "simpan nilai awal, lalu perbarui di dalam perulangan" akan kamu pakai lagi untuk banyak masalah lain yang tidak punya fungsi bawaan.

## Satu masalah, dua cara: mencari angka di daftar

Masalah yang sama sering bisa diselesaikan dengan lebih dari satu algoritma, dan pilihan yang tepat bergantung pada kondisi datanya. Contohnya, kita ingin tahu apakah angka 67 ada di daftar berikut. Daftarnya sudah urut dari kecil ke besar:

```text
3  8  12  17  21  25  30  34  41  48  52  60  67  73  85  91
```

Cara pertama disebut pencarian linear (*linear search*). Angka dicek dari kiri satu per satu sampai ketemu, atau sampai daftarnya habis. Cara ini selalu benar dan tidak peduli apakah daftarnya urut atau tidak. Karena 67 ada di urutan ke-13, dibutuhkan 13 kali pengecekan untuk menemukannya.

Cara kedua disebut pencarian biner (*binary search*), dan cara ini memanfaatkan fakta bahwa daftarnya sudah urut. Angka di tengah dicek lebih dulu. Kalau angka tengah itu lebih kecil dari yang dicari, separuh kiri pasti tidak berisi jawabannya sehingga bisa langsung dibuang. Kalau lebih besar, separuh kanan yang dibuang. Langkah yang sama diulang pada sisa daftarnya. Pada contoh ini, 67 ketemu setelah 4 kali pengecekan, yaitu 34, 60, 73, lalu 67.

![Pencarian linear mengecek 13 angka satu per satu, sedangkan pencarian biner hanya mengecek 4 angka di tengah sisa daftar](/images/blog/algoritma/linear-vs-biner.png)

Kedua cara itu dalam Python, masing-masing ikut menghitung berapa kali pengecekan dilakukan:

```python
def cari_linear(data, target):
    langkah = 0
    for i in range(len(data)):
        langkah += 1
        if data[i] == target:
            return i, langkah
    return -1, langkah

def cari_biner(data, target):
    kiri, kanan = 0, len(data) - 1
    langkah = 0
    while kiri <= kanan:
        tengah = (kiri + kanan) // 2
        langkah += 1
        if data[tengah] == target:
            return tengah, langkah
        elif data[tengah] < target:
            kiri = tengah + 1
        else:
            kanan = tengah - 1
    return -1, langkah

data = [3, 8, 12, 17, 21, 25, 30, 34, 41, 48, 52, 60, 67, 73, 85, 91]
print(cari_linear(data, 67))  # (12, 13)
print(cari_biner(data, 67))   # (12, 4)
```

Angka pertama di hasilnya adalah posisi 67 di daftar, yaitu 12, karena Python menghitung posisi mulai dari 0. Angka keduanya adalah jumlah pengecekan, 13 untuk cara linear dan 4 untuk cara biner. Kalau angka yang dicari tidak ada, keduanya mengembalikan -1.

Selisih 13 dan 4 pengecekan kelihatannya kecil, tapi coba bayangkan datanya bertambah banyak. Pada 1.000 data, pencarian linear bisa butuh sampai 1.000 pengecekan, sebab angka yang dicari mungkin ada di ujung atau malah tidak ada sama sekali. Pencarian biner membuang separuh data di setiap pengecekan, sehingga 1.000 data sudah habis dalam paling banyak 10 pengecekan, dan sejuta data dalam paling banyak 20. Hubungan antara banyaknya data dan banyaknya langkah ini punya notasi formal sendiri yang akan kamu pelajari belakangan. Untuk sekarang, cukup ingat bahwa pencarian biner punya syarat: datanya harus urut. Kalau daftarnya acak dan hanya dicari sekali, mengurutkannya lebih dulu bisa memakan waktu lebih lama daripada langsung mencari secara linear.

## Memecah masalah jadi bagian kecil

Kadang soalnya terasa terlalu besar untuk langsung ditulis langkahnya. Misalnya kamu diminta membuat program yang menghitung rata-rata nilai satu kelas, lalu menghitung berapa mahasiswa yang nilainya di atas rata-rata. Daripada memikirkan semuanya sekaligus, pecah soal itu menjadi bagian-bagian yang masing-masing cukup kecil untuk diselesaikan sendiri. Teknik ini biasa disebut dekomposisi.

![Pohon dekomposisi soal rata-rata nilai kelas menjadi lima bagian kecil beserta fungsi Python-nya](/images/blog/algoritma/dekomposisi.png)

Setelah dipecah, setiap bagian ternyata sudah pernah kita lihat polanya. Menjumlahkan nilai memakai pola yang sama dengan mencari angka terbesar: siapkan nilai awal, lalu perbarui di dalam perulangan. Menghitung yang di atas rata-rata juga begitu, hanya saja yang diperbarui adalah penghitungnya.

```python
def jumlahkan(nilai):
    total = 0
    for x in nilai:
        total += x
    return total

def rata_rata(nilai):
    return jumlahkan(nilai) / len(nilai)

def hitung_di_atas(nilai, batas):
    banyak = 0
    for x in nilai:
        if x > batas:
            banyak += 1
    return banyak

nilai_kelas = [78, 85, 62, 90, 71]
rata = rata_rata(nilai_kelas)
print(rata)                               # 77.2
print(hitung_di_atas(nilai_kelas, rata))  # 3
```

Jumlah kelima nilai itu 386, dibagi 5 menjadi 77,2, dan nilai yang lebih besar dari 77,2 ada tiga, yaitu 78, 85, dan 90. Keuntungan memecah soal seperti ini, tiap fungsi bisa kamu uji sendiri-sendiri. Kalau hasil akhirnya salah, kamu cukup mengecek fungsi mana yang keluarannya tidak sesuai, tanpa harus membongkar seluruh program. Pemecahan ini juga memunculkan pertanyaan yang tadinya tidak terpikir. Coba panggil `rata_rata([])`. Program akan berhenti dengan `ZeroDivisionError` karena tidak ada angka yang bisa dibagi, dan kamu perlu memutuskan sendiri apa yang seharusnya terjadi kalau kelasnya kosong.

## Kesalahan yang sering muncul dan cara melacaknya

Ada beberapa kesalahan yang hampir pasti kamu alami di semester pertama. Mengenali bentuknya lebih awal akan menghemat banyak waktu.

Yang pertama adalah *off-by-one*, yaitu perulangan yang kelebihan atau kekurangan satu putaran. Contohnya kode berikut, yang kelihatan benar tapi tidak pernah mengecek angka terakhir:

```python
def cari_maksimum_salah(angka):
    maks = angka[0]
    for i in range(len(angka) - 1):
        if angka[i] > maks:
            maks = angka[i]
    return maks

print(cari_maksimum_salah([3, 7, 2, 4, 9]))  # 7, padahal jawabannya 9
```

`range(len(angka) - 1)` menghasilkan 0 sampai 3, sehingga posisi 4 tempat angka 9 berada tidak pernah dicek. Bug semacam ini sering lolos karena hasilnya tetap benar selama angka terbesar tidak berada di ujung daftar, jadi saat menguji sengaja taruh jawabannya di posisi pertama dan posisi terakhir.

Yang kedua adalah nilai awal yang lupa ditulis atau salah dipilih. Kalau baris `maks = angka[0]` dihapus, Python akan berhenti dengan `UnboundLocalError`, karena `maks` dipakai sebelum punya nilai. Kesalahan ini masih mudah ketahuan karena programnya langsung berhenti, sedangkan nilai awal yang salah jauh lebih licin:

```python
def cari_maksimum_nol(angka):
    maks = 0
    for n in angka:
        if n > maks:
            maks = n
    return maks

print(cari_maksimum_nol([-5, -2, -8]))  # 0, padahal jawabannya -2
```

Untuk daftar berisi angka positif, fungsi ini selalu benar. Begitu semua angkanya negatif, jawabannya 0, padahal angka 0 tidak ada di daftar. Itu sebabnya nilai awal diambil dari isi daftar itu sendiri.

Yang ketiga adalah perulangan yang tidak pernah berhenti. Biasanya ini terjadi pada `while` yang syaratnya tidak pernah menjadi salah:

```python
angka = [3, 7, 2]
i = 0
while i < len(angka):
    print(angka[i])
    # lupa menulis i += 1, jadi i selamanya 0
```

Program ini mencetak 3 terus-menerus sampai kamu menghentikannya dengan Ctrl+C. Ini juga melanggar syarat keempat algoritma tadi, yaitu harus berhenti. Setiap kali menulis `while`, tanyakan pada dirimu sendiri: variabel mana yang berubah di setiap putaran, dan apakah perubahannya pasti membuat syaratnya suatu saat bernilai salah?

Untuk ketiga kesalahan itu, cara melacaknya sama, yaitu melihat nilai variabelnya, dan cara yang paling sederhana adalah menyisipkan `print` di dalam perulangan.

```python
def cari_maksimum(angka):
    maks = angka[0]
    for n in angka:
        if n > maks:
            maks = n
        print("n =", n, "| maks =", maks)
    return maks

cari_maksimum([3, 7, 2, 9, 4])
```

Keluarannya:

```text
n = 3 | maks = 3
n = 7 | maks = 7
n = 2 | maks = 7
n = 9 | maks = 9
n = 4 | maks = 9
```

Keluaran itu sama persis dengan tabel trace yang tadi kamu buat di kertas. Kalau ada baris yang berbeda dari tabelmu, di baris itulah logikanya mulai salah. Setelah bug-nya ketemu, hapus lagi `print`-nya.

## Latihan untuk dicoba

Ubah fungsi `cari_maksimum` supaya mengembalikan angka terbesar kedua. Untuk daftar `[3, 7, 2, 9, 4]`, jawabannya 7. Jangan langsung buka editor, tapi tulis langkahnya dulu dalam kalimat biasa, buat tabel trace untuk daftar itu dengan dua variabel (terbesar dan terbesar kedua), baru setelah tabelnya cocok terjemahkan ke Python. Kalau sudah jalan, coba dengan `[5, 5, 3]` dan putuskan sendiri apakah jawabannya seharusnya 5 atau 3. Keputusan itu bagian dari merancang algoritma, jadi tulis juga alasanmu sebagai komentar di kodenya.

Saya sendiri masih sering menemukan cara yang lebih rapi untuk masalah yang dulu saya kira sudah selesai. Jadi kalau langkahmu masih panjang dan agak berantakan, itu wajar.',
    "summary" = 'Penjelasan algoritma dari nol buat mahasiswa baru: apa saja syaratnya, cara menulisnya dalam kalimat, pseudocode, dan flowchart, tabel trace untuk mencari angka terbesar, pencarian linear dan biner, sampai kesalahan pemula yang paling sering muncul. Semua contohnya kode Python yang bisa langsung dijalankan.',
    "metaDescription" = 'Belajar algoritma dari nol: contoh mie instan, pseudocode, flowchart, tabel trace, pencarian linear dan biner, dekomposisi, dan kode Python untuk pemula.',
    "updatedAt" = CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE "slug" = 'belajar-algoritma-dan-pemrograman-dari-nol'
  AND RTRIM(REPLACE("content", char(13), ''), char(10) || char(32)) = 'Waktu pertama kali diajar algoritma, saya pribadi sempat mikir ini pelajaran yang paling "hafalan" — ternyata salah besar. Algoritma itu justru soal cara mikir yang runtut, bukan soal ngafalin sintaks bahasa pemrograman tertentu.

## Algoritma itu sebenarnya apa sih?

Coba bayangin kamu lagi ngajarin adik kamu bikin mie instan. Kamu nggak langsung bilang "ya udah masak aja," tapi kamu kasih langkah: rebus air, masukkan mie, tunggu 3 menit, tiriskan, campur bumbu. Nah, itu algoritma — urutan langkah yang jelas buat menyelesaikan suatu masalah.

Di dunia komputer, bedanya cuma satu: komputer itu bodoh banget kalau soal asumsi. Dia nggak bisa "ya paham lah maksudnya" kayak manusia. Semua langkah harus eksplisit, nggak boleh ada yang bolong.

## Kenapa banyak yang struggle di awal?

Dari pengalaman ngajar beberapa semester, kesalahan paling umum mahasiswa baru itu bukan di logika, tapi di kebiasaan loncat-loncat mikir. Mereka udah kebayang hasil akhirnya, tapi lupa nulis langkah kecil-kecil yang bikin komputer ngerti caranya sampai ke situ.

Makanya sebelum buka editor kode, saya selalu saranin: tulis dulu langkahnya pakai bahasa manusia atau pseudocode. Baru setelah itu terjemahkan ke bahasa pemrograman.

## Contoh kecil: cari nilai terbesar

Misalnya kamu dikasih daftar angka, terus disuruh cari yang paling besar. Kalau ditulis manual, logikanya kira-kira begini:

1. Anggap angka pertama sebagai yang terbesar sementara
2. Cek satu-satu angka berikutnya
3. Kalau ketemu yang lebih besar, update "yang terbesar sementara" itu
4. Setelah semua angka dicek, itulah jawabannya

Diterjemahkan ke Python, jadinya kira-kira begini:

```python
def cari_maksimum(angka):
    maks = angka[0]
    for n in angka:
        if n > maks:
            maks = n
    return maks

print(cari_maksimum([3, 7, 2, 9, 4]))  # -> 9
```

Kelihatan sederhana ya? Tapi coba perhatiin, kode di atas itu literally terjemahan langsung dari 4 langkah yang saya tulis sebelumnya. Nggak ada trik ajaib. Ini yang sering nggak disadari pemula — algoritma yang bagus itu nggak harus rumit, yang penting jelas dan benar dulu.

## Beberapa hal yang saya sering saranin ke mahasiswa

- Jangan buru-buru ngoding. Tulis dulu logikanya di kertas atau komentar
- Coba "jalanin" algoritmamu manual pakai angka contoh, sebelum ditulis jadi kode
- Kalau stuck, coba pecah masalah jadi bagian yang lebih kecil
- Wajar kalau kode pertama kamu jelek — yang penting jalan dulu, rapiin belakangan
- Baca kode orang lain juga bagian dari belajar, bukan cuma nulis kode sendiri

## Penutup

Algoritma dan pemrograman itu skill yang kebentuk dari jam terbang, bukan dari sekali baca teori terus langsung jago. Saya sendiri masih suka nemu cara yang lebih elegan buat masalah yang dulu saya pikir udah "selesai" solusinya. Jadi kalau kamu masih ngerasa lambat atau sering stuck, itu normal — nikmatin aja prosesnya.';
