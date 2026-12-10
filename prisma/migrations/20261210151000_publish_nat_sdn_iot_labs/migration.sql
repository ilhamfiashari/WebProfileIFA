-- Publish 3 Interactive Networking & IoT Lab Blog Posts (NAT/PAT/VPN, SDN/OpenFlow/NFV, MQTT/CoAP/Edge)
INSERT INTO "Category" ("id","name","slug","createdAt","updatedAt")
SELECT 'clabcatjaringankomputer00', 'Jaringan Komputer', 'jaringan-komputer', CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Category" WHERE "slug" = 'jaringan-komputer');
INSERT INTO "Category" ("id","name","slug","createdAt","updatedAt")
SELECT 'clabcatkeamananjaringan00', 'Keamanan Jaringan', 'keamanan-jaringan', CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Category" WHERE "slug" = 'keamanan-jaringan');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagnetnat000000000000', 'NAT', 'nat', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'nat');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagnetpat000000000000', 'PAT', 'pat', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'pat');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagnetvpn000000000000', 'VPN', 'vpn', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'vpn');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagnetwireguard000000', 'WireGuard', 'wireguard', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'wireguard');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagnetopenvpn00000000', 'OpenVPN', 'openvpn', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'openvpn');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagnetsdn000000000000', 'SDN', 'sdn', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'sdn');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagnetopenflow0000000', 'OpenFlow', 'openflow', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'openflow');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagnetnfv000000000000', 'NFV', 'nfv', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'nfv');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagnetsfc000000000000', 'SFC', 'sfc', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'sfc');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagnetiot000000000000', 'IoT', 'iot', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'iot');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagnetmqtt00000000000', 'MQTT', 'mqtt', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'mqtt');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagnetcoap00000000000', 'CoAP', 'coap', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'coap');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagnetedge00000000000', 'Edge Computing', 'edge-computing', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'edge-computing');

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabnet01natpatvpn0000000', 'nat-pat-dan-vpn-wireguard-vs-openvpn', 'NAT, PAT, dan Remote Access VPN: WireGuard vs OpenVPN', 'Memahami cara router menerjemahkan alamat IP privat ke publik lewat NAT/PAT, serta perbandingan arsitektur tunnel WireGuard, OpenVPN tradisional, dan OpenVPN DCO.', 'Di rumah atau kos, satu router Wi-Fi biasanya dipakai rame-rame oleh beberapa HP, laptop, sampai smart TV sekaligus. Anehnya, penyedia internet hampir selalu cuma memberi kita satu alamat IP publik. Lalu bagaimana caranya server di internet tahu paket balasan mana yang harus masuk ke laptop kamu dan mana yang harus ke HP temanmu?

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

Alamat IP, nomor port, ukuran header enkapsulasi, serta jeda animasi dibuat ilustratif agar perubahan paket mudah diamati mata. Pada implementasi nyata, perilaku NAT juga dipengaruhi aturan *timeout* sesi, *firewall*, dan konfigurasi rute (*AllowedIPs* di WireGuard atau *push route* di OpenVPN).', '/images/blog/nat-pat-vpn/cover.png', 'NAT, PAT, dan Remote Access VPN: WireGuard vs OpenVPN', 'Memahami cara router menerjemahkan alamat IP privat ke publik lewat NAT/PAT, serta perbandingan arsitektur tunnel WireGuard, OpenVPN tradisional, dan OpenVPN DCO.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 1000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 1000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 1000, '[{"title": "RFC 3022: Traditional IP Network Address Translator (Traditional NAT)", "authors": "Srisuresh, P. dan Egevang, K.", "year": "2001", "url": "https://www.rfc-editor.org/rfc/rfc3022.html"}, {"title": "WireGuard: Next Generation Kernel Network Tunnel", "authors": "Donenfeld, J. A.", "year": "2017", "url": "https://www.wireguard.com/protocol/"}, {"title": "OpenVPN 2.6 Reference Manual & Data Channel Offload (DCO)", "authors": "OpenVPN Community", "year": "2024", "url": "https://openvpn.net/community-docs/community-articles/openvpn-2-6-manual/"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'nat-pat-dan-vpn-wireguard-vs-openvpn');
INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c WHERE p."slug" = 'nat-pat-dan-vpn-wireguard-vs-openvpn' AND c."slug" IN ('jaringan-komputer','keamanan-jaringan');
INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t WHERE p."slug" = 'nat-pat-dan-vpn-wireguard-vs-openvpn' AND t."slug" IN ('nat','pat','vpn','wireguard','openvpn','jaringan-komputer');
INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevnet01natpatvpn0000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000 + 1000
FROM "Post" p WHERE p."slug" = 'nat-pat-dan-vpn-wireguard-vs-openvpn' AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabnet02sdnopenflownfv00', 'arsitektur-sdn-openflow-dan-nfv-sfc', 'Arsitektur SDN, OpenFlow 1.3, dan NFV (Service Function Chaining)', 'Pelajari pemisahan control plane dan data plane pada SDN, alur Match-Action, Table-Miss, dan TCAM di OpenFlow 1.3, serta rantai fungsi virtual NFV & SFC.', 'Bayangkan kamu mengelola jaringan kampus atau pusat data dengan puluhan switch dan router. Pada jaringan tradisional, setiap perangkat menyimpan "otak" pengambilan keputusannya sendiri (*control plane*) sekaligus bagian pemroses paketnya (*data plane*). Setiap kali ingin mengubah kebijakan lalu lintas atau memisahkan jalur baru, administrator harus masuk ke banyak perangkat satu per satu, dan satu salah ketik saja bisa mengganggu konektivitas satu gedung.

Dari masalah pengelolaan inilah muncul pendekatan **SDN (Software-Defined Networking)**, protokol **OpenFlow**, serta virtualisasi fungsi jaringan melalui **NFV** dan **Service Function Chaining (SFC)**.

## 1. Ide Utama SDN: Memisahkan Otak dan Otot Jaringan

SDN memecah arsitektur jaringan menjadi tiga lapisan yang jelas tugasnya:

- **Application Plane** di bagian paling atas berisi aplikasi kebijakan jaringan, misalnya penyeimbang beban (*load balancer*), pemantau trafik, atau aturan keamanan.
- **Control Plane** di tengah berperan sebagai "otak" terpusat yang disebut **SDN Controller**. Controller ini memiliki gambaran utuh seluruh topologi jaringan.
- **Data Plane** di bagian bawah terdiri dari switch dan router yang tugasnya dibuat fokus: meneruskan paket secepat mungkin sesuai instruksi controller.

Komunikasi antar lapisan diatur lewat dua antarmuka utama. Aplikasi berbicara ke controller melalui **Northbound API** (biasanya berupa REST API), sementara controller mengirim aturan ke switch di bawahnya lewat **Southbound API**, yang salah satu standar paling terkenalnya adalah **OpenFlow**.

## 2. OpenFlow 1.3: Match-Action, Table-Miss, dan TCAM

Di dalam switch OpenFlow, keputusan penerusan paket disimpan dalam bentuk baris aturan di **Flow Table**. Setiap baris punya pola **Match-Action**: jika header paket cocok dengan kriteria tertentu (misalnya IP tujuan, port TCP, atau VLAN), jalankan aksi tertentu (teruskan ke port X, ubah header, atau buang paket).

Agar pencarian aturan berlangsung dalam hitungan nanodetik, switch menyimpan tabel ini di memori perangkat keras khusus bernama **TCAM (Ternary Content-Addressable Memory)**. Berbeda dengan RAM biasa yang mencari satu alamat demi satu alamat, TCAM memeriksa seluruh entri secara paralel sekaligus, termasuk pencocokan dengan *wildcard*.

### Bagaimana jika paket baru belum punya aturan?

Ketika paket pertama dari sebuah aliran baru masuk dan tidak cocok dengan baris mana pun di Flow Table, terjadilah **Table-Miss**. Switch mengirim pesan **Packet-In** ke SDN Controller untuk bertanya harus berbuat apa. Controller lalu menghitung jalur terbaik berdasarkan peta jaringan global, kemudian memasang aturan baru ke switch-switch yang dilewati lewat pesan **Flow-Mod**. Setelah aturan terpasang, paket-paket berikutnya dari aliran yang sama langsung meluncur cepat di *data plane* tanpa perlu lagi mengganggu controller.

## 3. NFV dan Service Function Chaining (SFC)

Kalau SDN merapikan cara kita mengatur jalur paket, **NFV (Network Functions Virtualization)** menyelesaikan masalah di sisi perangkat keras fungsi jaringan. Dulu, setiap fungsi seperti *firewall*, NAT, IDS, atau *load balancer* hadir sebagai kotak perangkat keras khusus (*middlebox*) yang mahal dan kaku.

Dengan NFV, fungsi-fungsi itu dijalankan sebagai perangkat lunak virtual (**VNF** atau kontainer **CNF**) di atas server standar. Lalu, bagaimana memastikan paket dari pengguna melewati urutan fungsi yang tepat — misalnya masuk ke *Firewall* dulu, lanjut ke *IDS*, baru ke *NAT*? Di sinilah **Service Function Chaining (SFC)** bekerja: jaringan membentuk rantai logis agar tiap jenis trafik diarahkan melewati urutan fungsi virtual yang sesuai dengan kebutuhannya tanpa harus mencabut-pasang kabel fisik.

## Coba sendiri

### Mengikuti alur SDN, OpenFlow 1.3, dan rantai NFV

Di simulator berikut, kamu dapat berpindah ke empat tab utama: **Arsitektur SDN** (melihat alur tiga lapisan beserta Northbound/Southbound API), **OpenFlow** (mengamati langsung proses *Table-Miss*, *Packet-In*, *Flow-Mod*, pencocokan *Match-Action*, dan TCAM pada satu controller dengan dua switch), **NFV & SFC** (mengamati paket melewati rangkaian fungsi virtual), serta **Kuis** 10 soal untuk menguji pemahamanmu.

/labs/sdn-openflow-nfv

## Hal yang disederhanakan

Jumlah entri Flow Table, topologi dua switch, dan kapasitas TCAM pada simulator diringkas agar alur *Table-Miss* hingga pemasangan aturan mudah diikuti langkah demi langkah. Pada produksi skala besar, jaringan SDN biasanya memakai klaster beberapa controller demi ketersediaan tinggi serta *pipeline* multi-tabel OpenFlow yang jauh lebih kompleks.', '/images/blog/sdn-openflow-nfv/cover.png', 'Arsitektur SDN, OpenFlow 1.3, dan NFV (Service Function Chaining)', 'Pelajari pemisahan control plane dan data plane pada SDN, alur Match-Action, Table-Miss, dan TCAM di OpenFlow 1.3, serta rantai fungsi virtual NFV & SFC.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 2000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 2000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 2000, '[{"title": "RFC 7426: Software-Defined Networking (SDN): Layers and Architecture Terminology", "authors": "Haleplidis, E. dkk.", "year": "2015", "url": "https://datatracker.ietf.org/doc/html/rfc7426"}, {"title": "OpenFlow Switch Specification Version 1.3.4", "authors": "Open Networking Foundation", "year": "2014", "url": "https://opennetworking.org/wp-content/uploads/2014/10/openflow-switch-v1.3.4.pdf"}, {"title": "RFC 7665: Service Function Chaining (SFC) Architecture", "authors": "Halpern, J. dan Pignataro, C.", "year": "2015", "url": "https://datatracker.ietf.org/doc/html/rfc7665"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'arsitektur-sdn-openflow-dan-nfv-sfc');
INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c WHERE p."slug" = 'arsitektur-sdn-openflow-dan-nfv-sfc' AND c."slug" IN ('jaringan-komputer');
INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t WHERE p."slug" = 'arsitektur-sdn-openflow-dan-nfv-sfc' AND t."slug" IN ('sdn','openflow','nfv','sfc','jaringan-komputer');
INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevnet02sdnopenflow00', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000 + 2000
FROM "Post" p WHERE p."slug" = 'arsitektur-sdn-openflow-dan-nfv-sfc' AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabnet03mqttcoapedge0000', 'protokol-iot-mqtt-coap-dan-edge-fog-cloud', 'Protokol IoT: MQTT, CoAP, dan Kontinum Edge–Fog–Cloud', 'Mengenal pola publish/subscribe pada MQTT, komunikasi ringan CoAP di atas UDP, serta pembagian pemrosesan data antara Edge, Fog, dan Cloud.', 'Kalau kamu membuat sistem smart home atau pemantauan suhu kebun dengan puluhan sensor kecil bertenaga baterai, memakai HTTP biasa seperti di browser sering kali terasa boros. Setiap kali sensor cuma ingin mengirim angka suhu `28.5`, HTTP membawa header teks yang panjang dan menuntut koneksi TCP yang cukup berat bagi mikrokontroler dengan memori terbatas.

Karena itulah dunia IoT mengandalkan protokol yang jauh lebih hemat daya dan bandwidth seperti **MQTT** dan **CoAP**, lalu membagi beban pengolahan datanya di sepanjang jalur **Edge, Fog, dan Cloud**.

## 1. MQTT: Berbagi Data Lewat Broker (Publish / Subscribe)

**MQTT (Message Queuing Telemetry Transport)** tidak menghubungkan sensor langsung ke aplikasi penerima. Sebagai gantinya, semua perangkat berbicara ke satu perantara bernama **Broker**.

Pola yang dipakai adalah **Publish / Subscribe**:

- Sensor (sebagai *Publisher*) cukup mengirim data ke sebuah **topik** terstruktur, misalnya `kampus/lab/suhu`. Sensor tidak perlu tahu siapa saja yang akan membaca datanya.
- Dashboard, aplikasi ponsel, atau pencatat log (sebagai *Subscriber*) mendaftar ke topik tersebut. Begitu pesan baru masuk, Broker langsung menyalurkannya ke semua penerima yang berlangganan.

MQTT berjalan di atas **TCP** dengan header biner yang sangat kecil (mulai dari 2 byte) dan menyediakan tiga tingkat jaminan pengiriman (**QoS**): **QoS 0** (kirim sekali tanpa konfirmasi, paling cepat), **QoS 1** (minimal sampai sekali dengan konfirmasi `PUBACK`), dan **QoS 2** (pasti tepat sekali lewat jabat tangan empat langkah untuk data yang tidak boleh ganda).

## 2. CoAP: Ringan Seperti REST, Berjalan di Atas UDP

Tidak semua perangkat IoT cocok menahan koneksi TCP terbuka terus-menerus. Untuk perangkat yang sangat terbatas daya atau jaringannya sering putus-nyambung, hadir **CoAP (Constrained Application Protocol)**.

CoAP mengambil gaya **Request / Response** yang sudah akrab dari HTTP (`GET`, `POST`, `PUT`, `DELETE` beserta URI dan kode status), tetapi membungkusnya dalam format biner ringkas di atas **UDP**.

Karena UDP tidak menjamin paket pasti sampai, CoAP menyediakan mekanisme keandalan ringan sendiri di tingkat pesan: jenis **Confirmable (CON)** yang meminta balasan `ACK` (dan mengulang kirim jika hilang), serta **Non-Confirmable (NON)** untuk pembacaan rutin yang tidak masalah jika satu-dua sampel terlewat.

## 3. Kontinum Edge, Fog, dan Cloud: Di Mana Data Harus Diproses?

Mengirim setiap data mentah dari ribuan sensor langsung ke pusat data **Cloud** yang jaraknya ratusan kilometer sering menimbulkan dua masalah: latensi terlalu tinggi untuk respons cepat dan biaya bandwidth membengkak. Karena itu pengolahan data biasanya dibagi dalam tiga tingkatan:

- **Edge:** Pemrosesan dilakukan tepat di perangkat sensor atau mikrokontroler itu sendiri. Cocok untuk keputusan instan dalam hitungan milidetik — misalnya langsung mematikan mesin saat suhu melewati batas bahaya, bahkan ketika koneksi internet sedang terputus.
- **Fog:** Lapisan perantara di jaringan lokal (seperti gateway gedung atau server mini di pabrik) yang mengumpulkan data dari banyak perangkat edge, menyaring *noise*, dan menjalankan koordinasi antar perangkat dalam satu lokasi.
- **Cloud:** Pusat data jarak jauh dengan kapasitas simpan dan komputasi raksasa. Ideal untuk menyimpan riwayat jangka panjang, melatih model analitik, dan memantau banyak lokasi sekaligus dalam satu dasbor.

## Coba sendiri

### Membandingkan MQTT, CoAP, dan jalur Edge–Fog–Cloud

Di simulator di bawah ini, kamu bisa mencoba lima tab secara berurutan: alur **MQTT** (melihat bagaimana publisher, broker, dan subscriber bertukar pesan), **CoAP** (request/response ringan di atas UDP), **Edge–Fog–Cloud** (membandingkan latensi serta di mana keputusan diambil), tab **Perbandingan** antar protokol IoT, dan **Kuis** 10 soal untuk menguji pemahamanmu.

/labs/mqtt-coap-edge

## Hal yang disederhanakan

Ukuran paket, jeda pengiriman, dan jumlah sensor pada simulasi dibuat ringkas agar perbedaan pola komunikasi serta pembagian beban komputasi langsung terlihat. Di lapangan, sistem IoT produksi juga menambahkan lapisan keamanan seperti TLS pada MQTT (MQTTS), DTLS pada CoAP, serta manajemen sertifikat dan pembaruan *firmware* perangkat.', '/images/blog/mqtt-coap-edge/cover.png', 'Protokol IoT: MQTT, CoAP, dan Kontinum Edge–Fog–Cloud', 'Mengenal pola publish/subscribe pada MQTT, komunikasi ringan CoAP di atas UDP, serta pembagian pemrosesan data antara Edge, Fog, dan Cloud.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 3000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 3000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 3000, '[{"title": "MQTT Version 3.1.1 OASIS Standard", "authors": "OASIS", "year": "2014", "url": "https://docs.oasis-open.org/mqtt/mqtt/v3.1.1/os/mqtt-v3.1.1-os.html"}, {"title": "RFC 7252: The Constrained Application Protocol (CoAP)", "authors": "Shelby, Z., Hartke, K., dan Bormann, C.", "year": "2014", "url": "https://www.rfc-editor.org/rfc/rfc7252"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'protokol-iot-mqtt-coap-dan-edge-fog-cloud');
INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c WHERE p."slug" = 'protokol-iot-mqtt-coap-dan-edge-fog-cloud' AND c."slug" IN ('jaringan-komputer');
INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t WHERE p."slug" = 'protokol-iot-mqtt-coap-dan-edge-fog-cloud' AND t."slug" IN ('iot','mqtt','coap','edge-computing','jaringan-komputer');
INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevnet03mqttcoapedge0', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000 + 3000
FROM "Post" p WHERE p."slug" = 'protokol-iot-mqtt-coap-dan-edge-fog-cloud' AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

-- Link related articles in both directions
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'nat-pat-dan-vpn-wireguard-vs-openvpn' AND y."slug" = 'keamanan-perimeter-syn-flood-firewall-ids-ips-dmz';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'keamanan-perimeter-syn-flood-firewall-ids-ips-dmz' AND y."slug" = 'nat-pat-dan-vpn-wireguard-vs-openvpn';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'nat-pat-dan-vpn-wireguard-vs-openvpn' AND y."slug" = 'keamanan-jaringan-multi-layer-tls-ipsec-wpa3';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'keamanan-jaringan-multi-layer-tls-ipsec-wpa3' AND y."slug" = 'nat-pat-dan-vpn-wireguard-vs-openvpn';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'nat-pat-dan-vpn-wireguard-vs-openvpn' AND y."slug" = 'arsitektur-sdn-openflow-dan-nfv-sfc';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'arsitektur-sdn-openflow-dan-nfv-sfc' AND y."slug" = 'nat-pat-dan-vpn-wireguard-vs-openvpn';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'arsitektur-sdn-openflow-dan-nfv-sfc' AND y."slug" = 'static-routing-rip-ospf-bgp-cisco';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'static-routing-rip-ospf-bgp-cisco' AND y."slug" = 'arsitektur-sdn-openflow-dan-nfv-sfc';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'arsitektur-sdn-openflow-dan-nfv-sfc' AND y."slug" = 'vlan-trunk-inter-vlan-routing-cisco';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'vlan-trunk-inter-vlan-routing-cisco' AND y."slug" = 'arsitektur-sdn-openflow-dan-nfv-sfc';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'arsitektur-sdn-openflow-dan-nfv-sfc' AND y."slug" = 'protokol-iot-mqtt-coap-dan-edge-fog-cloud';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'protokol-iot-mqtt-coap-dan-edge-fog-cloud' AND y."slug" = 'arsitektur-sdn-openflow-dan-nfv-sfc';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'protokol-iot-mqtt-coap-dan-edge-fog-cloud' AND y."slug" = 'bluetooth-pan-piconet-fhss-afh-dan-ble';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'bluetooth-pan-piconet-fhss-afh-dan-ble' AND y."slug" = 'protokol-iot-mqtt-coap-dan-edge-fog-cloud';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'protokol-iot-mqtt-coap-dan-edge-fog-cloud' AND y."slug" = 'http-request-response-persistent-evolusi';
INSERT OR IGNORE INTO "_PostRelated" ("A","B")
SELECT x."id", y."id" FROM "Post" x, "Post" y WHERE x."slug" = 'http-request-response-persistent-evolusi' AND y."slug" = 'protokol-iot-mqtt-coap-dan-edge-fog-cloud';
