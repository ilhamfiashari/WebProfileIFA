-- Publish 7 Application-Layer Network Lab Blog Posts
INSERT INTO "Category" ("id","name","slug","createdAt","updatedAt")
SELECT 'clabcatjaringan-komputer', 'Jaringan Komputer', 'jaringan-komputer', CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Category" WHERE "slug" = 'jaringan-komputer');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagcli', 'cli', 'cli', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'cli');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagcookies', 'cookies', 'cookies', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'cookies');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagdns', 'dns', 'dns', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'dns');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagemail', 'email', 'email', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'email');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagftp', 'ftp', 'ftp', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'ftp');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtaghttp', 'http', 'http', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'http');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagjaringankomputer', 'jaringan komputer', 'jaringan-komputer', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'jaringan-komputer');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagquic', 'quic', 'quic', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'quic');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagsmtp', 'smtp', 'smtp', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'smtp');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtaguri', 'uri', 'uri', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'uri');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagurl', 'url', 'url', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'url');
INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagwebcache', 'web cache', 'web-cache', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'web-cache');

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'claburluriurn000000000000', 'uri-url-urn-anatomi-alamat-web', 'URI, URL, dan URN: Anatomi Alamat Web dan Cara Browser Memecahnya', 'Catatan kuliah Jaringan Komputer tentang perbedaan URI, URL, dan URN, bedah komponen scheme, host, port, path, query, serta fragment (#), dilengkapi simulator interaktif.', 'Setiap kali kamu mengetik alamat situs di browser, sebaris teks pendek itu langsung memicu serangkaian proses di jaringan: pemecahan komponen alamat, pencarian alamat IP di DNS, hingga pembuatan paket HTTP Request. Di kelas Jaringan Komputer, banyak mahasiswa memakai istilah **URI**, **URL**, dan **URN** secara bergantian seolah ketiganya sama persis—padahal masing-masing punya peran berbeda.

## Membedakan URI, URL, dan URN

Cara paling mudah membayangkannya adalah melihat **URI (Uniform Resource Identifier)** sebagai payung besarnya. Semua teks yang mengidentifikasi sebuah resource di internet adalah URI. Di dalam payung itu ada dua cabang utama:

- **URL (Uniform Resource Locator)**: mengidentifikasi resource **sekaligus memberi tahu cara dan lokasi mengambilnya** (memakai protokol seperti `https://` atau `ftp://`). Contoh: `https://kampus.example/modul/jarkom.pdf`.
- **URN (Uniform Resource Name)**: hanya memberi **nama unik yang permanen**, tanpa menyebut server atau protokol pengambilannya. Contoh: `urn:isbn:978-0-13-359414-0`. Jadi buku tertentu tetap punya ISBN yang sama di mana pun file atau cetakannya berada.

## Anatomi Lengkap Sebuah URL

Ambil satu contoh URL lengkap:

`https://shop.example.com:8443/products/shoes?color=black&size=42#reviews`

Jika dibedah, setiap bagian punya tugas spesifik:

- **`https`** (*Scheme*): menentukan protokol dan aturan enkripsi yang dipakai.
- **`shop.example.com`** (*Host*): nama domain server tujuan yang nantinya diterjemahkan DNS ke alamat IP.
- **`8443`** (*Port*): pintu layanan di server. Jika tidak ditulis, browser otomatis memakai port default (`80` untuk HTTP, `443` untuk HTTPS).
- **`/products/shoes`** (*Path*): lokasi spesifik resource atau *route* di dalam server.
- **`?color=black&size=42`** (*Query String*): parameter tambahan berbentuk pasangan `key=value` untuk filter atau pencarian.
- **`#reviews`** (*Fragment*): penanda bagian di dalam dokumen HTML. Bagian ini **tidak pernah dikirim ke server** di baris `GET` HTTP—browser menyimpannya untuk langsung menggulir halaman ke elemen `#reviews` setelah HTML selesai dimuat.

## Coba sendiri

Simulator di bawah punya tiga tab: kamu bisa mengubah-ubah URL secara langsung untuk melihat bagaimana browser memecah tiap komponennya (termasuk *preview* HTTP Request yang benar-benar dikirim), membandingkan URI/URL/URN, dan memutar animasi 7 langkah perjalanan dari Address Bar ke DNS hingga Origin Server.

/labs/url-uri-urn

## Hal yang disederhanakan

Parser di simulator memakai Web `URL` API bawaan browser dan hanya memproses teks secara lokal tanpa mengirim permintaan jaringan ke domain mana pun. Pada browser nyata, proses resolusi alamat juga melibatkan cache HSTS, cache DNS sistem operasi, serta koneksi paralel untuk mengambil CSS, gambar, dan skrip tambahan setelah HTML diterima.', '/images/blog/url-uri-urn/cover.png', NULL, 'Memahami URI, URL, dan URN, anatomi lengkap URL, serta alur browser mengubah URL menjadi permintaan DNS dan HTTP lewat simulator interaktif.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 2000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 2000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 2000, '[{"title": "RFC 3986: Uniform Resource Identifier (URI): Generic Syntax", "authors": "Berners-Lee, T. dkk.", "year": "2005", "url": "https://www.rfc-editor.org/rfc/rfc3986"}, {"title": "WHATWG URL Standard", "authors": "WHATWG", "year": "2026", "url": "https://url.spec.whatwg.org/"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'uri-url-urn-anatomi-alamat-web');

INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'uri-url-urn-anatomi-alamat-web' AND c."slug" IN ('jaringan-komputer')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");

INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'uri-url-urn-anatomi-alamat-web' AND t."slug" IN ('jaringan-komputer','url','uri','http')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id");

INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevurluriurn000000000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000
FROM "Post" p WHERE p."slug" = 'uri-url-urn-anatomi-alamat-web'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabdns000000000000000000', 'dns-cara-kerja-iterative-recursive-cli', 'DNS: Cara Kerja Iterative vs Recursive, Cache, DNSSEC, dan CLI dig', 'Bagaimana domain diterjemahkan ke alamat IP lewat hierarki Root, TLD, dan Authoritative, perbedaan query Recursive vs Iterative, serta simulasi nslookup dan dig.', 'Manusia jauh lebih mudah mengingat nama seperti `ilhamfirmanashari.my.id` daripada deretan angka IP seperti `203.0.113.10`. Namun router di internet hanya mengerti alamat IP untuk meneruskan paket. Di sinilah **DNS (Domain Name System)** bekerja sebagai buku telepon terdistribusi internet.

## Mengapa DNS Dibuat Hierarkis?

Jika seluruh nama domain di dunia disimpan di satu server tunggal, server itu akan langsung kewalahan dan menjadi *single point of failure*. Karena itu DNS dibagi menjadi tiga tingkat utama:

1. **Root Server (`.`)**: puncak hierarki (13 klaster logis di seluruh dunia) yang tahu siapa pengelola Top-Level Domain.
2. **TLD Server** (`.com`, `.org`, `.id`): menyimpan daftar *Authoritative Name Server* untuk tiap domain di bawahnya.
3. **Authoritative Name Server**: server milik pengelola domain yang benar-benar menyimpan catatan final seperti `A` (IPv4), `AAAA` (IPv6), `MX` (server email), `CNAME` (alias), dan `TXT`.

## Recursive vs Iterative Query

Saat mahasiswa melihat diagram DNS, dua kata ini paling sering tertukar. Kuncinya ada pada **siapa yang melakukan kerja keras**:

- **Recursive Query** terjadi antara **Client (Browser) → Recursive Resolver** (misalnya resolver ISP atau `1.1.1.1`). Client cukup bertanya sekali dan menunggu sampai jawaban akhir IP ditemukan.
- **Iterative Query** terjadi antara **Resolver → Root → TLD → Authoritative**. Jika server yang ditanya belum punya jawaban final, ia tidak mencarikan sendiri, melainkan memberi *referral* ("saya tidak tahu, coba tanya ke server TLD `.com` di alamat ini").

Begitu IP ditemukan, Resolver menyimpannya di memori selama waktu **TTL (Time-to-Live)** agar permintaan berikutnya bisa dijawab dalam hitungan milidetik (**Cache Hit**) tanpa mengulang perjalanan dari Root.

## Coba sendiri

Di simulator berikut, jalankan tab **Iterative Query** langkah demi langkah untuk melihat bagaimana 8 pesan bergerak bolak-balik, bandingkan kondisi **Cache Hit vs Miss**, uji bagaimana **DNSSEC** menggagalkan serangan *DNS Cache Poisoning*, dan coba simulasi perintah **`nslookup` serta `dig +trace`** secara aman.

/labs/dns

## Hal yang disederhanakan

Simulasi memakai blok IP dokumentasi RFC 5737 (`192.0.2.x`, `203.0.113.x`) dan `2001:db8::/32` secara lokal tanpa mengirim paket UDP/53 ke jaringan luar. Di jaringan produksi, DNS modern juga mendukung enkripsi transport seperti **DoH (DNS over HTTPS)** dan **DoT (DNS over TLS)** agar query tidak mudah disadap di jalur ISP.', '/images/blog/dns/cover.png', NULL, 'Penjelasan lengkap cara kerja DNS: hierarki server, query iterative vs recursive, caching TTL, DNSSEC, serta simulasi dig dan nslookup.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 3000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 3000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 3000, '[{"title": "Computer Networking: A Top-Down Approach (bab 2, DNS)", "authors": "Kurose, J. F. dan Ross, K. W.", "year": "2021"}, {"title": "RFC 1035: Domain Names - Implementation and Specification", "authors": "Mockapetris, P.", "year": "1987", "url": "https://www.rfc-editor.org/rfc/rfc1035"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'dns-cara-kerja-iterative-recursive-cli');

INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'dns-cara-kerja-iterative-recursive-cli' AND c."slug" IN ('jaringan-komputer')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");

INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'dns-cara-kerja-iterative-recursive-cli' AND t."slug" IN ('jaringan-komputer','dns','cli')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id");

INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevdns000000000000000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000
FROM "Post" p WHERE p."slug" = 'dns-cara-kerja-iterative-recursive-cli'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabhttp00000000000000000', 'http-request-response-persistent-evolusi', 'Protokol HTTP: Request/Response, Persistent RTT, hingga HTTP/3 QUIC', 'Membedah anatomi pesan HTTP, menghitung RTT pada koneksi Non-Persistent vs Persistent, serta melihat langsung mengapa HTTP/3 (QUIC) mengatasi TCP HOL Blocking di HTTP/2.', 'Setiap halaman web, API mobile, hingga gambar profil yang kamu buka setiap hari berjalan di atas **HTTP (Hypertext Transfer Protocol)**. Meski terlihat sederhana—"browser minta, server balas"—desain koneksi HTTP terus berevolusi dari HTTP/1.0, HTTP/1.1, HTTP/2, hingga HTTP/3 demi memangkas latensi.

## Anatomi Request & Response

Pesan HTTP berbentuk teks terstruktur (pada HTTP/1.1) yang terbagi menjadi:

- **Request**: baris pembuka berisi *method* (`GET`, `POST`, `HEAD`, `PUT`, `DELETE`), *path*, versi HTTP, diikuti *headers* (`Host`, `Accept`) dan opsional *body*.
- **Response**: baris status (`200 OK`, `304 Not Modified`, `404 Not Found`, `500 Internal Server Error`), *headers* (`Content-Type`, `Cache-Control`, `ETag`), dan *body*.

Perhatikan sifat **Safe** dan **Idempotent**: `GET` dan `HEAD` aman karena hanya membaca data, sementara `PUT` dan `DELETE` bersifat *idempotent*—mengirimnya berkali-kali menghasilkan kondisi akhir yang sama di server, berbeda dengan `POST` yang bisa membuat data ganda.

## Non-Persistent vs Persistent (Menghitung RTT)

Satu halaman web jarang hanya terdiri dari 1 file HTML; biasanya ia memuat puluhan file CSS, JavaScript, dan gambar.

- **Non-Persistent (HTTP/1.0)**: setiap 1 file membuka 1 koneksi TCP baru (1 RTT TCP handshake + 1 RTT HTTP = **2 RTT per objek**).
- **Persistent (HTTP/1.1)**: koneksi TCP dibuka sekali lalu dipakai ulang untuk semua objek berikutnya, menghemat banyak RTT handshake.

## Dari HTTP/1.1 ke HTTP/2 dan HTTP/3 (QUIC)

HTTP/1.1 masih punya **Head-of-Line (HOL) Blocking** di lapisan aplikasi karena file harus antre berurutan. **HTTP/2** menyelesaikannya dengan **Multiplexing**: banyak *stream* dikirim paralel di satu koneksi TCP. Namun HTTP/2 masih punya satu kelemahan: jika 1 paket TCP hilang, sistem operasi menahan **semua** stream di koneksi itu sampai paket yang hilang dikirim ulang (**TCP HOL Blocking**).

**HTTP/3** mengganti TCP dengan **QUIC** di atas UDP. Setiap *stream* berjalan independen: kalau Stream A kehilangan paket, Stream B dan C tetap langsung diproses oleh browser.

## Coba sendiri

Gunakan 4 tab di simulator di bawah: bedah pesan tiap *method*, geser jumlah objek dan RTT untuk melihat grafik penghematan koneksi Persistent, aktifkan skenario **Packet A Hilang** untuk melihat langsung keunggulan HTTP/3 dibanding HTTP/2, serta lihat contoh inspeksi header dengan `curl -I`.

/labs/http

## Hal yang disederhanakan

Model perhitungan RTT mengabaikan waktu pemrosesan server dan *TCP slow start* (pelebaran *congestion window*) yang pada file berukuran besar ikut memengaruhi total waktu unduh di jaringan nyata.', '/images/blog/http/cover.png', NULL, 'Panduan lengkap protokol HTTP: method dan status code, perbandingan RTT Non-Persistent vs Persistent, hingga evolusi HTTP/1.1, HTTP/2, dan HTTP/3 QUIC.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 4000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 4000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 4000, '[{"title": "RFC 9110: HTTP Semantics", "authors": "Fielding, R. dkk.", "year": "2022", "url": "https://www.rfc-editor.org/rfc/rfc9110"}, {"title": "RFC 9114: HTTP/3", "authors": "Bishop, M.", "year": "2022", "url": "https://www.rfc-editor.org/rfc/rfc9114"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'http-request-response-persistent-evolusi');

INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'http-request-response-persistent-evolusi' AND c."slug" IN ('jaringan-komputer')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");

INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'http-request-response-persistent-evolusi' AND t."slug" IN ('jaringan-komputer','http','quic')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id");

INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevhttp00000000000000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000
FROM "Post" p WHERE p."slug" = 'http-request-response-persistent-evolusi'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabwebcache0000000000000', 'web-cache-conditional-get-304', 'Web Cache dan Conditional GET: Menghemat Bandwidth dengan Status 304', 'Cara Proxy Cache melayani permintaan lewat Cache Hit, menangani Cache Miss, dan memvalidasi objek kedaluwarsa dengan If-Modified-Since serta ETag (304 vs 200 OK).', 'Bayangkan seribu mahasiswa di satu kampus mengunduh file PDF silabus yang sama pada jam yang sama. Tanpa mekanisme *caching*, seribu permintaan itu harus menyeberangi internet menuju Origin Server dan mengunduh file yang identik berulang kali. **Web Cache** (baik di browser maupun di *Proxy Cache* jaringan) hadir untuk memangkas beban dan latensi itu.

## Cache Hit vs Cache Miss

Saat browser meminta `/logo.png` lewat Proxy Cache, ada dua kemungkinan awal:

- **Cache Hit**: salinan ada di Proxy dan masa berlakunya (`Cache-Control: max-age`) masih aktif. Proxy langsung membalas `200 OK` dari penyimpanan lokal—**0 request ke Origin**.
- **Cache Miss**: objek belum ada di Proxy. Proxy meneruskan permintaan ke Origin, menerima `200 OK` beserta isi file penuh, menyimpannya di cache, lalu meneruskannya ke browser.

## Conditional GET: Validasi dengan `304 Not Modified`

Bagaimana jika salinan di cache sudah kedaluwarsa, tetapi file di Origin sebenarnya **belum berubah**? Mengunduh ulang file 5 MB hanya untuk memastikan isinya sama tentu pemborosan besar.

Solusinya adalah **Conditional GET**:

1. Saat menyimpan objek pertama kali, Origin menyertakan cap waktu `Last-Modified` atau sidik jari versi `ETag` (misalnya `"v12"`).
2. Ketika cache sudah melewati `max-age`, Proxy mengirim permintaan validasi dengan header `If-Modified-Since` atau `If-None-Match: "v12"`.
3. Jika file di server masih sama, Origin cukup membalas **`304 Not Modified`** **tanpa body sama sekali**. Jika file ternyata sudah diperbarui, Origin mengirim **`200 OK`** lengkap dengan isi terbaru dan `ETag` baru.

## Coba sendiri

Pilih empat skenario di simulator di bawah—**Cache Hit**, **Cache Miss**, **Conditional GET 304**, dan **Conditional GET 200**—lalu perhatikan metrik *Request ke Origin* dan *Payload Body Origin* pada setiap langkahnya.

/labs/web-cache

## Hal yang disederhanakan

Simulasi menampilkan satu layer *Proxy Cache* di antara Browser dan Origin. Di web modern, rantai *caching* bisa berlapis: *Browser Cache → Service Worker → CDN Edge → Origin Cache*.', '/images/blog/web-cache/cover.png', NULL, 'Simulasi interaktif Web Cache: perbedaan Cache Hit, Cache Miss, dan Conditional GET (304 Not Modified vs 200 OK).', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 5000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 5000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 5000, '[{"title": "RFC 9111: HTTP Caching", "authors": "Fielding, R. dkk.", "year": "2022", "url": "https://www.rfc-editor.org/rfc/rfc9111"}, {"title": "Computer Networking: A Top-Down Approach (bab 2, Web Caching)", "authors": "Kurose, J. F. dan Ross, K. W.", "year": "2021"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'web-cache-conditional-get-304');

INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'web-cache-conditional-get-304' AND c."slug" IN ('jaringan-komputer')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");

INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'web-cache-conditional-get-304' AND t."slug" IN ('jaringan-komputer','http','web-cache')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id");

INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevwebcache0000000000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000
FROM "Post" p WHERE p."slug" = 'web-cache-conditional-get-304'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabhttpcookies0000000000', 'http-cookies-stateless-session', 'HTTP Cookies: Bagaimana Web yang Stateless Bisa Mengingat Pengguna', 'Mengenal mekanisme Set-Cookie dan header Cookie, simulasi masa berlaku (Max-Age) dan pencabutan sesi di server, serta perlindungan HttpOnly, Secure, dan SameSite.', 'Salah satu sifat dasar HTTP adalah **stateless**: server memperlakukan setiap request seolah-olah datang dari orang asing yang baru pertama kali berkunjung. Sifat ini membuat arsitektur server mudah diskalakan, tetapi menimbulkan masalah praktis—bagaimana portal akademik atau toko *online* bisa mengingat bahwa kamu sudah login dan menaruh barang di keranjang?

Jawabannya adalah **HTTP Cookies** (RFC 6265).

## Siklus Set-Cookie dan Header Cookie

Mekanismenya bekerja lewat dua arah pertukaran header:

1. **Kunjungan Pertama (Login)**: Kamu mengirim username dan password. Setelah valid, server membuat ID sesi acak di database (misalnya `sid=8f92a1`), lalu membalas dengan header:
   `Set-Cookie: sid=8f92a1; Max-Age=604800; HttpOnly; Secure; SameSite=Lax`
2. **Kunjungan Berikutnya**: Browser menyimpan pasangan `sid=8f92a1` di *Cookie Jar* miliknya. Setiap kali kamu membuka halaman lain di domain yang sama, browser **otomatis** melampirkan header `Cookie: sid=8f92a1` sehingga server bisa mencocokkannya ke database sesi.

## Cookie Expired dan Atribut Keamanan

Sebuah sesi bisa berakhir karena dua hal: masa berlaku cookie di browser sudah lewat (**Expired** sesuai `Max-Age`/`Expires`), atau sesi tersebut sudah dihapus/dicabut di sisi database server (misalnya saat user klik *Logout*).

Untuk menjaga keamanan akun, pengembang wajib memasang tiga flag penting:
- **`HttpOnly`**: mencegah JavaScript membaca cookie lewat `document.cookie` (melindungi dari pencurian sesi via serangan XSS).
- **`Secure`**: memastikan cookie hanya dikirim lewat HTTPS terenkripsi.
- **`SameSite=Lax/Strict`**: membatasi pengiriman cookie lintas situs untuk mencegah serangan CSRF, sekaligus membatasi pelacakan iklan oleh **Third-Party Cookie**.

## Coba sendiri

Simulator di bawah memungkinkan kamu menjalankan animasi `Set-Cookie`, melihat pengiriman otomatis header `Cookie`, menggeser **slider hari ke-0 sampai 14** untuk menguji kondisi *Cookie Expired* vs pencabutan sesi di server, serta mencoba tombol blokir *Third-Party Cookie*.

/labs/http-cookies

## Hal yang disederhanakan

Pada aplikasi modern, selain *Session Cookie* yang merujuk ke database server, sering juga dipakai token bertanda tangan seperti JWT yang disimpan di cookie `HttpOnly`. Namun alur pertukaran header HTTP-nya tetap mengikuti pola `Set-Cookie` dan `Cookie` yang sama.', '/images/blog/http-cookies/cover.png', NULL, 'Penjelasan mudah HTTP Cookies: siklus Set-Cookie, pengiriman otomatis Cookie, simulasi Cookie Expired, dan privasi Third-Party Cookie.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 6000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 6000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 6000, '[{"title": "RFC 6265: HTTP State Management Mechanism", "authors": "Barth, A.", "year": "2011", "url": "https://www.rfc-editor.org/rfc/rfc6265"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'http-cookies-stateless-session');

INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'http-cookies-stateless-session' AND c."slug" IN ('jaringan-komputer')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");

INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'http-cookies-stateless-session' AND t."slug" IN ('jaringan-komputer','http','cookies')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id");

INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevhttpcookies0000000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000
FROM "Post" p WHERE p."slug" = 'http-cookies-stateless-session'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabsmtp00000000000000000', 'smtp-alur-pengiriman-email', 'SMTP: Alur Pengiriman Email, Envelope vs DATA, dan Kode 250/450/550', 'Perjalanan pesan email dari MUA ke Sender MTA, pencarian DNS MX, sesi TCP Port 25, perbedaan SMTP Envelope dan DATA, serta arti kode status sementara (4xx) dan permanen (5xx).', 'Saat kamu menekan tombol *Send* di aplikasi email, pesanmu tidak langsung melompat ke layar penerima. Ada protokol khusus bernama **SMTP (Simple Mail Transfer Protocol)** yang bertugas mendorong (*push*) surat dari pengirim ke server surat penerima melalui TCP Port `25` (antar server) atau Port `587` (pengiriman dari aplikasi klien).

## Alur Pengiriman & Peran DNS MX

Perjalanan email melibatkan empat aktor utama:

1. **MUA (Mail User Agent)**: aplikasi email milikmu (seperti Thunderbird, Gmail web, atau Outlook) yang menyerahkan email ke server pengirim lewat port `587`.
2. **Sender MTA (Mail Transfer Agent)**: server pengirim yang mencari tahu ke mana email harus dikirim dengan menanyakan **DNS MX Record** domain penerima.
3. **Receiver MTA**: server penerima yang membuka koneksi TCP Port `25` dan menyapa dengan kode **`220 Ready`**.

## Envelope vs Isi DATA (Headers & Body)

Salah satu hal penting di SMTP adalah perbedaan antara **Envelope** dan **Headers**:

- **Envelope** (`MAIL FROM:` dan `RCPT TO:`): berfungsi seperti alamat di luar amplop surat yang dibaca oleh kantor pos (MTA) untuk merutekan pengiriman.
- **DATA** (dimulai setelah server membalas **`354`**): berisi *header* email (`From:`, `To:`, `Subject:`, `MIME-Version:`), satu baris kosong, isi pesan, lalu ditutup dengan **satu baris berisi titik tunggal (`.`)** sebagai penanda akhir pesan.

## Memahami Kode Status 2xx, 4xx, dan 5xx

Saat pengiriman gagal, tindakan MTA sangat bergantung pada digit pertama kode status:
- **`250 OK`**: pesan diterima dan masuk antrean pengiriman.
- **`450` / `451` (4xx — Sementara)**: kotak surat sibuk atau terkena *greylisting*. Server pengirim **menyimpan pesan di antrean dan mencoba mengirim ulang nanti** (*retry*).
- **`550` / `554` (5xx — Permanen)**: alamat penerima tidak ada atau pesan ditolak filter spam. Server berhenti mencoba dan mengirim **Bounce Email** kembali ke pengirim.

## Coba sendiri

Di simulator berikut, putar alur pengiriman untuk skenario **250 OK**, **450 Retry**, dan **550 Bounce**, lalu coba ubah isi pengirim/penerima/subjek di tab **Anatomi DATA** untuk melihat perubahan transkrip SMTP-nya secara langsung.

/labs/smtp

## Hal yang disederhanakan

Di internet nyata, koneksi antar MTA hampir selalu dienkripsi menggunakan `STARTTLS`, dan server penerima juga memeriksa autentikasi pengirim lewat DNS record **SPF, DKIM, dan DMARC** untuk mencegah pemalsuan alamat (*spoofing*). Selain itu, SMTP hanya untuk *mengirim*; untuk *mengambil* email ke aplikasi klien digunakan IMAP atau POP3.', '/images/blog/smtp/cover.png', NULL, 'Cara kerja protokol SMTP dalam mengirim email: alur MUA ke MTA, DNS MX, anatomi perintah DATA, serta kode status 250, 450, dan 550.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 7000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 7000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 7000, '[{"title": "RFC 5321: Simple Mail Transfer Protocol", "authors": "Klensin, J.", "year": "2008", "url": "https://www.rfc-editor.org/rfc/rfc5321"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'smtp-alur-pengiriman-email');

INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'smtp-alur-pengiriman-email' AND c."slug" IN ('jaringan-komputer')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");

INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'smtp-alur-pengiriman-email' AND t."slug" IN ('jaringan-komputer','smtp','email')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id");

INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevsmtp00000000000000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000
FROM "Post" p WHERE p."slug" = 'smtp-alur-pengiriman-email'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabftp000000000000000000', 'ftp-dual-channel-active-passive', 'FTP Dual-Channel: Memahami Active (PORT) vs Passive (PASV) di Balik NAT', 'Mengapa FTP memisahkan Control Channel (Port 21) dan Data Channel, kenapa Active Mode sering gagal di balik firewall/NAT kampus, dan bagaimana Passive Mode menyelesaikannya.', 'Berbeda dengan HTTP yang mengirim perintah dan isi file di satu koneksi TCP yang sama, **FTP (File Transfer Protocol)** menggunakan arsitektur **Dual-Channel** yang memisahkan jalur perintah dan jalur transfer data. Konsep klasik ini sering memunculkan pertanyaan klasik di praktikum jaringan: *kenapa FTP kadang gagal transfer file saat mahasiswa memakai Wi-Fi kampus atau router rumah (NAT)?*

## Control Channel (Port 21) vs Data Channel

FTP membagi komunikasinya menjadi dua koneksi TCP terpisah:

- **Control Channel (TCP Port 21)**: tetap terbuka selama sesi berlangsung (*out-of-band*). Dipakai untuk login (`USER`, `PASS`), berpindah direktori, dan memberi perintah (`LIST`, `RETR`, `STOR`, `QUIT`).
- **Data Channel (TCP Port 20 atau Port Ephemeral)**: dibuka khusus setiap kali ada daftar file atau file yang ditransfer, lalu ditutup begitu selesai (`226 Transfer complete`).

## Active Mode (`PORT`) vs Passive Mode (`PASV`)

Masalah NAT muncul karena perbedaan siapa yang membuka koneksi **Data Channel**:

1. **Active Mode (`PORT`)**: Client membuka port lokal (misalnya `51001`) dan memberi tahu server lewat perintah `PORT`. Setelah itu, **Server yang berinisiatif melakukan `TCP SYN` dari Port 20 masuk ke Client:51001**. Jika client berada di balik NAT router atau firewall, koneksi masuk mendadak dari luar ini langsung **diblokir** sehingga muncul error `425 Can''t open data connection`.
2. **Passive Mode (`PASV`)**: Client meminta server membuka port sementara (misalnya `50000`) lewat balasan `227 Entering Passive Mode`. Lalu **Client sendiri yang membuka koneksi Data Channel keluar ke Server:50000**. Karena kedua koneksi (Port 21 dan Port 50000) sama-sama keluar dari arah client, NAT dan firewall mengizinkannya dengan lancar.

## Coba sendiri

Bandingkan **Passive Mode** dan **Active Mode** di simulator di bawah! Pada tab Active Mode, nyalakan/matikan toggle **NAT/Firewall Client** untuk melihat langsung di mana paket `SYN` dari server tertahan, lalu pelajari siklus 4 fase dan daftar perintah/kode FTP.

/labs/ftp

## Hal yang disederhanakan

FTP standar mengirim username, password, maupun isi file dalam bentuk teks polos (*plaintext*). Untuk transfer file yang aman di jaringan publik saat ini, gunakan **SFTP** (berjalan di atas SSH Port 22 dengan satu kanal terenkripsi) atau **FTPS** (FTP over TLS).', '/images/blog/ftp/cover.png', NULL, 'Penjelasan visual FTP Dual-Channel: perbedaan Active Mode (PORT) dan Passive Mode (PASV), kendala NAT/firewall, serta siklus 4 fase FTP.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 8000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 8000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 8000, '[{"title": "RFC 959: File Transfer Protocol (FTP)", "authors": "Postel, J. dan Reynolds, J.", "year": "1985", "url": "https://www.rfc-editor.org/rfc/rfc959"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'ftp-dual-channel-active-passive');

INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'ftp-dual-channel-active-passive' AND c."slug" IN ('jaringan-komputer')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");

INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'ftp-dual-channel-active-passive' AND t."slug" IN ('jaringan-komputer','ftp')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id");

INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevftp000000000000000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000
FROM "Post" p WHERE p."slug" = 'ftp-dual-channel-active-passive'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");
