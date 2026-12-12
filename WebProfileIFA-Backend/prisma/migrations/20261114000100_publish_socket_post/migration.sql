-- Publishes the "Socket Programming TCP dan UDP" article once.
-- Safe to re-run: the post is inserted only when its slug is free, and tags/category are
-- attached only to a post that has none yet, so an article edited later in the admin is never touched.

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabsocket000000000000000', 'socket-programming-tcp-udp-simulator', 'Socket Programming TCP dan UDP, Dilihat dari Sisi Paketnya', 'Catatan praktikum Jaringan Komputer: program echo UDP dan TCP dalam Python, apa yang sebenarnya lewat di jaringan, kenapa UDP bisa diam saja saat server mati, dan siapa yang menanggung TIME_WAIT. Dilengkapi simulator yang bisa dijalankan langsung.', 'Hampir semua mahasiswa yang saya ajar bisa menjalankan program echo UDP dan TCP di pertemuan socket programming. Ketikkan kalimat, tekan Enter, balasannya muncul dengan huruf kapital. Masalahnya, begitu saya tanya "lalu apa yang sebenarnya lewat di jaringan?", jawabannya biasanya berhenti di "datanya dikirim ke server". Padahal justru di antara `send()` dan balasan yang muncul itulah hampir semua materi Jaringan Komputer bekerja.

Tulisan ini adalah catatan praktikum yang saya pakai untuk menutup celah itu. Programnya tetap yang itu-itu saja, tapi kali ini kita ikuti paketnya satu per satu.

## Dua program yang kelihatannya sederhana

Server UDP-nya begini:

```python
from socket import *

serverPort = 12000
serverSocket = socket(AF_INET, SOCK_DGRAM)
serverSocket.bind(('''', serverPort))
print(''The server is ready to receive'')

while True:
    message, clientAddress = serverSocket.recvfrom(2048)
    modifiedMessage = message.decode().upper()
    serverSocket.sendto(modifiedMessage.encode(), clientAddress)
```

Client-nya hanya membuat socket, mengirim satu kalimat, lalu menunggu jawaban. Satu baris yang sering dilewatkan adalah `clientSocket.settimeout(1)`. Tanpa baris itu, kalau balasan tidak pernah datang, `recvfrom()` menunggu selamanya, dan nanti kita lihat kenapa hal itu bisa terjadi.

Versi TCP-nya hampir sama, bedanya ada `listen()`, `accept()`, dan `connect()`. Di kode selisihnya cuma beberapa baris, tetapi di jaringan prosesnya berubah total: ada tiga paket yang harus lewat sebelum data pertama bisa dikirim.

## UDP: satu kalimat, satu paket

Kalimat "belajar jaringan komputer" panjangnya 25 byte setelah di-`encode()`. Saat `sendto()` dipanggil, kernel menambahkan header UDP sebesar 8 byte (port asal, port tujuan, panjang, checksum) dan header IP sebesar 20 byte. Hasilnya satu paket 53 byte yang menjadi seluruh isi percakapannya: tidak ada salaman di awal, tidak ada nomor urut, dan tidak ada konfirmasi sesudahnya.

Port asalnya menarik. Di kode client kita tidak pernah menyebut port, tapi di paket tertera angka seperti 36424. Angka itu dipilih kernel saat `sendto()` dipanggil pertama kali, dari rentang 32768 sampai 60999 di Linux. Setiap kali program dijalankan angkanya berbeda, dan server tidak pernah memilihnya. Server tahu ke mana harus membalas karena `recvfrom()` mengembalikan alamat pengirim bersama datanya, yaitu pasangan alamat IP dan nomor port yang tertera pada header paket yang baru saja diterimanya.

### Kalau servernya tidak ada

Ini bagian yang selalu membuat mahasiswa mengerutkan dahi. Jalankan client tanpa menyalakan server, dan program tidak menampilkan error apa pun. Ia hanya diam satu detik lalu mencetak `Request timed out`.

Padahal di jaringan ada jawabannya. Host tujuan menerima datagram di port yang tidak dipakai siapa pun, lalu membalas dengan paket ICMP bertipe 3 kode 3, *port unreachable*. Paket itu sampai ke kernel client. Tetapi untuk socket UDP yang belum memanggil `connect()`, Linux tidak meneruskan error tersebut ke aplikasi. Jadi aplikasi tidak pernah mengetahuinya, dan satu-satunya yang menghentikan penantiannya adalah timeout. Kalau socket-nya `connect()` dulu ke alamat server, `recvfrom()` akan melempar `ConnectionRefusedError`.

TCP berbeda. Di sana SYN yang ditolak dijawab RST, dan `connect()` langsung gagal dengan pesan yang jelas.

### Kalau paketnya hilang

UDP tidak mengirim ulang. Kalau request hilang, server tidak menerima apa pun. Kalau balasannya yang hilang, situasinya lebih sulit dikenali: server sudah mengerjakan permintaan dan menganggap semuanya beres, sementara client menyangka request-nya gagal. Pada program echo itu tidak merugikan. Pada program yang mengubah data, misalnya mengurangi saldo, ini jadi masalah, dan alasan itulah yang membuat aplikasi di atas UDP biasanya punya nomor permintaan sendiri.

## TCP: tiga paket sebelum kata pertama

Sebelum satu byte pun dikirim, `connect()` membuat kernel menukar tiga segmen. Client mengirim SYN dengan nomor urut awal yang dipilih acak (ISN), server menjawab SYN-ACK dengan ISN miliknya sendiri, lalu client membalas ACK. Pada contoh di simulator di bawah, paket SYN berukuran 60 byte padahal tidak membawa data, karena 20 byte di antaranya adalah opsi yang disepakati kedua ujung: ukuran segmen maksimum (MSS), SACK, timestamp, dan skala window.

Satu hal yang sering terlewat: server menjawab SYN-ACK sendirian, tanpa menunggu `accept()`. Kernel server sudah menyelesaikan handshake sebelum program Python kita sempat memanggil `accept()`. Fungsi itu hanya mengambil koneksi yang sudah jadi dari antrean, dan argumen `listen(1)` menentukan seberapa panjang antrean tersebut.

Setelah itu `send()` dipanggil. Ia kembali hampir seketika karena hanya menyalin byte ke buffer kernel. Kernel yang mengirim segmen datanya dan menyimpannya sampai ada ACK. Kalau segmennya hilang, kernel mengirim ulang dengan nomor urut yang sama setelah timer retransmisi habis. Untuk SYN, timer awalnya 1 detik, lalu dilipatgandakan tiap kali gagal. Untuk data, nilainya dihitung dari RTT yang terukur dan di Linux tidak pernah di bawah 200 ms. Aplikasi tidak melihat proses itu; yang terasa hanyalah `recv()` yang agak lama.

Balasan server membawa ACK sekaligus datanya, sehingga tidak diperlukan paket ACK yang terpisah. Itu sebabnya satu kali echo di jaringan lokal hanya butuh sembilan paket dengan total 534 byte, bukan belasan.

### Siapa yang kebagian TIME_WAIT

Di `TCPServer.py`, server memanggil `connectionSocket.close()` setelah membalas, sebelum client sempat menutup. Artinya server yang mengirim FIN pertama, dan server yang menanggung akibatnya: pasangan alamat koneksi itu ditahan dalam state TIME_WAIT selama 60 detik di Linux.

Tujuannya masuk akal. Segmen nyasar dari koneksi lama tidak boleh tercampur ke koneksi baru dengan alamat yang sama. Namun efek sampingnya bisa kamu rasakan sendiri: matikan server lalu langsung jalankan lagi, dan Python mengeluh `Address already in use` karena port 12000 masih terikat pada koneksi yang menunggu itu. Perbaikannya satu baris, `serverSocket.setsockopt(SOL_SOCKET, SO_REUSEADDR, 1)` sebelum `bind()`. Kalau yang menutup duluan adalah client, TIME_WAIT berpindah ke client, sehingga server yang dimatikan lalu dijalankan lagi tidak akan mengeluh soal alamat yang masih terpakai. Coba kedua skenario di simulator dan perhatikan di mana state itu muncul.

## Waktu recv() menunggu terlalu lama

Soal praktikum yang saya suka adalah server yang memberi batas waktu pada setiap koneksi, supaya koneksi yang ditinggalkan client tidak menahan server selamanya. `connectionSocket.settimeout(10)` membuat `recv()` melempar `TimeoutError` kalau tidak ada data dalam 10 detik. Server menghitung berapa kali itu terjadi berturut-turut, dan setelah tiga kali ia menutup koneksi.

Yang perlu dipahami, selama sepuluh detik itu tidak ada satu paket pun yang lewat. TCP tidak mengirim apa pun pada koneksi yang menganggur, kecuali keepalive diaktifkan, dan secara bawaan ia mati. Timeout itu murni kebijakan aplikasi. Kalau komputer client mati mendadak atau kabelnya dicabut, tidak ada FIN yang sempat terkirim, dan tanpa timeout seperti ini server tidak punya cara untuk tahu.

## Coba sendiri

Simulator di bawah menjalankan ketiga program tadi terhadap jaringan yang dimodelkan. Pilih protokol dan skenario, lalu jalankan otomatis atau maju satu langkah. Baris kode yang sedang dikerjakan program ditandai, dan setiap paket muncul di tabel dengan isi headernya. Klik satu paket untuk melihat field-nya atau dump heksadesimal. Angka seperti checksum dihitung sungguhan dari byte yang ditampilkan.

/labs/socket-simulator

Beberapa hal yang layak dicoba berurutan. Jalankan UDP normal dan baca panjang paketnya. Pindah ke "Server tidak berjalan" dan cari paket ICMP-nya. Lalu di TCP, pilih "SYN pertama hilang" dan perhatikan selisih waktu antara dua SYN yang sama persis itu. Terakhir, bandingkan TIME_WAIT pada skenario TCP biasa dan pada skenario client yang mengirim laporan tepat waktu.

## Yang tidak ada di simulator

Simulator ini hanya memodelkan paket, jadi tidak ada koneksi jaringan yang dibuat dari browsermu. Header, checksum, nomor urut, state TCP, timer retransmisi, RST, dan ICMP dimodelkan mengikuti perilaku Linux. Congestion control, delayed ACK, dan segala sesuatu di bawah lapisan IP tidak dimodelkan, jadi jangan membaca angka waktunya sebagai pengukuran. Untuk melihat yang asli, jalankan kedua program di komputer sendiri lalu tangkap dengan Wireshark pada interface loopback. Hasilnya akan sangat mirip dengan yang tampil di sini.', '/images/blog/socket-programming/cover.png', NULL, 'Catatan praktikum socket programming: apa yang lewat di jaringan saat program echo UDP dan TCP Python berjalan, lengkap dengan simulator interaktif.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 0, CAST(strftime('%s','now') AS INTEGER) * 1000 + 0, CAST(strftime('%s','now') AS INTEGER) * 1000 + 0, '[{"title":"Computer Networking: A Top-Down Approach (bab 2, socket programming)","authors":"Kurose, J. F. dan Ross, K. W.","year":"2021"},{"title":"RFC 768: User Datagram Protocol","authors":"Postel, J.","year":"1980","url":"https://www.rfc-editor.org/rfc/rfc768"},{"title":"RFC 9293: Transmission Control Protocol (TCP)","authors":"Eddy, W. (ed.)","year":"2022","url":"https://www.rfc-editor.org/rfc/rfc9293"},{"title":"RFC 6298: Computing TCP''s Retransmission Timer","authors":"Paxson, V. dkk.","year":"2011","url":"https://www.rfc-editor.org/rfc/rfc6298"},{"title":"RFC 1071: Computing the Internet Checksum","authors":"Braden, R. dkk.","year":"1988","url":"https://www.rfc-editor.org/rfc/rfc1071"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'socket-programming-tcp-udp-simulator');

INSERT INTO "Category" ("id","name","slug","createdAt","updatedAt")
SELECT 'clabcatjaringan-komputer', 'Jaringan Komputer', 'jaringan-komputer', CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Category" WHERE "slug" = 'jaringan-komputer');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsocket-programming', 'socket programming', 'socket-programming', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'socket-programming');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagtcp', 'tcp', 'tcp', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'tcp');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagudp', 'udp', 'udp', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'udp');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagjaringan-komputer', 'jaringan komputer', 'jaringan-komputer', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'jaringan-komputer');

INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'socket-programming-tcp-udp-simulator' AND c."slug" IN ('jaringan-komputer')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");

INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'socket-programming-tcp-udp-simulator' AND t."slug" IN ('socket-programming','tcp','udp','jaringan-komputer')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id");

INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevsocket000000000000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000
FROM "Post" p WHERE p."slug" = 'socket-programming-tcp-udp-simulator'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");
