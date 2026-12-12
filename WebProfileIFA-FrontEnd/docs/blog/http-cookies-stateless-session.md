Salah satu sifat dasar HTTP adalah **stateless**: server memperlakukan setiap request seolah-olah datang dari orang asing yang baru pertama kali berkunjung. Sifat ini membuat arsitektur server mudah diskalakan, tetapi menimbulkan masalah praktis—bagaimana portal akademik atau toko *online* bisa mengingat bahwa kamu sudah login dan menaruh barang di keranjang?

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

Pada aplikasi modern, selain *Session Cookie* yang merujuk ke database server, sering juga dipakai token bertanda tangan seperti JWT yang disimpan di cookie `HttpOnly`. Namun alur pertukaran header HTTP-nya tetap mengikuti pola `Set-Cookie` dan `Cookie` yang sama.
