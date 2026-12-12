Setiap kali kamu mengetik alamat situs di browser, sebaris teks pendek itu langsung memicu serangkaian proses di jaringan: pemecahan komponen alamat, pencarian alamat IP di DNS, hingga pembuatan paket HTTP Request. Di kelas Jaringan Komputer, banyak mahasiswa memakai istilah **URI**, **URL**, dan **URN** secara bergantian seolah ketiganya sama persis—padahal masing-masing punya peran berbeda.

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

Parser di simulator memakai Web `URL` API bawaan browser dan hanya memproses teks secara lokal tanpa mengirim permintaan jaringan ke domain mana pun. Pada browser nyata, proses resolusi alamat juga melibatkan cache HSTS, cache DNS sistem operasi, serta koneksi paralel untuk mengambil CSS, gambar, dan skrip tambahan setelah HTML diterima.
