Memasang satu router Wi-Fi di rumah biasanya cukup colok kabel dan ganti kata sandi. Begitu masuk ke gedung bertingkat, laboratorium, atau kantor dengan banyak Access Point (AP), asal pasang hampir pasti memicu keluhan klasik: sinyal penuh tapi internet lambat, ponsel ogah pindah ke AP terdekat, atau jaringan tamu malah bisa mengakses perangkat kantor.

Merancang Wi-Fi multi-AP yang nyaman sebenarnya bertumpu pada empat keputusan praktis yang bisa kita pelajari satu per satu.

## 1. Mengenal Gangguan CCI dan ACI

Saat dua AP dipasang berdekatan, pemilihan kanal sangat menentukan performa:

- **CCI (Co-Channel Interference)** terjadi jika dua AP yang saling mendengar memakai kanal yang sama persis, misalnya sama-sama di kanal 1. Keduanya tidak langsung merusak sinyal satu sama lain, tetapi terpaksa **berbagi waktu udara (*airtime*)** lewat CSMA/CA. Akibatnya kapasitas efektif masing-masing ikut turun.
- **ACI (Adjacent-Channel Interference)** jauh lebih buruk. Ini terjadi saat dua AP memakai kanal yang saling tumpang tindih sebagian, misalnya kanal 1 dan kanal 3 di pita 2,4 GHz. Perangkat tidak bisa membaca header satu sama lain dengan baik, sehingga sinyal tetangga dianggap *noise* yang merusak frame dan memicu pengiriman ulang berulang kali.

Di pita **2,4 GHz** dengan lebar kanal 20 MHz, aturan emasnya adalah hanya memakai tiga kanal yang tidak saling tumpang tindih: **kanal 1, 6, dan 11**.

## 2. Spektrum 2,4 GHz vs 5 GHz dan Kanal DFS

Di pita 2,4 GHz, memakai lebar kanal 40 MHz memang terdengar menggiurkan, tetapi langsung memakan hampir dua pertiga pita yang tersedia sehingga hampir pasti menabrak AP tetangga. Karena itu, di lingkungan ramai, 2,4 GHz jauh lebih sehat dibiarkan di **20 MHz**.

Sebaliknya, pita **5 GHz** menyediakan pilihan kanal non-overlap jauh lebih banyak sehingga lebih leluasa untuk gedung dengan kepadatan tinggi. Sebagian kanal 5 GHz termasuk kanal **DFS (Dynamic Frequency Selection)** yang dipakai bersama sistem radar cuaca atau penerbangan; jika AP mendeteksi sinyal radar, AP wajib segera pindah kanal.

## 3. Overlap Cakupan, Dead Zone, dan Sticky Client

Kalau dua AP dipasang terlalu berjauhan, muncul **dead zone** di tengah-tengah tempat sinyal hilang sama sekali. Sebaliknya, cakupan antar-AP perlu dirancang sedikit saling bertemu (*overlap*) agar ponsel punya kandidat AP baru sebelum sinyal lama benar-benar putus.

### Masalah daya pancar terlalu tinggi

Kesalahan yang sangat sering terjadi adalah menyetel daya pancar (*transmit power*) semua AP ke maksimum. Akibatnya sinyal AP lama masih terdengar cukup jauh meski klien sudah berdiri di bawah AP baru. Ponsel pun terjebak menjadi **sticky client** yang tetap memaksa bertahan di AP jauh dengan laju data rendah, padahal AP di atas kepalanya kosong.

## 4. Integrasi Jaringan dan Kesalahan Setup AP yang Sering Terjadi

Saat memasang banyak AP di jaringan kampus atau kantor, perhatikan urutan konfigurasi dasarnya:

1. Hubungkan AP ke switch pusat dan gunakan mode **Access Point** (bridge), lalu **matikan DHCP internal** pada AP agar tidak bentrok dengan DHCP server pusat dan tidak menimbulkan **Double NAT**.
2. Beri alamat IP manajemen yang rapi bagi tiap AP agar mudah dipantau.
3. Samakan **SSID** dan pengaturan keamanan di seluruh AP dalam satu ESS, tetapi bedakan kanalnya secara terencana.
4. Pisahkan trafik dosen, mahasiswa, dan tamu memakai **VLAN** serta aktifkan isolasi klien (*client isolation*) pada jaringan tamu bila perlu.
5. Uji roaming langsung dengan berjalan membawa ponsel di antara area cakupan AP.

## Coba sendiri

### Membandingkan konfigurasi AP yang benar dan salah

Di simulator berikut, kamu bisa mencoba lima modul interaktif (**CCI & ACI**, **Spektrum 2,4 / 5 GHz**, **Overlap & Roaming**, **Integrasi & Setup AP**, dan **Kesalahan & Solusi**), membuka **Kamus singkatan**, lalu menguji pemahaman lewat **Kuis** 10 soal.

/labs/desain-konfigurasi-ap

## Hal yang disederhanakan

Nilai kekuatan sinyal (RSSI), radius cakupan, dan waktu roaming di simulasi bersifat ilustratif untuk membantu memahami prinsip desain. Pada instalasi nyata, bahan dinding, lantai, regulasi kanal setempat, serta fitur pengelolaan radio (RRM) pada kontroler AP perlu diukur langsung melalui *site survey*.
