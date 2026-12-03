-- Publish 7 Wireless & Mobile Networking Interactive Lab Blog Posts
INSERT INTO "Category" ("id","name","slug","createdAt","updatedAt")
SELECT 'clabcatjaringankomputer00', 'Jaringan Komputer', 'jaringan-komputer', CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Category" WHERE "slug" = 'jaringan-komputer');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsecjaringankompute', 'jaringan komputer', 'jaringan-komputer', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'jaringan-komputer');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagwlwifi000000000000', 'Wi-Fi', 'wifi', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'wifi');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagwl8021100000000000', 'IEEE 802.11', 'ieee-802-11', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'ieee-802-11');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagwlroaming000000000', 'Roaming', 'roaming', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'roaming');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagwlcsmaca0000000000', 'CSMA/CA', 'csma-ca', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'csma-ca');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagwlrtscts0000000000', 'RTS/CTS', 'rts-cts', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'rts-cts');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagwlbluetooth0000000', 'Bluetooth', 'bluetooth', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'bluetooth');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagwlble0000000000000', 'BLE', 'ble', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'ble');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagwlpan0000000000000', 'PAN', 'pan', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'pan');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagwl4glte00000000000', '4G LTE', '4g-lte', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = '4g-lte');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagwl5gnr000000000000', '5G NR', '5g-nr', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = '5g-nr');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagwlofdma00000000000', 'OFDMA', 'ofdma', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'ofdma');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagwlmobileip00000000', 'Mobile IP', 'mobile-ip', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'mobile-ip');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagwlaccesspoint00000', 'Access Point', 'access-point', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'access-point');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagwlnirkabel00000000', 'Jaringan Nirkabel', 'jaringan-nirkabel', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'jaringan-nirkabel');

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabwl01wifibssess0000000', 'wifi-bss-ess-roaming-passive-active-scanning', 'Wi-Fi 802.11: BSS, ESS, Roaming, dan Cara Scanning', 'Pahami beda BSS dan ESS pada Wi-Fi, bagaimana HP menemukan Access Point lewat passive atau active scanning, lalu berpindah sel saat roaming.', 'Kalau kamu berjalan dari lobi kampus menuju ruang kelas di lantai dua, biasanya ponsel tetap terhubung ke satu nama Wi-Fi yang sama. Di balik layar, ponsel sebenarnya tidak sedang menempel ke satu antena raksasa. Ia berpindah dari satu Access Point ke Access Point lain tanpa meminta kamu mengetik ulang kata sandi.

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

Simulator memfokuskan alur pada pertukaran frame manajemen inti (Beacon, Probe, Authentication, dan Association) dengan jarak, kekuatan sinyal, serta waktu tunda yang dibuat ilustratif. Pada perangkat nyata, keputusan roaming juga dipengaruhi standar tambahan seperti 802.11k/v/r dan kebijakan driver masing-masing sistem operasi.', '/images/blog/wifi-bss-ess-scanning/cover.png', 'Wi-Fi 802.11: BSS, ESS, Roaming, dan Cara Scanning', 'Pahami beda BSS dan ESS pada Wi-Fi, bagaimana HP menemukan Access Point lewat passive atau active scanning, lalu berpindah sel saat roaming.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 1000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 1000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 1000, '[{"title": "Computer Networking: A Top-Down Approach (8th ed.), Chapter 7: Wireless and Mobile Networks", "authors": "Kurose, J. F. dan Ross, K. W.", "year": "2021", "url": "https://gaia.cs.umass.edu/kurose_ross/index.php"}, {"title": "IEEE Std 802.11: Wireless LAN Medium Access Control (MAC) and Physical Layer (PHY) Specifications", "authors": "IEEE Standards Association", "year": "2020", "url": "https://standards.ieee.org/ieee/802.11/7028/"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'wifi-bss-ess-roaming-passive-active-scanning');
INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'wifi-bss-ess-roaming-passive-active-scanning' AND c."slug" IN ('jaringan-komputer')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");
INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'wifi-bss-ess-roaming-passive-active-scanning' AND t."slug" IN ('wifi','ieee-802-11','roaming','jaringan-komputer','jaringan-nirkabel')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id" AND "B" = t."id");
INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevwl01wifibssess0000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000 + 1000
FROM "Post" p WHERE p."slug" = 'wifi-bss-ess-roaming-passive-active-scanning'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabwl02wifimac0000000000', 'wifi-mac-csmaca-rts-cts-hidden-terminal-rate-anomaly', 'MAC Wi-Fi: CSMA/CA, RTS/CTS, Hidden Terminal, dan Rate Anomaly', 'Pelajari cara Wi-Fi mengatur giliran kirim dengan CSMA/CA, peran RTS/CTS menghadapi hidden terminal, alamat MAC frame 802.11, dan efek rate anomaly.', 'Di jaringan kabel Ethernet lama, perangkat bisa mendeteksi tabrakan sinyal sambil mengirim data. Di Wi-Fi, hal itu sulit dilakukan karena daya pancar radio pengirim sendiri jauh lebih kuat daripada sinyal lemah yang datang dari perangkat lain. Akibatnya, Wi-Fi tidak memakai deteksi tabrakan (CSMA/CD), melainkan **menghindari tabrakan** lewat **CSMA/CA**.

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

Angka slot backoff, durasi NAV, kecepatan 1 Mbps vs 54 Mbps, dan kurva `cwnd` TCP Reno disusun sebagai model pembelajaran agar pola sebab-akibatnya langsung terbaca. Pada Wi-Fi modern (seperti Wi-Fi 5/6), agregasi frame dan penjadwalan OFDMA ikut memengaruhi perilaku airtime di lapangan.', '/images/blog/wifi-mac-rts-cts/cover.png', 'MAC Wi-Fi: CSMA/CA, RTS/CTS, Hidden Terminal, Rate Anomaly', 'Pelajari cara Wi-Fi mengatur giliran kirim dengan CSMA/CA, peran RTS/CTS menghadapi hidden terminal, alamat MAC frame 802.11, dan efek rate anomaly.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 2000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 2000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 2000, '[{"title": "Performance Anomaly of 802.11b", "authors": "Heusse, M., Rousseau, F., Berger-Sabbatel, G., dan Duda, A.", "year": "2003", "url": "https://drakkar.imag.fr/news/infocom03-anomalies-de-performances-des-reseaux-wi-fi/"}, {"title": "RFC 5681: TCP Congestion Control", "authors": "Allman, M., Paxson, V., dan Blanton, E.", "year": "2009", "url": "https://www.rfc-editor.org/rfc/rfc5681.html"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'wifi-mac-csmaca-rts-cts-hidden-terminal-rate-anomaly');
INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'wifi-mac-csmaca-rts-cts-hidden-terminal-rate-anomaly' AND c."slug" IN ('jaringan-komputer')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");
INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'wifi-mac-csmaca-rts-cts-hidden-terminal-rate-anomaly' AND t."slug" IN ('wifi','csma-ca','rts-cts','ieee-802-11','jaringan-komputer')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id" AND "B" = t."id");
INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevwl02wifimac0000000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000 + 2000
FROM "Post" p WHERE p."slug" = 'wifi-mac-csmaca-rts-cts-hidden-terminal-rate-anomaly'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabwl03bluetooth00000000', 'bluetooth-pan-piconet-fhss-afh-dan-ble', 'Bluetooth dan PAN: Piconet, FHSS/AFH, BLE, dan Privasi', 'Mengenal topologi Piconet pada Bluetooth Classic, cara FHSS dan AFH menghindari gangguan, hemat daya pada BLE, serta studi kasus Exposure Notification.', 'Tidak semua komunikasi nirkabel butuh jangkauan puluhan meter seperti Wi-Fi. Saat ponsel terhubung ke headset, mouse, smartwatch, atau sensor suhu di meja kerja, jaringan yang terbentuk berskala sangat dekat. Inilah wilayah **PAN (Personal Area Network)**, dan teknologi yang paling akrab kita pakai sehari-hari adalah **Bluetooth**.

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

Kecepatan lompatan kanal, jeda tidur BLE, dan daftar 79 kanal ditampilkan dalam bentuk animasi bertahap agar mudah diikuti mata. Rincian kriptografi penuh pada penurunan kunci Exposure Notification dan profil GATT BLE diringkas ke konsep intinya.', '/images/blog/bluetooth-pan-piconet-ble/cover.png', 'Bluetooth dan PAN: Piconet, FHSS/AFH, BLE, dan Privasi', 'Mengenal topologi Piconet pada Bluetooth Classic, cara FHSS dan AFH menghindari gangguan, hemat daya pada BLE, serta studi kasus Exposure Notification.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 3000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 3000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 3000, '[{"title": "Bluetooth Technology Overview", "authors": "Bluetooth SIG", "year": "2024", "url": "https://www.bluetooth.com/learn-about-bluetooth/tech-overview/"}, {"title": "Bluetooth Low Energy Primer", "authors": "Bluetooth SIG", "year": "2024", "url": "https://www.bluetooth.com/bluetooth-le-primer/"}, {"title": "Exposure Notifications: Frequently Asked Questions", "authors": "Apple dan Google", "year": "2020", "url": "https://www.google.com/covid19/exposurenotifications/pdfs/Exposure-Notification-FAQ-v1.2.pdf"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'bluetooth-pan-piconet-fhss-afh-dan-ble');
INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'bluetooth-pan-piconet-fhss-afh-dan-ble' AND c."slug" IN ('jaringan-komputer')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");
INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'bluetooth-pan-piconet-fhss-afh-dan-ble' AND t."slug" IN ('bluetooth','ble','pan','jaringan-komputer','jaringan-nirkabel')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id" AND "B" = t."id");
INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevwl03bluetooth00000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000 + 3000
FROM "Post" p WHERE p."slug" = 'bluetooth-pan-piconet-fhss-afh-dan-ble'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabwl04seluler4g5g000000', 'jaringan-seluler-4g-lte-5g-nr-handover-ofdma', 'Jaringan Seluler 4G LTE dan 5G NR: Handover, FR1/FR2, OFDMA', 'Pelajari alur koneksi HP ke menara 4G LTE, proses handover saat bergerak, beda spektrum 5G FR1 dan FR2, serta cara kerja OFDM dan OFDMA.', 'Berbeda dengan Wi-Fi yang umumnya mencakup satu ruangan atau gedung, jaringan seluler dirancang supaya kita tetap bisa menelepon dan membuka internet sambil naik kendaraan melintasi kota. Untuk mewujudkannya, wilayah layanan dibagi menjadi banyak sel yang masing-masing dilayani menara pemancar, lalu diatur oleh jaringan inti (*core network*) milik operator.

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

Urutan pesan pensinyalan di jaringan inti, jumlah subcarrier pada grid OFDM (6 subcarrier dan 8 interval simbol), serta contoh jaringan 5G Standalone (SA) diringkas agar alur konsepnya cepat ditangkap. Pada sistem operator nyata, ratusan subcarrier, pembagian uplink/downlink (FDD/TDD), dan manajemen interferensi antar-sel bekerja jauh lebih detail.', '/images/blog/seluler-4g-5g/cover.png', 'Jaringan Seluler 4G LTE dan 5G NR: Handover, FR1/FR2, OFDMA', 'Pelajari alur koneksi HP ke menara 4G LTE, proses handover saat bergerak, beda spektrum 5G FR1 dan FR2, serta cara kerja OFDM dan OFDMA.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 4000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 4000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 4000, '[{"title": "LTE Physical Layer Overview", "authors": "Keysight Technologies", "year": "2024", "url": "https://helpfiles.keysight.com/csg/89600B/Webhelp/Subsystems/lte/content/lte_overview.htm"}, {"title": "5G Explained: Waveforms, Frame Structure, and Numerology", "authors": "MathWorks", "year": "2024", "url": "https://www.mathworks.com/videos/5g-explained-5g-waveforms-frame-structure-and-numerology-1558600202574.html"}, {"title": "Computer Networking: A Top-Down Approach (8th ed.), Section 7.4 Cellular Networks: 4G and 5G", "authors": "Kurose, J. F. dan Ross, K. W.", "year": "2021", "url": "https://gaia.cs.umass.edu/kurose_ross/index.php"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'jaringan-seluler-4g-lte-5g-nr-handover-ofdma');
INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'jaringan-seluler-4g-lte-5g-nr-handover-ofdma' AND c."slug" IN ('jaringan-komputer')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");
INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'jaringan-seluler-4g-lte-5g-nr-handover-ofdma' AND t."slug" IN ('4g-lte','5g-nr','ofdma','jaringan-komputer','jaringan-nirkabel')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id" AND "B" = t."id");
INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevwl04seluler4g5g000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000 + 4000
FROM "Post" p WHERE p."slug" = 'jaringan-seluler-4g-lte-5g-nr-handover-ofdma'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabwl05mobilitasl3000000', 'mobilitas-jaringan-layer-3-cara-kerja-mobile-ip', 'Mobilitas Jaringan Layer 3 dan Cara Kerja Mobile IP', 'Mengapa unduhan TCP bisa terganggu saat HP pindah jaringan dan berganti alamat IP? Pahami solusi Mobile IP dengan Home Address dan Care-of Address.', 'Berpindah antar-Access Point dalam satu gedung yang memakai subnet sama biasanya tidak terasa apa-apa karena alamat IP perangkat tetap sama. Ceritanya berubah total begitu kamu melangkah keluar gedung dan ponsel berpindah ke jaringan lain yang punya subnet berbeda, misalnya dari Wi-Fi kampus ke jaringan tamu atau hotspot lain.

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

Alamat IP yang tampil di simulasi hanyalah contoh edukatif untuk memperlihatkan perubahan *4-tuple* TCP dan mekanisme registrasi Mobile IPv4 (RFC 5944). Pada jaringan seluler 4G/5G nyata, mobilitas serupa ditangani oleh protokol khusus operator seperti GTP tunnel di jaringan inti.', '/images/blog/mobilitas-layer3-mobile-ip/cover.png', 'Mobilitas Jaringan Layer 3 dan Cara Kerja Mobile IP', 'Mengapa unduhan TCP bisa terganggu saat HP pindah jaringan dan berganti alamat IP? Pahami solusi Mobile IP dengan Home Address dan Care-of Address.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 5000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 5000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 5000, '[{"title": "RFC 5944: IP Mobility Support for IPv4, Revised", "authors": "Perkins, C.", "year": "2010", "url": "https://www.rfc-editor.org/rfc/rfc5944.html"}, {"title": "Computer Networking: A Top-Down Approach (8th ed.), Section 7.5–7.6 Mobility Management and Mobile IP", "authors": "Kurose, J. F. dan Ross, K. W.", "year": "2021", "url": "https://gaia.cs.umass.edu/kurose_ross/index.php"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'mobilitas-jaringan-layer-3-cara-kerja-mobile-ip');
INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'mobilitas-jaringan-layer-3-cara-kerja-mobile-ip' AND c."slug" IN ('jaringan-komputer')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");
INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'mobilitas-jaringan-layer-3-cara-kerja-mobile-ip' AND t."slug" IN ('mobile-ip','jaringan-komputer','jaringan-nirkabel','roaming')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id" AND "B" = t."id");
INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevwl05mobilitasl3000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000 + 5000
FROM "Post" p WHERE p."slug" = 'mobilitas-jaringan-layer-3-cara-kerja-mobile-ip'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabwl06mobileiproute0000', 'mobile-ip-indirect-routing-vs-direct-routing', 'Mobile IP: Perbandingan Indirect Routing dan Direct Routing', 'Bandingkan indirect routing lewat Home Agent dan direct routing pada Mobile IP, termasuk masalah triangle routing, tunneling, dan dampaknya saat handover.', 'Setelah memahami bagaimana Mobile IP menjaga alamat identitas (**Home Address**) tetap stabil lewat bantuan **Care-of Address**, muncul pertanyaan lanjutan yang sangat praktis: lewat jalur mana sebenarnya paket dari server lawan menuju ponsel yang sedang berada di luar jaringan asalnya?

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

Diagram memfokuskan alur paket dari server menuju perangkat bergerak agar perbedaan triangle routing dan jalur langsung langsung terlihat. Aspek keamanan autentikasi pesan binding (seperti pada Mobile IPv6 di RFC 6275) dan reverse tunneling akibat ingress filtering firewall (RFC 3024) disajikan secara ringkas sebagai bahan lanjutan.', '/images/blog/mobile-ip-indirect-direct-routing/cover.png', 'Mobile IP: Perbandingan Indirect Routing dan Direct Routing', 'Bandingkan indirect routing lewat Home Agent dan direct routing pada Mobile IP, termasuk masalah triangle routing, tunneling, dan dampaknya saat handover.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 6000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 6000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 6000, '[{"title": "RFC 5944: IP Mobility Support for IPv4, Revised", "authors": "Perkins, C.", "year": "2010", "url": "https://www.rfc-editor.org/rfc/rfc5944"}, {"title": "RFC 3024: Reverse Tunneling for Mobile IP", "authors": "Montenegro, G.", "year": "2001", "url": "https://www.rfc-editor.org/rfc/rfc3024"}, {"title": "RFC 6275: Mobility Support in IPv6", "authors": "Perkins, C., Johnson, D., dan Arkko, J.", "year": "2011", "url": "https://www.rfc-editor.org/rfc/rfc6275"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'mobile-ip-indirect-routing-vs-direct-routing');
INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'mobile-ip-indirect-routing-vs-direct-routing' AND c."slug" IN ('jaringan-komputer')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");
INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'mobile-ip-indirect-routing-vs-direct-routing' AND t."slug" IN ('mobile-ip','jaringan-komputer','roaming','jaringan-nirkabel')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id" AND "B" = t."id");
INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevwl06mobileiproute0', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000 + 6000
FROM "Post" p WHERE p."slug" = 'mobile-ip-indirect-routing-vs-direct-routing'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabwl07desainap000000000', 'desain-dan-konfigurasi-access-point-wifi', 'Desain dan Konfigurasi Access Point Wi-Fi: Kanal hingga Roaming', 'Panduan praktis desain Wi-Fi multi-AP: menghindari CCI dan ACI, memilih pita 2,4 GHz vs 5 GHz, mengatur overlap roaming, VLAN, serta mencegah Double NAT.', 'Memasang satu router Wi-Fi di rumah biasanya cukup colok kabel dan ganti kata sandi. Begitu masuk ke gedung bertingkat, laboratorium, atau kantor dengan banyak Access Point (AP), asal pasang hampir pasti memicu keluhan klasik: sinyal penuh tapi internet lambat, ponsel ogah pindah ke AP terdekat, atau jaringan tamu malah bisa mengakses perangkat kantor.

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

Nilai kekuatan sinyal (RSSI), radius cakupan, dan waktu roaming di simulasi bersifat ilustratif untuk membantu memahami prinsip desain. Pada instalasi nyata, bahan dinding, lantai, regulasi kanal setempat, serta fitur pengelolaan radio (RRM) pada kontroler AP perlu diukur langsung melalui *site survey*.', '/images/blog/desain-konfigurasi-ap/cover.png', 'Desain dan Konfigurasi Access Point Wi-Fi: Kanal & Roaming', 'Panduan praktis desain Wi-Fi multi-AP: menghindari CCI dan ACI, memilih pita 2,4 GHz vs 5 GHz, mengatur overlap roaming, VLAN, serta mencegah Double NAT.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 7000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 7000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 7000, '[{"title": "IEEE Std 802.11: Wireless LAN Medium Access Control (MAC) and Physical Layer (PHY) Specifications", "authors": "IEEE Standards Association", "year": "2020", "url": "https://standards.ieee.org/ieee/802.11/7028/"}, {"title": "Computer Networking: A Top-Down Approach (8th ed.), Chapter 7: Wireless and Mobile Networks", "authors": "Kurose, J. F. dan Ross, K. W.", "year": "2021", "url": "https://gaia.cs.umass.edu/kurose_ross/index.php"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'desain-dan-konfigurasi-access-point-wifi');
INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'desain-dan-konfigurasi-access-point-wifi' AND c."slug" IN ('jaringan-komputer')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");
INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'desain-dan-konfigurasi-access-point-wifi' AND t."slug" IN ('access-point','wifi','roaming','jaringan-komputer','jaringan-nirkabel')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id" AND "B" = t."id");
INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevwl07desainap000000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000 + 7000
FROM "Post" p WHERE p."slug" = 'desain-dan-konfigurasi-access-point-wifi'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

-- Link related wireless and mobile networking articles in both directions
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'wifi-bss-ess-roaming-passive-active-scanning' AND y."slug" = 'wifi-mac-csmaca-rts-cts-hidden-terminal-rate-anomaly';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'wifi-mac-csmaca-rts-cts-hidden-terminal-rate-anomaly' AND y."slug" = 'wifi-bss-ess-roaming-passive-active-scanning';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'wifi-bss-ess-roaming-passive-active-scanning' AND y."slug" = 'desain-dan-konfigurasi-access-point-wifi';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'desain-dan-konfigurasi-access-point-wifi' AND y."slug" = 'wifi-bss-ess-roaming-passive-active-scanning';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'wifi-mac-csmaca-rts-cts-hidden-terminal-rate-anomaly' AND y."slug" = 'desain-dan-konfigurasi-access-point-wifi';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'desain-dan-konfigurasi-access-point-wifi' AND y."slug" = 'wifi-mac-csmaca-rts-cts-hidden-terminal-rate-anomaly';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'wifi-mac-csmaca-rts-cts-hidden-terminal-rate-anomaly' AND y."slug" = 'keamanan-jaringan-multi-layer-tls-ipsec-wpa3';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'keamanan-jaringan-multi-layer-tls-ipsec-wpa3' AND y."slug" = 'wifi-mac-csmaca-rts-cts-hidden-terminal-rate-anomaly';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'bluetooth-pan-piconet-fhss-afh-dan-ble' AND y."slug" = 'wifi-bss-ess-roaming-passive-active-scanning';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'wifi-bss-ess-roaming-passive-active-scanning' AND y."slug" = 'bluetooth-pan-piconet-fhss-afh-dan-ble';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'bluetooth-pan-piconet-fhss-afh-dan-ble' AND y."slug" = 'jaringan-seluler-4g-lte-5g-nr-handover-ofdma';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'jaringan-seluler-4g-lte-5g-nr-handover-ofdma' AND y."slug" = 'bluetooth-pan-piconet-fhss-afh-dan-ble';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'jaringan-seluler-4g-lte-5g-nr-handover-ofdma' AND y."slug" = 'mobilitas-jaringan-layer-3-cara-kerja-mobile-ip';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'mobilitas-jaringan-layer-3-cara-kerja-mobile-ip' AND y."slug" = 'jaringan-seluler-4g-lte-5g-nr-handover-ofdma';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'mobilitas-jaringan-layer-3-cara-kerja-mobile-ip' AND y."slug" = 'mobile-ip-indirect-routing-vs-direct-routing';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'mobile-ip-indirect-routing-vs-direct-routing' AND y."slug" = 'mobilitas-jaringan-layer-3-cara-kerja-mobile-ip';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'mobile-ip-indirect-routing-vs-direct-routing' AND y."slug" = 'jaringan-seluler-4g-lte-5g-nr-handover-ofdma';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'jaringan-seluler-4g-lte-5g-nr-handover-ofdma' AND y."slug" = 'mobile-ip-indirect-routing-vs-direct-routing';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'desain-dan-konfigurasi-access-point-wifi' AND y."slug" = 'keamanan-jaringan-multi-layer-tls-ipsec-wpa3';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'keamanan-jaringan-multi-layer-tls-ipsec-wpa3' AND y."slug" = 'desain-dan-konfigurasi-access-point-wifi';
