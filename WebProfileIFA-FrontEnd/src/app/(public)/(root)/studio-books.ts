import type { Subject } from "./studio-titles";

// Each chapter is one spread. The lesson, example and exercise stay together
// when the reader switches languages. Listings use the same inputs in both.
type Text = [id: string, en: string];
type Chapter = {
  title: Text;
  lesson: Text;
  explanation: Text;
  listing: string | Text;
  example: Text;
  worked: Text;
  question: Text;
  answer: Text;
  source: [name: string, url: string];
};

type Volume = {
  subtitle: Text;
  preface: Text;
  chapters: Chapter[];
};

export const library: Record<Subject, Volume> = {
  networks: {
    subtitle: ["Perjalanan satu paket", "The journey of a packet"],
    preface: [
      "Pukul delapan pagi, sebuah sensor di atap kampus mengirim angka 28. Beberapa saat kemudian, grafik di ruang kuliah bergerak. Bagaimana angka itu menemukan jalan ke layar yang tepat? Ikuti satu pengukuran dari jaringan lokal hingga aplikasi penerima.",
      "At eight in the morning, a sensor on the campus roof sends the number 28. A moment later a graph moves in the lecture hall. How did the reading reach the right screen? Follow one measurement from the local network to the receiving application.",
    ],
    chapters: [
      {
        title: ["Alamat dan tetangga", "Addresses and neighbours"],
        lesson: [
          "Sensor perlu memutuskan ke mana ia harus mengirim bingkai pertama. Jika tujuan ada di jaringan lokal yang sama, bingkai dapat ditujukan langsung ke perangkat itu. Untuk mencapai jaringan lain, sensor biasanya mengirimnya ke perute.",
          "The sensor has to decide where to send its first frame. On the same local network it can address the frame directly to the destination device. To reach another network it usually sends the frame to a router.",
        ],
        explanation: [
          "Pada IPv4, awalan /26 menetapkan 26 dari 32 bit sebagai bagian jaringan. Enam bit tersisa memberi 64 kombinasi. Dalam subnet biasa, alamat pertama menandai jaringan dan alamat terakhir dipakai untuk siaran.",
          "An IPv4 prefix of /26 fixes 26 of the 32 bits as the network part. The six remaining bits give 64 combinations. In a conventional subnet the first address identifies the network and the last is reserved for broadcast.",
        ],
        listing: "Sensor     192.0.2.70/26\nGateway    192.0.2.65\nServer     192.0.2.130",
        example: ["Batas di antara dua alamat", "The boundary between two addresses"],
        worked: [
          "Blok berukuran 64 dimulai di .0, .64, .128, dan .192. Sensor .70 berada di blok .64–.127. Server .130 berada di blok berikutnya. Tanpa rute lain, sensor memilih gerbang .65. Alamat IP tujuan pada paket tetap .130.",
          "Blocks of 64 start at .0, .64, .128 and .192. Sensor .70 falls in the .64–.127 block. Server .130 is in the next block. With no more specific route, the sensor chooses gateway .65. The packet still carries .130 as its destination IP.",
        ],
        question: [
          "Apakah .126 dan .127 bisa dipakai dua sensor lain di subnet ini?",
          "Could two more sensors use .126 and .127 in this subnet?",
        ],
        answer: [
          "Hanya .126. Alamat .127 dipakai untuk siaran. Rentang perangkat adalah .65–.126, termasuk gerbang.",
          "Only .126. Address .127 is the broadcast address. Hosts can use .65–.126, including the gateway.",
        ],
        source: ["RFC 4632 · CIDR", "https://www.rfc-editor.org/rfc/rfc4632.html"],
      },
      {
        title: ["Nama dan waktu simpan", "Names and cache lifetimes"],
        lesson: [
          "Di berkas konfigurasi, teknisi menulis nama server. Resolver DNS mencari catatan untuk nama tersebut. Catatan A memuat alamat IPv4, sedangkan AAAA memuat alamat IPv6. Satu nama dapat memiliki beberapa alamat.",
          "A technician puts a server name in the configuration file. A DNS resolver looks up records for that name. An A record holds an IPv4 address and an AAAA record holds an IPv6 address. A name can have several addresses.",
        ],
        explanation: [
          "Resolver dapat menyimpan jawaban agar kueri berikutnya lebih cepat. TTL menyatakan batas waktu simpan dalam detik. Salinan yang diterima dari cache lain mewarisi sisa waktunya. Pencarian ulang oleh pengguna tidak mengatur ulang penghitung itu.",
          "A resolver can cache an answer to speed up later queries. The TTL gives a cache lifetime in seconds. A copy served from another cache inherits its remaining lifetime. A lookup by a user does not restart that clock.",
        ],
        listing: "08:00:00  lab.example.  300  IN  A\n          192.0.2.130\n08:03:30  TTL = 90 s",
        example: ["Saat server pindah", "Moving the server"],
        worked: [
          "Resolver menerima alamat lama pada 08.00 dengan TTL 300 detik. Dua menit kemudian pengelola mengubah alamat di server otoritatif. Pada 08.03.30, salinan lama masih memiliki sisa 90 detik. Dua kelas yang memakai resolver berbeda bisa melihat tujuan berbeda.",
          "The resolver receives the old address at 08:00 with a TTL of 300 seconds. Two minutes later the operator changes the authoritative record. At 08:03:30 the old copy still has 90 seconds left. Two classes using different resolvers may see different destinations.",
        ],
        question: [
          "Kapan TTL sebaiknya diturunkan untuk perpindahan terencana?",
          "When should you reduce the TTL for a planned move?",
        ],
        answer: [
          "Turunkan paling lambat satu TTL lama sebelum perpindahan agar salinan dengan masa simpan panjang sempat kedaluwarsa.",
          "Lower it at least one old TTL before the move so copies with the longer lifetime have time to expire.",
        ],
        source: ["RFC 1034 · DNS", "https://www.rfc-editor.org/rfc/rfc1034.html"],
      },
      {
        title: ["Membaca tabel rute", "Reading a routing table"],
        lesson: [
          "Perute membandingkan alamat tujuan dengan awalan di tabel penerusan. Beberapa baris bisa cocok sekaligus. Di antara awalan yang cocok, perute memilih yang paling panjang karena baris itu mencakup kelompok alamat paling kecil.",
          "A router compares the destination address against prefixes in its forwarding table. Several rows may match at once. Among matching prefixes the router selects the longest because it describes the smallest group of addresses.",
        ],
        explanation: [
          "Rute bawaan /0 cocok dengan setiap alamat IPv4. Fungsinya terlihat ketika tidak ada entri yang lebih spesifik. Urutan pencetakan tabel tidak menentukan pilihan.",
          "The default route /0 matches every IPv4 address. It matters when no more specific entry applies. The printed order of the table does not determine the choice.",
        ],
        listing: "0.0.0.0/0        → A\n192.0.2.0/24     → B\n192.0.2.128/26   → C",
        example: ["Tiga rute yang cocok", "Three matching routes"],
        worked: [
          "Tujuan .130 cocok dengan ketiga baris. Entri /26 mencakup .128 sampai .191, sehingga paket keluar melalui C. Jika sambungan C putus dan entri tersebut dihapus, /24 menjadi awalan terpanjang. Jalur baru melalui B masih perlu diperiksa sampai tujuan.",
          "Destination .130 matches all three rows. The /26 entry spans .128 through .191, so the packet leaves through C. If link C fails and that entry is withdrawn, /24 becomes the longest match. The new path through B still needs end-to-end verification.",
        ],
        question: [
          "Dengan tabel awal, ke mana paket untuk 192.0.2.200 dan 198.51.100.8 diteruskan?",
          "With the original table, where do packets for 192.0.2.200 and 198.51.100.8 go?",
        ],
        answer: [
          "Alamat .200 di luar blok /26 namun masih di /24, jadi pilih B. Alamat kedua hanya cocok dengan /0, jadi pilih A.",
          "Address .200 falls outside the /26 but within the /24, so use B. The second address matches only /0, so use A.",
        ],
        source: ["RFC 4632 · §5", "https://www.rfc-editor.org/rfc/rfc4632.html#section-5"],
      },
      {
        title: ["Urutan byte dalam TCP", "Sequence numbers in TCP"],
        lesson: [
          "TCP menyajikan aliran byte berurutan kepada aplikasi. Satu pengiriman dapat terbaca dalam beberapa bagian. Sebaliknya, beberapa pengiriman bisa terbaca sekaligus. Aplikasi perlu menentukan sendiri batas setiap pengukuran.",
          "TCP presents an ordered stream of bytes to an application. One write can arrive across several reads. Conversely, several writes may appear in a single read. The application needs a rule for finding the end of each measurement.",
        ],
        explanation: [
          "Nomor urut menandai posisi byte. Dalam aliran data yang sudah tersambung, nilai ACK kumulatif menunjukkan byte berikutnya yang diharapkan. Jika ada celah, penerima dapat menyimpan bagian yang datang lebih awal sambil menunggu bagian yang hilang.",
          "Sequence numbers identify byte positions. In an established data stream the cumulative ACK identifies the next expected byte. When there is a gap the receiver can hold later bytes while it waits for the missing ones.",
        ],
        listing:
          "1001 … 1100   ✓   ACK 1101\n1201 … 1300   ✓   ACK 1101\n1101 … 1200   ✓   ACK 1301",
        example: ["Celah seratus byte", "A hundred-byte gap"],
        worked: [
          "Pada baris kedua, byte 1101 belum tiba. Penerima menyimpan 1201–1300, tetapi ACK kumulatif tetap 1101. Setelah celah terisi, rentang hingga 1300 utuh. ACK meloncat ke 1301. Aplikasi masih harus menguraikan isi aliran, misalnya dengan mencari akhir baris.",
          "On the second line byte 1101 is missing. The receiver buffers 1201–1300, but the cumulative ACK stays at 1101. Once the gap is filled, the range through 1300 is complete. The ACK jumps to 1301. The application still needs to parse the stream, for example by finding line endings.",
        ],
        question: [
          "Apakah ACK 1301 membuktikan bahwa grafik sudah diperbarui?",
          "Does ACK 1301 prove that the graph was updated?",
        ],
        answer: [
          "Belum. Itu konfirmasi dari TCP penerima. Jika pengirim perlu mengetahui hasil pemrosesan, aplikasi harus memberi konfirmasi sendiri.",
          "No. It acknowledges receipt by TCP. If the sender needs to know the processing outcome, the application must send its own confirmation.",
        ],
        source: ["RFC 9293 · TCP", "https://www.rfc-editor.org/rfc/rfc9293.html"],
      },
      {
        title: ["Sistem IoT", "IoT Systems"],
        lesson: [
          "Kini angka 28 sudah sampai di server. Dengan MQTT, sensor menerbitkan pesan pada sebuah topik. Perantara yang disebut broker meneruskan pesan kepada pelanggan dengan filter topik yang cocok. Grafik dan arsip dapat berlangganan secara terpisah.",
          "The reading of 28 has reached the server. With MQTT the sensor publishes a message on a topic. An intermediary called a broker forwards it to subscribers with matching topic filters. The graph and the archive can subscribe independently.",
        ],
        explanation: [
          "Pisahkan identitas alat, waktu pengukuran, dan satuan. Jam terima server bisa berbeda dari waktu ukur jika jaringan sempat putus. Gunakan nomor urut bersama identitas sesi perangkat untuk mengenali pengiriman ulang.",
          "Record the device identity, measurement time and unit separately. The server’s arrival time may differ from the sampling time after an outage. A sequence number paired with a device session identifier can reveal repeated deliveries.",
        ],
        listing: "lab/roof/temperature\nA7 · session 3 · seq 42\n08:00:00 +07:00   28 °C",
        example: ["Satu bacaan, dua pesan", "One reading, two messages"],
        worked: [
          "Pada tingkat layanan QoS 1, pesan dapat tiba lebih dari sekali. Arsip menerima urutan 41, 42, 42, 43 dari A7 dalam sesi 3. Jika kombinasi alat, sesi, dan nomor urut dibuat unik di basis data, arsip mencatat tiga pengukuran. Grafik tidak memberi bobot ganda pada bacaan kedua.",
          "With QoS 1 delivery a message can arrive more than once. The archive receives sequences 41, 42, 42, 43 from A7 in session 3. A unique database key on device, session and sequence records three measurements. The graph gives no extra weight to the second reading.",
        ],
        question: [
          "Mengapa dua nilai suhu yang sama belum tentu duplikat?",
          "Why might identical temperatures be separate readings?",
        ],
        answer: [
          "Suhu dapat tetap 28 °C selama beberapa menit. Dua sampel dengan nomor urut berbeda tetap sah meskipun nilainya sama.",
          "The temperature may stay at 28 °C for minutes. Two samples with distinct sequence numbers are valid even when their values agree.",
        ],
        source: ["OASIS · MQTT", "https://mqtt.org/mqtt-specification/"],
      },
    ],
  },
  python: {
    subtitle: ["Menjaga catatan laboratorium", "Protecting the lab notebook"],
    preface: [
      "Dua berkas pengukuran tampak sama, tetapi hanya satu yang cocok dengan arsip kemarin. Bagaimana kita memeriksanya? Lima percobaan kecil memakai pustaka standar Python 3. Jalankan setiap cuplikan secara terpisah dengan data contoh, lalu ubah satu masukan untuk menguji dugaanmu.",
      "Two measurement files look alike, but only one matches yesterday’s archive. How can we tell? Five small experiments use the Python 3 standard library. Run each listing separately with the sample data, then change one input to test a prediction.",
    ],
    chapters: [
      {
        title: ["Batas masukan", "Input boundaries"],
        lesson: [
          "Penerima data mengharapkan suhu dalam derajat Celsius. Sebelum menghitung rata-rata, tentukan bentuk satu catatan yang sah. Untuk latihan ini alat mengirim bilangan bulat dari −20 sampai 60. Batas itu berasal dari spesifikasi alat contoh.",
          "The receiver expects temperatures in degrees Celsius. Before averaging anything, define a valid record. Our example instrument sends whole numbers from −20 to 60. Those limits come from the specification of this particular device.",
        ],
        explanation: [
          "Mengurai JSON hanya memeriksa bentuk bahasanya. Periksa pula struktur, jenis nilai, dan rentang. Batasi ukuran pesan sebelum menguraikannya. Cuplikan ini memakai pesan lokal kecil yang sudah diketahui ukurannya.",
          "Parsing JSON checks its grammar. Check the structure, value type and range as well. Limit message size before parsing. This listing uses a small local message of known size.",
        ],
        listing: `import json
row = json.loads('{"c": 28}')
c = None
if isinstance(row, dict):
    c = row.get("c")
ok = type(c) is int and -20 <= c <= 60
print(ok)`,
        example: ["Ketika benar bernilai satu", "When true counts as one"],
        worked: [
          "Hasil pertama adalah True. Ganti 28 dengan true dalam teks JSON. Python membacanya sebagai True. Karena bool merupakan turunan int, pemeriksaan isinstance(c, int) akan menerimanya. Pemeriksaan jenis tepat pada contoh ini menolak nilai tersebut dan mencetak False.",
          "The first result is True. Replace 28 with true in the JSON text. Python reads it as True. Since bool is a subclass of int, isinstance(c, int) would accept it. The exact type check here rejects the value and prints False.",
        ],
        question: [
          "Bagaimana hasilnya jika kolom c hilang atau bernilai 0?",
          "What happens if c is missing or has the value 0?",
        ],
        answer: [
          "Kolom hilang menghasilkan None dan ditolak. Angka 0 lolos kedua syarat. Pemeriksaan sederhana if c akan keliru membuang suhu nol.",
          "A missing field yields None and fails. Zero passes both checks. A simple if c would discard a valid zero reading.",
        ],
        source: ["Python · json", "https://docs.python.org/3/library/json.html"],
      },
      {
        title: ["Sidik jari berkas", "File fingerprints"],
        lesson: [
          "Untuk memeriksa salinan arsip, hitung ringkasan SHA-256 atas byte aslinya. Fungsi ini menghasilkan 256 bit untuk masukan berapa pun panjangnya. Dalam heksadesimal, tiap karakter mewakili empat bit sehingga ada 64 karakter.",
          "To check an archive copy, compute a SHA-256 digest over its original bytes. The function produces 256 bits regardless of input length. Each hexadecimal character represents four bits, giving 64 characters.",
        ],
        explanation: [
          "Berkas teks yang terlihat sama bisa memiliki akhir baris berbeda. Baca dalam mode biner jika tujuannya membandingkan berkas persis seperti disimpan. Untuk berkas besar, kirim potongan berurutan ke metode update pada objek hash yang sama.",
          "Text files that look identical can have different line endings. Read in binary mode to compare files exactly as stored. For a large file, feed successive chunks to the same hash object’s update method.",
        ],
        listing: `from hashlib import sha256
a = b"A7,28\\n"
b = b"A7,28\\r\\n"
print(len(a), len(b))
first = sha256(a).digest()
print(first == sha256(b).digest())`,
        example: ["Satu byte tambahan", "One extra byte"],
        worked: [
          "Panjang kedua masukan adalah 6 dan 7 byte. Baris terakhir mencetak False karena salinan kedua menambahkan karakter carriage return. Perbedaan ini memberi alasan untuk menyelidiki proses ekspor. Penyebabnya bisa sesederhana pengaturan editor.",
          "The inputs contain 6 and 7 bytes. The last line prints False because the second copy adds a carriage return. That discrepancy gives us a reason to inspect the export process. The explanation may be as simple as an editor setting.",
        ],
        question: [
          "Jika berkas dan ringkasannya datang bersama, bagaimana kita mempercayai ringkasan itu?",
          "If the file and its digest arrive together, how can we trust the digest?",
        ],
        answer: [
          "Bandingkan dengan nilai dari sumber terautentikasi, misalnya manifes bertanda tangan yang sudah diverifikasi. Seseorang yang dapat mengganti keduanya dapat menghitung ringkasan baru.",
          "Compare with an authenticated reference, such as a verified signed manifest. Someone able to replace both items could compute a new digest.",
        ],
        source: ["Python · hashlib", "https://docs.python.org/3/library/hashlib.html"],
      },
      {
        title: ["Pesan dengan kunci bersama", "Shared-key messages"],
        lesson: [
          "Sensor dan penerima menyimpan kunci rahasia yang sama. Dengan HMAC, pengirim menghitung tag dari kunci dan byte pesan. Penerima menghitung ulang tag atas byte yang diterima lalu membandingkannya dengan tag yang menyertai pesan.",
          "The sensor and receiver share a secret key. With HMAC the sender computes a tag from that key and the message bytes. The receiver recomputes the tag over the received bytes and compares it with the supplied tag.",
        ],
        explanation: [
          "Contoh ini membuat kunci sementara untuk kedua peran dalam satu proses. Dalam layanan nyata, sediakan kunci lewat pengelola rahasia. Pakai compare_digest untuk membandingkan tag dengan cara yang mengurangi kebocoran informasi lewat waktu eksekusi.",
          "This example creates an ephemeral key for both roles in one process. In a service, provision keys through a secret manager. Use compare_digest to compare tags in a way that reduces timing leakage.",
        ],
        listing: `import hmac, secrets
key = secrets.token_bytes(32)
def sign(data):
    return hmac.digest(
        key, data, "sha256"
    )
tag = sign(b"A7,28")
check = sign(b"A7,29")
print(hmac.compare_digest(tag, check))`,
        example: ["Angka yang berubah", "A changed reading"],
        worked: [
          "Tag dibuat untuk 28. Penerima mencoba memeriksa 29 dan memperoleh False. Saat kedua pesan memuat 28, pemeriksaan berhasil. Isi pesan tetap dapat dibaca di sini. Untuk menjaga kerahasiaan di jaringan, gunakan saluran terenkripsi yang terautentikasi seperti TLS.",
          "The tag was created for 28. The receiver checks 29 and gets False. When both messages contain 28, verification succeeds. The content remains readable here. For confidentiality in transit use an authenticated encrypted channel such as TLS.",
        ],
        question: [
          "Bagaimana jika catatan sah kemarin dikirim lagi hari ini?",
          "What if yesterday’s valid record arrives again today?",
        ],
        answer: [
          "Tag lama tetap cocok. Sertakan identitas sesi dan nomor urut dalam data yang diautentikasi, lalu simpan riwayat penerimaan untuk menolak pengulangan.",
          "The old tag still matches. Include the session identifier and sequence number in the authenticated data, then keep receiver state to reject repeats.",
        ],
        source: ["Python · hmac", "https://docs.python.org/3/library/hmac.html"],
      },
      {
        title: ["Tiket sekali pakai", "Single-use tickets"],
        lesson: [
          "Asisten perlu mengambil satu laporan dari arsip. Buat tiket acak dengan modul secrets dan tetapkan satu laporan sebagai cakupannya. Pemegang tiket dapat memakainya, sehingga tiket harus diperlakukan seperti rahasia.",
          "An assistant needs to retrieve one report from the archive. Generate a random ticket with the secrets module and scope it to one report. Anyone holding the ticket can use it, so handle it as a secret.",
        ],
        explanation: [
          "Simpan ringkasan tiket acak berentropi tinggi di sisi layanan. Contoh satu proses berikut menghabiskan tiket ketika dipakai. Bentuk penyimpanan ini khusus untuk token acak. Kata sandi manusia memerlukan fungsi khusus penyimpanan kata sandi.",
          "Store a digest of the high-entropy random ticket on the service side. The single-process example below consumes the ticket on use. This storage pattern is specific to random tokens. Human passwords require dedicated password hashing.",
        ],
        listing: `import secrets, hashlib
ticket = secrets.token_urlsafe(32)
data = ticket.encode()
key = hashlib.sha256(data).digest()
reports = {key: "A7.csv"}
print(reports.pop(key, None))
print(reports.pop(key, None))`,
        example: ["Dua kali pengambilan", "Two retrieval attempts"],
        worked: [
          "Pemanggilan pertama mencetak A7.csv dan menghapus entri. Pemanggilan kedua mencetak None. Di layanan dengan beberapa pekerja, pemeriksaan masa berlaku dan konsumsi tiket perlu dilakukan dalam satu transaksi atomik agar dua permintaan bersamaan tidak lolos.",
          "The first call prints A7.csv and removes the entry. The second prints None. In a service with several workers, checking the expiry and consuming the ticket belong in one atomic transaction so two concurrent requests cannot both succeed.",
        ],
        question: [
          "Apa yang terjadi pada tiket yang sama sekali tidak dipakai dalam contoh ini?",
          "What happens to a ticket that is never used in this example?",
        ],
        answer: [
          "Tiket tetap ada selama kamus itu hidup. Layanan nyata harus menyimpan waktu kedaluwarsa, memeriksanya saat penukaran, dan membersihkan entri lama.",
          "It stays valid for the lifetime of the dictionary. A service must store an expiry, check it on redemption and clean up old entries.",
        ],
        source: ["Python · secrets", "https://docs.python.org/3/library/secrets.html"],
      },
      {
        title: ["Jejak audit", "An audit trail"],
        lesson: [
          "Ketika ekspor gagal, petugas perlu mengetahui waktu kejadian, tindakan yang diminta, dan hasilnya. Tentukan daftar kolom yang aman sebelum menulis log. Menyalin semua isi permintaan dapat menyimpan tiket rahasia di tempat lain.",
          "When an export fails the operator needs the event time, requested action and outcome. Define an allowlist of safe fields before logging. Copying the entire request may leave a secret ticket in another system.",
        ],
        explanation: [
          "Contoh membuat satu catatan terstruktur dengan nilai tindakan dan hasil yang ditetapkan aplikasi. Pengidentifikasi kejadian membantu menelusuri satu permintaan. Gunakan pengidentifikasi terpisah dari token akses.",
          "The example builds a structured record with application-defined action and outcome values. An event identifier helps track a request. Keep it independent of the access token.",
        ],
        listing: `import json
from datetime import datetime, timezone
event = {"id": "r42", "action": "export",
         "result": "expired"}
now = datetime.now(timezone.utc)
event["at"] = now.isoformat()
print(json.dumps(event))`,
        example: ["Mencari penyebab kegagalan", "Explaining a failure"],
        worked: [
          "Catatan r42 menunjukkan permintaan ekspor dengan tiket kedaluwarsa. Petugas bisa memeriksa jeda antara penerbitan dan penukaran jika kedua peristiwa memakai pengenal korelasi yang sama. Waktu UTC menghindari salah urut ketika dua mesin bekerja di zona waktu berbeda.",
          "Record r42 describes an export with an expired ticket. The operator can check the delay between issue and redemption if both events carry a common correlation identifier. UTC timestamps avoid ordering mistakes when two machines use different time zones.",
        ],
        question: [
          "Apa yang masih perlu dilindungi setelah tiket dikeluarkan dari log?",
          "What still needs protection once tickets are excluded from logs?",
        ],
        answer: [
          "Waktu dan pola aktivitas juga bisa sensitif. Batasi akses baca dan tulis, tetapkan masa simpan, serta pantau kegagalan pencatatan.",
          "Times and activity patterns may still be sensitive. Restrict read and write access, set a retention period and monitor logging failures.",
        ],
        source: [
          "OWASP · Logging",
          "https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html",
        ],
      },
    ],
  },
  learning: {
    subtitle: ["Meramal suhu ruang baca", "Forecasting the reading room"],
    preface: [
      "Petugas perpustakaan ingin tahu apakah ruang baca akan terlalu hangat satu jam lagi. Kita akan mengubah catatan sensor menjadi ramalan, menguji kesalahannya, dan memilih kapan peringatan perlu dikirim. Semua pengukuran di sini adalah data latihan yang bisa dihitung dengan tangan.",
      "A librarian wants to know whether the reading room will be too warm in an hour. We will turn sensor records into a forecast, measure its errors and decide when to send a warning. All readings are practice data small enough to work through by hand.",
    ],
    chapters: [
      {
        title: ["Menentukan sasaran", "Defining the target"],
        lesson: [
          "Pembelajaran terawasi memasangkan masukan dengan hasil yang diketahui. Masukan disebut fitur. Hasil yang ingin diperkirakan disebut target. Untuk setiap jam t, gunakan suhu saat itu sebagai fitur x dan suhu satu jam kemudian sebagai target y.",
          "Supervised learning pairs inputs with known outcomes. The inputs are features. The quantity we want to predict is the target. For each hour t, use the current temperature as feature x and the temperature one hour later as target y.",
        ],
        explanation: [
          "Menaksir suhu menghasilkan angka kontinu, sebuah masalah regresi. Menentukan apakah suhu akan mencapai 30 °C menghasilkan dua kelas. Kedua pertanyaan memakai catatan yang sama, tetapi cara menilai jawabannya berbeda.",
          "Estimating temperature produces a continuous number, a regression task. Predicting whether it will reach 30 °C gives two classes. The same records support both questions, but the answers call for different evaluation methods.",
        ],
        listing:
          "t        x(t)     y(t+1)\n08:00    26 °C    27 °C\n09:00    27 °C    29 °C\n10:00    29 °C       ?",
        example: ["Baris yang belum lengkap", "The incomplete row"],
        worked: [
          "Pukul 10.00 kita memiliki tiga pengukuran, tetapi hanya dua pasangan lengkap. Nilai 29 menjadi target untuk pukul 09.00 sekaligus masukan bagi ramalan terbaru. Simpan ramalan pukul 10.00 agar bisa dibandingkan dengan pembacaan pukul 11.00 kelak.",
          "At 10:00 we have three observations but only two complete pairs. The value 29 is both the target for 09:00 and the input for the latest forecast. Save the forecast made at 10:00 so it can be checked against the 11:00 reading later.",
        ],
        question: [
          "Berapa pasangan lengkap dari 24 bacaan berurutan jika jarak ramalannya dua jam?",
          "How many complete pairs do 24 consecutive hourly readings give for a two-hour forecast?",
        ],
        answer: [
          "Ada 22. Dua bacaan terakhir belum memiliki pasangan dua jam sesudahnya.",
          "There are 22. The last two readings still lack an observation two hours later.",
        ],
        source: [
          "scikit-learn · Linear models",
          "https://scikit-learn.org/stable/modules/linear_model.html",
        ],
      },
      {
        title: ["Model pembanding", "A baseline forecast"],
        lesson: [
          "Mulailah dengan aturan yang dapat diuji tanpa pelatihan. Model persistensi menganggap suhu satu jam lagi sama dengan suhu sekarang. Untuk ruang yang berubah perlahan, aturan itu bisa cukup kuat.",
          "Start with a rule that requires no training. A persistence forecast assumes the temperature an hour from now will equal the current temperature. In a slowly changing room that rule can be hard to beat.",
        ],
        explanation: [
          "Kurangi suhu aktual dari ramalan untuk memperoleh galat bertanda. Galat negatif berarti ramalan terlalu rendah. Untuk mengukur besar kesalahan rata-rata dalam derajat, ambil nilai mutlak setiap galat lalu hitung rata-ratanya. Ukuran ini disebut MAE.",
          "Subtract the observation from the prediction to obtain a signed error. A negative value means the forecast was too low. For the average size of a miss in degrees, take each error’s absolute value and average the results. This measure is called MAE.",
        ],
        listing: [
          "Ramalan   26    27    29\nAktual    27    29    28\nGalat     −1    −2    +1",
          "Forecast  26    27    29\nObserved  27    29    28\nError     −1    −2    +1",
        ],
        example: ["Galat yang saling menghapus", "Errors that cancel"],
        worked: [
          "Galat bertanda rata-rata adalah (−1 − 2 + 1) / 3 atau sekitar −0,67 °C. MAE bernilai (1 + 2 + 1) / 3 atau 1,33 °C. Angka pertama menunjukkan kecenderungan meramal terlalu rendah pada tiga contoh ini. Angka kedua mengukur besarnya selisih.",
          "The mean signed error is (−1 − 2 + 1) / 3, about −0.67 °C. MAE is (1 + 2 + 1) / 3, or 1.33 °C. The first number shows a tendency to underpredict in these three examples. The second measures the size of a miss.",
        ],
        question: [
          "Model lain memberi ramalan 27, 28, 30 pada tiga waktu yang sama. Mana yang lebih baik menurut MAE?",
          "A second model predicts 27, 28, 30 at the same three times. Which is better by MAE?",
        ],
        answer: [
          "Model kedua menghasilkan (0 + 1 + 2) / 3 = 1 °C. Ia unggul pada sampel ini. Uji lebih banyak hari sebelum mengambil keputusan.",
          "The second scores (0 + 1 + 2) / 3 = 1 °C. It wins on this sample. Test more days before deciding.",
        ],
        source: [
          "scikit-learn · MAE",
          "https://scikit-learn.org/stable/modules/model_evaluation.html#mean-absolute-error",
        ],
      },
      {
        title: ["Menyesuaikan garis", "Fitting a line"],
        lesson: [
          "Hubungan linier sederhana memiliki dua parameter. Kemiringan w menentukan perubahan ramalan setiap kali x bertambah satu. Intersep b menentukan posisi garis saat x bernilai nol. Ramalan ditulis ŷ = wx + b.",
          "A simple linear relationship has two parameters. Slope w sets how much the forecast changes for a unit increase in x. Intercept b locates the line at x equal to zero. The forecast is written ŷ = wx + b.",
        ],
        explanation: [
          "Metode kuadrat terkecil memilih parameter yang meminimalkan jumlah kuadrat selisih terhadap target pelatihan. Penguadratan membuat galat besar sangat berpengaruh. Mari batasi kemiringan menjadi satu agar pengaruh intersep mudah terlihat.",
          "Least squares selects parameters that minimise the sum of squared differences from the training targets. Squaring gives large errors considerable influence. Fix the slope at one for a moment to isolate the effect of the intercept.",
        ],
        listing: "x = [26, 27, 29]\ny = [27, 29, 28]\nw = 1   →   ŷ = x + b",
        example: ["Menggeser garis ke atas", "Shifting the line up"],
        worked: [
          "Dengan b = 0, jumlah kuadrat galat adalah 1 + 4 + 1 = 6. Dengan b = 1, hasilnya 0 + 1 + 4 = 5. Untuk w tetap satu, intersep terbaik adalah rata-rata y − x, yaitu (1 + 2 − 1) / 3 = 2/3. Jumlah kuadrat turun menjadi 14/3.",
          "At b = 0 the squared errors sum to 1 + 4 + 1 = 6. At b = 1 they sum to 0 + 1 + 4 = 5. With w fixed at one the best intercept is the mean of y − x, or (1 + 2 − 1) / 3 = 2/3. The sum of squares falls to 14/3.",
        ],
        question: [
          "Jika x = 30, berapa ramalan dengan intersep terbaik tadi?",
          "For x = 30, what does the best intercept above predict?",
        ],
        answer: [
          "Sekitar 30,67 °C. Nilai x ini melampaui rentang pelatihan 26–29, sehingga hasilnya merupakan ekstrapolasi.",
          "About 30.67 °C. This x lies outside the training range of 26–29, making the result an extrapolation.",
        ],
        source: [
          "scikit-learn · OLS",
          "https://scikit-learn.org/stable/modules/linear_model.html#ordinary-least-squares",
        ],
      },
      {
        title: ["Menjaga urutan waktu", "Respecting time order"],
        lesson: [
          "Sebuah ramalan hanya boleh memakai informasi yang tersedia ketika ramalan dibuat. Membagi baris secara acak bisa membuat pengukuran masa depan ikut melatih model untuk menilai masa lalu. Ini memberi gambaran keliru tentang kinerja saat dipakai.",
          "A forecast may use only information available at the time it is made. Random row splits can let future measurements help train a model evaluated on the past. That can misrepresent performance in operation.",
        ],
        explanation: [
          "Pisahkan data berdasarkan waktu target. Gunakan periode awal untuk pelatihan, periode berikutnya untuk memilih model, dan periode terakhir untuk satu evaluasi akhir. Hitung parameter prapemrosesan seperti rata-rata hanya pada bagian pelatihan setiap putaran.",
          "Split by target time. Use the earliest period for training, the next for selecting a model and the last for a final evaluation. Estimate preprocessing parameters such as the mean on each round’s training portion alone.",
        ],
        listing: [
          "Hari 1–14     latih\nHari 15–21    validasi\nHari 22–28    uji akhir",
          "Days 1–14     train\nDays 15–21    validate\nDays 22–28    final test",
        ],
        example: ["Kebocoran pada tengah malam", "A midnight leak"],
        worked: [
          "Masukan pukul 23.00 hari ke-14 berpasangan dengan suhu tengah malam hari ke-15. Jika pelatihan berhenti sebelum hari ke-15, target itu belum diketahui. Masukkan pasangan tersebut ke validasi. Untuk memastikan kestabilan, ulangi validasi dengan beberapa batas waktu yang bergerak maju.",
          "An input at 23:00 on day 14 pairs with midnight on day 15. If training ends before day 15, that target is still unknown. Put the pair in validation. To check stability, repeat validation across several cutoffs moving forward in time.",
        ],
        question: [
          "Bolehkah rata-rata seluruh bulan dipakai untuk mengisi data yang hilang pada minggu pertama?",
          "Can a whole-month average fill gaps in the first week?",
        ],
        answer: [
          "Tidak untuk simulasi ramalan saat itu. Gunakan riwayat yang sudah tersedia dan simpan penanda bahwa nilai tersebut diisi.",
          "No. That would use future data. Use history already available and flag the filled value.",
        ],
        source: [
          "scikit-learn · TimeSeriesSplit",
          "https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html",
        ],
      },
      {
        title: ["Kapan memberi peringatan?", "When to issue a warning"],
        lesson: [
          "Petugas ingin diberi tahu jika suhu akan mencapai 30 °C. Dari seratus jam pengamatan, sepuluh jam benar-benar panas. Sistem yang selalu diam akan benar 90 kali, tetapi melewatkan seluruh kejadian yang dicari.",
          "The librarian wants a warning when the temperature will reach 30 °C. Of a hundred observed hours, ten are actually hot. A silent system would be correct ninety times while missing every event of interest.",
        ],
        explanation: [
          "Presisi menjawab berapa bagian peringatan yang tepat. Recall menjawab berapa bagian kejadian panas yang berhasil ditemukan. Susun tabel dengan baris sebagai keputusan sistem dan kolom sebagai kondisi sebenarnya.",
          "Precision asks what fraction of warnings were correct. Recall asks what fraction of hot hours were detected. Arrange the system’s decisions in rows and the observed conditions in columns.",
        ],
        listing: [
          "             Panas   Normal\nPeringatan       8        4\nDiam             2       86",
          "               Hot   Normal\nWarning          8        4\nSilent           2       86",
        ],
        example: ["Biaya dua jenis kesalahan", "The cost of two mistakes"],
        worked: [
          "Dari 12 peringatan, 8 tepat. Presisinya 8/12 atau 66,7%. Dari 10 jam panas, 8 terdeteksi. Recall mencapai 80%. Jika satu kejadian terlewat menelan biaya lima unit dan satu alarm palsu satu unit, biaya totalnya 2 × 5 + 4 = 14 unit.",
          "Eight of twelve warnings are correct, giving precision of 8/12 or 66.7%. Eight of ten hot hours are detected, giving 80% recall. If a miss costs five units and a false alarm costs one, total cost is 2 × 5 + 4 = 14 units.",
        ],
        question: [
          "Ambang baru menghasilkan satu kejadian terlewat dan delapan alarm palsu. Apakah biayanya turun?",
          "A new threshold gives one missed event and eight false alarms. Does cost fall?",
        ],
        answer: [
          "Ya, menjadi 13 unit. Pilih ambang memakai data validasi dan uji keputusan itu pada periode lain yang belum pernah dilihat model.",
          "Yes, to 13 units. Select the threshold on validation data and test that decision on a separate unseen period.",
        ],
        source: [
          "scikit-learn · Precision",
          "https://scikit-learn.org/stable/modules/generated/sklearn.metrics.precision_score.html",
        ],
      },
    ],
  },
};
