Saat kita bilang sebuah algoritma enkripsi "aman" atau "mudah dibobol", pertanyaan lanjutannya hampir selalu sama: *aman terhadap penyerang yang punya akses sejauh apa?* Di kriptografi, kita tidak cukup cuma menyebut "ada penyadap". Penyerang dibedakan menurut informasi dan kemampuan yang ia miliki.

Tiga model ancaman paling dasar yang wajib dipahami sebelum masuk ke enkripsi modern adalah **Ciphertext-Only Attack (COA)**, **Known-Plaintext Attack (KPA)**, dan **Chosen-Plaintext Attack (CPA)**. Perbedaan ketiganya bukan terletak pada algoritma enkripsinya, melainkan seberapa besar akses yang berhasil didapat penyerang — yang di buku jaringan biasa kita panggil **Trudy**.

## 1. Ciphertext-Only Attack (COA)

Ini skenario dengan informasi paling minim bagi penyerang. Trudy cuma berhasil menyadap ciphertext yang lewat di jaringan publik. Ia tidak tahu isi pesan aslinya, tidak punya contoh pasangan pesan lama, dan tidak bisa menyuruh sistem mengenkripsi teks pilihannya.

Di contoh simulator, Alice mengirim pesan `KRIPTO DASAR` yang dienkripsi dengan Caesar Cipher (`k = 3`) menjadi `NULSWR GDVDU`. Karena Trudy hanya memegang ciphertext itu, pilihannya adalah mencoba semua kemungkinan kunci satu per satu lalu melihat kandidat mana yang membentuk kalimat masuk akal.

Pada Caesar Cipher, cara ini berhasil dengan mudah karena ruang kuncinya cuma 26 kemungkinan (geser 0 sampai 25). Namun kalau algoritmanya AES-128 dengan 2¹²⁸ kemungkinan kunci, mencoba satu per satu sudah tidak masuk akal secara komputasi.

## 2. Known-Plaintext Attack (KPA)

Sekarang posisinya sedikit lebih menguntungkan bagi Trudy. Selain menyadap ciphertext target, ia juga mengetahui **minimal satu pasangan plaintext dan ciphertext lama** yang dibuat dengan kunci yang sama. Pasangan ini bukan ia pilih sendiri — bisa saja didapat dari format header file standar, salam pembuka email yang selalu sama, atau dokumen lama yang sempat bocor.

Misalnya Trudy tahu bahwa kata `HALO` pernah dienkripsi menjadi `KDOR` memakai kunci yang sama. Tidak perlu lagi menguji 26 kunci satu per satu. Cukup hitung selisih posisi huruf `H` (7) ke `K` (10):

```text
(10 − 7) mod 26 = 3
```

Dicek pada huruf berikutnya (`A` ke `D`), selisihnya tetap 3. Kunci langsung ketemu, dan ciphertext target `NULSWR GDVDU` bisa langsung digeser balik 3 huruf menjadi `KRIPTO DASAR`.

## 3. Chosen-Plaintext Attack (CPA)

Ini tingkat akses yang lebih kuat lagi. Di model CPA, Trudy bisa **memilih plaintext uji sesukanya** lalu memasukkannya ke sistem yang bertindak seperti *encryption oracle*. Oracle ini tidak membocorkan kunci rahasianya, tetapi ia mau mengembalikan ciphertext untuk input yang dikirim Trudy.

Sekilas terdengar seperti skenario buatan, padahal cukup sering terjadi di dunia nyata — misalnya ketika penyerang bisa mengirim pesan tertentu ke sistem lalu mengamati paket terenkripsi yang keluar, atau saat sistem memakai kunci yang sama untuk mengenkripsi input dari pengguna.

Di contoh Caesar, Trudy cukup memilih input sederhana seperti `ABC`, mengirimnya ke oracle, lalu menerima `DEF`. Dari satu percobaan itu saja pola pergeseran `+3` langsung terbaca tanpa perlu menebak apa pun.

## Kenapa Pembagian Ini Penting?

Urutan dari akses penyerang paling lemah ke paling kuat adalah **COA → KPA → CPA**. Sebuah cipher yang bobol di COA otomatis tidak layak pakai. Sebaliknya, algoritma modern seperti **AES** (ketika dipakai dengan mode yang tepat, misalnya CBC dengan IV acak atau AES-GCM dengan nonce unik) dirancang supaya **tetap aman bahkan terhadap CPA**. Artinya, meskipun Trudy bisa meminta sistem mengenkripsi jutaan plaintext pilihannya sendiri, ia tetap tidak bisa menyimpulkan kunci rahasianya maupun menebak isi ciphertext target milik Alice.

## Coba sendiri

Di simulator berikut, kamu bisa membandingkan alur COA, KPA, dan CPA langkah demi langkah. Pada tab **COA**, geser slider kunci tebakan dari 0 sampai 25 untuk mencari kalimat yang masuk akal. Pada tab **KPA**, lihat bagaimana satu pasangan lama langsung membongkar kunci. Pada tab **CPA**, ketik sendiri plaintext uji untuk dikirim ke oracle, lalu uji pemahamanmu lewat **Tab 04 · Kuis** (6 soal).

/labs/serangan-kriptografi

## Hal yang disederhanakan

Simulator memakai Caesar Cipher semata-mata agar perhitungan pergeseran huruf terlihat jelas tanpa rumus rumit. Selain COA, KPA, dan CPA, di kriptografi lanjutan masih ada model yang lebih kuat lagi seperti **Chosen-Ciphertext Attack (CCA)**, di mana penyerang bisa mengirimkan ciphertext hasil modifikasi untuk diamati respons dekripsinya (misalnya pada serangan *padding oracle*).
