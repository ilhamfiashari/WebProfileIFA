Enkripsi simetris seperti AES sangat cepat, tetapi meninggalkan satu pertanyaan pelik: kalau Alice dan Bob belum pernah bertemu langsung, bagaimana caranya mereka menyepakati kunci rahasia yang sama lewat internet yang penuh penyadap? Kalau kuncinya dikirim begitu saja lewat kabel jaringan, Trudy tinggal menyalinnya.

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
- Euler's totient `φ(n) = (p − 1)(q − 1) = 160`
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

Bilangan prima kecil (seperti 11, 17, atau 23) dipakai supaya setiap perhitungan bisa diikuti mata. Di sistem nyata, RSA tidak pernah dipakai polos (*textbook RSA*) melainkan dipadukan dengan padding aman seperti **RSA-OAEP** untuk enkripsi dan **RSA-PSS** untuk tanda tangan. Demikian juga pada tab Session Key, operasi `S mod 256` dan XOR satu byte hanyalah analogi untuk menunjukkan alur kerja hybrid — bukan KDF maupun enkripsi yang aman.
