Di jaringan kabel Ethernet lama, perangkat bisa mendeteksi tabrakan sinyal sambil mengirim data. Di Wi-Fi, hal itu sulit dilakukan karena daya pancar radio pengirim sendiri jauh lebih kuat daripada sinyal lemah yang datang dari perangkat lain. Akibatnya, Wi-Fi tidak memakai deteksi tabrakan (CSMA/CD), melainkan **menghindari tabrakan** lewat **CSMA/CA**.

## 1. CSMA/CA dan Random Backoff

Bayangkan beberapa orang berada di ruang rapat yang sama. Sebelum bicara, setiap orang mendengarkan dulu apakah ruangan sedang sepi. Di Wi-Fi, bila kanal terasa kosong selama durasi **DIFS**, perangkat tidak langsung berebut mengirim bersamaan. Masing-masing mengambil angka hitung mundur acak (**random backoff**).

Perangkat dengan hitungan paling kecil habis duluan, lalu mulai mengirim frame data. Perangkat lain yang mendengar kanal menjadi sibuk langsung membekukan sisa hitungan backoff mereka, bukan mengulang dari nol. Setelah penerima membalas dengan frame **ACK** (tanda terima), perangkat yang menunggu melanjutkan sisa hitungannya.

## 2. Hidden Terminal dan Peran RTS/CTS

Mekanisme "dengar sebelum kirim" punya satu lubang klasik bernama **hidden terminal**. Misalkan Laptop A ada di sisi kiri ruangan dan Ponsel C di sisi kanan, sedangkan Access Point B berada di tengah. A dan C sama-sama menjangkau AP B, tetapi keduanya tidak saling mendengar satu sama lain karena terhalang jarak atau tembok. Saat A mengirim ke B, C mengira udara kosong lalu ikut mengirim, sehingga sinyal mereka bertabrakan di AP B.

### Memesan saluran lewat RTS dan CTS

Untuk meredam tabrakan pada frame berukuran besar, Wi-Fi menyediakan mekanisme opsional **RTS/CTS** (Request to Send / Clear to Send). Sebelum mengirim data panjang, A mengirim paket kecil RTS ke AP B. AP B membalas dengan CTS yang mencantumkan durasi pemakaian kanal. Karena C berada di jangkauan AP B, C mendengar CTS tersebut lalu menyetel timer diam (**NAV**) agar tidak mengirim sampai transaksi A selesai.

## 3. Kenapa Frame Wi-Fi Punya Tiga hingga Empat Alamat MAC?

Di jaringan kabel Ethernet, frame cukup membawa dua alamat: pengirim dan penerima. Di Wi-Fi mode infrastruktur, frame biasanya membawa **tiga alamat MAC**, karena perangkat pengirim di udara (misalnya laptop) belum tentu merupakan tujuan akhir di jaringan kabel (misalnya router gateway). AP berperan sebagai jembatan yang meneruskan frame antara udara dan kabel, sehingga alamat AP, alamat klien, dan alamat perangkat di sisi kabel perlu dibedakan dengan jelas. Alamat keempat baru dipakai pada skenario khusus jembatan antar-AP (WDS).

## 4. Rate Anomaly dan Dampak Noise Radio pada TCP

Pernah merasa Wi-Fi mendadak pelan padahal laptopmu duduk tepat di sebelah router? Penyebabnya sering kali **802.11 Rate Anomaly**. Dalam satu kanal yang dipakai bersama, setiap perangkat mendapat kesempatan kirim yang relatif adil per frame. Masalahnya, satu ponsel di pojok ruangan yang turun ke kecepatan 1 Mbps menyita waktu udara (*airtime*) jauh lebih lama untuk mengirim 1.500 byte dibanding laptop 54 Mbps. Laptop cepat pun ikut lama menunggu giliran.

Selain itu, gangguan radio (*noise*) bisa membuat segmen TCP rusak di udara. Jika pengiriman ulang lokal di lapisan Wi-Fi tetap gagal, paket tidak sampai ke server. Server akan mengirim tiga ACK duplikat yang memicu **Fast Retransmit** dan membuat TCP Reno menurunkan *congestion window* (`cwnd`), padahal masalah aslinya adalah gangguan sinyal radio, bukan kemacetan router di internet.

## Coba sendiri

### Menguji enam skenario MAC dan performa Wi-Fi

Di simulator berikut, kamu bisa menjalankan enam skenario interaktif: **CSMA/CA**, **RTS/CTS**, struktur alamat **MAC Frame**, **Rate Anomaly**, **Noise & TCP**, serta **Hidden Terminal**, ditambah tab **Kuis** berisi 15 soal evaluasi.

/labs/wifi-mac-rts-cts

## Hal yang disederhanakan

Angka slot backoff, durasi NAV, kecepatan 1 Mbps vs 54 Mbps, dan kurva `cwnd` TCP Reno disusun sebagai model pembelajaran agar pola sebab-akibatnya langsung terbaca. Pada Wi-Fi modern (seperti Wi-Fi 5/6), agregasi frame dan penjadwalan OFDMA ikut memengaruhi perilaku airtime di lapangan.
