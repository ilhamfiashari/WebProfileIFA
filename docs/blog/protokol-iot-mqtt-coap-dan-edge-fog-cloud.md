Kalau kamu membuat sistem smart home atau pemantauan suhu kebun dengan puluhan sensor kecil bertenaga baterai, memakai HTTP biasa seperti di browser sering kali terasa boros. Setiap kali sensor cuma ingin mengirim angka suhu `28.5`, HTTP membawa header teks yang panjang dan menuntut koneksi TCP yang cukup berat bagi mikrokontroler dengan memori terbatas.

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

Ukuran paket, jeda pengiriman, dan jumlah sensor pada simulasi dibuat ringkas agar perbedaan pola komunikasi serta pembagian beban komputasi langsung terlihat. Di lapangan, sistem IoT produksi juga menambahkan lapisan keamanan seperti TLS pada MQTT (MQTTS), DTLS pada CoAP, serta manajemen sertifikat dan pembaruan *firmware* perangkat.
