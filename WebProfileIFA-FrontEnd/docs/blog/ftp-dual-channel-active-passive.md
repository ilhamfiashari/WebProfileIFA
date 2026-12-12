Berbeda dengan HTTP yang mengirim perintah dan isi file di satu koneksi TCP yang sama, **FTP (File Transfer Protocol)** menggunakan arsitektur **Dual-Channel** yang memisahkan jalur perintah dan jalur transfer data. Konsep klasik ini sering memunculkan pertanyaan klasik di praktikum jaringan: *kenapa FTP kadang gagal transfer file saat mahasiswa memakai Wi-Fi kampus atau router rumah (NAT)?*

## Control Channel (Port 21) vs Data Channel

FTP membagi komunikasinya menjadi dua koneksi TCP terpisah:

- **Control Channel (TCP Port 21)**: tetap terbuka selama sesi berlangsung (*out-of-band*). Dipakai untuk login (`USER`, `PASS`), berpindah direktori, dan memberi perintah (`LIST`, `RETR`, `STOR`, `QUIT`).
- **Data Channel (TCP Port 20 atau Port Ephemeral)**: dibuka khusus setiap kali ada daftar file atau file yang ditransfer, lalu ditutup begitu selesai (`226 Transfer complete`).

## Active Mode (`PORT`) vs Passive Mode (`PASV`)

Masalah NAT muncul karena perbedaan siapa yang membuka koneksi **Data Channel**:

1. **Active Mode (`PORT`)**: Client membuka port lokal (misalnya `51001`) dan memberi tahu server lewat perintah `PORT`. Setelah itu, **Server yang berinisiatif melakukan `TCP SYN` dari Port 20 masuk ke Client:51001**. Jika client berada di balik NAT router atau firewall, koneksi masuk mendadak dari luar ini langsung **diblokir** sehingga muncul error `425 Can't open data connection`.
2. **Passive Mode (`PASV`)**: Client meminta server membuka port sementara (misalnya `50000`) lewat balasan `227 Entering Passive Mode`. Lalu **Client sendiri yang membuka koneksi Data Channel keluar ke Server:50000**. Karena kedua koneksi (Port 21 dan Port 50000) sama-sama keluar dari arah client, NAT dan firewall mengizinkannya dengan lancar.

## Coba sendiri

Bandingkan **Passive Mode** dan **Active Mode** di simulator di bawah! Pada tab Active Mode, nyalakan/matikan toggle **NAT/Firewall Client** untuk melihat langsung di mana paket `SYN` dari server tertahan, lalu pelajari siklus 4 fase dan daftar perintah/kode FTP.

/labs/ftp

## Hal yang disederhanakan

FTP standar mengirim username, password, maupun isi file dalam bentuk teks polos (*plaintext*). Untuk transfer file yang aman di jaringan publik saat ini, gunakan **SFTP** (berjalan di atas SSH Port 22 dengan satu kanal terenkripsi) atau **FTPS** (FTP over TLS).
