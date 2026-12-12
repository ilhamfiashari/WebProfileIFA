Kriptografi melindungi isi data saat bergerak di jaringan, tetapi belum mencegah server lumpuh karena dibanjiri permintaan palsu atau penyusup yang mencoba masuk langsung ke database internal. Di batas antara internet publik dan jaringan organisasi, pertahanan bekerja secara berlapis — mulai dari mitigasi banjir koneksi, penyaringan paket lewat firewall, deteksi/pencegahan intrusi (IDS/IPS), hingga pemisahan zona **DMZ**.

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

Antrean SYN backlog di animasi pertama disederhanakan menjadi 8 slot agar efek penuhnya langsung terlihat dalam beberapa detik. Alamat IP yang dipakai (`192.0.2.x`, `198.51.100.x`, `203.0.113.x`, `172.16.10.x`, `10.10.20.x`) adalah blok dokumentasi dan privat untuk simulasi lokal tanpa mengirim paket apa pun ke jaringan.
