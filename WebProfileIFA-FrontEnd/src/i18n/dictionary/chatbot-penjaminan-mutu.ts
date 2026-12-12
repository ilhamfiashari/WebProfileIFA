// Admin -> Chatbot Penjaminan Mutu.
// UI shell only for now (no AI/document backend wired up yet) — same staged
// approach the Chatbot Perwalian screen started with: ship the layout and
// static sample conversation first, wire real answers in later.
export const CHATBOT_PENJAMINAN_MUTU: Record<string, string> = {
  "Chatbot Penjaminan Mutu": "Quality Assurance Chatbot",
  "Asisten AI khusus penjaminan mutu. Dapat membantu menjawab pertanyaan, memberikan referensi dokumen, dan panduan terkait standar mutu pendidikan.":
    "A dedicated AI assistant for quality assurance. It can help answer questions, point to reference documents, and guide you through education quality standards.",
  "Mode Pratinjau": "Preview Mode",
  "Riwayat Chat": "Chat History",
  "Tampilan disiapkan lebih dulu; jawaban otomatis aktif setelah chatbot terhubung ke AI dan dokumen acuan.":
    "This screen is prepared in advance; automatic answers go live once the chatbot is connected to AI and its reference documents.",
  "Riwayat percakapan belum tersedia.": "Conversation history isn't available yet.",

  "Halo! Saya asisten AI Penjaminan Mutu.": "Hello! I'm the Quality Assurance AI assistant.",
  "Saya siap membantu menjawab pertanyaan Anda terkait:":
    "I'm ready to help answer your questions about:",
  "SPMI (Sistem Penjaminan Mutu Internal)": "SPMI (Internal Quality Assurance System)",
  "Akreditasi Program Studi (LAM, BAN-PT)": "Study Program Accreditation (LAM, BAN-PT)",
  "Instrumen dan borang akreditasi": "Accreditation instruments and forms",
  "Dokumen mutu (kebijakan, manual, standar, formulir)":
    "Quality documents (policy, manual, standards, forms)",
  "Monitoring dan evaluasi mutu": "Quality monitoring and evaluation",
  "Pelaporan dan tindak lanjut mutu": "Quality reporting and follow-up",
  "dan topik lainnya seputar penjaminan mutu.": "and other quality-assurance topics.",
  "Silakan ketik pertanyaan Anda atau pilih salah satu contoh pertanyaan di bawah ini.":
    "Type your question, or pick one of the example questions below.",

  "Bagaimana cara menyusun dokumen SPMI?": "How do I put together an SPMI document?",
  "Untuk menyusun dokumen SPMI, Anda dapat mengikuti struktur berikut:":
    "To put together an SPMI document, you can follow this structure:",
  "Kebijakan Mutu": "Quality Policy",
  "Manual Mutu": "Quality Manual",
  "Standar Mutu": "Quality Standards",
  Formulir: "Forms",
  "Prosedur/SOP": "Procedures/SOPs",
  "Saya bisa memberikan template dan contoh dokumen untuk masing-masing bagian. Dokumen ini mengacu pada Permendikbudristek No. 53 Tahun 2023 dan panduan LAM/BAN-PT.":
    "I can provide a template and sample document for each section. These documents follow Permendikbudristek No. 53 of 2023 and the LAM/BAN-PT guidelines.",

  "Tanyakan sesuatu tentang penjaminan mutu...": "Ask something about quality assurance...",
  "Jawaban akan dibuat dari dokumen penjaminan mutu resmi setelah chatbot terhubung ke AI.":
    "Answers will be generated from official quality-assurance documents once the chatbot is connected to AI.",
  "Chatbot ini masih dalam tahap pratinjau tampilan. Jawaban otomatis akan tersedia setelah terhubung ke AI dan dokumen penjaminan mutu.":
    "This chatbot is still a UI preview. Automatic answers will be available once it's connected to AI and the quality-assurance documents.",
  "Contoh pertanyaan:": "Example questions:",
  "Contoh dokumen SPMI": "Sample SPMI document",
  "Persiapan akreditasi": "Accreditation preparation",
  "Indikator mutu": "Quality indicators",
  "Template laporan AMI": "AMI report template",
  "Perbedaan LAM & BAN-PT": "LAM vs BAN-PT",

  "Topik Populer": "Popular Topics",
  "Pertanyaan yang sering diajukan oleh pengguna lain.":
    "Questions frequently asked by other users.",
  "Apa itu SPMI?": "What is SPMI?",
  "Bagaimana alur akreditasi program studi?": "What's the study program accreditation process?",
  "Contoh dokumen standar mutu": "Sample quality standards document",
  "Perbedaan LAM dan BAN-PT": "Difference between LAM and BAN-PT",
  "Cara mengisi borang akreditasi": "How to fill out the accreditation form",

  "Dokumen Terkait": "Related Documents",
  "Akses cepat ke dokumen penting penjaminan mutu.":
    "Quick access to key quality-assurance documents.",
  "Kebijakan Mutu IF": "IF Quality Policy",
  "Manual Mutu IF": "IF Quality Manual",
  "Standar Mutu IF": "IF Quality Standards",
  "Template Laporan AMI": "AMI Report Template",
  "Panduan Akreditasi LAM": "LAM Accreditation Guide",
  "Dokumen belum tersedia untuk dilihat.": "This document isn't available to view yet.",
  "Lihat semua dokumen": "View all documents",

  "Batas pertanyaan per hari": "Daily question limit",
  "Pengaturan belum tersambung ke backend. Perubahan hanya tersimpan sementara di layar ini.":
    "Settings aren't connected to a backend yet. Changes are only kept on this screen for now.",

  Word: "Word",
  Excel: "Excel",
  "PDF, Word, atau Excel, maksimal 5 MB per file. Bisa unggah beberapa sekaligus.":
    "PDF, Word, or Excel, up to 5 MB per file. You can upload several at once.",
  "Sinkronisasi ulang belum tersedia.": "Reindexing isn't available yet.",
  "Baru saja": "Just now",
  "Dokumen ini belum benar-benar diindeks — layar ini masih pratinjau tampilan, jadi dokumen yang ditambahkan hanya tersimpan sementara di sini.":
    "This document isn't actually indexed yet — this screen is still a UI preview, so anything added here is only kept temporarily.",

  "Model LLM": "LLM model",
  "Pilih model AI yang akan digunakan untuk menjawab pertanyaan.":
    "Choose the AI model that will answer questions.",
  "Model dari Google dengan performa tinggi dan pemahaman konteks yang baik.":
    "Google's model, with high performance and strong context understanding.",
  "Pemahaman konteks akademik yang baik": "Strong academic-context understanding",
  "Cocok untuk dokumen penjaminan mutu": "A good fit for quality-assurance documents",
  "Respons cepat": "Fast responses",
  "Model dari Anthropic dengan penalaran kontekstual yang kuat.":
    "Anthropic's model, with strong contextual reasoning.",
  "Penalaran kontekstual yang kuat": "Strong contextual reasoning",
  "Format jawaban rapi dan terstruktur": "Clean, well-structured answers",
  "Model serbaguna dari OpenAI untuk berbagai kebutuhan.":
    "OpenAI's general-purpose model for a wide range of needs.",
  "Dukungan luas untuk berbagai topik": "Broad support across topics",
  "Ekosistem plugin yang matang": "A mature plugin ecosystem",
  "Model open-source dari Meta, bisa dijalankan secara lokal.":
    "Meta's open-source model — can be run locally.",
  "Bisa dijalankan lokal (privat)": "Can run locally (private)",
  "Tanpa biaya API per pertanyaan": "No per-question API cost",
  "Parameter Jawaban": "Response parameters",
  "Atur kreativitas dan panjang jawaban yang dihasilkan.":
    "Tune how creative and how long the generated answers are.",
  "Kreativitas (Temperature)": "Creativity (Temperature)",
  "Nilai rendah untuk jawaban yang lebih fokus dan akurat.":
    "Lower values give more focused, accurate answers.",
  "Maksimal Token Jawaban": "Max answer tokens",
  "Batas panjang jawaban, dalam token.": "Caps the answer length, in tokens.",
  "Top P": "Top P",
  "Kontrol keragaman jawaban.": "Controls how varied the answer's wording is.",
  Claude: "Claude",
  ChatGPT: "ChatGPT",
  LLaMA: "LLaMA",
  "Reset ke Default": "Reset to default",
  "Pengaturan dikembalikan ke nilai bawaan. Klik Simpan Pengaturan untuk menerapkan.":
    "Settings were reset to their defaults. Click Simpan Pengaturan to apply.",

  Groq: "Groq",
  "Inferensi super cepat dari Groq, menjalankan model open-source seperti Llama.":
    "Ultra-fast inference from Groq, running open-source models like Llama.",
  "Inferensi sangat cepat (ratusan token/detik)": "Very fast inference (hundreds of tokens/sec)",
  "Menjalankan model open-source (Llama, Mixtral, Gemma)":
    "Runs open-source models (Llama, Mixtral, Gemma)",
  "Tier gratis yang besar": "A generous free tier",
  "Groq API Key": "Groq API key",
  "Dibutuhkan untuk menjawab lewat Groq. API Key Gemini di bawah tetap dipakai untuk pencarian dokumen.":
    "Needed to answer through Groq. The Gemini API key below is still used for document search either way.",
  "Gemini API Key": "Gemini API key",
  "Dipakai untuk pencarian dokumen (embeddings) — selalu dibutuhkan apa pun provider jawaban yang dipilih.":
    "Used for document search (embeddings) — always required no matter which answer provider you pick.",

  Markdown: "Markdown",
  "PDF, Word, Excel, atau Markdown, maksimal 5 MB per file. Bisa unggah beberapa sekaligus.":
    "PDF, Word, Excel, or Markdown, up to 5 MB per file. You can upload several at once.",

  "Gagal memperbarui status terbit.": "Couldn't update the published status.",
  "Sinkronisasi gagal.": "Reindexing failed.",
  "Riwayat gagal dimuat.": "Couldn't load the history.",
};
