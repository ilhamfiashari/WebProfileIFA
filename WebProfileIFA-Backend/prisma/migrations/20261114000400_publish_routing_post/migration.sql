-- Publishes the "Static Routing, RIP, OSPF, dan BGP" article once.
-- Safe to re-run: the post is inserted only when its slug is free, and tags/category are
-- attached only to a post that has none yet, so an article edited later in the admin is never touched.

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabrouting00000000000000', 'static-routing-rip-ospf-bgp-cisco', 'Static Routing, RIP, OSPF, dan BGP: Dari Mana Router Tahu Jalan', 'Satu topologi dengan tiga router, tiga switch, dan enam PC (ditambah router keempat untuk iBGP di tab BGP) untuk membandingkan empat cara router mengisi tabel routing, lengkap dengan simulator terminal Cisco IOS, pesan protokol yang berjalan di kabel, dan kabel yang bisa dicabut.', 'Setiap kali mahasiswa bertanya "kenapa ping-nya tidak sampai", jawabannya hampir selalu ada di tabel routing salah satu router. Router tidak punya peta jaringan. Ia hanya punya daftar: untuk alamat tujuan seperti ini, kirim ke tetangga yang itu. Dari mana daftar itu berasal adalah satu-satunya hal yang membedakan static routing, RIP, OSPF, dan BGP.

Tulisan ini memakai satu topologi untuk keempatnya: tiga router yang dihubungkan membentuk segitiga, masing-masing dengan satu switch dan dua PC. Karena topologinya sama, kamu bisa membandingkan apa yang berubah ketika cara belajar rutenya diganti. Satu pengecualian: tab BGP menambah router keempat (R4) di belakang R1, karena iBGP butuh dua router dalam satu AS. Simulator di tengah tulisan menjalankan terminal IOS, jadi konfigurasinya sebaiknya diketik sendiri sambil membaca.

## Topologi dan alamatnya

```
LAN1 172.16.1.0/24 (R1)      LAN2 172.16.2.0/24 (R2)      LAN3 172.16.3.0/24 (R3)
R1-R2 10.0.12.0/30           R2-R3 10.0.23.0/30           R1-R3 10.0.13.0/30
```

Antarmuka dan alamat IP sudah terpasang di semua router, jadi tugas kita hanya routing-nya. Keenam PC mulai tanpa alamat, dan tugas pertama di setiap tab mengatur IP, mask, dan gateway-nya lewat `netsh interface ip set address`. Segitiganya disengaja: setiap pasangan LAN punya dua jalur, satu langsung dan satu memutar lewat router ketiga. Kalau kabel R1-R3 dicabut, kita bisa melihat siapa yang berhasil mencari jalan lain dan siapa yang tidak.

Alamat LAN memakai 172.16.x.0/24 dan kabel antar-router memakai 10.0.x.x/30. Pemilihan ini punya alasan, yang muncul di bagian RIP.

## Membaca tabel routing

Sebelum ada konfigurasi apa pun, ketik `show ip route` di R1 (keluarannya dipersingkat di sini):

```
C        10.0.12.0/30 is directly connected, GigabitEthernet0/1
L        10.0.12.1/32 is directly connected, GigabitEthernet0/1
C        172.16.1.0/24 is directly connected, GigabitEthernet0/0
L        172.16.1.1/32 is directly connected, GigabitEthernet0/0
```

Router itu hanya mengenal jaringan yang menempel padanya. Kode `C` adalah jaringan yang terhubung langsung, dan `L` adalah alamat router sendiri. Ping dari PC1 ke PC5 di LAN3 gagal dengan *destination host unreachable* yang datang dari 172.16.1.1: R1 menerima paketnya, mencari 172.16.3.11 di tabel, tidak menemukan apa-apa, lalu memberi tahu pengirimnya.

Begitu ada rute yang dipelajari, barisnya berbentuk seperti ini:

```
O        172.16.3.0/24 [110/2] via 10.0.13.2, 00:00:21, GigabitEthernet0/2
```

Angka `[110/2]` terdiri dari dua bagian. 110 adalah *administrative distance* (AD), yaitu seberapa dipercaya sumber rute itu. Angka 2 adalah metrik, yaitu seberapa jauh menurut protokol sumbernya. Keduanya dipakai dengan urutan yang jelas.

**Prefix terpanjang menang.** Kalau ada rute ke 172.16.0.0/16 dan 172.16.3.0/24, paket untuk 172.16.3.11 memakai yang /24, apa pun metriknya. Rute default `0.0.0.0/0` adalah prefix terpendek, jadi ia hanya dipakai kalau tidak ada yang lebih spesifik.

**AD menentukan sumber, metrik menentukan jalur.** Kalau dua protokol sama-sama menawarkan rute ke prefix yang persis sama, yang AD-nya lebih kecil dipasang. Metrik hanya dibandingkan di antara jalur dari protokol yang sama.

| Sumber rute | AD |
|---|---|
| Terhubung langsung | 0 |
| Static | 1 |
| eBGP | 20 |
| OSPF | 110 |
| RIP | 120 |

## Static routing

Pada static routing, kita sendiri yang akan menulis daftar itu.

```
R1(config)# ip route 172.16.2.0 255.255.255.0 10.0.12.2
R1(config)# ip route 172.16.3.0 255.255.255.0 10.0.13.2
```

Format perintahnya: jaringan tujuan, mask, lalu *next hop*, yaitu alamat router tetangga yang harus menerima paket itu, seberapa jauh pun tujuan akhirnya. R1 tidak perlu tahu bagaimana R3 meneruskan paketnya, cukup tetangga mana yang diberi.

Satu hal yang hampir semua orang lupakan pertama kali: **rute pulang**. Jika hanya R1 yang diberi rute ke LAN3 sementara R3 belum punya rute ke LAN1, paket ping dari PC1 sampai di PC5, PC5 membalas, dan balasan itu mati di R3. Dari sisi PC1 hasilnya sama saja dengan paket yang tidak pernah sampai. Coba di simulator: beri rute di R1 saja, lalu lihat di event list bahwa echo request tiba di PC5 tetapi balasannya berhenti di R3.

Static route tidak mendeteksi putusnya jalur. Cabut kabel R1-R3, dan R1 tetap mengirim paket LAN3 ke arah kabel yang sudah mati. Penanganannya adalah *floating static route*: rute kedua ke tujuan yang sama dengan AD yang lebih besar.

```
R1(config)# ip route 172.16.3.0 255.255.255.0 10.0.12.2 200
```

Selama rute utama (AD 1) ada, rute ini tidak muncul di tabel. Begitu rute utama hilang, ia dipasang dan lalu lintas memutar lewat R2. Dua tugas "cadangan" di simulator memasang ini di R1 dan R3. TTL pada ping turun dari 126 menjadi 125 setelah kabel dicabut, karena satu router tambahan sekarang dilewati.

Static routing akan masuk akal untuk jaringan kecil, rute default ke ISP, atau jalur yang memang harus dikontrol manual. Dengan 3 router dan 3 LAN kita sudah menulis enam perintah. Dengan 30 router yang masing-masing menuju 29 LAN lain, jumlahnya sudah sekitar 870 perintah, dan setiap perubahan topologi harus diedit satu per satu.

## RIP

RIP akan menyelesaikan masalah itu dengan cara yang paling sederhana: setiap router menyebut isi tabel routing-nya ke tetangga secara berkala, dan tetangga menambahkan satu. Metriknya jumlah hop. Angka 16 berarti tidak terjangkau, jadi jaringan RIP tidak boleh lebih dari 15 router dalam satu jalur.

```
R1(config)# router rip
R1(config-router)# version 2
R1(config-router)# no auto-summary
R1(config-router)# network 172.16.0.0
R1(config-router)# network 10.0.0.0
R1(config-router)# passive-interface gigabitethernet0/0
```

Beberapa catatan pada konfigurasi itu. Perintah `network` pada RIP memakai alamat *classful*: 172.16.0.0 mencakup semua antarmuka yang alamatnya diawali 172.16, dan 10.0.0.0 mencakup semua antarmuka 10.x. RIP kemudian mengirim dan mendengarkan update pada antarmuka-antarmuka itu. `passive-interface` pada Gi0/0 menghentikan pengiriman update ke LAN, tempat tidak ada router yang perlu mendengarnya, tetapi jaringan LAN tetap diiklankan ke tetangga.

Di simulator, setelah RIP aktif di dua router, pesan update itu terbang di kabel di antara mereka dalam beberapa ronde. Pada ronde pertama setiap router menyebut jaringan yang terhubung langsung dengan metrik 1. Pada ronde berikutnya rute itu diteruskan dengan metrik 2. Yang tidak dikirim juga penting: R2 tidak mengiklankan LAN1 kembali ke R1, karena rute itu dipelajari dari R1. Aturan itu disebut *split horizon* dan mencegah dua router saling mengulang rute yang sama sambil menaikkan metriknya.

### Jebakan auto-summary

Alamat LAN dan kabel sengaja dibuat berbeda kelas untuk memperlihatkan jebakan ini. Tanpa `no auto-summary`, RIP meringkas rute ke batas classful ketika mengirimnya keluar dari antarmuka di jaringan classful yang lain. LAN1, LAN2, dan LAN3 sama-sama di 172.16.0.0/16, tetapi dipisahkan oleh kabel 10.x. R1 mengiklankan "172.16.0.0/16" ke R2 dan ke R3, R3 juga mengiklankan "172.16.0.0/16" ke R2, dan R2 sekarang punya dua rute /16 yang sama-sama mengklaim seluruh 172.16.x.x lewat arah yang berbeda.

Hasilnya: sebagian ping berhasil, sebagian gagal, dan tergantung ke LAN mana tujuannya. Coba sendiri: ketik RIP tanpa baris `no auto-summary`, lalu lihat `show ip route` di R2 dan kirim ping dari PC1 ke PC3, PC5, dan PC6. Setelah baris itu ditambahkan, rute /16 menghilang dan di R2 muncul dua rute /24 yang benar, ke LAN1 dan ke LAN3. RIPv1 selalu meringkas seperti ini karena tidak membawa mask sama sekali, itu sebabnya `version 2` ada di konfigurasi.

Kelemahan RIP lain tidak terlihat di topologi sekecil ini: konvergensinya lambat (update setiap 30 detik, dan rute dianggap mati setelah 180 detik tanpa kabar), metrik hop tidak membedakan kabel Gigabit dari kabel serial lambat, dan batas 15 hop. Di simulator semua timer dipersingkat menjadi seketika.

## OSPF

OSPF bekerja dengan cara yang berbeda. Router tidak saling menyebut tabel routing. Setiap router menyebut *tetangganya sendiri dan jaringannya sendiri* dalam sebuah pesan bernama LSA, lalu LSA itu disebarkan ke seluruh area sampai semua router memegang kumpulan LSA yang sama. Dengan kumpulan yang sama, setiap router bisa menggambar peta lengkap dan menghitung jalur terpendek ke setiap jaringan dari sudut pandangnya sendiri. Algoritmanya Dijkstra, yang dibahas di tulisan terpisah tentang Dijkstra dan Bellman-Ford.

```
R1(config)# router ospf 1
R1(config-router)# router-id 1.1.1.1
R1(config-router)# network 172.16.1.0 0.0.0.255 area 0
R1(config-router)# network 10.0.12.0 0.0.0.3 area 0
R1(config-router)# network 10.0.13.0 0.0.0.3 area 0
R1(config-router)# passive-interface gigabitethernet0/0
```

`network` di OSPF memakai *wildcard mask*, kebalikan dari subnet mask: 0.0.0.3 untuk /30 dan 0.0.0.255 untuk /24. Perintah itu memilih antarmuka mana yang ikut OSPF, dan jaringan pada antarmuka terpilih itulah yang diiklankan.

Ketika dua router bertetangga sama-sama sudah diaktifkan, simulator memperlihatkan seluruh proses terbentuknya hubungan, yang di perangkat sungguhan terjadi dalam hitungan detik:

1. **Hello.** Kedua router mengirim Hello ke 224.0.0.5. Isinya router ID, area, dan interval timer, dan semuanya harus cocok. Setelah sebuah router melihat dirinya disebut di Hello tetangga, hubungan naik dari Init ke 2-Way.
2. **DBD (Database Description).** Kedua router saling menyebut *ringkasan* (header) LSA yang dimiliki, tanpa isinya. Router dengan ID lebih tinggi menjadi master.
3. **LSR dan LSU.** Masing-masing meminta LSA yang belum dimiliki, dan tetangga mengirim isinya. Setelah selesai, hubungan mencapai *Full*, dan konsol mencetak `%OSPF-5-ADJCHG ... from LOADING to FULL, Loading Done`.
4. **Flooding.** LSA yang baru diteruskan ke semua router lain, yang kemudian menjalankan SPF lagi.

```
R1# show ip ospf neighbor
Neighbor ID     Pri   State           Dead Time   Address         Interface
2.2.2.2           1   FULL/DR         00:00:34    10.0.12.2       GigabitEthernet0/1
3.3.3.3           1   FULL/DR         00:00:34    10.0.13.2       GigabitEthernet0/2
```

Kolom `FULL/DR` itu memberi tahu peran tetangga pada kabelnya. Di segmen Ethernet OSPF memilih satu *designated router* dan satu *backup*, dengan router ID tertinggi yang menang. Di kabel antara dua router peran itu hampir tidak berpengaruh, tetapi di LAN dengan banyak router, DR mencegah setiap router membangun hubungan penuh dengan setiap router lain.

Metrik OSPF adalah *cost*, yang bawaannya 100 Mbps dibagi bandwidth antarmuka. Gigabit dan FastEthernet sama-sama berakhir di angka 1 (hasil 0,1 untuk Gigabit dibulatkan menjadi 1), jadi pada lab ini setiap kabel berharga 1. Karena itu PC1 ke PC5 memakai kabel langsung R1-R3 (cost 1 ditambah 1 untuk LAN), yang lebih murah daripada lewat R2 (cost 1 ditambah 1 ditambah 1). Naikkan cost Gi0/2 di R1 dan R3 menjadi 10 dengan `ip ospf cost 10`, dan OSPF memindahkan lalu lintas lewat R2 tanpa ada kabel yang dicabut. Samakan costnya (misalnya keduanya 2) dan kedua jalur terpasang bersamaan, dengan lalu lintas dibagi per tujuan. `show ip route ospf` menampilkan dua baris `via`.

OSPF di simulator ini adalah satu area dengan tetangga yang berbagi satu kabel. Di jaringan besar, area dipakai untuk membatasi seberapa jauh LSA menyebar.

## BGP

Tiga cara sebelumnya dipakai *di dalam* satu organisasi. BGP dipakai *di antara* organisasi, yang dalam istilah BGP disebut *autonomous system* (AS) dan diberi nomor. Di lab ini ada tiga AS: 65001 berisi R1 dan R4, 65002 berisi R2, dan 65003 berisi R3. Hubungan antar-AS adalah eBGP, sedangkan R1 dan R4 yang berada di AS yang sama saling terhubung lewat iBGP. R4 hanya terhubung ke R1, dengan LAN 172.16.4.0/24 dan dua PC sendiri (PC7 dan PC8).

```
R1(config)# router bgp 65001
R1(config-router)# bgp router-id 1.1.1.1
R1(config-router)# neighbor 10.0.12.2 remote-as 65002
R1(config-router)# neighbor 10.0.13.2 remote-as 65003
R1(config-router)# neighbor 10.0.14.2 remote-as 65001
R1(config-router)# network 172.16.1.0 mask 255.255.255.0
```

Tidak ada penemuan tetangga otomatis. Setiap tetangga ditulis tangan, lengkap dengan nomor AS-nya, dan *kedua ujung* harus saling menulis. Kalau remote-as salah satu sisi tidak cocok dengan AS sebenarnya, sesi berhenti di status `Active` dan tidak ada rute yang bertukar. Coba salah ketik angka itu di simulator dan lihat `show ip bgp summary`.

Sesi BGP dibuka di atas TCP port 179, jadi urutan di simulator berbeda dari OSPF: jabat tangan TCP, lalu pesan `OPEN` (berisi nomor AS dan BGP ID masing-masing), lalu `KEEPALIVE` yang mengonfirmasi, dan baru setelah itu sesi berstatus *Established*. Rute dipertukarkan lewat pesan `UPDATE`:

```
UPDATE  NLRI 172.16.1.0/24
        AS_PATH 65001, NEXT_HOP 10.0.12.1
```

`NLRI` adalah prefix yang diiklankan. `AS_PATH` adalah daftar AS yang dilewati, dan setiap router yang meneruskan rute itu ke tetangga eBGP menambahkan nomor AS-nya di depan. Karena itu BGP tidak punya metrik jarak dalam arti OSPF; ia memilih jalur dengan AS_PATH terpendek (setelah beberapa atribut lain yang tidak dimodelkan di sini). AS_PATH juga mencegah loop: router yang melihat AS-nya sendiri dalam path menolak rute itu.

```
R3# show ip bgp
     Network          Next Hop            Metric LocPrf Weight Path
 *>  172.16.1.0/24    10.0.13.1                0             0 65001 i
 *                    10.0.23.1                              0 65002 65001 i
```

R3 punya dua jalur ke LAN1. Tanda `*>` menandai yang terbaik: lewat R1 langsung, dengan satu AS dalam path. Jalur kedua, lewat R2, punya path lebih panjang dan hanya menjadi cadangan. Cabut kabel R1-R3: sesi dengan R1 turun (`%BGP-5-ADJCHANGE: neighbor 10.0.13.1 Down`), jalur pertama menghilang, dan jalur kedua otomatis menjadi yang terbaik tanpa pesan baru, karena R3 sudah memegangnya.

### iBGP: sesi di dalam satu AS

Baris `neighbor 10.0.14.2 remote-as 65001` di R1 berbeda dari dua baris sebelumnya: nomor AS-nya sama dengan AS R1 sendiri, jadi IOS menjadikannya sesi iBGP. Dibuka dengan cara yang sama (TCP, OPEN, KEEPALIVE), tetapi aturan sesudahnya berbeda dalam empat hal.

1. **AS_PATH tidak ditambah.** Rute melewati batas AS hanya sekali, jadi tidak ada AS baru yang perlu dicatat. R4 melihat LAN3 dengan path `65003`, bukan `65001 65003`.
2. **AD-nya 200, bukan 20.** Router lebih memercayai rute yang masuk dari AS luar daripada yang diteruskan router di dalam AS-nya sendiri.
3. **Rute dari iBGP tidak diteruskan ke tetangga iBGP lain.** Aturan ini mencegah loop di dalam AS, karena AS_PATH tidak berubah sehingga tidak bisa dipakai mendeteksi loop. Akibatnya, di AS besar semua router iBGP harus saling terhubung penuh (*full mesh*), atau memakai *route reflector*. Di AS dengan dua router, ini tidak terasa. Rute dari iBGP tetap boleh diteruskan ke tetangga eBGP: R1 menerima LAN4 dari R4 dan mengiklankannya ke R2 dan R3 dengan path `65001`.
4. **NEXT_HOP tidak berubah.** Ini jebakan yang paling sering dialami. Ketika R1 menerima LAN3 dari R3, NEXT_HOP-nya 10.0.13.2, alamat R3. Pada sesi eBGP, R1 menggantinya dengan alamat sendiri saat meneruskan ke luar. Pada sesi iBGP, R1 meneruskannya apa adanya ke R4, dan R4 tidak punya rute ke 10.0.13.2.

Ketik konfigurasi R1 dan R4 tanpa tugas terakhir (`next-hop-self`), lalu lihat di R4:

```
R4# show ip bgp
     Network          Next Hop            Metric LocPrf Weight Path
 *>i 172.16.1.0/24    10.0.14.1                0    100      0 i
   i 172.16.2.0/24    10.0.12.2                0    100      0 65002 i
   i 172.16.3.0/24    10.0.13.2                0    100      0 65003 i
```

Dua rute terakhir ada di tabel BGP, tetapi tanpa tanda `*`, artinya tidak valid karena NEXT_HOP-nya tidak terjangkau. Tabel routing R4 hanya berisi LAN1, dan ping dari PC7 ke PC5 gagal walaupun R3 tahu jalan pulang. Kolom `i` menandai rute yang dipelajari lewat iBGP dan LocPrf 100 adalah *local preference* bawaan.

Perbaikannya cukup satu baris di R1:

```
R1(config-router)# neighbor 10.0.14.2 next-hop-self
```

R1 sekarang mengganti NEXT_HOP dengan alamatnya sendiri di kabel ke R4 (10.0.14.1), yang dikenal R4. Barisnya berubah menjadi `*>i`, dan `show ip route bgp` di R4 menampilkan `B 172.16.3.0/24 [200/0] via 10.0.14.1`. Di jaringan sungguhan, tetangga iBGP biasanya dibuka antar-loopback dengan IGP di bawahnya, dan IGP itulah yang membuat NEXT_HOP luar terjangkau. Simulator memakai kabel langsung supaya jebakannya terlihat tanpa tambahan itu.

Satu jebakan BGP lain: perintah `network` hanya mengiklankan prefix yang sudah ada di tabel routing dengan prefix dan mask yang *persis sama*. Tulis `network 172.16.0.0 mask 255.255.0.0` padahal LAN-nya /24, dan tidak ada yang diiklankan sama sekali tanpa pesan kesalahan apa pun.

## Membandingkan keempatnya

| | Static | RIP | OSPF | BGP |
|---|---|---|---|---|
| Rute berasal dari | Ditulis manual | Tabel tetangga | Peta semua router | Iklan antar-AS |
| Metrik | Tidak ada | Jumlah hop | Cost (bandwidth) | AS_PATH dan atribut lain |
| AD | 1 | 120 | 110 | 20 (eBGP), 200 (iBGP) |
| Bereaksi pada kabel putus | Tidak | Ya, lambat | Ya, cepat | Ya, lewat jalur lain |
| Cocok untuk | Jaringan kecil, default route | Lab dan jaringan sangat kecil | Jaringan kampus dan perusahaan | Antar-organisasi dan internet |

Dalam praktik keempatnya sering dipakai bersamaan. Kampus menjalankan OSPF di dalam, rute default static atau BGP ke penyedia internet, dan BGP ke upstream. Itu sebabnya AD ada: ketika dua sumber menawarkan prefix yang sama, router punya aturan tetap untuk memilih.

## Coba sendiri

Simulator di bawah berisi empat lab, satu per tab, dengan topologi yang sama. Konfigurasikan lewat terminal IOS: klik router di topologi atau di tab terminal, lalu ketik. Tombol **Isi otomatis (diketik)** di daftar tugas mengetikkan konfigurasi untuk kamu, dan **Demo lengkap** menambah ping dan `tracert` setelahnya. Kotak **Kirim paket** mengirim ping dari perangkat mana pun ke alamat mana pun. Panel di sebelah kanan menampilkan tabel routing router yang sedang dipilih dan daftar pesan protokol yang melewati kabel. Klik sebuah kabel antar-router untuk mencabutnya.

/labs/routing

Urutan yang menurut saya paling berguna: di tab Static route, beri rute di R1 saja dan lihat balasan ping mati di R3, lalu lengkapi dan cabut kabel R1-R3. Di tab RIP, ketik konfigurasi tanpa `no auto-summary` dan baca `show ip route` di R2 sebelum memperbaikinya. Di tab OSPF, aktifkan router satu per satu dan perhatikan Hello, DBD, dan LSU di kabelnya, lalu naikkan cost. Di tab BGP, bandingkan `show ip bgp` di R3 sebelum dan sesudah kabel R1-R3 dicabut, lalu lihat `show ip bgp` di R4 sebelum dan sesudah `next-hop-self`.

## Yang disederhanakan

Simulator ini tidak memakai perangkat Cisco, dan seluruhnya berjalan di browser tanpa mengirim apa pun ke luar. Timer disingkat menjadi seketika: tidak ada interval Hello, update 30 detik RIP, atau hold-down. OSPF dimodelkan satu area dengan tetangga yang berbagi satu kabel langsung, dan BGP mencakup eBGP dan iBGP, tanpa atribut selain AS_PATH (local preference selalu 100) dan tanpa route reflector. Redistribusi antarprotokol, autentikasi, EIGRP, dan kebijakan routing tidak ada. Router transit menahan paket selama menunggu ARP, sedangkan perintah `ping` dari router sendiri tetap kehilangan paket pertamanya seperti IOS. Format keluaran perintah show mengikuti IOS, tetapi untuk ketepatan di perangkatmu sendiri, tetap uji dengan GNS3, Packet Tracer, atau perangkat sungguhan.
', '/images/blog/routing-protocols/cover.png', NULL, 'Static routing, RIP, OSPF, dan BGP dijelaskan lewat satu topologi tiga router dengan simulator Cisco IOS interaktif: tabel routing, AD, jebakan auto-summary, adjacency OSPF, AS_PATH BGP, iBGP dengan next-hop-self, dan failover.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 3000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 3000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 3000, '[{"title":"RFC 2453: RIP Version 2","authors":"Malkin, G.","year":"1998","url":"https://www.rfc-editor.org/rfc/rfc2453"},{"title":"RFC 2328: OSPF Version 2","authors":"Moy, J.","year":"1998","url":"https://www.rfc-editor.org/rfc/rfc2328"},{"title":"RFC 4271: A Border Gateway Protocol 4 (BGP-4)","authors":"Rekhter, Y., Li, T., dan Hares, S.","year":"2006","url":"https://www.rfc-editor.org/rfc/rfc4271"},{"title":"Computer Networking: A Top-Down Approach (bab 5, lapisan jaringan: control plane)","authors":"Kurose, J. F. dan Ross, K. W.","year":"2021"},{"title":"CCNA 200-301 Official Cert Guide, Volume 1 dan 2","authors":"Odom, W.","year":"2019"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'static-routing-rip-ospf-bgp-cisco');

INSERT INTO "Category" ("id","name","slug","createdAt","updatedAt")
SELECT 'clabcatjaringan-komputer', 'Jaringan Komputer', 'jaringan-komputer', CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Category" WHERE "slug" = 'jaringan-komputer');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagrouting', 'routing', 'routing', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'routing');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagcisco-ios', 'cisco ios', 'cisco-ios', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'cisco-ios');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagstatic-route', 'static route', 'static-route', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'static-route');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagrip', 'rip', 'rip', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'rip');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagospf', 'ospf', 'ospf', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'ospf');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagbgp', 'bgp', 'bgp', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'bgp');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagibgp', 'ibgp', 'ibgp', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'ibgp');

INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'static-routing-rip-ospf-bgp-cisco' AND c."slug" IN ('jaringan-komputer')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");

INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'static-routing-rip-ospf-bgp-cisco' AND t."slug" IN ('routing','cisco-ios','static-route','rip','ospf','bgp','ibgp')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id");

INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevrouting00000000000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000
FROM "Post" p WHERE p."slug" = 'static-routing-rip-ospf-bgp-cisco'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");
