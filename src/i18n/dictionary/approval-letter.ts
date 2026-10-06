// Self-service "Surat Persetujuan" (proposal / final exam approval letter)
// wizard, its card on the Logbook Bimbingan page, and the admin validation
// queue a dosen uses to approve or send it back for revision.
export const APPROVAL_LETTER: Record<string, string> = {
  "Logbook dan Persetujuan Seminar": "Logbook and Seminar Approval",
  "Data & Syarat": "Data & Requirements",
  "Preview Surat": "Preview Letter",
  "Terbitkan PDF": "Issue PDF",
  "Surat Persetujuan Seminar Proposal": "Proposal Seminar Approval Letter",
  "Surat Persetujuan Sidang Akhir": "Final Exam Approval Letter",
  "Semua syarat terpenuhi": "All requirements met",
  "Catatan Tambahan (Opsional)": "Additional Note (Optional)",
  "Contoh: Mohon diproses. Terima kasih.": "Example: Please process this. Thank you.",
  "Membuat pratinjau…": "Building preview…",
  "Pratinjau surat gagal dibuat.": "Failed to build the letter preview.",
  "Pratinjau surat persetujuan": "Approval letter preview",
  "Dokumen tersimpan otomatis di menu Dokumen Tugas Akhir.":
    "The document is saved automatically under the Thesis Documents menu.",
  "Kembali ke Logbook": "Back to Logbook",
  "Jenis surat tidak valid.": "Invalid letter type.",
  "Minimal {count} riwayat bimbingan tercatat sebelum mengajukan surat persetujuan proposal.":
    "At least {count} supervision sessions must be recorded before requesting the proposal approval letter.",
  "Seminar proposal harus selesai sebelum mengajukan surat persetujuan sidang akhir.":
    "The proposal seminar must be completed before requesting the final exam approval letter.",
  "Unggah atau gambar tanda tangan terlebih dahulu di halaman Profil.":
    "Upload or draw your signature on the Profile page first.",
  "Tanda tangan tersedia": "Signature available",
  "Tanda tangan akan dibubuhkan otomatis pada surat":
    "Your signature will be added to the letter automatically",
  "Belum ada tanda tangan tersimpan di profil": "No signature saved on your profile yet",
  "Lengkapi di Profil": "Complete it in Profile",
  "Surat persetujuan jenis ini sudah disetujui dosen pembimbing.":
    "This letter type has already been approved by your supervisor.",
  "Masih ada pengajuan surat persetujuan jenis ini yang menunggu validasi dosen.":
    "There is already a submission of this letter type awaiting supervisor validation.",
  "Dokumen Persetujuan": "Approval Documents",
  "Buat surat persetujuan proposal atau sidang akhir menggunakan data yang sudah Anda isi. Dokumen akan tersimpan otomatis di menu Dokumen Tugas Akhir.":
    "Generate a proposal or final exam approval letter from the data you've already filled in. The document is saved automatically under the Thesis Documents menu.",
  "Lihat Semua Dokumen": "View All Documents",
  "Surat Persetujuan Proposal": "Proposal Approval Letter",
  "Buat surat persetujuan untuk mengajukan seminar proposal.":
    "Create an approval letter to request your proposal seminar.",
  "Buat surat persetujuan untuk mengajukan sidang akhir.":
    "Create an approval letter to request your final exam.",
  "Buat Surat Persetujuan": "Create Approval Letter",
  "Lihat Preview": "View Preview",
  "Surat Persetujuan Terbitan": "Issued Approval Letters",
  "Validasi Surat Persetujuan": "Approval Letter Validation",
  "menunggu validasi dosen": "awaiting supervisor validation",
  "{count} pengajuan menunggu validasi. PDF hanya tersedia setelah disetujui dan membawa QR code tanda tangan digital pembimbing.":
    "{count} submission(s) awaiting validation. The PDF is only available once approved, and carries a QR code standing in for the supervisor's digital signature.",
  "Validasi surat persetujuan gagal.": "Failed to validate the approval letter.",
  "Belum ada pengajuan surat persetujuan.": "No approval letter submissions yet.",
  "Jenis Surat": "Letter Type",
  "Persetujuan Seminar Proposal": "Proposal Seminar Approval",
  "Persetujuan Sidang Akhir": "Final Exam Approval",
  "Setujui hanya jika data mahasiswa dan judul tugas akhir sudah benar — QR pada PDF menggantikan tanda tangan basah Anda.":
    "Approve only once the student's data and thesis title are correct — the QR on the PDF stands in for your wet-ink signature.",

  // Dokumen Tugas Akhir — per-letter status captions
  "Menunggu validasi dosen": "Awaiting supervisor validation",
  "Perlu diajukan ulang": "Needs to be resubmitted",
  "Disetujui {date}": "Approved {date}",

  // Wizard: subject phrases interpolated into sentences
  "seminar proposal": "proposal seminar",
  "sidang akhir": "final exam",

  "Surat persetujuan gagal diajukan.": "Failed to submit the approval letter.",
  "Data mahasiswa lengkap": "Student data complete",
  "Data diri mahasiswa sudah terisi": "The student's personal data is filled in",
  "Data pembimbing tersedia": "Supervisor data available",
  "Pembimbing tugas akhir sudah ditentukan": "The thesis supervisor has been assigned",
  "{count} dari minimal {minimum} sesi bimbingan":
    "{count} of at least {minimum} supervision sessions",
  "Seminar proposal selesai": "Proposal seminar completed",
  "Seminar proposal sudah dilaksanakan": "The proposal seminar has been held",
  "Seminar proposal belum dilaksanakan": "The proposal seminar has not been held yet",
  "Periksa data, preview surat, dan terbitkan dokumen persetujuan {subject} berdasarkan data bimbingan Anda.":
    "Check your data, preview the letter, and submit the {subject} approval document based on your supervision record.",
  "Periksa data diri dan data bimbingan": "Check your personal and supervision data",
  "Tinjau isi surat sebelum diterbitkan": "Review the letter's content before submitting",
  "Ajukan dokumen persetujuan untuk divalidasi dosen":
    "Submit the approval document for supervisor validation",
  "Pengajuan terakhir Anda sedang menunggu validasi dosen pembimbing.":
    "Your latest submission is awaiting your supervisor's validation.",
  "Dosen meminta revisi untuk pengajuan terakhir.":
    "Your supervisor requested a revision for the latest submission.",
  "Disetujui pada {date} — dokumen siap diunduh.":
    "Approved on {date} — the document is ready to download.",
  "Jenis Dokumen": "Document Type",
  "Data Surat": "Letter Data",
  "Program Studi": "Study Program",
  "Judul Tugas Akhir": "Thesis Title",
  "Pembimbing Tugas Akhir I": "Thesis Supervisor I",
  "Pembimbing Tugas Akhir II": "Thesis Supervisor II",
  "Checklist Persyaratan": "Requirements Checklist",
  "Draft tersimpan": "Draft saved",
  "Tambahkan catatan jika diperlukan untuk ditampilkan pada surat.":
    "Add a note if needed — it will be shown on the letter.",
  karakter: "characters",
  "Simpan Draft": "Save Draft",
  "Ajukan Surat Persetujuan": "Submit Approval Letter",
  "Sudah Disetujui": "Already Approved",
  "Berikut adalah pratinjau surat {type} dengan data Anda.":
    "Here is a preview of the {type} letter with your data.",
  "Siap diterbitkan": "Ready to submit",
  "Belum siap": "Not ready yet",
  Fullscreen: "Fullscreen",
  Unduh: "Download",
  "Lengkapi syarat pengajuan untuk melihat pratinjau surat.":
    "Complete the submission requirements to see a preview of the letter.",
};
