// Error/status messages produced by the backend and BFF routes. They arrive as
// finished Indonesian sentences and are translated by exact match or, for
// messages with runtime values, by their {slot} pattern.
export const MESSAGES: Record<string, string> = {
  'Email mahasiswa harus mengandung NIM ({nim}) dan diakhiri "@student.itera.ac.id".':
    'The student email must contain the student ID ({nim}) and end with "@student.itera.ac.id".',
  "Email tidak ditemukan pada sesi login.": "No email found in the login session.",
  "Bimbingan kamu sudah selesai, jadi akses ke sistem ini sudah ditutup.":
    "Your supervision is complete, so access to this system has been closed.",
  "Bimbingan mahasiswa ini sudah selesai, jadi kelonggaran tidak bisa diberikan.":
    "This student's supervision is complete, so an extension can't be granted.",
  "NIM wajib diisi.": "The student ID (NIM) is required.",
  "Mahasiswa dengan NIM tersebut tidak ditemukan.": "No student found with that NIM.",
  "Mahasiswa hanya bisa ditambahkan ke jadwal Bimbingan.":
    "Students can only be added to supervision sessions.",
  "Tidak bisa menambahkan mahasiswa ke tanggal yang sudah lewat.":
    "A student can't be added to a date that has already passed.",
  "Tanggal ini bukan jadwal sesi bimbingan tersebut.":
    "This date isn't one of that session's dates.",
  "Bimbingan mahasiswa ini sudah selesai, jadi tidak bisa ditambahkan ke jadwal.":
    "This student's supervision is complete, so they can't be added to a session.",
  "Hanya jadwal bimbingan yang bisa dibatalkan dari sini.":
    "Only supervision sessions can be cancelled from here.",
  "Jadwal ini sudah dibatalkan, jadi tidak perlu dibatalkan lagi.":
    "This session is already cancelled, so it doesn't need cancelling again.",
  "Sesi ini dibatalkan oleh dosen, jadi tidak perlu kelonggaran.":
    "This session was cancelled by the lecturer, so no extension is needed.",
  "Booking ini tidak dibatalkan otomatis, jadi tidak perlu kelonggaran.":
    "This booking wasn't cancelled automatically, so no extension is needed.",
  "Kelonggaran untuk tanggal ini sudah pernah diberikan dan tidak bisa diberikan lagi.":
    "An extension for this date has already been granted and can't be granted again.",
  "Riwayat untuk tanggal ini sudah tercatat, tidak perlu kelonggaran.":
    "History for this date is already recorded, so no extension is needed.",
  "Mahasiswa ini belum mengajukan cek plagiarisme (Turnitin), jadi belum bisa ditandai selesai.":
    "This student hasn't submitted a plagiarism (Turnitin) check, so they can't be marked complete yet.",
  'Permintaan pendaftaran "{id}" tidak ditemukan': 'Registration request "{id}" not found',
  "Permintaan ini sudah diproses sebelumnya.": "This request has already been processed.",
  "File Excel tidak valid atau rusak: {detail}": "The Excel file is invalid or corrupted: {detail}",
  "File Excel tidak memiliki sheet data.": "The Excel file has no data sheet.",
  'Kolom "NIM" tidak ditemukan. Gunakan template yang disediakan.':
    'The "NIM" column wasn\'t found. Use the provided template.',
  "Batas waktu 24 jam untuk melengkapi riwayat pada tanggal ini sudah lewat, jadi tanggal ini dianggap tidak ada bimbingan.":
    "The 24-hour deadline to complete the history for this date has passed, so this date counts as no supervision session.",
  "Jadwal bimbingan pada tanggal ini sudah otomatis dibatalkan karena riwayat tidak diisi tepat waktu (maksimal 24 jam sebelum jadwal).":
    "The supervision slot on this date was cancelled automatically because the history wasn't filled in on time (at most 24 hours before the session).",
  "Tanggal ini belum terdaftar sebagai jadwal bimbingan. Daftar jadwal bimbingan terlebih dahulu di halaman Jadwal Bimbingan.":
    "This date isn't booked as a supervision slot yet. Book a supervision slot first on the Supervision Schedule page.",
  "Batas waktu 24 jam untuk melengkapi riwayat terlambat ini sudah lewat, jadi tidak bisa diubah lagi.":
    "The 24-hour deadline to complete this late history has passed, so it can't be changed anymore.",
  "Sudah ada progress yang tercatat untuk tanggal ini. Edit entri yang sudah ada.":
    "Progress is already recorded for this date. Edit the existing entry.",
  "Progress ini sudah diberi catatan dosen dan tidak bisa diubah atau dihapus lagi.":
    "This progress already has a supervisor note and can't be changed or deleted anymore.",
  "Tanggal riwayat terlambat tidak bisa diubah.":
    "The date of a late history entry can't be changed.",
  "Sudah ada progress yang tercatat untuk tanggal ini. Pilih tanggal lain.":
    "Progress is already recorded for this date. Choose another date.",
  "Tipe file tidak didukung. Gunakan PDF atau DOCX.": "Unsupported file type. Use PDF or DOCX.",
  "Dokumen ini sudah tercatat sebagai bagian dari riwayat bimbingan dan tidak bisa dihapus lagi.":
    "This document is already part of the supervision history and can't be deleted anymore.",
  "Tanggal ini sedang dibatalkan": "This date is being cancelled",
  "Kuota sudah penuh": "The quota is full",
  // Hybrid Bimbingan (Sync Luring + Async seats).
  "Kuota Sync Luring sudah penuh": "The In-person Sync quota is full",
  "Kuota Async sudah penuh": "The Async quota is full",
  "Mode bimbingan hanya bisa dipilih untuk sesi Hybrid.":
    "A supervision mode can only be chosen for Hybrid sessions.",
  "Pilih mode bimbingan: Sync Luring atau Async.":
    "Choose a supervision mode: In-person Sync or Async.",
  "Mode bimbingan hanya bisa diganti sebelum sesi dimulai.":
    "The supervision mode can only be changed before the session starts.",
  "Kamu sudah memakai mode ini.": "You're already using this mode.",
  "Sesi yang sudah dibatalkan tidak bisa diganti modenya.":
    "The mode of a cancelled session can't be changed.",
  "Mode bimbingan baru saja berubah. Muat ulang halaman.":
    "The supervision mode just changed. Reload the page.",
  "Login dulu dengan Gmail untuk mengganti mode bimbingan.":
    "Log in with Gmail first to change the supervision mode.",
  "Mahasiswa ini sudah terdaftar pada tanggal ini": "This student is already booked on this date",
  "Email kamu belum terdaftar sebagai mahasiswa bimbingan. Hubungi dosen pembimbing untuk didaftarkan terlebih dahulu.":
    "Your email isn't registered as a supervisee. Ask your supervisor to register you first.",
  "Tidak bisa mendaftar untuk tanggal yang sudah lewat.":
    "You can't book a date that has already passed.",
  "Pendaftaran mandiri hanya tersedia untuk jadwal Bimbingan.":
    "Self-booking is only available for Supervision slots.",
  "Kuota bimbingan untuk tanggal ini belum diatur dosen pembimbing. Coba lagi nanti atau konfirmasi langsung via WhatsApp.":
    "Your supervisor hasn't set the supervision quota for this date. Try again later or confirm directly via WhatsApp.",
  "Jadwal bimbingan pada tanggal ini sudah otomatis dibatalkan karena riwayat tidak diisi tepat waktu. Pilih tanggal lain.":
    "The supervision slot on this date was cancelled automatically because the history wasn't filled in on time. Choose another date.",
  "Maksimal {limit} kali pemilihan jadwal bimbingan dalam 1 minggu yang sama.":
    "At most {limit} supervision slot selections in the same week.",
  "Email kamu belum terdaftar sebagai mahasiswa bimbingan.":
    "Your email isn't registered as a supervisee.",
  "Jadwal ini sudah otomatis dibatalkan dan tidak perlu dibatalkan lagi.":
    "This slot was already cancelled automatically and doesn't need cancelling.",
  "Tidak bisa membatalkan jadwal yang progressnya sudah dicatat.":
    "You can't cancel a slot whose progress has already been recorded.",
  "Pengajuan cek plagiarisme kamu sudah disetujui dosen. Hubungi dosen pembimbing jika perlu perubahan.":
    "Your plagiarism check submission has been approved by your supervisor. Contact your supervisor if changes are needed.",
  "Dokumen BAP Sidang Akhir wajib diunggah.": "The Final Defence BAP document must be uploaded.",
  "Dokumen BAP harus berupa PDF.": "The BAP document must be a PDF.",
  "Pengajuan cek plagiarisme tidak ditemukan.": "Plagiarism check submission not found.",
  'Pengajuan cek plagiarisme "{id}" tidak ditemukan':
    'Plagiarism check submission "{id}" not found',
  "Tipe file tidak didukung. Gunakan PNG, JPG, atau WEBP.":
    "Unsupported file type. Use PNG, JPG, or WEBP.",
  "Akun ini belum terdaftar sebagai mahasiswa bimbingan.":
    "This account isn't registered as a supervisee.",
  "Tidak ada perubahan.": "No changes.",
  "Permintaan tidak ditemukan atau sudah selesai.": "Request not found or already completed.",
  "Sesi tidak ditemukan.": "Session not found.",
  "Sesi tidak valid. Silakan login ulang.": "Invalid session. Please log in again.",
  "Metode verifikasi ini tidak aktif.": "This verification method isn't active.",
  "Verifikasi ulang diperlukan untuk mengubah pengaturan ini.":
    "Re-verification is required to change this setting.",
  "MFA tidak tersedia untuk akun pemilik situs.":
    "MFA isn't available for the site owner's account.",
  "Permintaan verifikasi kedaluwarsa. Coba lagi.": "The verification request expired. Try again.",
  "Gagal mengirim kode. Coba lagi beberapa saat lagi.":
    "Couldn't send the code. Try again in a moment.",
  "Kode tidak valid atau sudah kedaluwarsa. Kirim ulang kode.":
    "The code is invalid or has expired. Resend the code.",
  "Passkey tidak dikenali.": "Passkey not recognised.",
  "Verifikasi passkey gagal.": "Passkey verification failed.",
  "Jumlah passkey sudah mencapai batas.": "The passkey limit has been reached.",
  "Pendaftaran passkey gagal diverifikasi.": "Passkey registration couldn't be verified.",
  "Passkey ini sudah terdaftar.": "This passkey is already registered.",
  "Ini passkey terakhir. Pilih metode lain atau nonaktifkan MFA dulu.":
    "This is the last passkey. Choose another method or turn MFA off first.",
  "Passkey tidak ditemukan.": "Passkey not found.",
  "Layanan akun belum dikonfigurasi.": "The account service isn't configured.",
  "Booking tidak ditemukan.": "Booking not found.",
  "Belum login.": "Not logged in.",
  "Login dulu dengan Google untuk berkomentar.": "Log in with Google first to comment.",
  "postId dan content wajib diisi.": "postId and content are required.",
  "Login dulu dengan Gmail.": "Log in with Gmail first.",
  "Login dulu dengan Gmail untuk mengirim laporan.": "Log in with Gmail first to send a report.",
  "Login dulu dengan Gmail untuk mengajukan cek plagiarisme.":
    "Log in with Gmail first to submit a plagiarism check.",
  "Login dulu dengan Google untuk menyukai post ini.":
    "Log in with Google first to like this post.",
  "Login dulu dengan Gmail untuk daftar bimbingan.": "Log in with Gmail first to book supervision.",
  "Tanggal tidak valid.": "Invalid date.",
  "Login dulu dengan Gmail untuk membatalkan jadwal.": "Log in with Gmail first to cancel a slot.",
  "Login dulu dengan Gmail untuk menghapus dokumen.":
    "Log in with Gmail first to delete a document.",
  "Login dulu dengan Gmail untuk menambah dokumen TA.":
    "Log in with Gmail first to add a thesis document.",
  "Data tidak valid.": "Invalid data.",
  "Login dulu dengan Gmail untuk mengubah profil.":
    "Log in with Gmail first to change your profile.",
  "Login dulu dengan Gmail untuk mengubah progress bimbingan.":
    "Log in with Gmail first to edit supervision progress.",
  "Login dulu dengan Gmail untuk menghapus progress bimbingan.":
    "Log in with Gmail first to delete supervision progress.",
  "Login dulu dengan Gmail untuk mencatat progress bimbingan.":
    "Log in with Gmail first to record supervision progress.",
  "Login dulu dengan Gmail untuk mengajukan pendaftaran.":
    "Log in with Gmail first to submit a registration.",
  "Tidak bisa terhubung ke server.": "Couldn't connect to the server.",
  "Bimbingan mahasiswa ini sudah selesai, jadi riwayatnya tidak bisa dibuka untuk diedit.":
    "This student's supervision is finished, so their history can't be reopened for editing.",
  "Riwayat ini milik sesi yang dibatalkan dosen, jadi tidak bisa dibuka untuk diedit.":
    "This entry belongs to a session the supervisor cancelled, so it can't be reopened for editing.",
  "Sesi bimbingan ini belum berakhir, jadi riwayatnya belum bisa dibuka ulang. Coba lagi setelah sesi selesai.":
    "This supervision session hasn't ended yet, so its history can't be reopened. Try again after the session.",
  "Waktu 24 jam untuk mengedit riwayat yang dibuka dosen sudah habis, jadi riwayat ini terkunci lagi.":
    "The 24 hours your supervisor gave you to edit this entry are over, so it is locked again.",
  "Tanggal riwayat yang dibuka dosen untuk diedit tidak bisa diubah.":
    "The date of an entry your supervisor reopened can't be changed.",
  "Riwayat ini sedang dibuka dosen untuk diedit langsung, jadi ubah saja riwayatnya tanpa mengajukan revisi.":
    "Your supervisor has opened this entry for direct editing, so just edit it; no revision request is needed.",
  "Tanggal akhir harus setelah tanggal awal.": "The end date must be after the start date.",
  "Rentang tanggal maksimal {days} hari.": "The date range can be at most {days} days.",
  "Sesi bimbingan manual tidak bisa dipesan; dosen menambahkan mahasiswanya langsung.":
    "A manual supervision session can't be booked; the supervisor adds its students directly.",
  "Sesi bimbingan manual tidak bisa diubah dari halaman Jadwal.":
    "A manual supervision session can't be edited from the Schedule page.",
  "Pilih minimal satu mahasiswa.": "Choose at least one student.",
  "Mahasiswa dengan NIM {nim} tidak ditemukan.": "No student with ID {nim} was found.",
  "Bimbingan {name} sudah selesai, jadi tidak bisa ditambahkan ke jadwal.":
    "{name}'s supervision is finished, so they can't be added to the schedule.",
  "{name} sudah terdaftar pada sesi bimbingan tanggal ini.":
    "{name} is already on a supervision session on this date.",
  "Jam mulai tidak valid (format HH:MM).": "Invalid start time (format HH:MM).",
  "Jam selesai tidak valid (format HH:MM).": "Invalid end time (format HH:MM).",
  "Maksimal {count} mahasiswa per sesi manual.": "At most {count} students per manual session.",
  "Pendaftaran jadwal bimbingan kamu sedang diblokir sementara karena jadwal sebelumnya dibatalkan otomatis. Lihat keterangan di halaman Jadwal Bimbingan.":
    "Your supervision booking is temporarily blocked because a previous slot was cancelled automatically. See the notice on the Supervision Schedule page.",
  "Pendaftaran jadwal bimbingan kamu diblokir karena dua jadwal berturut-turut dibatalkan otomatis. Hubungi dosen pembimbing untuk membuka blokir.":
    "Your supervision booking is blocked because two slots in a row were cancelled automatically. Contact your supervisor to lift the block.",
  "Pendaftaran jadwal ini sudah ditutup karena Riwayat Bimbingan wajib diisi paling lambat 24 jam sebelum jadwal dimulai. Pilih jadwal lain.":
    "Booking for this slot is closed because the Supervision History must be filled in at least 24 hours before the session starts. Pick another slot.",
  "Mahasiswa ini sedang tidak diblokir.": "This student is not blocked.",
};
