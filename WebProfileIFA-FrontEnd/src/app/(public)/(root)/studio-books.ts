import type { DiagramId } from "./StudioBookDiagram";
import type { Subject } from "./studio-titles";

// Each chapter forms one open book spread:
// Left page  = international textbook theory, diagram, and formula/listing.
// Right page = worked example problem (contoh soal), practice exercise, and reference.
type Text = [id: string, en: string];

export type Chapter = {
  title: Text;
  textbook: Text;
  diagram: DiagramId;
  diagramCaption: Text;
  lesson: Text;
  explanation: Text;
  listing: string | Text;
  example: Text;
  worked: Text;
  question: Text;
  answer: Text;
  source: [name: string, url: string];
};

type Volume = {
  subtitle: Text;
  referenceBook: Text;
  preface: Text;
  chapters: Chapter[];
};

export const library: Record<Subject, Volume> = {
  networks: {
    subtitle: ["Dari lapisan protokol hingga sistem IoT", "From protocol layers to IoT systems"],
    referenceBook: [
      "Acuan: Kurose & Ross (Computer Networking: A Top-Down Approach, 8th Ed.) · Tanenbaum",
      "Reference: Kurose & Ross (Computer Networking: A Top-Down Approach, 8th Ed.) · Tanenbaum",
    ],
    preface: [
      "Setiap kali kamu membuka halaman web atau sensor di atap kampus mengirim angka suhu, data harus melewati rangkaian lapisan jaringan yang rapi. Buku saku ini merangkum fondasi Jaringan Komputer mengikuti alur top-down standar kuliah internasional—lengkap dengan teori inti, diagram, contoh soal hitungan, dan latihan singkat.",
      "Every time you open a web page or a rooftop sensor reports a temperature reading, data travels through a disciplined stack of network layers. This pocket volume distils standard university networking foundations—complete with core theory, visual diagrams, worked calculations, and self-check exercises.",
    ],
    chapters: [
      {
        title: ["Arsitektur Berlapis & Enkapsulasi", "Layered Architecture & Encapsulation"],
        textbook: ["Kurose & Ross · Bab 1 (§1.5)", "Kurose & Ross · Ch. 1 (§1.5)"],
        diagram: "net-layers",
        diagramCaption: [
          "Gambar 1.1 — Proses penambahan header (enkapsulasi) di setiap lapisan TCP/IP.",
          "Figure 1.1 — Header encapsulation across the TCP/IP protocol stack.",
        ],
        lesson: [
          "Mengapa jaringan komputer tidak dibangun sebagai satu program raksasa? Karena memecahnya ke dalam lapisan (Application, Transport, Network, Link, dan Physical) membuat tiap bagian bisa berkembang sendiri tanpa merusak lapisan lain. Model TCP/IP inilah tulang punggung Internet modern.",
          "Why isn't a computer network built as one giant piece of software? Splitting it into layers—Application, Transport, Network, Link, and Physical—lets each layer evolve independently. This TCP/IP stack is the backbone of the modern Internet.",
        ],
        explanation: [
          "Saat data turun dari aplikasi menuju kabel atau gelombang radio, tiap lapisan membungkusnya dengan header sendiri—proses ini disebut enkapsulasi. Pesan aplikasi menjadi segmen di Transport, datagram di Network, lalu frame di Link. Di sisi penerima, bungkus itu dibuka satu per satu (dekapsulasi).",
          "As data moves down from the application toward the wire or radio link, each layer wraps it with its own header—a process called encapsulation. An application message becomes a Transport segment, a Network datagram, and finally a Link frame. At the receiver, the headers are stripped off in reverse order.",
        ],
        listing: [
          "Aplikasi  → Pesan (HTTP/MQTT)\nTranspor  → Segmen (TCP +20 B)\nJaringan  → Datagram (IPv4 +20 B)\nTautan    → Frame (Ethernet +18 B)",
          "Application → Message (HTTP/MQTT)\nTransport   → Segment (TCP +20 B)\nNetwork     → Datagram (IPv4 +20 B)\nLink        → Frame (Ethernet +18 B)",
        ],
        example: [
          "Contoh Soal: Menghitung Total Ukuran Frame",
          "Worked Problem: Computing Total Frame Size",
        ],
        worked: [
          "Sebuah sensor mengirim payload JSON sebesar 100 byte lewat TCP dan IPv4 di atas Ethernet (header TCP 20 B, IPv4 20 B, header+trailer Ethernet 18 B). Berapa total ukuran frame dan efisiensinya? Total = 100 + 20 + 20 + 18 = 158 byte. Efisiensi muatan = 100 / 158 = 63,3%. Sisanya (36,7%) adalah overhead kontrol agar paket tiba utuh.",
          "A sensor sends a 100-byte JSON payload over TCP, IPv4, and Ethernet (20 B TCP, 20 B IPv4, 18 B Ethernet header+FCS). What is the total frame size and payload efficiency? Total = 100 + 20 + 20 + 18 = 158 bytes. Efficiency = 100 / 158 = 63.3%; the remaining 36.7% is protocol control overhead.",
        ],
        question: [
          "Jika payload sensor hanya 10 byte (header sama: 58 byte), apakah lebih hemat mengirim 10 bacaan terpisah atau digabung jadi 1 paket 100 byte?",
          "With a 10-byte reading (58 B overhead), is it more efficient to send 10 separate packets or batch them into one 100-byte payload?",
        ],
        answer: [
          "Jauh lebih hemat digabung. Sepuluh paket terpisah memakan 10 × (10 + 58) = 680 byte, sedangkan satu paket gabungan hanya 158 byte—menghemat lebih dari 76% trafik jaringan.",
          "Batching is far more efficient. Ten separate packets cost 10 × (10 + 58) = 680 bytes, whereas one batched packet takes only 158 bytes—saving over 76% of network traffic.",
        ],
        source: [
          "Kurose & Ross (8th Ed.) · RFC 1122",
          "https://www.rfc-editor.org/rfc/rfc1122.html",
        ],
      },
      {
        title: ["Pengalamatan IPv4, CIDR & Subnetting", "IPv4 Addressing, CIDR & Subnetting"],
        textbook: [
          "Kurose & Ross · Bab 4 (§4.3) · RFC 4632",
          "Kurose & Ross · Ch. 4 (§4.3) · RFC 4632",
        ],
        diagram: "net-cidr",
        diagramCaption: [
          "Gambar 1.2 — Pembagian blok 192.0.2.0/24 menjadi empat subnet /26.",
          "Figure 1.2 — Partitioning 192.0.2.0/24 into four /26 subnets.",
        ],
        lesson: [
          "Setiap antarmuka di jaringan IP butuh alamat unik agar paket tidak salah kamar. Dengan skema CIDR (Classless Inter-Domain Routing), batas antara porsi jaringan dan porsi host ditulis dengan notasi a.b.c.d/x—jauh lebih fleksibel dibandingkan kelas A/B/C lama.",
          "Every interface on an IP network needs a unique address so packets reach the right destination. Under CIDR (Classless Inter-Domain Routing), the split between network prefix and host bits is written a.b.c.d/x—far more flexible than legacy classful addressing.",
        ],
        explanation: [
          "Pada prefiks /26, 26 bit pertama mengunci identitas subnet dan 6 bit sisanya tersedia untuk alamat lokal, menghasilkan 2⁶ = 64 alamat. Dalam subnet standar, alamat pertama adalah Network ID dan alamat terakhir adalah Broadcast, sehingga jumlah host aktif adalah 2^(32−x) − 2 = 62 perangkat.",
          "A /26 prefix fixes the first 26 bits for the subnet and leaves 6 host bits, giving 2⁶ = 64 addresses. In a standard subnet, the first address is the Network ID and the last is Broadcast, leaving 2^(32−x) − 2 = 62 usable host addresses.",
        ],
        listing:
          "Sensor   : 192.0.2.70/26\nMask     : 255.255.255.192\nGateway  : 192.0.2.65\nServer   : 192.0.2.130",
        example: [
          "Contoh Soal: Menentukan Subnet & Arah Paket",
          "Worked Problem: Finding Subnet Bounds & Next Hop",
        ],
        worked: [
          "Diketahui sensor beralamat 192.0.2.70/26 ingin mengirim data ke server 192.0.2.130. Apakah paket dikirim langsung atau lewat gateway .65? Langkah: ukuran blok /26 adalah 64 (.0, .64, .128, .192). Maka .70 masuk blok 192.0.2.64–192.0.2.127, sedangkan .130 berada di blok berikutnya (.128–.191). Karena beda subnet, frame diarahkan ke gateway .65, sementara IP tujuan paket tetap .130.",
          "Sensor 192.0.2.70/26 wants to reach server 192.0.2.130. Does it send directly or via gateway .65? Step: /26 blocks increment by 64 (.0, .64, .128, .192). So .70 belongs to .64–.127 while .130 sits in .128–.191. Different subnets mean the link frame goes to gateway .65, while the IP packet still keeps .130 as its destination.",
        ],
        question: [
          "Sebuah lab membutuhkan 25 alamat IP aktif untuk perangkat IoT. Prefiks CIDR terkecil apa yang cukup, dan berapa alamat yang tersisa?",
          "A lab needs 25 active host IPs for IoT nodes. What is the smallest CIDR prefix that fits, and how many usable host IPs remain?",
        ],
        answer: [
          "Gunakan /27 (5 bit host → 2⁵ − 2 = 30 host aktif). Prefiks /28 hanya memberi 14 host sehingga kurang. Dari 30 alamat aktif, tersisa 5 alamat cadangan.",
          "Use /27 (5 host bits → 2⁵ − 2 = 30 usable hosts). A /28 only provides 14 hosts. That leaves 5 spare host addresses.",
        ],
        source: ["RFC 4632 · CIDR", "https://www.rfc-editor.org/rfc/rfc4632.html"],
      },
      {
        title: ["Domain Name System (DNS) & Caching", "Domain Name System (DNS) & Caching"],
        textbook: [
          "Kurose & Ross · Bab 2 (§2.4) · RFC 1034",
          "Kurose & Ross · Ch. 2 (§2.4) · RFC 1034",
        ],
        diagram: "net-dns",
        diagramCaption: [
          "Gambar 1.3 — Alur resolusi DNS berjenjang dari klien ke server otoritatif beserta TTL cache.",
          "Figure 1.3 — Hierarchical DNS resolution from client to authoritative server with TTL caching.",
        ],
        lesson: [
          "Manusia jauh lebih mudah mengingat nama seperti lab.itera.ac.id daripada deretan angka IP. DNS bekerja layaknya buku telepon terdistribusi berskala global yang menerjemahkan nama domain menjadi alamat IPv4 (record A), IPv6 (AAAA), atau alias (CNAME).",
          "People remember names like lab.itera.ac.id far more easily than numeric IP addresses. DNS acts as a globally distributed directory that maps domain names to IPv4 (A), IPv6 (AAAA), or alias (CNAME) records.",
        ],
        explanation: [
          "Agar server Root dan TLD tidak kebanjiran permintaan, resolver lokal menyimpan jawaban di cache selama durasi TTL (Time To Live) dalam detik. Catatan penting yang sering mengecoh saat migrasi server: setiap permintaan baru tidak me-reset hitungan mundur TTL, melainkan meneruskan sisa waktunya.",
          "To keep Root and TLD servers from drowning in queries, local resolvers cache answers for the record's TTL (Time To Live) in seconds. A classic pitfall during server migration: fresh client lookups do not reset the TTL timer—they inherit whatever seconds remain.",
        ],
        listing:
          "08:00:00  lab.example.  300  IN  A  192.0.2.130\n08:02:00  Authoritative updated  →  192.0.2.210\n08:03:30  Local resolver cache   →  TTL tersisa 90 dtk",
        example: [
          "Contoh Soal: Menghitung Masa Transisi Migrasi IP",
          "Worked Problem: Planning a Zero-Surprise IP Cutover",
        ],
        worked: [
          "Resolver kampus menerima catatan A dengan TTL 300 detik pada 08.00. Pukul 08.02, admin mengganti IP server di DNS otoritatif. Pukul 08.03.30, mahasiswa membuka situs—IP mana yang didapat? Karena 210 detik baru berlalu sejak 08.00, sisa TTL masih 300 − 210 = 90 detik. Mahasiswa tetap diarahkan ke IP lama sampai 08.05.00.",
          "A campus resolver caches an A record with a 300-second TTL at 08:00. At 08:02 the operator updates the authoritative server IP. At 08:03:30 a student loads the site—which IP is returned? Only 210 seconds have passed, leaving 90 seconds of TTL. The student still hits the old IP until 08:05:00.",
        ],
        question: [
          "Jika TTL saat ini 3600 detik (1 jam) dan kamu berencana pindah server besok pukul 10.00, kapan waktu paling lambat menurunkan TTL menjadi 60 detik?",
          "If your current TTL is 3600 seconds (1 hour) and you plan to cut over tomorrow at 10:00, what is the latest time to lower the TTL to 60 seconds?",
        ],
        answer: [
          "Paling lambat pukul 09.00 (satu kali durasi TTL lama sebelum migrasi), supaya semua resolver di internet yang masih menyimpan cache 1 jam sempat kedaluwarsa sebelum pukul 10.00.",
          "No later than 09:00 (at least one full old-TTL window before cutover), giving every resolver holding the 1-hour cached copy time to expire before 10:00.",
        ],
        source: ["RFC 1034 · DNS Concepts", "https://www.rfc-editor.org/rfc/rfc1034.html"],
      },
      {
        title: ["Tabel Routing & Longest Prefix Match", "Routing Tables & Longest Prefix Match"],
        textbook: ["Kurose & Ross · Bab 4–5 (§4.2, §5.2)", "Kurose & Ross · Ch. 4–5 (§4.2, §5.2)"],
        diagram: "net-routing",
        diagramCaption: [
          "Gambar 1.4 — Router memilih entri dengan panjang prefiks terpanjang (paling spesifik).",
          "Figure 1.4 — Routers forward packets using the longest matching prefix.",
        ],
        lesson: [
          "Dalam buku Kurose & Ross, kerja router dipisahkan menjadi dua bidang: Control Plane (menghitung jalur terbaik lewat algoritma seperti Link-State Dijkstra / OSPF) dan Data Plane (meneruskan paket secepat mungkin memakai tabel forwarding lokal).",
          "Kurose & Ross split router work into two planes: the Control Plane (computing optimal paths via algorithms like Link-State Dijkstra / OSPF) and the Data Plane (forwarding each arriving packet at line speed using the local forwarding table).",
        ],
        explanation: [
          "Ketika satu alamat IP cocok dengan beberapa baris di tabel forwarding sekaligus, router tidak melihat urutan baris teratas. Router selalu menerapkan aturan Longest Prefix Match (LPM): prefiks dengan bit jaringan paling panjang menang karena mewakili jaringan paling spesifik. Rute bawaan 0.0.0.0/0 menjadi pilihan terakhir jika tak ada yang lebih spesifik.",
          "When a destination IP matches several forwarding entries at once, row order does not decide. Routers always apply the Longest Prefix Match (LPM) rule: the entry with the most matching prefix bits wins because it is the most specific. The default route 0.0.0.0/0 acts as a catch-all fallback.",
        ],
        listing:
          "Prefiks           Antarmuka\n0.0.0.0/0         → Port A (Default)\n192.0.2.0/24      → Port B (Gedung Lab)\n192.0.2.128/26    → Port C (Rak Server)",
        example: [
          "Contoh Soal: Menentukan Port Keluar Router",
          "Worked Problem: Selecting the Outgoing Interface",
        ],
        worked: [
          "Tiga paket tiba menuju 192.0.2.130, 192.0.2.200, dan 198.51.100.8. (1) .130 cocok dengan /0, /24, dan /26 (.128–.191) → terpanjang adalah /26, keluar Port C. (2) .200 di luar /26 namun masih di dalam /24 → keluar Port B. (3) 198.51.100.8 hanya cocok /0 → keluar Port A.",
          "Three packets arrive for 192.0.2.130, 192.0.2.200, and 198.51.100.8. (1) .130 matches /0, /24, and /26 (.128–.191) → /26 is longest, exit Port C. (2) .200 falls outside /26 but inside /24 → exit Port B. (3) 198.51.100.8 matches only /0 → exit Port A.",
        ],
        question: [
          "Jika kabel pada Port C putus sehingga entri 192.0.2.128/26 ditarik dari tabel, ke mana paket tujuan 192.0.2.130 diteruskan?",
          "If link C goes down and 192.0.2.128/26 is withdrawn, which interface handles packets for 192.0.2.130?",
        ],
        answer: [
          "Paket jatuh ke entri terpanjang berikutnya yang cocok, yaitu 192.0.2.0/24 melalui Port B (asalkan jalur B memang memiliki rute cadangan menuju rak server).",
          "It falls back to the next longest match, 192.0.2.0/24 via Port B (assuming Port B actually has an alternate path to the server rack).",
        ],
        source: [
          "RFC 4632 · §5 Forwarding",
          "https://www.rfc-editor.org/rfc/rfc4632.html#section-5",
        ],
      },
      {
        title: ["Transport Andal: TCP Sequence & ACK", "Reliable Transport: TCP Sequence & ACK"],
        textbook: [
          "Kurose & Ross · Bab 3 (§3.5) · RFC 9293",
          "Kurose & Ross · Ch. 3 (§3.5) · RFC 9293",
        ],
        diagram: "net-tcp",
        diagramCaption: [
          "Gambar 1.5 — Penerima TCP menahan segmen yang datang mendahului celah sambil mengirim Duplicate ACK.",
          "Figure 1.5 — A TCP receiver buffers out-of-order bytes and sends a Duplicate ACK for the missing byte.",
        ],
        lesson: [
          "Lapisan IP hanya berjanji best-effort: paket bisa hilang, terbalik urutannya, atau datang ganda. TCP menutup celah itu dengan jabat tangan 3 arah (SYN, SYN-ACK, ACK), penomoran setiap byte data, pengakuan kumulatif (ACK), serta pengendalian kemacetan (AIMD).",
          "The IP layer only offers best-effort delivery: packets can drop, reorder, or duplicate. TCP bridges that gap with a three-way handshake (SYN, SYN-ACK, ACK), byte-level sequence numbers, cumulative ACKs, and AIMD congestion control.",
        ],
        explanation: [
          "Nomor Sequence menandai indeks byte pertama dalam segmen, sedangkan ACK kumulatif memberitahu pengirim nomor byte berikutnya yang masih ditunggu. Jika ada segmen meloncat di tengah jalan, penerima menyimpannya di buffer tetapi tetap mengirim Duplicate ACK untuk byte yang hilang. Tiga Duplicate ACK memicu Fast Retransmit tanpa harus menunggu timeout.",
          "A Sequence number marks the first byte of a segment, while a cumulative ACK announces the next byte still expected. When a segment arrives past a gap, the receiver buffers it and repeats the ACK for the missing byte. Three Duplicate ACKs trigger Fast Retransmit before the timeout even fires.",
        ],
        listing:
          "Segmen 1 : Seq 1001..1100 (100 B) → ACK 1101\nSegmen 2 : Seq 1101..1200         ✕ Hilang\nSegmen 3 : Seq 1201..1300 (100 B) → Dup ACK 1101\nKirim ulang Seq 1101..1200        → ACK 1301",
        example: [
          "Contoh Soal: Menghitung Nilai ACK Setelah Celah Terisi",
          "Worked Problem: Computing Cumulative ACK After Gap Recovery",
        ],
        worked: [
          "Host A mengirim tiga segmen berukuran masing-masing 100 byte mulai dari Seq 1001. Segmen kedua (1101–1200) hilang di jalan, sedangkan segmen ketiga (1201–1300) tiba mulus. Saat segmen ketiga tiba, Host B membalas ACK 1101 (karena 1101 belum masuk). Begitu segmen kedua dikirim ulang dan tiba, byte 1001–1300 lengkap berurutan, sehingga ACK langsung meloncat ke 1301.",
          "Host A sends three 100-byte segments starting at Seq 1001. Segment 2 (1101–1200) is lost while Segment 3 (1201–1300) arrives safely. Host B responds with ACK 1101 (still waiting for 1101). Once Segment 2 is retransmitted and arrives, bytes 1001–1300 are contiguous, so the cumulative ACK jumps straight to 1301.",
        ],
        question: [
          "Apakah menerima ACK 1301 dari TCP berarti aplikasi database di server pasti sudah selesai menyimpan datanya ke disk?",
          "Does receiving TCP ACK 1301 guarantee that the server's database application has already committed the data to disk?",
        ],
        answer: [
          "Belum tentu. ACK 1301 hanya membuktikan kernel/TCP penerima sudah menerima byte tersebut ke buffer. Untuk jaminan tersimpan di aplikasi, protokol aplikasi (mis. HTTP 200 atau MQTT PUBACK) harus mengirim konfirmasinya sendiri.",
          "No. ACK 1301 only confirms the receiver's TCP stack buffered the bytes. End-to-end persistence requires an application-level acknowledgement (e.g. HTTP 200 or MQTT PUBACK).",
        ],
        source: ["RFC 9293 · TCP Specification", "https://www.rfc-editor.org/rfc/rfc9293.html"],
      },
      {
        title: ["Protokol IoT: MQTT, Broker & QoS", "IoT Protocols: MQTT, Broker & QoS"],
        textbook: ["OASIS MQTT 5.0 · Arsitektur IoT", "OASIS MQTT 5.0 · IoT Architecture"],
        diagram: "net-mqtt",
        diagramCaption: [
          "Gambar 1.6 — Pola Publish-Subscribe memisahkan sensor pengirim dari banyak pelanggan sekaligus.",
          "Figure 1.6 — Publish-Subscribe decouples sensor publishers from multiple independent subscribers.",
        ],
        lesson: [
          "Perangkat IoT seperti ESP32 memiliki baterai dan RAM terbatas, sehingga protokol web biasa sering terlalu berat. MQTT memakai pola Publish-Subscribe dengan header minimal 2 byte: sensor cukup mengirim data ke topik di Broker, lalu banyak layanan (grafik realtime, basis data, notifikasi) bisa berlangganan tanpa saling mengenal.",
          "IoT nodes such as ESP32 have tight battery and RAM budgets, making full HTTP too heavy. MQTT uses a lightweight Publish-Subscribe pattern (minimum 2-byte header): sensors publish to a topic on a Broker, and dashboards, databases, or alert workers subscribe independently.",
        ],
        explanation: [
          "MQTT menyediakan tiga tingkat Quality of Service: QoS 0 (kirim sekali tanpa konfirmasi), QoS 1 (minimal sekali—bisa terjadi pengiriman ganda jika PUBACK hilang), dan QoS 2 (tepat sekali dengan 4 langkah jabat tangan). Di lapangan, QoS 1 paling populer asalkan penerima menerapkan operasi idempoten memakai ID alat + sesi + nomor urut.",
          "MQTT offers three Quality of Service levels: QoS 0 (at most once), QoS 1 (at least once—duplicates can occur if PUBACK drops), and QoS 2 (exactly once via a 4-step handshake). In practice, QoS 1 paired with idempotent deduplication (device + session + sequence) hits the sweet spot between reliability and speed.",
        ],
        listing:
          'Topic   : lab/roof/temperature\nPayload : {"dev":"A7", "sess":3, "seq":42, "c":28.0}\nFilter  : lab/+/temperature (1 level) · lab/# (semua)',
        example: [
          "Contoh Soal: Menangani Pesan Duplikat pada QoS 1",
          "Worked Problem: Deduplicating QoS 1 Retransmissions",
        ],
        worked: [
          "Sensor A7 (sesi 3) mengirim bacaan dengan QoS 1, namun sinyal Wi-Fi sempat putus sehingga database menerima urutan seq: 41, 42, 42, 43. Berapa banyak pengukuran yang valid? Jawab: hanya 3 pengukuran (41, 42, 43). Dengan memasang UNIQUE KEY pada (device_id, session_id, seq), baris seq 42 kedua otomatis diabaikan sehingga rata-rata suhu tidak bias.",
          "Sensor A7 (session 3) publishes with QoS 1 over flaky Wi-Fi, and the database receives sequence numbers 41, 42, 42, 43. How many unique readings occurred? Exactly 3 (41, 42, 43). Adding a UNIQUE KEY on (device_id, session_id, seq) drops the duplicate seq 42 cleanly so averages stay unbiased.",
        ],
        question: [
          "Mengapa kita tidak boleh membuang data hanya karena dua pesan berturut-turut sama-sama bernilai 28 °C?",
          "Why shouldn't we discard a message simply because two consecutive readings both say 28 °C?",
        ],
        answer: [
          "Suhu ruangan memang wajar bertahan di 28 °C selama beberapa menit. Dua pembacaan dengan nomor urut (seq) berbeda adalah sampel sah yang berbeda waktu, bukan duplikat jaringan.",
          "Room temperature naturally stays at 28 °C for minutes. Two readings with different sequence numbers are distinct valid samples, not network duplicates.",
        ],
        source: ["OASIS · MQTT 5.0 Standard", "https://mqtt.org/mqtt-specification/"],
      },
    ],
  },

  python: {
    subtitle: [
      "Kriptografi terapan & rekayasa perangkat lunak aman",
      "Applied cryptography & secure software engineering",
    ],
    referenceBook: [
      "Acuan: Stallings (Cryptography and Network Security, 8th Ed.) · Anderson · OWASP",
      "Reference: Stallings (Cryptography and Network Security, 8th Ed.) · Anderson · OWASP",
    ],
    preface: [
      "Keamanan sistem bukan sekadar memasang firewall di luar—ia dimulai dari cara kita menulis kode yang memvalidasi masukan, menjaga integritas berkas, dan melindungi kunci rahasia. Lima bab berikut merangkum konsep standar buku keamanan internasional yang langsung bisa kamu uji memakai pustaka standar Python 3.",
      "System security isn't just a perimeter firewall—it begins in how we validate inputs, verify file integrity, and handle cryptographic keys. These five chapters pair classic international security textbooks with small, verifiable Python 3 experiments.",
    ],
    chapters: [
      {
        title: ["Triad CIA & Validasi Batas Masukan", "CIA Triad & Input Boundary Validation"],
        textbook: [
          "Stallings · Bab 1 (§1.2) · OWASP ASVS",
          "Stallings · Ch. 1 (§1.2) · OWASP ASVS",
        ],
        diagram: "sec-cia",
        diagramCaption: [
          "Gambar 2.1 — Tiga pilar keamanan (CIA) dan lapisan penyaring di batas kepercayaan sistem.",
          "Figure 2.1 — The CIA security triad and trust-boundary input filtering.",
        ],
        lesson: [
          "Hampir seluruh perancangan keamanan informasi bertumpu pada Triad CIA: Confidentiality (hanya pihak berhak yang bisa membaca), Integrity (data tidak diubah diam-diam), dan Availability (layanan tetap berjalan saat dibutuhkan). Serangan sering masuk lewat satu titik lemah: aplikasi terlalu percaya pada masukan dari luar.",
          "Nearly all information security rests on the CIA Triad: Confidentiality (only authorised parties read data), Integrity (data isn't silently altered), and Availability (systems stay reachable). Most breaches exploit one simple mistake: trusting unvalidated input across a trust boundary.",
        ],
        explanation: [
          "Menurut pedoman OWASP, validasi harus mengikuti prinsip allowlist: batasi ukuran payload dulu (mencegah DoS memori), pastikan struktur dan tipe data persis sesuai kontrak, lalu cek rentang nilainya. Di Python ada jebakan klasik: bool adalah turunan dari int, sehingga isinstance(True, int) bernilai True!",
          "Under OWASP guidelines, validation follows an allowlist approach: cap payload size first (preventing memory DoS), enforce exact data types, then check domain bounds. Python has a classic trap here: bool inherits from int, so isinstance(True, int) evaluates to True!",
        ],
        listing: `import json
raw = '{"c": 28}'
row = json.loads(raw)
c = row.get("c") if isinstance(row, dict) else None
ok = type(c) is int and -20 <= c <= 60
print(ok)  # True untuk 28, False untuk true`,
        example: [
          "Contoh Soal: Menangkap Jebakan Tipe Boolean di JSON",
          "Worked Problem: Catching the JSON Boolean Trap",
        ],
        worked: [
          'Misal penyerang mengirim {"c": true} ke endpoint suhu. Python menerjemahkan true menjadi True (yang secara numerik bernilai 1). Jika kode memakai isinstance(c, int), maka True lolos dan tercatat sebagai suhu 1 °C! Dengan memakai pemeriksaan ketat type(c) is int, nilai True langsung ditolak (False).',
          'Suppose an attacker sends {"c": true} to a temperature endpoint. Python parses true as True (numerically 1). Code using isinstance(c, int) accepts it and logs 1 °C! Switching to a strict type(c) is int check cleanly rejects it as False.',
        ],
        question: [
          "Apa kelemahan kode `if c and -20 <= c <= 60:` ketika sensor mengirim suhu valid 0 °C?",
          "What goes wrong with `if c and -20 <= c <= 60:` when a sensor reports a valid reading of 0 °C?",
        ],
        answer: [
          "Di Python, angka 0 dianggap falsy, sehingga ekspresi `if c` akan menolak suhu 0 °C padahal itu data sah. Selalu cek secara eksplisit `type(c) is int`.",
          "In Python, 0 is falsy, so `if c` silently discards a valid 0 °C measurement. Always check `type(c) is int` explicitly.",
        ],
        source: [
          "OWASP · Input Validation",
          "https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html",
        ],
      },
      {
        title: [
          "Fungsi Hash Kriptografi & Efek Longsoran",
          "Cryptographic Hash & Avalanche Effect",
        ],
        textbook: ["Stallings · Bab 11 · NIST FIPS 180-4", "Stallings · Ch. 11 · NIST FIPS 180-4"],
        diagram: "sec-hash",
        diagramCaption: [
          "Gambar 2.2 — Perubahan 1 byte (\\r) mengubah sekitar separuh bit keluaran SHA-256.",
          "Figure 2.2 — A single extra byte (\\r) flips roughly half of all SHA-256 output bits.",
        ],
        lesson: [
          "Fungsi hash kriptografi seperti SHA-256 memetakan data berapa pun panjangnya menjadi sidik jari tetap 256 bit (64 karakter heksadesimal). Stallings menetapkan tiga syarat mutlak: satu arah (preimage resistant), sulit mencari masukan lain dengan hash sama (second-preimage), dan tahan tabrakan (collision resistant).",
          "A cryptographic hash such as SHA-256 maps arbitrarily large data into a fixed 256-bit fingerprint (64 hex characters). Stallings defines three core properties: one-way (preimage resistance), second-preimage resistance, and collision resistance.",
        ],
        explanation: [
          "Ciri khas hash yang baik adalah avalanche effect (efek longsoran): mengubah 1 bit saja di masukan membuat ~50% bit keluaran berubah acak. Karena itu hash ideal untuk mendeteksi korupsi arsip—asalkan berkas selalu dibaca dalam mode biner agar perbedaan akhir baris (\\n vs \\r\\n) ikut terdeteksi.",
          "A hallmark of a strong hash is the avalanche effect: flipping a single input bit changes roughly 50% of the output bits unpredictably. That makes hashes ideal for detecting file tampering—provided files are read in binary mode so line-ending differences (\\n vs \\r\\n) aren't hidden.",
        ],
        listing: `from hashlib import sha256
a = b"A7,28\\n"
b = b"A7,28\\r\\n"
print(sha256(a).hexdigest()[:16])
print(sha256(b).hexdigest()[:16])
print(sha256(a).digest() == sha256(b).digest())`,
        example: [
          "Contoh Soal: Menghitung Panjang Bit & Mendeteksi 1 Byte Tambahan",
          "Worked Problem: Digest Sizing & Detecting One Extra Byte",
        ],
        worked: [
          "Dua berkas CSV tampak identik saat dibuka di teks editor, tetapi hash SHA-256 keduanya berbeda total. Mengapa? Berkas pertama (Linux) berakhir dengan \\n (6 byte), sedangkan berkas kedua (Windows) memakai \\r\\n (7 byte). Karena 1 karakter heksa = 4 bit, SHA-256 menghasilkan 256 / 4 = 64 karakter hex yang langsung membongkar perbedaan 1 byte itu.",
          "Two CSV exports look identical in a text editor, yet their SHA-256 digests differ completely. Why? The Linux copy ends with \\n (6 bytes) while the Windows copy uses \\r\\n (7 bytes). Since 1 hex character encodes 4 bits, SHA-256 produces 256 / 4 = 64 hex characters that immediately expose that single byte.",
        ],
        question: [
          "Mengapa SHA-256 polos TIDAK cukup untuk membuktikan berkas tidak dimodifikasi oleh penyerang jika hash dan berkas disimpan di server yang sama?",
          "Why is plain SHA-256 NOT enough to prove a file wasn't tampered with if both the file and its hash sit on the same server?",
        ],
        answer: [
          "SHA-256 tidak memakai kunci rahasia. Penyerang yang bisa mengganti berkas juga bisa menghitung ulang SHA-256 yang baru. Kamu perlu membandingkan hash dari saluran terpercaya, tanda tangan digital, atau HMAC.",
          "SHA-256 has no secret key. Anyone who can alter the file can simply recompute a fresh hash. You need an authenticated reference channel, a digital signature, or an HMAC.",
        ],
        source: ["NIST FIPS 180-4 · SHA-2", "https://csrc.nist.gov/pubs/fips/180-4/upd1/final"],
      },
      {
        title: ["Autentikasi Pesan dengan HMAC", "Message Authentication with HMAC"],
        textbook: [
          "Stallings · Bab 12 (§12.5) · RFC 2104",
          "Stallings · Ch. 12 (§12.5) · RFC 2104",
        ],
        diagram: "sec-hmac",
        diagramCaption: [
          "Gambar 2.3 — Pengirim dan penerima memakai kunci rahasia bersama + perbandingan waktu konstan.",
          "Figure 2.3 — Shared-key HMAC generation and constant-time tag verification.",
        ],
        lesson: [
          "Untuk memastikan sebuah pesan benar-benar berasal dari pengirim sah dan tidak diubah di jalan, kriptografi menggunakan MAC (Message Authentication Code). Standar industri yang dibahas mendalam di Stallings adalah HMAC: menggabungkan kunci rahasia K dan fungsi hash lewat dua lapisan padding (ipad dan opad).",
          "To prove a message came from an authorised sender and wasn't modified in transit, cryptography uses a MAC (Message Authentication Code). The industry standard detailed in Stallings is HMAC: combining a secret key K with a hash function via two padded passes (ipad and opad).",
        ],
        explanation: [
          "Jangan pernah menggabungkan hash(key + msg) secara naif karena rentan serangan length-extension pada keluarga SHA-2. Gunakan fungsi standar hmac.digest. Saat memverifikasi tag, selalu gunakan hmac.compare_digest agar waktu pembandingan konstan—mencegah timing attack yang menebak tag byte demi byte.",
          "Never roll a naive hash(key + msg)—SHA-2 family hashes are vulnerable to length-extension attacks. Use standard hmac.digest instead, and always compare tags with hmac.compare_digest so execution time stays constant and leaks nothing to timing attacks.",
        ],
        listing: `import hmac, secrets
key = secrets.token_bytes(32)
def sign(msg: bytes) -> bytes:
    return hmac.digest(key, msg, "sha256")
tag = sign(b"A7,sess=3,seq=42,c=28")
ok = hmac.compare_digest(tag, sign(b"A7,sess=3,seq=42,c=29"))
print(ok)  # False`,
        example: [
          "Contoh Soal: Mengapa `==` Biasa Berbahaya Saat Cek Tag?",
          "Worked Problem: Why Plain `==` Fails Under Timing Attacks",
        ],
        worked: [
          "Operator `==` di Python berhenti seketika pada byte pertama yang tidak cocok. Jika tag salah di byte ke-1, pembandingan selesai dalam ~10 ns; jika cocok sampai byte ke-10, butuh waktu lebih lama. Penyerang jarak dekat bisa mengukur selisih rata-rata waktu ini untuk menebak tag valid satu byte tiap ronde. `compare_digest` selalu memeriksa seluruh 32 byte tanpa jalan pintas.",
          "Python's `==` stops at the very first mismatched byte. A mismatch at byte 1 returns faster than one at byte 10. Measuring average response latencies over thousands of probes lets an attacker forge a valid tag byte by byte. `compare_digest` inspects all 32 bytes in constant time.",
        ],
        question: [
          "Pesan sah kemarin beserta tag HMAC-nya disadap lalu dikirim ulang hari ini (replay attack). Apakah HMAC saja bisa menolaknya?",
          "Yesterday's genuine message and its HMAC tag are captured and replayed today. Will HMAC alone reject it?",
        ],
        answer: [
          "Tidak, karena kunci dan byte pesannya tetap cocok! Untuk mencegah replay attack, masukkan timestamp atau nomor urut (nonce/seq) ke dalam pesan yang ditandatangani, lalu tolak nomor urut yang sudah pernah diterima.",
          "No—the key and bytes still match! To stop replay attacks, include a timestamp or monotonic sequence number inside the authenticated payload and reject previously seen numbers.",
        ],
        source: ["RFC 2104 · HMAC", "https://www.rfc-editor.org/rfc/rfc2104.html"],
      },
      {
        title: [
          "Enkripsi Terautentikasi (AEAD / AES-GCM)",
          "Authenticated Encryption (AEAD / AES-GCM)",
        ],
        textbook: [
          "Stallings · Bab 6 & 12 · NIST SP 800-38D",
          "Stallings · Ch. 6 & 12 · NIST SP 800-38D",
        ],
        diagram: "sec-aead",
        diagramCaption: [
          "Gambar 2.4 — AES-GCM menyatukan kerahasiaan (ciphertext) dan integritas (Auth Tag) sekaligus.",
          "Figure 2.4 — AES-GCM delivers confidentiality (ciphertext) and integrity (Auth Tag) in one primitive.",
        ],
        lesson: [
          "HMAC menjamin keaslian pesan, tetapi isinya masih terbaca polos. Di sisi lain, enkripsi saja (seperti AES-CBC tanpa MAC) bisa dimanipulasi bit-nya di tengah jalan. Solusi standar modern adalah AEAD (Authenticated Encryption with Associated Data) seperti AES-GCM dan ChaCha20-Poly1305 yang dipakai di TLS 1.3.",
          "HMAC protects integrity, yet leaves the message readable in plaintext. Conversely, encryption alone (like unauthenticated AES-CBC) allows silent bit-flipping. Modern systems use AEAD (Authenticated Encryption with Associated Data) such as AES-GCM or ChaCha20-Poly1305—the default in TLS 1.3.",
        ],
        explanation: [
          "AES-GCM membutuhkan empat hal: kunci rahasia, Nonce 96-bit yang HARUS unik untuk setiap pesan pada kunci yang sama, plaintext, serta AAD (metadata seperti header routing yang ikut diautentikasi tanpa dienkripsi). Satu aturan emas di buku Stallings: menggunakan ulang pasangan (Key, Nonce) pada AES-GCM menghancurkan kerahasiaan dan autentikasi sekaligus.",
          "AES-GCM takes four inputs: a secret key, a 96-bit Nonce that MUST be unique per message under the same key, plaintext, and optional AAD (metadata like routing headers authenticated in the clear). Golden rule in Stallings: reusing a (Key, Nonce) pair in AES-GCM breaks both confidentiality and authenticity completely.",
        ],
        listing: `Kunci   : 256-bit AES key (32 byte)
Nonce   : 96-bit unik (12 byte, counter / CSPRNG)
AAD     : b"dev=A7;proto=v2" (diautentikasi, tak dienkripsi)
Output  : Ciphertext + Tag 128-bit (16 byte)`,
        example: [
          "Contoh Soal: Mengapa Nonce Acak 96-bit Punya Batas Pemakaian?",
          "Worked Problem: Why Random 96-bit Nonces Have a Rotation Limit",
        ],
        worked: [
          "Menurut paradoks ulang tahun (birthday bound), kemungkinan tabrakan nilai acak berukuran n bit mencapai signifikan di sekitar 2^(n/2). Untuk nonce acak 96-bit, 2^(96/2) = 2⁴⁸ pesan—tetapi NIST SP 800-38D memberi batas aman ketat maksimum 2³² (~4,29 miliar) enkripsi per kunci jika nonce dipilih acak, atau ganti kunci secara berkala.",
          "By the birthday bound, collision risk for n-bit random values becomes significant near 2^(n/2). For 96-bit random nonces, 2⁴⁸ is the raw bound, so NIST SP 800-38D enforces a strict safety cap of 2³² (~4.29 billion) random-nonce encryptions per key—or use a monotonic counter and rotate keys regularly.",
        ],
        question: [
          "Jika dua pesan P1 dan P2 dienkripsi dengan AES-GCM memakai kunci dan nonce yang SAMA, apa yang bisa diperoleh penyadap dari C1 ⊕ C2?",
          "If two messages P1 and P2 are encrypted with AES-GCM using the SAME key and nonce, what does an eavesdropper learn from C1 ⊕ C2?",
        ],
        answer: [
          "Karena mode GCM mengenkripsi memakai keystream yang sama (C1 = P1 ⊕ S dan C2 = P2 ⊕ S), maka C1 ⊕ C2 = P1 ⊕ P2! Keystream S saling meniadakan sehingga isi pesan asli bocor, bahkan kunci autentikasi GHASH bisa dihitung ulang.",
          "Because GCM XORs both plaintexts with the same keystream S, C1 ⊕ C2 = P1 ⊕ P2! The keystream cancels out, leaking plaintext structure and even exposing the GHASH authentication key.",
        ],
        source: ["NIST SP 800-38D · GCM", "https://csrc.nist.gov/pubs/sp/800/38/d/final"],
      },
      {
        title: ["Token Entropi Tinggi & Jejak Audit", "High-Entropy Tokens & Audit Trails"],
        textbook: ["Anderson · Bab 4 · OWASP Logging", "Anderson · Ch. 4 · OWASP Logging"],
        diagram: "sec-audit",
        diagramCaption: [
          "Gambar 2.5 — Siklus token sekali pakai (simpan hash, tukar atomik) dan pencatatan audit bersih.",
          "Figure 2.5 — Single-use token lifecycle (hash storage, atomic pop) and sanitised audit logging.",
        ],
        lesson: [
          "Modul `random` bawaan Python memakai Mersenne Twister yang mudah ditebak untuk keamanan—jangan pernah dipakai membuat token sesi atau link reset password! Selalu gunakan modul `secrets` (CSPRNG dari sistem operasi) dengan minimal 128–256 bit entropi.",
          "Python's regular `random` module uses Mersenne Twister, which is predictable—never use it for session tokens or password-reset links! Always use the `secrets` module (backed by the OS CSPRNG) with at least 128–256 bits of entropy.",
        ],
        explanation: [
          "Di sisi server, simpan hanya hash SHA-256 dari token acak itu sehingga kebocoran database baca-saja tidak langsung membuka sesi aktif. Saat mencatat log audit, terapkan daftar kolom aman (allowlist) dan waktu UTC: jangan pernah menulis token, kata sandi, atau cookie ke dalam berkas log.",
          "On the server, store only the SHA-256 hash of each random token so a read-only database leak cannot hijack live sessions. For audit logs, log only an explicit allowlist of safe fields with UTC timestamps—never write raw tokens, passwords, or cookies to logs.",
        ],
        listing: `import secrets, hashlib, json
from datetime import datetime, timezone
token = secrets.token_urlsafe(32)
digest = hashlib.sha256(token.encode()).hexdigest()
log = {"event": "export_denied", "reason": "expired",
       "at": datetime.now(timezone.utc).isoformat()}
print(json.dumps(log))`,
        example: [
          "Contoh Soal: Menghitung Ruang Kemungkinan Token 32 Byte",
          "Worked Problem: Computing Entropy of a 32-Byte Token",
        ],
        worked: [
          "`secrets.token_urlsafe(32)` membangkitkan 32 byte acak = 256 bit entropi. Ada 2²⁵⁶ ≈ 1,15 × 10⁷⁷ kemungkinan kombinasi—lebih banyak dari perkiraan jumlah atom di tata surya, sehingga menebak secara brute-force mustahil. Namun pastikan penukaran token sekali pakai dilakukan secara atomik di database agar dua request bersamaan tidak sama-sama lolos.",
          "`secrets.token_urlsafe(32)` draws 32 random bytes = 256 bits of entropy, or 2²⁵⁶ ≈ 1.15 × 10⁷⁷ possibilities—completely infeasible to brute-force. Still, redeeming a single-use token must happen atomically in the database so two concurrent requests cannot both succeed.",
        ],
        question: [
          "Mengapa penyimpanan hash SHA-256 langsung cukup untuk token acak 256-bit, tetapi TIDAK aman untuk kata sandi manusia?",
          "Why is plain SHA-256 storage acceptable for a 256-bit random token, yet unsafe for human passwords?",
        ],
        answer: [
          "Token acak 256-bit memiliki entropi sangat tinggi sehingga mustahil ditebak lewat kamus. Kata sandi manusia pendek dan berpola, sehingga wajib memakai fungsi lambat bergaram khusus seperti Argon2id atau bcrypt.",
          "A 256-bit random token has huge entropy and cannot be dictionary-attacked. Human passwords are short and patterned, so they require slow, salted password hashing like Argon2id or bcrypt.",
        ],
        source: [
          "OWASP · Logging Cheat Sheet",
          "https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html",
        ],
      },
    ],
  },

  learning: {
    subtitle: [
      "Fondasi statistik, validasi & generalisasi model",
      "Statistical foundations, validation & generalisation",
    ],
    referenceBook: [
      "Acuan: James, Witten, Hastie & Tibshirani (ISLR, 2nd Ed.) · Bishop (PRML)",
      "Reference: James, Witten, Hastie & Tibshirani (ISLR, 2nd Ed.) · Bishop (PRML)",
    ],
    preface: [
      "Pembelajaran Mesin yang baik bukan soal memakai algoritma paling rumit, melainkan memahami bagaimana model belajar dari data terbatas lalu tetap akurat pada data baru. Lima bab ini mengikuti alur buku teks standar internasional ISLR dan Bishop—lengkap dengan kurva teori, contoh hitungan tangan, dan soal latihan.",
      "Effective Machine Learning isn't about reaching for the fanciest algorithm—it's about understanding how a model learns from finite samples and still generalises to unseen data. These five chapters follow the classic ISLR and Bishop sequence with visual curves, hand-worked problems, and exercises.",
    ],
    chapters: [
      {
        title: [
          "Supervised Learning & Bias-Variance Tradeoff",
          "Supervised Learning & Bias-Variance Tradeoff",
        ],
        textbook: [
          "ISLR · Bab 2 (§2.1–2.2) · Bishop Bab 1",
          "ISLR · Ch. 2 (§2.1–2.2) · Bishop Ch. 1",
        ],
        diagram: "ml-supervised",
        diagramCaption: [
          "Gambar 3.1 — Kurva galat latih vs galat uji: model terlalu sederhana underfit, terlalu rumit overfit.",
          "Figure 3.1 — Training vs test error U-curve: too simple underfits, too flexible overfits.",
        ],
        lesson: [
          "Dalam Supervised Learning, kita melatih fungsi f̂(X) dari pasangan fitur X dan target Y. Jika target berupa angka kontinu (mis. suhu ruangan 1 jam ke depan), itu masalah Regresi. Jika target berupa kategori (mis. panas/normal), itu Klasifikasi. Tujuan utamanya bukan skor sempurna di data latih, melainkan galat rendah di data uji yang belum pernah dilihat.",
          "In Supervised Learning we estimate f̂(X) from paired features X and targets Y. Continuous targets (such as temperature an hour ahead) define Regression; discrete labels (hot vs normal) define Classification. The real goal isn't zero training error—it's low error on unseen test data.",
        ],
        explanation: [
          "ISLR memecah ekspektasi galat uji menjadi tiga suku: E[(y − f̂)²] = Bias² + Variance + Galat Tak Tereduksi (noise). Model terlalu kaku punya Bias tinggi (underfitting). Model terlalu fleksibel menghafal noise data latih sehingga Variance melonjak (overfitting). Seni pemodelan adalah mencari titik optimal di dasar kurva U.",
          "ISLR decomposes expected test MSE into three terms: E[(y − f̂)²] = Bias² + Variance + Irreducible Noise. Overly rigid models suffer high Bias (underfitting); overly flexible models memorise training noise and suffer high Variance (overfitting). Good modelling finds the sweet spot at the bottom of the U-curve.",
        ],
        listing: [
          "E[(y − f̂(x))²] = Bias[f̂(x)]² + Var[f̂(x)] + σ²\n\nUnderfitting → Galat latih tinggi, galat uji tinggi\nOverfitting  → Galat latih rendah, galat uji tinggi",
          "E[(y − f̂(x))²] = Bias[f̂(x)]² + Var[f̂(x)] + σ²\n\nUnderfitting → High train error, high test error\nOverfitting  → Low train error, high test error",
        ],
        example: [
          "Contoh Soal: Membandingkan Dua Model dengan MAE",
          "Worked Problem: Comparing Two Models Using MAE",
        ],
        worked: [
          "Data aktual suhu tiga jam berturut-turut: [27, 29, 28]. Model A (persistensi) meramal [26, 27, 29], sedangkan Model B meramal [27, 28, 30]. Hitung MAE = (1/n) ∑|yᵢ − ŷᵢ|. Model A: (|27−26| + |29−27| + |28−29|)/3 = (1+2+1)/3 = 1,33 °C. Model B: (0+1+2)/3 = 1,00 °C. Model B lebih akurat pada sampel ini.",
          "Actual temperatures over three hours are [27, 29, 28]. Baseline Model A predicts [26, 27, 29]; Model B predicts [27, 28, 30]. Compute MAE = (1/n) ∑|yᵢ − ŷᵢ|. Model A: (1+2+1)/3 = 1.33 °C. Model B: (0+1+2)/3 = 1.00 °C. Model B wins on this sample.",
        ],
        question: [
          "Model C mencapai akurasi 99,5% pada data latih tetapi hanya 68% pada data validasi. Gejala apa yang terjadi dan langkah awal apa yang tepat?",
          "Model C achieves 99.5% training accuracy but only 68% validation accuracy. What is happening, and what should you try first?",
        ],
        answer: [
          "Terjadi overfitting (Variance tinggi). Solusinya: tambah data latih, sederhanakan arsitektur/fitur, atau terapkan regularisasi (L1/L2/dropout).",
          "The model is overfitting (high Variance). Remedies include gathering more training data, simplifying features/capacity, or adding regularisation (L1/L2/dropout).",
        ],
        source: ["ISLR (2nd Ed.) · Ch. 2", "https://www.statlearning.com/"],
      },
      {
        title: [
          "Regresi Linear & Ordinary Least Squares",
          "Linear Regression & Ordinary Least Squares",
        ],
        textbook: ["ISLR · Bab 3 (§3.1) · Bishop Bab 3", "ISLR · Ch. 3 (§3.1) · Bishop Ch. 3"],
        diagram: "ml-ols",
        diagramCaption: [
          "Gambar 3.2 — Garis OLS meminimalkan jumlah kuadrat jarak vertikal (residual) tiap titik data.",
          "Figure 3.2 — The OLS line minimises the sum of squared vertical residuals.",
        ],
        lesson: [
          "Regresi linear memodelkan hubungan antara masukan x dan target y melalui garis lurus ŷ = wx + b. Kemiringan (slope) w menunjukkan berapa besar perubahan ŷ ketika x naik satu satuan, sedangkan intersep b adalah nilai ŷ saat x = 0.",
          "Simple linear regression models the relationship between input x and target y as a straight line ŷ = wx + b. Slope w measures how much ŷ shifts per unit increase in x, and intercept b gives the baseline value at x = 0.",
        ],
        explanation: [
          "Metode Ordinary Least Squares (OLS) mencari parameter w dan b yang meminimalkan RSS (Residual Sum of Squares) = ∑(yᵢ − ŷᵢ)². Karena galat dikuadratkan, satu titik pencilan (outlier) yang jauh menarik garis cukup kuat. Untuk dataset sangat besar, parameter yang sama juga bisa dicari bertahap lewat Gradient Descent.",
          "Ordinary Least Squares (OLS) picks w and b to minimise RSS (Residual Sum of Squares) = ∑(yᵢ − ŷᵢ)². Squaring makes large outliers pull heavily on the fitted line. On massive datasets, the same optimum is reached iteratively via Gradient Descent.",
        ],
        listing:
          "x = [26, 27, 29]   y = [27, 29, 28]\nRSS(w, b) = ∑ (yᵢ − (w·xᵢ + b))²\nJika w = 1 → b* = rata-rata(y − x)",
        example: [
          "Contoh Soal: Menentukan Intersep Terbaik secara Analitis",
          "Worked Problem: Finding the Optimal Intercept Analytically",
        ],
        worked: [
          "Diberikan x = [26, 27, 29] dan y = [27, 29, 28] dengan kemiringan tetap w = 1 (ŷ = x + b). Berapa b terbaik? (1) Saat b = 0, residual = [1, 2, −1] → RSS = 1² + 2² + (−1)² = 6. (2) Turunkan RSS terhadap b dan samakan dengan 0: b* = rata-rata(y − x) = (1 + 2 − 1)/3 = 2/3 ≈ 0,67. RSS turun menjadi 14/3 ≈ 4,67.",
          "Given x = [26, 27, 29] and y = [27, 29, 28] with slope fixed at w = 1 (ŷ = x + b), find the optimal b. (1) At b = 0, residuals are [1, 2, −1] → RSS = 1 + 4 + 1 = 6. (2) Setting d(RSS)/db = 0 yields b* = mean(y − x) = (1 + 2 − 1)/3 = 2/3 ≈ 0.67, dropping RSS to 14/3 ≈ 4.67.",
        ],
        question: [
          "Dengan ŷ = x + 0,67 tadi, berapa prediksi untuk x = 35 °C dan mengapa kita harus berhati-hati memakainya?",
          "Using ŷ = x + 0.67, what is predicted at x = 35 °C and why should we be cautious?",
        ],
        answer: [
          "Prediksinya 35,67 °C. Namun nilai 35 jauh di luar rentang data latih (26–29 °C), sehingga termasuk ekstrapolasi—hubungan linear belum tentu masih berlaku pada suhu ekstrem.",
          "It predicts 35.67 °C. However, 35 lies well outside the training range (26–29 °C), making it an extrapolation where linearity may no longer hold.",
        ],
        source: [
          "scikit-learn · OLS Linear Model",
          "https://scikit-learn.org/stable/modules/linear_model.html#ordinary-least-squares",
        ],
      },
      {
        title: [
          "Validasi Model & Mencegah Kebocoran Data",
          "Model Validation & Preventing Data Leakage",
        ],
        textbook: [
          "ISLR · Bab 5 (§5.1) · Hastie ESL Bab 7",
          "ISLR · Ch. 5 (§5.1) · Hastie ESL Ch. 7",
        ],
        diagram: "ml-split",
        diagramCaption: [
          "Gambar 3.3 — Pemisahan kronologis menjaga agar informasi masa depan tidak bocor ke proses latih.",
          "Figure 3.3 — Chronological splitting keeps future information from leaking into training.",
        ],
        lesson: [
          "Kesalahan paling umum dalam proyek mahasiswa adalah membagi data acak lalu melakukan normalisasi (scaling) sebelum split. Akibatnya, rata-rata dan standar deviasi data uji ikut membocorkan informasi ke model latih—fenomena yang disebut Data Leakage.",
          "The most common flaw in real ML projects is normalising or imputing the full dataset before splitting. That leaks test-set statistics (mean and variance) into training—a trap known as Data Leakage that produces deceptively optimistic scores.",
        ],
        explanation: [
          "Pada data independen, k-Fold Cross-Validation memberi estimasi galat lebih stabil. Namun untuk data deret waktu (time-series seperti sensor atau trafik jaringan), urutan waktu haram diacak! Gunakan TimeSeriesSplit (validasi berjalan maju) dan selalu fit scaler/imputer hanya pada bagian latih di setiap lipatan.",
          "For independent samples, k-Fold Cross-Validation gives a reliable error estimate. For time-series data (sensors, traffic), never shuffle chronologically! Use forward-chaining TimeSeriesSplit and always fit scalers or imputers strictly on the training fold.",
        ],
        listing: [
          "Hari 1–14   : Data Latih (fit scaler & model)\nHari 15–21  : Validasi (pilih hyperparameter)\nHari 22–28  : Uji Akhir (sentuh 1 kali saja)",
          "Days 1–14   : Train (fit scaler & model)\nDays 15–21  : Validation (tune hyperparameters)\nDays 22–28  : Final Test (evaluate once)",
        ],
        example: [
          "Contoh Soal: Mengidentifikasi Kebocoran di Batas Tengah Malam",
          "Worked Problem: Spotting a Midnight Boundary Leak",
        ],
        worked: [
          "Kita meramal suhu 1 jam ke depan: fitur x(23.00 hari ke-14) berpasangan dengan target y(00.00 hari ke-15). Jika masa latih dibatasi sampai akhir hari ke-14, bolehkah pasangan itu masuk data latih? Tidak boleh! Karena targetnya berasal dari hari ke-15 yang secara nyata belum terjadi saat pelatihan selesai. Masukkan pasangan itu ke himpunan validasi.",
          "We forecast temperature 1 hour ahead: feature x(23:00 day 14) pairs with target y(00:00 day 15). If training ends at day 14, can that pair go into the training set? No! Its target occurs on day 15 and wouldn't exist yet at training time. Place it in the validation split.",
        ],
        question: [
          "Jika ada data suhu hilang di minggu ke-1, bolehkah kita mengisinya dengan rata-rata seluruh data satu bulan penuh sebelum melatih model?",
          "If readings are missing in week 1, is it valid to impute them using the full-month mean before training?",
        ],
        answer: [
          "Tidak boleh, karena rata-rata satu bulan mengandung informasi minggu ke-2 sampai ke-4 (kebocoran data masa depan). Gunakan nilai sebelumnya (forward-fill) atau rata-rata hanya dari data latih yang sudah lewat.",
          "No—the full-month average incorporates future data from weeks 2–4 (data leakage). Use forward-fill or compute statistics strictly from past training data.",
        ],
        source: [
          "scikit-learn · TimeSeriesSplit",
          "https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html",
        ],
      },
      {
        title: [
          "Klasifikasi: Confusion Matrix, Precision & Recall",
          "Classification: Confusion Matrix, Precision & Recall",
        ],
        textbook: ["ISLR · Bab 4 · Murphy MLPP §5.7", "ISLR · Ch. 4 · Murphy MLPP §5.7"],
        diagram: "ml-confusion",
        diagramCaption: [
          "Gambar 3.4 — Confusion matrix memisahkan TP, FP (alarm palsu), FN (terlewat), dan TN.",
          "Figure 3.4 — A confusion matrix separates TP, FP (false alarm), FN (missed event), and TN.",
        ],
        lesson: [
          "Bayangkan dari 100 jam pengamatan, hanya 10 jam ruangan benar-benar panas (kelas tak seimbang). Model malas yang selalu menjawab 'Normal' akan mendapat akurasi 90%, padahal gagal 100% mendeteksi panas! Di sinilah Confusion Matrix jauh lebih jujur daripada akurasi polos.",
          "Suppose a room overheats in only 10 out of 100 hours (class imbalance). A lazy classifier that always predicts 'Normal' scores 90% accuracy while missing 100% of overheating events! That's why a Confusion Matrix tells a far more honest story than raw accuracy.",
        ],
        explanation: [
          "Precision = TP / (TP + FP) mengukur seberapa dapat dipercaya alarm sistem kita (sedikit alarm palsu). Recall = TP / (TP + FN) mengukur seberapa banyak kejadian nyata yang berhasil tertangkap. Keduanya diringkas lewat rata-rata harmonik F1 = 2·P·R / (P + R).",
          "Precision = TP / (TP + FP) asks how trustworthy our alerts are (few false alarms). Recall = TP / (TP + FN) asks what share of true events we caught. Their harmonic mean F1 = 2·P·R / (P + R) balances both.",
        ],
        listing: [
          "Precision = TP / (TP + FP)\nRecall    = TP / (TP + FN)\nF1-Score  = 2 × (P × R) / (P + R)",
          "Precision = TP / (TP + FP)\nRecall    = TP / (TP + FN)\nF1-Score  = 2 × (P × R) / (P + R)",
        ],
        example: [
          "Contoh Soal: Menghitung Precision, Recall & Biaya Kesalahan",
          "Worked Problem: Computing Precision, Recall & Error Cost",
        ],
        worked: [
          "Dari diagram di sebelah kiri: TP = 8, FP = 4, FN = 2, TN = 86. Maka Precision = 8 / (8 + 4) = 66,7% dan Recall = 8 / (8 + 2) = 80,0%. F1 = 2 × (0,667 × 0,80) / (0,667 + 0,80) = 72,7%. Jika 1 kejadian terlewat (FN) merugikan 5 poin dan 1 alarm palsu (FP) 1 poin, total biaya = (2 × 5) + (4 × 1) = 14 poin.",
          "From the matrix on the left: TP = 8, FP = 4, FN = 2, TN = 86. Precision = 8 / (8 + 4) = 66.7%, Recall = 8 / (8 + 2) = 80.0%, and F1 = 72.7%. If a missed event (FN) costs 5 units and a false alarm (FP) costs 1 unit, total cost = (2 × 5) + (4 × 1) = 14 units.",
        ],
        question: [
          "Jika ambang deteksi diturunkan sehingga FN turun menjadi 1 tetapi FP naik menjadi 8, apakah total biaya sistem lebih baik?",
          "If lowering the threshold drops FN to 1 while raising FP to 8, does total cost improve?",
        ],
        answer: [
          "Ya! Biaya baru = (1 × 5) + (8 × 1) = 13 poin (turun dari 14). Dalam kasus medis atau deteksi intrusi siber, biaya FN biasanya jauh lebih tinggi daripada FP.",
          "Yes! New cost = (1 × 5) + (8 × 1) = 13 units (down from 14). In medical screening or intrusion detection, missing a true positive (FN) typically costs far more than a false alarm.",
        ],
        source: [
          "scikit-learn · Classification Metrics",
          "https://scikit-learn.org/stable/modules/model_evaluation.html#classification-metrics",
        ],
      },
      {
        title: ["Regularisasi: Ridge (L2) & Lasso (L1)", "Regularisation: Ridge (L2) & Lasso (L1)"],
        textbook: ["ISLR · Bab 6 (§6.2) · Bishop §3.1.4", "ISLR · Ch. 6 (§6.2) · Bishop §3.1.4"],
        diagram: "ml-regularization",
        diagramCaption: [
          "Gambar 3.5 — Sudut tajam belah ketupat Lasso (L1) mendorong bobot tepat 0; lingkaran Ridge (L2) mengecilkannya halus.",
          "Figure 3.5 — Sharp corners of the Lasso (L1) diamond push weights to exact zero; Ridge (L2) shrinks smoothly.",
        ],
        lesson: [
          "Ketika jumlah fitur banyak atau saling berkorelasi, bobot regresi bisa membengkak liar demi mengejar setiap fluktuasi kecil di data latih. Regularisasi menambahkan 'pajak' (penalti) terhadap ukuran bobot w pada fungsi loss agar model tetap sederhana dan tahan overfitting.",
          "When features are numerous or correlated, regression weights can grow wildly to chase minor training fluctuations. Regularisation adds a penalty on weight magnitude to the loss function, keeping the model smooth and resistant to overfitting.",
        ],
        explanation: [
          "Ridge Regression (L2) menambah penalti λ ∑wⱼ² yang mengecilkan seluruh bobot mendekati nol secara proporsional. Lasso Regression (L1) menambah penalti λ ∑|wⱼ|—karena bentuk geometrinya bersudut tajam di sumbu koordinat, Lasso bisa membuat bobot fitur yang tak penting menjadi tepat 0 (sekaligus melakukan seleksi fitur otomatis).",
          "Ridge Regression (L2) adds λ ∑wⱼ², shrinking correlated weights smoothly toward zero. Lasso Regression (L1) adds λ ∑|wⱼ|—because its constraint diamond has sharp corners along the axes, Lasso forces irrelevant feature weights to exact zero, performing automatic feature selection.",
        ],
        listing:
          "Ridge (L2) : Loss = RSS + λ · ∑ wⱼ²\nLasso (L1) : Loss = RSS + λ · ∑ |wⱼ|\nλ = 0 → OLS biasa  ·  λ besar → bobot makin kecil",
        example: [
          "Contoh Soal: Menghitung Penalti Ridge vs Lasso",
          "Worked Problem: Computing Ridge vs Lasso Penalty",
        ],
        worked: [
          "Sebuah model memiliki RSS = 10 dengan bobot w = [3, −1] dan λ = 0,5. (1) Loss Ridge = 10 + 0,5 × (3² + (−1)²) = 10 + 0,5 × 10 = 15,0. (2) Loss Lasso = 10 + 0,5 × (|3| + |−1|) = 10 + 0,5 × 4 = 12,0. Perhatikan: bobot besar (3) dikenai penalti jauh lebih berat oleh kuadrat pada Ridge.",
          "A model has RSS = 10 with weights w = [3, −1] and λ = 0.5. (1) Ridge Loss = 10 + 0.5 × (3² + (−1)²) = 10 + 5 = 15.0. (2) Lasso Loss = 10 + 0.5 × (|3| + |−1|) = 10 + 2 = 12.0. Notice how squaring makes Ridge penalise large weights much more heavily.",
        ],
        question: [
          "Mengapa sebelum memakai Ridge atau Lasso, semua fitur wajib distandardisasi (mis. Z-score) terlebih dahulu?",
          "Why must all input features be standardised (e.g. Z-score) before fitting Ridge or Lasso?",
        ],
        answer: [
          "Karena penalti bergantung langsung pada besar angka bobot wⱼ. Fitur berskala kecil (mis. satuan km vs meter) butuh bobot lebih besar sehingga akan 'dihukum' tidak adil oleh λ jika skalanya tidak disamakan dulu.",
          "Because the penalty acts directly on weight magnitudes wⱼ. Features measured in larger units require larger weights and would be penalised unfairly by λ unless all features share the same scale.",
        ],
        source: ["ISLR (2nd Ed.) · Ch. 6", "https://www.statlearning.com/"],
      },
    ],
  },
};
