Tidak semua komunikasi nirkabel butuh jangkauan puluhan meter seperti Wi-Fi. Saat ponsel terhubung ke headset, mouse, smartwatch, atau sensor suhu di meja kerja, jaringan yang terbentuk berskala sangat dekat. Inilah wilayah **PAN (Personal Area Network)**, dan teknologi yang paling akrab kita pakai sehari-hari adalah **Bluetooth**.

Menariknya, di balik satu nama "Bluetooth" sebenarnya ada dua gaya kerja yang berbeda jauh: **Bluetooth Classic** untuk aliran data rutin seperti audio, dan **Bluetooth Low Energy (BLE)** untuk perangkat mungil yang baterainya harus awet berbulan-bulan.

## 1. Topologi Piconet pada Bluetooth Classic

Di Bluetooth Classic, perangkat tidak saling berbicara sesuka hati. Mereka membentuk kelompok kecil bernama **Piconet** yang dipimpin satu perangkat pengatur (**Central**) dan bisa melayani beberapa perangkat pendamping (**Peripheral**), misalnya ponsel sebagai Central yang tersambung ke headset dan mouse sekaligus.

Central mengatur jam bersama serta giliran komunikasi (*polling*). Peripheral hanya mengirim data ketika mendapat giliran dari Central. Dengan aturan terpusat ini, perangkat-perangkat kecil tidak perlu menjalankan mekanisme rebutan kanal yang rumit. Dalam satu Piconet Bluetooth Classic, jumlah Peripheral yang aktif berkomunikasi secara bersamaan dibatasi hingga 7 perangkat.

## 2. FHSS dan AFH: Menghindari Gangguan di Pita 2,4 GHz

Bluetooth bekerja di pita frekuensi 2,4 GHz, tempat yang sama padatnya dengan Wi-Fi dan berbagai perangkat rumah tangga lain. Agar koneksi tidak mudah rontok saat satu frekuensi terganggu, Bluetooth Classic menggunakan **FHSS (Frequency Hopping Spread Spectrum)**.

### Bagaimana AFH membuat koneksi lebih stabil?

Alih-alih diam di satu kanal, pengirim dan penerima sepakat melompat cepat di antara 79 kanal secara serempak. Kalau satu kanal kebetulan bertabrakan dengan sinyal Wi-Fi, hanya sebagian kecil paket yang terdampak. Lebih pintar lagi, fitur **AFH (Adaptive Frequency Hopping)** memetakan kanal mana yang sering bermasalah, lalu mengurangi penggunaan kanal buruk tersebut sementara waktu sehingga transmisi lebih banyak melewati kanal yang bersih.

## 3. Bluetooth Low Energy (BLE) dan Hemat Daya

Sensor suhu, gelang kebugaran, atau pelacak barang tidak butuh mengirim suara terus-menerus. Mereka hanya mengirim beberapa byte data setiap sekian detik atau menit. **BLE** dirancang tepat untuk pola seperti itu.

Perangkat BLE mengumumkan keberadaannya lewat paket siaran singkat (*advertising*), membangun koneksi ringan, lalu **menidurkan radionya** di antara jadwal pengiriman. Begitu waktunya tiba, sensor bangun sebentar, mengirim angka pengukuran, lalu tidur lagi. Pola kerja singkat inilah yang membuat baterai koin kecil pada sensor BLE bisa bertahan berbulan-bulan.

## 4. Studi Kasus Privasi: Exposure Notification

Siaran BLE juga pernah dipakai secara luas pada sistem **Exposure Notification** untuk mencatat kedekatan antarponsel tanpa perlu melacak koordinat GPS. Alih-alih menyiarkan nama pemilik atau alamat tetap, ponsel menyiarkan pengenal acak yang berganti secara berkala (*Rolling Proximity Identifier*).

Ponsel lain di sekitar mencatat kode acak yang ia dengar di penyimpanan lokalnya sendiri. Saat ada pengguna yang melapor positif dan mengizinkan unggahan kunci harian, ponsel lain mengunduh daftar kunci tersebut dan mencocokkannya secara lokal. Dengan rancangan ini, catatan pertemuan tetap berada di perangkat masing-masing tanpa membeberkan peta lokasi pengguna ke server pusat.

## Coba sendiri

### Menelusuri Piconet, lompatan kanal, BLE, dan Exposure Notification

Gunakan simulator di bawah ini untuk melihat langsung giliran polling pada **Piconet**, peta 79 kanal **FHSS / AFH**, siklus tidur-bangun sensor pada **BLE**, serta alur privasi **Exposure Notification**. Setelah selesai, coba uji pemahamanmu di tab **Kuis** (10 soal).

/labs/bluetooth-pan-piconet-ble

## Hal yang disederhanakan

Kecepatan lompatan kanal, jeda tidur BLE, dan daftar 79 kanal ditampilkan dalam bentuk animasi bertahap agar mudah diikuti mata. Rincian kriptografi penuh pada penurunan kunci Exposure Notification dan profil GATT BLE diringkas ke konsep intinya.
