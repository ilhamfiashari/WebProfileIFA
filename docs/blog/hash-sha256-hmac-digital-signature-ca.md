Enkripsi memang menyembunyikan isi pesan dari orang luar, tetapi belum menjawab dua pertanyaan lain yang sama pentingnya di jaringan: *apakah pesan yang sampai masih utuh tanpa diubah di tengah jalan?* dan *apakah pengirim atau website yang sedang kita ajak bicara benar-benar pihak yang asli?*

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

Model sertifikat pada tab 03 memang ditandatangani dengan ECDSA P-256 secara nyata, tetapi strukturnya disederhanakan menjadi objek JSON mirip X.509 (bukan berkas biner ASN.1 DER sungguhan) serta belum memodelkan pengecekan revokasi (OCSP/CRL) dan rantai *intermediate CA* penuh.
