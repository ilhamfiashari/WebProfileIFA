Berpindah antar-Access Point dalam satu gedung yang memakai subnet sama biasanya tidak terasa apa-apa karena alamat IP perangkat tetap sama. Ceritanya berubah total begitu kamu melangkah keluar gedung dan ponsel berpindah ke jaringan lain yang punya subnet berbeda, misalnya dari Wi-Fi kampus ke jaringan tamu atau hotspot lain.

Di titik itu, koneksi unduhan atau sesi aplikasi yang sedang berjalan sering mendadak macet atau harus menyambung ulang. Kenapa bisa begitu?

## 1. Masalah Perubahan Alamat IP pada Koneksi TCP

Sebuah koneksi TCP dikenali oleh pasangan empat nilai (*4-tuple*): IP sumber, port sumber, IP tujuan, dan port tujuan. Selama kamu berada di jaringan asal, server mengenal ponselmu lewat alamat IP awal tersebut dan terus mengirim potongan file ke sana.

Begitu ponsel masuk ke jaringan baru dengan prefix subnet berbeda, ia harus mendapat alamat IP baru agar router di jaringan baru bisa mengirim paket kepadanya. Akibatnya, IP ponsel berubah di tengah jalan. Paket yang masih dikirim server ke IP lama tidak lagi sampai ke ponsel, dan kalau ponsel mengirim paket memakai IP baru, server tidak mengenalinya sebagai bagian dari sesi TCP sebelumnya. Koneksi pun terputus.

## 2. Solusi Mobile IP: Memisahkan Identitas dan Lokasi

Di sinilah ide besar **Mobile IP** (RFC 5944) bekerja. Alamat IP biasa selama ini memikul dua tugas sekaligus: sebagai **identitas perangkat** sekaligus **penunjuk lokasi jaringan**. Mobile IP memisahkan kedua peran tersebut menjadi dua alamat berbeda:

- **Home Address (HoA)**: alamat permanen perangkat di jaringan asalnya (*Home Network*). Aplikasi dan server lawan (*Correspondent Node*) selalu berkomunikasi memakai alamat ini, sehingga koneksi TCP tidak pernah melihat perubahan identitas.
- **Care-of Address (CoA)**: alamat sementara yang menunjukkan lokasi perangkat saat sedang berada di jaringan tamu (*Visited Network*).

### Peran Home Agent dan Foreign Agent

Saat perangkat (*Mobile Node*) pindah ke jaringan tamu, ia mendaftarkan Care-of Address barunya ke router di jaringan asal yang disebut **Home Agent**. Ketika server mengirim paket ke Home Address, paket itu tetap datang ke jaringan asal lebih dulu. Home Agent menangkapnya, membungkus paket asli di dalam paket IP baru menuju Care-of Address (**tunneling**), lalu mengirimkannya ke jaringan tamu. Di sana, **Foreign Agent** (atau perangkat itu sendiri jika memakai co-located CoA) membuka bungkusan tersebut dan menyerahkan paket asli ke aplikasi.

## 3. Kenapa Tidak Pakai Routing Global Saja?

Pertanyaan wajar yang sering muncul di kelas: kenapa router-router di seluruh internet tidak langsung diberitahu saja bahwa alamat IP ponsel A sekarang pindah ke jaringan baru?

Bayangkan ada ratusan juta hingga miliaran ponsel yang setiap hari berpindah-pindah jaringan. Jika setiap perpindahan satu perangkat harus diumumkan ke tabel routing global di seluruh dunia, ukuran tabel routing router inti internet akan meledak dan pembaruan rute tidak akan pernah berhenti. Dengan menitipkan pelacakan lokasi hanya di jaringan asal (Home Agent) dan jaringan tamu, bagian inti internet tetap memakai agregasi prefix biasa tanpa perlu tahu perangkat mana yang sedang berjalan-jalan.

## Coba sendiri

### Membandingkan skenario tanpa dan dengan Mobile IP

Di simulator di bawah ini, kamu bisa mengikuti tiga tab secara runtut: **Masalah perubahan IP (Tanpa Mobile IP)**, **Solusi Mobile IP**, dan **Mengapa bukan rute global?**, lengkap dengan kamus istilah serta **Kuis** 10 soal.

/labs/mobilitas-layer3-mobile-ip

## Hal yang disederhanakan

Alamat IP yang tampil di simulasi hanyalah contoh edukatif untuk memperlihatkan perubahan *4-tuple* TCP dan mekanisme registrasi Mobile IPv4 (RFC 5944). Pada jaringan seluler 4G/5G nyata, mobilitas serupa ditangani oleh protokol khusus operator seperti GTP tunnel di jaringan inti.
