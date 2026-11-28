-- Publish 8 Network Security & Cryptography Interactive Lab Blog Posts
INSERT INTO "Category" ("id","name","slug","createdAt","updatedAt")
SELECT 'clabcatkeamananjaringan00', 'Keamanan Jaringan', 'keamanan-jaringan', CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Category" WHERE "slug" = 'keamanan-jaringan');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagseckeamananjaringa', 'Keamanan Jaringan', 'keamanan-jaringan', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'keamanan-jaringan');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsecjaringankompute', 'jaringan komputer', 'jaringan-komputer', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'jaringan-komputer');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagseckriptografi', 'Kriptografi', 'kriptografi', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'kriptografi');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagseccaesarcipher', 'Caesar Cipher', 'caesar-cipher', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'caesar-cipher');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsecvigenere', 'Vigenère', 'vigenere', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'vigenere');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsecplayfair', 'Playfair', 'playfair', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'playfair');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagseckriptanalisis', 'Kriptanalisis', 'kriptanalisis', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'kriptanalisis');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsecaes', 'AES', 'aes', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'aes');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsecrc4', 'RC4', 'rc4', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'rc4');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsecaesgcm', 'AES-GCM', 'aes-gcm', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'aes-gcm');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsecdiffiehellman', 'Diffie-Hellman', 'diffie-hellman', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'diffie-hellman');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsecrsa', 'RSA', 'rsa', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'rsa');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsecsha256', 'SHA-256', 'sha-256', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'sha-256');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsechmac', 'HMAC', 'hmac', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'hmac');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsecdigitalsignatur', 'Digital Signature', 'digital-signature', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'digital-signature');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsecpki', 'PKI', 'pki', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'pki');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsecautentikasi', 'Autentikasi', 'autentikasi', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'autentikasi');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsecnonce', 'Nonce', 'nonce', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'nonce');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsectls', 'TLS 1.3', 'tls', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'tls');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsecipsec', 'IPsec', 'ipsec', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'ipsec');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsecvpn', 'VPN', 'vpn', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'vpn');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsecwpa3', 'WPA3', 'wpa3', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'wpa3');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsecfirewall', 'Firewall', 'firewall', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'firewall');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsecidsips', 'IDS/IPS', 'ids-ips', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'ids-ips');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsecdmz', 'DMZ', 'dmz', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'dmz');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsecsynflood', 'SYN Flood', 'syn-flood', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'syn-flood');

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabsec01cipherklasik0000', 'cipher-klasik-caesar-homophonic-vigenere-playfair', 'Cipher Klasik: Caesar, Homophonic, Vigenère, dan Playfair Matriks 5×5', 'Membedah empat metode substitusi klasik dari pergeseran tetap Caesar sampai digram Playfair 5×5, lengkap dengan simulasi enkripsi, dekripsi, dan kuis 12 soal.', 'Kalau baru masuk materi kriptografi, hampir semua buku mulai dari cipher klasik. Banyak mahasiswa sempat bertanya, "buat apa belajar Caesar atau Playfair kalau sekarang sudah ada AES?" Jawabannya sederhana: di cipher klasik kita bisa melihat langsung ide dasar penyandian — substitusi, pengacakan pola frekuensi, dan pemrosesan per blok — pakai kertas dan pensil, tanpa tenggelam dulu di operasi bit atau matriks Galois.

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

Keempat metode di atas adalah cipher klasik untuk belajar konsep dasar substitusi, bukan untuk melindungi data sungguhan. Pada tab Homophonic, pemilihan simbol dibuat bergilir supaya mudah ditelusuri saat belajar, padahal implementasi aslinya memilih secara acak. Untuk kebutuhan produksi saat ini, gunakan enkripsi modern terautentikasi seperti **AES-GCM** atau **ChaCha20-Poly1305**.', '/images/blog/cipher-klasik/cover.png', NULL, 'Penjelasan dan simulasi interaktif cipher klasik: Monoalphabetic (Caesar), Homophonic, Polyalphabetic (Vigenère), dan Polygram (Playfair 5×5).', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 1000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 1000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 1000, '[{"title": "Cryptography and Network Security: Principles and Practice (8th ed.)", "authors": "Stallings, W.", "year": "2020", "url": "https://www.pearson.com/en-us/subject-catalog/p/cryptography-and-network-security-principles-and-practice/P200000003326"}, {"title": "Computer Networking: A Top-Down Approach (8th ed.), Chapter 8", "authors": "Kurose, J. F. dan Ross, K. W.", "year": "2021", "url": "https://gaia.cs.umass.edu/kurose_ross/index.php"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'cipher-klasik-caesar-homophonic-vigenere-playfair');
INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'cipher-klasik-caesar-homophonic-vigenere-playfair' AND c."slug" IN ('keamanan-jaringan')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");
INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'cipher-klasik-caesar-homophonic-vigenere-playfair' AND t."slug" IN ('keamanan-jaringan','kriptografi','caesar-cipher','vigenere','playfair')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id" AND "B" = t."id");
INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrev01cipherklasik0000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000
FROM "Post" p WHERE p."slug" = 'cipher-klasik-caesar-homophonic-vigenere-playfair'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabsec02serangankripto00', 'model-serangan-kriptografi-coa-kpa-cpa', 'Model Serangan Kriptografi: Memahami Beda COA, KPA, dan CPA', 'Kenapa kekuatan cipher diukur dari akses penyerang? Perbandingan Ciphertext-Only, Known-Plaintext, dan Chosen-Plaintext Attack lewat simulasi interaktif.', 'Saat kita bilang sebuah algoritma enkripsi "aman" atau "mudah dibobol", pertanyaan lanjutannya hampir selalu sama: *aman terhadap penyerang yang punya akses sejauh apa?* Di kriptografi, kita tidak cukup cuma menyebut "ada penyadap". Penyerang dibedakan menurut informasi dan kemampuan yang ia miliki.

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

Simulator memakai Caesar Cipher semata-mata agar perhitungan pergeseran huruf terlihat jelas tanpa rumus rumit. Selain COA, KPA, dan CPA, di kriptografi lanjutan masih ada model yang lebih kuat lagi seperti **Chosen-Ciphertext Attack (CCA)**, di mana penyerang bisa mengirimkan ciphertext hasil modifikasi untuk diamati respons dekripsinya (misalnya pada serangan *padding oracle*).', '/images/blog/serangan-kriptografi/cover.png', NULL, 'Perbandingan model ancaman kriptografi COA, KPA, dan CPA lengkap dengan simulasi langkah demi langkah, encryption oracle, dan kuis pemahaman.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 2000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 2000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 2000, '[{"title": "Introduction to Modern Cryptography (3rd ed.)", "authors": "Katz, J. dan Lindell, Y.", "year": "2020", "url": "https://www.cs.umd.edu/~jkatz/imc.html"}, {"title": "Computer Networking: A Top-Down Approach (8th ed.), Chapter 8", "authors": "Kurose, J. F. dan Ross, K. W.", "year": "2021", "url": "https://gaia.cs.umass.edu/kurose_ross/index.php"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'model-serangan-kriptografi-coa-kpa-cpa');
INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'model-serangan-kriptografi-coa-kpa-cpa' AND c."slug" IN ('keamanan-jaringan')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");
INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'model-serangan-kriptografi-coa-kpa-cpa' AND t."slug" IN ('keamanan-jaringan','kriptografi','kriptanalisis')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id" AND "B" = t."id");
INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrev02serangankripto00', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000
FROM "Post" p WHERE p."slug" = 'model-serangan-kriptografi-coa-kpa-cpa'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabsec03streamblock00000', 'stream-block-cipher-rc4-aes-ecb-cbc-ctr-gcm', 'Stream & Block Cipher: Cara Kerja RC4, Ronde AES, hingga ECB, CBC, CTR, dan GCM', 'Menelusuri KSA/PRGA pada RC4, matriks state 4×4 pada AES-128/192/256, serta perbedaan mode operasi ECB, CBC, CTR, dan autentikasi AEAD di AES-GCM.', 'Di enkripsi simetris, pengirim dan penerima memakai kunci rahasia yang sama. Kalau dibuka isinya, algoritma simetris terbagi menjadi dua pendekatan besar: **stream cipher** yang memproses data byte demi byte, dan **block cipher** yang memotong data menjadi blok berukuran tetap sebelum diolah lewat beberapa ronde transformasi.

Di kuliah keamanan jaringan, mahasiswa biasanya cepat paham definisi dua istilah itu, tetapi mulai bingung saat ditanya detailnya: *bagaimana keystream RC4 terbentuk, kenapa ukuran blok AES selalu 128 bit walau namanya AES-256, dan kenapa mode ECB berbahaya padahal sama-sama pakai AES?* Tulisan ini merangkum ketiganya langsung mengikuti simulasi interaktif di bawah.

## 1. Stream Cipher: RC4 (KSA, PRGA, dan XOR)

RC4 bekerja seperti generator deret angka semu yang diarahkan oleh kunci. Alurnya dibagi dua tahap:

1. **KSA (Key Scheduling Algorithm)**: menyiapkan array permutasi `S` berisi angka `0` sampai `255`, lalu mengacaknya sebanyak 256 iterasi berdasarkan byte kunci.
2. **PRGA (Pseudo-Random Generation Algorithm)**: untuk setiap byte pesan yang masuk, PRGA memperbarui indeks `i` dan `j`, menukar `S[i]` dengan `S[j]`, lalu mengeluarkan satu byte *keystream* `Z`.

Byte plaintext kemudian cukup di-XOR dengan `Z` untuk menghasilkan ciphertext. Karena sifat XOR dapat dibalik (`(P ⊕ Z) ⊕ Z = P`), proses dekripsi tinggal mengulang operasi XOR yang sama persis dengan keystream yang identik.

Catatan penting: **RC4 sudah dinyatakan tidak aman** dan dilarang di protokol modern (TLS 1.3 sudah membuangnya) karena keystream awalnya memiliki bias statistik. Kita mempelajarinya di kelas murni karena strukturnya sangat ringkas untuk melihat cara kerja stream cipher. Untuk stream cipher modern, dunia nyata memakai **ChaCha20**.

## 2. Block Cipher: Anatomi AES (128 / 192 / 256)

Satu jebakan klasik di ujian: mahasiswa sering mengira AES-256 memakai ukuran blok 256 bit. Salah. **Semua varian AES selalu memakai blok 128 bit (16 byte).** Angka 128, 192, atau 256 merujuk pada **panjang kunci**, yang menentukan jumlah rondenya: 10 ronde untuk AES-128, 12 ronde untuk AES-192, dan 14 ronde untuk AES-256.

Sebelum masuk ronde, 16 byte input disusun menjadi matriks *state* 4×4. Bagian yang sering keliru saat menghitung manual: **matriks state AES diisi per kolom (column-major)**, bukan per baris. Byte 0–3 masuk ke kolom pertama, byte 4–7 ke kolom kedua, dan seterusnya.

Setelah **Key Expansion** memperluas kunci utama menjadi sekumpulan *round key* dan melakukan `AddRoundKey` awal, setiap ronde utama menjalankan empat langkah berurutan:

- **SubBytes**: mengganti setiap byte lewat tabel substitusi non-linear (S-box).
- **ShiftRows**: baris 0 tetap, baris 1, 2, dan 3 digeser melingkar ke kiri sebanyak 1, 2, dan 3 byte.
- **MixColumns**: mengaduk tiap kolom dengan perkalian matriks di medan berhingga `GF(2⁸)` (polinomial `0x11B`).
- **AddRoundKey**: meng-XOR state dengan *round key* ronde tersebut.

Khusus ronde terakhir, **MixColumns tidak dijalankan** supaya proses dekripsi (*inverse cipher*) bisa disusun simetris.

## 3. Mode Operasi: ECB, CBC, CTR, dan GCM

AES sendiri baru bisa mengenkripsi satu blok 16 byte. Untuk pesan yang lebih panjang, kita perlu **mode operasi**, dan pilihan mode inilah yang sering menentukan aman tidaknya sebuah sistem.

- **ECB (Electronic Codebook)**: tiap blok masuk ke AES secara mandiri. Cepat dan bisa paralel, tetapi **berbahaya** karena dua blok plaintext yang identik akan menghasilkan dua blok ciphertext yang persis sama. Pola gambar atau struktur data berulang tetap kelihatan jelas.
- **CBC (Cipher Block Chaining)**: sebelum dienkripsi, tiap blok plaintext `Pᵢ` di-XOR dulu dengan ciphertext blok sebelumnya `Cᵢ₋₁` (blok pertama memakai **IV / Initialization Vector**). Pola blok identik langsung hilang, tetapi enkripsinya harus antre berurutan, butuh padding (seperti PKCS#7), dan belum punya pengecekan integritas bawaan.
- **CTR (Counter Mode)**: mengubah block cipher menjadi mirip stream cipher. Yang masuk ke AES bukan plaintext, melainkan nilai **counter** unik untuk membentuk keystream `Zᵢ`, lalu di-XOR dengan pesan. Enkripsi dan dekripsi memakai fungsi enkripsi AES yang sama, tanpa padding, dan semua blok bisa diproses paralel. Syarat mutlaknya: pasangan nonce/counter tidak boleh pernah dipakai ulang dengan kunci yang sama.
- **GCM (Galois/Counter Mode)**: standar modern berjenis **AEAD** (*Authenticated Encryption with Associated Data*). Jalur pertama memakai CTR untuk kerahasiaan, sementara jalur kedua memakai **GHASH** untuk menghasilkan *authentication tag* atas ciphertext sekaligus header tambahan (**AAD**) yang tidak dienkripsi tapi tidak boleh diubah. Saat dekripsi, kalau tag tidak cocok, sistem **wajib menolak** dan tidak boleh mengeluarkan plaintext ke aplikasi.

## Coba sendiri

Di simulator berikut, kamu bisa menelusuri empat tab sekaligus: iterasi KSA & PRGA pada **RC4**, perubahan matriks 4×4 di setiap ronde **AES-128/192/256**, animasi alur blok **ECB / CBC / CTR / GCM** (termasuk checkbox simulasi tag GCM salah saat dekripsi), serta **Tab 04 · Kuis** berisi 18 soal.

/labs/stream-block-cipher

## Hal yang disederhanakan

Implementasi RC4 dan AES di simulator ditulis dalam JavaScript murni agar setiap langkah KSA, S-box, dan ronde AES bisa dihentikan dan diamati. Jangan menyalin kode edukasi seperti ini ke aplikasi produksi karena belum dilengkapi perlindungan *constant-time* terhadap serangan *side-channel*; selalu gunakan pustaka kriptografi standar yang sudah diaudit (seperti Web Crypto API, OpenSSL, atau libsodium).', '/images/blog/stream-block-cipher/cover.png', NULL, 'Panduan visual enkripsi simetris: RC4 stream cipher, ronde AES (SubBytes, ShiftRows, MixColumns, AddRoundKey), dan mode operasi ECB, CBC, CTR, GCM.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 3000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 3000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 3000, '[{"title": "FIPS PUB 197: Advanced Encryption Standard (AES)", "authors": "NIST", "year": "2023", "url": "https://csrc.nist.gov/pubs/fips/197/upd1/final"}, {"title": "NIST SP 800-38D: Recommendation for Block Cipher Modes of Operation: Galois/Counter Mode (GCM)", "authors": "Dworkin, M.", "year": "2007", "url": "https://csrc.nist.gov/pubs/sp/800/38/d/final"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'stream-block-cipher-rc4-aes-ecb-cbc-ctr-gcm');
INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'stream-block-cipher-rc4-aes-ecb-cbc-ctr-gcm' AND c."slug" IN ('keamanan-jaringan')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");
INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'stream-block-cipher-rc4-aes-ecb-cbc-ctr-gcm' AND t."slug" IN ('keamanan-jaringan','kriptografi','aes','rc4','aes-gcm')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id" AND "B" = t."id");
INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrev03streamblock00000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000
FROM "Post" p WHERE p."slug" = 'stream-block-cipher-rc4-aes-ecb-cbc-ctr-gcm'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabsec04dhrsa00000000000', 'kriptografi-kunci-publik-diffie-hellman-rsa-session-key', 'Kriptografi Kunci Publik: Diffie-Hellman, RSA, Square-and-Multiply, dan Session Key', 'Bagaimana dua pihak membentuk rahasia bersama lewat jalur publik dengan Diffie-Hellman, aritmetika modular RSA, percepatan Square-and-Multiply, dan enkripsi hybrid.', 'Enkripsi simetris seperti AES sangat cepat, tetapi meninggalkan satu pertanyaan pelik: kalau Alice dan Bob belum pernah bertemu langsung, bagaimana caranya mereka menyepakati kunci rahasia yang sama lewat internet yang penuh penyadap? Kalau kuncinya dikirim begitu saja lewat kabel jaringan, Trudy tinggal menyalinnya.

Di sinilah **kriptografi kunci publik (asimetris)** masuk. Di artikel ini kita bahas empat bagian yang saling terkait: pertukaran kunci **Diffie-Hellman**, enkripsi **RSA**, trik hitung cepat **Square-and-Multiply**, dan alasan dunia nyata menggabungkannya lewat **Session Key (kriptografi hybrid)**.

## 1. Diffie-Hellman: Membuat Rahasia Bersama di Ruang Terbuka

Satu hal yang perlu diluruskan sejak awal: **Diffie-Hellman bukan algoritma enkripsi pesan.** Fungsinya adalah membentuk *shared secret* (rahasia bersama) antara dua pihak lewat jalur publik tanpa pernah mengirimkan nilai rahasia itu sendiri.

Alurnya sederhana kalau dilihat dengan angka kecil (seperti default simulator: bilangan prima `p = 23`, generator `g = 5`, rahasia Alice `a = 6`, rahasia Bob `b = 15`):

1. Alice dan Bob sepakat memakai `p = 23` dan `g = 5`. Nilai ini publik; Trudy boleh melihatnya.
2. Alice menghitung kunci publiknya secara lokal: `A = g^a mod p = 5^6 mod 23 = 8`, lalu mengirim `A = 8` ke Bob.
3. Bob menghitung kunci publiknya: `B = g^b mod p = 5^15 mod 23 = 19`, lalu mengirim `B = 19` ke Alice.
4. Alice menghitung `S_A = B^a mod p = 19^6 mod 23 = 2`.
5. Bob menghitung `S_B = A^b mod p = 8^15 mod 23 = 2`.

Keduanya mendapat hasil identik (`S = 2`) karena sifat `(g^b)^a mod p = (g^a)^b mod p`, padahal `a`, `b`, dan `S` tidak pernah keluar dari perangkat masing-masing. Di parameter produksi dengan bilangan ratusan digit (atau versi kurva eliptik ECDH), menghitung balik `a` dari `A` (*discrete logarithm problem*) tidak praktis dilakukan.

Namun hati-hati: Diffie-Hellman murni **tidak memverifikasi identitas pengirim**. Tanpa autentikasi tambahan (seperti tanda tangan digital dan sertifikat CA), Trudy bisa berdiri di tengah (*Man-in-the-Middle*) dan melakukan dua sesi DH terpisah dengan Alice dan Bob.

## 2. RSA: Sepasang Kunci Berbeda untuk Enkripsi dan Dekripsi

Berbeda dari DH, **RSA** memang memakai sepasang kunci terpisah: kunci publik `(e, n)` yang boleh dibagikan ke siapa saja untuk mengenkripsi, dan kunci privat `(d, n)` yang hanya disimpan penerima untuk mendekripsi.

Pada contoh default simulator, Bob memilih dua bilangan prima `p = 11` dan `q = 17`, lalu menghitung:

- Modulus publik `n = p × q = 187`
- Euler''s totient `φ(n) = (p − 1)(q − 1) = 160`
- Eksponen publik `e = 7` (harus relatif prima terhadap `φ(n)`, yakni `gcd(7, 160) = 1`)
- Eksponen privat `d = e⁻¹ mod φ(n) = 23`, dicari memakai **Extended Euclidean Algorithm** sehingga `(7 × 23) mod 160 = 1`.

Bob cukup mengumumkan `(e, n) = (7, 187)`. Ketika Alice ingin mengirim pesan `m = 42`, ia menghitung ciphertext `c = 42^7 mod 187`, lalu mengirim `c` ke Bob. Bob memulihkannya dengan `m = c^23 mod 187 = 42`. Selama `p` dan `q` sangat besar (minimal 2048-bit untuk modulus `n` di sistem modern), memfaktorkan `n` untuk mencari `d` memakan waktu yang tidak masuk akal.

## 3. Square-and-Multiply: Rahasia di Balik Pangkat Besar

Baik DH maupun RSA sama-sama bergantung pada operasi `a^e mod n`. Kalau eksponen `e` punya panjang 2048 bit, mengalikan `a` secara naif sebanyak `e` kali jelas mustahil — angkanya lebih besar daripada jumlah atom di alam semesta.

Solusinya adalah **Square-and-Multiply**. Eksponen `e` dibaca dalam bentuk **biner dari kiri ke kanan**, dimulai dari `R = 1 mod n`:

- Setiap membaca satu bit, lakukan **Square**: `R = R² mod n`.
- Jika bit tersebut bernilai `1`, lanjutkan dengan **Multiply**: `R = (R × a) mod n`. Jika bit bernilai `0`, lewati Multiply.

Dengan cara ini, jumlah langkah hanya mengikuti **panjang bit eksponen** (logaritmik), bukan besar nilainya. Contohnya untuk `5^13 mod 23`, biner dari 13 adalah `1101` (4 bit), sehingga cukup 4 kali Square dan 3 kali Multiply — tidak perlu mengalikan sampai 13 kali.

## 4. Session Key dan Kriptografi Hybrid

Kalau RSA bisa mengenkripsi pesan, kenapa HTTPS tidak mengenkripsi seluruh halaman web dengan RSA saja? Ada dua alasan praktis: operasi aritmetika bilangan besar pada RSA jauh lebih lambat dibanding AES, dan satu blok RSA hanya bisa menampung data lebih kecil daripada modulus `n`.

Karena itu protokol nyata memakai **kriptografi hybrid**:

1. Mekanisme asimetris (seperti **ECDHE** pada TLS 1.3, atau *RSA key transport* pada versi lama) dipakai di awal sesi untuk menyepakati atau mengirim bahan rahasia bersama.
2. Dari rahasia itu diturunkan **Session Key** simetris sementara (di produksi memakai **HKDF**).
3. Seluruh data sesi selanjutnya dienkripsi dengan algoritma simetris cepat seperti **AES-GCM** atau **ChaCha20-Poly1305**.

## Coba sendiri

Di simulator berikut, kamu bisa mengganti sendiri parameter bilangan prima, generator, eksponen, hingga pesan pada empat tab: **Diffie-Hellman**, **RSA** (lengkap dengan tabel Extended Euclidean Algorithm), **Square-and-Multiply**, dan **Session Key**. Amati panah mana yang benar-benar dikirim lewat jaringan dan kotak mana yang hanya berupa proses lokal di perangkat Alice atau Bob.

/labs/diffie-hellman-rsa

## Hal yang disederhanakan

Bilangan prima kecil (seperti 11, 17, atau 23) dipakai supaya setiap perhitungan bisa diikuti mata. Di sistem nyata, RSA tidak pernah dipakai polos (*textbook RSA*) melainkan dipadukan dengan padding aman seperti **RSA-OAEP** untuk enkripsi dan **RSA-PSS** untuk tanda tangan. Demikian juga pada tab Session Key, operasi `S mod 256` dan XOR satu byte hanyalah analogi untuk menunjukkan alur kerja hybrid — bukan KDF maupun enkripsi yang aman.', '/images/blog/diffie-hellman-rsa/cover.png', NULL, 'Simulasi interaktif Diffie-Hellman, RSA key generation hingga dekripsi, algoritma Square-and-Multiply, dan peran Session Key dalam kriptografi hybrid.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 4000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 4000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 4000, '[{"title": "New Directions in Cryptography", "authors": "Diffie, W. dan Hellman, M. E.", "year": "1976", "url": "https://ieeexplore.ieee.org/document/1055638"}, {"title": "RFC 8017: PKCS #1: RSA Cryptography Specifications Version 2.2", "authors": "Moriarty, K., Kaliski, B., Jonsson, J., dan Rusch, A.", "year": "2016", "url": "https://www.rfc-editor.org/rfc/rfc8017"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'kriptografi-kunci-publik-diffie-hellman-rsa-session-key');
INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'kriptografi-kunci-publik-diffie-hellman-rsa-session-key' AND c."slug" IN ('keamanan-jaringan')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");
INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'kriptografi-kunci-publik-diffie-hellman-rsa-session-key' AND t."slug" IN ('keamanan-jaringan','kriptografi','diffie-hellman','rsa')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id" AND "B" = t."id");
INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrev04dhrsa00000000000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000
FROM "Post" p WHERE p."slug" = 'kriptografi-kunci-publik-diffie-hellman-rsa-session-key'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabsec05hashsigca0000000', 'hash-sha256-hmac-digital-signature-ca', 'Hash SHA-256, HMAC, Tanda Tangan Digital ECDSA, dan Certificate Authority', 'Membedakan sidik jari SHA-256, efek avalanche 1 bit, konstruksi HMAC dua lapis, tanda tangan ECDSA P-256, hingga cara browser memverifikasi sertifikat CA.', 'Enkripsi memang menyembunyikan isi pesan dari orang luar, tetapi belum menjawab dua pertanyaan lain yang sama pentingnya di jaringan: *apakah pesan yang sampai masih utuh tanpa diubah di tengah jalan?* dan *apakah pengirim atau website yang sedang kita ajak bicara benar-benar pihak yang asli?*

Untuk menjawab keduanya, keamanan jaringan mengandalkan tiga mekanisme yang sering tertukar fungsinya: **fungsi hash (dan HMAC)**, **tanda tangan digital**, serta **Certificate Authority (CA)**.

## 1. SHA-256: Sidik Jari Data, Bukan Enkripsi

Banyak pemula masih menyebut proses hashing sebagai "enkripsi satu arah". Lebih tepat kita anggap **SHA-256** sebagai pembuat sidik jari data. Tidak ada kunci yang dipakai, dan **tidak ada proses dekripsi** untuk membalikkan hash kembali ke teks aslinya.

Ada tiga sifat matematis utama yang bisa langsung kamu uji di tab **01** dan **04** simulator di bawah:

- **Fixed Digest Length**: mau pesanmu cuma 5 huruf atau 100 kilobyte, keluaran SHA-256 selalu tepat **256 bit** (32 byte, atau 64 karakter heksadesimal).
- **Collision Resistance**: mencari dua pesan berbeda yang menghasilkan digest sama secara komputasi sangat mahal (sekitar 2¹²⁸ evaluasi lewat *birthday attack*). Catatan halus yang sering salah dipahami di kelas: *collision* bukan mustahil secara matematis (karena kemungkinan input jauh lebih banyak daripada 2²⁵⁶), melainkan tidak praktis dicari.
- **Avalanche Effect**: kalau satu bit saja di input dibalik, sekitar separuh dari 256 bit output ikut berubah acak. Di contoh simulator, mengubah `Transfer Rp100.000 ke Bob` menjadi `Transfer Rp100.001 ke Bob` — beda satu angka — langsung menghasilkan digest yang sama sekali tidak mirip.

## 2. HMAC: Saat Hash Saja Tidak Cukup

Hash biasa punya satu kelemahan saat dipakai di jaringan: siapa pun bisa menghitung SHA-256. Kalau Trudy mencegat pesan dan mengubah angkanya, ia tinggal menghitung ulang SHA-256 dari pesan palsu itu lalu mengirim keduanya ke Bob.

Solusinya adalah **HMAC (Hash-based Message Authentication Code)**, yang menggabungkan hash dengan **kunci rahasia bersama** `K` milik Alice dan Bob. Di banyak slide kuliah, ide ini sering disingkat jadi `H(m ∥ s)` supaya gampang dibayangkan. Namun pada standar **HMAC-SHA256** yang benar (untuk menghindari serangan *length extension*), rumusnya dua lapis:

```text
HMAC(K, m) = SHA256((K₀ ⊕ opad) ∥ SHA256((K₀ ⊕ ipad) ∥ m))
```

Kunci dinormalisasi menjadi blok 64 byte (`K₀`), lalu di-XOR dengan `ipad` (`0x36`) untuk *inner hash* dan `opad` (`0x5c`) untuk *outer hash*. Tanpa mengetahui kunci `K`, Trudy tidak bisa memalsukan tag HMAC yang cocok. Hanya saja, HMAC tetap tidak menyembunyikan isi pesan dan tidak memberi *non-repudiation* karena Alice dan Bob memegang kunci yang sama.

## 3. Digital Signature (ECDSA): Bukti Asal dan Integritas

Kalau Alice dan Bob tidak berbagi kunci rahasia sebelumnya — atau dibutuhkan bukti yang tidak bisa disangkal pengirimnya — kita pakai **tanda tangan digital** seperti **ECDSA P-256**.

Alurnya kebalikan dari enkripsi kunci publik:

1. Alice menghitung hash pesan, lalu menandatanganinya dengan **private key** miliknya. Private key tidak pernah keluar dari perangkat Alice.
2. Alice mengirim pesan beserta signature-nya ke Bob. Perlu diingat, **tanda tangan digital tidak mengenkripsi pesan** — Trudy tetap bisa membaca teksnya.
3. Bob memverifikasi signature memakai **public key** Alice. Jika di tengah jalan Trudy mengubah isi surat dari nilai `90` menjadi `99`, verifikasi menggunakan signature lama langsung gagal.

## 4. Certificate Authority (CA): Siapa Pemilik Public Key Itu?

Tanda tangan digital menyisakan satu celah besar: dari mana browser tahu bahwa public key yang dikirim server benar-benar milik `portal.kampus.example` dan bukan milik Trudy?

Jawabannya adalah **sertifikat digital (X.509)** yang ditandatangani oleh **CA (Certificate Authority)** yang sudah masuk dalam daftar kepercayaan (*trust store*) browser. Sertifikat itu mengikat identitas domain (di field **SAN / Subject Alternative Name**), masa berlaku, dan public key server ke dalam satu dokumen bertanda tangan CA.

Saat browser terhubung ke server HTTPS, ada empat pemeriksaan penting yang harus lolos semua:

1. Tanda tangan CA pada sertifikat valid (isi sertifikat tidak diubah).
2. Nama domain yang dibuka cocok dengan SAN di sertifikat.
3. Masa berlaku sertifikat belum kedaluwarsa.
4. Server benar-benar memegang private key pasangannya (dibuktikan lewat pesan **CertificateVerify** pada handshake TLS 1.3, sehingga MITM yang hanya menyalin sertifikat asli tetap gagal).

## Coba sendiri

Di simulator berikut, SHA-256, HMAC, dan ECDSA P-256 dihitung sungguhan langsung di browser. Coba ubah pesan pada tab **SHA-256**, uji modifikasi oleh Trudy pada tab **Digital Signature**, ganti kelima skenario kegagalan sertifikat pada tab **Certificate Authority**, lalu buka tab **04 · Sifat SHA-256 & HMAC** untuk melihat peta 256-bit *avalanche* saat tepat 1 bit input dibalik.

/labs/hash-signature-ca

## Hal yang disederhanakan

Model sertifikat pada tab 03 memang ditandatangani dengan ECDSA P-256 secara nyata, tetapi strukturnya disederhanakan menjadi objek JSON mirip X.509 (bukan berkas biner ASN.1 DER sungguhan) serta belum memodelkan pengecekan revokasi (OCSP/CRL) dan rantai *intermediate CA* penuh.', '/images/blog/hash-signature-ca/cover.png', NULL, 'Laboratorium kriptografi interaktif untuk SHA-256, sifat avalanche dan collision, HMAC-SHA256, digital signature ECDSA, serta verifikasi sertifikat CA.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 5000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 5000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 5000, '[{"title": "FIPS PUB 180-4: Secure Hash Standard (SHS)", "authors": "NIST", "year": "2015", "url": "https://csrc.nist.gov/pubs/fips/180-4/upd1/final"}, {"title": "RFC 2104: HMAC: Keyed-Hashing for Message Authentication", "authors": "Krawczyk, H., Bellare, M., dan Canetti, R.", "year": "1997", "url": "https://www.rfc-editor.org/rfc/rfc2104"}, {"title": "RFC 5280: Internet X.509 Public Key Infrastructure Certificate and CRL Profile", "authors": "Cooper, D. dkk.", "year": "2008", "url": "https://www.rfc-editor.org/rfc/rfc5280"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'hash-sha256-hmac-digital-signature-ca');
INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'hash-sha256-hmac-digital-signature-ca' AND c."slug" IN ('keamanan-jaringan')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");
INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'hash-sha256-hmac-digital-signature-ca' AND t."slug" IN ('keamanan-jaringan','kriptografi','sha-256','hmac','digital-signature','pki')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id" AND "B" = t."id");
INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrev05hashsigca0000000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000
FROM "Post" p WHERE p."slug" = 'hash-sha256-hmac-digital-signature-ca'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabsec06autentikasi00000', 'evolusi-protokol-autentikasi-ap1-sampai-ap5', 'Evolusi Protokol Autentikasi (ap1.0–ap5.0): Kenapa Enkripsi Password Tetap Kena Replay', 'Menelusuri perancangan protokol autentikasi dari klaim nama polos sampai tanda tangan digital dan sertifikat CA, serta peran nonce dalam menghentikan replay attack.', 'Ketika Alice menghubungi Bob lewat jaringan, bagaimana Bob bisa yakin bahwa di ujung kabel sana benar-benar Alice dan bukan Trudy yang menyamar? Di buku Kurose & Ross, masalah autentikasi ini tidak langsung dijawab dengan protokol yang rumit. Justru kita diajak merancang protokol dari versi paling polos (`ap1.0`), lalu melihat sendiri bagaimana tiap versi dijebol Trudy sampai lahir `ap5.0`.

Cara belajar seperti ini jauh lebih nempel di kepala, karena setiap komponen tambahan — password, enkripsi, nonce, sampai sertifikat CA — muncul sebagai jawaban atas lubang keamanan yang nyata.

## ap1.0 dan ap2.0: Klaim Nama dan Alamat IP

Pada **ap1.0**, Alice cukup mengirim pesan `"Saya Alice"`. Bob langsung percaya tanpa bukti apa pun. Trudy tentu tinggal mengirim kalimat yang sama (*impersonation*), dan Bob tidak punya cara untuk membedakannya.

Naik ke **ap2.0**, Bob mulai mengecek apakah alamat IP sumber pada header paket cocok dengan daftar IP milik Alice (misalnya `192.0.2.10`). Ini sedikit lebih baik sebagai filter awal, tetapi alamat IP bukan bukti identitas kriptografis. Penyerang bisa memalsukan alamat IP sumber (*IP spoofing*), meski di jaringan TCP nyata spoofing sepihak belum otomatis membuat penyerang bisa menyelesaikan *three-way handshake*.

## ap3.0 dan ap3.1: Password Polos sampai Password Terenkripsi

Pada **ap3.0**, Alice mengirim password-nya (`Kelas123!`) langsung ke Bob. Karena melintas di kanal terbuka tanpa enkripsi, ada dua serangan sekaligus yang bisa dilakukan Trudy: membaca password untuk login baru (*credential theft*), atau sekadar merekam paket login tersebut lalu mengirimkannya ulang nanti (*replay attack*).

Di sinilah jebakan yang paling sering menjerat mahasiswa saat diskusi kelas. Pada **ap3.1**, password `Kelas123!` **dienkripsi** dulu dengan kunci rahasia bersama `K` menjadi paket terenkripsi `P` (lengkap dengan IV, ciphertext, dan tag AES-GCM). Trudy tidak bisa membaca password maupun mengetahui kunci `K`.

Apakah sudah aman? **Ternyata belum.**

Trudy tidak perlu mendekripsi paket `P`. Ia cukup menyalin seluruh byte paket `P` saat Alice login di Sesi 1. Begitu sesi selesai, Trudy mengirim ulang salinan paket `P` yang sama persis ke Bob pada Sesi 2. Ketika Bob mengecek tag dan mendekripsi `P`, hasilnya tetap valid dan plaintext-nya tetap `Kelas123!`. Karena tidak ada uji kesegaran pesan, Bob keliru menerima Trudy sebagai Alice.

## ap4.0: Tantangan Sekali Pakai (Nonce)

Pelajaran dari `ap3.1` sangat jelas: bukti autentikasi tidak boleh bisa dipakai ulang di sesi lain. Pada **ap4.0**, Bob membalik alurnya dengan mekanisme **challenge-response**:

1. Alice menyatakan identitasnya (`"Saya Alice"`).
2. Bob membuat angka acak sekali pakai (**nonce**), misalnya `5821` untuk Sesi 1, lalu menyimpannya sebagai `activeNonce`. Nonce ini bukan rahasia dan boleh terlihat di jaringan.
3. Alice mengenkripsi nonce `5821` dengan kunci rahasia bersama `K` (pada simulator, memakai AES-128-GCM menghasilkan paket `R1`).
4. Bob memverifikasi tag `R1`, mendekripsinya menjadi `5821`, lalu membandingkannya dengan `activeNonce`. Cocok — login diterima dan nonce `5821` langsung ditandai habis pakai.

Sekarang lihat apa yang terjadi ketika Trudy mencoba *replay* di Sesi 2. Bob memberikan tantangan baru, yaitu `9364`. Trudy yang tidak punya kunci `K` hanya bisa memutar ulang paket lama `R1`. Secara kriptografis, tag AES-GCM pada `R1` masih valid karena paket tidak diubah, tetapi hasil dekripsinya tetap `5821`. Karena `5821 ≠ 9364`, Bob langsung menolak.

## ap5.0: Pindah ke Kunci Publik dan Celah Pemalsuan Kunci

Di **ap4.0**, Alice dan Bob harus sudah punya kunci simetris bersama sejak awal. Pada **ap5.0**, kita beralih ke kriptografi kunci publik: Bob mengirim nonce, lalu Alice menandatangani nonce tersebut menggunakan **private key** miliknya dan mengirim tanda tangan beserta kunci publiknya.

Masalah selesai? Belum juga.

Bayangkan Trudy mengaku sebagai Alice, menerima nonce `9364`, lalu menandatanganinya dengan **private key milik Trudy sendiri** dan melampirkan **public key Trudy** sambil mengklaim bahwa itu milik Alice. Kalau Bob hanya menjalankan verifikasi matematika `Verify(pubKey, sig, nonce)`, hasilnya **VALID**! Tanda tangan yang sah secara matematis hanya membuktikan bahwa pengirim memegang private key pasangan dari public key tersebut — **bukan** bahwa public key itu benar-benar milik Alice.

Hal serupa juga memicu serangan **MITM pada pesan terenkripsi**: saat Alice meminta public key Bob, Trudy mencegatnya dan menukar kunci Bob dengan kunci Trudy, sehingga ia bisa membuka pesan `RAPAT JAM 10`, mengubahnya menjadi `RAPAT JAM 12`, lalu mengenkripsi ulang dengan kunci Bob asli.

Solusi akhirnya ada di skenario keempat `ap5.0`: **sertifikat dari CA tepercaya**. Sebelum mengecek tanda tangan nonce, Bob wajib memvalidasi sertifikat untuk memastikan `subject`-nya benar-benar `Alice` (bukan `Trudy`) dan ditandatangani CA yang dipercaya.

## Coba sendiri

Di simulator berikut, jalankan setiap protokol dari `ap1.0` sampai `ap5.0` beserta seluruh skenario serangannya. Khusus pada `ap4.0` dan `ap5.0`, diagramnya dipisah per sesi (Sesi 1 Alice dan Sesi 2 Trudy) dengan panel penjelasan langkah aktif di sebelah kanan supaya tidak ada lompatan logika. Di akhir, buka tab **Ringkasan** untuk melihat tabel perbandingan dan mengerjakan 8 soal kuis.

/labs/protokol-autentikasi

## Hal yang disederhanakan

Contoh nilai nonce (`5821`, `9364`), kunci demo AES-128-GCM, dan signature ECDSA P-256 pada simulator dihitung sebelumnya sebagai bahan pembelajaran. Pada sistem produksi seperti TLS atau SSH, tantangan memakai nilai acak berentropi tinggi (minimal 128–256 bit), terikat ke konteks seluruh *handshake transcript*, dan memakai rantai verifikasi sertifikat X.509 penuh.', '/images/blog/protokol-autentikasi/cover.png', NULL, 'Simulasi langkah demi langkah protokol autentikasi ap1.0 hingga ap5.0: impersonation, IP spoofing, replay paket terenkripsi, challenge nonce, dan sertifikat CA.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 6000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 6000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 6000, '[{"title": "Computer Networking: A Top-Down Approach (8th ed.), Section 8.4 End-Point Authentication", "authors": "Kurose, J. F. dan Ross, K. W.", "year": "2021", "url": "https://gaia.cs.umass.edu/kurose_ross/index.php"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'evolusi-protokol-autentikasi-ap1-sampai-ap5');
INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'evolusi-protokol-autentikasi-ap1-sampai-ap5' AND c."slug" IN ('keamanan-jaringan')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");
INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'evolusi-protokol-autentikasi-ap1-sampai-ap5' AND t."slug" IN ('keamanan-jaringan','kriptografi','autentikasi','nonce','pki')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id" AND "B" = t."id");
INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrev06autentikasi00000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000
FROM "Post" p WHERE p."slug" = 'evolusi-protokol-autentikasi-ap1-sampai-ap5'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabsec07multilayer000000', 'keamanan-jaringan-multi-layer-tls-ipsec-wpa3', 'Keamanan Jaringan Multi-Layer: TLS 1.3, IPsec VPN (Struktur ESP), dan Wi-Fi WPA3-SAE', 'Membandingkan cakupan proteksi TLS 1.3 di layer aplikasi, IPsec IKEv2 & ESP Transport/Tunnel di Layer 3, serta WPA3-SAE di Layer 2 lewat lab 7 tab.', 'Pertanyaan yang sering muncul ketika mahasiswa mulai belajar HTTPS, VPN, dan keamanan Wi-Fi adalah: *"Kalau saya sudah pakai Wi-Fi WPA3, buat apa lagi HTTPS? Atau kalau sudah pakai HTTPS, masih perlu IPsec VPN?"*

Jawabannya ada pada **ruang lingkup perlindungan** masing-masing lapisan. Tidak ada satu protokol pun yang otomatis melindungi seluruh perjalanan data dari ujung ke ujung dalam segala situasi. Artikel ini membandingkan tiga tulang punggung keamanan jaringan modern di tiga lapisan berbeda: **TLS 1.3** di lapisan aplikasi/transport, **IPsec VPN (IKEv2 + ESP)** di lapisan jaringan (Layer 3), dan **WPA3-SAE** di lapisan link nirkabel (Layer 2).

## 1. Layer Aplikasi: TLS 1.3 (HTTPS)

TLS mengamankan jalur antara **browser** dan **web server** (atau *endpoint* TLS seperti reverse proxy). Ada satu detail pada TLS 1.3 yang sering keliru disebut: istilah **1-RTT handshake** pada TLS 1.3 hanya menghitung pertukaran pesan TLS-nya, **bukan** koneksi TCP di bawahnya.

Untuk HTTPS berbasis TCP, urutannya tetap dimulai dari TCP 3-way handshake (`SYN`, `SYN-ACK`, `ACK`) yang masih polos. Baru setelah itu TLS 1.3 berjalan:

1. Browser mengirim **ClientHello** berisi daftar *cipher suite* dan kunci publik sementara **ECDHE KeyShare**.
2. Server membalas dengan **ServerHello** (dan KeyShare miliknya), diikuti pesan yang sudah mulai terenkripsi: **sertifikat X.509**, **CertificateVerify** (bukti kepemilikan private key), dan **Finished**.
3. Browser memvalidasi domain, masa berlaku, rantai CA, dan bukti tanda tangan server secara lokal, lalu mengirim **Client Finished** sekaligus mulai mengirim request HTTP terenkripsi.

Data aplikasi selanjutnya dibungkus dalam *TLS Record* menggunakan enkripsi terautentikasi **AEAD** (seperti AES-GCM atau ChaCha20-Poly1305) dengan kunci kirim dan terima yang terpisah, serta mendukung *forward secrecy* berkat kunci ECDHE sementara.

## 2. Layer 3: IPsec VPN (IKEv2 + ESP) dan Struktur Paket ESP

Berbeda dari TLS yang hanya melindungi satu aplikasi (misalnya browser), **IPsec** bekerja di lapisan IP sehingga transparan bagi semua aplikasi yang lewat di atasnya. Ini sebabnya IPsec banyak dipakai untuk **site-to-site VPN** antar kantor atau kampus (Gateway A menghubungkan LAN `10.1.0.0/16` ke Gateway B di LAN `10.2.0.0/16`).

Ada dua protokol yang saling berbagi tugas di sini:

- **IKEv2** (umumnya UDP port 500/4500) bertugas menegosiasikan algoritma, bertukar nilai Diffie-Hellman dan nonce (`IKE_SA_INIT`), lalu memverifikasi identitas kedua gateway (`IKE_AUTH`) untuk membentuk **CHILD_SA**. Karena setiap **Security Association (SA)** ESP bersifat **satu arah**, komunikasi dua arah membutuhkan sepasang SA terpisah.
- **ESP (Encapsulating Security Payload)** bertugas mengenkripsi paket, memeriksa integritas lewat *Authentication Tag*, dan mencegah *replay* lewat *Sequence Number*.

Bagian yang paling sering ditanyakan saat praktikum adalah bedanya dua mode ESP (bisa kamu bandingkan byte per byte di **Tab 06 · Struktur ESP**):

- **ESP Transport Mode (host-to-host)**: ESP disisipkan *setelah* IP Header asli. Header TCP/UDP dan data dienkripsi, tetapi **alamat IP sumber dan tujuan asli tetap terlihat** di luar.
- **ESP Tunnel Mode (gateway-to-gateway / VPN)**: seluruh paket IP asli — termasuk IP Header aslinya — dienkripsi di dalam ESP, lalu dibungkus lagi dengan **Outer IP Header baru** berisi alamat publik Gateway A → Gateway B. Penyadap di internet hanya melihat trafik antar gateway, tanpa tahu host mana di LAN internal yang sedang berkomunikasi.

Perhatikan pula batasnya: ESP Header (berisi SPI dan Sequence Number) tidak dienkripsi agar penerima tahu SA mana yang dipakai, tetapi ikut dilindungi integritasnya oleh Authentication Tag. Begitu paket didekripsi di Gateway B, lalu lintas di dalam LAN tujuan tidak lagi dibungkus tunnel tersebut.

## 3. Layer 2: Wi-Fi WPA3-SAE

Keamanan Wi-Fi melindungi **satu lompatan radio** saja — antara laptop atau ponsel dengan **Access Point (AP)**. Evolusinya cukup panjang:

- **WEP (1997)** memakai RC4 dengan IV 24-bit yang terlalu pendek sehingga bisa dijebol dalam hitungan menit.
- **WPA2-Personal** beralih ke **AES-CCMP** yang enkripsinya jauh lebih kuat, tetapi *4-Way Handshake*-nya masih bisa direkam untuk ditebak password-nya secara *offline* (*offline dictionary attack*) jika password Wi-Fi lemah.
- **WPA3-Personal** memperkenalkan **SAE (Simultaneous Authentication of Equals)** berbasis protokol **Dragonfly**. Klien dan AP bertukar pesan **SAE Commit** dan **SAE Confirm** dua arah untuk membuktikan sama-sama mengetahui password tanpa pernah mengirimkannya terbuka, sehingga jauh lebih tahan terhadap tebakan kamus offline.

Satu hal penting yang sering luput: **setelah SAE selesai menghasilkan bahan kunci (PMK), WPA3-Personal tetap menjalankan 4-Way Handshake (M1–M4)** dengan `ANonce`, `SNonce`, dan `MIC` untuk menurunkan serta memasang kunci sesi (*PTK/GTK*) sebelum frame data dilindungi dengan CCMP/GCMP. Dan ingat, perlindungan ini berhenti di Access Point — begitu keluar dari AP menuju internet, kamu tetap membutuhkan TLS atau VPN.

## Coba sendiri

Simulator di bawah punya 7 tab lengkap: alur 5 langkah untuk **TLS 1.3**, **IPsec VPN**, dan **WPA3-SAE**, tampilan **Perbandingan 3 kolom**, **Kamus Istilah** yang bisa diklik langsung dari teks (ECDHE, SPI, SAD/SPD, SAE, ANonce, dll.), bedah interaktif **Struktur ESP Transport vs Tunnel**, serta **Kuis 12 soal**.

/labs/keamanan-multilayer

## Hal yang disederhanakan

Urutan pesan di tiap protokol diringkas menjadi 5 tahap inti agar alur pengiriman antar perangkat mudah dibaca di layar. Detail tambahan seperti 0-RTT pada TLS 1.3, konfigurasi NAT Traversal secara penuh pada IPsec, serta mode WPA3-Enterprise (berbasis 802.1X/EAP/RADIUS) hanya dicatat di ringkasan dan kamus istilah.', '/images/blog/keamanan-multilayer/cover.png', NULL, 'Lab virtual keamanan multi-layer: handshake TLS 1.3, negosiasi IKEv2 dan struktur paket ESP Transport vs Tunnel Mode, serta Wi-Fi WPA3-SAE dan 4-Way Handshake.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 7000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 7000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 7000, '[{"title": "RFC 8446: The Transport Layer Security (TLS) Protocol Version 1.3", "authors": "Rescorla, E.", "year": "2018", "url": "https://www.rfc-editor.org/rfc/rfc8446"}, {"title": "RFC 7296: Internet Key Exchange Protocol Version 2 (IKEv2)", "authors": "Kaufman, C., Hoffman, P., Nir, Y., Eronen, P., dan Kivinen, T.", "year": "2014", "url": "https://www.rfc-editor.org/rfc/rfc7296"}, {"title": "RFC 4303: IP Encapsulating Security Payload (ESP)", "authors": "Kent, S.", "year": "2005", "url": "https://www.rfc-editor.org/rfc/rfc4303"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'keamanan-jaringan-multi-layer-tls-ipsec-wpa3');
INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'keamanan-jaringan-multi-layer-tls-ipsec-wpa3' AND c."slug" IN ('keamanan-jaringan')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");
INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'keamanan-jaringan-multi-layer-tls-ipsec-wpa3' AND t."slug" IN ('keamanan-jaringan','jaringan-komputer','tls','ipsec','vpn','wpa3')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id" AND "B" = t."id");
INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrev07multilayer000000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000
FROM "Post" p WHERE p."slug" = 'keamanan-jaringan-multi-layer-tls-ipsec-wpa3'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabsec08perimeter0000000', 'keamanan-perimeter-syn-flood-firewall-ids-ips-dmz', 'Keamanan Perimeter: SYN Flood, SYN Cookies, Firewall, IDS/IPS, dan Topologi DMZ', 'Mengamati langsung antrean SYN backlog penuh saat serangan SYN Flood, cara kerja SYN Cookies, beda stateless vs stateful firewall, IDS vs IPS, dan zona DMZ.', 'Kriptografi melindungi isi data saat bergerak di jaringan, tetapi belum mencegah server lumpuh karena dibanjiri permintaan palsu atau penyusup yang mencoba masuk langsung ke database internal. Di batas antara internet publik dan jaringan organisasi, pertahanan bekerja secara berlapis — mulai dari mitigasi banjir koneksi, penyaringan paket lewat firewall, deteksi/pencegahan intrusi (IDS/IPS), hingga pemisahan zona **DMZ**.

Di catatan praktikum ini kita ikuti langsung bagaimana paket bergerak dari sisi klien atau penyerang menuju server, apa keputusan masing-masing perangkat, dan batasan apa yang sering salah diasumsikan.

## 1. TCP SYN Flood dan Mitigasi SYN Cookies

Setiap koneksi TCP normal dimulai dengan *three-way handshake*: klien mengirim `SYN`, server membalas `SYN-ACK` sambil menyimpan status koneksi setengah terbuka (`SYN_RCVD`) di **SYN backlog**, lalu klien menutupnya dengan `ACK`.

Serangan **TCP SYN Flood** memanfaatkan celah antrean tersebut. Botnet membanjiri server dengan ribuan paket `SYN` memakai alamat IP sumber palsu (*spoofed*). Server membalas `SYN-ACK` ke alamat-alamat palsu itu, sehingga `ACK` balasan tidak pernah datang. Slot backlog yang terbatas pun cepat penuh, dan pengguna sah seperti Alice akhirnya melambat atau gagal terhubung.

Salah satu cara menahannya adalah **SYN Cookies**. Saat antrean mulai penuh, server tidak langsung mengalokasikan entri state penuh untuk setiap `SYN` masuk. Sebagai gantinya, parameter koneksi dikodekan ke dalam **Initial Sequence Number (ISN)** pada paket `SYN-ACK` menggunakan rahasia internal server. Kalau pengirimnya sah (Alice), ia akan menerima `SYN-ACK` dan membalas dengan `ACK` yang memuat nomor valid, baru kemudian server merekonstruksi state koneksinya. Pengirim dengan IP palsu tidak akan menerima `SYN-ACK` sehingga tidak bisa menyelesaikan handshake.

Perlu diingat dua hal: SYN Cookie di TCP sama sekali bukan HTTP Cookie di browser, dan ia hanya melindungi antrean koneksi — bukan serangan volumetrik yang benar-benar menghabiskan bandwidth pipa internet. Karena itu di perimeter biasanya tetap digabung dengan *rate limiting*, **SYN Proxy**, dan filtering di level ISP.

## 2. Stateless vs Stateful Firewall

Firewall memeriksa lalu lintas jaringan berdasarkan kebijakan, biasanya memakai **5-tuple** (IP asal, IP tujuan, port asal, port tujuan, protokol) ditambah flag TCP bila diperlukan. Bedanya ada pada "ingatan":

- **Stateless Firewall (ACL)** memeriksa tiap paket satu per satu tanpa mengingat paket sebelumnya. Prosesnya cepat, tetapi aturan untuk trafik balasan harus ditulis manual. Jika admin keliru membuat aturan terlalu longgar (misalnya mengizinkan semua paket masuk ber-flag `ACK=1`), paket `ACK` acak dari penyerang tanpa sesi bisa ikut lolos.
- **Stateful Firewall** mencatat koneksi aktif di dalam **state table** (`NEW`, `ESTABLISHED`, `RELATED`). Saat Alice dari LAN membuka koneksi HTTPS ke port 443, firewall mencatat entri koneksinya sehingga balasan `SYN-ACK` dari server otomatis dikenali sebagai balasan yang sah. Ketika Trudy mengirim paket `ACK` nyasar tanpa sesi sebelumnya, firewall langsung membuangnya (`DROP INVALID`).

Meski jauh lebih kontekstual, firewall stateful di Layer 3/4 tetap butuh memori untuk tabel state (dan harus dilindungi agar tabelnya tidak dipenuhi) serta tidak otomatis bisa melihat serangan di payload aplikasi seperti SQL injection.

## 3. IDS vs IPS: Mengamati vs Memblokir

Untuk memeriksa isi paket lebih dalam (*Deep Packet Inspection* / analisis perilaku), organisasi memakai **IDS** atau **IPS**. Perbedaan utamanya ada pada posisi pemasangannya:

- **IDS (Intrusion Detection System)** dipasang *out-of-band* (pasif), menerima salinan trafik lewat port mirror (SPAN) atau network TAP. Saat melihat pola mencurigakan — misalnya parameter mirip SQL injection `/produk?id=1%20OR%201=1` — IDS mencatat log dan mengirim **alert** ke admin atau **SIEM**, tanpa langsung memutus paket.
- **IPS (Intrusion Prevention System)** dipasang **inline** tepat di jalur utama. Begitu aturan deteksi cocok, IPS bisa langsung melakukan **DROP** atau mereset koneksi sebelum paket menyentuh server. Konsekuensinya, aturan IPS harus rutin dituning: *false positive* bisa memblokir pengguna sah dan mengganggu layanan, sedangkan *false negative* berarti serangan terlewat.

Satu catatan penting yang sering terlewat: kalau trafik menggunakan **HTTPS/TLS** tanpa terminasi TLS di titik inspeksi yang sah, sensor IDS/IPS jaringan hanya melihat metadata TLS, bukan isi URL atau body HTTP di dalamnya.

## 4. Topologi DMZ dan Defense in Depth

Server yang memang harus bisa diakses publik (web server, DNS publik, mail relay) tidak boleh ditaruh satu segmen dengan database inti dan komputer staf. Di sinilah **DMZ (Demilitarized Zone)** berperan sebagai zona penyangga (*semi-trusted*) di antara dua lapisan firewall:

1. **External Firewall** hanya membuka port publik yang diperlukan ke zona DMZ (misalnya `TCP 443` ke Web DMZ dan `UDP/TCP 53` ke DNS DMZ), serta memblokir semua akses langsung dari Internet ke LAN internal.
2. **Internal Firewall + IPS** membatasi komunikasi dari DMZ menuju LAN hanya untuk jalur yang sangat spesifik — misalnya hanya IP Web DMZ tertentu ke port database `TCP 5432`.

Andai suatu saat Web Server di DMZ berhasil diretas, penyerang tidak bisa langsung melompat ke laptop staf (misalnya lewat `TCP 445`) karena tertahan firewall internal. Prinsip inilah yang disebut **defense in depth**: tidak ada satu perangkat pun yang sempurna, jadi tiap lapisan saling menambal keterbatasan lapisan lainnya.

## Coba sendiri

Di simulator berikut, kamu bisa menyaksikan banjir paket **SYN Flood** secara live dengan 3 mode (Normal, SYN Flood, Mitigasi), menelusuri arah panah **SYN Cookies**, membandingkan keputusan **Stateless vs Stateful Firewall** dan **IDS vs IPS** berdampingan, menguji 7 skenario jalur paket di **Topologi DMZ 5 zona**, lalu menguji pemahaman lewat **Tab 06 · Kuis** (15 soal).

/labs/keamanan-perimeter

## Hal yang disederhanakan

Antrean SYN backlog di animasi pertama disederhanakan menjadi 8 slot agar efek penuhnya langsung terlihat dalam beberapa detik. Alamat IP yang dipakai (`192.0.2.x`, `198.51.100.x`, `203.0.113.x`, `172.16.10.x`, `10.10.20.x`) adalah blok dokumentasi dan privat untuk simulasi lokal tanpa mengirim paket apa pun ke jaringan.', '/images/blog/keamanan-perimeter/cover.png', NULL, 'Simulasi visual keamanan perimeter jaringan: TCP SYN Flood, mitigasi SYN Cookies, firewall stateless vs stateful, IDS/IPS, topologi 5 zona DMZ, dan kuis 15 soal.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 8000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 8000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 8000, '[{"title": "RFC 4987: TCP SYN Flooding Attacks and Common Mitigations", "authors": "Eddy, W.", "year": "2007", "url": "https://www.rfc-editor.org/rfc/rfc4987"}, {"title": "Computer Networking: A Top-Down Approach (8th ed.), Section 8.9 Operational Security: Firewalls and IDS", "authors": "Kurose, J. F. dan Ross, K. W.", "year": "2021", "url": "https://gaia.cs.umass.edu/kurose_ross/index.php"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'keamanan-perimeter-syn-flood-firewall-ids-ips-dmz');
INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'keamanan-perimeter-syn-flood-firewall-ids-ips-dmz' AND c."slug" IN ('keamanan-jaringan')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");
INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'keamanan-perimeter-syn-flood-firewall-ids-ips-dmz' AND t."slug" IN ('keamanan-jaringan','jaringan-komputer','firewall','ids-ips','dmz','syn-flood')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id" AND "B" = t."id");
INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrev08perimeter0000000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000
FROM "Post" p WHERE p."slug" = 'keamanan-perimeter-syn-flood-firewall-ids-ips-dmz'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

-- Link related network security articles in both directions
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'cipher-klasik-caesar-homophonic-vigenere-playfair' AND y."slug" = 'model-serangan-kriptografi-coa-kpa-cpa';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'model-serangan-kriptografi-coa-kpa-cpa' AND y."slug" = 'cipher-klasik-caesar-homophonic-vigenere-playfair';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'cipher-klasik-caesar-homophonic-vigenere-playfair' AND y."slug" = 'stream-block-cipher-rc4-aes-ecb-cbc-ctr-gcm';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'stream-block-cipher-rc4-aes-ecb-cbc-ctr-gcm' AND y."slug" = 'cipher-klasik-caesar-homophonic-vigenere-playfair';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'model-serangan-kriptografi-coa-kpa-cpa' AND y."slug" = 'stream-block-cipher-rc4-aes-ecb-cbc-ctr-gcm';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'stream-block-cipher-rc4-aes-ecb-cbc-ctr-gcm' AND y."slug" = 'model-serangan-kriptografi-coa-kpa-cpa';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'stream-block-cipher-rc4-aes-ecb-cbc-ctr-gcm' AND y."slug" = 'kriptografi-kunci-publik-diffie-hellman-rsa-session-key';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'kriptografi-kunci-publik-diffie-hellman-rsa-session-key' AND y."slug" = 'stream-block-cipher-rc4-aes-ecb-cbc-ctr-gcm';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'kriptografi-kunci-publik-diffie-hellman-rsa-session-key' AND y."slug" = 'hash-sha256-hmac-digital-signature-ca';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'hash-sha256-hmac-digital-signature-ca' AND y."slug" = 'kriptografi-kunci-publik-diffie-hellman-rsa-session-key';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'hash-sha256-hmac-digital-signature-ca' AND y."slug" = 'evolusi-protokol-autentikasi-ap1-sampai-ap5';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'evolusi-protokol-autentikasi-ap1-sampai-ap5' AND y."slug" = 'hash-sha256-hmac-digital-signature-ca';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'hash-sha256-hmac-digital-signature-ca' AND y."slug" = 'blockchain-cara-kerja-hash-sampai-konsensus';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'blockchain-cara-kerja-hash-sampai-konsensus' AND y."slug" = 'hash-sha256-hmac-digital-signature-ca';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'evolusi-protokol-autentikasi-ap1-sampai-ap5' AND y."slug" = 'keamanan-jaringan-multi-layer-tls-ipsec-wpa3';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'keamanan-jaringan-multi-layer-tls-ipsec-wpa3' AND y."slug" = 'evolusi-protokol-autentikasi-ap1-sampai-ap5';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'keamanan-jaringan-multi-layer-tls-ipsec-wpa3' AND y."slug" = 'keamanan-perimeter-syn-flood-firewall-ids-ips-dmz';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'keamanan-perimeter-syn-flood-firewall-ids-ips-dmz' AND y."slug" = 'keamanan-jaringan-multi-layer-tls-ipsec-wpa3';
