Di rumah atau kos, satu router Wi-Fi biasanya dipakai rame-rame oleh beberapa HP, laptop, sampai smart TV sekaligus. Anehnya, penyedia internet hampir selalu cuma memberi kita satu alamat IP publik. Lalu bagaimana caranya server di internet tahu paket balasan mana yang harus masuk ke laptop kamu dan mana yang harus ke HP temanmu?

Jawabannya ada di mekanisme **NAT** dan **PAT** yang bekerja diam-diam di dalam router. Di sisi lain, saat kamu sedang di kafe lalu ingin mengakses server file atau NAS di jaringan kantor yang memakai IP privat, NAT saja tidak cukup — di sinilah **Remote Access VPN** seperti **WireGuard** dan **OpenVPN** mengambil peran.

## 1. NAT dan PAT: Berbagi Satu IP Publik Tanpa Saling Tertukar

Perangkat di jaringan lokal umumnya memakai alamat **IP privat** seperti `192.168.1.10` atau `10.0.0.5`. Alamat jenis ini bebas dipakai di rumah atau kantor mana pun, tetapi tidak bisa diarahkan langsung melintasi internet publik.

Saat laptopmu mengirim permintaan ke web server di internet, router melakukan **NAT (Network Address Translation)**: ia menukar alamat IP sumber privat milik laptop dengan alamat IP publik milik router sendiri.

Supaya beberapa perangkat di rumah bisa mengakses internet bersamaan lewat satu IP publik yang sama, router memakai variasi yang disebut **PAT (Port Address Translation)** atau *NAT Overload*. Router tidak cuma mengganti alamat IP, tetapi juga mencatat nomor port sumber unik di **tabel translasi NAT**. Begitu balasan datang dari server, router cukup melihat nomor port tujuan di tabel tersebut, mengganti balik IP dan port ke milik laptop asal, lalu meneruskannya ke jaringan lokal.

## 2. Mengapa Butuh Remote Access VPN?

NAT membantu perangkat di dalam rumah keluar ke internet, sekaligus secara alami menyembunyikan perangkat lokal dari akses langsung pihak luar. Masalah baru muncul ketika kamu sedang bekerja dari luar kantor atau memakai Wi-Fi publik di kafe, lalu perlu membuka server NAS atau layanan internal kantor.

Membuka port NAS langsung ke internet publik terlalu berisiko. Solusinya adalah **Remote Access VPN**. VPN membungkus paket IP privatmu di dalam paket terenkripsi baru (*tunneling*) yang berjalan melewati internet menuju gateway VPN kantor. Setelah sampai di gateway dan didekripsi, paketmu masuk ke jaringan internal kantor seolah-olah laptopmu sedang colok kabel langsung di meja kerja.

## 3. WireGuard vs OpenVPN (Klasik dan DCO)

Dua protokol VPN yang paling sering dibandingkan saat ini adalah **WireGuard** dan **OpenVPN**. Keduanya sama-sama mengamankan lalu lintas jaringan, tetapi pendekatannya berbeda cukup jauh.

### WireGuard: Ringkas dan Langsung di Kernel

**WireGuard** dirancang dari awal agar kodenya kecil dan cepat. Ia berjalan langsung di ruang **kernel** sistem operasi, memakai **UDP**, dan mengandalkan kriptografi modern yang sudah ditetapkan tanpa banyak negosiasi rumit. Identitas tiap perangkat dipetakan lewat kunci publik (*Cryptokey Routing*). Karena paket diproses langsung di kernel tanpa bolak-balik ke ruang aplikasi (*user-space*), latensinya rendah, *throughput*-nya tinggi, dan perpindahan jaringan dari Wi-Fi ke data seluler terasa mulus.

### OpenVPN: Fleksibel dengan Jalur Klasik dan DCO

**OpenVPN** sudah lama jadi standar di banyak perusahaan karena fleksibel. Ia bisa berjalan di atas **UDP** maupun **TCP** (bahkan port 443 agar tetap tembus di jaringan yang membatasi port lain) dan mendukung autentikasi sertifikat TLS serta integrasi direktori pengguna yang matang.

Pada mode **OpenVPN tradisional**, paket data harus berpindah dari kernel ke proses OpenVPN di *user-space* lewat antarmuka `TUN` untuk dienkripsi, lalu dikembalikan lagi ke kernel untuk dikirim. Perpindahan konteks ini membuat penggunaan CPU lebih tinggi saat trafik padat. Untuk mengejar performa, OpenVPN versi modern menghadirkan **DCO (Data Channel Offload)**: proses kontrol dan autentikasi tetap ditangani di *user-space*, sedangkan enkripsi dan pengiriman paket data dipindahkan langsung ke kernel.

## Coba sendiri

### Melihat perubahan header paket NAT/PAT dan tunnel VPN

Di simulator di bawah ini, kamu bisa mengikuti pergerakan paket langkah demi langkah lewat lima tab: **NAT / PAT** (perhatikan isi tabel translasi dan perubahan IP/port saat berangkat dan pulang), **WireGuard** (alur tunnel ke NAS kantor), **OpenVPN** (kamu bisa membandingkan mode **OpenVPN tradisional** dan **OpenVPN + DCO**), tab **Perbandingan**, serta **Kuis** berisi 10 soal untuk menguji pemahamanmu.

/labs/nat-pat-vpn

## Hal yang disederhanakan

Alamat IP, nomor port, ukuran header enkapsulasi, serta jeda animasi dibuat ilustratif agar perubahan paket mudah diamati mata. Pada implementasi nyata, perilaku NAT juga dipengaruhi aturan *timeout* sesi, *firewall*, dan konfigurasi rute (*AllowedIPs* di WireGuard atau *push route* di OpenVPN).
