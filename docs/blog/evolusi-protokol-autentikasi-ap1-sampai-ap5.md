Ketika Alice menghubungi Bob lewat jaringan, bagaimana Bob bisa yakin bahwa di ujung kabel sana benar-benar Alice dan bukan Trudy yang menyamar? Di buku Kurose & Ross, masalah autentikasi ini tidak langsung dijawab dengan protokol yang rumit. Justru kita diajak merancang protokol dari versi paling polos (`ap1.0`), lalu melihat sendiri bagaimana tiap versi dijebol Trudy sampai lahir `ap5.0`.

Cara belajar seperti ini jauh lebih nempel di kepala, karena setiap komponen tambahan — password, enkripsi, nonce, sampai sertifikat CA — muncul sebagai jawaban atas lubang keamanan yang nyata.

## ap1.0 dan ap2.0: Klaim Nama dan Alamat IP

Pada **ap1.0**, Alice cukup mengirim pesan `"Saya Alice"`. Bob langsung percaya tanpa bukti apa pun. Trudy tentu tinggal mengirim kalimat yang sama (*impersonation*), dan Bob tidak punya cara untuk membedakannya.

Naik ke **ap2.0**, Bob mulai mengecek apakah alamat IP sumber pada header paket cocok dengan daftar IP milik Alice (misalnya `192.0.2.10`). Ini sedikit lebih baik sebagai filter awal, tetapi alamat IP bukan bukti identitas kriptografis. Penyerang bisa memalsukan alamat IP sumber (*IP spoofing*), meski di jaringan TCP nyata spoofing sepihak belum otomatis membuat penyerang bisa menyelesaikan *three-way handshake*.

## ap3.0 dan ap3.1: Password Polos sampai Password Terenkripsi

Pada **ap3.0**, Alice mengirim password-nya (`Kelas123!`) langsung ke Bob. Karena melintas di kanal terbuka tanpa enkripsi, ada dua serangan sekaligus yang bisa dilakukan Trudy: membaca password untuk login baru (*credential theft*), atau sekadar merekam paket login tersebut lalu mengirimkannya ulang nanti (*replay attack*).

Di sinilah jebakan yang paling sering menjerat mahasiswa saat diskusi kelas. Pada **ap3.1**, password `Kelas123!` **dienkripsi** dulu dengan kunci rahasia bersama `K` menjadi paket terenkripsi `P` (lengkap dengan IV, ciphertext, dan tag AES-GCM). Trudy tidak bisa membaca password maupun mengetahui kunci `K`.

Apakah sudah aman? **Ternyata belum.**

Trudy tidak perlu mendekripsi paket `P`. Ia cukup menyalin seluruh byte paket `P` saat Alice login di Sesi 1. Begitu sesi selesai, Trudy mengirim ulang salinan paket `P` yang sama persis ke Bob pada Sesi 2. Ketika Bob mengecek tag dan mendekripsi `P`, hasilnya tetap valid dan plaintext-nya tetap `Kelas123!`. Karena tidak ada uji kesegaran pesan, Bob keliru menerima Trudy sebagai Alice.

## ap4.0: Tantangan Sekali Pakai (Nonce)

Pelajaran dari `ap3.1` sangat jelas: bukti autentikasi tidak boleh bisa dipakai ulang di sesi lain. Pada **ap4.0**, Bob membalik alurnya dengan mekanisme **challenge-response**:

1. Alice menyatakan identitasnya (`"Saya Alice"`).
2. Bob membuat angka acak sekali pakai (**nonce**), misalnya `5821` untuk Sesi 1, lalu menyimpannya sebagai `activeNonce`. Nonce ini bukan rahasia dan boleh terlihat di jaringan.
3. Alice mengenkripsi nonce `5821` dengan kunci rahasia bersama `K` (pada simulator, memakai AES-128-GCM menghasilkan paket `R1`).
4. Bob memverifikasi tag `R1`, mendekripsinya menjadi `5821`, lalu membandingkannya dengan `activeNonce`. Cocok — login diterima dan nonce `5821` langsung ditandai habis pakai.

Sekarang lihat apa yang terjadi ketika Trudy mencoba *replay* di Sesi 2. Bob memberikan tantangan baru, yaitu `9364`. Trudy yang tidak punya kunci `K` hanya bisa memutar ulang paket lama `R1`. Secara kriptografis, tag AES-GCM pada `R1` masih valid karena paket tidak diubah, tetapi hasil dekripsinya tetap `5821`. Karena `5821 ≠ 9364`, Bob langsung menolak.

## ap5.0: Pindah ke Kunci Publik dan Celah Pemalsuan Kunci

Di **ap4.0**, Alice dan Bob harus sudah punya kunci simetris bersama sejak awal. Pada **ap5.0**, kita beralih ke kriptografi kunci publik: Bob mengirim nonce, lalu Alice menandatangani nonce tersebut menggunakan **private key** miliknya dan mengirim tanda tangan beserta kunci publiknya.

Masalah selesai? Belum juga.

Bayangkan Trudy mengaku sebagai Alice, menerima nonce `9364`, lalu menandatanganinya dengan **private key milik Trudy sendiri** dan melampirkan **public key Trudy** sambil mengklaim bahwa itu milik Alice. Kalau Bob hanya menjalankan verifikasi matematika `Verify(pubKey, sig, nonce)`, hasilnya **VALID**! Tanda tangan yang sah secara matematis hanya membuktikan bahwa pengirim memegang private key pasangan dari public key tersebut — **bukan** bahwa public key itu benar-benar milik Alice.

Hal serupa juga memicu serangan **MITM pada pesan terenkripsi**: saat Alice meminta public key Bob, Trudy mencegatnya dan menukar kunci Bob dengan kunci Trudy, sehingga ia bisa membuka pesan `RAPAT JAM 10`, mengubahnya menjadi `RAPAT JAM 12`, lalu mengenkripsi ulang dengan kunci Bob asli.

Solusi akhirnya ada di skenario keempat `ap5.0`: **sertifikat dari CA tepercaya**. Sebelum mengecek tanda tangan nonce, Bob wajib memvalidasi sertifikat untuk memastikan `subject`-nya benar-benar `Alice` (bukan `Trudy`) dan ditandatangani CA yang dipercaya.

## Coba sendiri

Di simulator berikut, jalankan setiap protokol dari `ap1.0` sampai `ap5.0` beserta seluruh skenario serangannya. Khusus pada `ap4.0` dan `ap5.0`, diagramnya dipisah per sesi (Sesi 1 Alice dan Sesi 2 Trudy) dengan panel penjelasan langkah aktif di sebelah kanan supaya tidak ada lompatan logika. Di akhir, buka tab **Ringkasan** untuk melihat tabel perbandingan dan mengerjakan 8 soal kuis.

/labs/protokol-autentikasi

## Hal yang disederhanakan

Contoh nilai nonce (`5821`, `9364`), kunci demo AES-128-GCM, dan signature ECDSA P-256 pada simulator dihitung sebelumnya sebagai bahan pembelajaran. Pada sistem produksi seperti TLS atau SSH, tantangan memakai nilai acak berentropi tinggi (minimal 128–256 bit), terikat ke konteks seluruh *handshake transcript*, dan memakai rantai verifikasi sertifikat X.509 penuh.
