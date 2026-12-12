-- Update MQTT & CoAP article with full CoAP 8-bit code (Class.Detail) explanation and reference table
UPDATE "Post"
SET
  "summary" = 'Mengenal pola publish/subscribe pada MQTT, struktur kode 8-bit CoAP (Class.Detail) di atas UDP, serta pembagian pemrosesan data antara Edge, Fog, dan Cloud.',
  "metaDescription" = 'Mengenal pola publish/subscribe pada MQTT, struktur kode 8-bit CoAP (Class.Detail) di atas UDP, serta pembagian pemrosesan data antara Edge, Fog, dan Cloud.',
  "content" = 'Kalau kamu membuat sistem smart home atau pemantauan suhu kebun dengan puluhan sensor kecil bertenaga baterai, memakai HTTP biasa seperti di browser sering kali terasa boros. Setiap kali sensor cuma ingin mengirim angka suhu `28.5`, HTTP membawa header teks yang panjang dan menuntut koneksi TCP yang cukup berat bagi mikrokontroler dengan memori terbatas.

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

### Struktur Kode CoAP dalam 8 Bit (`Class.Detail`)

Kalau kamu membuka inspektor paket CoAP, kamu tidak akan melihat tulisan panjang seperti `HTTP/1.1 200 OK`. Supaya tetap hemat ruang di mikrokontroler, CoAP meringkas kode metode dan kode status ke dalam **8 bit (1 byte)** saja, lalu membaginya menjadi dua bagian:

- **Class (3 bit pertama):** menunjukkan kategori pesan — misalnya permintaan (`0` = Request), keberhasilan (`2` = Success), kesalahan dari sisi client (`4` = Client Error), atau kesalahan pada server (`5` = Server Error).
- **Detail (5 bit terakhir):** menunjukkan jenis permintaan atau respons secara spesifik.

Format penulisannya memakai tanda titik **`Class.Detail`**. Ambil contoh susunan biner `000` (3 bit Class = `0`) digabung `00001` (5 bit Detail = `01`), hasilnya terbaca sebagai **`0.01 — GET`**.

### Contoh Membaca Kode `0.01 GET` dan `2.05 Content`

Dua kode yang paling sering kamu temui saat sensor dan controller saling bertukar data adalah **`0.01 GET`** dan **`2.05 Content`**:

- **`0.01 GET`** dipakai client untuk membaca atau mengambil informasi dari sebuah resource pada server (`0` berarti *Request* / permintaan, `01` berarti metode `GET`). Misalnya saat aplikasi ingin menanyakan suhu ruangan ke sensor IoT:

```text
GET /temperature
Code: 0.01
```

Kalau diterjemahkan ke obrolan sehari-hari, paket itu seperti bertanya: *"Sensor, berapa suhu ruangan saat ini?"*

- **`2.05 Content`** adalah jawaban server bahwa permintaan berhasil diproses dan data yang diminta langsung dikembalikan (`2` berarti *Success* / berhasil, `05` berarti *Content* atau isi data):

```text
Code: 2.05 Content
Payload: 28°C
```

### Daftar Kode CoAP Lainnya

Selain `0.01` dan `2.05`, ada beberapa kode standar CoAP (RFC 7252) yang biasa muncul saat mengelola resource atau menangani gangguan di lapangan:

| Kode | Nama | Artinya |
| :--- | :--- | :--- |
| `0.00` | Empty | Pesan kosong (misalnya Empty ACK tanpa request atau respons). |
| `0.01` | GET | Mengambil data. |
| `0.02` | POST | Mengirim data atau meminta tindakan. |
| `0.03` | PUT | Membuat atau memperbarui resource. |
| `0.04` | DELETE | Menghapus resource. |
| `2.01` | Created | Resource berhasil dibuat. |
| `2.02` | Deleted | Resource berhasil dihapus. |
| `2.04` | Changed | Resource berhasil diubah. |
| `2.05` | Content | Data berhasil dikembalikan. |
| `4.00` | Bad Request | Permintaan tidak valid. |
| `4.01` | Unauthorized | Autentikasi diperlukan atau tidak memadai. |
| `4.04` | Not Found | Resource tidak ditemukan. |
| `4.05` | Method Not Allowed | Metode tidak diizinkan. |
| `5.00` | Internal Server Error | Kesalahan internal server. |
| `5.03` | Service Unavailable | Layanan tidak tersedia. |

## 3. Kontinum Edge, Fog, dan Cloud: Di Mana Data Harus Diproses?

Mengirim setiap data mentah dari ribuan sensor langsung ke pusat data **Cloud** yang jaraknya ratusan kilometer sering menimbulkan dua masalah: latensi terlalu tinggi untuk respons cepat dan biaya bandwidth membengkak. Karena itu pengolahan data biasanya dibagi dalam tiga tingkatan:

- **Edge:** Pemrosesan dilakukan tepat di perangkat sensor atau mikrokontroler itu sendiri. Cocok untuk keputusan instan dalam hitungan milidetik — misalnya langsung mematikan mesin saat suhu melewati batas bahaya, bahkan ketika koneksi internet sedang terputus.
- **Fog:** Lapisan perantara di jaringan lokal (seperti gateway gedung atau server mini di pabrik) yang mengumpulkan data dari banyak perangkat edge, menyaring *noise*, dan menjalankan koordinasi antar perangkat dalam satu lokasi.
- **Cloud:** Pusat data jarak jauh dengan kapasitas simpan dan komputasi raksasa. Ideal untuk menyimpan riwayat jangka panjang, melatih model analitik, dan memantau banyak lokasi sekaligus dalam satu dasbor.

## Coba sendiri

### Membandingkan MQTT, CoAP, dan jalur Edge–Fog–Cloud

Di simulator di bawah ini, kamu bisa mencoba lima tab secara berurutan: alur **MQTT** (melihat bagaimana publisher, broker, dan subscriber bertukar pesan), **CoAP** (request/response ringan di atas UDP lengkap dengan visualisasi 8-bit `Class.Detail` dan tabel 15 kode CoAP yang bisa diklik langsung maupun tersinkron otomatis saat skenario `0.01 GET`, `2.05 Content`, `0.00 Empty`, `0.03 PUT → 2.04 Changed`, atau `4.04 Not Found` dijalankan), **Edge–Fog–Cloud** (membandingkan latensi serta di mana keputusan diambil), tab **Perbandingan** antar protokol IoT, dan **Kuis** 10 soal untuk menguji pemahamanmu.

/labs/mqtt-coap-edge

## Hal yang disederhanakan

Ukuran paket, jeda pengiriman, dan jumlah sensor pada simulasi dibuat ringkas agar perbedaan pola komunikasi serta pembagian beban komputasi langsung terlihat. Di lapangan, sistem IoT produksi juga menambahkan lapisan keamanan seperti TLS pada MQTT (MQTTS), DTLS pada CoAP, serta manajemen sertifikat dan pembaruan *firmware* perangkat.',
  "updatedAt" = CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE "slug" = 'protokol-iot-mqtt-coap-dan-edge-fog-cloud';

INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevnet03mqttcoap0002', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Lengkapi penjelasan kode CoAP', CAST(strftime('%s','now') AS INTEGER) * 1000
FROM "Post" p
WHERE p."slug" = 'protokol-iot-mqtt-coap-dan-edge-fog-cloud'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "id" = 'clabrevnet03mqttcoap0002');
