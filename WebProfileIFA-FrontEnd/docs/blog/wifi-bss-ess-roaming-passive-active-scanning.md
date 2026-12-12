Kalau kamu berjalan dari lobi kampus menuju ruang kelas di lantai dua, biasanya ponsel tetap terhubung ke satu nama Wi-Fi yang sama. Di balik layar, ponsel sebenarnya tidak sedang menempel ke satu antena raksasa. Ia berpindah dari satu Access Point ke Access Point lain tanpa meminta kamu mengetik ulang kata sandi.

Supaya mekanisme ini masuk akal, ada tiga konsep dasar di standar IEEE 802.11 yang perlu kita bedakan lebih dulu: **BSS**, **ESS**, dan cara perangkat memindai sinyal (**scanning**).

## 1. Bedanya BSS dan ESS

Satu Access Point (AP) bersama semua laptop dan ponsel yang tersambung kepadanya disebut **BSS (Basic Service Set)**. Tiap BSS punya pengenal unik bernama **BSSID**, yang nilainya diambil dari alamat MAC antarmuka radio milik AP tersebut. Jadi, walaupun dua ruangan sama-sama menampilkan nama Wi-Fi `Kampus-WiFi`, keduanya tetap merupakan dua BSS terpisah selama ditangani oleh dua AP berbeda.

Ketika beberapa BSS dihubungkan ke jaringan kabel yang sama (Distribution System, misalnya switch gedung) dan memakai nama jaringan atau **SSID** yang sama, gabungan itu membentuk **ESS (Extended Service Set)**.

### Kenapa ESS memudahkan roaming?

Karena semua AP berbagi SSID dan jaringan belakang yang sama, ponsel menganggap seluruh area cakupan sebagai satu jaringan logis. Begitu sinyal AP pertama melemah saat kamu berjalan menjauh, ponsel dapat berpindah asosiasi ke AP kedua yang sinyalnya lebih kuat. Proses perpindahan antar-AP di dalam satu ESS inilah yang disebut **roaming**.

## 2. Passive Scanning: Menunggu Beacon Frame

Sebelum bisa terhubung, ponsel harus tahu dulu AP apa saja yang tersedia di sekitarnya dan bekerja di kanal mana. Cara pertama adalah **passive scanning**.

Pada mode ini, klien tidak mengirim sinyal pencarian apa pun. Ia cukup berpindah dari satu kanal ke kanal lain, lalu mendengarkan **Beacon Frame** yang memang rutin dipancarkan setiap AP (umumnya sekitar setiap 100 milidetik). Di dalam beacon sudah tercantum SSID, BSSID, kanal, serta kemampuan keamanan AP.

Setelah mendengar beacon dari AP yang diinginkan, klien memilih AP tersebut, menjalankan tahap autentikasi, lalu mengirim **Association Request** yang dibalas **Association Response** oleh AP. Kelebihannya, klien lebih hemat mengirim paket radio. Kekurangannya, klien harus menunggu giliran beacon di tiap kanal sehingga proses penemuan terasa sedikit lebih lambat.

## 3. Active Scanning: Bertanya Lewat Probe Request

Cara kedua adalah **active scanning**, yang biasanya dipakai ketika perangkat ingin menemukan AP lebih cepat (misalnya saat baru menyalakan Wi-Fi atau sedang mencari jaringan untuk roaming).

Alih-alih menunggu beacon, klien mengirim frame **Probe Request** di kanal yang dipindai. AP yang menangkap permintaan tersebut segera membalas dengan **Probe Response** berisi informasi yang mirip dengan isi beacon. Begitu klien menentukan AP terbaik, alur lanjutannya sama: autentikasi, lalu asosiasi dengan AP terpilih.

## Coba sendiri

### Mengamati BSS, ESS, dan proses scanning

Di simulator di bawah ini, kamu bisa mencoba tiga tab utama secara bertahap: perpindahan klien antar-AP pada **BSS / ESS & Roaming**, alur **Passive Scanning** yang menunggu Beacon Frame, dan **Active Scanning** yang mengirim Probe Request. Di bagian akhir juga tersedia tab **Kuis** berisi 10 soal latihan beserta kamus istilah untuk mengecek pemahamanmu.

/labs/wifi-bss-ess-scanning

## Hal yang disederhanakan

Simulator memfokuskan alur pada pertukaran frame manajemen inti (Beacon, Probe, Authentication, dan Association) dengan jarak, kekuatan sinyal, serta waktu tunda yang dibuat ilustratif. Pada perangkat nyata, keputusan roaming juga dipengaruhi standar tambahan seperti 802.11k/v/r dan kebijakan driver masing-masing sistem operasi.
