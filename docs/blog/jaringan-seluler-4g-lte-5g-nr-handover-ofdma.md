Berbeda dengan Wi-Fi yang umumnya mencakup satu ruangan atau gedung, jaringan seluler dirancang supaya kita tetap bisa menelepon dan membuka internet sambil naik kendaraan melintasi kota. Untuk mewujudkannya, wilayah layanan dibagi menjadi banyak sel yang masing-masing dilayani menara pemancar, lalu diatur oleh jaringan inti (*core network*) milik operator.

## 1. Alur Dasar Koneksi 4G LTE

Di arsitektur 4G LTE, perangkat pengguna seperti ponsel disebut **UE (User Equipment)**, sedangkan menara pemancarnya disebut **eNodeB**. Saat ponsel baru dinyalakan atau mengaktifkan data seluler, ia mencari sinyal eNodeB terdekat.

Namun, menara tidak bekerja sendirian. Permintaan koneksi diteruskan ke jaringan inti (**EPC**) yang memisahkan urusan kontrol dan urusan data:

- **MME** mengatur pensinyalan kontrol, autentikasi, dan mobilitas.
- **HSS** menyimpan data pelanggan untuk memastikan kartu SIM memang sah dan berhak memakai layanan.
- **S-GW** dan **P-GW** menangani jalur data pengguna, memberi alamat IP ke ponsel, lalu menghubungkannya ke internet publik.

## 2. Perpindahan Menara (Handover) Saat Bergerak

Ketika kamu bergerak menjauh dari menara asal (*source eNodeB*), kekuatan sinyal dari menara lama terus turun sementara sinyal menara di depan (*target eNodeB*) makin kuat. Ponsel melaporkan hasil pengukuran sinyal ini ke jaringan.

Jaringan lalu menyiapkan perpindahan lebih dulu di belakang layar: menara target disiapkan untuk menerima sesi aktif, jalur data di jaringan inti diarahkan ke menara baru, barulah ponsel beralih ke menara target. Proses terkoordinasi inilah yang disebut **handover**, sehingga panggilan atau video yang sedang berjalan tidak putus di tengah jalan.

## 3. 5G New Radio: Beda FR1 dan FR2

Masuk ke **5G New Radio (5G NR)**, menaranya disebut **gNodeB**. Selain mendukung pengarahan sinyal yang lebih terfokus (*beamforming*) dan latensi rendah untuk beragam kebutuhan (mulai dari streaming cepat sampai perangkat IoT padat), 5G juga memanfaatkan dua rentang frekuensi utama yang karakternya sangat berbeda:

### FR1 (Sub-6 GHz) vs FR2 (mmWave)

- **FR1** bekerja di frekuensi lebih rendah. Cakupannya luas dan sinyalnya lebih sanggup menembus bangunan, cocok untuk area permukiman atau dalam gedung.
- **FR2** memakai gelombang milimeter (*mmWave*) yang sangat lebar. Kecepatannya sangat tinggi, tetapi jangkauannya pendek dan mudah terhalang tembok, pepohonan, bahkan tubuh manusia.

Itulah sebabnya ikon "5G" di layar ponsel tidak selalu memberi kecepatan yang sama di setiap lokasi: di satu tempat kamu mungkin berada di pita FR1 yang fokus pada cakupan, sementara di area padat tertentu operator memasang pemancar FR2.

## 4. OFDM dan OFDMA: Cara Membagi Pita Radio

Bagaimana satu menara melayani puluhan ponsel secara bersamaan di pita radio yang terbatas? Kuncinya ada pada **OFDM** dan **OFDMA**.

Bayangkan satu jalan raya lebar. **OFDM (Orthogonal Frequency Division Multiplexing)** membagi satu kanal radio lebar menjadi banyak sub-kanal frekuensi kecil (*subcarrier*) yang tersusun rapat tanpa saling mengganggu, sehingga data bisa dikirim paralel. Lalu **OFDMA (Orthogonal Frequency Division Multiple Access)** menambahkan pengaturan pembagian waktu dan frekuensi tersebut ke beberapa pengguna sekaligus. Jadi, di satu momen yang sama, pengguna A, B, dan C bisa memakai potongan subcarrier berbeda secara bersamaan.

## Coba sendiri

### Menjelajahi 4G LTE, handover, 5G NR, dan grid OFDMA

Di simulator berikut, tersedia lima modul animasi (**4G LTE Dasar**, **Perpindahan Menara 4G**, **5G NR Dasar**, **FR1 vs FR2 5G**, dan **OFDM & OFDMA**), tombol **Kenali komponen** dan **Kamus singkatan**, serta **Kuis** 10 soal untuk menguji pemahaman.

/labs/seluler-4g-5g

## Hal yang disederhanakan

Urutan pesan pensinyalan di jaringan inti, jumlah subcarrier pada grid OFDM (6 subcarrier dan 8 interval simbol), serta contoh jaringan 5G Standalone (SA) diringkas agar alur konsepnya cepat ditangkap. Pada sistem operator nyata, ratusan subcarrier, pembagian uplink/downlink (FDD/TDD), dan manajemen interferensi antar-sel bekerja jauh lebih detail.
