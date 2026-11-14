-- Publishes the "Blockchain" article once.
-- Safe to re-run: the post is inserted only when its slug is free, and tags/category are
-- attached only to a post that has none yet, so an article edited later in the admin is never touched.

INSERT INTO "Post" ("id","slug","title","summary","content","image","seoTitle","metaDescription","commentsEnabled","published","publishedAt","createdAt","updatedAt","referencesJson")
SELECT 'clabblockchain00000000000', 'blockchain-cara-kerja-hash-sampai-konsensus', 'Blockchain: Cara Kerja dari Hash sampai Konsensus', 'Buku kas yang dipegang semua orang dan nggak bisa ditulis ulang diam-diam. Bongkar cara kerja blockchain dari hash, blok, pohon Merkle, tanda tangan digital, sampai proof of work, fork, serangan 51%, dan proof of stake, dengan simulator yang menghitung semuanya sungguhan.', 'Bayangin arisan di kantor yang uangnya dicatat bendahara di satu buku. Semua orang percaya buku itu karena bendaharanya jujur. Suatu hari ada yang bilang "perasaan aku sudah bayar bulan lalu", bendahara membuka bukunya, dan angka di halaman itu ternyata sudah dicoret dan ditulis ulang. Nggak ada yang bisa membuktikan siapa yang benar, karena satu-satunya salinan catatan itu ada di tangan satu orang.

Blockchain menjawab masalah ini dengan mengubah siapa yang memegang buku itu. Buku kasnya dipegang oleh semua orang, setiap halaman diikat ke halaman sebelumnya dengan sidik jari matematis, dan setiap penambahan halaman diperiksa oleh semua pemegang salinan. Mengubah satu angka di halaman lama berarti mengulang semua halaman sesudahnya, dan mengubahnya diam-diam di semua salinan sekaligus. Di tulisan ini kita bongkar cara kerjanya dari bawah: hash, blok, pohon Merkle, tanda tangan digital, jaringan, lalu konsensus. Simulator di akhir tulisan menghitung semuanya sungguhan di browser, jadi sebaiknya dibuka sambil membaca.

## Masalah yang mau diselesaikan

Uang digital punya masalah yang nggak dimiliki uang kertas: file bisa disalin. Kalau saldo cuma berupa angka di komputer, apa yang mencegah seseorang membayar dua toko dengan koin yang sama? Itu disebut *double spending*. Jawaban yang biasa adalah pihak ketiga yang dipercaya, misalnya bank, yang memegang buku besar dan menolak pembayaran kedua.

Blockchain menghapus pihak ketiga itu dengan mengganti kepercayaan pada satu orang dengan aturan yang bisa diperiksa siapa saja. Ada tiga hal yang harus dijamin tanpa bendahara: hanya pemilik koin yang bisa membelanjakannya, semua orang melihat urutan transaksi yang sama, dan riwayat lama nggak bisa ditulis ulang. Tiga jaminan itu dikerjakan oleh lapisan yang berbeda.

![Lima lapisan blockchain dari atas ke bawah: aplikasi dan dompet, jaringan peer-to-peer, konsensus, struktur data, dan kriptografi](/images/blog/blockchain/arsitektur-lima-lapisan.png)

Tiap lapisan hanya bergantung pada lapisan di bawahnya. Mengganti cara memilih siapa yang berhak menambah blok (lapisan konsensus) nggak mengubah cara blok disusun atau cara transaksi ditandatangani. Itu sebabnya Bitcoin dan Ethereum berbeda di konsensus tetapi memakai kriptografi yang hampir sama.

## Hash: sidik jari data

Semuanya berawal dari fungsi hash. SHA-256, yang dipakai Bitcoin, menerima data apa pun dengan panjang berapa pun dan selalu mengeluarkan 256 bit, biasanya ditulis 64 digit heksadesimal.

```js
import { createHash } from "node:crypto";
const sha = (s) => createHash("sha256").update(s).digest("hex");

sha("Halo blockchain");
// 0dd8d69e6c63c8a081d77ab2f9831b0c0a383f5d3eb6185862e98e1f571bc6ab
sha("Halo blockchaiN");
// 1c6c160ab1a20f8e4cdb32a4fc456fe700886981d804c3fc5723fd5403f2c98e
```

Dua masukan itu hanya berbeda satu huruf (n kecil menjadi N besar), tetapi hash-nya nggak mirip sama sekali. Dari 256 bit, 121 bit berubah, hampir separuh. Efek ini disebut *avalanche* dan memang dirancang: fungsi hash dibuat supaya perubahan sekecil apa pun menghasilkan keluaran yang tampak acak. Empat sifat yang kita andalkan:

- Deterministik. Masukan yang sama selalu menghasilkan hash yang sama, di komputer mana pun.
- Ukuran tetap. Satu huruf atau satu film, hasilnya tetap 32 byte.
- Satu arah. Dari hash nggak ada cara menebak masukannya selain mencoba satu per satu.
- Tahan tabrakan. Menemukan dua masukan berbeda dengan hash sama praktis mustahil.

Buka tab **1. Hash** di simulator, ketik apa saja, lalu tekan "Ubah 1 bit". Kotak-kotak kecil di bawahnya adalah 256 bit hash, dan yang berwarna oranye adalah bit yang berubah.

## Blok dan rantai

Transaksi nggak ditulis satu per satu ke buku besar. Mereka dikelompokkan ke dalam *blok*, dan setiap blok punya header berisi ringkasan isinya.

![Tiga blok berurutan, masing-masing dengan header berisi prevHash, Merkle root, waktu, nonce, dan hash, lalu daftar transaksi; prevHash tiap blok sama dengan hash blok sebelumnya](/images/blog/blockchain/anatomi-blok-dan-rantai.png)

Header di simulator ini berisi enam hal: nomor blok, `prevHash`, Merkle root dari transaksinya, waktu, kesulitan, dan nonce. Hash blok adalah SHA-256 dari header itu. Yang membuatnya jadi rantai adalah `prevHash`: setiap blok memuat hash blok sebelumnya, jadi hash sebuah blok ikut bergantung pada seluruh sejarah sebelum dia.

Sekarang bayangkan seseorang mengubah satu transaksi di blok #2. Isi blok itu berubah, jadi Merkle root-nya berubah, jadi hash header-nya berubah. Blok #3 masih menyimpan hash lama blok #2 di `prevHash`, jadi tautannya putus. Untuk menutupi jejak, penyerang harus menghitung ulang blok #2, lalu blok #3 karena `prevHash`-nya berubah, lalu blok #4, dan seterusnya sampai ujung rantai. Kalau tiap blok mensyaratkan kerja berat untuk dibuat (nanti kita bahas), perbaikan itu mahal.

![Simulator memperlihatkan rantai empat blok; satu jumlah transaksi di blok #2 diubah sehingga blok itu ditandai rusak karena Merkle root tidak cocok](/images/blog/blockchain/contoh-simulator-rantai.png)

Di tab **2. Blok dan rantai**, ubah salah satu jumlah dan lihat blok itu merah. Tekan "Tambang ulang blok ini": hash blok itu pulih, tetapi blok sesudahnya jadi rusak, dan angka "percobaan hash" yang muncul setelah "Perbaiki dari blok #… sampai akhir" adalah ongkos yang harus dibayar penyerang. Header di sini berupa teks sederhana dan memakai satu SHA-256. Bitcoin memakai header biner 80 byte dan menghitung SHA-256 dua kali, tetapi idenya sama.

## Pohon Merkle

Header blok harus kecil, tetapi blok bisa berisi ribuan transaksi. Pohon Merkle merangkum semuanya jadi satu hash. Hash setiap transaksi dipasangkan dan di-hash lagi, hasilnya dipasangkan lagi, terus naik sampai tersisa satu hash: akar (Merkle root), yang disimpan di header.

![Pohon Merkle empat transaksi: hash daun digabung berpasangan menjadi dua hash, lalu satu akar; jalur bukti untuk transaksi C menyorot dua hash pendamping](/images/blog/blockchain/pohon-merkle.png)

Mengubah satu transaksi mengubah hash daunnya, lalu semua hash di jalur ke atas, lalu akarnya. Jadi akar yang cocok berarti seluruh daftar transaksi cocok. Kalau jumlah transaksi ganjil, hash terakhir di tingkat itu dipakai dua kali supaya bisa dipasangkan, seperti di Bitcoin.

Keuntungan lain muncul saat kamu ingin membuktikan satu transaksi ada di sebuah blok. Kamu nggak perlu mengirim seluruh blok, cukup hash pendamping di sepanjang jalur dari transaksi itu ke akar. Untuk 4 transaksi, buktinya 2 hash; untuk sejuta transaksi, hanya sekitar 20. Dompet ringan di ponsel memakai ini: ia hanya menyimpan header blok, lalu meminta bukti Merkle ke node penuh. Tab **3. Merkle tree** membiarkan kamu memilih transaksi, melihat langkah pembuktiannya, dan mengubah teks transaksi untuk melihat perubahannya merambat ke akar.

## Tanda tangan digital

Hash menjaga isi data, tetapi belum menjawab pertanyaan "siapa yang berhak membelanjakan koin ini?". Untuk itu dipakai kriptografi kunci publik. Setiap pengguna punya sepasang kunci. Kunci privat adalah angka acak 256 bit yang dirahasiakan. Kunci publik dihitung dari kunci privat dengan perkalian titik pada kurva elips secp256k1, yang dipakai Bitcoin dan Ethereum. Menghitung dari privat ke publik mudah, sebaliknya nggak ada cara praktis. Alamat adalah hash dari kunci publik, jadi pendek dan aman dibagikan.

Saat mengirim koin, pemilik menandatangani data transaksi (pengirim, penerima, jumlah, biaya, nonce) dengan kunci privatnya memakai ECDSA. Hasilnya dua angka, `r` dan `s`. Siapa pun bisa memeriksa tanda tangan itu dengan kunci publik pengirim: kalau satu byte data berubah, atau tanda tangan dibuat dengan kunci lain, pemeriksaannya gagal. Kuncinya nggak pernah ikut dikirim.

Satu detail yang sering terlewat adalah *nonce*, nomor urut transaksi milik satu pengirim. Tanpa itu, transaksi yang sudah ditandatangani bisa disiarkan ulang berkali-kali oleh siapa pun (*replay*) dan menguras saldo. Dengan nonce, transaksi kedua yang identik ditolak karena nomornya sudah terpakai. Simulator ini memakai model akun seperti Ethereum, di mana setiap akun punya saldo dan nonce. Bitcoin memakai model UTXO, yang membelanjakan "keluaran transaksi" tertentu alih-alih saldo, tetapi tanda tangannya bekerja dengan cara yang sama.

Tab **5. Wallet dan tanda tangan** memperlihatkan keseluruhan alurnya. Tandatangani transaksi, lalu ubah jumlahnya sebelum dikirim, atau pilih untuk menandatangani dengan kunci milik orang lain. Daftar centang di langkah verifikasi memperlihatkan pemeriksaan mana yang gagal, dengan alasan yang persis dipakai node.

## Satu transaksi dari dompet sampai terkonfirmasi

Sekarang bagian-bagiannya bisa dirangkai.

![Enam langkah: tanda tangan, siar, mempool, blok, verifikasi, konfirmasi, dengan penghitung konfirmasi di bawahnya](/images/blog/blockchain/alur-transaksi.png)

1. Dompet menyusun transaksi dan menandatanganinya.
2. Node pertama yang menerimanya memeriksa tanda tangan, nonce, dan saldo. Kalau ada yang salah, transaksi ditolak di sini dan nggak pernah menyebar.
3. Node menyiarkannya ke tetangga. Tiap tetangga memeriksa ulang sendiri sebelum meneruskan, tanpa percaya pada pengirimnya. Penyebaran seperti ini disebut gosip (*gossip*).
4. Transaksi menunggu di *mempool*, antrean transaksi yang belum masuk blok. Setiap node punya mempool sendiri.
5. Penambang memilih transaksi dari mempool, biasanya yang biayanya paling tinggi, menyusun blok, dan menambangnya (atau, di proof of stake, validator yang diundi menyusunnya).
6. Blok disiarkan, dan setiap node memverifikasi hash, tautan `prevHash`, Merkle root, dan semua transaksi di dalamnya sebelum menerima.

Setelah masuk blok, transaksi punya satu konfirmasi. Tiap blok baru di atasnya menambah satu, dan membatalkannya jadi makin mahal. Untuk jumlah besar di Bitcoin, enam konfirmasi sudah menjadi kebiasaan.

Tab **6. Jaringan P2P** menjalankan semua ini pada enam node. Garis putus-putus berarti tautan yang lebih lambat. Pesan yang terbang di kabel adalah transaksi (kuning), blok (biru), dan rantai yang diminta saat sebuah node ketinggalan (ungu). Kotak "Alur transaksi terakhir" di bawah peta menandai tahap mana yang sudah dilewati transaksi terakhir yang kamu kirim.

![Simulator jaringan enam node sedang berjalan: node berwarna sesuai ujung rantainya, pesan transaksi di kabel, dan panel alur transaksi dengan dua konfirmasi](/images/blog/blockchain/contoh-simulator-jaringan.png)

## Proof of Work

Sampai di sini ada pertanyaan yang belum terjawab: kalau siapa pun boleh menyusun blok, siapa yang menentukan blok mana yang masuk? Kalau jawabannya "yang tercepat mengumumkan", pemenangnya cuma yang punya koneksi terbaik, dan gampang dicurangi dengan membuat banyak identitas.

Proof of Work menjawabnya dengan membuat penyusunan blok mahal tetapi pemeriksaannya murah. Syaratnya: hash header blok harus lebih kecil dari angka target, yang artinya hash itu harus diawali sejumlah angka nol. Satu-satunya cara menemukannya adalah mengubah *nonce*, sebuah angka di header yang nggak punya arti lain, lalu menghitung hash lagi, berulang-ulang sampai ada yang beruntung.

![Syarat blok sah: SHA-256 dari header ditambah nonce harus di bawah target; daftar percobaan nonce 0 sampai 3 gagal, lalu nonce 171631 menghasilkan hash yang diawali empat nol](/images/blog/blockchain/proof-of-work.png)

Angka di gambar itu nyata: untuk header contoh itu dibutuhkan 171.632 percobaan sebelum hash yang diawali empat nol muncul. Satu digit heksadesimal punya 16 kemungkinan, jadi tiap tambahan satu nol membuat pencarian kira-kira 16 kali lebih lama. Memeriksa hasilnya hanya butuh satu kali hash oleh node mana pun. Asimetri itu dimanfaatkan sepenuhnya: pencarian yang mahal membuktikan penyusun blok sudah mengeluarkan sumber daya nyata, dan pemeriksaan yang murah membuat semua orang bisa memverifikasinya.

Tab **4. Mining (PoW)** memungkinkan kamu menambang sendiri. Geser kesulitan, tekan mulai, dan lihat histogram jumlah hash yang diawali 0, 1, 2 nol dan seterusnya: angka di atas tiap batang kira-kira 16 kali lebih kecil dari batang sebelumnya (batangnya sendiri digambar berskala log supaya tetap terlihat). Di Bitcoin, kesulitan disesuaikan tiap 2016 blok supaya rata-rata satu blok muncul tiap sepuluh menit berapa pun total daya komputasi jaringan. Di simulator, kesulitannya tetap rendah supaya bisa dijalankan di browser.

## Fork dan rantai terpanjang

Ketika dua penambang menemukan blok hampir bersamaan, jaringan terbelah sebentar. Sebagian node menerima satu blok lebih dulu, sebagian lagi menerima yang lain, dan keduanya berada di tinggi yang sama. Ini disebut *fork*.

![Dua blok #3a dan #3b di tinggi yang sama; blok #4 menyambung #3a sehingga cabang itu menjadi rantai terpanjang dan #3b menjadi blok yatim](/images/blog/blockchain/fork-rantai-terpanjang.png)

Aturannya: node memakai rantai terpanjang yang sah, tepatnya yang memuat pekerjaan paling banyak. Begitu blok berikutnya menyambung salah satu cabang, cabang itu menjadi lebih panjang, dan node di cabang yang pendek berpindah (*reorg*). Blok yang ditinggalkan disebut blok yatim, dan transaksi di dalamnya kembali ke mempool untuk masuk blok lain, kecuali kalau bertabrakan dengan sesuatu yang sudah ada di rantai pemenang. Karena itu satu konfirmasi belum cukup untuk jumlah besar: blok terakhir kamu bisa saja yang kalah.

Jalankan jaringan di simulator beberapa menit dan perhatikan: node yang warnanya berbeda memegang ujung rantai yang berbeda, dan daftar "blok yatim" di panel node mencatat blok yang kalah. Tombol "Kirim dua yang bertabrakan" mengirim dua pembayaran dengan nonce sama ke dua node yang berjauhan. Keduanya diterima mempool masing-masing, tetapi hanya satu yang akan masuk rantai, dan saldo pengirim berkurang sekali saja.

## Serangan 51%

Aturan rantai terpanjang punya akibat: siapa pun yang menguasai lebih dari separuh daya hash bisa menambang rantai rahasia yang suatu saat melampaui rantai publik. Ini yang disebut serangan 51%.

Kemampuan penyerang ada batasnya. Tanda tangan orang lain tetap nggak bisa dipalsukan, jadi koin orang lain aman, dan blok yang melanggar aturan tetap ditolak node lain. Yang bisa dibatalkan adalah pembayaran milik penyerang sendiri yang sudah terkonfirmasi: ia membayar seorang pedagang, menunggu barang dikirim, lalu merilis rantai rahasia yang nggak memuat pembayaran itu dan malah memuat pembayaran lain dengan koin yang sama.

Di tab **6. Jaringan P2P** ada empat tombol bernomor di panel "Daya hash dan serangan 51%". Beri Node F daya hash 9 (lebih besar dari kelima node lain yang dijumlahkan), lalu Eve membayar Bob 40. Tunggu sampai Bob melihat dua atau tiga konfirmasi, lalu suruh F menambang rantai rahasia: F mundur ke blok sebelum pembayaran itu dan memasukkan pembayaran Eve ke Carol dengan nonce yang sama. Ketika rantai rahasia sudah lebih panjang dari rantai publik, rilis. Node-node jujur pindah ke rantai F, saldo Bob kembali ke semula, dan Carol-lah yang menerima 40. Dengan daya hash F dikembalikan ke 1, rantai rahasia nggak pernah mengejar, dan semua blok F terbuang saat dirilis. Semakin banyak konfirmasi yang ditunggu, semakin sulit serangan ini, dan itu sebabnya pedagang yang menerima jumlah besar menunggu lebih lama.

## Proof of Stake

Proof of Work mengamankan jaringan dengan listrik, dan Ethereum pindah ke cara lain pada September 2022. Pada Proof of Stake, validator mengunci sejumlah koin sebagai jaminan (*stake*). Tiap slot waktu, satu validator diundi dengan peluang sebanding stake-nya, lalu menyusun blok dan menandatanganinya. Node lain memeriksa dua hal: validator itu memang yang terpilih untuk slot tersebut, dan tanda tangannya sah. Validator yang curang bisa kehilangan sebagian stake-nya (*slashing*), sehingga curang berarti menanggung kerugian.

![Tabel perbandingan Proof of Work dan Proof of Stake: siapa menyusun blok, sumber keamanan, energi, serangan mayoritas, kepastian blok, dan contoh](/images/blog/blockchain/perbandingan-pow-pos.png)

Klik tab "Proof of Stake" di bagian jaringan. Nggak ada lagi nonce yang dicari, dan blok muncul tiap beberapa tick dari validator yang diundi. Geser stake satu node besar-besaran dan hitung berapa sering ia menyusun blok: peluangnya mengikuti bagian stake-nya dari total. Model di simulator jauh lebih sederhana daripada Ethereum yang sebenarnya, yang punya komite validator, epoch, dan finalitas, tetapi gagasan utamanya terlihat: pemilihan penyusun blok digantikan undian berbobot, dan kerja komputasi digantikan jaminan yang bisa disita.

## Yang nggak otomatis diselesaikan blockchain

Setelah melihat cara kerjanya, ada beberapa hal yang sering salah dipahami.

Blockchain menjaga catatan supaya nggak berubah, dan nggak memeriksa apakah isinya benar. Kalau seseorang memasukkan data palsu sejak awal, data itu akan tersimpan dengan rapi selamanya. Karena itu aplikasi yang menyimpan data dunia nyata, seperti pengiriman barang atau ijazah, tetap bergantung pada siapa yang memasukkan data itu.

Kunci privat yang hilang nggak bisa dipulihkan, dan kunci yang bocor nggak bisa dibatalkan. Nggak ada tombol "lupa kata sandi", karena nggak ada pihak yang berwenang untuk mengaturnya ulang.

Alamat di blockchain publik biasanya pseudonim: namanya nggak tercantum, tetapi semua transaksi terlihat oleh semua orang, dan sekali sebuah alamat dikaitkan dengan seseorang, seluruh riwayatnya ikut terbuka.

Dan blockchain lambat serta mahal dibandingkan basis data biasa, karena setiap node memverifikasi setiap transaksi. Kalau semua pihak yang terlibat sudah saling percaya, atau ada satu lembaga yang memang berwenang mengelola datanya, basis data biasa hampir selalu lebih sederhana. Blockchain masuk akal ketika beberapa pihak yang nggak saling percaya perlu berbagi satu catatan tanpa ada yang memegang kendali tunggal.

## Coba sendiri

Simulator di bawah berisi semuanya, dalam tujuh tab: arsitektur, hash, blok dan rantai, Merkle tree, mining, wallet, dan jaringan P2P. Semua hash, tanda tangan, dan penambangan dihitung sungguhan di browser kamu. Nggak ada yang dikirim ke server.

/labs/blockchain

Urutan yang menurut saya paling berguna: di tab Hash, ubah satu huruf dan lihat berapa bit yang berubah. Di tab Blok dan rantai, ubah satu jumlah lalu tekan "Perbaiki" dan catat berapa percobaan hash yang dihabiskan. Di tab Mining, jalankan kesulitan 3, 4, lalu 5 dan bandingkan waktunya. Di tab Wallet, tandatangani lalu ubah jumlahnya sebelum dikirim. Terakhir di tab Jaringan, kirim satu transaksi dan ikuti lima tahap alurnya, lalu coba serangan 51% dan lihat saldo Bob kembali.

Latihan kecil untuk minggu ini: tulis sendiri fungsi `sha256` di bahasa yang kamu pakai (atau pakai pustaka standar), lalu buat rantai tiga blok dengan `prevHash` dan nonce yang mencari hash berawalan `000`. Ubah satu karakter di blok pertama dan pastikan programmu mendeteksi blok mana yang rusak. Kerangka itu sama dengan mesin simulator di atas, hanya tanpa tanda tangan dan jaringan.

## Yang disederhanakan

Simulator ini adalah alat belajar dan nggak cocok untuk uang sungguhan. Ia memakai satu SHA-256 dengan header berbentuk teks, sedangkan Bitcoin memakai dua SHA-256 dengan header biner. Nonce tanda tangan dibuat deterministik dari kunci dan pesan, tanpa RFC 6979. Alamat adalah 20 byte pertama dari SHA-256 kunci publik, berbeda dari skema alamat Bitcoin dan Ethereum. Kesulitan tetap rendah, hadiah blok tetap 50, nggak ada halving, dan waktu berjalan dalam tick. Proof of Stake dimodelkan sebagai undian berbobot dengan satu penyusun per slot, tanpa komite, epoch, finalitas, atau slashing yang sebenarnya. Kontrak pintar, sharding, dan jaringan layer 2 nggak dimodelkan sama sekali.
', '/images/blog/blockchain/cover.png', NULL, 'Cara kerja blockchain dijelaskan dari bawah: SHA-256, blok dan rantai, pohon Merkle, tanda tangan ECDSA, proof of work, fork, serangan 51%, dan proof of stake, lengkap dengan simulator interaktif.', 1, 1, CAST(strftime('%s','now') AS INTEGER) * 1000 + 4000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 4000, CAST(strftime('%s','now') AS INTEGER) * 1000 + 4000, '[{"title":"Bitcoin: A Peer-to-Peer Electronic Cash System","authors":"Nakamoto, S.","year":"2008","url":"https://bitcoin.org/bitcoin.pdf"},{"title":"FIPS PUB 180-4: Secure Hash Standard (SHS)","authors":"National Institute of Standards and Technology","year":"2015","url":"https://csrc.nist.gov/pubs/fips/180-4/upd1/final"},{"title":"Mastering Bitcoin: Programming the Open Blockchain, edisi ke-2","authors":"Antonopoulos, A. M.","year":"2017"},{"title":"A Digital Signature Based on a Conventional Encryption Function","authors":"Merkle, R. C.","year":"1988"},{"title":"SEC 2: Recommended Elliptic Curve Domain Parameters, versi 2.0","authors":"Standards for Efficient Cryptography Group","year":"2010","url":"https://www.secg.org/sec2-v2.pdf"},{"title":"Ethereum Whitepaper","authors":"Buterin, V.","year":"2014","url":"https://ethereum.org/en/whitepaper/"}]'
WHERE NOT EXISTS (SELECT 1 FROM "Post" WHERE "slug" = 'blockchain-cara-kerja-hash-sampai-konsensus');

INSERT INTO "Category" ("id","name","slug","createdAt","updatedAt")
SELECT 'clabcatteaching', 'Teaching', 'teaching', CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Category" WHERE "slug" = 'teaching');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagbelajar-coding', 'Belajar Coding', 'belajar-coding', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'belajar-coding');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagblockchain', 'Blockchain', 'blockchain', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'blockchain');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagkriptografi', 'Kriptografi', 'kriptografi', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'kriptografi');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagbitcoin', 'Bitcoin', 'bitcoin', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'bitcoin');

INSERT INTO "Tag" ("id","name","slug","createdAt")
SELECT 'clabtagproof-of-work', 'Proof of Work', 'proof-of-work', CAST(strftime('%s','now') AS INTEGER) * 1000
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "slug" = 'proof-of-work');

INSERT OR IGNORE INTO "_CategoryToPost" ("A","B")
SELECT c."id", p."id" FROM "Post" p, "Category" c
WHERE p."slug" = 'blockchain-cara-kerja-hash-sampai-konsensus' AND c."slug" IN ('teaching')
  AND NOT EXISTS (SELECT 1 FROM "_CategoryToPost" WHERE "B" = p."id");

INSERT OR IGNORE INTO "_PostToTag" ("A","B")
SELECT p."id", t."id" FROM "Post" p, "Tag" t
WHERE p."slug" = 'blockchain-cara-kerja-hash-sampai-konsensus' AND t."slug" IN ('belajar-coding','blockchain','kriptografi','bitcoin','proof-of-work')
  AND NOT EXISTS (SELECT 1 FROM "_PostToTag" WHERE "A" = p."id");

INSERT INTO "PostRevision" ("id","postId","title","summary","content","image","source","label","createdAt")
SELECT 'clabrevblockchain00000000', p."id", p."title", p."summary", p."content", p."image", 'manual', 'Dibuat', CAST(strftime('%s','now') AS INTEGER) * 1000
FROM "Post" p WHERE p."slug" = 'blockchain-cara-kerja-hash-sampai-konsensus'
  AND NOT EXISTS (SELECT 1 FROM "PostRevision" WHERE "postId" = p."id");
