Kalau baru masuk materi kriptografi, hampir semua buku mulai dari cipher klasik. Banyak mahasiswa sempat bertanya, "buat apa belajar Caesar atau Playfair kalau sekarang sudah ada AES?" Jawabannya sederhana: di cipher klasik kita bisa melihat langsung ide dasar penyandian — substitusi, pengacakan pola frekuensi, dan pemrosesan per blok — pakai kertas dan pensil, tanpa tenggelam dulu di operasi bit atau matriks Galois.

Di catatan ini kita bedah empat keluarga cipher substitusi klasik yang paling sering keluar di kelas: **Monoalphabetic (Caesar)**, **Homophonic**, **Polyalphabetic (Vigenère)**, dan **Polygram (Playfair)**.

## 1. Monoalphabetic: Caesar Cipher

Bentuk paling tua dan paling mudah diikuti adalah menggeser setiap huruf sejauh `k` posisi pada alfabet A–Z (modulo 26). Dengan kunci `k = 3`, kata `HELLO` berubah menjadi `KHOOR`: `H` geser ke `K`, `E` ke `H`, `L` ke `O`, dan `O` ke `R`.

Masalahnya langsung kelihatan pada dua huruf `L` di kata `HELLO`. Keduanya berubah menjadi huruf yang sama persis, yaitu `O`. Sifat **satu huruf plaintext selalu menghasilkan satu huruf ciphertext yang sama** ini membuat pola frekuensi bahasa asli tetap utuh. Dalam bahasa Inggris, huruf `E`, `T`, dan `A` muncul jauh lebih sering dibanding `Q` atau `Z`. Cukup hitung huruf yang paling sering muncul di ciphertext, tebakan kunci biasanya langsung mengerucut.

## 2. Homophonic Substitution: Memecah Pola Frekuensi

Untuk menutup kelemahan analisis frekuensi tadi, cipher homofonik memberi **lebih dari satu simbol pengganti** untuk huruf yang sering muncul. Huruf seperti `E`, `T`, `A`, `O`, atau `L` punya beberapa pilihan kode (di simulator di bawah, setiap simbol berupa pasangan dua huruf unik A–Z).

Hasilnya, dua huruf `L` yang bersebelahan pada kata `HELLO` tidak lagi memakai simbol yang sama. Kemunculan pertama mengambil pilihan pertama di tabel, kemunculan berikutnya memakai pilihan lain. Distribusi frekuensi di ciphertext jadi jauh lebih rata, sehingga menebak huruf hanya dari hitungan kemunculan tidak lagi semudah di Caesar.

## 3. Polyalphabetic: Vigenère Cipher

Alih-alih satu angka geser tetap, Vigenère memakai **kata kunci** yang diulang sepanjang pesan. Misalnya pesan `HELLO` disandi dengan kata kunci `KEY`. Kata kunci itu dipanjangkan menjadi `KEYKE`, lalu tiap huruf digeser sesuai nilai huruf kunci di posisinya (`K=10`, `E=4`, `Y=24`).

Hasilnya `HELLO` berubah menjadi `RIJVS`. Perhatikan lagi dua huruf `L` di posisi ke-3 dan ke-4: yang pertama digeser dengan `Y` sehingga jadi `J`, sedangkan yang kedua digeser dengan `K` sehingga jadi `V`. Huruf plaintext yang sama tidak lagi selalu menghasilkan ciphertext yang sama. Meski jauh lebih rapi daripada Caesar, kata kunci yang pendek dan berulang tetap meninggalkan pola periodik yang bisa dianalisis (misalnya lewat metode Kasiski).

## 4. Polygram: Playfair Cipher

Tiga metode sebelumnya bekerja satu huruf demi satu huruf. Playfair melompat satu tahap lebih maju dengan menyandi **pasangan dua huruf (digram)** sekaligus menggunakan matriks 5×5 yang dibangun dari kata kunci (di contoh simulator, kuncinya `MONARCHY`).

Karena alfabet punya 26 huruf sementara matriks 5×5 hanya berisi 25 sel, huruf `I` dan `J` digabung ke dalam satu sel (`J` diperlakukan sebagai `I`). Sebelum dienkripsi, pesan dipecah per dua huruf. Kalau ada dua huruf kembar dalam satu pasangan — seperti `LL` pada `HELLO` — atau panjang pesan ganjil di akhir, disisipkan huruf filler `X` (atau `Q` bila huruf kembarnya adalah `X`).

Setelah pasangan terbentuk, tiap digram mengikuti tiga aturan posisi di matriks:

- **Baris sama**: kedua huruf digeser satu kolom ke kanan (saat dekripsi geser ke kiri), melingkar balik ke ujung lain jika melewati batas.
- **Kolom sama**: kedua huruf digeser satu baris ke bawah (saat dekripsi geser ke atas).
- **Baris dan kolom berbeda**: bayangkan keduanya sebagai sudut persegi panjang, lalu masing-masing tetap di barisnya tetapi mengambil kolom milik pasangannya.

Detail kecil yang sering bikin mahasiswa bingung saat praktikum: saat Playfair didekripsi, huruf filler `X` tidak otomatis terhapus karena algoritma tidak bisa menebak apakah `X` itu sisipan atau memang huruf asli dari pesan.

## Coba sendiri

Di simulator di bawah, kamu bisa menjalankan animasi enkripsi maupun dekripsi langkah demi langkah untuk keempat metode tadi, mengganti pesan dan kata kunci sendiri, lalu membalikkan hasil ciphertext untuk diuji dekripsinya. Setelah mencoba semua tab, buka tab **05 · Kuis** yang berisi 12 soal pilihan ganda untuk mengecek pemahamanmu.

/labs/cipher-klasik

Urutan latihan yang enak dicoba: masukkan `HELLO` di tab Caesar lalu pindah ke Vigenère dan lihat nasib dua huruf `L`-nya. Lanjut ke tab Playfair, perhatikan bagaimana `LL` dipecah dengan filler `X` dan bagaimana kotak biru (input) serta hijau (hasil) berpindah di matriks 5×5.

## Hal yang disederhanakan

Keempat metode di atas adalah cipher klasik untuk belajar konsep dasar substitusi, bukan untuk melindungi data sungguhan. Pada tab Homophonic, pemilihan simbol dibuat bergilir supaya mudah ditelusuri saat belajar, padahal implementasi aslinya memilih secara acak. Untuk kebutuhan produksi saat ini, gunakan enkripsi modern terautentikasi seperti **AES-GCM** atau **ChaCha20-Poly1305**.
