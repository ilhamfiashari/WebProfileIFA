export type RobotLocale = "id" | "en";
type Line = readonly [indonesian: string, english: string];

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
] as const satisfies readonly Line[];

export function robotGreeting(hour: number): Line {
  if (hour < 11) return ["Selamat pagi! Sudah siap mulai hari ini? Aku temani dari meja, ya.", "Morning! Ready for the day? I'll keep you company from the desk."];
  if (hour < 15) return ["Selamat siang! Masuk saja. Aku lagi jaga meja sambil lihat sungai.", "Hey, good afternoon! Come on in. I'm watching the river from the desk."];
  if (hour < 19) return ["Selamat sore! Pas sekali. Cahaya dari jendelanya lagi bagus.", "Hey! You picked a good time. The light by the window is lovely right now."];
  return ["Selamat malam! Sini, lihat lampu kotanya. Bagus dari sini, kan?", "Good evening! Come have a look at the city lights. Pretty from here, aren't they?"];
}

function voiceScore(voice: SpeechSynthesisVoice, locale: RobotLocale) {
  const language = voice.lang.toLowerCase().replace("_", "-");
  if (language.split("-")[0] !== locale) return 0;
  const natural = /neural|natural|premium|enhanced/i.test(voice.name);
  const online = /online|google/i.test(voice.name);
  const preferredAccent = language === (locale === "en" ? "en-us" : "id-id");
  return 1 + (natural ? 12 : 0) + (online ? 5 : 0) + (preferredAccent ? 3 : 0) + (voice.default ? 2 : 0);
}

export function preferredRobotVoice(voices: SpeechSynthesisVoice[], locale: RobotLocale) {
  let best: SpeechSynthesisVoice | undefined;
  let bestScore = 0;
  for (const voice of voices) {
    const score = voiceScore(voice, locale);
    if (score > bestScore) {
      best = voice;
      bestScore = score;
    }
  }
  return best;
}
