Saat kamu menekan tombol *Send* di aplikasi email, pesanmu tidak langsung melompat ke layar penerima. Ada protokol khusus bernama **SMTP (Simple Mail Transfer Protocol)** yang bertugas mendorong (*push*) surat dari pengirim ke server surat penerima melalui TCP Port `25` (antar server) atau Port `587` (pengiriman dari aplikasi klien).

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

Di internet nyata, koneksi antar MTA hampir selalu dienkripsi menggunakan `STARTTLS`, dan server penerima juga memeriksa autentikasi pengirim lewat DNS record **SPF, DKIM, dan DMARC** untuk mencegah pemalsuan alamat (*spoofing*). Selain itu, SMTP hanya untuk *mengirim*; untuk *mengambil* email ke aplikasi klien digunakan IMAP atau POP3.
