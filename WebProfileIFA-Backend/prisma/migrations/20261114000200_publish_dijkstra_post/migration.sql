-- Publishes the "Dijkstra dan Bellman-Ford" article once.
-- Safe to re-run: the post is inserted only when its slug is free, and tags/category are
-- attached only to a post that has none yet, so an article edited later in the admin is never touched.

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabdijkstra0000000000000', 'dijkstra-bellman-ford-routing-jaringan', 'Dijkstra dan Bellman-Ford: Dua Cara Router Memilih Jalan', 'Catatan kuliah Jaringan Komputer tentang dua algoritma rute terpendek dan di mana keduanya hidup di jaringan nyata: Dijkstra di OSPF, Bellman-Ford yang terdistribusi di RIP, termasuk link putus dan count-to-infinity. Dilengkapi simulator yang bisa dijalankan langsung.', 'Di mata kuliah Algoritma, Dijkstra dan Bellman-Ford biasanya diajarkan sebagai dua cara mencari jalur terpendek di graf, lengkap dengan simpul A sampai F dan angka di tiap garis. Di Jaringan Komputer, graf yang sama muncul lagi, tapi sekarang simpulnya adalah router, garisnya adalah kabel, dan jawabannya menentukan ke mana paketmu benar-benar pergi. Hampir semua mahasiswa baru sadar kedua materi itu satu keluarga ketika saya menaruh keduanya berdampingan.

Tulisan ini mengikuti urutan yang saya pakai di kelas: dua algoritmanya dulu, lalu di mana masing-masing hidup di jaringan nyata. Simulator di tengah tulisan bisa dijalankan langkah demi langkah, jadi sebaiknya dibuka sambil membaca.

## Dijkstra: peta lengkap di tangan satu router

Dijkstra bekerja kalau kita memegang peta utuh. Mulai dari sumber, pilih router yang paling dekat dan belum final, kunci jaraknya, lalu periksa apakah lewat router itu ada jalan yang lebih pendek ke tetangganya. Ulangi sampai semua router terkunci.

Alasan "kunci" itu aman adalah syarat yang sering dilupakan: semua bobot harus positif. Kalau jarak ke R3 sudah terkecil di antara yang tersisa, tidak mungkin ada jalan memutar yang menghasilkan jarak lebih kecil, karena setiap link tambahan hanya menambah biaya. Begitu ada bobot negatif, argumen itu runtuh, dan Dijkstra akan memberi jawaban yang salah tanpa memberi tanda apa pun.

Bentuk Python-nya pendek kalau kita pakai antrean prioritas:

```python
import heapq

def dijkstra(graph, source):
    dist = {node: float(''inf'') for node in graph}
    prev = {node: None for node in graph}
    dist[source] = 0
    queue = [(0, source)]

    while queue:
        d, w = heapq.heappop(queue)
        if d > dist[w]:
            continue                      # entri basi, w sudah final lewat jalan lain
        for v, cost in graph[w]:
            if d + cost < dist[v]:
                dist[v] = d + cost
                prev[v] = w
                heapq.heappush(queue, (dist[v], v))
    return dist, prev
```

Fungsi itu mengembalikan jarak dan `prev`. Dengan `prev` kita bisa menelusuri jalur mundur dari tujuan. Di router, yang disimpan bahkan lebih sedikit dari itu, dan itu yang akan kita bahas setelah Bellman-Ford.

## Bellman-Ford: memeriksa semua link berulang-ulang

Bellman-Ford tidak memilih siapa yang paling dekat. Ia hanya memeriksa semua link, berulang-ulang, dan memperbaiki jarak setiap kali ada jalan yang lebih pendek. Setelah pass pertama, semua rute yang hanya terdiri dari satu link sudah benar. Setelah pass kedua, semua rute dengan dua link sudah benar, dan seterusnya. Karena rute terpendek paling banyak memuat V − 1 link, V − 1 pass sudah cukup.

```python
def bellman_ford(edges, nodes, source):
    dist = {node: float(''inf'') for node in nodes}
    prev = {node: None for node in nodes}
    dist[source] = 0

    for _ in range(len(nodes) - 1):
        changed = False
        for u, v, w in edges:
            if dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
                prev[v] = u
                changed = True
        if not changed:
            break                         # satu pass tanpa perubahan: selesai lebih awal

    for u, v, w in edges:                 # pass tambahan
        if dist[u] + w < dist[v]:
            raise ValueError(''negative cycle'')
    return dist, prev
```

Harga yang dibayar adalah kerja yang lebih banyak, O(V·E) melawan O((V+E) log V) untuk Dijkstra. Imbalannya dua kemampuan yang tidak dimiliki Dijkstra. Bobot negatif boleh ada, dan pass tambahan di akhir bisa mendeteksi negative cycle: kalau setelah V − 1 pass masih ada link yang bisa memperbaiki jarak, berarti ada putaran yang setiap kali dilalui menurunkan biaya tanpa batas, sehingga "jalur terpendek" tidak ada. Di simulator, tab Bellman-Ford punya kotak centang untuk menyalakan siklus itu.

## Di jaringan: mana yang dipakai, dan kenapa

Di jaringan, kedua algoritma itu dipakai dengan cara yang berbeda. Bobot link tidak pernah negatif, jadi Dijkstra selalu bisa dipakai, dan perbedaannya ada pada siapa yang memegang peta.

### Link-state: setiap router menjalankan Dijkstra sendiri

OSPF dan IS-IS bekerja dengan prinsip link-state. Setiap router mengumumkan link miliknya beserta biayanya dalam paket LSA (di OSPF), dan pengumuman itu di-*flood* ke seluruh jaringan. Hasilnya, setiap router memegang peta yang sama persis, lalu menjalankan Dijkstra sendiri dengan dirinya sebagai sumber.

Dari pohon jalur terpendek itu, router hanya mengambil satu hal untuk tiap tujuan: router tetangga pertama di jalur itu, atau *next hop*. Tabel di sebelah kanan simulator menunjukkan hal itu. R1 tidak perlu tahu bahwa jalur ke R6 adalah R1 → R3 → R5 → R6. Ia cukup tahu bahwa paket tujuan R6 dikeluarkan lewat R3, dan R3 akan mengurus sisanya dari petanya sendiri.

Biaya link di OSPF diturunkan dari kapasitas: bandwidth referensi dibagi bandwidth link. Dengan referensi bawaan 100 Mbps, link FastEthernet berbiaya 1, dan link gigabit pun berbiaya 1, karena hasil bagi dibulatkan ke bawah dengan batas minimum 1. Akibatnya router bisa menganggap jalur gigabit dan jalur 100 Mbps sama bagusnya, kecuali referensinya dinaikkan. Ini salah satu kekeliruan konfigurasi yang paling sering saya temui di praktikum.

Ketika dua jalur bernilai sama, seperti di R5 pada simulator, router OSPF boleh memakai keduanya sekaligus (ECMP). Itu sebabnya simulator menandai kasus seri secara khusus.

Kelebihan link-state adalah konvergensi yang cepat: begitu satu link putus, kabarnya di-flood, dan semua router menghitung ulang dari peta yang sudah diperbarui. Kekurangannya ada pada memori dan CPU, karena setiap router menyimpan seluruh peta. Itu sebabnya jaringan besar dipecah menjadi *area* agar peta yang dijaga tiap router tidak terlalu besar.

### Distance vector: Bellman-Ford yang dibagi-bagi

Pada distance vector, tidak ada router yang melihat peta. Setiap router hanya menukar tabel jaraknya dengan tetangganya, dan persamaan Bellman-Ford, yaitu `D(x,y) = min over v { c(x,v) + D(v,y) }`, dijalankan serentak di semua router. Itulah RIP. Metriknya jumlah hop, nilai 16 dianggap tak hingga, dan secara bawaan tabel dikirim berkala setiap 30 detik.

Tab "Distance vector" menampilkan jaringan enam router dari tabel yang masing-masing hanya tahu tetangganya, sampai konvergen setelah beberapa putaran. Coba juga skenario link putus: hanya dua router yang langsung tahu, sisanya baru mengetahui lewat vektor tetangga.

### Kabar buruk merambat pelan

Kelemahan distance vector paling jelas terlihat pada skenario ketiga. Tiga router berderet R1-R2-R3. R2 menjangkau R1 dengan jarak 1, dan R3 menjangkau R1 lewat R2 dengan jarak 2. Lalu link R1-R2 putus.

R2 kehilangan rute langsungnya, tetapi masih menyimpan vektor R3 yang menyatakan "R1 berjarak 2". Dari sudut pandang R2, itu kabar baik: R1 ternyata bisa dicapai lewat R3 dengan jarak 3. Padahal rute R3 ke R1 justru lewat R2. R3 lalu menerima vektor R2 yang menyatakan "R1 berjarak 3" dan memperbarui miliknya jadi 4. R2 menerima 4 dan memperbarui jadi 5. Keduanya saling menaikkan angka sedikit demi sedikit, dan paket ke R1 berputar di antara keduanya selama itu. Angkanya baru berhenti ketika mencapai 16, batas tak hingga di RIP. Fenomena ini disebut *count to infinity*.

Cara paling sederhana untuk mencegahnya adalah *poisoned reverse*: R3 tidak boleh memberi tahu R2 jarak yang rutenya justru lewat R2 dengan nilai sebenarnya, sehingga ia mengiklankan ∞. Pada simulator, centang opsi itu lalu jalankan ulang skenarionya, dan R2 langsung tahu R1 tidak terjangkau tanpa perlu menghitung sampai 16. Perlu dicatat bahwa poisoned reverse hanya menyelesaikan siklus antara dua router. Pada topologi yang lebih rumit, count-to-infinity masih bisa terjadi, sehingga implementasi nyata menambah triggered update dan holddown timer.

BGP, protokol antar-ISP, juga berkerabat dengan distance vector, tapi ia membawa seluruh daftar AS yang dilewati rute itu. Router yang menemukan nomor AS-nya sendiri di daftar itu menolak rute tersebut karena berarti rute itu berputar. Cara itu menghindari count-to-infinity tanpa perlu batas 16.

## Coba sendiri

Simulator di bawah memuat ketiganya. Pilih tab, jalankan otomatis atau maju satu langkah, atau geser penunjuk langkah untuk melompat. Setiap titik yang bergerak di sepanjang link menandai perbandingan yang sedang dihitung (Dijkstra dan Bellman-Ford) atau vektor yang dikirim antar router (distance vector). Angka di tabel muncul dari perhitungan di graf.

/labs/shortest-path

Urutan yang menurut saya paling berguna: jalankan Dijkstra sampai selesai dan baca tabel forwarding yang terbentuk; di tab Bellman-Ford, nyalakan negative cycle dan lihat pass tambahan menangkapnya; terakhir, jalankan count-to-infinity dua kali, tanpa dan dengan poisoned reverse, lalu bandingkan jumlah putarannya.

## Hal yang disederhanakan

Semua hitungan di simulator berasal dari kode yang saya uji terhadap Floyd-Warshall, jadi jaraknya dapat dipercaya. Yang disederhanakan adalah waktunya. Pada distance vector, semua router bertukar vektor serentak per putaran, sedangkan jaringan nyata mengirimnya berkala dan tidak serempak. RIP di simulator memakai biaya link, sedangkan RIP asli menghitung jumlah hop. Kalau ingin melihat protokol yang sebenarnya, GNS3 atau Packet Tracer cukup untuk mengulang percobaan ini dengan konfigurasi OSPF dan RIP sungguhan.', '/images/blog/routing/cover.png', NULL, 'Dijkstra dan Bellman-Ford dalam routing jaringan: cara kerja, OSPF dan RIP, count-to-infinity, dilengkapi simulator interaktif langkah demi langkah.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 1000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 1000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 1000, '[{"title":"Computer Networking: A Top-Down Approach (bab 5, lapisan jaringan: control plane)","authors":"Kurose, J. F. dan Ross, K. W.","year":"2021"},{"title":"RFC 2328: OSPF Version 2","authors":"Moy, J.","year":"1998","url":"https://www.rfc-editor.org/rfc/rfc2328"},{"title":"RFC 2453: RIP Version 2","authors":"Malkin, G.","year":"1998","url":"https://www.rfc-editor.org/rfc/rfc2453"},{"title":"Introduction to Algorithms (bab 24, single-source shortest paths)","authors":"Cormen, T. H. dkk.","year":"2022"},{"title":"RFC 4271: A Border Gateway Protocol 4 (BGP-4)","authors":"Rekhter, Y. dkk.","year":"2006","url":"https://www.rfc-editor.org/rfc/rfc4271"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'dijkstra-bellman-ford-routing-jaringan');

INSERT INTO "Category" ("id","name","slug","createdAt","updatedAt")
SELECT 'clabcatjaringan-komputer', 'Jaringan Komputer', 'jaringan-komputer', CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Category" WHERE "slug" = 'jaringan-komputer');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagjaringan-komputer', 'jaringan komputer', 'jaringan-komputer', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'jaringan-komputer');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagdijkstra', 'dijkstra', 'dijkstra', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'dijkstra');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagbellman-ford', 'bellman-ford', 'bellman-ford', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'bellman-ford');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagrouting', 'routing', 'routing', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'routing');

INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'dijkstra-bellman-ford-routing-jaringan' AND c."slug" IN ('jaringan-komputer')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");

INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'dijkstra-bellman-ford-routing-jaringan' AND t."slug" IN ('jaringan-komputer','dijkstra','bellman-ford','routing')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id");

INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevdijkstra0000000000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000
FROM "Post" p WHERE p."slug" = 'dijkstra-bellman-ford-routing-jaringan'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");
