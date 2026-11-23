Setiap halaman web, API mobile, hingga gambar profil yang kamu buka setiap hari berjalan di atas **HTTP (Hypertext Transfer Protocol)**. Meski terlihat sederhana—"browser minta, server balas"—desain koneksi HTTP terus berevolusi dari HTTP/1.0, HTTP/1.1, HTTP/2, hingga HTTP/3 demi memangkas latensi.

## Anatomi Request & Response

Pesan HTTP berbentuk teks terstruktur (pada HTTP/1.1) yang terbagi menjadi:

- **Request**: baris pembuka berisi *method* (`GET`, `POST`, `HEAD`, `PUT`, `DELETE`), *path*, versi HTTP, diikuti *headers* (`Host`, `Accept`) dan opsional *body*.
- **Response**: baris status (`200 OK`, `304 Not Modified`, `404 Not Found`, `500 Internal Server Error`), *headers* (`Content-Type`, `Cache-Control`, `ETag`), dan *body*.

Perhatikan sifat **Safe** dan **Idempotent**: `GET` dan `HEAD` aman karena hanya membaca data, sementara `PUT` dan `DELETE` bersifat *idempotent*—mengirimnya berkali-kali menghasilkan kondisi akhir yang sama di server, berbeda dengan `POST` yang bisa membuat data ganda.

## Non-Persistent vs Persistent (Menghitung RTT)

Satu halaman web jarang hanya terdiri dari 1 file HTML; biasanya ia memuat puluhan file CSS, JavaScript, dan gambar.

- **Non-Persistent (HTTP/1.0)**: setiap 1 file membuka 1 koneksi TCP baru (1 RTT TCP handshake + 1 RTT HTTP = **2 RTT per objek**).
- **Persistent (HTTP/1.1)**: koneksi TCP dibuka sekali lalu dipakai ulang untuk semua objek berikutnya, menghemat banyak RTT handshake.

## Dari HTTP/1.1 ke HTTP/2 dan HTTP/3 (QUIC)

HTTP/1.1 masih punya **Head-of-Line (HOL) Blocking** di lapisan aplikasi karena file harus antre berurutan. **HTTP/2** menyelesaikannya dengan **Multiplexing**: banyak *stream* dikirim paralel di satu koneksi TCP. Namun HTTP/2 masih punya satu kelemahan: jika 1 paket TCP hilang, sistem operasi menahan **semua** stream di koneksi itu sampai paket yang hilang dikirim ulang (**TCP HOL Blocking**).

**HTTP/3** mengganti TCP dengan **QUIC** di atas UDP. Setiap *stream* berjalan independen: kalau Stream A kehilangan paket, Stream B dan C tetap langsung diproses oleh browser.

## Coba sendiri

Gunakan 4 tab di simulator di bawah: bedah pesan tiap *method*, geser jumlah objek dan RTT untuk melihat grafik penghematan koneksi Persistent, aktifkan skenario **Packet A Hilang** untuk melihat langsung keunggulan HTTP/3 dibanding HTTP/2, serta lihat contoh inspeksi header dengan `curl -I`.

/labs/http

## Hal yang disederhanakan

Model perhitungan RTT mengabaikan waktu pemrosesan server dan *TCP slow start* (pelebaran *congestion window*) yang pada file berukuran besar ikut memengaruhi total waktu unduh di jaringan nyata.
