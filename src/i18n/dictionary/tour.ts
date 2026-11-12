// Guided tour ("?" help button) shown on every student-dashboard page.
export const TOUR: Record<string, string> = {
  "Panduan halaman ini": "Guide for this page",
  "{{current}} dari {{total}}": "{{current}} of {{total}}",
  Lanjut: "Next",
  Lewati: "Skip",
  Selesai: "Done",
  "Tutup panduan": "Close guide",

  // --- dashboard home ---
  "Ringkasan status kamu": "Your status at a glance",
  "Kartu-kartu ini merangkum status setiap bagian Tugas Akhir kamu. Klik salah satu untuk langsung masuk ke halamannya.":
    "These cards summarize the status of every part of your thesis. Click one to jump straight to its page.",
  "Jadwal bimbingan berikutnya": "Your next supervision session",
  "Sesi bimbingan terdekat yang sudah kamu booking tampil di sini, lengkap dengan opsi untuk mengunggah dokumen atau membatalkan.":
    "Your nearest booked session shows up here, with options to upload a document or cancel it.",
  Pengumuman: "Announcements",
  "Info penting dari dosen pembimbing atau admin muncul di sini — yang ditandai merah artinya mendesak.":
    "Important updates from your supervisor or admin show up here — ones marked red are urgent.",
  "Belum paham alurnya?": "Not sure how this all works yet?",
  "Klik banner ini kapan saja untuk membaca panduan lengkap mekanisme bimbingan dari awal sampai sidang.":
    "Click this banner any time to read the full guide to the supervision process, from start to defense.",
  "Kalender dosen pembimbing": "Your supervisor's calendar",
  "Lihat jadwal lengkap dosen pembimbing kamu di sini, termasuk slot yang sudah kamu booking dan tanggal progress yang sudah tercatat.":
    "See your supervisor's full schedule here, including the slots you've booked and the dates you've logged progress.",

  // --- jadwal bimbingan ---
  "Dua tampilan jadwal": "Two schedule views",
  '"Jadwal Tersedia" menampilkan slot yang bisa kamu booking, sementara "Jadwal Saya" menampilkan jadwal yang sudah kamu pilih.':
    '"Jadwal Tersedia" shows slots you can book, while "Jadwal Saya" shows the ones you\'ve already picked.',
  "Filter lokasi": "Location filter",
  "Persempit daftar jadwal ke ruangan atau media (daring/luring) tertentu.":
    "Narrow the schedule list down to a specific room or medium (online/in-person).",
  "Daftar slot tersedia": "Available slots",
  "Cek kuota dan status tiap slot di sini, lalu pilih lewat tombol di kolom Aksi untuk booking jadwal bimbingan.":
    "Check each slot's quota and status here, then book it via the button in the Aksi column.",
  "Jadwal Anda": "Your schedule",
  "Jadwal terdekat yang sudah kamu booking selalu tampil di sini, lengkap dengan opsi membatalkan.":
    "Your nearest booked slot always shows up here, with an option to cancel it.",
  "Arti warna status": "What the status colors mean",
  "Panduan warna ini membantu kamu membaca status tiap slot: Tersedia, Hampir Penuh, Penuh, Terdaftar, atau Tidak Bisa Dipilih.":
    "This color guide helps you read each slot's status: Available, Almost Full, Full, Registered, or Not Selectable.",

  // --- riwayat bimbingan ---
  "Batas waktu pengisian": "The fill-in deadline",
  "Ingat aturan 24 jam ini — lewat batas waktu, jadwal otomatis dibatalkan dan tidak bisa diisi lagi.":
    "Remember this 24-hour rule — past the deadline, the booking is cancelled automatically and can no longer be filled in.",
  "Catat progress baru": "Log new progress",
  "Setelah bimbingan selesai, catat progres dan unggah dokumennya di sini — ini yang nanti masuk ke riwayat dan progress TA kamu.":
    "After a session ends, log its progress and upload the document here — this is what feeds your history and thesis progress.",
  "Ajukan Logbook": "Submit logbook",
  "Kalau sesi yang sudah tercatat sudah cukup, ajukan sebagai logbook resmi untuk direview dosen pembimbing.":
    "Once you've logged enough sessions, submit them as an official logbook for your supervisor to review.",
  "Daftar riwayat bimbingan": "Supervision history list",
  "Semua sesi yang pernah kamu catat tampil di sini, lengkap dengan status dan catatan dari dosen.":
    "Every session you've ever logged shows up here, with its status and your supervisor's notes.",
  "Ringkasan Progress": "Progress summary",
  "Persentase ini dihitung otomatis dari riwayat bimbingan dan dokumen yang sudah kamu kumpulkan.":
    "This percentage is calculated automatically from your supervision history and the documents you've submitted.",

  // --- logbook bimbingan ---
  "Alur logbook": "The logbook flow",
  "4 tahap logbook: catatan bimbingan terkumpul, kamu ajukan ke dosen, dosen me-review, lalu PDF-nya terbit.":
    "4 logbook stages: sessions get logged, you submit to your supervisor, they review it, then the PDF is issued.",
  "Semua syarat di sini harus bertanda centang sebelum kamu bisa mengajukan logbook.":
    "Every requirement here needs a checkmark before you can submit the logbook.",
  "Setelah semua syarat terpenuhi, ajukan logbook dari sini. Logbook yang sudah diajukan tidak bisa diedit sampai selesai direview.":
    "Once every requirement is met, submit the logbook from here. A submitted logbook can't be edited until the review is done.",
  "Kalau sudah memenuhi syarat, buat surat persetujuan proposal atau sidang akhir langsung dari sini.":
    "Once you're eligible, generate your proposal or final-defense approval letter straight from here.",
  "Semua pengajuan logbook yang pernah kamu kirim tercatat di sini, termasuk link unduh PDF setelah disetujui.":
    "Every logbook submission you've ever sent is recorded here, including the PDF download link once approved.",

  // --- dokumen tugas akhir ---
  "Unggah dokumen baru": "Upload a new document",
  "Tambahkan dokumen TA baru lewat link Google Drive, lalu pilih kategori bab yang sesuai.":
    "Add a new thesis document via a Google Drive link, then pick the matching chapter category.",
  "Daftar dan riwayat dokumen": "Document list and history",
  "Filter dokumen per bab di sini, lalu klik salah satu baris untuk melihat detail dan riwayat revisinya di panel sebelah.":
    "Filter documents by chapter here, then click a row to see its detail and revision history in the side panel.",
  "Surat persetujuan proposal atau sidang yang sudah terbit bisa diunduh sebagai PDF dari sini.":
    "Any issued proposal or defense approval letter can be downloaded as a PDF from here.",
  "Baca dulu ketentuan ini sebelum mengunggah, supaya dokumen tidak perlu diajukan ulang.":
    "Read these rules before uploading, so your document doesn't need to be resubmitted.",

  // --- dokumen bap ---
  "Daftar Dokumen BAP": "The BAP document list",
  "Cari, filter berdasarkan status, atau ubah tampilan daftar-grid, lalu unduh dokumen BAP mana pun dari sini.":
    "Search, filter by status, or switch between list and grid view, then download any BAP document from here.",
  "Dokumen BAP dibuat otomatis setiap kali kamu mengajukan cek plagiarisme — bukan sesuatu yang diunggah terpisah.":
    "A BAP document is generated automatically every time you submit a plagiarism check — it's not something you upload separately.",

  // --- cek plagiarisme ---
  "Tempel link folder Google Drive TA kamu di sini untuk mengajukan atau memperbarui pengecekan Turnitin.":
    "Paste your thesis Google Drive folder link here to submit or update your Turnitin check.",
  "Semua pengajuan sebelumnya tercatat di sini, lengkap dengan nilai similarity dan status reviewnya.":
    "Every past submission is recorded here, with its similarity score and review status.",
  "Pastikan dulu syarat-syarat ini terpenuhi sebelum mengajukan pengecekan.":
    "Make sure these requirements are met before submitting your check.",
  "Ini batas similarity yang direkomendasikan — kalau hasil Turnitin kamu di atas ini, kemungkinan akan diminta revisi.":
    "This is the recommended similarity limit — if your Turnitin score is above it, you'll likely be asked to revise.",

  // --- lapor saran/bug ---
  "Sampaikan saran, masukan, atau laporkan bug lewat form ini — bisa dilampiri screenshot juga.":
    "Share a suggestion, feedback, or report a bug through this form — you can attach a screenshot too.",
  "Lihat status semua laporan yang pernah kamu kirim, dan buka salah satunya untuk membaca balasan admin.":
    "See the status of every report you've sent, and open one to read the admin's reply.",
  "Beberapa hal yang perlu diperhatikan sebelum mengirim laporan, termasuk soal data sensitif.":
    "A few things to keep in mind before sending a report, including about sensitive data.",
  "Untuk kendala yang mendesak, kamu bisa langsung menghubungi admin lewat email.":
    "For urgent issues, you can reach the admin directly by email.",

  // --- profil ---
  "Identitas kamu": "Your identity",
  "Kartu ini menampilkan identitas dan status Tugas Akhir kamu saat ini, langsung dari data dosen pembimbing.":
    "This card shows your identity and current thesis status, straight from your supervisor's data.",
  "Ubah data": "Edit your details",
  "Kamu bisa mengubah Nama, No HP, dan Judul TA di sini. Klik tombol edit untuk mulai mengubah.":
    "You can change your Name, Phone Number, and Thesis Title here. Click the edit button to start.",
  "Mana yang bisa diubah?": "What can be changed?",
  "Lihat di sini field mana yang bisa kamu ubah sendiri dan mana yang hanya bisa diubah dosen pembimbing.":
    "See here which fields you can edit yourself and which ones only your supervisor can change.",
  "Tanda tangan yang kamu unggah di form di atas akan dipakai otomatis di dokumen-dokumen resmi seperti lembar persetujuan.":
    "The signature you upload in the form above is used automatically on official documents like approval letters.",

  // --- pengaturan ---
  "Aktifkan MFA, lihat sesi login yang sedang aktif, dan cek riwayat keamanan akun kamu dari sini.":
    "Turn on MFA, see which sessions are currently logged in, and check your account's security history from here.",
  "Atur notifikasi, tema terang/gelap, dan bahasa tampilan sesuai keinginanmu.":
    "Adjust notifications, light/dark theme, and display language the way you like.",
  "Beberapa tips cepat untuk menjaga akun kamu tetap aman, termasuk saran mengaktifkan MFA.":
    "A few quick tips for keeping your account safe, including turning on MFA.",
  "Kalau suatu saat kamu perlu menghapus akun atau data, mulai dari sini.":
    "If you ever need to delete your account or data, start here.",

  // --- panduan mekanisme bimbingan ---
  "Peta alur bimbingan": "The supervision flow map",
  "Ini peta singkat semua tahap bimbingan TA. Geser ke samping kalau layarnya sempit.":
    "A quick map of every thesis supervision stage. Scroll sideways if the screen is narrow.",
  "Detail tiap tahap": "Each stage's detail",
  "Penjelasan lengkap tiap tahap, lengkap dengan tangkapan layar nyata, ada di daftar ini.":
    "A full explanation of each stage, with real screenshots, is in this list.",

  // --- admin: dashboard ---
  "Aksi cepat": "Quick actions",
  "Jalan pintas untuk tugas yang paling sering dilakukan — tulis artikel, kirim pengumuman, atau kelola mahasiswa.":
    "Shortcuts to the most common tasks — write a post, send an announcement, or manage students.",
  "Semua yang butuh tindakan kamu ada di sini: komentar yang perlu dimoderasi, laporan baru, sampai logbook yang menunggu validasi.":
    "Everything that needs your action is here: comments to moderate, new reports, logbooks waiting to be validated.",
  "Ringkasan Bimbingan": "Supervision summary",
  "Sekilas tentang jumlah mahasiswa bimbingan, jadwal minggu ini, dan siapa yang perlu di-follow-up.":
    "An at-a-glance look at how many students you supervise, this week's schedule, and who needs a follow-up.",
  "Statistik pengunjung dan konten website — klik kartu mana pun untuk masuk ke halaman terkait.":
    "Visitor stats and website content — click any card to jump to its page.",

  // --- admin: bimbingan ---
  "Atur jadwal bimbingan atau langsung kelola daftar mahasiswa dari sini.":
    "Set the supervision schedule or manage the student list directly from here.",
  "Ringkasan dan navigasi": "Summary and navigation",
  "Setiap kartu di sini sekaligus pintasan — klik untuk langsung masuk ke permintaan pendaftaran, logbook, surat persetujuan, dokumen BAP, atau cek plagiarisme yang perlu ditindaklanjuti.":
    "Every card here is also a shortcut — click to jump straight to registration requests, logbooks, approval letters, BAP documents, or plagiarism checks that need action.",
  "Detail bimbingan": "Supervision detail",
  "Jadwal minggu ini, progress tiap tahap, dan daftar mahasiswa bimbingan ada di tab-tab ini.":
    "This week's schedule, progress by stage, and your student list all live in these tabs.",

  // --- admin: security & access ---
  "Ringkasan pengguna": "User summary",
  "Jumlah total pengguna situs, dan rinciannya per peran (Admin, Dosen IF, Mahasiswa).":
    "Total site users, broken down by role (Admin, IF Lecturer, Student).",
  "5 area keamanan": "5 security areas",
  "Pengguna Situs, Peran & Hak Akses, Kebijakan Keamanan, Sesi Aktif, dan Login Attempt — semuanya dikelola lewat tab-tab ini.":
    "Site Users, Roles & Permissions, Security Policy, Active Sessions, and Login Attempts — all managed through these tabs.",

  // --- admin: roles ---
  "Tambah Role": "Add Role",
  "Buat role baru beserta kategori dan izin modulnya dari sini.":
    "Create a new role, along with its category and module permissions, from here.",
  "Ringkasan role": "Role summary",
  "Jumlah total role, yang aktif, yang kustom (bukan bawaan sistem), dan berapa pengguna yang sudah dipetakan ke sebuah role.":
    "Total roles, how many are active, how many are custom (not built-in), and how many users are mapped to a role.",
  "Kelola role": "Manage roles",
  "Lihat daftar role, atur izin tiap modul, dan tetapkan aturan upload file — semuanya lewat tab-tab ini.":
    "View the role list, set permissions per module, and configure upload rules — all through these tabs.",

  // --- admin: backup & restore ---
  "Buat Backup": "Create Backup",
  "Buat cadangan database dan file aplikasi secara manual kapan saja dari sini.":
    "Create a manual backup of the database and application files any time from here.",
  "Status backup": "Backup status",
  "Lihat total backup yang ada, apakah backup otomatis aktif, berapa yang berhasil, dan kapan backup terakhir dibuat.":
    "See how many backups exist, whether automatic backup is on, how many succeeded, and when the last one was made.",
  "Daftar Backup": "Backup list",
  "Semua backup yang pernah dibuat ada di sini — unduh, atau pulihkan sistem dari salah satunya.":
    "Every backup ever made is here — download one, or restore the system from it.",
  "Pengaturan Backup": "Backup settings",
  "Atur jadwal backup otomatis dan kebijakan penyimpanannya di sini.":
    "Configure the automatic backup schedule and retention policy here.",

  // --- admin: settings ---
  "Ringkasan akun": "Account summary",
  "Username, role, email, login terakhir, dan status keamanan akun admin kamu ada di sini.":
    "Your admin account's username, role, email, last login, and security status are all here.",
  "Keamanan akun": "Account security",
  "Ganti password dan aktifkan MFA untuk melindungi akun admin kamu.":
    "Change your password and turn on MFA to protect your admin account.",
  "Notifikasi dan preferensi": "Notifications and preferences",
  "Atur email peringatan keamanan, tema, mode fokus, dan unduh jadwal sebagai kalender (.ics). Perangkat yang sedang login juga ada di sini.":
    "Set up security alert emails, theme and focus mode, and download your schedule as a calendar (.ics). Devices that are currently signed in are listed here too.",
  "Riwayat keamanan": "Security history",
  "Cek aktivitas keamanan terbaru di akun kamu.":
    "Check the latest security activity on your account.",

  // --- admin: activity logs ---
  "Periode dan export": "Date range and export",
  "Pilih rentang waktu yang ingin dilihat, atau unduh seluruh log aktivitas sebagai CSV.":
    "Pick the time range you want to view, or download the whole activity log as a CSV.",
  "Ringkasan aktivitas": "Activity summary",
  "Total aktivitas, login berhasil/gagal, dan perubahan data, dibandingkan dengan periode sebelumnya.":
    "Total activity, successful/failed logins, and data changes, compared to the previous period.",
  "Filter kategori": "Category filter",
  "Persempit log ke kategori tertentu, misalnya autentikasi atau perubahan konten.":
    "Narrow the log down to a specific category, like authentication or content changes.",
  "Cari, filter berdasarkan jenis aksi atau pengguna, lalu urutkan log aktivitas di tabel ini.":
    "Search, filter by action type or user, then sort the activity log in this table.",
};
