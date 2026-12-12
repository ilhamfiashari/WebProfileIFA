Setelah memahami bagaimana Mobile IP menjaga alamat identitas (**Home Address**) tetap stabil lewat bantuan **Care-of Address**, muncul pertanyaan lanjutan yang sangat praktis: lewat jalur mana sebenarnya paket dari server lawan menuju ponsel yang sedang berada di luar jaringan asalnya?

Di literatur jaringan komputer, ada dua pendekatan utama yang selalu dibandingkan: **Indirect Routing** dan **Direct Routing**.

## 1. Indirect Routing: Semua Paket Lewat Home Agent

Pada **indirect routing**, server pengirim (*Correspondent Node*) sama sekali tidak tahu kalau ponsel sedang bepergian. Server tetap mengirim paket biasa ke Home Address di jaringan asal.

Analogi paling mudah adalah mengirim surat ke alamat rumah. Petugas di rumah (**Home Agent**) menerima surat itu, memasukkannya ke amplop baru bertuliskan alamat hotel tempat kamu menginap (**Care-of Address**), lalu mengirimnya ke resepsionis hotel (**Foreign Agent**) untuk diserahkan kepadamu.

### Masalah Triangle Routing

Kelebihan terbesar indirect routing adalah sifatnya yang transparan: server pengirim tidak butuh dukungan protokol tambahan apa pun, dan jika ponsel pindah hotel lagi, cukup lapor ke Home Agent.

Namun ada satu kelemahan terkenal bernama **triangle routing**. Bayangkan server dan ponsel kebetulan sedang sama-sama berada di Jakarta, sementara jaringan asal (Home Network) ada di luar negeri. Paket dari server tetap harus terbang dulu ke Home Agent di luar negeri, baru diputar balik ke Jakarta. Jalur memutar berbentuk segitiga ini menambah latensi dan membebani Home Agent sebagai titik lewati semua trafik.

## 2. Direct Routing: Menghubungi Jaringan Tamu Secara Langsung

Untuk memangkas jalur memutar tadi, **direct routing** mengajak sisi pengirim ikut terlibat (lewat agen di sisi pengirim, sering disebut *Correspondent Agent*).

Di awal komunikasi, sisi pengirim menanyakan dulu ke Home Agent di mana lokasi Care-of Address ponsel saat ini. Setelah mendapat alamat lokasi terbaru, sisi pengirim langsung melakukan tunneling paket menuju Foreign Agent di jaringan tamu tanpa mampir lagi ke Home Agent di setiap paket berikutnya.

### Tantangan saat perangkat pindah jaringan lagi

Jalur direct routing jelas jauh lebih efisien secara jarak dan latensi, terutama kalau server dan ponsel berdekatan. Tantangannya muncul pada dua hal:

1. Sisi pengirim harus mendukung mekanisme pencarian Care-of Address dan tunneling (tidak lagi sepenuhnya transparan seperti indirect routing).
2. Jika ponsel bergerak pindah lagi ke jaringan tamu kedua di tengah sesi, informasi lokasi di sisi pengirim bisa menjadi usang. Jaringan tamu pertama perlu berperan meneruskan (*anchor foreign agent*) atau pengirim harus segera diberi pembaruan lokasi baru.

## 3. Ringkasan Kapan Memilih Masing-Masing

Secara singkat, **indirect routing** unggul dalam kesederhanaan di sisi pengirim dan perpindahan lokasi yang mudah, tetapi menanggung risiko triangle routing dan beban terpusat di Home Agent. Sebaliknya, **direct routing** memangkas rute memutar dan mengurangi beban Home Agent, tetapi menuntut dukungan tambahan di sisi pengirim serta penanganan ekstra saat terjadi perpindahan berulang.

## Coba sendiri

### Melihat langsung beda jalur Indirect vs Direct Routing

Buka simulator berikut untuk mengamati pergerakan paket dan bungkus header IP langkah demi langkah pada tab **Indirect Routing**, **Direct Routing**, tabel **Perbandingan**, serta **Kuis** 10 soal pilihan ganda.

/labs/mobile-ip-indirect-direct-routing

## Hal yang disederhanakan

Diagram memfokuskan alur paket dari server menuju perangkat bergerak agar perbedaan triangle routing dan jalur langsung langsung terlihat. Aspek keamanan autentikasi pesan binding (seperti pada Mobile IPv6 di RFC 6275) dan reverse tunneling akibat ingress filtering firewall (RFC 3024) disajikan secara ringkas sebagai bahan lanjutan.
