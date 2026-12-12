Di enkripsi simetris, pengirim dan penerima memakai kunci rahasia yang sama. Kalau dibuka isinya, algoritma simetris terbagi menjadi dua pendekatan besar: **stream cipher** yang memproses data byte demi byte, dan **block cipher** yang memotong data menjadi blok berukuran tetap sebelum diolah lewat beberapa ronde transformasi.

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

Implementasi RC4 dan AES di simulator ditulis dalam JavaScript murni agar setiap langkah KSA, S-box, dan ronde AES bisa dihentikan dan diamati. Jangan menyalin kode edukasi seperti ini ke aplikasi produksi karena belum dilengkapi perlindungan *constant-time* terhadap serangan *side-channel*; selalu gunakan pustaka kriptografi standar yang sudah diaudit (seperti Web Crypto API, OpenSSL, atau libsodium).
