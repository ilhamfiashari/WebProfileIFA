Manusia jauh lebih mudah mengingat nama seperti `ilhamfirmanashari.my.id` daripada deretan angka IP seperti `203.0.113.10`. Namun router di internet hanya mengerti alamat IP untuk meneruskan paket. Di sinilah **DNS (Domain Name System)** bekerja sebagai buku telepon terdistribusi internet.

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

Simulasi memakai blok IP dokumentasi RFC 5737 (`192.0.2.x`, `203.0.113.x`) dan `2001:db8::/32` secara lokal tanpa mengirim paket UDP/53 ke jaringan luar. Di jaringan produksi, DNS modern juga mendukung enkripsi transport seperti **DoH (DNS over HTTPS)** dan **DoT (DNS over TLS)** agar query tidak mudah disadap di jalur ISP.
