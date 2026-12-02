-- Refine published articles while preserving their slugs, embeds, and references.
-- Compare the original field or text before changing it to preserve editor changes.

-- Keamanan Jaringan: Firewall, IDS, IPS, dan DMZ
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'Keamanan Perimeter: SYN Flood, SYN Cookies, Firewall, IDS/IPS, dan Topologi DMZ' THEN 'Keamanan Jaringan: Firewall, IDS, IPS, dan DMZ' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS NULL THEN 'Keamanan Jaringan: Firewall, IDS, IPS, dan DMZ' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Mengamati langsung antrean SYN backlog penuh saat serangan SYN Flood, cara kerja SYN Cookies, beda stateless vs stateful firewall, IDS vs IPS, dan zona DMZ.' THEN 'Kenali peran firewall, IDS, IPS, dan DMZ dalam keamanan jaringan, serta cara SYN Cookies membantu server menghadapi lonjakan koneksi.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Simulasi visual keamanan perimeter jaringan: TCP SYN Flood, mitigasi SYN Cookies, firewall stateless vs stateful, IDS/IPS, topologi 5 zona DMZ, dan kuis 15 soal.' THEN 'Kenali peran firewall, IDS, IPS, dan DMZ dalam keamanan jaringan, serta cara SYN Cookies membantu server menghadapi lonjakan koneksi.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'keamanan-perimeter-syn-flood-firewall-ids-ips-dmz' AND "published" = 1 AND ("title" IS 'Keamanan Perimeter: SYN Flood, SYN Cookies, Firewall, IDS/IPS, dan Topologi DMZ' OR "seoTitle" IS NULL OR "summary" IS 'Mengamati langsung antrean SYN backlog penuh saat serangan SYN Flood, cara kerja SYN Cookies, beda stateless vs stateful firewall, IDS vs IPS, dan zona DMZ.' OR "metaDescription" IS 'Simulasi visual keamanan perimeter jaringan: TCP SYN Flood, mitigasi SYN Cookies, firewall stateless vs stateful, IDS/IPS, topologi 5 zona DMZ, dan kuis 15 soal.');
UPDATE "Post" SET "content" = replace("content", 'Kriptografi melindungi isi data saat bergerak di jaringan, tetapi belum mencegah server lumpuh karena dibanjiri permintaan palsu atau penyusup yang mencoba masuk langsung ke database internal. Di batas antara internet publik dan jaringan organisasi, pertahanan bekerja secara berlapis — mulai dari mitigasi banjir koneksi, penyaringan paket lewat firewall, deteksi/pencegahan intrusi (IDS/IPS), hingga pemisahan zona **DMZ**.', 'Keamanan jaringan dimulai dari cara kita mengatur siapa yang boleh terhubung dan layanan mana yang boleh diakses. Enkripsi menjaga isi pesan, tetapi server juga perlu tetap tersedia saat menerima banyak koneksi. Artikel ini membahas perlindungan tersebut, mulai dari SYN Cookies hingga pemisahan jaringan dengan DMZ.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'keamanan-perimeter-syn-flood-firewall-ids-ips-dmz' AND "published" = 1 AND instr("content", 'Kriptografi melindungi isi data saat bergerak di jaringan, tetapi belum mencegah server lumpuh karena dibanjiri permintaan palsu atau penyusup yang mencoba masuk langsung ke database internal. Di batas antara internet publik dan jaringan organisasi, pertahanan bekerja secara berlapis — mulai dari mitigasi banjir koneksi, penyaringan paket lewat firewall, deteksi/pencegahan intrusi (IDS/IPS), hingga pemisahan zona **DMZ**.') > 0;
UPDATE "Post" SET "content" = replace("content", '
Perlu diingat dua hal: SYN Cookie di TCP sama sekali bukan HTTP Cookie di browser, dan ia hanya melindungi antrean koneksi — bukan serangan volumetrik yang benar-benar menghabiskan bandwidth pipa internet. Karena itu di perimeter biasanya tetap digabung dengan *rate limiting*, **SYN Proxy**, dan filtering di level ISP.
', '
Perlu diingat dua hal: SYN Cookie di TCP sama sekali bukan HTTP Cookie di browser, dan ia hanya melindungi antrean koneksi, bukan serangan volumetrik yang benar-benar menghabiskan bandwidth pipa internet. Karena itu di perimeter biasanya tetap digabung dengan *rate limiting*, **SYN Proxy**, dan filtering di level ISP.
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'keamanan-perimeter-syn-flood-firewall-ids-ips-dmz' AND "published" = 1 AND instr("content", '
Perlu diingat dua hal: SYN Cookie di TCP sama sekali bukan HTTP Cookie di browser, dan ia hanya melindungi antrean koneksi — bukan serangan volumetrik yang benar-benar menghabiskan bandwidth pipa internet. Karena itu di perimeter biasanya tetap digabung dengan *rate limiting*, **SYN Proxy**, dan filtering di level ISP.
') > 0;
UPDATE "Post" SET "content" = replace("content", '
- **IDS (Intrusion Detection System)** dipasang *out-of-band* (pasif), menerima salinan trafik lewat port mirror (SPAN) atau network TAP. Saat melihat pola mencurigakan — misalnya parameter mirip SQL injection `/produk?id=1%20OR%201=1` — IDS mencatat log dan mengirim **alert** ke admin atau **SIEM**, tanpa langsung memutus paket.
', '
- **IDS (Intrusion Detection System)** dipasang *out-of-band* (pasif), menerima salinan trafik lewat port mirror (SPAN) atau network TAP. Saat melihat pola mencurigakan, misalnya parameter mirip SQL injection `/produk?id=1%20OR%201=1`, IDS mencatat log dan mengirim **alert** ke admin atau **SIEM**, tanpa langsung memutus paket.
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'keamanan-perimeter-syn-flood-firewall-ids-ips-dmz' AND "published" = 1 AND instr("content", '
- **IDS (Intrusion Detection System)** dipasang *out-of-band* (pasif), menerima salinan trafik lewat port mirror (SPAN) atau network TAP. Saat melihat pola mencurigakan — misalnya parameter mirip SQL injection `/produk?id=1%20OR%201=1` — IDS mencatat log dan mengirim **alert** ke admin atau **SIEM**, tanpa langsung memutus paket.
') > 0;
UPDATE "Post" SET "content" = replace("content", '
2. **Internal Firewall + IPS** membatasi komunikasi dari DMZ menuju LAN hanya untuk jalur yang sangat spesifik — misalnya hanya IP Web DMZ tertentu ke port database `TCP 5432`.
', '
2. **Internal Firewall + IPS** membatasi komunikasi dari DMZ menuju LAN hanya untuk jalur yang sangat spesifik, misalnya hanya IP Web DMZ tertentu ke port database `TCP 5432`.
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'keamanan-perimeter-syn-flood-firewall-ids-ips-dmz' AND "published" = 1 AND instr("content", '
2. **Internal Firewall + IPS** membatasi komunikasi dari DMZ menuju LAN hanya untuk jalur yang sangat spesifik — misalnya hanya IP Web DMZ tertentu ke port database `TCP 5432`.
') > 0;
UPDATE "Post" SET "content" = replace("content", '
## Coba sendiri
', '
## Coba sendiri

### Mengamati perlindungan berlapis
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'keamanan-perimeter-syn-flood-firewall-ids-ips-dmz' AND "published" = 1 AND instr("content", '
## Coba sendiri
') > 0 AND instr("content", '### Mengamati perlindungan berlapis') = 0;

-- Keamanan Jaringan dengan TLS 1.3, IPsec, dan WPA3
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'Keamanan Jaringan Multi-Layer: TLS 1.3, IPsec VPN (Struktur ESP), dan Wi-Fi WPA3-SAE' THEN 'Keamanan Jaringan dengan TLS 1.3, IPsec, dan WPA3' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS NULL THEN 'Keamanan Jaringan dengan TLS 1.3, IPsec, dan WPA3' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Membandingkan cakupan proteksi TLS 1.3 di layer aplikasi, IPsec IKEv2 & ESP Transport/Tunnel di Layer 3, serta WPA3-SAE di Layer 2 lewat lab 7 tab.' THEN 'Bandingkan cakupan TLS 1.3, IPsec, dan WPA3 serta alasan lapisan keamanan web, VPN, dan Wi-Fi saling melengkapi.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Lab virtual keamanan multi-layer: handshake TLS 1.3, negosiasi IKEv2 dan struktur paket ESP Transport vs Tunnel Mode, serta Wi-Fi WPA3-SAE dan 4-Way Handshake.' THEN 'Bandingkan cakupan TLS 1.3, IPsec, dan WPA3 serta alasan lapisan keamanan web, VPN, dan Wi-Fi saling melengkapi.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'keamanan-jaringan-multi-layer-tls-ipsec-wpa3' AND "published" = 1 AND ("title" IS 'Keamanan Jaringan Multi-Layer: TLS 1.3, IPsec VPN (Struktur ESP), dan Wi-Fi WPA3-SAE' OR "seoTitle" IS NULL OR "summary" IS 'Membandingkan cakupan proteksi TLS 1.3 di layer aplikasi, IPsec IKEv2 & ESP Transport/Tunnel di Layer 3, serta WPA3-SAE di Layer 2 lewat lab 7 tab.' OR "metaDescription" IS 'Lab virtual keamanan multi-layer: handshake TLS 1.3, negosiasi IKEv2 dan struktur paket ESP Transport vs Tunnel Mode, serta Wi-Fi WPA3-SAE dan 4-Way Handshake.');
UPDATE "Post" SET "content" = replace("content", 'Pertanyaan yang sering muncul ketika mahasiswa mulai belajar HTTPS, VPN, dan keamanan Wi-Fi adalah: *"Kalau saya sudah pakai Wi-Fi WPA3, buat apa lagi HTTPS? Atau kalau sudah pakai HTTPS, masih perlu IPsec VPN?"*', 'HTTPS, VPN, dan Wi-Fi yang aman melindungi bagian jaringan yang berbeda. HTTPS melindungi komunikasi antara aplikasi dan server. VPN melindungi lalu lintas yang melewati jalur VPN. WPA3 melindungi sambungan nirkabel ke titik akses. Simulasi ini membantu menunjukkan di mana perlindungan masing-masing mulai dan berakhir.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'keamanan-jaringan-multi-layer-tls-ipsec-wpa3' AND "published" = 1 AND instr("content", 'Pertanyaan yang sering muncul ketika mahasiswa mulai belajar HTTPS, VPN, dan keamanan Wi-Fi adalah: *"Kalau saya sudah pakai Wi-Fi WPA3, buat apa lagi HTTPS? Atau kalau sudah pakai HTTPS, masih perlu IPsec VPN?"*') > 0;
UPDATE "Post" SET "content" = replace("content", '
- **ESP Tunnel Mode (gateway-to-gateway / VPN)**: seluruh paket IP asli — termasuk IP Header aslinya — dienkripsi di dalam ESP, lalu dibungkus lagi dengan **Outer IP Header baru** berisi alamat publik Gateway A → Gateway B. Penyadap di internet hanya melihat trafik antar gateway, tanpa tahu host mana di LAN internal yang sedang berkomunikasi.
', '
- **ESP Tunnel Mode (gateway-to-gateway / VPN)**: seluruh paket IP asli, termasuk IP Header aslinya, dienkripsi di dalam ESP, lalu dibungkus lagi dengan **Outer IP Header baru** berisi alamat publik Gateway A → Gateway B. Penyadap di internet hanya melihat trafik antar gateway, tanpa tahu host mana di LAN internal yang sedang berkomunikasi.
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'keamanan-jaringan-multi-layer-tls-ipsec-wpa3' AND "published" = 1 AND instr("content", '
- **ESP Tunnel Mode (gateway-to-gateway / VPN)**: seluruh paket IP asli — termasuk IP Header aslinya — dienkripsi di dalam ESP, lalu dibungkus lagi dengan **Outer IP Header baru** berisi alamat publik Gateway A → Gateway B. Penyadap di internet hanya melihat trafik antar gateway, tanpa tahu host mana di LAN internal yang sedang berkomunikasi.
') > 0;
UPDATE "Post" SET "content" = replace("content", '
Keamanan Wi-Fi melindungi **satu lompatan radio** saja — antara laptop atau ponsel dengan **Access Point (AP)**. Evolusinya cukup panjang:
', '
Keamanan Wi-Fi melindungi **satu lompatan radio** saja, antara laptop atau ponsel dengan **Access Point (AP)**. Evolusinya cukup panjang:
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'keamanan-jaringan-multi-layer-tls-ipsec-wpa3' AND "published" = 1 AND instr("content", '
Keamanan Wi-Fi melindungi **satu lompatan radio** saja — antara laptop atau ponsel dengan **Access Point (AP)**. Evolusinya cukup panjang:
') > 0;
UPDATE "Post" SET "content" = replace("content", '
Satu hal penting yang sering luput: **setelah SAE selesai menghasilkan bahan kunci (PMK), WPA3-Personal tetap menjalankan 4-Way Handshake (M1–M4)** dengan `ANonce`, `SNonce`, dan `MIC` untuk menurunkan serta memasang kunci sesi (*PTK/GTK*) sebelum frame data dilindungi dengan CCMP/GCMP. Dan ingat, perlindungan ini berhenti di Access Point — begitu keluar dari AP menuju internet, kamu tetap membutuhkan TLS atau VPN.
', '
Satu hal penting yang sering luput: **setelah SAE selesai menghasilkan bahan kunci (PMK), WPA3-Personal tetap menjalankan 4-Way Handshake (M1–M4)** dengan `ANonce`, `SNonce`, dan `MIC` untuk menurunkan serta memasang kunci sesi (*PTK/GTK*) sebelum frame data dilindungi dengan CCMP/GCMP. Dan ingat, perlindungan ini berhenti di Access Point, begitu keluar dari AP menuju internet, kamu tetap membutuhkan TLS atau VPN.
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'keamanan-jaringan-multi-layer-tls-ipsec-wpa3' AND "published" = 1 AND instr("content", '
Satu hal penting yang sering luput: **setelah SAE selesai menghasilkan bahan kunci (PMK), WPA3-Personal tetap menjalankan 4-Way Handshake (M1–M4)** dengan `ANonce`, `SNonce`, dan `MIC` untuk menurunkan serta memasang kunci sesi (*PTK/GTK*) sebelum frame data dilindungi dengan CCMP/GCMP. Dan ingat, perlindungan ini berhenti di Access Point — begitu keluar dari AP menuju internet, kamu tetap membutuhkan TLS atau VPN.
') > 0;
UPDATE "Post" SET "content" = replace("content", '
## Coba sendiri
', '
## Coba sendiri

### Membandingkan cakupan perlindungan
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'keamanan-jaringan-multi-layer-tls-ipsec-wpa3' AND "published" = 1 AND instr("content", '
## Coba sendiri
') > 0 AND instr("content", '### Membandingkan cakupan perlindungan') = 0;

-- Evolusi Protokol Autentikasi dari AP1 hingga AP5
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'Evolusi Protokol Autentikasi (ap1.0–ap5.0): Kenapa Enkripsi Password Tetap Kena Replay' THEN 'Evolusi Protokol Autentikasi dari AP1 hingga AP5' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS NULL THEN 'Evolusi Protokol Autentikasi dari AP1 hingga AP5' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Menelusuri perancangan protokol autentikasi dari klaim nama polos sampai tanda tangan digital dan sertifikat CA, serta peran nonce dalam menghentikan replay attack.' THEN 'Pelajari bagaimana protokol autentikasi memeriksa identitas dan mengapa nonce, tanda tangan digital, dan sertifikat diperlukan.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Simulasi langkah demi langkah protokol autentikasi ap1.0 hingga ap5.0: impersonation, IP spoofing, replay paket terenkripsi, challenge nonce, dan sertifikat CA.' THEN 'Pelajari bagaimana protokol autentikasi memeriksa identitas dan mengapa nonce, tanda tangan digital, dan sertifikat diperlukan.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'evolusi-protokol-autentikasi-ap1-sampai-ap5' AND "published" = 1 AND ("title" IS 'Evolusi Protokol Autentikasi (ap1.0–ap5.0): Kenapa Enkripsi Password Tetap Kena Replay' OR "seoTitle" IS NULL OR "summary" IS 'Menelusuri perancangan protokol autentikasi dari klaim nama polos sampai tanda tangan digital dan sertifikat CA, serta peran nonce dalam menghentikan replay attack.' OR "metaDescription" IS 'Simulasi langkah demi langkah protokol autentikasi ap1.0 hingga ap5.0: impersonation, IP spoofing, replay paket terenkripsi, challenge nonce, dan sertifikat CA.');
UPDATE "Post" SET "content" = replace("content", 'Ketika Alice menghubungi Bob lewat jaringan, bagaimana Bob bisa yakin bahwa di ujung kabel sana benar-benar Alice dan bukan Trudy yang menyamar? Di buku Kurose & Ross, masalah autentikasi ini tidak langsung dijawab dengan protokol yang rumit. Justru kita diajak merancang protokol dari versi paling polos (`ap1.0`), lalu melihat sendiri bagaimana tiap versi dijebol Trudy sampai lahir `ap5.0`.', 'Autentikasi adalah proses memeriksa identitas pihak yang sedang berkomunikasi. Jika Alice menghubungi Bob, Bob memerlukan bukti bahwa pesan memang berasal dari Alice. Contoh AP1 hingga AP5 dari Kurose dan Ross menunjukkan cara menilai bukti tersebut, termasuk cara membedakan jawaban baru dari jawaban lama.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'evolusi-protokol-autentikasi-ap1-sampai-ap5' AND "published" = 1 AND instr("content", 'Ketika Alice menghubungi Bob lewat jaringan, bagaimana Bob bisa yakin bahwa di ujung kabel sana benar-benar Alice dan bukan Trudy yang menyamar? Di buku Kurose & Ross, masalah autentikasi ini tidak langsung dijawab dengan protokol yang rumit. Justru kita diajak merancang protokol dari versi paling polos (`ap1.0`), lalu melihat sendiri bagaimana tiap versi dijebol Trudy sampai lahir `ap5.0`.') > 0;
UPDATE "Post" SET "content" = replace("content", '
Cara belajar seperti ini jauh lebih nempel di kepala, karena setiap komponen tambahan — password, enkripsi, nonce, sampai sertifikat CA — muncul sebagai jawaban atas lubang keamanan yang nyata.
', '
Cara belajar seperti ini jauh lebih nempel di kepala, karena setiap komponen tambahan, password, enkripsi, nonce, sampai sertifikat CA, muncul sebagai jawaban atas lubang keamanan yang nyata.
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'evolusi-protokol-autentikasi-ap1-sampai-ap5' AND "published" = 1 AND instr("content", '
Cara belajar seperti ini jauh lebih nempel di kepala, karena setiap komponen tambahan — password, enkripsi, nonce, sampai sertifikat CA — muncul sebagai jawaban atas lubang keamanan yang nyata.
') > 0;
UPDATE "Post" SET "content" = replace("content", '
4. Bob memverifikasi tag `R1`, mendekripsinya menjadi `5821`, lalu membandingkannya dengan `activeNonce`. Cocok — login diterima dan nonce `5821` langsung ditandai habis pakai.
', '
4. Bob memverifikasi tag `R1`, mendekripsinya menjadi `5821`, lalu membandingkannya dengan `activeNonce`. Cocok, login diterima dan nonce `5821` langsung ditandai habis pakai.
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'evolusi-protokol-autentikasi-ap1-sampai-ap5' AND "published" = 1 AND instr("content", '
4. Bob memverifikasi tag `R1`, mendekripsinya menjadi `5821`, lalu membandingkannya dengan `activeNonce`. Cocok — login diterima dan nonce `5821` langsung ditandai habis pakai.
') > 0;
UPDATE "Post" SET "content" = replace("content", '
Bayangkan Trudy mengaku sebagai Alice, menerima nonce `9364`, lalu menandatanganinya dengan **private key milik Trudy sendiri** dan melampirkan **public key Trudy** sambil mengklaim bahwa itu milik Alice. Kalau Bob hanya menjalankan verifikasi matematika `Verify(pubKey, sig, nonce)`, hasilnya **VALID**! Tanda tangan yang sah secara matematis hanya membuktikan bahwa pengirim memegang private key pasangan dari public key tersebut — **bukan** bahwa public key itu benar-benar milik Alice.
', '
Bayangkan Trudy mengaku sebagai Alice, menerima nonce `9364`, lalu menandatanganinya dengan **private key milik Trudy sendiri** dan melampirkan **public key Trudy** sambil mengklaim bahwa itu milik Alice. Kalau Bob hanya menjalankan verifikasi matematika `Verify(pubKey, sig, nonce)`, hasilnya **VALID**! Tanda tangan yang sah secara matematis hanya membuktikan bahwa pengirim memegang private key pasangan dari public key tersebut, **bukan** bahwa public key itu benar-benar milik Alice.
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'evolusi-protokol-autentikasi-ap1-sampai-ap5' AND "published" = 1 AND instr("content", '
Bayangkan Trudy mengaku sebagai Alice, menerima nonce `9364`, lalu menandatanganinya dengan **private key milik Trudy sendiri** dan melampirkan **public key Trudy** sambil mengklaim bahwa itu milik Alice. Kalau Bob hanya menjalankan verifikasi matematika `Verify(pubKey, sig, nonce)`, hasilnya **VALID**! Tanda tangan yang sah secara matematis hanya membuktikan bahwa pengirim memegang private key pasangan dari public key tersebut — **bukan** bahwa public key itu benar-benar milik Alice.
') > 0;
UPDATE "Post" SET "content" = replace("content", '
## Coba sendiri
', '
## Coba sendiri

### Membandingkan pemeriksaan identitas
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'evolusi-protokol-autentikasi-ap1-sampai-ap5' AND "published" = 1 AND instr("content", '
## Coba sendiri
') > 0 AND instr("content", '### Membandingkan pemeriksaan identitas') = 0;

-- SHA-256, HMAC, Tanda Tangan Digital, dan Sertifikat
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'Hash SHA-256, HMAC, Tanda Tangan Digital ECDSA, dan Certificate Authority' THEN 'SHA-256, HMAC, Tanda Tangan Digital, dan Sertifikat' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS NULL THEN 'SHA-256, HMAC, Tanda Tangan Digital, dan Sertifikat' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Membedakan sidik jari SHA-256, efek avalanche 1 bit, konstruksi HMAC dua lapis, tanda tangan ECDSA P-256, hingga cara browser memverifikasi sertifikat CA.' THEN 'Pahami perbedaan SHA-256, HMAC, dan tanda tangan digital, serta cara sertifikat mengaitkan kunci publik dengan identitas.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Laboratorium kriptografi interaktif untuk SHA-256, sifat avalanche dan collision, HMAC-SHA256, digital signature ECDSA, serta verifikasi sertifikat CA.' THEN 'Pahami perbedaan SHA-256, HMAC, dan tanda tangan digital, serta cara sertifikat mengaitkan kunci publik dengan identitas.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'hash-sha256-hmac-digital-signature-ca' AND "published" = 1 AND ("title" IS 'Hash SHA-256, HMAC, Tanda Tangan Digital ECDSA, dan Certificate Authority' OR "seoTitle" IS NULL OR "summary" IS 'Membedakan sidik jari SHA-256, efek avalanche 1 bit, konstruksi HMAC dua lapis, tanda tangan ECDSA P-256, hingga cara browser memverifikasi sertifikat CA.' OR "metaDescription" IS 'Laboratorium kriptografi interaktif untuk SHA-256, sifat avalanche dan collision, HMAC-SHA256, digital signature ECDSA, serta verifikasi sertifikat CA.');
UPDATE "Post" SET "content" = replace("content", 'Enkripsi memang menyembunyikan isi pesan dari orang luar, tetapi belum menjawab dua pertanyaan lain yang sama pentingnya di jaringan: *apakah pesan yang sampai masih utuh tanpa diubah di tengah jalan?* dan *apakah pengirim atau website yang sedang kita ajak bicara benar-benar pihak yang asli?*', 'Ketika menerima pesan, kita perlu tahu apakah isinya masih utuh dan siapa pengirimnya. Hash menghasilkan sidik jari data. HMAC menambahkan kunci bersama agar penerima dapat memeriksa pesan, sedangkan tanda tangan digital bisa diverifikasi dengan kunci publik. Sertifikat membantu memastikan kunci publik itu milik pihak yang tepat.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'hash-sha256-hmac-digital-signature-ca' AND "published" = 1 AND instr("content", 'Enkripsi memang menyembunyikan isi pesan dari orang luar, tetapi belum menjawab dua pertanyaan lain yang sama pentingnya di jaringan: *apakah pesan yang sampai masih utuh tanpa diubah di tengah jalan?* dan *apakah pengirim atau website yang sedang kita ajak bicara benar-benar pihak yang asli?*') > 0;
UPDATE "Post" SET "content" = replace("content", '
- **Avalanche Effect**: kalau satu bit saja di input dibalik, sekitar separuh dari 256 bit output ikut berubah acak. Di contoh simulator, mengubah `Transfer Rp100.000 ke Bob` menjadi `Transfer Rp100.001 ke Bob` — beda satu angka — langsung menghasilkan digest yang sama sekali tidak mirip.
', '
- **Avalanche Effect**: kalau satu bit saja di input dibalik, sekitar separuh dari 256 bit output ikut berubah acak. Di contoh simulator, mengubah `Transfer Rp100.000 ke Bob` menjadi `Transfer Rp100.001 ke Bob`, beda satu angka, langsung menghasilkan digest yang sama sekali tidak mirip.
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'hash-sha256-hmac-digital-signature-ca' AND "published" = 1 AND instr("content", '
- **Avalanche Effect**: kalau satu bit saja di input dibalik, sekitar separuh dari 256 bit output ikut berubah acak. Di contoh simulator, mengubah `Transfer Rp100.000 ke Bob` menjadi `Transfer Rp100.001 ke Bob` — beda satu angka — langsung menghasilkan digest yang sama sekali tidak mirip.
') > 0;
UPDATE "Post" SET "content" = replace("content", '
Kalau Alice dan Bob tidak berbagi kunci rahasia sebelumnya — atau dibutuhkan bukti yang tidak bisa disangkal pengirimnya — kita pakai **tanda tangan digital** seperti **ECDSA P-256**.
', '
Kalau Alice dan Bob tidak berbagi kunci rahasia sebelumnya, atau dibutuhkan bukti yang tidak bisa disangkal pengirimnya, kita pakai **tanda tangan digital** seperti **ECDSA P-256**.
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'hash-sha256-hmac-digital-signature-ca' AND "published" = 1 AND instr("content", '
Kalau Alice dan Bob tidak berbagi kunci rahasia sebelumnya — atau dibutuhkan bukti yang tidak bisa disangkal pengirimnya — kita pakai **tanda tangan digital** seperti **ECDSA P-256**.
') > 0;
UPDATE "Post" SET "content" = replace("content", '
2. Alice mengirim pesan beserta signature-nya ke Bob. Perlu diingat, **tanda tangan digital tidak mengenkripsi pesan** — Trudy tetap bisa membaca teksnya.
', '
2. Alice mengirim pesan beserta signature-nya ke Bob. Perlu diingat, **tanda tangan digital tidak mengenkripsi pesan**, Trudy tetap bisa membaca teksnya.
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'hash-sha256-hmac-digital-signature-ca' AND "published" = 1 AND instr("content", '
2. Alice mengirim pesan beserta signature-nya ke Bob. Perlu diingat, **tanda tangan digital tidak mengenkripsi pesan** — Trudy tetap bisa membaca teksnya.
') > 0;
UPDATE "Post" SET "content" = replace("content", '
## Coba sendiri
', '
## Coba sendiri

### Mengamati perubahan pesan
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'hash-sha256-hmac-digital-signature-ca' AND "published" = 1 AND instr("content", '
## Coba sendiri
') > 0 AND instr("content", '### Mengamati perubahan pesan') = 0;

-- Kriptografi Kunci Publik: Diffie-Hellman, RSA, dan Kunci Sesi
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'Kriptografi Kunci Publik: Diffie-Hellman, RSA, Square-and-Multiply, dan Session Key' THEN 'Kriptografi Kunci Publik: Diffie-Hellman, RSA, dan Kunci Sesi' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS NULL THEN 'Kriptografi Kunci Publik: Diffie-Hellman, RSA, dan Kunci Sesi' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Bagaimana dua pihak membentuk rahasia bersama lewat jalur publik dengan Diffie-Hellman, aritmetika modular RSA, percepatan Square-and-Multiply, dan enkripsi hybrid.' THEN 'Pelajari cara Diffie-Hellman membentuk rahasia bersama, peran RSA, dan alasan koneksi memakai kunci sesi untuk bertukar data.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Simulasi interaktif Diffie-Hellman, RSA key generation hingga dekripsi, algoritma Square-and-Multiply, dan peran Session Key dalam kriptografi hybrid.' THEN 'Pelajari cara Diffie-Hellman membentuk rahasia bersama, peran RSA, dan alasan koneksi memakai kunci sesi untuk bertukar data.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'kriptografi-kunci-publik-diffie-hellman-rsa-session-key' AND "published" = 1 AND ("title" IS 'Kriptografi Kunci Publik: Diffie-Hellman, RSA, Square-and-Multiply, dan Session Key' OR "seoTitle" IS NULL OR "summary" IS 'Bagaimana dua pihak membentuk rahasia bersama lewat jalur publik dengan Diffie-Hellman, aritmetika modular RSA, percepatan Square-and-Multiply, dan enkripsi hybrid.' OR "metaDescription" IS 'Simulasi interaktif Diffie-Hellman, RSA key generation hingga dekripsi, algoritma Square-and-Multiply, dan peran Session Key dalam kriptografi hybrid.');
UPDATE "Post" SET "content" = replace("content", 'Enkripsi simetris seperti AES sangat cepat, tetapi meninggalkan satu pertanyaan pelik: kalau Alice dan Bob belum pernah bertemu langsung, bagaimana caranya mereka menyepakati kunci rahasia yang sama lewat internet yang penuh penyadap? Kalau kuncinya dikirim begitu saja lewat kabel jaringan, Trudy tinggal menyalinnya.', 'Enkripsi simetris memerlukan kunci rahasia yang sama di kedua sisi. Masalahnya, dua perangkat yang baru terhubung belum tentu punya kunci bersama. Artikel ini menjelaskan peran Diffie-Hellman dan RSA, lalu menunjukkan mengapa aplikasi biasanya memakai kunci sesi untuk pertukaran data.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'kriptografi-kunci-publik-diffie-hellman-rsa-session-key' AND "published" = 1 AND instr("content", 'Enkripsi simetris seperti AES sangat cepat, tetapi meninggalkan satu pertanyaan pelik: kalau Alice dan Bob belum pernah bertemu langsung, bagaimana caranya mereka menyepakati kunci rahasia yang sama lewat internet yang penuh penyadap? Kalau kuncinya dikirim begitu saja lewat kabel jaringan, Trudy tinggal menyalinnya.') > 0;
UPDATE "Post" SET "content" = replace("content", '
Baik DH maupun RSA sama-sama bergantung pada operasi `a^e mod n`. Kalau eksponen `e` punya panjang 2048 bit, mengalikan `a` secara naif sebanyak `e` kali jelas mustahil — angkanya lebih besar daripada jumlah atom di alam semesta.
', '
Baik DH maupun RSA sama-sama bergantung pada operasi `a^e mod n`. Kalau eksponen `e` punya panjang 2048 bit, mengalikan `a` secara naif sebanyak `e` kali jelas mustahil, angkanya lebih besar daripada jumlah atom di alam semesta.
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'kriptografi-kunci-publik-diffie-hellman-rsa-session-key' AND "published" = 1 AND instr("content", '
Baik DH maupun RSA sama-sama bergantung pada operasi `a^e mod n`. Kalau eksponen `e` punya panjang 2048 bit, mengalikan `a` secara naif sebanyak `e` kali jelas mustahil — angkanya lebih besar daripada jumlah atom di alam semesta.
') > 0;
UPDATE "Post" SET "content" = replace("content", '
Dengan cara ini, jumlah langkah hanya mengikuti **panjang bit eksponen** (logaritmik), bukan besar nilainya. Contohnya untuk `5^13 mod 23`, biner dari 13 adalah `1101` (4 bit), sehingga cukup 4 kali Square dan 3 kali Multiply — tidak perlu mengalikan sampai 13 kali.
', '
Dengan cara ini, jumlah langkah hanya mengikuti **panjang bit eksponen** (logaritmik), bukan besar nilainya. Contohnya untuk `5^13 mod 23`, biner dari 13 adalah `1101` (4 bit), sehingga cukup 4 kali Square dan 3 kali Multiply, tidak perlu mengalikan sampai 13 kali.
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'kriptografi-kunci-publik-diffie-hellman-rsa-session-key' AND "published" = 1 AND instr("content", '
Dengan cara ini, jumlah langkah hanya mengikuti **panjang bit eksponen** (logaritmik), bukan besar nilainya. Contohnya untuk `5^13 mod 23`, biner dari 13 adalah `1101` (4 bit), sehingga cukup 4 kali Square dan 3 kali Multiply — tidak perlu mengalikan sampai 13 kali.
') > 0;
UPDATE "Post" SET "content" = replace("content", '
Bilangan prima kecil (seperti 11, 17, atau 23) dipakai supaya setiap perhitungan bisa diikuti mata. Di sistem nyata, RSA tidak pernah dipakai polos (*textbook RSA*) melainkan dipadukan dengan padding aman seperti **RSA-OAEP** untuk enkripsi dan **RSA-PSS** untuk tanda tangan. Demikian juga pada tab Session Key, operasi `S mod 256` dan XOR satu byte hanyalah analogi untuk menunjukkan alur kerja hybrid — bukan KDF maupun enkripsi yang aman.', '
Bilangan prima kecil (seperti 11, 17, atau 23) dipakai supaya setiap perhitungan bisa diikuti mata. Di sistem nyata, RSA tidak pernah dipakai polos (*textbook RSA*) melainkan dipadukan dengan padding aman seperti **RSA-OAEP** untuk enkripsi dan **RSA-PSS** untuk tanda tangan. Demikian juga pada tab Session Key, operasi `S mod 256` dan XOR satu byte hanyalah analogi untuk menunjukkan alur kerja hybrid, bukan KDF maupun enkripsi yang aman.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'kriptografi-kunci-publik-diffie-hellman-rsa-session-key' AND "published" = 1 AND instr("content", '
Bilangan prima kecil (seperti 11, 17, atau 23) dipakai supaya setiap perhitungan bisa diikuti mata. Di sistem nyata, RSA tidak pernah dipakai polos (*textbook RSA*) melainkan dipadukan dengan padding aman seperti **RSA-OAEP** untuk enkripsi dan **RSA-PSS** untuk tanda tangan. Demikian juga pada tab Session Key, operasi `S mod 256` dan XOR satu byte hanyalah analogi untuk menunjukkan alur kerja hybrid — bukan KDF maupun enkripsi yang aman.') > 0 AND substr("content", -443) = '
Bilangan prima kecil (seperti 11, 17, atau 23) dipakai supaya setiap perhitungan bisa diikuti mata. Di sistem nyata, RSA tidak pernah dipakai polos (*textbook RSA*) melainkan dipadukan dengan padding aman seperti **RSA-OAEP** untuk enkripsi dan **RSA-PSS** untuk tanda tangan. Demikian juga pada tab Session Key, operasi `S mod 256` dan XOR satu byte hanyalah analogi untuk menunjukkan alur kerja hybrid — bukan KDF maupun enkripsi yang aman.';
UPDATE "Post" SET "content" = replace("content", '
## Coba sendiri
', '
## Coba sendiri

### Melihat pembentukan kunci sesi
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'kriptografi-kunci-publik-diffie-hellman-rsa-session-key' AND "published" = 1 AND instr("content", '
## Coba sendiri
') > 0 AND instr("content", '### Melihat pembentukan kunci sesi') = 0;

-- Stream Cipher dan Block Cipher: RC4, AES, dan Mode Operasi
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'Stream & Block Cipher: Cara Kerja RC4, Ronde AES, hingga ECB, CBC, CTR, dan GCM' THEN 'Stream Cipher dan Block Cipher: RC4, AES, dan Mode Operasi' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS NULL THEN 'Stream Cipher dan Block Cipher: RC4, AES, dan Mode Operasi' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Menelusuri KSA/PRGA pada RC4, matriks state 4×4 pada AES-128/192/256, serta perbedaan mode operasi ECB, CBC, CTR, dan autentikasi AEAD di AES-GCM.' THEN 'Bandingkan enkripsi aliran dan enkripsi blok melalui RC4 dan AES, lalu pahami fungsi mode ECB, CBC, CTR, dan GCM.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Panduan visual enkripsi simetris: RC4 stream cipher, ronde AES (SubBytes, ShiftRows, MixColumns, AddRoundKey), dan mode operasi ECB, CBC, CTR, GCM.' THEN 'Bandingkan enkripsi aliran dan enkripsi blok melalui RC4 dan AES, lalu pahami fungsi mode ECB, CBC, CTR, dan GCM.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'stream-block-cipher-rc4-aes-ecb-cbc-ctr-gcm' AND "published" = 1 AND ("title" IS 'Stream & Block Cipher: Cara Kerja RC4, Ronde AES, hingga ECB, CBC, CTR, dan GCM' OR "seoTitle" IS NULL OR "summary" IS 'Menelusuri KSA/PRGA pada RC4, matriks state 4×4 pada AES-128/192/256, serta perbedaan mode operasi ECB, CBC, CTR, dan autentikasi AEAD di AES-GCM.' OR "metaDescription" IS 'Panduan visual enkripsi simetris: RC4 stream cipher, ronde AES (SubBytes, ShiftRows, MixColumns, AddRoundKey), dan mode operasi ECB, CBC, CTR, GCM.');
UPDATE "Post" SET "content" = replace("content", 'Di enkripsi simetris, pengirim dan penerima memakai kunci rahasia yang sama. Kalau dibuka isinya, algoritma simetris terbagi menjadi dua pendekatan besar: **stream cipher** yang memproses data byte demi byte, dan **block cipher** yang memotong data menjadi blok berukuran tetap sebelum diolah lewat beberapa ronde transformasi.', 'Enkripsi simetris memakai kunci rahasia yang sama di sisi pengirim dan penerima. Stream cipher mengolah data sebagai aliran, sedangkan block cipher mengolah blok berukuran tetap. RC4 dan AES membantu memperlihatkan perbedaannya. RC4 dipakai di sini sebagai contoh historis.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'stream-block-cipher-rc4-aes-ecb-cbc-ctr-gcm' AND "published" = 1 AND instr("content", 'Di enkripsi simetris, pengirim dan penerima memakai kunci rahasia yang sama. Kalau dibuka isinya, algoritma simetris terbagi menjadi dua pendekatan besar: **stream cipher** yang memproses data byte demi byte, dan **block cipher** yang memotong data menjadi blok berukuran tetap sebelum diolah lewat beberapa ronde transformasi.') > 0;
UPDATE "Post" SET "content" = replace("content", '
## Coba sendiri
', '
## Coba sendiri

### Membandingkan RC4 dan AES
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'stream-block-cipher-rc4-aes-ecb-cbc-ctr-gcm' AND "published" = 1 AND instr("content", '
## Coba sendiri
') > 0 AND instr("content", '### Membandingkan RC4 dan AES') = 0;

-- Model Serangan Kriptografi: Perbedaan COA, KPA, dan CPA
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'Model Serangan Kriptografi: Memahami Beda COA, KPA, dan CPA' THEN 'Model Serangan Kriptografi: Perbedaan COA, KPA, dan CPA' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS NULL THEN 'Model Serangan Kriptografi: Perbedaan COA, KPA, dan CPA' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Kenapa kekuatan cipher diukur dari akses penyerang? Perbandingan Ciphertext-Only, Known-Plaintext, dan Chosen-Plaintext Attack lewat simulasi interaktif.' THEN 'Pahami cara model COA, KPA, dan CPA menggambarkan asumsi yang dipakai untuk menilai keamanan sebuah metode kriptografi.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Perbandingan model ancaman kriptografi COA, KPA, dan CPA lengkap dengan simulasi langkah demi langkah, encryption oracle, dan kuis pemahaman.' THEN 'Pahami cara model COA, KPA, dan CPA menggambarkan asumsi yang dipakai untuk menilai keamanan sebuah metode kriptografi.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'model-serangan-kriptografi-coa-kpa-cpa' AND "published" = 1 AND ("title" IS 'Model Serangan Kriptografi: Memahami Beda COA, KPA, dan CPA' OR "seoTitle" IS NULL OR "summary" IS 'Kenapa kekuatan cipher diukur dari akses penyerang? Perbandingan Ciphertext-Only, Known-Plaintext, dan Chosen-Plaintext Attack lewat simulasi interaktif.' OR "metaDescription" IS 'Perbandingan model ancaman kriptografi COA, KPA, dan CPA lengkap dengan simulasi langkah demi langkah, encryption oracle, dan kuis pemahaman.');
UPDATE "Post" SET "content" = replace("content", 'Saat kita bilang sebuah algoritma enkripsi "aman" atau "mudah dibobol", pertanyaan lanjutannya hampir selalu sama: *aman terhadap penyerang yang punya akses sejauh apa?* Di kriptografi, kita tidak cukup cuma menyebut "ada penyadap". Penyerang dibedakan menurut informasi dan kemampuan yang ia miliki.', 'Penilaian keamanan sebuah metode kriptografi selalu berangkat dari asumsi tentang informasi yang tersedia. COA, KPA, dan CPA adalah tiga model untuk menyatakan asumsi itu. Dengan menyebut modelnya, kita dapat membandingkan hasil pengujian dengan lebih jelas.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'model-serangan-kriptografi-coa-kpa-cpa' AND "published" = 1 AND instr("content", 'Saat kita bilang sebuah algoritma enkripsi "aman" atau "mudah dibobol", pertanyaan lanjutannya hampir selalu sama: *aman terhadap penyerang yang punya akses sejauh apa?* Di kriptografi, kita tidak cukup cuma menyebut "ada penyadap". Penyerang dibedakan menurut informasi dan kemampuan yang ia miliki.') > 0;
UPDATE "Post" SET "content" = replace("content", '
Tiga model ancaman paling dasar yang wajib dipahami sebelum masuk ke enkripsi modern adalah **Ciphertext-Only Attack (COA)**, **Known-Plaintext Attack (KPA)**, dan **Chosen-Plaintext Attack (CPA)**. Perbedaan ketiganya bukan terletak pada algoritma enkripsinya, melainkan seberapa besar akses yang berhasil didapat penyerang — yang di buku jaringan biasa kita panggil **Trudy**.
', '
Tiga model ancaman paling dasar yang wajib dipahami sebelum masuk ke enkripsi modern adalah **Ciphertext-Only Attack (COA)**, **Known-Plaintext Attack (KPA)**, dan **Chosen-Plaintext Attack (CPA)**. Perbedaan ketiganya bukan terletak pada algoritma enkripsinya, melainkan seberapa besar akses yang berhasil didapat penyerang, yang di buku jaringan biasa kita panggil **Trudy**.
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'model-serangan-kriptografi-coa-kpa-cpa' AND "published" = 1 AND instr("content", '
Tiga model ancaman paling dasar yang wajib dipahami sebelum masuk ke enkripsi modern adalah **Ciphertext-Only Attack (COA)**, **Known-Plaintext Attack (KPA)**, dan **Chosen-Plaintext Attack (CPA)**. Perbedaan ketiganya bukan terletak pada algoritma enkripsinya, melainkan seberapa besar akses yang berhasil didapat penyerang — yang di buku jaringan biasa kita panggil **Trudy**.
') > 0;
UPDATE "Post" SET "content" = replace("content", '
Sekarang posisinya sedikit lebih menguntungkan bagi Trudy. Selain menyadap ciphertext target, ia juga mengetahui **minimal satu pasangan plaintext dan ciphertext lama** yang dibuat dengan kunci yang sama. Pasangan ini bukan ia pilih sendiri — bisa saja didapat dari format header file standar, salam pembuka email yang selalu sama, atau dokumen lama yang sempat bocor.
', '
Sekarang posisinya sedikit lebih menguntungkan bagi Trudy. Selain menyadap ciphertext target, ia juga mengetahui **minimal satu pasangan plaintext dan ciphertext lama** yang dibuat dengan kunci yang sama. Pasangan ini bukan ia pilih sendiri, bisa saja didapat dari format header file standar, salam pembuka email yang selalu sama, atau dokumen lama yang sempat bocor.
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'model-serangan-kriptografi-coa-kpa-cpa' AND "published" = 1 AND instr("content", '
Sekarang posisinya sedikit lebih menguntungkan bagi Trudy. Selain menyadap ciphertext target, ia juga mengetahui **minimal satu pasangan plaintext dan ciphertext lama** yang dibuat dengan kunci yang sama. Pasangan ini bukan ia pilih sendiri — bisa saja didapat dari format header file standar, salam pembuka email yang selalu sama, atau dokumen lama yang sempat bocor.
') > 0;
UPDATE "Post" SET "content" = replace("content", '
Sekilas terdengar seperti skenario buatan, padahal cukup sering terjadi di dunia nyata — misalnya ketika penyerang bisa mengirim pesan tertentu ke sistem lalu mengamati paket terenkripsi yang keluar, atau saat sistem memakai kunci yang sama untuk mengenkripsi input dari pengguna.
', '
Sekilas terdengar seperti skenario buatan, padahal cukup sering terjadi di dunia nyata, misalnya ketika penyerang bisa mengirim pesan tertentu ke sistem lalu mengamati paket terenkripsi yang keluar, atau saat sistem memakai kunci yang sama untuk mengenkripsi input dari pengguna.
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'model-serangan-kriptografi-coa-kpa-cpa' AND "published" = 1 AND instr("content", '
Sekilas terdengar seperti skenario buatan, padahal cukup sering terjadi di dunia nyata — misalnya ketika penyerang bisa mengirim pesan tertentu ke sistem lalu mengamati paket terenkripsi yang keluar, atau saat sistem memakai kunci yang sama untuk mengenkripsi input dari pengguna.
') > 0;
UPDATE "Post" SET "content" = replace("content", '
## Coba sendiri
', '
## Coba sendiri

### Membaca asumsi setiap model
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'model-serangan-kriptografi-coa-kpa-cpa' AND "published" = 1 AND instr("content", '
## Coba sendiri
') > 0 AND instr("content", '### Membaca asumsi setiap model') = 0;

-- Cipher Klasik: Caesar, Homofonik, Vigenère, dan Playfair
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'Cipher Klasik: Caesar, Homophonic, Vigenère, dan Playfair Matriks 5×5' THEN 'Cipher Klasik: Caesar, Homofonik, Vigenère, dan Playfair' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS NULL THEN 'Cipher Klasik: Caesar, Homofonik, Vigenère, dan Playfair' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Membedah empat metode substitusi klasik dari pergeseran tetap Caesar sampai digram Playfair 5×5, lengkap dengan simulasi enkripsi, dekripsi, dan kuis 12 soal.' THEN 'Ikuti empat cara substitusi dalam cipher klasik, dari pergeseran huruf pada Caesar hingga pasangan huruf pada Playfair.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Penjelasan dan simulasi interaktif cipher klasik: Monoalphabetic (Caesar), Homophonic, Polyalphabetic (Vigenère), dan Polygram (Playfair 5×5).' THEN 'Ikuti empat cara substitusi dalam cipher klasik, dari pergeseran huruf pada Caesar hingga pasangan huruf pada Playfair.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'cipher-klasik-caesar-homophonic-vigenere-playfair' AND "published" = 1 AND ("title" IS 'Cipher Klasik: Caesar, Homophonic, Vigenère, dan Playfair Matriks 5×5' OR "seoTitle" IS NULL OR "summary" IS 'Membedah empat metode substitusi klasik dari pergeseran tetap Caesar sampai digram Playfair 5×5, lengkap dengan simulasi enkripsi, dekripsi, dan kuis 12 soal.' OR "metaDescription" IS 'Penjelasan dan simulasi interaktif cipher klasik: Monoalphabetic (Caesar), Homophonic, Polyalphabetic (Vigenère), dan Polygram (Playfair 5×5).');
UPDATE "Post" SET "content" = replace("content", 'Kalau baru masuk materi kriptografi, hampir semua buku mulai dari cipher klasik. Banyak mahasiswa sempat bertanya, "buat apa belajar Caesar atau Playfair kalau sekarang sudah ada AES?" Jawabannya sederhana: di cipher klasik kita bisa melihat langsung ide dasar penyandian — substitusi, pengacakan pola frekuensi, dan pemrosesan per blok — pakai kertas dan pensil, tanpa tenggelam dulu di operasi bit atau matriks Galois.', 'Cipher klasik mengubah pesan dengan aturan yang mudah diikuti. Contohnya, Caesar menggeser huruf dengan jarak tetap, sedangkan Playfair mengolah pasangan huruf. Metode ini berguna untuk memahami gagasan dasar substitusi sebelum mempelajari enkripsi modern.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'cipher-klasik-caesar-homophonic-vigenere-playfair' AND "published" = 1 AND instr("content", 'Kalau baru masuk materi kriptografi, hampir semua buku mulai dari cipher klasik. Banyak mahasiswa sempat bertanya, "buat apa belajar Caesar atau Playfair kalau sekarang sudah ada AES?" Jawabannya sederhana: di cipher klasik kita bisa melihat langsung ide dasar penyandian — substitusi, pengacakan pola frekuensi, dan pemrosesan per blok — pakai kertas dan pensil, tanpa tenggelam dulu di operasi bit atau matriks Galois.') > 0;
UPDATE "Post" SET "content" = replace("content", '
Karena alfabet punya 26 huruf sementara matriks 5×5 hanya berisi 25 sel, huruf `I` dan `J` digabung ke dalam satu sel (`J` diperlakukan sebagai `I`). Sebelum dienkripsi, pesan dipecah per dua huruf. Kalau ada dua huruf kembar dalam satu pasangan — seperti `LL` pada `HELLO` — atau panjang pesan ganjil di akhir, disisipkan huruf filler `X` (atau `Q` bila huruf kembarnya adalah `X`).
', '
Karena alfabet punya 26 huruf sementara matriks 5×5 hanya berisi 25 sel, huruf `I` dan `J` digabung ke dalam satu sel (`J` diperlakukan sebagai `I`). Sebelum dienkripsi, pesan dipecah per dua huruf. Kalau ada dua huruf kembar dalam satu pasangan, seperti `LL` pada `HELLO`, atau panjang pesan ganjil di akhir, disisipkan huruf filler `X` (atau `Q` bila huruf kembarnya adalah `X`).
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'cipher-klasik-caesar-homophonic-vigenere-playfair' AND "published" = 1 AND instr("content", '
Karena alfabet punya 26 huruf sementara matriks 5×5 hanya berisi 25 sel, huruf `I` dan `J` digabung ke dalam satu sel (`J` diperlakukan sebagai `I`). Sebelum dienkripsi, pesan dipecah per dua huruf. Kalau ada dua huruf kembar dalam satu pasangan — seperti `LL` pada `HELLO` — atau panjang pesan ganjil di akhir, disisipkan huruf filler `X` (atau `Q` bila huruf kembarnya adalah `X`).
') > 0;
UPDATE "Post" SET "content" = replace("content", '
## Coba sendiri
', '
## Coba sendiri

### Membandingkan aturan substitusi
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'cipher-klasik-caesar-homophonic-vigenere-playfair' AND "published" = 1 AND instr("content", '
## Coba sendiri
') > 0 AND instr("content", '### Membandingkan aturan substitusi') = 0;

-- Cara Kerja FTP: Koneksi Kontrol, Data, Aktif, dan Pasif
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'FTP Dual-Channel: Memahami Active (PORT) vs Passive (PASV) di Balik NAT' THEN 'Cara Kerja FTP: Koneksi Kontrol, Data, Aktif, dan Pasif' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS NULL THEN 'Cara Kerja FTP: Koneksi Kontrol, Data, Aktif, dan Pasif' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Mengapa FTP memisahkan Control Channel (Port 21) dan Data Channel, kenapa Active Mode sering gagal di balik firewall/NAT kampus, dan bagaimana Passive Mode menyelesaikannya.' THEN 'Kenali perbedaan koneksi kontrol dan data pada FTP, lalu bandingkan siapa yang memulai koneksi data dalam mode aktif dan pasif.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Penjelasan visual FTP Dual-Channel: perbedaan Active Mode (PORT) dan Passive Mode (PASV), kendala NAT/firewall, serta siklus 4 fase FTP.' THEN 'Kenali perbedaan koneksi kontrol dan data pada FTP, lalu bandingkan siapa yang memulai koneksi data dalam mode aktif dan pasif.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'ftp-dual-channel-active-passive' AND "published" = 1 AND ("title" IS 'FTP Dual-Channel: Memahami Active (PORT) vs Passive (PASV) di Balik NAT' OR "seoTitle" IS NULL OR "summary" IS 'Mengapa FTP memisahkan Control Channel (Port 21) dan Data Channel, kenapa Active Mode sering gagal di balik firewall/NAT kampus, dan bagaimana Passive Mode menyelesaikannya.' OR "metaDescription" IS 'Penjelasan visual FTP Dual-Channel: perbedaan Active Mode (PORT) dan Passive Mode (PASV), kendala NAT/firewall, serta siklus 4 fase FTP.');
UPDATE "Post" SET "content" = replace("content", 'Berbeda dengan HTTP yang mengirim perintah dan isi file di satu koneksi TCP yang sama, **FTP (File Transfer Protocol)** menggunakan arsitektur **Dual-Channel** yang memisahkan jalur perintah dan jalur transfer data. Konsep klasik ini sering memunculkan pertanyaan klasik di praktikum jaringan: *kenapa FTP kadang gagal transfer file saat mahasiswa memakai Wi-Fi kampus atau router rumah (NAT)?*', 'FTP menggunakan dua koneksi TCP. Koneksi kontrol membawa perintah, sedangkan koneksi data membawa file atau daftar direktori. Mode aktif dan pasif menentukan pihak yang membuka koneksi data, sehingga cara keduanya melewati firewall atau NAT juga berbeda.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'ftp-dual-channel-active-passive' AND "published" = 1 AND instr("content", 'Berbeda dengan HTTP yang mengirim perintah dan isi file di satu koneksi TCP yang sama, **FTP (File Transfer Protocol)** menggunakan arsitektur **Dual-Channel** yang memisahkan jalur perintah dan jalur transfer data. Konsep klasik ini sering memunculkan pertanyaan klasik di praktikum jaringan: *kenapa FTP kadang gagal transfer file saat mahasiswa memakai Wi-Fi kampus atau router rumah (NAT)?*') > 0;
UPDATE "Post" SET "content" = replace("content", '
## Coba sendiri
', '
## Coba sendiri

### Membedakan koneksi kontrol dan data
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'ftp-dual-channel-active-passive' AND "published" = 1 AND instr("content", '
## Coba sendiri
') > 0 AND instr("content", '### Membedakan koneksi kontrol dan data') = 0;

-- Cara Kerja SMTP: Alur Pengiriman Email dan Kode Status
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'SMTP: Alur Pengiriman Email, Envelope vs DATA, dan Kode 250/450/550' THEN 'Cara Kerja SMTP: Alur Pengiriman Email dan Kode Status' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS NULL THEN 'Cara Kerja SMTP: Alur Pengiriman Email dan Kode Status' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Perjalanan pesan email dari MUA ke Sender MTA, pencarian DNS MX, sesi TCP Port 25, perbedaan SMTP Envelope dan DATA, serta arti kode status sementara (4xx) dan permanen (5xx).' THEN 'Ikuti perjalanan email melalui SMTP, bedakan alamat pengiriman dan isi pesan, lalu pahami arti kode status 250, 450, dan 550.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Cara kerja protokol SMTP dalam mengirim email: alur MUA ke MTA, DNS MX, anatomi perintah DATA, serta kode status 250, 450, dan 550.' THEN 'Ikuti perjalanan email melalui SMTP, bedakan alamat pengiriman dan isi pesan, lalu pahami arti kode status 250, 450, dan 550.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'smtp-alur-pengiriman-email' AND "published" = 1 AND ("title" IS 'SMTP: Alur Pengiriman Email, Envelope vs DATA, dan Kode 250/450/550' OR "seoTitle" IS NULL OR "summary" IS 'Perjalanan pesan email dari MUA ke Sender MTA, pencarian DNS MX, sesi TCP Port 25, perbedaan SMTP Envelope dan DATA, serta arti kode status sementara (4xx) dan permanen (5xx).' OR "metaDescription" IS 'Cara kerja protokol SMTP dalam mengirim email: alur MUA ke MTA, DNS MX, anatomi perintah DATA, serta kode status 250, 450, dan 550.');
UPDATE "Post" SET "content" = replace("content", 'Saat kamu menekan tombol *Send* di aplikasi email, pesanmu tidak langsung melompat ke layar penerima. Ada protokol khusus bernama **SMTP (Simple Mail Transfer Protocol)** yang bertugas mendorong (*push*) surat dari pengirim ke server surat penerima melalui TCP Port `25` (antar server) atau Port `587` (pengiriman dari aplikasi klien).', 'Saat kamu mengirim email, pesan biasanya melewati beberapa server sebelum sampai ke penerima. SMTP mengatur penyerahan pesan antarsistem. Pada setiap langkah, kode status membantu server menentukan apakah pesan diterima, perlu dikirim ulang, atau ditolak.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'smtp-alur-pengiriman-email' AND "published" = 1 AND instr("content", 'Saat kamu menekan tombol *Send* di aplikasi email, pesanmu tidak langsung melompat ke layar penerima. Ada protokol khusus bernama **SMTP (Simple Mail Transfer Protocol)** yang bertugas mendorong (*push*) surat dari pengirim ke server surat penerima melalui TCP Port `25` (antar server) atau Port `587` (pengiriman dari aplikasi klien).') > 0;
UPDATE "Post" SET "content" = replace("content", '
- **`450` / `451` (4xx — Sementara)**: kotak surat sibuk atau terkena *greylisting*. Server pengirim **menyimpan pesan di antrean dan mencoba mengirim ulang nanti** (*retry*).
', '
- **`450` / `451` (4xx, Sementara)**: kotak surat sibuk atau terkena *greylisting*. Server pengirim **menyimpan pesan di antrean dan mencoba mengirim ulang nanti** (*retry*).
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'smtp-alur-pengiriman-email' AND "published" = 1 AND instr("content", '
- **`450` / `451` (4xx — Sementara)**: kotak surat sibuk atau terkena *greylisting*. Server pengirim **menyimpan pesan di antrean dan mencoba mengirim ulang nanti** (*retry*).
') > 0;
UPDATE "Post" SET "content" = replace("content", '
- **`550` / `554` (5xx — Permanen)**: alamat penerima tidak ada atau pesan ditolak filter spam. Server berhenti mencoba dan mengirim **Bounce Email** kembali ke pengirim.
', '
- **`550` / `554` (5xx, Permanen)**: alamat penerima tidak ada atau pesan ditolak filter spam. Server berhenti mencoba dan mengirim **Bounce Email** kembali ke pengirim.
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'smtp-alur-pengiriman-email' AND "published" = 1 AND instr("content", '
- **`550` / `554` (5xx — Permanen)**: alamat penerima tidak ada atau pesan ditolak filter spam. Server berhenti mencoba dan mengirim **Bounce Email** kembali ke pengirim.
') > 0;
UPDATE "Post" SET "content" = replace("content", '
## Coba sendiri
', '
## Coba sendiri

### Mengikuti perjalanan sebuah pesan
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'smtp-alur-pengiriman-email' AND "published" = 1 AND instr("content", '
## Coba sendiri
') > 0 AND instr("content", '### Mengikuti perjalanan sebuah pesan') = 0;

-- Cara Kerja HTTP Cookies untuk Menyimpan Sesi Pengguna
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'HTTP Cookies: Bagaimana Web yang Stateless Bisa Mengingat Pengguna' THEN 'Cara Kerja HTTP Cookies untuk Menyimpan Sesi Pengguna' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS NULL THEN 'Cara Kerja HTTP Cookies untuk Menyimpan Sesi Pengguna' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Mengenal mekanisme Set-Cookie dan header Cookie, simulasi masa berlaku (Max-Age) dan pencabutan sesi di server, serta perlindungan HttpOnly, Secure, dan SameSite.' THEN 'Pahami bagaimana HTTP Cookies menjaga sesi login, kapan sesi berakhir, serta fungsi atribut HttpOnly, Secure, dan SameSite.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Penjelasan mudah HTTP Cookies: siklus Set-Cookie, pengiriman otomatis Cookie, simulasi Cookie Expired, dan privasi Third-Party Cookie.' THEN 'Pahami bagaimana HTTP Cookies menjaga sesi login, kapan sesi berakhir, serta fungsi atribut HttpOnly, Secure, dan SameSite.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'http-cookies-stateless-session' AND "published" = 1 AND ("title" IS 'HTTP Cookies: Bagaimana Web yang Stateless Bisa Mengingat Pengguna' OR "seoTitle" IS NULL OR "summary" IS 'Mengenal mekanisme Set-Cookie dan header Cookie, simulasi masa berlaku (Max-Age) dan pencabutan sesi di server, serta perlindungan HttpOnly, Secure, dan SameSite.' OR "metaDescription" IS 'Penjelasan mudah HTTP Cookies: siklus Set-Cookie, pengiriman otomatis Cookie, simulasi Cookie Expired, dan privasi Third-Party Cookie.');
UPDATE "Post" SET "content" = replace("content", 'Salah satu sifat dasar HTTP adalah **stateless**: server memperlakukan setiap request seolah-olah datang dari orang asing yang baru pertama kali berkunjung. Sifat ini membuat arsitektur server mudah diskalakan, tetapi menimbulkan masalah praktis—bagaimana portal akademik atau toko *online* bisa mengingat bahwa kamu sudah login dan menaruh barang di keranjang?', 'HTTP bersifat stateless. Artinya, sebuah permintaan tidak otomatis membawa riwayat permintaan sebelumnya. Agar pengguna tetap masuk saat berpindah halaman, situs dapat menyimpan pengenal sesi di browser melalui cookie, lalu mencocokkannya dengan sesi yang tersimpan di server. Pengenal ini juga berguna saat situs perlu mengenali keranjang belanja pengguna.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'http-cookies-stateless-session' AND "published" = 1 AND instr("content", 'Salah satu sifat dasar HTTP adalah **stateless**: server memperlakukan setiap request seolah-olah datang dari orang asing yang baru pertama kali berkunjung. Sifat ini membuat arsitektur server mudah diskalakan, tetapi menimbulkan masalah praktis—bagaimana portal akademik atau toko *online* bisa mengingat bahwa kamu sudah login dan menaruh barang di keranjang?') > 0;
UPDATE "Post" SET "content" = replace("content", '
## Coba sendiri
', '
## Coba sendiri

### Menguji masa berlaku sesi
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'http-cookies-stateless-session' AND "published" = 1 AND instr("content", '
## Coba sendiri
') > 0 AND instr("content", '### Menguji masa berlaku sesi') = 0;
UPDATE "Post" SET "content" = replace("content", '## Coba sendiri', 'Sesi tersimpan di server, sedangkan browser biasanya hanya memegang pengenalnya. Saat pengguna keluar, server perlu mencabut sesi tersebut. Penghapusan cookie di browser mencegah pengenal dikirim lagi dari browser itu, tetapi operasi tersebut berbeda dari pencabutan sesi.

## Coba sendiri'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'http-cookies-stateless-session' AND "published" = 1 AND instr("content", '## Coba sendiri') > 0 AND instr("content", 'Sesi tersimpan di server, sedangkan') = 0;

-- Cara Kerja Web Cache, Conditional GET, dan Status 304
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'Web Cache dan Conditional GET: Menghemat Bandwidth dengan Status 304' THEN 'Cara Kerja Web Cache, Conditional GET, dan Status 304' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS NULL THEN 'Cara Kerja Web Cache, Conditional GET, dan Status 304' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Cara Proxy Cache melayani permintaan lewat Cache Hit, menangani Cache Miss, dan memvalidasi objek kedaluwarsa dengan If-Modified-Since serta ETag (304 vs 200 OK).' THEN 'Pelajari kapan web cache bisa memakai salinan yang tersimpan dan bagaimana status 304 menghindari pengunduhan ulang file yang sama.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Simulasi interaktif Web Cache: perbedaan Cache Hit, Cache Miss, dan Conditional GET (304 Not Modified vs 200 OK).' THEN 'Pelajari kapan web cache bisa memakai salinan yang tersimpan dan bagaimana status 304 menghindari pengunduhan ulang file yang sama.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'web-cache-conditional-get-304' AND "published" = 1 AND ("title" IS 'Web Cache dan Conditional GET: Menghemat Bandwidth dengan Status 304' OR "seoTitle" IS NULL OR "summary" IS 'Cara Proxy Cache melayani permintaan lewat Cache Hit, menangani Cache Miss, dan memvalidasi objek kedaluwarsa dengan If-Modified-Since serta ETag (304 vs 200 OK).' OR "metaDescription" IS 'Simulasi interaktif Web Cache: perbedaan Cache Hit, Cache Miss, dan Conditional GET (304 Not Modified vs 200 OK).');
UPDATE "Post" SET "content" = replace("content", 'Bayangkan seribu mahasiswa di satu kampus mengunduh file PDF silabus yang sama pada jam yang sama. Tanpa mekanisme *caching*, seribu permintaan itu harus menyeberangi internet menuju Origin Server dan mengunduh file yang identik berulang kali. **Web Cache** (baik di browser maupun di *Proxy Cache* jaringan) hadir untuk memangkas beban dan latensi itu.', 'Jika seribu mahasiswa mengunduh silabus yang sama, server bisa mengirim file yang sama berulang kali. Web cache menyimpan salinan yang dapat dipakai kembali. Ketika salinan perlu divalidasi, server cukup memberi tahu apakah file berubah. Jika tetap sama, salinan itu bisa digunakan lagi.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'web-cache-conditional-get-304' AND "published" = 1 AND instr("content", 'Bayangkan seribu mahasiswa di satu kampus mengunduh file PDF silabus yang sama pada jam yang sama. Tanpa mekanisme *caching*, seribu permintaan itu harus menyeberangi internet menuju Origin Server dan mengunduh file yang identik berulang kali. **Web Cache** (baik di browser maupun di *Proxy Cache* jaringan) hadir untuk memangkas beban dan latensi itu.') > 0;
UPDATE "Post" SET "content" = replace("content", '
- **Cache Hit**: salinan ada di Proxy dan masa berlakunya (`Cache-Control: max-age`) masih aktif. Proxy langsung membalas `200 OK` dari penyimpanan lokal—**0 request ke Origin**.
', '
- **Cache Hit**: salinan ada di Proxy dan masa berlakunya (`Cache-Control: max-age`) masih aktif. Proxy langsung membalas `200 OK` dari penyimpanan lokal, **0 request ke Origin**.
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'web-cache-conditional-get-304' AND "published" = 1 AND instr("content", '
- **Cache Hit**: salinan ada di Proxy dan masa berlakunya (`Cache-Control: max-age`) masih aktif. Proxy langsung membalas `200 OK` dari penyimpanan lokal—**0 request ke Origin**.
') > 0;
UPDATE "Post" SET "content" = replace("content", '
Pilih empat skenario di simulator di bawah—**Cache Hit**, **Cache Miss**, **Conditional GET 304**, dan **Conditional GET 200**—lalu perhatikan metrik *Request ke Origin* dan *Payload Body Origin* pada setiap langkahnya.
', '
Pilih empat skenario di simulator di bawah, **Cache Hit**, **Cache Miss**, **Conditional GET 304**, dan **Conditional GET 200**, lalu perhatikan metrik *Request ke Origin* dan *Payload Body Origin* pada setiap langkahnya.
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'web-cache-conditional-get-304' AND "published" = 1 AND instr("content", '
Pilih empat skenario di simulator di bawah—**Cache Hit**, **Cache Miss**, **Conditional GET 304**, dan **Conditional GET 200**—lalu perhatikan metrik *Request ke Origin* dan *Payload Body Origin* pada setiap langkahnya.
') > 0;
UPDATE "Post" SET "content" = replace("content", '
## Coba sendiri
', '
## Coba sendiri

### Membaca permintaan dan ukuran data
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'web-cache-conditional-get-304' AND "published" = 1 AND instr("content", '
## Coba sendiri
') > 0 AND instr("content", '### Membaca permintaan dan ukuran data') = 0;
UPDATE "Post" SET "content" = replace("content", '## Coba sendiri', 'Bagi browser, status dari proxy bisa berbeda dari status yang diterima proxy. Jika server asal membalas dengan status 304, proxy dapat meneruskan isi file dari cache kepada browser. Jadi, angka nol pada ukuran data dari server asal menunjukkan bahwa file tidak dikirim ulang melewati jaringan tersebut.

## Coba sendiri'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'web-cache-conditional-get-304' AND "published" = 1 AND instr("content", '## Coba sendiri') > 0 AND instr("content", 'Bagi browser, status dari proxy') = 0;

-- Cara Kerja HTTP: Permintaan, Respons, dan Koneksi
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'Protokol HTTP: Request/Response, Persistent RTT, hingga HTTP/3 QUIC' THEN 'Cara Kerja HTTP: Permintaan, Respons, dan Koneksi' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS NULL THEN 'Cara Kerja HTTP: Permintaan, Respons, dan Koneksi' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Membedah anatomi pesan HTTP, menghitung RTT pada koneksi Non-Persistent vs Persistent, serta melihat langsung mengapa HTTP/3 (QUIC) mengatasi TCP HOL Blocking di HTTP/2.' THEN 'Pelajari cara HTTP mengirim permintaan dan respons, dampak penggunaan ulang koneksi, serta perbedaan HTTP/1.1, HTTP/2, dan HTTP/3.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Panduan lengkap protokol HTTP: method dan status code, perbandingan RTT Non-Persistent vs Persistent, hingga evolusi HTTP/1.1, HTTP/2, dan HTTP/3 QUIC.' THEN 'Pelajari cara HTTP mengirim permintaan dan respons, dampak penggunaan ulang koneksi, serta perbedaan HTTP/1.1, HTTP/2, dan HTTP/3.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'http-request-response-persistent-evolusi' AND "published" = 1 AND ("title" IS 'Protokol HTTP: Request/Response, Persistent RTT, hingga HTTP/3 QUIC' OR "seoTitle" IS NULL OR "summary" IS 'Membedah anatomi pesan HTTP, menghitung RTT pada koneksi Non-Persistent vs Persistent, serta melihat langsung mengapa HTTP/3 (QUIC) mengatasi TCP HOL Blocking di HTTP/2.' OR "metaDescription" IS 'Panduan lengkap protokol HTTP: method dan status code, perbandingan RTT Non-Persistent vs Persistent, hingga evolusi HTTP/1.1, HTTP/2, dan HTTP/3 QUIC.');
UPDATE "Post" SET "content" = replace("content", 'Setiap halaman web, API mobile, hingga gambar profil yang kamu buka setiap hari berjalan di atas **HTTP (Hypertext Transfer Protocol)**. Meski terlihat sederhana—"browser minta, server balas"—desain koneksi HTTP terus berevolusi dari HTTP/1.0, HTTP/1.1, HTTP/2, hingga HTTP/3 demi memangkas latensi.', 'Saat membuka situs, browser mengirim permintaan HTTP dan menerima respons dari server. Satu halaman biasanya membutuhkan beberapa permintaan untuk teks, gambar, dan berkas lainnya. Cara browser memakai ulang koneksi ikut menentukan berapa lama semua bagian itu tiba.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'http-request-response-persistent-evolusi' AND "published" = 1 AND instr("content", 'Setiap halaman web, API mobile, hingga gambar profil yang kamu buka setiap hari berjalan di atas **HTTP (Hypertext Transfer Protocol)**. Meski terlihat sederhana—"browser minta, server balas"—desain koneksi HTTP terus berevolusi dari HTTP/1.0, HTTP/1.1, HTTP/2, hingga HTTP/3 demi memangkas latensi.') > 0;
UPDATE "Post" SET "content" = replace("content", '
Perhatikan sifat **Safe** dan **Idempotent**: `GET` dan `HEAD` aman karena hanya membaca data, sementara `PUT` dan `DELETE` bersifat *idempotent*—mengirimnya berkali-kali menghasilkan kondisi akhir yang sama di server, berbeda dengan `POST` yang bisa membuat data ganda.
', '
Perhatikan sifat **Safe** dan **Idempotent**: `GET` dan `HEAD` aman karena hanya membaca data, sementara `PUT` dan `DELETE` bersifat *idempotent*, mengirimnya berkali-kali menghasilkan kondisi akhir yang sama di server, berbeda dengan `POST` yang bisa membuat data ganda.
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'http-request-response-persistent-evolusi' AND "published" = 1 AND instr("content", '
Perhatikan sifat **Safe** dan **Idempotent**: `GET` dan `HEAD` aman karena hanya membaca data, sementara `PUT` dan `DELETE` bersifat *idempotent*—mengirimnya berkali-kali menghasilkan kondisi akhir yang sama di server, berbeda dengan `POST` yang bisa membuat data ganda.
') > 0;
UPDATE "Post" SET "content" = replace("content", '
## Coba sendiri
', '
## Coba sendiri

### Menelusuri permintaan dan respons
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'http-request-response-persistent-evolusi' AND "published" = 1 AND instr("content", '
## Coba sendiri
') > 0 AND instr("content", '### Menelusuri permintaan dan respons') = 0;

-- Cara Kerja DNS: Pencarian Alamat IP, Cache, dan DNSSEC
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'DNS: Cara Kerja Iterative vs Recursive, Cache, DNSSEC, dan CLI dig' THEN 'Cara Kerja DNS: Pencarian Alamat IP, Cache, dan DNSSEC' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS NULL THEN 'Cara Kerja DNS: Pencarian Alamat IP, Cache, dan DNSSEC' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Bagaimana domain diterjemahkan ke alamat IP lewat hierarki Root, TLD, dan Authoritative, perbedaan query Recursive vs Iterative, serta simulasi nslookup dan dig.' THEN 'Ikuti cara DNS mencari alamat IP dari nama domain, pahami peran cache, dan bedakan pencarian rekursif dengan pencarian iteratif.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Penjelasan lengkap cara kerja DNS: hierarki server, query iterative vs recursive, caching TTL, DNSSEC, serta simulasi dig dan nslookup.' THEN 'Ikuti cara DNS mencari alamat IP dari nama domain, pahami peran cache, dan bedakan pencarian rekursif dengan pencarian iteratif.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'dns-cara-kerja-iterative-recursive-cli' AND "published" = 1 AND ("title" IS 'DNS: Cara Kerja Iterative vs Recursive, Cache, DNSSEC, dan CLI dig' OR "seoTitle" IS NULL OR "summary" IS 'Bagaimana domain diterjemahkan ke alamat IP lewat hierarki Root, TLD, dan Authoritative, perbedaan query Recursive vs Iterative, serta simulasi nslookup dan dig.' OR "metaDescription" IS 'Penjelasan lengkap cara kerja DNS: hierarki server, query iterative vs recursive, caching TTL, DNSSEC, serta simulasi dig dan nslookup.');
UPDATE "Post" SET "content" = replace("content", 'Manusia jauh lebih mudah mengingat nama seperti `ilhamfirmanashari.my.id` daripada deretan angka IP seperti `203.0.113.10`. Namun router di internet hanya mengerti alamat IP untuk meneruskan paket. Di sinilah **DNS (Domain Name System)** bekerja sebagai buku telepon terdistribusi internet.', 'Nama domain mudah diingat manusia, sedangkan perangkat jaringan memakai alamat IP untuk mengirim data. DNS membantu menemukan alamat IP yang berkaitan dengan sebuah nama domain. Simulasi menunjukkan siapa yang menjawab, server mana yang ditanya berikutnya, dan kapan jawaban lama di cache bisa dipakai.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'dns-cara-kerja-iterative-recursive-cli' AND "published" = 1 AND instr("content", 'Manusia jauh lebih mudah mengingat nama seperti `ilhamfirmanashari.my.id` daripada deretan angka IP seperti `203.0.113.10`. Namun router di internet hanya mengerti alamat IP untuk meneruskan paket. Di sinilah **DNS (Domain Name System)** bekerja sebagai buku telepon terdistribusi internet.') > 0;
UPDATE "Post" SET "content" = replace("content", '
## Coba sendiri
', '
## Coba sendiri

### Menelusuri jawaban DNS
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'dns-cara-kerja-iterative-recursive-cli' AND "published" = 1 AND instr("content", '
## Coba sendiri
') > 0 AND instr("content", '### Menelusuri jawaban DNS') = 0;

-- Perbedaan URI, URL, dan URN dalam Alamat Web
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'URI, URL, dan URN: Anatomi Alamat Web dan Cara Browser Memecahnya' THEN 'Perbedaan URI, URL, dan URN dalam Alamat Web' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS NULL THEN 'Perbedaan URI, URL, dan URN dalam Alamat Web' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Catatan kuliah Jaringan Komputer tentang perbedaan URI, URL, dan URN, bedah komponen scheme, host, port, path, query, serta fragment (#), dilengkapi simulator interaktif.' THEN 'Bedakan URI, URL, dan URN, lalu kenali bagian alamat web seperti protokol, domain, jalur, parameter, dan fragmen.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Memahami URI, URL, dan URN, anatomi lengkap URL, serta alur browser mengubah URL menjadi permintaan DNS dan HTTP lewat simulator interaktif.' THEN 'Bedakan URI, URL, dan URN, lalu kenali bagian alamat web seperti protokol, domain, jalur, parameter, dan fragmen.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'uri-url-urn-anatomi-alamat-web' AND "published" = 1 AND ("title" IS 'URI, URL, dan URN: Anatomi Alamat Web dan Cara Browser Memecahnya' OR "seoTitle" IS NULL OR "summary" IS 'Catatan kuliah Jaringan Komputer tentang perbedaan URI, URL, dan URN, bedah komponen scheme, host, port, path, query, serta fragment (#), dilengkapi simulator interaktif.' OR "metaDescription" IS 'Memahami URI, URL, dan URN, anatomi lengkap URL, serta alur browser mengubah URL menjadi permintaan DNS dan HTTP lewat simulator interaktif.');
UPDATE "Post" SET "content" = replace("content", 'Setiap kali kamu mengetik alamat situs di browser, sebaris teks pendek itu langsung memicu serangkaian proses di jaringan: pemecahan komponen alamat, pencarian alamat IP di DNS, hingga pembuatan paket HTTP Request. Di kelas Jaringan Komputer, banyak mahasiswa memakai istilah **URI**, **URL**, dan **URN** secara bergantian seolah ketiganya sama persis—padahal masing-masing punya peran berbeda.', 'Sebuah alamat web dapat memuat protokol, nama domain, jalur, parameter, dan fragmen. Browser memakai bagian-bagian itu untuk menentukan tujuan permintaan dan cara membuka halaman. Memahami perbedaan URI, URL, dan URN membantu menjelaskan bagian mana yang menamai sumber daya dan bagian mana yang menunjukkan lokasinya.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'uri-url-urn-anatomi-alamat-web' AND "published" = 1 AND instr("content", 'Setiap kali kamu mengetik alamat situs di browser, sebaris teks pendek itu langsung memicu serangkaian proses di jaringan: pemecahan komponen alamat, pencarian alamat IP di DNS, hingga pembuatan paket HTTP Request. Di kelas Jaringan Komputer, banyak mahasiswa memakai istilah **URI**, **URL**, dan **URN** secara bergantian seolah ketiganya sama persis—padahal masing-masing punya peran berbeda.') > 0;
UPDATE "Post" SET "content" = replace("content", '
- **`#reviews`** (*Fragment*): penanda bagian di dalam dokumen HTML. Bagian ini **tidak pernah dikirim ke server** di baris `GET` HTTP—browser menyimpannya untuk langsung menggulir halaman ke elemen `#reviews` setelah HTML selesai dimuat.
', '
- **`#reviews`** (*Fragment*): penanda bagian di dalam dokumen HTML. Bagian ini **tidak pernah dikirim ke server** di baris `GET` HTTP, browser menyimpannya untuk langsung menggulir halaman ke elemen `#reviews` setelah HTML selesai dimuat.
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'uri-url-urn-anatomi-alamat-web' AND "published" = 1 AND instr("content", '
- **`#reviews`** (*Fragment*): penanda bagian di dalam dokumen HTML. Bagian ini **tidak pernah dikirim ke server** di baris `GET` HTTP—browser menyimpannya untuk langsung menggulir halaman ke elemen `#reviews` setelah HTML selesai dimuat.
') > 0;
UPDATE "Post" SET "content" = replace("content", '
## Coba sendiri
', '
## Coba sendiri

### Membedah alamat web di simulator
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'uri-url-urn-anatomi-alamat-web' AND "published" = 1 AND instr("content", '
## Coba sendiri
') > 0 AND instr("content", '### Membedah alamat web di simulator') = 0;

-- Cara Kerja Blockchain dari Hash hingga Konsensus
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'Blockchain: Cara Kerja dari Hash sampai Konsensus' THEN 'Cara Kerja Blockchain dari Hash hingga Konsensus' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS NULL THEN 'Cara Kerja Blockchain dari Hash hingga Konsensus' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Buku kas yang dipegang semua orang dan nggak bisa ditulis ulang diam-diam. Bongkar cara kerja blockchain dari hash, blok, pohon Merkle, tanda tangan digital, sampai proof of work, fork, serangan 51%, dan proof of stake, dengan simulator yang menghitung semuanya sungguhan.' THEN 'Pelajari cara blockchain menghubungkan blok dengan hash, memeriksa transaksi, dan menyepakati riwayat transaksi bersama.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Cara kerja blockchain dijelaskan dari bawah: SHA-256, blok dan rantai, pohon Merkle, tanda tangan ECDSA, proof of work, fork, serangan 51%, dan proof of stake, lengkap dengan simulator interaktif.' THEN 'Pelajari cara blockchain menghubungkan blok dengan hash, memeriksa transaksi, dan menyepakati riwayat transaksi bersama.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'blockchain-cara-kerja-hash-sampai-konsensus' AND "published" = 1 AND ("title" IS 'Blockchain: Cara Kerja dari Hash sampai Konsensus' OR "seoTitle" IS NULL OR "summary" IS 'Buku kas yang dipegang semua orang dan nggak bisa ditulis ulang diam-diam. Bongkar cara kerja blockchain dari hash, blok, pohon Merkle, tanda tangan digital, sampai proof of work, fork, serangan 51%, dan proof of stake, dengan simulator yang menghitung semuanya sungguhan.' OR "metaDescription" IS 'Cara kerja blockchain dijelaskan dari bawah: SHA-256, blok dan rantai, pohon Merkle, tanda tangan ECDSA, proof of work, fork, serangan 51%, dan proof of stake, lengkap dengan simulator interaktif.');
UPDATE "Post" SET "content" = replace("content", 'Bayangin arisan di kantor yang uangnya dicatat bendahara di satu buku. Semua orang percaya buku itu karena bendaharanya jujur. Suatu hari ada yang bilang "perasaan aku sudah bayar bulan lalu", bendahara membuka bukunya, dan angka di halaman itu ternyata sudah dicoret dan ditulis ulang. Nggak ada yang bisa membuktikan siapa yang benar, karena satu-satunya salinan catatan itu ada di tangan satu orang.', 'Bayangkan beberapa orang memegang salinan buku kas yang sama. Jika salah satu salinan berbeda, mereka perlu cara untuk memeriksa perubahan dan menyepakati urutan catatan. Blockchain menghadapi persoalan serupa dengan hash, aturan pemeriksaan transaksi, dan mekanisme konsensus.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'blockchain-cara-kerja-hash-sampai-konsensus' AND "published" = 1 AND instr("content", 'Bayangin arisan di kantor yang uangnya dicatat bendahara di satu buku. Semua orang percaya buku itu karena bendaharanya jujur. Suatu hari ada yang bilang "perasaan aku sudah bayar bulan lalu", bendahara membuka bukunya, dan angka di halaman itu ternyata sudah dicoret dan ditulis ulang. Nggak ada yang bisa membuktikan siapa yang benar, karena satu-satunya salinan catatan itu ada di tangan satu orang.') > 0;
UPDATE "Post" SET "content" = replace("content", '
## Coba sendiri
', '
## Coba sendiri

### Memeriksa hubungan antarblok
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'blockchain-cara-kerja-hash-sampai-konsensus' AND "published" = 1 AND instr("content", '
## Coba sendiri
') > 0 AND instr("content", '### Memeriksa hubungan antarblok') = 0;

-- Cara Kerja Routing: Static Routing, RIP, OSPF, dan BGP
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'Static Routing, RIP, OSPF, dan BGP: Dari Mana Router Tahu Jalan' THEN 'Cara Kerja Routing: Static Routing, RIP, OSPF, dan BGP' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS NULL THEN 'Cara Kerja Routing: Static Routing, RIP, OSPF, dan BGP' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Satu topologi dengan tiga router, tiga switch, dan enam PC (ditambah router keempat untuk iBGP di tab BGP) untuk membandingkan empat cara router mengisi tabel routing, lengkap dengan simulator terminal Cisco IOS, pesan protokol yang berjalan di kabel, dan kabel yang bisa dicabut.' THEN 'Bandingkan cara router memilih jalur dengan static routing, RIP, OSPF, dan BGP melalui satu topologi jaringan interaktif.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Static routing, RIP, OSPF, dan BGP dijelaskan lewat satu topologi tiga router dengan simulator Cisco IOS interaktif: tabel routing, AD, jebakan auto-summary, adjacency OSPF, AS_PATH BGP, iBGP dengan next-hop-self, dan failover.' THEN 'Bandingkan cara router memilih jalur dengan static routing, RIP, OSPF, dan BGP melalui satu topologi jaringan interaktif.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'static-routing-rip-ospf-bgp-cisco' AND "published" = 1 AND ("title" IS 'Static Routing, RIP, OSPF, dan BGP: Dari Mana Router Tahu Jalan' OR "seoTitle" IS NULL OR "summary" IS 'Satu topologi dengan tiga router, tiga switch, dan enam PC (ditambah router keempat untuk iBGP di tab BGP) untuk membandingkan empat cara router mengisi tabel routing, lengkap dengan simulator terminal Cisco IOS, pesan protokol yang berjalan di kabel, dan kabel yang bisa dicabut.' OR "metaDescription" IS 'Static routing, RIP, OSPF, dan BGP dijelaskan lewat satu topologi tiga router dengan simulator Cisco IOS interaktif: tabel routing, AD, jebakan auto-summary, adjacency OSPF, AS_PATH BGP, iBGP dengan next-hop-self, dan failover.');
UPDATE "Post" SET "content" = replace("content", 'Setiap kali mahasiswa bertanya "kenapa ping-nya tidak sampai", jawabannya hampir selalu ada di tabel routing salah satu router. Router tidak punya peta jaringan. Ia hanya punya daftar: untuk alamat tujuan seperti ini, kirim ke tetangga yang itu. Dari mana daftar itu berasal adalah satu-satunya hal yang membedakan static routing, RIP, OSPF, dan BGP.', 'Router memakai tabel routing untuk menentukan ke mana sebuah paket diteruskan. Isinya dapat diatur manual atau dipelajari melalui protokol. Praktikum ini membandingkan static routing, RIP, OSPF, dan BGP pada topologi yang sama agar perubahan rute lebih mudah diamati.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'static-routing-rip-ospf-bgp-cisco' AND "published" = 1 AND instr("content", 'Setiap kali mahasiswa bertanya "kenapa ping-nya tidak sampai", jawabannya hampir selalu ada di tabel routing salah satu router. Router tidak punya peta jaringan. Ia hanya punya daftar: untuk alamat tujuan seperti ini, kirim ke tetangga yang itu. Dari mana daftar itu berasal adalah satu-satunya hal yang membedakan static routing, RIP, OSPF, dan BGP.') > 0;

-- Cara Kerja VLAN, Trunk, dan Inter-VLAN Routing
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'VLAN, Trunk, dan Inter-VLAN Routing dari Sisi Frame' THEN 'Cara Kerja VLAN, Trunk, dan Inter-VLAN Routing' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS NULL THEN 'Cara Kerja VLAN, Trunk, dan Inter-VLAN Routing' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Catatan praktikum Jaringan Komputer yang mengikuti frame dari PC sampai router: VLAN dan port access, trunk 802.1Q, router-on-a-stick, dan switch layer 3 dengan SVI. Dilengkapi simulator dengan terminal IOS dan paket ARP serta ICMP yang berjalan di topologi.' THEN 'Ikuti perjalanan frame dari port access ke trunk dan pahami cara router memungkinkan perangkat di dua VLAN berbeda berkomunikasi.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'VLAN, trunk 802.1Q, router-on-a-stick, dan SVI dijelaskan lewat frame yang berjalan, dengan simulator terminal Cisco IOS yang bisa diketik langsung.' THEN 'Ikuti perjalanan frame dari port access ke trunk dan pahami cara router memungkinkan perangkat di dua VLAN berbeda berkomunikasi.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'vlan-trunk-inter-vlan-routing-cisco' AND "published" = 1 AND ("title" IS 'VLAN, Trunk, dan Inter-VLAN Routing dari Sisi Frame' OR "seoTitle" IS NULL OR "summary" IS 'Catatan praktikum Jaringan Komputer yang mengikuti frame dari PC sampai router: VLAN dan port access, trunk 802.1Q, router-on-a-stick, dan switch layer 3 dengan SVI. Dilengkapi simulator dengan terminal IOS dan paket ARP serta ICMP yang berjalan di topologi.' OR "metaDescription" IS 'VLAN, trunk 802.1Q, router-on-a-stick, dan SVI dijelaskan lewat frame yang berjalan, dengan simulator terminal Cisco IOS yang bisa diketik langsung.');
UPDATE "Post" SET "content" = replace("content", 'Hampir semua mahasiswa bisa menjawab "VLAN itu memisahkan broadcast domain". Kalau saya lanjutkan dengan "lalu kenapa PC di VLAN 10 tidak bisa mengirim ping ke PC di VLAN 20 padahal tersambung ke switch yang sama?", jawabannya biasanya berhenti di "karena beda VLAN". Jawaban itu benar, tapi tidak menjelaskan apa-apa. Yang menjelaskan adalah apa yang terjadi pada frame, dari kabel PC sampai ke router dan kembali.', 'Dua komputer yang terhubung ke switch yang sama belum tentu berada di jaringan yang sama. VLAN membagi jaringan secara logis. Praktikum ini mengikuti perjalanan frame melalui port access, trunk, dan router agar peran masing-masing terlihat.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'vlan-trunk-inter-vlan-routing-cisco' AND "published" = 1 AND instr("content", 'Hampir semua mahasiswa bisa menjawab "VLAN itu memisahkan broadcast domain". Kalau saya lanjutkan dengan "lalu kenapa PC di VLAN 10 tidak bisa mengirim ping ke PC di VLAN 20 padahal tersambung ke switch yang sama?", jawabannya biasanya berhenti di "karena beda VLAN". Jawaban itu benar, tapi tidak menjelaskan apa-apa. Yang menjelaskan adalah apa yang terjadi pada frame, dari kabel PC sampai ke router dan kembali.') > 0;

-- Dijkstra dan Bellman-Ford untuk Routing Jaringan
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'Dijkstra dan Bellman-Ford: Dua Cara Router Memilih Jalan' THEN 'Dijkstra dan Bellman-Ford untuk Routing Jaringan' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS NULL THEN 'Dijkstra dan Bellman-Ford untuk Routing Jaringan' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Catatan kuliah Jaringan Komputer tentang dua algoritma rute terpendek dan di mana keduanya hidup di jaringan nyata: Dijkstra di OSPF, Bellman-Ford yang terdistribusi di RIP, termasuk link putus dan count-to-infinity. Dilengkapi simulator yang bisa dijalankan langsung.' THEN 'Bandingkan cara algoritma Dijkstra dan Bellman-Ford mencari rute, lalu lihat bagaimana perbedaannya memengaruhi pemilihan jalur.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Dijkstra dan Bellman-Ford dalam routing jaringan: cara kerja, OSPF dan RIP, count-to-infinity, dilengkapi simulator interaktif langkah demi langkah.' THEN 'Bandingkan cara algoritma Dijkstra dan Bellman-Ford mencari rute, lalu lihat bagaimana perbedaannya memengaruhi pemilihan jalur.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'dijkstra-bellman-ford-routing-jaringan' AND "published" = 1 AND ("title" IS 'Dijkstra dan Bellman-Ford: Dua Cara Router Memilih Jalan' OR "seoTitle" IS NULL OR "summary" IS 'Catatan kuliah Jaringan Komputer tentang dua algoritma rute terpendek dan di mana keduanya hidup di jaringan nyata: Dijkstra di OSPF, Bellman-Ford yang terdistribusi di RIP, termasuk link putus dan count-to-infinity. Dilengkapi simulator yang bisa dijalankan langsung.' OR "metaDescription" IS 'Dijkstra dan Bellman-Ford dalam routing jaringan: cara kerja, OSPF dan RIP, count-to-infinity, dilengkapi simulator interaktif langkah demi langkah.');
UPDATE "Post" SET "content" = replace("content", 'Di mata kuliah Algoritma, Dijkstra dan Bellman-Ford biasanya diajarkan sebagai dua cara mencari jalur terpendek di graf, lengkap dengan simpul A sampai F dan angka di tiap garis. Di Jaringan Komputer, graf yang sama muncul lagi, tapi sekarang simpulnya adalah router, garisnya adalah kabel, dan jawabannya menentukan ke mana paketmu benar-benar pergi. Hampir semua mahasiswa baru sadar kedua materi itu satu keluarga ketika saya menaruh keduanya berdampingan.', 'Di dalam graf, Dijkstra dan Bellman-Ford sama-sama membantu mencari jalur dengan biaya terendah. Dalam jaringan, simpul dapat mewakili router dan garis mewakili sambungan. Praktikum ini menunjukkan bagaimana kedua algoritma sampai pada pilihan jalur.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'dijkstra-bellman-ford-routing-jaringan' AND "published" = 1 AND instr("content", 'Di mata kuliah Algoritma, Dijkstra dan Bellman-Ford biasanya diajarkan sebagai dua cara mencari jalur terpendek di graf, lengkap dengan simpul A sampai F dan angka di tiap garis. Di Jaringan Komputer, graf yang sama muncul lagi, tapi sekarang simpulnya adalah router, garisnya adalah kabel, dan jawabannya menentukan ke mana paketmu benar-benar pergi. Hampir semua mahasiswa baru sadar kedua materi itu satu keluarga ketika saya menaruh keduanya berdampingan.') > 0;

-- Socket Programming dengan TCP dan UDP di Python
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'Socket Programming TCP dan UDP, Dilihat dari Sisi Paketnya' THEN 'Socket Programming dengan TCP dan UDP di Python' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS NULL THEN 'Socket Programming dengan TCP dan UDP di Python' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Catatan praktikum Jaringan Komputer: program echo UDP dan TCP dalam Python, apa yang sebenarnya lewat di jaringan, kenapa UDP bisa diam saja saat server mati, dan siapa yang menanggung TIME_WAIT. Dilengkapi simulator yang bisa dijalankan langsung.' THEN 'Pahami perbedaan TCP dan UDP dengan membandingkan program echo di Python serta paket yang terlihat dalam simulator jaringan.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Catatan praktikum socket programming: apa yang lewat di jaringan saat program echo UDP dan TCP Python berjalan, lengkap dengan simulator interaktif.' THEN 'Pahami perbedaan TCP dan UDP dengan membandingkan program echo di Python serta paket yang terlihat dalam simulator jaringan.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'socket-programming-tcp-udp-simulator' AND "published" = 1 AND ("title" IS 'Socket Programming TCP dan UDP, Dilihat dari Sisi Paketnya' OR "seoTitle" IS NULL OR "summary" IS 'Catatan praktikum Jaringan Komputer: program echo UDP dan TCP dalam Python, apa yang sebenarnya lewat di jaringan, kenapa UDP bisa diam saja saat server mati, dan siapa yang menanggung TIME_WAIT. Dilengkapi simulator yang bisa dijalankan langsung.' OR "metaDescription" IS 'Catatan praktikum socket programming: apa yang lewat di jaringan saat program echo UDP dan TCP Python berjalan, lengkap dengan simulator interaktif.');
UPDATE "Post" SET "content" = replace("content", 'Hampir semua mahasiswa yang saya ajar bisa menjalankan program echo UDP dan TCP di pertemuan socket programming. Ketikkan kalimat, tekan Enter, balasannya muncul dengan huruf kapital. Masalahnya, begitu saya tanya "lalu apa yang sebenarnya lewat di jaringan?", jawabannya biasanya berhenti di "datanya dikirim ke server". Padahal justru di antara `send()` dan balasan yang muncul itulah hampir semua materi Jaringan Komputer bekerja.', 'Program echo sederhana menerima pesan lalu mengirimkan balasan. Dari layar pengguna, hasil TCP dan UDP terlihat mirip. Simulator memperlihatkan paket yang bergerak di belakang layar, kapan koneksi dibuat, dan apa yang terjadi ketika balasan terlambat.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'socket-programming-tcp-udp-simulator' AND "published" = 1 AND instr("content", 'Hampir semua mahasiswa yang saya ajar bisa menjalankan program echo UDP dan TCP di pertemuan socket programming. Ketikkan kalimat, tekan Enter, balasannya muncul dengan huruf kapital. Masalahnya, begitu saya tanya "lalu apa yang sebenarnya lewat di jaringan?", jawabannya biasanya berhenti di "datanya dikirim ke server". Padahal justru di antara `send()` dan balasan yang muncul itulah hampir semua materi Jaringan Komputer bekerja.') > 0;

-- CI/CD Pipeline dengan GitHub Actions dan Jenkins
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'CI/CD Pipeline: GitHub Actions dan Jenkins' THEN 'CI/CD Pipeline dengan GitHub Actions dan Jenkins' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS 'CI/CD Pipeline dengan GitHub Actions dan Jenkins' THEN 'CI/CD Pipeline dengan GitHub Actions dan Jenkins' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Deploy manual lewat FTP gampang kelewatan satu langkah. Kenali beda CI, continuous delivery, dan continuous deployment, lalu praktik membuat pipeline di GitHub Actions dan Jenkins, dari tes sampai deploy.' THEN 'Pelajari cara CI/CD mengotomatiskan pengujian dan penerbitan aplikasi. Bandingkan contoh alur GitHub Actions dan Jenkins.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Belajar CI/CD dari nol: beda CI, continuous delivery, dan continuous deployment, lalu praktik pipeline di GitHub Actions dan Jenkins dengan contoh kode.' THEN 'Pelajari cara CI/CD mengotomatiskan pengujian dan penerbitan aplikasi. Bandingkan contoh alur GitHub Actions dan Jenkins.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'ci-cd-pipeline-github-actions-dan-jenkins' AND "published" = 1 AND ("title" IS 'CI/CD Pipeline: GitHub Actions dan Jenkins' OR "seoTitle" IS 'CI/CD Pipeline dengan GitHub Actions dan Jenkins' OR "summary" IS 'Deploy manual lewat FTP gampang kelewatan satu langkah. Kenali beda CI, continuous delivery, dan continuous deployment, lalu praktik membuat pipeline di GitHub Actions dan Jenkins, dari tes sampai deploy.' OR "metaDescription" IS 'Belajar CI/CD dari nol: beda CI, continuous delivery, dan continuous deployment, lalu praktik pipeline di GitHub Actions dan Jenkins dengan contoh kode.');
UPDATE "Post" SET "content" = replace("content", 'Bayangin hari Jumat, jam empat sore. Ada perbaikan kecil yang harus naik ke server sebelum akhir pekan, jadi kamu buka FileZilla, pilih file yang berubah, lalu upload satu per satu ke folder `public_html`. Lima menit kemudian website-nya error 500. Ternyata ada satu file yang kelupaan, dan file konfigurasi di server masih versi lama. Kamu bolak-balik membandingkan isi folder di laptop dengan isi folder di server, sementara pesan dari pengguna mulai masuk.', 'Saat memperbarui aplikasi secara manual, langkah seperti menjalankan tes atau menyalin berkas mudah terlewat. CI/CD mencatat langkah itu dalam alur otomatis yang dapat dijalankan berulang kali. Contoh GitHub Actions dan Jenkins di artikel ini menunjukkan peran setiap tahap.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'ci-cd-pipeline-github-actions-dan-jenkins' AND "published" = 1 AND instr("content", 'Bayangin hari Jumat, jam empat sore. Ada perbaikan kecil yang harus naik ke server sebelum akhir pekan, jadi kamu buka FileZilla, pilih file yang berubah, lalu upload satu per satu ke folder `public_html`. Lima menit kemudian website-nya error 500. Ternyata ada satu file yang kelupaan, dan file konfigurasi di server masih versi lama. Kamu bolak-balik membandingkan isi folder di laptop dengan isi folder di server, sementara pesan dari pengguna mulai masuk.') > 0;
UPDATE "Post" SET "content" = replace("content", '## GitHub Actions', '## GitHub Actions

Untuk meninjau hubungan antara pemicu, job, dan langkah dalam file YAML, gunakan [panduan workflow GitHub Actions](https://docs.github.com/en/actions/concepts/workflows-and-actions/workflows).'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'ci-cd-pipeline-github-actions-dan-jenkins' AND "published" = 1 AND instr("content", '## GitHub Actions') > 0 AND instr("content", 'docs.github.com/en/actions/concepts/workflows-and-actions/workflows') = 0;

-- SAST dan DAST untuk Pengujian Keamanan Aplikasi
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'SAST dan DAST: Menguji Keamanan Aplikasi dari Kode sampai Aplikasi yang Jalan' THEN 'SAST dan DAST untuk Pengujian Keamanan Aplikasi' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS 'SAST dan DAST: Pengertian, Perbedaan, dan Cara Praktiknya' THEN 'SAST dan DAST untuk Pengujian Keamanan Aplikasi' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Bug yang lolos code review bisa ditangkap dengan dua cara: membaca kodenya (SAST) atau menyerang aplikasinya yang sedang jalan (DAST). Di sini dibahas bedanya, lalu praktik langsung dengan Semgrep, gitleaks, OWASP ZAP, dan Nuclei sampai masuk ke GitHub Actions.' THEN 'Bandingkan cara SAST memeriksa kode dan DAST menguji aplikasi yang berjalan, serta kapan keduanya dipakai dalam proses pengembangan.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Pengertian SAST dan DAST, bedanya, dan cara menguji keamanan aplikasi dengan Semgrep, gitleaks, OWASP ZAP, dan Nuclei, lengkap dengan contoh GitHub Actions.' THEN 'Bandingkan cara SAST memeriksa kode dan DAST menguji aplikasi yang berjalan, serta kapan keduanya dipakai dalam proses pengembangan.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'sast-dan-dast-cara-menguji-keamanan-aplikasi' AND "published" = 1 AND ("title" IS 'SAST dan DAST: Menguji Keamanan Aplikasi dari Kode sampai Aplikasi yang Jalan' OR "seoTitle" IS 'SAST dan DAST: Pengertian, Perbedaan, dan Cara Praktiknya' OR "summary" IS 'Bug yang lolos code review bisa ditangkap dengan dua cara: membaca kodenya (SAST) atau menyerang aplikasinya yang sedang jalan (DAST). Di sini dibahas bedanya, lalu praktik langsung dengan Semgrep, gitleaks, OWASP ZAP, dan Nuclei sampai masuk ke GitHub Actions.' OR "metaDescription" IS 'Pengertian SAST dan DAST, bedanya, dan cara menguji keamanan aplikasi dengan Semgrep, gitleaks, OWASP ZAP, dan Nuclei, lengkap dengan contoh GitHub Actions.');
UPDATE "Post" SET "content" = replace("content", 'Bayangin tugas besar kelompok kamu adalah toko buku online. Ada fitur pencarian, dan kodenya kira-kira begini:', 'Pengujian keamanan aplikasi dapat dilakukan dari dua sisi. SAST meninjau kode, sementara DAST mengamati perilaku aplikasi yang sedang berjalan dalam lingkungan pengujian yang sah. Contoh berikut membantu memahami jenis masalah yang dapat ditemukan oleh masing-masing alat.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'sast-dan-dast-cara-menguji-keamanan-aplikasi' AND "published" = 1 AND instr("content", 'Bayangin tugas besar kelompok kamu adalah toko buku online. Ada fitur pencarian, dan kodenya kira-kira begini:') > 0;

-- Docker dan Kubernetes untuk Pemula: Image hingga Cluster
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'Docker dan Kubernetes untuk Pemula: Dari Satu Container sampai Cluster' THEN 'Docker dan Kubernetes untuk Pemula: Image hingga Cluster' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS 'Docker dan Kubernetes untuk Pemula: Panduan Praktis' THEN 'Docker dan Kubernetes untuk Pemula: Image hingga Cluster' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Kenapa aplikasi bisa jalan mulus di laptop tapi error di server, dan gimana Docker sama Kubernetes bantu beresin masalah itu. Lengkap dengan contoh Dockerfile, Compose, dan YAML Kubernetes yang bisa langsung kamu coba.' THEN 'Pahami cara Docker mengemas aplikasi dalam container dan bagaimana Kubernetes mengelolanya saat aplikasi perlu berjalan di beberapa mesin.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Belajar Docker dan Kubernetes dari nol: image, container, Docker Compose, Pod, Deployment, dan Service, lengkap dengan contoh kode yang bisa dicoba.' THEN 'Pahami cara Docker mengemas aplikasi dalam container dan bagaimana Kubernetes mengelolanya saat aplikasi perlu berjalan di beberapa mesin.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'docker-dan-kubernetes-untuk-pemula' AND "published" = 1 AND ("title" IS 'Docker dan Kubernetes untuk Pemula: Dari Satu Container sampai Cluster' OR "seoTitle" IS 'Docker dan Kubernetes untuk Pemula: Panduan Praktis' OR "summary" IS 'Kenapa aplikasi bisa jalan mulus di laptop tapi error di server, dan gimana Docker sama Kubernetes bantu beresin masalah itu. Lengkap dengan contoh Dockerfile, Compose, dan YAML Kubernetes yang bisa langsung kamu coba.' OR "metaDescription" IS 'Belajar Docker dan Kubernetes dari nol: image, container, Docker Compose, Pod, Deployment, dan Service, lengkap dengan contoh kode yang bisa dicoba.');
UPDATE "Post" SET "content" = replace("content", 'Kalimat "di laptop saya jalan kok" mungkin salah satu kalimat paling sering muncul di tugas kelompok anak Informatika. Aplikasinya sama, kodenya sama, tapi begitu dipindah ke laptop teman atau ke server, tiba-tiba error. Biasanya penyebabnya sepele, misalnya versi Python yang beda atau library yang belum ke-install.', 'Aplikasi yang berjalan di laptop bisa gagal di server karena versi perangkat lunak atau pengaturannya berbeda. Docker membantu mengemas aplikasi bersama kebutuhannya. Ketika container harus berjalan di beberapa mesin, Kubernetes membantu mengatur penempatan dan pemulihannya.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'docker-dan-kubernetes-untuk-pemula' AND "published" = 1 AND instr("content", 'Kalimat "di laptop saya jalan kok" mungkin salah satu kalimat paling sering muncul di tugas kelompok anak Informatika. Aplikasinya sama, kodenya sama, tapi begitu dipindah ke laptop teman atau ke server, tiba-tiba error. Biasanya penyebabnya sepele, misalnya versi Python yang beda atau library yang belum ke-install.') > 0;
UPDATE "Post" SET "content" = replace("content", '
## Kapan pakai yang mana
', '
## Kapan pakai yang mana

### Memilih alat sesuai kebutuhan aplikasi
'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'docker-dan-kubernetes-untuk-pemula' AND "published" = 1 AND instr("content", '
## Kapan pakai yang mana
') > 0 AND instr("content", '### Memilih alat sesuai kebutuhan aplikasi') = 0;

-- Belajar Algoritma dan Pemrograman dari Nol
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'Belajar Algoritma dan Pemrograman dari Nol' THEN 'Belajar Algoritma dan Pemrograman dari Nol' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS 'Belajar Algoritma dan Pemrograman dari Nol' THEN 'Belajar Algoritma dan Pemrograman dari Nol' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Penjelasan algoritma dari nol buat mahasiswa baru: apa saja syaratnya, cara menulisnya dalam kalimat, pseudocode, dan flowchart, tabel trace untuk mencari angka terbesar, pencarian linear dan biner, sampai kesalahan pemula yang paling sering muncul. Semua contohnya kode Python yang bisa langsung dijalankan.' THEN 'Pelajari cara memecah masalah, menulis algoritma dengan pseudocode atau diagram alir, dan menerapkannya dalam latihan Python.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Belajar algoritma dari nol: contoh mie instan, pseudocode, flowchart, tabel trace, pencarian linear dan biner, dekomposisi, dan kode Python untuk pemula.' THEN 'Pelajari cara memecah masalah, menulis algoritma dengan pseudocode atau diagram alir, dan menerapkannya dalam latihan Python.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'belajar-algoritma-dan-pemrograman-dari-nol' AND "published" = 1 AND ("title" IS 'Belajar Algoritma dan Pemrograman dari Nol' OR "seoTitle" IS 'Belajar Algoritma dan Pemrograman dari Nol' OR "summary" IS 'Penjelasan algoritma dari nol buat mahasiswa baru: apa saja syaratnya, cara menulisnya dalam kalimat, pseudocode, dan flowchart, tabel trace untuk mencari angka terbesar, pencarian linear dan biner, sampai kesalahan pemula yang paling sering muncul. Semua contohnya kode Python yang bisa langsung dijalankan.' OR "metaDescription" IS 'Belajar algoritma dari nol: contoh mie instan, pseudocode, flowchart, tabel trace, pencarian linear dan biner, dekomposisi, dan kode Python untuk pemula.');
UPDATE "Post" SET "content" = replace("content", 'Coba jawab soal ini dulu: dari angka 3, 7, 2, 9, dan 4, mana yang paling besar? Kamu pasti langsung bilang 9, mungkin malah sebelum selesai membaca deretannya. Sekarang soalnya saya ubah sedikit. Tuliskan langkah yang barusan kamu kerjakan di kepala sampai ketemu angka 9 itu, cukup rinci sampai orang yang belum pernah melihat soal ini bisa mengikutinya tanpa bertanya apa pun. Bagian kedua ini yang biasanya bikin bingung, padahal justru bagian itulah yang dipelajari di mata kuliah Algoritma dan Pemrograman.', 'Coba cari angka terbesar dari 3, 7, 2, 9, dan 4. Kamu bisa mulai dari angka pertama, lalu membandingkannya dengan angka berikutnya satu per satu. Urutan langkah yang dapat diulang itu adalah contoh algoritma. Artikel ini mengubah contoh tersebut menjadi pseudocode, diagram alir, dan program Python.'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'belajar-algoritma-dan-pemrograman-dari-nol' AND "published" = 1 AND instr("content", 'Coba jawab soal ini dulu: dari angka 3, 7, 2, 9, dan 4, mana yang paling besar? Kamu pasti langsung bilang 9, mungkin malah sebelum selesai membaca deretannya. Sekarang soalnya saya ubah sedikit. Tuliskan langkah yang barusan kamu kerjakan di kepala sampai ketemu angka 9 itu, cukup rinci sampai orang yang belum pernah melihat soal ini bisa mengikutinya tanpa bertanya apa pun. Bagian kedua ini yang biasanya bikin bingung, padahal justru bagian itulah yang dipelajari di mata kuliah Algoritma dan Pemrograman.') > 0;
UPDATE "Post" SET "content" = replace("content", '## Latihan untuk dicoba', '## Latihan untuk dicoba

Untuk melihat cara menyimpan dan mengolah kumpulan angka, baca [panduan list di dokumentasi Python](https://docs.python.org/3/tutorial/datastructures.html#more-on-lists).'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'belajar-algoritma-dan-pemrograman-dari-nol' AND "published" = 1 AND instr("content", '## Latihan untuk dicoba') > 0 AND instr("content", 'docs.python.org/3/tutorial/datastructures.html') = 0;

-- ARTour Lampung: Peta dan Kamera AR untuk Wisata
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'Memperkenalkan ARTour Lampung' THEN 'ARTour Lampung: Peta dan Kamera AR untuk Wisata' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS 'Memperkenalkan ARTour Lampung' THEN 'ARTour Lampung: Peta dan Kamera AR untuk Wisata' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Aplikasi Augmented Reality untuk menjelajahi destinasi wisata di Lampung, lengkap dengan AR Cam dan peta interaktif.' THEN 'Kenali cara ARTour Lampung membantu menemukan destinasi wisata lewat kategori, peta interaktif, dan kamera augmented reality.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Aplikasi Augmented Reality untuk menjelajahi destinasi wisata di Lampung, lengkap dengan AR Cam dan peta interaktif.' THEN 'Kenali cara ARTour Lampung membantu menemukan destinasi wisata lewat kategori, peta interaktif, dan kamera augmented reality.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'memperkenalkan-artour-lampung' AND "published" = 1 AND ("title" IS 'Memperkenalkan ARTour Lampung' OR "seoTitle" IS 'Memperkenalkan ARTour Lampung' OR "summary" IS 'Aplikasi Augmented Reality untuk menjelajahi destinasi wisata di Lampung, lengkap dengan AR Cam dan peta interaktif.' OR "metaDescription" IS 'Aplikasi Augmented Reality untuk menjelajahi destinasi wisata di Lampung, lengkap dengan AR Cam dan peta interaktif.');
UPDATE "Post" SET "content" = replace("content", 'Proyek lain yang saya kembangkan adalah **ARTour Lampung**, aplikasi Augmented Reality untuk menjelajahi destinasi wisata di Provinsi Lampung.

## Fitur utama

- Eksplorasi wisata berdasarkan kategori: Agro, Bahari, Kuliner, Petualangan, Religi, Edukasi, Rekreasi, Budaya, dan Alam
- Peta interaktif untuk menemukan destinasi terdekat
- Fitur **AR Cam** — kamera augmented reality untuk melihat informasi lokasi wisata secara real-time
- Kontribusi pengguna untuk menambahkan destinasi wisata baru

Dibangun dengan AR.js dan A-Frame untuk pengalaman augmented reality berbasis lokasi.

Coba langsung di [artour-lampung.com](https://artour-lampung.com), atau lihat detail proyeknya di [halaman Work](/work/artour).', 'ARTour Lampung adalah proyek untuk membantu orang menjelajahi destinasi wisata di Provinsi Lampung. Aplikasi ini menggabungkan daftar tempat, peta interaktif, dan kamera augmented reality (AR). Augmented reality menampilkan informasi digital di atas gambar dari kamera, sehingga pengguna dapat melihat informasi sebuah tempat sambil melihat lingkungan sekitarnya.

## Mencari destinasi wisata

### Menyaring berdasarkan kategori

Mulailah dari jenis tempat yang ingin dikunjungi. Daftar kategori mencakup wisata bahari, kuliner, budaya, alam, religi, edukasi, rekreasi, petualangan, dan agro. Kategori memudahkan pencarian ketika pengguna sudah tahu jenis kegiatan yang diinginkan tetapi belum memilih tempatnya.

Contohnya, pengguna yang sedang merencanakan perjalanan akhir pekan bisa membuka kategori bahari. Setelah menemukan beberapa pilihan, buka peta untuk melihat letak masing-masing tempat dan memperkirakan apakah kunjungan ke beberapa lokasi mudah digabungkan.

### Melihat posisi di peta

Peta interaktif membantu pengguna memahami posisi destinasi terhadap tempat lain. Gunakan informasi ini untuk menyusun urutan kunjungan sebelum berangkat. Jam buka dan kondisi akses bisa berubah, jadi periksa juga informasi terbaru dari pengelola destinasi ketika membuat rencana perjalanan.

## Cara kerja kamera AR

Fitur AR Cam menampilkan informasi destinasi melalui kamera. Antarmuka ini berguna ketika pengguna sudah berada di sekitar lokasi dan ingin mengaitkan informasi di aplikasi dengan tempat yang sedang dilihat.

ARTour Lampung menggunakan AR.js dan A-Frame untuk membuat pengalaman AR berbasis lokasi. Untuk mencobanya, browser perlu mendukung akses kamera dan pengguna perlu memberikan izin yang diminta. Jika izin kamera dinonaktifkan, peta tetap menjadi pilihan untuk mencari destinasi.

## Mengusulkan destinasi baru

Pengguna juga dapat mengusulkan lokasi wisata yang belum tercantum. Jika ingin mengirim saran, siapkan nama yang biasa dipakai warga setempat, lokasi yang bisa ditemukan kembali, dan deskripsi singkat. Rincian yang jelas akan membantu orang lain membedakan lokasi tersebut dari tempat bernama serupa.

Melalui satu contoh perjalanan, ketiga fitur ini bisa dicoba secara berurutan: pilih kategori, cari lokasi di peta, lalu lihat cara kamera AR menampilkan informasi saat berada di sekitarnya. Informasi proyek tersedia di [daftar proyek](/projects).'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'memperkenalkan-artour-lampung' AND "published" = 1 AND "content" = 'Proyek lain yang saya kembangkan adalah **ARTour Lampung**, aplikasi Augmented Reality untuk menjelajahi destinasi wisata di Provinsi Lampung.

## Fitur utama

- Eksplorasi wisata berdasarkan kategori: Agro, Bahari, Kuliner, Petualangan, Religi, Edukasi, Rekreasi, Budaya, dan Alam
- Peta interaktif untuk menemukan destinasi terdekat
- Fitur **AR Cam** — kamera augmented reality untuk melihat informasi lokasi wisata secara real-time
- Kontribusi pengguna untuk menambahkan destinasi wisata baru

Dibangun dengan AR.js dan A-Frame untuk pengalaman augmented reality berbasis lokasi.

Coba langsung di [artour-lampung.com](https://artour-lampung.com), atau lihat detail proyeknya di [halaman Work](/work/artour).';
INSERT OR IGNORE INTO "Tag" ("id", "name", "slug", "createdAt")
SELECT 'blog-topic-artour-lampung', 'ARTour Lampung', 'artour-lampung', CAST(strftime('%s', 'now') AS INTEGER) * 1000 FROM "Post" WHERE "slug" = 'memperkenalkan-artour-lampung' AND "published" = 1;
INSERT OR IGNORE INTO "_PostToTag" ("A", "B")
SELECT "Post"."id", "Tag"."id" FROM "Post", "Tag" WHERE "Post"."slug" = 'memperkenalkan-artour-lampung' AND "published" = 1 AND "Tag"."slug" = 'artour-lampung';

-- Cemtrack: Dashboard untuk Memantau Emisi Kendaraan
UPDATE "Post" SET
  "title" = CASE WHEN "title" IS 'Memperkenalkan Cemtrack' THEN 'Cemtrack: Dashboard untuk Memantau Emisi Kendaraan' ELSE "title" END,
  "seoTitle" = CASE WHEN "seoTitle" IS 'Memperkenalkan Cemtrack' THEN 'Cemtrack: Dashboard untuk Memantau Emisi Kendaraan' ELSE "seoTitle" END,
  "summary" = CASE WHEN "summary" IS 'Aplikasi Flutter untuk memantau emisi kendaraan (CO2, CH4, N2O) secara real-time.' THEN 'Kenali Cemtrack, aplikasi Flutter untuk memantau emisi CO2, CH4, dan N2O kendaraan serta membaca perubahan data di dashboard.' ELSE "summary" END,
  "metaDescription" = CASE WHEN "metaDescription" IS 'Aplikasi Flutter untuk memantau emisi kendaraan (CO2, CH4, N2O) secara real-time.' THEN 'Kenali Cemtrack, aplikasi Flutter untuk memantau emisi CO2, CH4, dan N2O kendaraan serta membaca perubahan data di dashboard.' ELSE "metaDescription" END,
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE "slug" = 'memperkenalkan-cemtrack' AND "published" = 1 AND ("title" IS 'Memperkenalkan Cemtrack' OR "seoTitle" IS 'Memperkenalkan Cemtrack' OR "summary" IS 'Aplikasi Flutter untuk memantau emisi kendaraan (CO2, CH4, N2O) secara real-time.' OR "metaDescription" IS 'Aplikasi Flutter untuk memantau emisi kendaraan (CO2, CH4, N2O) secara real-time.');
UPDATE "Post" SET "content" = replace("content", 'Salah satu proyek yang sedang saya kembangkan adalah **Cemtrack — Carbon Emission Track**, aplikasi mobile untuk memantau emisi kendaraan secara pintar.

## Apa yang bisa dilakukan Cemtrack?

- Memantau emisi gas CO2, CH4, dan N2O dari kendaraan
- Menampilkan dashboard visual untuk data emisi
- Dibangun dengan Flutter, jadi bisa dipakai di mobile maupun web

Coba langsung di [cemtrack.id](https://cemtrack.id), atau lihat detail proyeknya di [halaman Work](/work/cemtrack).', 'Cemtrack, singkatan dari Carbon Emission Track, adalah proyek untuk memantau emisi kendaraan. Aplikasi ini menampilkan data tentang karbon dioksida (CO2), metana (CH4), dan dinitrogen oksida (N2O) dalam sebuah dashboard. Proyek ini dibangun dengan Flutter dan dirancang untuk digunakan di perangkat seluler serta browser.

## Informasi yang ditampilkan

Dashboard membantu pengguna melihat nilai tiap gas dan mengikuti perubahannya dari waktu ke waktu. Nilai CO2, CH4, dan N2O sebaiknya dibaca secara terpisah karena ketiganya mengacu pada gas yang berbeda.

### Membaca nilai dan satuan

Saat melihat sebuah angka, periksa nama gas, satuan, dan waktu pencatatannya. Konsentrasi, misalnya, menyatakan seberapa banyak suatu gas dalam sampel. Angka itu belum langsung menunjukkan berapa banyak gas yang dilepaskan kendaraan dalam satu perjalanan. Untuk mendapatkan jumlah emisi, diperlukan informasi tambahan sesuai metode pengukuran yang digunakan.

Jika dua grafik memakai satuan atau skala vertikal yang berbeda, jangan membandingkan tinggi kedua garis secara langsung. Lihat nilai pada sumbu dan bandingkan perubahan pada grafik gas yang sama.

### Memahami perubahan pada grafik

Saat data diperbarui, pengguna bisa mengamati apakah nilai naik, turun, atau relatif stabil. Satu lonjakan menunjukkan perubahan sesaat. Periksa beberapa titik sebelum dan sesudahnya untuk melihat apakah nilai kembali ke kisaran awal atau bertahan di tingkat baru.

Perbandingan lebih mudah dibaca ketika data berasal dari rentang waktu dan kondisi yang serupa. Catat konteks pengamatan jika data akan dipakai dalam laporan. Dengan begitu, orang lain bisa melihat batas kesimpulan yang dapat diambil dari grafik.

## Membaca data di perangkat seluler dan web

Tampilan seluler membantu pengguna memeriksa pembaruan saat sedang mengamati kendaraan. Browser memberi ruang lebih lebar untuk membaca grafik dan membandingkan beberapa periode. Keduanya memakai Flutter untuk menyajikan informasi yang sama dalam ukuran layar yang berbeda.

Sebagai latihan, pilih satu gas, amati nilainya dalam satu rentang waktu, lalu jelaskan perubahan yang terlihat dengan menyebutkan satuan dan periode pengamatan. Informasi proyek tersedia di [daftar proyek](/projects).'),
  "updatedAt" = CAST(strftime('%s', 'now') AS INTEGER) * 1000 WHERE "slug" = 'memperkenalkan-cemtrack' AND "published" = 1 AND "content" = 'Salah satu proyek yang sedang saya kembangkan adalah **Cemtrack — Carbon Emission Track**, aplikasi mobile untuk memantau emisi kendaraan secara pintar.

## Apa yang bisa dilakukan Cemtrack?

- Memantau emisi gas CO2, CH4, dan N2O dari kendaraan
- Menampilkan dashboard visual untuk data emisi
- Dibangun dengan Flutter, jadi bisa dipakai di mobile maupun web

Coba langsung di [cemtrack.id](https://cemtrack.id), atau lihat detail proyeknya di [halaman Work](/work/cemtrack).';
INSERT OR IGNORE INTO "Tag" ("id", "name", "slug", "createdAt")
SELECT 'blog-topic-cemtrack', 'Cemtrack', 'cemtrack', CAST(strftime('%s', 'now') AS INTEGER) * 1000 FROM "Post" WHERE "slug" = 'memperkenalkan-cemtrack' AND "published" = 1;
INSERT OR IGNORE INTO "_PostToTag" ("A", "B")
SELECT "Post"."id", "Tag"."id" FROM "Post", "Tag" WHERE "Post"."slug" = 'memperkenalkan-cemtrack' AND "published" = 1 AND "Tag"."slug" = 'cemtrack';
