Pertanyaan yang sering muncul ketika mahasiswa mulai belajar HTTPS, VPN, dan keamanan Wi-Fi adalah: *"Kalau saya sudah pakai Wi-Fi WPA3, buat apa lagi HTTPS? Atau kalau sudah pakai HTTPS, masih perlu IPsec VPN?"*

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

Urutan pesan di tiap protokol diringkas menjadi 5 tahap inti agar alur pengiriman antar perangkat mudah dibaca di layar. Detail tambahan seperti 0-RTT pada TLS 1.3, konfigurasi NAT Traversal secara penuh pada IPsec, serta mode WPA3-Enterprise (berbasis 802.1X/EAP/RADIUS) hanya dicatat di ringkasan dan kamus istilah.
