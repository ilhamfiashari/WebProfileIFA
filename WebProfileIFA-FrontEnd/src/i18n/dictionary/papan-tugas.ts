export const PAPAN_TUGAS: Record<string, string> = {
  // Navigation, Headers & Landing
  "Papan Tugas": "Task Board",
  "Papan Tugas & Aktivitas": "Task Board & Activity",
  "Papan Tugas & Aktivitas Mahasiswa": "Student Task Boards & Activity",
  "Papan Tugas Skripsi": "Thesis Task Board",
  "Papan Tim Capstone": "Capstone Team Board",
  "Papan Saya": "My Board",
  "Papan Tugas Belum Tersedia": "Task Board Unavailable",
  "Papan tugas belum dapat dimuat.": "The task board could not be loaded.",
  "Server tidak dapat dihubungi saat memuat papan tugas.":
    "Could not reach the server while loading the task board.",
  "Akun Anda belum terhubung dengan data mahasiswa bimbingan aktif.":
    "Your account is not linked to an active thesis supervision profile.",
  "Login terlebih dahulu untuk mengakses papan tugas.":
    "Please sign in first to access the task board.",
  "Seret dan lepaskan (drag-and-drop) kartu tugas antar kolom untuk memperbarui progres skripsi Anda. Setiap perpindahan kolom, checklist, dan catatan terekam otomatis sehingga dosen pembimbing dapat memantau perkembangan secara real-time.":
    "Drag and drop task cards across columns to update your thesis progress. Every column move, checklist update, and note is recorded automatically so your supervisor can monitor progress in real time.",
  "Pantau seluruh aktivitas dan progres tugas bergaya Trello dari tiap mahasiswa bimbingan.":
    "Monitor all Trello-style tasks and activities for each supervised student.",
  "Pantau seluruh aktivitas drag-and-drop tugas, berikan catatan review, atau tambahkan tugas langsung ke papan tiap mahasiswa bimbingan.":
    "Track drag-and-drop task activity, leave review notes, or assign new tasks directly onto any student's board.",
  "Data papan tugas bimbingan tidak dapat dimuat saat ini.":
    "Supervision task board data could not be loaded right now.",

  // KPI & Board Bar
  "Penyelesaian Papan Tugas": "Board Completion",
  "{done} dari {total} kartu selesai": "{done} of {total} cards done",
  "Sedang Dikerjakan": "In Progress",
  "Siap Review Dosen": "Ready for Review",
  "Melewati Tenggat": "Overdue",
  Aktivitas: "Activity",
  "Aktivitas Papan": "Board Activity",
  "Belum ada aktivitas tercatat pada papan tugas ini.": "No activity recorded on this board yet.",
  "Tutup riwayat": "Close history",
  "Muat ulang papan": "Reload board",
  "Buat Kartu": "Create Card",
  "Beri Tugas": "Assign Task",
  "Tambah kartu": "Add card",
  "Belum ada kartu di daftar ini": "No cards in this list yet",
  "Lepaskan kartu di sini": "Drop card here",
  "Pilih papan tugas": "Select task board",
  anggota: "members",

  // Filters
  Filter: "Filter",
  "Filter prioritas": "Filter by priority",
  "Filter kategori": "Filter by category",
  "Cari judul, label, anggota...": "Search title, label, member...",
  "Semua Prioritas": "All Priorities",
  "Semua Bab / Tahap": "All Chapters / Stages",
  "Hanya Terlambat": "Overdue Only",
  Reset: "Reset",

  // Card Badges & Indicators
  "Dari Dosen": "From Supervisor",
  "Tugas dari Dosen": "Supervisor Task",
  "Memiliki deskripsi": "Has description",
  Terlambat: "Overdue",
  Selesai: "Done",
  Mahasiswa: "Student",
  Dosen: "Supervisor",

  // Create Card Modal
  "Buat Kartu Tugas Baru": "Create New Task Card",
  "Berikan Tugas ke Mahasiswa": "Assign Task to Student",
  "Isi detail target tugas secara lengkap agar mudah dipantau bersama.":
    "Fill in the complete task details so progress is easy to track together.",
  "Tutup form tambah kartu": "Close create card form",
  "Judul Kartu Tugas": "Task Title",
  "Judul kartu": "Card title",
  "Judul kartu tugas wajib diisi.": "Task card title is required.",
  "Contoh: Selesaikan revisi Bab II Tinjauan Pustaka":
    "Example: Complete Chapter II Literature Review revisions",
  "Daftar / Kolom": "List / Column",
  "Bab / Tahap": "Chapter / Stage",
  "Bab atau tahap": "Chapter or stage",
  "Bab & Prioritas": "Chapter & Priority",
  Prioritas: "Priority",
  Tenggat: "Due Date",
  "Tenggat Waktu": "Due Date",
  "Deskripsi & Rincian Tugas": "Description & Task Details",
  "Tuliskan detail pekerjaan, target capaian, catatan metodologi, atau kendala yang sedang dihadapi...":
    "Write work details, deliverables, methodology notes, or blockers...",
  "Penanggung Jawab / Anggota": "Assignees / Members",
  "Label Warna (maks. 6)": "Color Labels (max 6)",
  "Label kustom...": "Custom label...",
  "Buat label baru...": "Create new label...",
  "Lampiran Dokumen / Tautan": "Documents & Link Attachments",
  "Lampiran Dokumen & Tautan": "Document & Link Attachments",
  "Hemat penyimpanan: gunakan tautan Google Drive / GitHub / Overleaf atau pilih dokumen yang sudah ada di Riwayat.":
    "Save storage: paste a Google Drive / GitHub / Overleaf link or pick an existing document from History.",
  "Pilih dari Riwayat": "Pick from History",
  "Pilih dokumen yang sudah ada di menu Dokumen / Riwayat (tanpa unggah ulang).":
    "Select an existing file from Thesis Documents or Supervision History (no re-upload needed).",
  "Tempel Link": "Paste Link",
  "Nama dokumen / tautan": "Document / link title",
  "Judul tautan (opsional)": "Link title (optional)",
  Lampirkan: "Attach",
  "Lampirkan Tautan": "Attach Link",
  "Simpan Kartu Tugas": "Save Task Card",
  "Kirim Tugas ke Papan": "Send Task to Board",
  "Tautan harus diawali http:// atau https://": "Link must start with http:// or https://",
  "Format URL tautan tidak valid.": "Invalid link URL format.",
  "Belum ada dokumen di menu Dokumen atau Riwayat Bimbingan.":
    "No documents available in Thesis Documents or Supervision History yet.",
  "Belum ada dokumen di Riwayat.": "No documents in History yet.",

  // Card Detail Modal (2-column Trello view)
  "di daftar": "in list",
  "Aksi Review Dosen:": "Supervisor Review Actions:",
  "Tandai Perlu Revisi": "Request Revision",
  "Setujui & Tandai Selesai": "Approve & Mark Done",
  "Atur anggota": "Manage members",
  "Tambah label": "Add label",
  "Tambahkan deskripsi rinci, catatan target, atau kendala...":
    "Add a detailed description, target notes, or blockers...",
  "Klik di sini untuk menambahkan deskripsi tugas yang lebih lengkap...":
    "Click here to add a more detailed task description...",
  "Belum ada deskripsi pada kartu ini.": "No description on this card yet.",
  "Tambah Lampiran": "Add Attachment",
  "Belum ada lampiran. Anda dapat menempelkan tautan (Google Drive/GitHub) atau memilih dokumen yang sudah diunggah di Riwayat tanpa menambah beban disk.":
    "No attachments yet. Paste a link (Google Drive/GitHub) or pick an existing document from History without using extra disk space.",
  "Tautan Referensi": "Reference Link",
  "Dokumen Riwayat": "History Document",
  Tautan: "Link",
  "Ditambahkan oleh {name}": "Added by {name}",
  "Checklist Sub-tugas": "Sub-task Checklist",
  "Tambahkan item checklist...": "Add checklist item...",
  "Aktivitas & Diskusi": "Activity & Discussion",
  "Tulis komentar, update progres, atau pertanyaan untuk dosen...":
    "Write a comment, progress update, or question for your supervisor...",
  "Tulis masukan review atau arahan untuk mahasiswa...":
    "Write review feedback or guidance for the student...",
  "Kirim Komentar": "Send Comment",
  "Belum ada komentar pada kartu ini.": "No comments on this card yet.",
  "Tambahkan ke kartu": "Add to card",
  "Cari anggota papan...": "Search board members...",
  Tindakan: "Actions",
  Pindahkan: "Move",
  "Salin Kartu": "Copy Card",
  "Hapus Kartu": "Delete Card",
  "Hapus kartu ini permanen?": "Permanently delete this card?",
  "Ya, Hapus": "Yes, Delete",
  "Hapus label": "Remove label",
  "Hapus lampiran": "Remove attachment",
  "Hapus sub-tugas": "Delete sub-task",
  "Tutup detail kartu": "Close card details",
  "Tutup notifikasi": "Close notice",

  // Capstone Team Modal
  "Undang Tim": "Invite Team",
  "Anggota Tim": "Team Members",
  "Tim Kolaborasi Capstone": "Capstone Collaboration Team",
  "Kelola Tim Capstone": "Manage Capstone Team",
  "Undang rekan satu tim Capstone agar bisa mengelola papan tugas bersama.":
    "Invite Capstone teammates so you can manage this task board together.",
  "Anggota Papan Saat Ini": "Current Board Members",
  Ketua: "Lead",
  "Keluarkan dari tim": "Remove from team",
  "Cari Mahasiswa Capstone Terdaftar": "Search Registered Capstone Students",
  "Ketik nama, NIM, atau email rekan tim...": "Type teammate name, NIM, or email...",
  "Mencari mahasiswa...": "Searching students...",
  "Tidak ada kandidat mahasiswa Capstone lain yang ditemukan.":
    "No other Capstone student candidates found.",
  "belum ada email": "no email yet",
  Undang: "Invite",
  "Atau Undang via Email Akun Mahasiswa": "Or Invite via Student Account Email",
  "Nama rekan (opsional)": "Teammate name (optional)",
  "Kirim Undangan": "Send Invitation",
  "Mengundang...": "Inviting...",
  "Tutup modal tim Capstone": "Close Capstone team modal",
  "{name} berhasil diundang ke papan Capstone.": "{name} was invited to the Capstone board.",
  "Undangan untuk {email} berhasil ditambahkan.": "Invitation for {email} has been added.",
  "{name} telah dikeluarkan dari papan Capstone.":
    "{name} has been removed from the Capstone board.",

  // Status / Toast Errors & Success
  "Kartu tugas berhasil dibuat.": "Task card created.",
  "Tugas baru berhasil dikirim ke papan mahasiswa.": "New task assigned to the student's board.",
  "Kartu berhasil disalin.": "Card duplicated.",
  "Kartu tugas berhasil dihapus.": "Task card deleted.",
  "Lampiran berhasil ditambahkan.": "Attachment added.",
  "Gagal memuat ulang papan tugas.": "Failed to reload task board.",
  "Gagal memindahkan kartu tugas.": "Failed to move task card.",
  "Gagal menambahkan kartu tugas.": "Failed to create task card.",
  "Gagal memperbarui kartu.": "Failed to update card.",
  "Gagal menyalin kartu.": "Failed to duplicate card.",
  "Gagal menghapus kartu tugas.": "Failed to delete task card.",
  "Gagal menambahkan checklist.": "Failed to add checklist item.",
  "Gagal memperbarui checklist.": "Failed to update checklist item.",
  "Gagal menghapus checklist.": "Failed to delete checklist item.",
  "Gagal menambahkan lampiran.": "Failed to add attachment.",
  "Gagal menghapus lampiran.": "Failed to remove attachment.",
  "Gagal mengirim komentar.": "Failed to send comment.",
  "Gagal mengundang rekan tim.": "Failed to invite teammate.",
  "Gagal mengundang anggota via email.": "Failed to invite member by email.",
  "Gagal menghapus anggota tim.": "Failed to remove team member.",

  // Admin Kanban Monitor & Dashboard Shortcuts
  "Mahasiswa Aktif di Papan": "Active Students on Board",
  "Total Kartu Tugas": "Total Task Cards",
  "Menunggu Review Dosen": "Awaiting Supervisor Review",
  "Tugas Melewati Tenggat": "Overdue Tasks",
  "Aktivitas Hari Ini": "Today's Activity",
  "Papan Tugas per Mahasiswa": "Boards by Student",
  "Log Aktivitas Global": "Global Activity Log",
  "Segarkan Data": "Refresh Data",
  "Cari nama, NIM, judul TA...": "Search name, NIM, thesis title...",
  "Perlu Review": "Needs Review",
  "Punya Tugas": "Has Tasks",
  "Tidak ada mahasiswa yang cocok dengan filter.": "No students match the filter.",
  tugas: "tasks",
  review: "review",
  terlambat: "overdue",
  Tim: "Team",
  "Belum ada aktivitas papan": "No board activity yet",
  "Belum ada aktivitas": "No activity yet",
  "Memuat papan tugas mahasiswa...": "Loading student task board...",
  "Gagal memuat papan tugas mahasiswa.": "Failed to load student task board.",
  "Pilih mahasiswa di sebelah kiri untuk memantau papan tugasnya.":
    "Select a student on the left to inspect their task board.",
  "Cari nama mahasiswa, kartu tugas, aktivitas...": "Search student name, task card, activity...",
  "Semua Aktor": "All Actors",
  "Dosen Pembimbing": "Supervisor",
  "Belum ada log aktivitas tugas yang cocok.": "No matching task activity logs yet.",
  "Buka Papan": "Open Board",
  "kartu menunggu review dosen": "cards awaiting supervisor review",
  "total kartu tugas aktif": "total active task cards",

  // Page Tours (Student & Admin Papan Tugas)
  "Ringkasan progres tugas": "Task progress summary",
  "Pantau persentase penyelesaian, jumlah tugas yang sedang dikerjakan, siap direview dosen, hingga kartu yang melewati tenggat waktu.":
    "Track completion rate, tasks in progress, cards awaiting supervisor review, and overdue items.",
  "Header papan & kolaborasi": "Board header & collaboration",
  "Lihat skema bimbingan, filter kartu berdasarkan prioritas/bab, dan khusus mahasiswa Capstone dapat mengundang rekan satu tim untuk bekerja di papan yang sama.":
    "Check your scheme, filter cards by priority or chapter, and Capstone students can invite teammates to collaborate on the same board.",
  "Buat kartu tugas baru": "Create a new task card",
  "Klik untuk membuka popup tambah kartu lengkap: isi judul, deskripsi, Bab/tahap, tenggat, label warna, penanggung jawab, serta lampiran link atau dokumen dari Riwayat.":
    "Click to open the full task modal: set title, description, chapter, due date, labels, assignees, and link or History attachments.",
  "Papan drag-and-drop bergaya Trello": "Trello-style drag-and-drop board",
  "Seret kartu antar kolom (Rencana → Sedang Dikerjakan → Siap Review Dosen → Revisi → Selesai). Klik kartu mana saja untuk membuka detail 2 kolom berisi checklist, lampiran, dan komentar bersama dosen.":
    "Drag cards across columns (Backlog → In Progress → Ready for Review → Revision → Done). Click any card for a 2-column detail view with checklists, attachments, and comments.",
  "Riwayat aktivitas papan": "Board activity history",
  "Semua perubahan kartu, perpindahan kolom, checklist, dan catatan terekam otomatis di sini dan dapat dipantau langsung oleh dosen pembimbing.":
    "Every card change, column move, checklist toggle, and note is logged automatically here for your supervisor.",
  "Ringkasan aktivitas bimbingan": "Supervision activity summary",
  "Lihat jumlah mahasiswa aktif di papan tugas, total kartu, tugas yang menunggu review dosen, terlambat, dan aktivitas hari ini.":
    "View active students on the task board, total cards, items awaiting review, overdue tasks, and today's activity.",
  "Papan per mahasiswa & log global": "Per-student boards & global log",
  "Beralih antara inspeksi papan Trello tiap mahasiswa atau feed kronologis seluruh aktivitas mahasiswa bimbingan.":
    "Switch between inspecting each student's Trello board or viewing the chronological global activity feed.",
  "Daftar mahasiswa bimbingan": "Supervised students list",
  "Cari atau filter mahasiswa yang memiliki kartu siap review atau terlambat, lalu klik untuk membuka papan tugasnya.":
    "Search or filter students with cards awaiting review or overdue, then click to open their board.",
  "Pantau, review & beri tugas": "Monitor, review & assign tasks",
  "Geser kartu, buka detail untuk memberi catatan review (Perlu Revisi / Setujui Selesai), atau tambahkan kartu tugas baru langsung ke papan mahasiswa.":
    "Drag cards, open details to add review feedback (Request Revision / Approve Done), or assign a new task directly to the student's board.",

  // Plagiarism 1-card grouping
  "Pengajuan ke-{count}": "Submission #{count}",
  "Riwayat revisi sebelumnya ({count})": "Previous revision history ({count})",
  "Riwayat pengajuan sebelumnya (arsip read-only)": "Previous submissions (read-only archive)",
};
