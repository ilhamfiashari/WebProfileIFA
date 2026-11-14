-- Publishes the "VLAN, Trunk, dan Inter-VLAN Routing" article once.
-- Safe to re-run: the post is inserted only when its slug is free, and tags/category are
-- attached only to a post that has none yet, so an article edited later in the admin is never touched.

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabvlan00000000000000000', 'vlan-trunk-inter-vlan-routing-cisco', 'VLAN, Trunk, dan Inter-VLAN Routing dari Sisi Frame', 'Catatan praktikum Jaringan Komputer yang mengikuti frame dari PC sampai router: VLAN dan port access, trunk 802.1Q, router-on-a-stick, dan switch layer 3 dengan SVI. Dilengkapi simulator dengan terminal IOS dan paket ARP serta ICMP yang berjalan di topologi.', 'Hampir semua mahasiswa bisa menjawab "VLAN itu memisahkan broadcast domain". Kalau saya lanjutkan dengan "lalu kenapa PC di VLAN 10 tidak bisa mengirim ping ke PC di VLAN 20 padahal tersambung ke switch yang sama?", jawabannya biasanya berhenti di "karena beda VLAN". Jawaban itu benar, tapi tidak menjelaskan apa-apa. Yang menjelaskan adalah apa yang terjadi pada frame, dari kabel PC sampai ke router dan kembali.

Tulisan ini mengikuti frame itu. Kita mulai dari VLAN di satu switch, naik ke trunk antar-switch, lalu tiga cara membuat VLAN yang berbeda bisa saling berkomunikasi: router dengan satu kabel per VLAN, router-on-a-stick, dan switch layer 3. Simulator di tengah tulisan memakai terminal IOS yang meniru perangkat sungguhan, jadi sebaiknya konfigurasinya diketik sendiri sambil membaca.

## VLAN: satu switch, beberapa jaringan

Tanpa VLAN, semua port switch berada di satu broadcast domain. ARP request dari PC1 dikirim ke semua port, dan itu berlaku untuk setiap host. VLAN membagi switch menjadi beberapa switch virtual yang tidak saling melihat. Frame yang masuk dari port di VLAN 10 hanya akan diteruskan ke port VLAN 10, dan tabel MAC pun disimpan per VLAN.

Konfigurasinya dua langkah: membuat VLAN, lalu pasang port ke VLAN itu.

```
SW1(config)# vlan 10
SW1(config-vlan)# name SALES
SW1(config-vlan)# vlan 20
SW1(config-vlan)# name ENGINEERING
SW1(config-vlan)# interface fastethernet0/1
SW1(config-if)# switchport mode access
SW1(config-if)# switchport access vlan 10
```

Port yang dipasang ke satu VLAN disebut port *access*. PC yang tersambung ke sana tidak mengenal VLAN. Frame dari PC keluar polos, dan switch yang memutuskan "frame ini milik VLAN 10" berdasarkan konfigurasi port.

Ada satu perilaku yang membuat banyak orang bingung saat pertama kali melihatnya. Kalau kamu mengetik `switchport access vlan 30` padahal VLAN 30 belum dibuat, IOS tidak menolak. Ia membuat VLAN 30 sendiri dan mencetak `% Access VLAN does not exist. Creating vlan 30`. Nama VLAN-nya otomatis menjadi VLAN0030. Itu sebabnya kesalahan ketik pada nomor VLAN sering baru ketahuan berhari-hari kemudian.

Di lab pertama, coba ping dari PC1 ke PC3 sebelum trunk dibuat. Keduanya di VLAN 10, tetapi berada di switch yang berbeda, dan tidak ada yang menghubungkan kedua switch untuk VLAN itu.

## Trunk: satu kabel, banyak VLAN

Antar-switch kita tidak mau memasang satu kabel per VLAN. Solusinya trunk: satu kabel yang membawa frame dari banyak VLAN, dan karena frame di kabel itu bercampur, setiap frame harus diberi tanda VLAN-nya. Tanda itulah *tag* 802.1Q, 4 byte yang disisipkan di antara alamat MAC sumber dan field tipe. Isinya TPID 0x8100 (yang menandakan "tag menyusul"), 3 bit prioritas, 1 bit DEI, lalu 12 bit nomor VLAN.

Di simulator, klik salah satu paket yang melewati trunk lalu buka tab Hex. Pada byte ke-13 sampai 16 kamu akan melihat `81 00 00 0a` untuk VLAN 10. Frame yang keluar ke PC tidak punya tag sama sekali: tag hanya ada di kabel trunk, ditambahkan oleh switch pengirim dan dilepas oleh switch penerima.

```
SW1(config)# interface gigabitethernet0/1
SW1(config-if)# switchport mode trunk
SW1(config-if)# switchport trunk allowed vlan 10,20
```

Baris terakhir membatasi trunk hanya untuk VLAN yang memang perlu. Kalau dilewatkan, trunk membawa semua VLAN, dan itu merepotkan saat kamu mencoba menelusuri masalah. `show interfaces trunk` menampilkan hasilnya:

```
Port        Mode         Encapsulation  Status        Native vlan
Gi0/1       on           802.1q         trunking      1

Port        Vlans allowed on trunk
Gi0/1       10,20
```

Trunk punya tiga sifat yang perlu dipahami:

**VLAN native** adalah satu-satunya VLAN yang melewati trunk tanpa tag. Bawaannya VLAN 1. Kedua ujung harus sepakat tentang VLAN native, kalau tidak frame akan tersesat ke VLAN yang salah.

**Daftar allowed VLAN harus cocok di kedua ujung.** Coba di SW2 batasi hanya VLAN 10, lalu ping dari PC2 ke PC4 (keduanya VLAN 20). Frame berhasil melewati kabel dan baru dibuang di switch seberang. Di event list simulator, baris itu berwarna merah dengan penjelasan "VLAN 20 tidak ada dalam daftar allowed VLAN trunk". Kalau pembatasnya ada di SW1, frame bahkan tidak pernah dikirim, dan tidak ada satu pun peristiwa yang muncul di SW2. Dari sisi PC kedua kasus itu kelihatan sama (ping timeout), tetapi petunjuk mencarinya berbeda.

**DTP bisa membuat trunk tanpa kamu minta.** Port switch Cisco secara bawaan berada dalam mode *dynamic auto*: ia mau menjadi trunk kalau ujung seberang yang memintanya. Jadi cukup satu ujung yang diberi `mode trunk`, dan ujung lainnya ikut menjadi trunk. Itu praktis di lab dan berbahaya di jaringan sungguhan, karena itu praktik yang baik adalah menetapkan mode secara eksplisit di kedua ujung.

## Antar VLAN: butuh perangkat layer 3

Sekarang kembali ke pertanyaan awal. PC1 (192.168.10.11) dan PC2 (192.168.20.11) berada di VLAN yang berbeda, dan itu berarti subnet yang berbeda. Saat PC1 hendak mengirim ke 192.168.20.11, ia menghitung bahwa alamat itu di luar subnetnya, lalu mengirim paketnya ke gateway. Ia perlu MAC gateway untuk itu, jadi ia mengirim ARP request untuk 192.168.10.1.

Pada lab pertama tidak ada yang punya alamat itu, jadi ARP request menyebar di VLAN 10, tidak ada yang menjawab, dan ping berakhir dengan `Request timed out`. Paket ICMP-nya sendiri bahkan tidak pernah dikirim: tanpa MAC gateway, tidak ada frame yang bisa dibentuk.

Yang kurang adalah perangkat layer 3 yang punya satu kaki di tiap VLAN. Ada tiga cara memberikannya, dari yang paling mudah dibayangkan.

### Router dengan satu kabel per VLAN

Cara paling lurus: router punya dua antarmuka, dan masing-masing dicolok ke satu port switch. Port switch yang pertama dibuat access di VLAN 1, yang kedua access di VLAN 2. Bagi switch, router hanya dua PC tambahan. Bagi router, ia punya dua jaringan yang terhubung langsung, 192.168.5.0/24 dan 192.168.6.0/24.

Topologinya seperti yang biasa dibuat di Packet Tracer: dua switch dihubungkan trunk antar-switch yang membawa VLAN 1 dan 2, dan dari switch kedua ada dua kabel ke router.

```
SW2(config)# interface gigabitethernet0/1
SW2(config-if)# switchport mode access
SW2(config-if)# switchport access vlan 1
SW2(config)# interface gigabitethernet0/2
SW2(config-if)# switchport mode access
SW2(config-if)# switchport access vlan 2

R1(config)# interface gigabitethernet0/0
R1(config-if)# ip address 192.168.5.1 255.255.255.0
R1(config-if)# no shutdown
R1(config)# interface gigabitethernet0/1
R1(config-if)# ip address 192.168.6.1 255.255.255.0
R1(config-if)# no shutdown
```

Alamat router di tiap antarmuka menjadi gateway semua PC di VLAN itu. Saat PC1 (192.168.5.11) ping PC4 (192.168.6.14), frame-nya naik ke SW2 lewat trunk antar-switch dan keluar dari Gi0/1 SW2 menuju Gi0/0 router, tanpa tag karena ini port access. Router mencocokkan 192.168.6.14 dengan antarmuka Gi0/1-nya, mengurangi TTL menjadi 127, lalu mengirim frame baru keluar dari Gi0/1 router. Frame itu masuk ke Gi0/2 SW2, port access VLAN 2, dan dari sana diantar ke PC4. Satu switch yang sama dilewati dua kali, tetapi lewat dua port dan dua kabel yang berbeda.

Kekurangannya jelas: setiap VLAN baru butuh antarmuka router baru dan kabel baru. Dengan 10 VLAN, router perlu 10 port. Itu sebabnya cara berikutnya ada.

### Router-on-a-stick

Kalau ada router dengan satu antarmuka, kita bisa menyambungkannya ke switch lewat trunk, lalu membagi antarmuka itu menjadi beberapa *subinterface*, satu untuk tiap VLAN.

```
R1(config)# interface gigabitethernet0/0
R1(config-if)# no shutdown
R1(config-if)# interface gigabitethernet0/0.10
R1(config-subif)# encapsulation dot1Q 10
R1(config-subif)# ip address 192.168.10.1 255.255.255.0
R1(config-subif)# interface gigabitethernet0/0.20
R1(config-subif)# encapsulation dot1Q 20
R1(config-subif)# ip address 192.168.20.1 255.255.255.0
```

Urutan `encapsulation` lalu `ip address` wajib diikuti. Kalau kamu memasang alamat IP lebih dulu, IOS menjawab `% Configuring IP routing on a LAN subinterface is only allowed if that subinterface is already configured as part of an IEEE 802.10, IEEE 802.1Q, or ISL Virtual LAN`. Pesan yang panjang itu hanya berarti: beri tahu dulu VLAN mana yang dilayani subinterface ini.

Lalu apa yang terjadi saat PC1 mengirim ping ke PC2? Ikuti di event list:

PC1 meng-ARP gateway-nya dan router menjawab dengan MAC antarmuka Gi0/0. Paket ICMP kemudian dikirim dengan MAC tujuan router, masuk ke SW1 di port VLAN 10, keluar lewat trunk dengan tag VLAN 10. Router menerima frame bertag itu, mencocokkannya dengan subinterface Gi0/0.10, dan melepas tag-nya. Ia memeriksa tabel routing, menemukan 192.168.20.0/24 terhubung langsung lewat Gi0/0.20, mengurangi TTL dari 128 menjadi 127, lalu membungkus ulang paketnya dalam frame baru dengan MAC sumber router dan MAC tujuan PC2, kali ini bertag VLAN 20. Frame itu kembali ke SW1 lewat kabel yang sama dan keluar ke PC2.

Kabel trunk itu dilewati dua kali: sekali naik ke router, sekali turun. Karena itu namanya "on a stick", dan kapasitas satu kabel itu pula yang membatasi kinerjanya.

Ada satu hal lagi yang membuat orang mengira konfigurasinya salah padahal tidak. Ping pertama biasanya gagal. Router belum punya MAC PC2, jadi saat paket pertama tiba, ia mengirim ARP request dan membuang paket itu. IOS tidak menahan paket yang menunggu ARP. Pada pengujian dari router sendiri, hasilnya terlihat seperti ini:

```
R1# ping 192.168.20.10
Sending 5, 100-byte ICMP Echos to 192.168.20.10, timeout is 2 seconds:
.!!!!
Success rate is 80 percent (4/5)
```

Titik pertama itu adalah ARP. Jalankan ping yang sama sekali lagi dan hasilnya `!!!!!`. Di PC Windows, hal serupa tampil sebagai `Request timed out` pada balasan pertama. Tombol "Kosongkan ARP & MAC" di simulator mengembalikan kondisi ini supaya kamu bisa melihatnya lagi.

### Switch layer 3 dan SVI

Pada jaringan kampus, memutar semua lalu lintas antar-VLAN lewat satu kabel ke router kurang baik sebagai desain. Switch layer 3 melakukan routing di dalam dirinya sendiri, dengan *interface VLAN* (SVI) sebagai gateway untuk masing-masing VLAN.

```
DSW1(config)# ip routing
DSW1(config)# interface vlan 10
DSW1(config-if)# ip address 192.168.10.1 255.255.255.0
DSW1(config-if)# no shutdown
DSW1(config)# interface vlan 20
DSW1(config-if)# ip address 192.168.20.1 255.255.255.0
DSW1(config-if)# no shutdown
```

Pada lab keempat ada dua switch akses (ASW1 dan ASW2) dan satu switch layer 3 (DSW1) di bawahnya. Switch akses cukup bekerja di layer 2: VLAN, port PC, dan trunk. Hanya ASW2 yang punya trunk ke DSW1, jadi frame dari PC di ASW1 melewati dua trunk sebelum sampai ke gateway. Tidak ada subinterface dan tidak ada router terpisah. Jalur frame yang sama dengan router-on-a-stick tetap terlihat di simulator, hanya "kaki" tempat ia dibelokkan sekarang ada di dalam DSW1.

Switch ini punya tiga jebakan yang sering membuat mahasiswa tertahan lama.

Pertama, pada switch lama seperti Catalyst 3560, `switchport mode trunk` ditolak dengan pesan `Command rejected: An interface whose trunk encapsulation is "Auto" can not be configured to "trunk" mode`. Kamu harus mengetik `switchport trunk encapsulation dot1q` lebih dulu. Switch yang lebih baru hanya mendukung dot1q, jadi perintah itu tidak ada lagi di sana.

Kedua, SVI hanya berstatus *up* kalau VLAN-nya ada di database switch itu dan ada paling sedikit satu port aktif di VLAN tersebut. Membuat `interface vlan 20` tanpa `vlan 20` di database menghasilkan SVI yang tetap down. Cek dengan `show ip interface brief`.

Ketiga, tanpa `ip routing` switch ini tetap berperilaku seperti switch biasa. SVI-nya menjawab ping ke alamatnya sendiri, tetapi tidak meneruskan paket antar VLAN. Coba matikan dengan `no ip routing` lalu ping PC4 dari PC1.

### Memilih di antara keduanya

Satu kabel per VLAN hanya masuk akal untuk dua atau tiga VLAN. Router-on-a-stick cukup untuk lab, cabang kecil, atau situasi ketika hanya ada satu router. Begitu lalu lintas antar-VLAN menjadi besar, switch layer 3 hampir selalu pilihan yang lebih masuk akal, karena routing dikerjakan oleh hardware di dalam switch dan tidak ada kabel tunggal yang menjadi leher botol.

## Coba sendiri

Simulator di bawah berisi empat lab, dipilih lewat tab di atasnya. Perangkat dikonfigurasi lewat terminal IOS: klik perangkatnya di topologi atau tab terminal, lalu ketik. PC juga dimulai tanpa alamat: tugas pertama di setiap lab mengatur IP, subnet mask, dan gateway tiap PC dengan `netsh interface ip set address name="FastEthernet0" static <ip> <mask> <gateway>`, seperti di Command Prompt Windows. Untuk mengirim paket, pakai kotak **Kirim paket** di bawah topologi: pilih asal dan tujuan, lalu tekan "Kirim ping". Kalau tidak mau mengetik, tombol "Isi otomatis (diketik)" di daftar tugas mengetikkan seluruh konfigurasi untuk kamu, dan "Demo lengkap" menambahkan dua ping setelahnya. `?` dan Tab bekerja seperti di IOS, begitu juga singkatan seperti `sh vl br`.

/labs/vlan

Urutan yang menurut saya paling berguna: selesaikan lab pertama dan ping PC1 ke PC3, lalu buka tab Hex dan cari tag 802.1Q di paket yang melewati trunk. Di lab kedua, kirim ping PC1 ke PC4 dua kali lalu bandingkan event list-nya, dan perhatikan baris merah pada ping pertama. Setelah itu matikan trunk antar-switch (`no switchport mode trunk`) dan lihat PC di VLAN 2 kehilangan hubungan, sementara VLAN 1 anehnya masih tersambung. Di lab ketiga, bandingkan kabel tunggal ke router dengan dua kabel di lab kedua. Di lab keempat, ketik `switchport mode trunk` pada DSW1 sebelum encapsulation-nya dan baca pesan galatnya.

## Yang disederhanakan

Simulator ini bukan perangkat Cisco, dan tidak semua yang ada di jaringan nyata dimodelkan. Spanning tree, VTP, dan CDP tidak ada. Tabel MAC dan ARP tidak kedaluwarsa. Selisih waktu pada event list dan nilai `time=` pada ping adalah perkiraan. Yang dimodelkan dengan serius adalah hal-hal yang dibahas di atas: tagging 802.1Q, mode access dan trunk (termasuk DTP), tabel MAC per VLAN, ARP, subinterface, SVI, dan perilaku IOS yang membuang paket pertama saat menunggu ARP. Format keluaran perintah show dibuat mengikuti IOS, tetapi untuk ketepatan di perangkatmu sendiri, tetap uji dengan GNS3, Packet Tracer, atau perangkat sungguhan.', '/images/blog/vlan/cover.png', NULL, 'VLAN, trunk 802.1Q, router-on-a-stick, dan SVI dijelaskan lewat frame yang berjalan, dengan simulator terminal Cisco IOS yang bisa diketik langsung.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 2000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 2000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 2000, '[{"title":"IEEE 802.1Q-2018: Bridges and Bridged Networks","authors":"IEEE","year":"2018"},{"title":"Computer Networking: A Top-Down Approach (bab 6, lapisan tautan dan LAN)","authors":"Kurose, J. F. dan Ross, K. W.","year":"2021"},{"title":"CCNA 200-301 Official Cert Guide, Volume 1","authors":"Odom, W.","year":"2019"},{"title":"RFC 826: An Ethernet Address Resolution Protocol","authors":"Plummer, D.","year":"1982","url":"https://www.rfc-editor.org/rfc/rfc826"},{"title":"RFC 792: Internet Control Message Protocol","authors":"Postel, J.","year":"1981","url":"https://www.rfc-editor.org/rfc/rfc792"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'vlan-trunk-inter-vlan-routing-cisco');

INSERT INTO "Category" ("id","name","slug","createdAt","updatedAt")
SELECT 'clabcatjaringan-komputer', 'Jaringan Komputer', 'jaringan-komputer', CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Category" WHERE "slug" = 'jaringan-komputer');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagvlan', 'vlan', 'vlan', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'vlan');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagtrunk', 'trunk', 'trunk', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'trunk');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtaginter-vlan-routing', 'inter-vlan routing', 'inter-vlan-routing', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'inter-vlan-routing');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagcisco-ios', 'cisco ios', 'cisco-ios', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'cisco-ios');

INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'vlan-trunk-inter-vlan-routing-cisco' AND c."slug" IN ('jaringan-komputer')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");

INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'vlan-trunk-inter-vlan-routing-cisco' AND t."slug" IN ('vlan','trunk','inter-vlan-routing','cisco-ios')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id");

INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevvlan00000000000000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000
FROM "Post" p WHERE p."slug" = 'vlan-trunk-inter-vlan-routing-cisco'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");
