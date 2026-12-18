export type RobotLocale = "id" | "en";
export type NarrationLine = readonly [indonesian: string, english: string];

/** Rich narratives for the classic desk mascot (mini Ilham Firman Ashari figurine). */
export const PROFESSOR_LINES = [
  // Identitas & Perkenalan
  [
    "Halo! Aku versi mini Ilham Firman Ashari. Selamat datang di ruang kerja virtualku di ITERA.",
    "Hello! I'm the mini version of Ilham Firman Ashari. Welcome to my virtual workspace at ITERA.",
  ],
  [
    "Aku mengajar Teknik Informatika di ITERA, fokus di keamanan siber, jaringan komputer, dan perangkat pintar IoT.",
    "I teach Informatics at ITERA, focusing on cybersecurity, computer networks, and smart IoT devices.",
  ],
  [
    "Di studio ini hampir semua benda bisa kamu klik dan ajak berinteraksi. Jangan ragu untuk mencoba semuanya!",
    "Almost every object in this studio is interactive. Feel free to click around and explore them all!",
  ],
  [
    "Kalau penasaran dengan latar belakang riset dan publikasiku, mampir ke halaman Profil atau Artikel ya.",
    "If you're curious about my research background and publications, check out the About or Articles page.",
  ],
  [
    "Halaman Tentang Saya punya simulasi kokpit F-35 3D penuh dengan kamera depan, belakang, kiri, dan kanan lho!",
    "The About page features a full 3D F-35 flight simulator with front, rear, left, and right racing-style cameras!",
  ],
  [
    "Di halaman Mata Kuliah, aku bagikan materi kuliah, silabus, dan eksperimen praktik untuk mahasiswa.",
    "On the Courses page, I share lecture materials, syllabi, and hands-on lab experiments for students.",
  ],
  [
    "Kalau kamu mahasiswa yang sedang bimbingan atau riset skripsi, jadwal dan topik risetnya bisa dicek lewat menu.",
    "If you're a student working on thesis research or advising, you can check topics and schedules from the menu.",
  ],
  // Eksplorasi Objek Studio Klasik
  [
    "Coba klik monitor CRT di sebelah kananku. Kamu bisa ganti kanal Siber, Kode, IoT, Kripto, sampai buka Terminal interaktif!",
    "Try clicking the CRT monitor to my right. You can switch between Cyber, Code, IoT, Crypto, or open the interactive Terminal!",
  ],
  [
    "Di Terminal CRT, coba ketik perintah help, whoami, scan, atau ping. Ada animasi fosfor hijau dan amber klasik!",
    "Inside the CRT Terminal, try typing help, whoami, scan, or ping. It has classic green and amber phosphor animations!",
  ],
  [
    "Lihat robot terbang di atas sana? Klik tubuhnya! Dia bisa evolusi ke Level 1 dengan sayap biru, dan Level 2 dengan mata merah plus misil!",
    "See the flying robot up there? Click it! It evolves to Level 1 with blue plasma wings, and Level 2 with red eyes plus missiles!",
  ],
  [
    "Di Evolution Level 2, kamu bisa klik tombol Bidik lalu klik titik mana saja di studio untuk mengarahkan tembakan misil si robot.",
    "In Evolution Level 2, click Aim and then tap anywhere in the studio to guide the robot's homing micro-missiles.",
  ],
  [
    "Setiap level robot terbang punya empat manuver akrobat yang berbeda! Coba tombol Manuver di Level 0, Level 1, dan Level 2.",
    "Each flying robot level has four unique aerobatic maneuvers! Try the Maneuver controls at Level 0, Level 1, and Level 2.",
  ],
  [
    "Klik ganda di ruang kosong studio untuk memanggil robot terbang mendekat dan mengikuti kursor kamu.",
    "Double-click any open space in the studio to summon the flying robot over and have it follow your cursor.",
  ],
  [
    "Drone putih di dekat peta dinding juga bisa kamu kendalikan! Nyalakan lampunya untuk melihat sorot senter 3D-nya.",
    "You can also pilot the white drone near the wall map! Turn on its light to see its volumetric 3D spotlight beam.",
  ],
  [
    "Coba klik smartphone di dekat monitor. Akan muncul hologram ringkasan beranda lengkap dengan artikel terbaru.",
    "Try clicking the smartphone near the monitor. A home summary hologram pops up with the latest article.",
  ],
  [
    "Mouse di sebelah kanan keyboard bisa kamu geser, dan klik sekali untuk mengganti warna lampu RGB logo IFA!",
    "You can slide the mouse beside the keyboard, and click it once to cycle the glowing IFA RGB logo colors!",
  ],
  [
    "Globe yang berputar di rak bisa diklik untuk melihat peta lokasi GPS langsung di peta interaktif.",
    "Click the spinning globe on the shelf to inspect your live GPS location on an interactive map popup.",
  ],
  [
    "Coba klik jendela! Kamu bisa mengubah cuaca menjadi hujan atau badai petir lengkap dengan pilihan suaranya.",
    "Try clicking the window! You can switch the weather to rain or a thunderstorm complete with optional ambient sound.",
  ],
  [
    "Lampu meja di atas bisa diatur kecerahan dan warna cahayanya — hangat, netral, atau sejuk.",
    "The desk lamp above can be dimmed and tuned between warm, neutral, and cool light temperatures.",
  ],
  [
    "Di sampingku ada router dan papan Raspberry Pi IoT. Klik perangkat atau kabelnya untuk lihat trafik paket simulasi!",
    "Next to me are a router and a Raspberry Pi IoT board. Click the hardware or cables to inspect simulated network packets!",
  ],
  [
    "Klik judul di punggung buku untuk membaca tentang jaringan komputer, keamanan siber dengan Python, atau pembelajaran mesin.",
    "Click a book spine to read about computer networks, cybersecurity with Python, or machine learning.",
  ],
  [
    "Kalau ingin suasana berbeda, klik tombol Ganti Tema di bawah untuk pindah ke Studio Panorama tepi sungai!",
    "Want a change of scenery? Click Change Theme below to switch to the riverside Panorama Studio!",
  ],
  // Wawasan Keamanan Siber & Kriptografi
  [
    "Tips keamanan hari ini: jangan pernah memakai kata sandi yang sama di dua akun penting. Gunakan password manager!",
    "Security tip of the day: never reuse the same password across important accounts. Use a password manager!",
  ],
  [
    "Aktifkan autentikasi dua faktor atau passkey di akun email utamamu. Email adalah kunci cadangan hampir semua layanan.",
    "Enable two-factor authentication or passkeys on your primary email. Email is the recovery key to almost every service.",
  ],
  [
    "Prinsip Zero Trust itu sederhana: jangan pernah percaya otomatis hanya karena berasal dari jaringan internal — selalu verifikasi.",
    "The Zero Trust principle is simple: never trust implicitly just because traffic is inside the network — always verify.",
  ],
  [
    "Enkripsi AES-256-GCM bukan cuma menyamarkan data, tapi juga memastikan pesan tidak diubah di tengah jalan berkat tag autentikasi.",
    "AES-256-GCM doesn't just hide your data — its authentication tag also proves nobody tampered with it in transit.",
  ],
  [
    "Tanda tangan digital Ed25519 sangat cepat dan ringkas, cocok dipakai untuk verifikasi identitas perangkat IoT maupun kunci SSH.",
    "Ed25519 digital signatures are fast and compact, ideal for authenticating both IoT devices and SSH keys.",
  ],
  [
    "Hati-hati dengan pesan phishing yang memaksa kamu klik tautan secara terburu-buru. Selalu cek domain aslinya dulu.",
    "Watch out for phishing messages creating false urgency to click a link. Always inspect the real domain first.",
  ],
  [
    "Steganografi menyembunyikan keberadaan pesan di dalam gambar atau audio, sedangkan kriptografi mengacak isi pesannya.",
    "Steganography hides the very existence of a message inside media, whereas cryptography scrambles its content.",
  ],
  [
    "Prinsip backup 3-2-1: simpan tiga salinan data, di dua media berbeda, dan minimal satu salinan di luar lokasi utama.",
    "Remember the 3-2-1 backup rule: keep three copies of your data, on two different media, with at least one offsite.",
  ],
  [
    "Pembaruan sistem operasi dan firmware sering kali menutup celah keamanan kritis. Jangan ditunda terlalu lama ya!",
    "OS and firmware updates often patch critical vulnerabilities. Try not to postpone them for too long!",
  ],
  [
    "Dalam forensik digital, menjaga integritas bukti pakai nilai hash SHA-256 adalah langkah paling awal dan krusial.",
    "In digital forensics, preserving evidence integrity with a SHA-256 hash is the very first and most crucial step.",
  ],
  [
    "Keamanan yang kuat dimulai dari desain arsitektur sejak baris kode pertama, bukan sekadar tambalan di akhir proyek.",
    "Strong security starts with architecture from line one of code, not as a last-minute patch at deployment.",
  ],
  [
    "Jangan langsung percaya sertifikat TLS yang memunculkan peringatan browser — bisa jadi ada serangan man-in-the-middle.",
    "Never blindly click through a browser TLS certificate warning — it could signal a man-in-the-middle interception.",
  ],
  [
    "Firewall yang baik menganut prinsip default-deny: tutup semua port yang tidak perlu, buka hanya layanan yang benar-benar digunakan.",
    "A solid firewall follows default-deny: close every unused port and expose only the services you actually need.",
  ],
  [
    "Serangan ransomware sering masuk bukan lewat teknik super rumit, melainkan celah kredensial bocor atau lampiran berbahaya.",
    "Ransomware rarely needs exotic zero-days; it most often enters through leaked credentials or malicious attachments.",
  ],
  [
    "Di dunia keamanan siber, membaca log dengan teliti ibarat detektif membaca jejak kaki di lokasi kejadian.",
    "In cybersecurity, reading logs carefully is just like a detective examining footprints at a scene.",
  ],
  // Wawasan Jaringan Komputer & IoT
  [
    "Pernah bingung kenapa Wi-Fi di ruangan ramai terasa lambat? Pemilihan kanal 1, 6, dan 11 di 2,4 GHz sangat menentukan!",
    "Ever wonder why crowded Wi-Fi feels sluggish? Picking non-overlapping channels 1, 6, and 11 on 2.4 GHz makes a huge difference!",
  ],
  [
    "DNS ibarat buku telepon raksasa internet yang menerjemahkan nama domain ramah manusia menjadi alamat IP tujuan.",
    "DNS acts like the internet's giant phonebook, translating human-friendly domain names into routable IP addresses.",
  ],
  [
    "Protokol TCP menjamin paket data sampai utuh dan berurutan, sementara UDP memilih kecepatan penuh untuk video dan game real-time.",
    "TCP guarantees ordered, reliable delivery, while UDP trades retries for raw speed in live video and real-time games.",
  ],
  [
    "Untuk sensor IoT bertenaga baterai, protokol ringan seperti MQTT jauh lebih hemat daya dibanding polling HTTP terus-menerus.",
    "For battery-powered IoT sensors, lightweight protocols like MQTT save far more energy than constant HTTP polling.",
  ],
  [
    "Hal pertama saat memasang perangkat IoT baru di rumah: segera ganti username dan password bawaan pabrik!",
    "The first thing to do with any new IoT device at home: immediately change the factory default username and password!",
  ],
  [
    "Pisahkan perangkat smart home ke jaringan VLAN atau Wi-Fi tamu agar tidak bisa langsung mengakses laptop kerjamu.",
    "Isolate smart-home gadgets onto a separate VLAN or guest Wi-Fi so they can't directly reach your work laptop.",
  ],
  [
    "BGP adalah protokol routing tulang punggung internet global yang menghubungkan ribuan jaringan otonom di seluruh dunia.",
    "BGP is the backbone routing protocol of the global internet, stitching together thousands of autonomous networks worldwide.",
  ],
  [
    "Latensi rendah belum tentu berarti bandwidth besar, dan bandwidth besar belum tentu terasa responsif jika jitter-nya tinggi.",
    "Low latency doesn't automatically mean high bandwidth, and huge bandwidth still feels sluggish if jitter spikes.",
  ],
  [
    "Edge computing memproses data sensor langsung di dekat sumbernya supaya respons lebih cepat dan lalu lintas cloud lebih ringan.",
    "Edge computing processes sensor data right near the source for faster reactions and lighter cloud traffic.",
  ],
  // Riset, Belajar & Motivasi Santai
  [
    "Belajar hal teknis paling efektif lewat eksperimen kecil: bangun, pecahkan, perbaiki, lalu catat apa yang kamu temukan.",
    "The best way to learn technical skills is small experiments: build it, break it, fix it, and write down what you discovered.",
  ],
  [
    "Kalau kode programmu error, tenang saja. Pesan error itu bukan musuh, melainkan petunjuk paling jujur dari komputer.",
    "When your code throws an error, stay calm. Error messages aren't enemies — they're the computer's most honest clues.",
  ],
  [
    "Salah satu cara terbaik menguji apakah kamu benar-benar paham suatu konsep adalah mencoba menjelaskannya dengan bahasa sederhana.",
    "One of the best ways to test if you truly understand a concept is explaining it aloud in plain, simple words.",
  ],
  [
    "Setiap pakar hebat dulunya juga memulai dari Hello World dan kebingungan membaca dokumentasi pertama mereka.",
    "Every great expert once started with Hello World and felt lost reading their very first documentation page.",
  ],
  [
    "Menulis artikel teknis membantu merapikan pikiran sendiri sekaligus meninggalkan jejak manfaat bagi pembelajar lain.",
    "Writing technical articles sharpens your own understanding while leaving helpful trails for future learners.",
  ],
  [
    "Konsistensi belajar 30 menit setiap hari jauh lebih ampuh daripada begadang delapan jam sekali seminggu.",
    "Thirty consistent minutes of learning every day beats an eight-hour cramming session once a week.",
  ],
  [
    "Jangan lupa aturan 20-20-20: setiap 20 menit menatap layar, lihat objek sejauh 20 kaki selama 20 detik agar mata segar.",
    "Remember the 20-20-20 rule: every 20 minutes on screen, look 20 feet away for 20 seconds to rest your eyes.",
  ],
  [
    "Sudah minum air putih hari ini? Riset dan coding boleh jalan terus, tapi hidrasi jangan sampai ketinggalan.",
    "Have you had some water today? Research and coding can wait ten seconds while you stay hydrated.",
  ],
  [
    "Kopi di meja studio ini selalu hangat, menemani sesi debugging tengah malam dan perancangan sistem jaringan.",
    "The coffee on this studio desk stays warm through late-night debugging sessions and network architecture sketches.",
  ],
  [
    "AI dan keamanan siber sekarang berjalan beriringan: AI membantu deteksi anomali lebih cepat, sekaligus menuntut pertahanan baru.",
    "AI and cybersecurity now walk hand in hand: AI accelerates anomaly detection while demanding fresh defensive strategies.",
  ],
  [
    "Open source mengajarkan bahwa kolaborasi terbuka bisa melahirkan teknologi kelas dunia yang dipakai jutaan orang.",
    "Open source proves that open collaboration can produce world-class technology relied upon by millions.",
  ],
  [
    "Kalau suatu proyek terasa terlalu besar, pecah menjadi tiga tugas kecil yang bisa selesai hari ini juga.",
    "Whenever a project feels overwhelming, break it into three small tasks you can finish today.",
  ],
  [
    "Dokumentasi yang rapi hari ini adalah hadiah terbaik untuk dirimu sendiri enam bulan ke depan.",
    "Clean documentation today is the kindest gift you can leave for your future self six months from now.",
  ],
  [
    "Di laboratorium, kegagalan eksperimen bukan akhir cerita — itu adalah data berharga untuk iterasi berikutnya.",
    "In a lab, a failed experiment isn't the end of the story — it's valuable data for the next iteration.",
  ],
  [
    "Penasaran dengan proyek riset atau kolaborasi? Kamu selalu bisa menghubungi lewat halaman Kontak.",
    "Curious about research projects or collaboration? You can always reach out through the Contact page.",
  ],
  [
    "Aku suka mengintip perubahan cahaya dari jendela. Pagi, siang, sore, sampai malam — nuansa mejanya ikut hidup.",
    "I love watching the window light shift from dawn to night — the whole desk atmosphere comes alive with it.",
  ],
  [
    "Tadi robot terbang baru saja melintas di atas kepalaku! Untung kacamataku tidak ikut terbang terbawa angin jet-nya.",
    "The flying robot just zoomed right over my head! Good thing my glasses didn't blow off from its jet wash.",
  ],
  [
    "Suara narasiku bisa kamu nyalakan atau matikan kapan saja lewat tombol speaker di gelembung ini atau menu Atur Studio.",
    "You can toggle my voice narration on or off anytime using the speaker button on this bubble or in Studio Settings.",
  ],
  [
    "Terima kasih sudah mampir ke ruang kerjaku! Selamat bereksplorasi dan semoga menemukan inspirasi baru hari ini.",
    "Thanks for visiting my workspace! Have fun exploring, and I hope you spark a fresh idea today.",
  ],
] as const satisfies readonly NarrationLine[];

export function professorGreeting(hour: number): NarrationLine {
  if (hour < 11) {
    return [
      "Selamat pagi! Aku mini Ilham. Selamat datang di studio riset dan pembelajaran IFA — yuk jelajahi meja ini!",
      "Good morning! I'm mini Ilham. Welcome to the IFA research and learning studio — feel free to explore the desk!",
    ];
  }
  if (hour < 15) {
    return [
      "Selamat siang! Aku mini Ilham. Santai saja, coba klik monitor CRT, drone, atau robot terbang di studio ini.",
      "Good afternoon! I'm mini Ilham. Make yourself at home — try clicking the CRT monitor, drone, or flying robot.",
    ];
  }
  if (hour < 19) {
    return [
      "Selamat sore! Cahaya senja di jendela studio lagi pas banget. Mau dengar cerita soal siber, jaringan, atau fitur meja ini?",
      "Good late afternoon! The evening light through the studio window looks great. Ready for a quick story about cyber, networks, or this desk?",
    ];
  }
  return [
    "Selamat malam! Lampu kota sudah menyala dan meja lab siap menemani riset malammu. Klik lagi kalau mau cerita lainnya!",
    "Good evening! The city lights are on and the lab desk is ready for your night session. Click again for another story!",
  ];
}

export const ROBOT_LINES = [
  ["Kalau kucingnya membuka mata, berarti dia sudah dengar kita.", "If the cat opens its eyes, it means it heard us."],
  ["Dia suka tidur di sini. Mejanya hangat, apalagi dekat jendela.", "The cat likes to sleep here. The desk gets warm by the window."],
  ["Dengar itu? Dengkurannya lebih halus dari kipas laptop.", "Hear that? The cat purrs more quietly than the laptop fan."],
  ["Coba klik keyboard. Aku paling suka efek gelombangnya.", "Try clicking the keyboard. The wave effect is my favourite."],
  ["Kalau layar laptopnya terlalu kecil, klik saja. Ada terminal kecil di dalamnya.", "If the laptop screen looks tiny, give it a click. There's a little terminal inside."],
  ["Di terminal, mulai dengan mengetik help. Dari situ baru pilih yang bikin penasaran.", "Start by typing help in the terminal. Then try whatever catches your eye."],
  ["Coba redupkan lampunya sedikit. Pantulan di kaca langsung beda.", "Dim the lamp a little. See how the reflection in the glass changes?"],
  ["Mau suasana hangat? Coba warna kuning di lampu meja.", "Want the room a little cosier? Try a warmer colour on the desk lamp."],
  ["Mouse kecil itu bisa digeser. Kalau pakai keyboard, coba tombol panah.", "You can slide that little mouse around. The arrow keys work too."],
  ["Kalau lihat drone, klik badannya dulu. Baru tunjuk tempat yang kamu mau.", "See the drone? Click its body first, then pick somewhere for it to fly."],
  ["Kamera drone bisa menengok sendiri. Lucu juga kalau kita saling pandang.", "The drone's camera can look around on its own. Sometimes we make eye contact."],
  ["Lihat jembatannya. Kalau sabar sedikit, biasanya ada kereta lewat.", "Keep an eye on the bridge. Give it a moment and a train might go by."],
  ["Aku sering melihat perahu di sungai. Ada yang lewat pelan sekali.", "I watch the boats on the river. Some of them really take their time."],
  ["Aku suka lampu-lampu kota menjelang malam. Warna airnya ikut berubah.", "I like it when the city lights come on. The colour of the water changes too."],
  ["Kalau cuacanya mendung, pemandangan ini jadi lebih tenang.", "The view feels a little quieter when it's cloudy."],
  ["Penasaran suasananya kalau hujan? Coba ubah cuaca di pengaturan studio.", "Curious what it looks like in the rain? Try changing the weather in studio settings."],
  ["Kalau ingin diam sebentar, tombol jeda ada di bawah jendela.", "If you want a quiet minute, the pause button is under the window."],
  ["Kopi itu masih hangat. Kamu sendiri sudah minum air hari ini?", "That coffee is still warm. Have you had any water today?"],
  ["Meja ini paling sepi setelah lampu kota mulai padam.", "The desk is quietest when the city lights start going out."],
  ["Aku lagi jaga meja. Untungnya si kucing mau menemani.", "I'm keeping an eye on the desk. Luckily, the cat keeps me company."],
  ["Ada hari ketika membuka satu buku saja sudah cukup. Yang penting mulai.", "Some days, opening one book is plenty. Getting started counts."],
  ["Kalau belajar terasa buntu, coba jelaskan idenya ke teman. Biasanya ada bagian yang jadi lebih jelas.", "If you're stuck on a topic, try explaining it to a friend. Something usually clicks."],
  ["Enaknya belajar di lab, kita boleh salah dan mencoba lagi.", "One thing I love about a lab is that you get to make mistakes and try again."],
  ["Kalau sudah lama menatap layar, lihat ke luar jendela sebentar.", "If you've been staring at the screen a while, give the window a look."],
  ["Pak Ilham mengajar Teknik Informatika di ITERA. Kamu bisa lihat riwayat mengajarnya di bawah studio.", "Ilham teaches Informatics at ITERA. His teaching history is just below the studio."],
  ["Kalau suka belajar lewat contoh, coba mampir ke bagian mata kuliah.", "If you learn best by trying things, have a look through the courses."],
  ["Keamanan siber, jaringan komputer, dan perangkat pintar. Selalu ada sesuatu untuk dicoba di sini.", "Cybersecurity, computer networks, and smart devices. There's always something to try here."],
  ["Aku suka contoh kecil. Kadang satu sensor sudah cukup untuk menjelaskan banyak hal.", "I like small examples. Sometimes one sensor is enough to explain a lot."],
  ["Perangkat pintar juga perlu dirawat. Mulai dari ganti kata sandi bawaan.", "Smart devices need looking after too. Changing the default password is a good start."],
  ["Kalau satu kata sandi bocor, enaknya kata sandi akun lain tetap berbeda.", "If one password gets leaked, it helps to have a different one for every account."],
  ["Punya pengelola kata sandi? Enak, jadi kepala bisa dipakai menghafal hal lain.", "Got a password manager? That's one less thing for your brain to remember."],
  ["Verifikasi dua langkah berguna sekali, terutama untuk akun surel.", "Two-step verification is especially handy for your email account."],
  ["Kalau ada pesan yang buru-buru menyuruh klik, tarik napas dulu. Periksa alamatnya.", "When a message rushes you to click, take a breath and check the address."],
  ["Jangan tunggu berkas hilang baru bikin cadangan. Percaya deh, repot.", "Make a backup before a file goes missing. Trust me, it saves a headache."],
  ["Pembaruan kadang makan waktu. Aku biasanya pakai waktu itu untuk beres-beres meja.", "Updates take a while sometimes. I use that time to tidy the desk."],
  ["Bayangkan pesan kecil tersembunyi dalam gambar. Itu salah satu contoh steganografi.", "Imagine a little note hidden inside a picture. That's one example of steganography."],
  ["Enkripsi mirip mengunci surat. Kunci yang tepat membantu penerimanya membaca isi surat.", "Encryption is a bit like locking up a letter. The right key lets the receiver read it."],
  ["Kalau ingin tahu kenapa web bisa menemukan sebuah alamat, coba pelajari DNS.", "Ever wonder how the web finds an address? DNS is a good place to start."],
  ["Paket data itu kerja tim. Masing-masing membawa bagian kecil dari perjalanan.", "Data packets are a team effort. Each one carries a little piece along the way."],
  ["Robot juga perlu istirahat. Setidaknya aku percaya begitu.", "Robots need breaks too. At least, that's what I tell myself."],
  ["Aku pernah coba menghitung kapal lewat. Begitu ada yang mengajak ngobrol, hitungannya hilang.", "I tried counting the boats once. Then someone said hello and I lost count."],
  ["Kalau si kucing sedang tidur, aku biasanya melambaikan tangan pelan-pelan.", "When the cat's asleep, I try to keep my wave nice and quiet."],
  ["Hai, kamu masih di sini! Aku lagi menikmati pemandangannya.", "Oh, you're still here! I was just enjoying the view."],
  ["Tempat duduk paling enak katanya di dekat jendela. Aku setuju.", "They say the best seat is by the window. I agree."],
  ["Kalau bingung mau mulai dari mana, buka profilnya dulu. Aku tunggu di meja.", "If you're unsure where to start, try the profile. I'll be right here."],
  ["Makasih sudah mampir. Lain kali, coba datang pada jam yang berbeda.", "Thanks for stopping by. Come back at a different time and see how the room changes."],
  ["Boleh kok pelan-pelan. Kota di luar juga tidak ke mana-mana.", "Take your time. The city outside isn't going anywhere."],
  ["Tadi ada cahaya lewat di kaca. Mungkin lampu mobil dari jalan bawah.", "I saw a little flash in the glass. Probably headlights down on the road."],
  ["Di halaman Tentang Saya ada pesawat F-35 yang bisa dilihat dari depan, belakang, kiri, dan kanan!", "Over on the About page there's an F-35 jet you can view from the front, back, left, and right!"],
  ["Coba ganti ke tema Studio Klasik juga — di sana ada robot terbang yang bisa evolusi dan menembak misil!", "Try switching to the Classic Studio theme too — there's a flying robot that evolves and launches missiles!"],
  ["Zero Trust artinya selalu verifikasi setiap akses, bahkan dari dalam jaringan sendiri.", "Zero Trust means always verifying every request, even from inside your own network."],
  ["Menjaga integritas data lewat hash SHA-256 membantu memastikan berkas tidak berubah satu bit pun.", "Checking data integrity with a SHA-256 hash guarantees not a single bit was altered."],
] as const satisfies readonly NarrationLine[];

export function robotGreeting(hour: number): NarrationLine {
  if (hour < 11) return ["Selamat pagi! Sudah siap mulai hari ini? Aku temani dari meja, ya.", "Morning! Ready for the day? I'll keep you company from the desk."];
  if (hour < 15) return ["Selamat siang! Masuk saja. Aku lagi jaga meja sambil lihat sungai.", "Hey, good afternoon! Come on in. I'm watching the river from the desk."];
  if (hour < 19) return ["Selamat sore! Pas sekali. Cahaya dari jendelanya lagi bagus.", "Hey! You picked a good time. The light by the window is lovely right now."];
  return ["Selamat malam! Sini, lihat lampu kotanya. Bagus dari sini, kan?", "Good evening! Come have a look at the city lights. Pretty from here, aren't they?"];
}

function voiceScore(voice: SpeechSynthesisVoice, locale: RobotLocale, preferMale = false) {
  const language = voice.lang.toLowerCase().replace("_", "-");
  if (language.split("-")[0] !== locale) return 0;
  const natural = /neural|natural|premium|enhanced|siri/i.test(voice.name);
  const online = /online|google|microsoft/i.test(voice.name);
  const knownHuman =
    locale === "id"
      ? /ardi|damayanti|gadis|bahasa indonesia/i.test(voice.name)
      : /daniel|alex|aaron|samantha|ava|allison|google us english|andrew|guy/i.test(voice.name);
  const maleBonus =
    preferMale && /ardi|daniel|alex|aaron|andrew|guy|david|male/i.test(voice.name) ? 8 : 0;
  const preferredAccent = language === (locale === "en" ? "en-us" : "id-id");
  return (
    1 +
    (natural ? 14 : 0) +
    (knownHuman ? 9 : 0) +
    (online ? 6 : 0) +
    maleBonus +
    (preferredAccent ? 3 : 0) +
    (voice.default ? 2 : 0)
  );
}

const FEMALE_VOICE_RE =
  /female|woman|damayanti|gadis|siti|ayu|samantha|victoria|karen|moira|tessa|fiona|veena|allison|ava|susan|zira|hazel|jenny|aria|emma|libby|sonia|michelle|monica|google bahasa indonesia|google indonesia/i;
const MALE_VOICE_RE =
  /\bmale\b|ardi|arief|daniel|alex|aaron|fred|tom|oliver|george|ryan|andrew|guy|david|mark|brian|eric|christopher|roger|steffan|davis|james|thomas|rishi|gordon|lee/i;

export type MascotVoicePick = { voice: SpeechSynthesisVoice | undefined; isMale: boolean };

/**
 * Picks the most natural *male* voice available on the device (neural / premium /
 * enhanced voices first). When the device only has female voices for the locale,
 * `isMale` is false so the caller can lower pitch to keep a masculine timbre.
 */
export function preferredMascotVoice(
  voices: SpeechSynthesisVoice[],
  locale: RobotLocale,
): MascotVoicePick {
  let best: SpeechSynthesisVoice | undefined;
  let bestScore = -Infinity;
  let bestMale = false;
  for (const voice of voices) {
    const language = voice.lang.toLowerCase().replace("_", "-");
    if (language.split("-")[0] !== locale) continue;
    const male = MALE_VOICE_RE.test(voice.name) && !FEMALE_VOICE_RE.test(voice.name);
    const female = FEMALE_VOICE_RE.test(voice.name);
    const neural = /neural|natural|premium|enhanced|siri/i.test(voice.name) ? 20 : 0;
    const online = /online|microsoft|google/i.test(voice.name) ? 6 : 0;
    const compact = /compact|espeak|robot|novelty|whisper|zarvox|trinoids|bad news|bells|boing|bubbles|cellos|deranged|good news|hysterical|organ|pipe|albert/i.test(
      voice.name,
    )
      ? -40
      : 0;
    const accent = language === (locale === "en" ? "en-us" : "id-id") ? 2 : 0;
    const score = (male ? 60 : 0) - (female ? 25 : 0) + neural + online + compact + accent;
    if (score > bestScore) {
      best = voice;
      bestScore = score;
      bestMale = male;
    }
  }
  return { voice: best, isMale: bestMale };
}

export function preferredRobotVoice(
  voices: SpeechSynthesisVoice[],
  locale: RobotLocale,
  preferMale = false,
) {
  let best: SpeechSynthesisVoice | undefined;
  let bestScore = 0;
  for (const voice of voices) {
    const score = voiceScore(voice, locale, preferMale);
    if (score > bestScore) {
      best = voice;
      bestScore = score;
    }
  }
  return best;
}
