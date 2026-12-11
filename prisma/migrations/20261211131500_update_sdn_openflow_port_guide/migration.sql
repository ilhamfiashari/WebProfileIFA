-- Update SDN/OpenFlow/NFV article with switch port mapping, OUTPUT:1/OUTPUT:2, and Flow Table F1/R1/F2/R2 guide
UPDATE "Post"
SET
  "summary" = 'Pelajari pemisahan control plane dan data plane pada SDN, cara membaca port lokal S1/S2, aksi OUTPUT:1 dan OUTPUT:2 di Flow Table, Table-Miss dan TCAM OpenFlow 1.3, serta NFV & SFC.',
  "metaDescription" = 'Pelajari pemisahan control plane dan data plane pada SDN, cara membaca port lokal S1/S2, aksi OUTPUT:1 dan OUTPUT:2 di Flow Table, Table-Miss dan TCAM OpenFlow 1.3, serta NFV & SFC.',
  "content" = 'Bayangkan kamu mengelola jaringan kampus atau pusat data dengan puluhan switch dan router. Pada jaringan tradisional, setiap perangkat menyimpan "otak" pengambilan keputusannya sendiri (*control plane*) sekaligus bagian pemroses paketnya (*data plane*). Setiap kali ingin mengubah kebijakan lalu lintas atau memisahkan jalur baru, administrator harus masuk ke banyak perangkat satu per satu, dan satu salah ketik saja bisa mengganggu konektivitas satu gedung.

Dari masalah pengelolaan inilah muncul pendekatan **SDN (Software-Defined Networking)**, protokol **OpenFlow**, serta virtualisasi fungsi jaringan melalui **NFV** dan **Service Function Chaining (SFC)**.

## 1. Ide Utama SDN: Memisahkan Otak dan Otot Jaringan

SDN memecah arsitektur jaringan menjadi tiga lapisan yang jelas tugasnya:

- **Application Plane** di bagian paling atas berisi aplikasi kebijakan jaringan, misalnya penyeimbang beban (*load balancer*), pemantau trafik, atau aturan keamanan.
- **Control Plane** di tengah berperan sebagai "otak" terpusat yang disebut **SDN Controller** (pengatur aturan). Controller ini memiliki gambaran utuh seluruh topologi jaringan.
- **Data Plane** di bagian bawah terdiri dari switch dan router yang tugasnya dibuat fokus: meneruskan paket secepat mungkin sesuai instruksi controller.

Komunikasi antar lapisan diatur lewat dua antarmuka utama. Aplikasi berbicara ke controller melalui **Northbound API** (biasanya berupa REST API), sementara controller mengirim aturan ke switch di bawahnya lewat **Southbound API**, yang salah satu standar paling terkenalnya adalah **OpenFlow**. Di dalam diagram jaringan SDN, jalur kontrol OpenFlow dari controller ke switch terpisah dari jalur fisik tempat paket data host mengalir.

## 2. Membaca Topologi, Nomor Port Lokal, dan `OUTPUT:2`

Supaya tidak bingung saat mengikuti simulasi dua switch (**Switch S1** dan **Switch S2**) yang menghubungkan **Host H1 (`10.0.0.1`)** ke **Host H2 (`10.0.0.2`)**, perhatikan bagaimana setiap kabel menancap ke nomor port masing-masing switch:

| Switch | Port 1 terhubung ke | Port 2 terhubung ke |
| :--- | :--- | :--- |
| **S1** | Host H1 (`10.0.0.1`) | Switch S2 (`P2` ke `P1`) |
| **S2** | Switch S1 (`P1` ke `P2`) | Host H2 (`10.0.0.2`) |

**Port 1 pada S1 berbeda dengan Port 1 pada S2.** Penomoran port bersifat **lokal** pada masing-masing switch, tergantung ke mana kabel di antarmuka switch tersebut terhubung.

### Apa Maksud `OUTPUT:2` pada Flow Table?

Perintah `OUTPUT:2` artinya **switch diperintahkan mengeluarkan paket melalui port nomor 2 miliknya sendiri**.

Angka `2` di sini **bukan** berarti mengirim dua paket, **bukan** berarti Layer 2, dan **bukan** selalu berarti "kirim ke Switch S2":

| Perintah | Pada Switch S1 | Pada Switch S2 |
| :--- | :--- | :--- |
| `OUTPUT:1` | Kirim ke Host H1 | Kirim ke Switch S1 |
| `OUTPUT:2` | Kirim ke Switch S2 | Kirim ke Host H2 |

Yang dimaksud port di aturan OpenFlow ini adalah **antarmuka fisik/logis pada switch**, bukan nomor port aplikasi TCP/UDP seperti 80, 443, atau 8080.

## 3. Memahami Flow Table, Match-Action, Table-Miss, dan TCAM

**Flow Table** adalah daftar aturan di dalam tiap switch yang menentukan nasib setiap paket yang masuk. Setiap baris aturan memiliki tiga komponen utama:

- **Priority:** tingkat prioritas aturan. Jika beberapa aturan sama-sama cocok dengan paket yang datang, aturan dengan nilai prioritas paling tinggi yang dijalankan.
- **Match:** syarat atau karakteristik paket yang harus dipenuhi (misalnya port masuk `in_port` dan alamat tujuan `IPv4 dst`).
- **Action:** tindakan yang dilakukan saat kondisi cocok (misalnya `OUTPUT:2`, ubah header dengan `SET_FIELD`, atau `DROP`).

Agar komunikasi dua arah antara **H1 (`10.0.0.1`)** dan **H2 (`10.0.0.2`)** berjalan lancar, masing-masing switch menyimpan aturan pergi dan baliknya sendiri:

**Flow Table Switch S1**

| ID | Priority | Match | Action |
| :--- | :--- | :--- | :--- |
| `F1` | `100` | `in_port=1, IPv4 dst=10.0.0.2` | `OUTPUT:2` |
| `R1` | `100` | `in_port=2, IPv4 dst=10.0.0.1` | `OUTPUT:1` |

- **Aturan `F1`:** Jika paket masuk lewat port 1 dan tujuannya `10.0.0.2`, teruskan lewat port 2 menuju `S2`.
- **Aturan `R1`:** Jika paket balasan masuk lewat port 2 dan tujuannya `10.0.0.1`, teruskan lewat port 1 menuju `H1`.

**Flow Table Switch S2**

| ID | Priority | Match | Action |
| :--- | :--- | :--- | :--- |
| `F2` | `100` | `in_port=1, IPv4 dst=10.0.0.2` | `OUTPUT:2` |
| `R2` | `100` | `in_port=2, IPv4 dst=10.0.0.1` | `OUTPUT:1` |

- **Aturan `F2`:** Jika paket masuk lewat port 1 (dari `S1`) dan tujuannya `10.0.0.2`, teruskan lewat port 2 menuju `H2`.
- **Aturan `R2`:** Jika paket balasan masuk lewat port 2 (dari `H2`) dan tujuannya `10.0.0.1`, teruskan lewat port 1 kembali menuju `S1`.

Agar pencarian aturan berlangsung dalam hitungan nanodetik, switch perangkat keras biasanya menyimpan tabel ini di memori khusus bernama **TCAM (Ternary Content-Addressable Memory)**. Berbeda dengan RAM biasa yang memeriksa satu per satu, TCAM memeriksa seluruh entri secara paralel sekaligus, termasuk nilai *wildcard* (`*`).

### Bagaimana jika paket baru belum punya aturan?

Ketika paket pertama dari sebuah aliran baru masuk dan tidak cocok dengan baris mana pun di Flow Table, terjadilah **Table-Miss**. Switch mengirim pesan **Packet-In** lewat jalur kontrol ungu ke SDN Controller untuk bertanya harus berbuat apa. Controller lalu menghitung jalur terbaik berdasarkan peta jaringan global, kemudian memasang aturan baru ke switch-switch yang dilewati lewat pesan **Flow-Mod**. Setelah aturan terpasang, paket-paket berikutnya langsung meluncur cepat di jalur data tanpa perlu mengganggu controller lagi.

## 4. NFV dan Service Function Chaining (SFC)

Kalau SDN merapikan cara kita mengatur jalur paket, **NFV (Network Functions Virtualization)** menyelesaikan masalah di sisi perangkat keras fungsi jaringan. Dulu, setiap fungsi seperti *firewall*, NAT, IDS, atau *load balancer* hadir sebagai kotak perangkat keras khusus (*middlebox*) yang mahal dan kaku.

Dengan NFV, fungsi-fungsi itu dijalankan sebagai perangkat lunak virtual (**VNF** atau kontainer **CNF**) di atas server standar. Lalu, bagaimana memastikan paket dari pengguna melewati urutan fungsi yang tepat — misalnya masuk ke *vFirewall* dulu, lanjut ke *vNAT*, baru ke *vDPI*? Di sinilah **Service Function Chaining (SFC)** bekerja: jaringan membentuk rantai logis agar tiap jenis trafik diarahkan melewati urutan fungsi virtual yang sesuai tanpa harus mencabut-pasang kabel fisik.

## Coba sendiri

### Mengikuti alur SDN, nomor port lokal, Flow Table, OpenFlow 1.3, dan rantai NFV

Di simulator berikut, perhatikan garis putus-putus ungu (**jalur kontrol OpenFlow**) dan garis solid (**jalur paket data**), beserta label port `Port 1`, `P2 ↔ P1`, dan `Port 2` di diagramnya. Kamu dapat berpindah ke empat tab utama: **Arsitektur SDN**, **OpenFlow**, **NFV & SFC**, dan **Kuis** 10 soal — lalu cek panel **Panduan Port Switch, `OUTPUT`, & Flow Table** di bawah simulator untuk menyorot arti `OUTPUT:1` vs `OUTPUT:2` di S1 dan S2 secara langsung.

/labs/sdn-openflow-nfv

## Hal yang disederhanakan

Jumlah entri Flow Table, topologi dua switch, dan kapasitas TCAM pada simulator diringkas agar hubungan antara nomor port lokal, aksi `OUTPUT`, dan proses *Table-Miss* mudah diikuti langkah demi langkah. Pada produksi skala besar, jaringan SDN biasanya memakai klaster beberapa controller demi ketersediaan tinggi serta *pipeline* multi-tabel OpenFlow yang jauh lebih kompleks.',
  "updatedAt" = CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE "slug" = 'arsitektur-sdn-openflow-dan-nfv-sfc';

INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevnet02sdnopen0002', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Perjelas topologi port switch, OUTPUT, dan Flow Table', CAST(strftime('%s','now') AS INTEGER) * 1000
FROM "Post" p
WHERE p."slug" = 'arsitektur-sdn-openflow-dan-nfv-sfc'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "id" = 'clabrevnet02sdnopen0002');
