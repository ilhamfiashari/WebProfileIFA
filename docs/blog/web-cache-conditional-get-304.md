Bayangkan seribu mahasiswa di satu kampus mengunduh file PDF silabus yang sama pada jam yang sama. Tanpa mekanisme *caching*, seribu permintaan itu harus menyeberangi internet menuju Origin Server dan mengunduh file yang identik berulang kali. **Web Cache** (baik di browser maupun di *Proxy Cache* jaringan) hadir untuk memangkas beban dan latensi itu.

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

Simulasi menampilkan satu layer *Proxy Cache* di antara Browser dan Origin. Di web modern, rantai *caching* bisa berlapis: *Browser Cache → Service Worker → CDN Edge → Origin Cache*.
