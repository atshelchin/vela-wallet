/**
 * Judul temuan core dalam bahasa sehari-hari: satu kalimat tentang apa itu, satu baris tentang
 * artinya (tampil saat diketuk). Apa itu dan apa yang dimungkinkannya; tidak pernah “aman”,
 * “berbahaya”, atau “penipuan”, tidak pernah saran. Judul dinamis dikunci dengan pola CORE_TITLES
 * (`{}`); `v.args` berisi nilainya.
 *
 * `observer` / `observerMeans` dipakai untuk transaksi yang sudah dikirim, di mana kalimatnya
 * menyapa penanda tangan (“Anda” → “pengirim”). Bahasa Indonesia menambahkannya juga di beberapa
 * entri yang versi Inggrisnya tidak punya, karena kalimat `means`-nya menyebut “Anda”.
 */
import type { Catalogue } from './types.ts';

const IMPL: Record<string, string> = {
	'No verified sources':
		'Kode yang benar-benar dijalankan proksi ini tidak memiliki kode sumber yang dipublikasikan dan bisa diperiksa.',
	'Partial match':
		'Kode yang benar-benar dijalankan proksi ini cocok dengan kode sumbernya yang dipublikasikan, meskipun tidak persis kata per kata.',
	Verified:
		'Kode yang benar-benar dijalankan proksi ini memiliki kode sumber yang dipublikasikan dan bisa diperiksa.',
	'Code on chain not read':
		'Kode yang benar-benar dijalankan proksi ini tidak dibaca dari blockchain kali ini.',
	'The sources do not reproduce the code':
		'Kode yang benar-benar dijalankan proksi ini tidak cocok dengan hasil kompilasi kode sumbernya yang dipublikasikan.',
	'Not verified locally':
		'Kode yang benar-benar dijalankan proksi ini tidak diperiksa ulang di browser Anda.',
	'Not compiled locally':
		'Kode sumber kontrak implementasi proksi ini tidak dikompilasi ulang di browser Anda untuk memeriksanya.',
	'Sources could not be looked up':
		'Kode sumber kontrak implementasi proksi ini tidak dapat dicari kali ini.'
};

/** Subjek kalimat: nama kontrak yang dibahas, atau “Kontrak ini”. */
const it = (s: string | undefined) => s ?? 'Kontrak ini';
const TX_TYPE = 'Tipe transaksi menentukan cara mengisi biaya dan field lain yang sejenis.';
const LEAVES =
	'Pembayaran atau pemberian terlihat seperti ini, begitu pula aset yang diambil pihak lain; bedanya terletak pada ke mana aset itu pergi.';

export const plainId: Catalogue = {
	'What the signed authorization does': {
		say: 'Dengan menandatangani ini, kode kontrak delegasi dapat berjalan sebagai akun Anda, dalam transaksi apa pun yang menyertakannya.',
		observer:
			'Dengan tanda tangan ini, kode kontrak delegasi dapat berjalan sebagai akun pengirim, dalam transaksi apa pun yang menyertakannya.',
		means:
			'Siapa pun yang memegang otorisasi yang sudah ditandatangani dapat menyertakannya dalam transaksi EIP-7702 yang dikirim akun mana pun; akun itu lalu menjalankan kode kontrak delegasi, yang mengendalikan semua isinya, sampai ada otorisasi lain yang menggantikannya.'
	},
	"The authorization's nonce is already used": {
		say: 'Nonce otorisasi ini sudah terpakai: otorisasi ini tidak akan berlaku.',
		means:
			'Nonce akun sudah melewati nonce yang ditandatangani; jaringan melewati otorisasi yang nonce-nya tidak cocok.'
	},
	'The authorization is for a later nonce': {
		say: 'Otorisasi ini ditandatangani untuk nonce yang lebih besar dari nonce akun saat ini.',
		means: 'Otorisasi ini baru bisa berlaku setelah akun memakai nonce-nonce sebelumnya.'
	},
	"Whether the authorization's nonce is current is not determined": {
		say: 'Apakah nonce otorisasi ini masih berlaku tidak dapat ditentukan.',
		means:
			'Tanpa akunnya (otorisasi yang belum ditandatangani tidak menyebut akun apa pun), nonce-nya tidak dapat dibaca, jadi apakah jaringan akan menerapkannya tidak dapat ditentukan.'
	},
	"The signature is another account's": {
		say: 'Tanda tangan ini cocok dengan akun lain, bukan akun yang diminta menandatangani.',
		means:
			'Otorisasi ini ditandatangani dengan kunci lain: yang didelegasikan adalah akun pemilik kunci itu, bukan akun yang disebut.'
	},
	"The order's zone has no code": {
		say: 'Order ini menyebut zone yang tidak memiliki kode pada blok yang dibaca.',
		means:
			'Order terbatas hanya bisa dieksekusi oleh pembuat order atau dengan persetujuan zone; di alamat ini tidak ada kode kontrak yang bisa memberikannya.'
	},
	"The signature may be checked as a contract's": {
		observerMeans:
			'Pihak yang memeriksa tanda tangan dengan ERC-1271 menanyakan kode yang dijalankan akun pengirim (EIP-7702), dan kode itulah yang menentukan apa yang diterimanya.',
		say: 'Akun Anda menjalankan kode yang didelegasikan, jadi tanda tangan ini mungkin diperiksa oleh kode tersebut.',
		observer:
			'Akun pengirim menjalankan kode yang didelegasikan, jadi tanda tangan ini mungkin diperiksa oleh kode tersebut.',
		means:
			'Pihak yang memeriksa tanda tangan dengan ERC-1271 menanyakan kode yang dijalankan akun Anda (EIP-7702), dan kode itulah yang menentukan apa yang diterimanya.'
	},
	'An allowance has already expired': {
		say: 'Salah satu izin dalam tanda tangan ini sudah kedaluwarsa.',
		means:
			'Setiap token dalam satu kumpulan memiliki waktu kedaluwarsanya sendiri; yang ini sudah lewat, jadi hanya izin ini yang tidak bisa dipakai lagi. Izin lainnya tetap mengikuti waktunya masing-masing.'
	},
	'The typed data is for another chain': {
		say: 'Data terstruktur ini menyebut jaringan yang berbeda dari jaringan permintaan ini.',
		means:
			'Tanda tangan diperiksa di jaringan yang disebut domainnya, apa pun jaringan yang sedang dipakai dompet.'
	},
	'A call in the batch is a DELEGATECALL': {
		say: 'Ada panggilan DELEGATECALL di dalam kumpulan ini.',
		means:
			'Kode tujuannya berjalan sebagai Safe itu sendiri, dengan kendali atas storage dan asetnya; langkah ① menyebut alamatnya.'
	},
	'Data may be a hash': {
		say: 'Pesan ini berukuran 32 byte: bisa saja itu hash dari apa pun.',
		means:
			'Menandatangani hash berarti menandatangani apa yang diwakilinya (transaksi, transaksi Safe, pesan), dan 32 byte itu tidak menunjukkan apa isinya.'
	},
	'A key appears twice in the typed data': {
		say: 'Ada kunci yang muncul dua kali dalam data terstruktur.',
		means:
			'Program yang berbeda bisa membaca nilai yang berbeda untuk kunci itu: apa yang ditampilkan dompet dan apa yang diperiksa kontrak bisa tidak sama.'
	},
	'The message holds hidden or direction-changing characters': {
		say: 'Pesan ini mengandung karakter tersembunyi atau pengubah arah teks.',
		means:
			'Teks di layar bisa berbeda dari yang ditandatangani; Elume menampilkan karakter itu dalam bentuk kode escape.'
	},
	'One owner can act alone': {
		say: 'Setelah ini, tanda tangan satu pemilik sudah cukup untuk bertindak atas nama Safe ini.',
		means:
			'Ambang batas tanda tangannya 1: satu pemilik mana pun dapat memakai semua yang dipegang Safe.'
	},
	'What the inner message is': {
		say: 'Apa isi pesan di dalamnya tidak dapat ditentukan di sini.',
		means:
			'Data yang dibungkus pesan Safe tidak memiliki format yang bisa dibaca: Elume menampilkan panjang dan byte-nya.'
	},
	'The sign-in URI is on another host than its domain': {
		say: 'URI pesan sign-in ini berada di host yang berbeda dari domain yang disebutnya.',
		means:
			'Sesi yang dibuka lewat pesan ini milik host URI tersebut, bukan milik domain yang disebut pesan.'
	},
	'Sign-in resources on other hosts': {
		say: 'Pesan sign-in ini juga memberikan akses ke resource di host lain.',
		means:
			'Selain domainnya sendiri, pesan ini mencantumkan resource di situs lain; langkah ① menyebutnya.'
	},
	'The sign-in has no expiration time': {
		say: 'Pesan sign-in ini tidak menyebutkan waktu kedaluwarsa.',
		means: 'Pesan ini tidak menyebutkan kapan sesi yang dibuka lewat pesan ini berakhir.'
	},
	'The sign-in expires far in the future': {
		say: 'Sign-in ini bisa tetap berlaku satu tahun atau lebih.',
		means: 'Waktu kedaluwarsanya satu tahun atau lebih setelah pesan diterbitkan.'
	},
	"The sign-in domain is the message's claim": {
		say: 'Situs yang disebut dalam pesan sign-in ini hanya klaim pesan itu sendiri.',
		means:
			'Dompet mencocokkannya dengan situs yang benar-benar meminta; Elume tidak dapat melihat situs itu, jadi domain ini adalah klaim pesan.'
	},
	'Called function: no database name fits': {
		say: 'Tidak ada nama di basis data signature yang cocok dengan panggilan ini.',
		means:
			'Basis data memiliki nama untuk selector ini, tetapi tidak satu pun yang argumennya sesuai dengan data panggilan: fungsinya tidak dapat dikenali.'
	},
	'On a block list': {
		say: 'Pihak lain ini ada di daftar blokir.',
		means:
			'Penerbit sebuah daftar mencantumkan alamat ini sebagai alamat yang perlu ditolak; ini fakta tentang daftar itu, bukan penilaian Elume. Langkah ① menyebut daftarnya.'
	},
	"A token's events and its balance differ by rounding": {
		say: 'Event token dan perubahan saldonya berbeda karena pembulatan.',
		means:
			'Jumlah yang dilaporkan event token dan jumlah perubahan saldonya berbeda sekitar satu unit, seperti yang terjadi pada token yang menyimpan saldo dalam bentuk share.'
	},
	"A token's events and its balances disagree": {
		say: 'Event token dan perubahan saldonya tidak sama.',
		means:
			'Jumlah yang dilaporkan event milik token bukan jumlah perubahan saldonya yang sebenarnya dalam eksekusi ini (token yang menyimpan saldo dalam bentuk share bisa berbeda satu unit karena pembulatan).'
	},
	'The request fails in simulation': {
		say: 'Dalam simulasi ini, permintaan ini gagal: kontrak menghentikannya, jadi tidak satu pun tindakannya terjadi.',
		means:
			'Simulasi menjalankannya pada kondisi yang dibaca; pada kondisi itu, panggilannya gagal (revert). Langkah ② menyebutkan alasannya, seperti yang diberikan kontrak.'
	},
	'The calldata is not encoded canonically': {
		say: 'Data panggilan ini membawa byte tambahan atau byte yang letaknya tidak lazim, di luar yang dibaca fungsinya.',
		means:
			'Dompet yang mendekodenya mungkin menampilkan hal lain dari yang dijalankan kontrak; byte tambahan itu (padding, data di ujung) diabaikan fungsinya tetapi tetap ikut ditandatangani.'
	},
	"A router command's input is not encoded canonically": {
		say: 'Salah satu perintah router membawa byte tambahan atau byte yang letaknya tidak lazim.',
		means:
			'Apa yang ditampilkan dompet untuk perintah itu bisa berbeda dari yang dijalankan router.'
	},
	'The calldata does not fit the function': {
		say: 'Data panggilan ini tidak memiliki bentuk yang diharapkan fungsinya.',
		means:
			'Elume tidak dapat membaca argumennya seperti fungsi itu membacanya; apa yang dilakukannya tidak dapat ditentukan.'
	},
	'No candidate signature fits the calldata': {
		say: 'Tidak ada signature fungsi yang dikenal yang cocok dengan byte ini.',
		means: 'Elume tidak dapat mengetahui fungsi mana yang dipanggil atau dengan argumen apa.'
	},
	'More than one signature fits these bytes': {
		say: 'Lebih dari satu fungsi yang dikenal cocok dengan byte ini.',
		means: 'Fungsi mana yang dimaksud tidak bisa diketahui dari byte-nya saja.'
	},
	'The rendering rests on bytes that do not decode strictly': {
		say: 'Keterangan yang mudah dibaca ini disusun dari byte yang tidak dapat didekode secara ketat.',
		means: 'Apa yang ditampilkannya mungkin tidak persis sama dengan yang dibaca kontrak.'
	},
	'The rendering shows a value the bytes do not hold': {
		say: 'Keterangan yang mudah dibaca ini menampilkan nilai yang tidak ada dalam byte yang ditandatangani.',
		means:
			'Nilai yang didekode Elume di sini dibaca dari byte permintaan ini; keterangan tersebut hanya klaim pembuatnya.'
	},
	// Izin dan tanda tangan
	'Grants an allowance': {
		observerMeans:
			'Setelah izin diberikan, pihak itu dapat memindahkan token dalam batas izin itu tanpa meminta persetujuan pengirim lagi.',
		say: 'Ini mengizinkan pihak lain memindahkan token Anda sampai Anda mencabut izinnya.',
		observer:
			'Ini mengizinkan pihak lain memindahkan token milik pengirim sampai pengirim mencabut izinnya.',
		means:
			'Setelah izin diberikan, pihak itu dapat memindahkan token dalam batas izin itu tanpa meminta persetujuan Anda lagi.'
	},
	'Grants a token allowance': {
		observerMeans:
			'Sampai izinnya habis terpakai atau dicabut pengirim, pihak itu dapat memindahkan token itu kapan saja.',
		say: 'Ini mengizinkan pihak lain memindahkan token Anda sampai jumlah tertentu.',
		observer: 'Ini mengizinkan pihak lain memindahkan token milik pengirim sampai jumlah tertentu.',
		means:
			'Sampai izinnya habis terpakai atau Anda mencabutnya, pihak itu dapat memindahkan token itu kapan saja.'
	},
	'Grants an unlimited token allowance': {
		observerMeans:
			'Izin tanpa batas jumlah juga mencakup token ini yang diterima pengirim di kemudian hari, sampai pengirim mencabutnya.',
		say: 'Ini mengizinkan pihak lain memindahkan token ini milik Anda, berapa pun jumlahnya.',
		observer:
			'Ini mengizinkan pihak lain memindahkan token ini milik pengirim, berapa pun jumlahnya.',
		means:
			'Izin tanpa batas jumlah juga mencakup token ini yang Anda terima di kemudian hari, sampai Anda mencabutnya.'
	},
	'Grants an unlimited token allowance by permit': {
		say: 'Tanda tangan ini mengizinkan pihak lain memindahkan token ini berapa pun jumlahnya, tanpa transaksi dari Anda.',
		observer:
			'Tanda tangan ini mengizinkan pihak lain memindahkan token ini berapa pun jumlahnya, tanpa transaksi dari pengirim.',
		means:
			'Siapa pun dapat mengirimkan permit seperti ini; setelah dikirimkan, permit ini berfungsi seperti izin tanpa batas jumlah.'
	},
	'Grants a Permit2 allowance': {
		observerMeans:
			'Dalam batas jumlah dan waktu yang ditetapkannya, pihak itu dapat memindahkan token milik pengirim lewat Permit2 tanpa meminta persetujuan lagi.',
		say: 'Ini mengizinkan pihak lain memindahkan token Anda lewat Permit2.',
		observer: 'Ini mengizinkan pihak lain memindahkan token milik pengirim lewat Permit2.',
		means:
			'Dalam batas jumlah dan waktu yang ditetapkannya, pihak itu dapat memindahkan token Anda lewat Permit2 tanpa meminta persetujuan lagi.'
	},
	'Grants an unlimited Permit2 allowance': {
		observerMeans:
			'Berapa pun token ini yang dimiliki pengirim bisa dipindahkan lewat Permit2 sampai izinnya kedaluwarsa atau dicabut.',
		say: 'Ini mengizinkan pihak lain memindahkan token ini berapa pun jumlahnya lewat Permit2.',
		means:
			'Berapa pun token ini yang Anda miliki bisa dipindahkan lewat Permit2 sampai izinnya kedaluwarsa atau dicabut.'
	},
	'Unlimited Permit2 allowance': {
		observerMeans:
			'Tidak ada batas jumlah: berapa pun token ini yang ada di dompet pengirim bisa dipindahkan sampai izinnya kedaluwarsa.',
		say: 'Pihak lain dapat memindahkan seluruh token ini yang Anda miliki, lewat Permit2.',
		observer:
			'Pihak lain dapat memindahkan seluruh token ini yang dimiliki pengirim, lewat Permit2.',
		means:
			'Tidak ada batas jumlah: berapa pun token ini yang ada di dompet Anda bisa dipindahkan sampai izinnya kedaluwarsa.'
	},
	'Unlimited allowance': {
		observerMeans: 'Izin ini tetap berlaku sampai pengirim mencabutnya.',
		say: 'Pihak lain dapat memindahkan seluruh token ini milik Anda, sekarang maupun nanti.',
		observer:
			'Pihak lain dapat memindahkan seluruh token ini milik pengirim, sekarang maupun nanti.',
		means: 'Izin ini tetap berlaku sampai Anda mencabutnya.'
	},
	'The allowance never expires': {
		observerMeans: 'Izin ini berlaku sampai pengirim mencabutnya atau sampai habis terpakai.',
		say: 'Pada praktiknya, izin ini tidak memiliki tanggal berakhir.',
		means: 'Izin ini berlaku sampai Anda mencabutnya atau sampai habis terpakai.'
	},
	'No practical deadline': {
		say: 'Pada praktiknya, tanda tangan ini tidak memiliki batas waktu.',
		means: 'Selama belum terpakai, tanda tangan ini bisa dikirimkan kapan saja.'
	},
	'Already expired': {
		say: 'Tanda tangan ini sudah melewati batas waktunya.',
		means:
			'Batas waktunya lebih awal dari waktu blok terbaru, jadi blockchain menolaknya: tanda tangan ini tidak bisa dipakai lagi.'
	},
	'The nonce is already used': {
		say: 'Nonce tanda tangan ini sudah terpakai.',
		means:
			'Setiap nonce hanya berlaku sekali; nonce ini sudah dipakai, jadi tanda tangan ini tidak lagi berlaku.'
	},
	'Permit2 cannot move this token yet': {
		say: 'Anda belum memberi izin kepada Permit2 untuk token ini, jadi tanda tangan ini belum bisa memindahkan token itu.',
		observer:
			'Pengirim belum memberi izin kepada Permit2 untuk token ini, jadi tanda tangan ini belum bisa memindahkan token itu.',
		means: 'Tanda tangan ini baru bisa dipakai setelah ada pemberian izin terpisah kepada Permit2.'
	},
	'The recipient is not signed': {
		say: 'Tujuan akhir token itu tidak termasuk dalam isi yang Anda tanda tangani.',
		observer: 'Tujuan akhir token itu tidak termasuk dalam isi yang ditandatangani pengirim.',
		means: 'Siapa pun yang memakai tanda tangan ini yang menentukan ke mana token itu dikirim.'
	},
	'The spender has no code': {
		say: 'Pihak yang diberi izin tidak memiliki kode kontrak.',
		means:
			'Alamat itu mungkin akun yang dikendalikan sebuah kunci, atau kontrak yang tidak dipasang di jaringan ini.'
	},
	'Who the spender is': {
		say: 'Elume tidak mencari tahu siapa pihak yang diberi izin.',
		means: 'Apakah pihak itu kontrak yang dikenal atau akun milik seseorang tidak diperiksa.'
	},
	'What it lets someone do': {
		say: 'Begitu Anda menyerahkannya, seseorang dapat memakai tanda tangan ini untuk melakukan apa yang tertulis di dalamnya.',
		observer:
			'Begitu pengirim menyerahkannya, seseorang dapat memakai tanda tangan ini untuk melakukan apa yang tertulis di dalamnya.',
		means: 'Apakah dan kapan tanda tangan ini dipakai ditentukan oleh siapa pun yang memegangnya.'
	},
	'Grants a delegate': {
		say: 'Ini mengizinkan alamat lain bertindak atas nama Anda di dalam sebuah kontrak.',
		observer: 'Ini mengizinkan alamat lain bertindak atas nama pengirim di dalam sebuah kontrak.',
		means:
			'Apa yang boleh dilakukan penerima delegasi di sana (meminjam, menukarkan kembali, memindahkan posisi) ditentukan oleh kode kontrak itu.'
	},
	'Transfers ownership': {
		say: 'Ini menyerahkan kepemilikan sebuah kontrak kepada alamat lain.',
		means:
			'Apa yang boleh dilakukan pemilik baru (meng-upgrade-nya, mengubah pengaturan, memindahkan isinya) ditentukan oleh kodenya.'
	},
	'Delegates the account (EIP-7702)': {
		say: 'Ini membuat akun Anda menjalankan kode kontrak lain (EIP-7702).',
		observer: 'Ini membuat akun pengirim menjalankan kode kontrak lain (EIP-7702).',
		means: 'Setelah dipasang, kode itu dapat mengendalikan semua yang dimiliki akun tersebut.'
	},
	'Delegation assumed': {
		observerMeans:
			'Permintaan ini tidak membawa delegasi yang ditandatangani, jadi Elume mengasumsikan satu delegasi untuk jaringan ini dan nonce berikutnya milik pengirim; delegasi yang berbeda akan mengubah hasilnya.',
		say: 'Pemeriksaan ini mengasumsikan Anda menandatangani delegasinya.',
		observer: 'Pemeriksaan ini mengasumsikan pengirim menandatangani delegasinya.',
		means:
			'Permintaan ini tidak membawa delegasi yang ditandatangani, jadi Elume mengasumsikan satu delegasi untuk jaringan ini dan nonce berikutnya milik Anda; delegasi yang berbeda akan mengubah hasilnya.'
	},
	'ETH sent to the account afterwards leaves it': {
		say: 'Setelah delegasi, ETH yang dikirim ke akun Anda tidak tetap di sana: ETH itu diteruskan ke alamat lain.',
		observer:
			'Setelah delegasi, ETH yang dikirim ke akun pengirim tidak tetap di sana: ETH itu diteruskan ke alamat lain.',
		means: 'Itulah yang ditunjukkan simulasi: kode baru akun ini meneruskan ETH yang diterimanya.'
	},
	'Checked through the delegate': {
		say: 'Yang diperiksa di sini adalah kode kontrak yang menerima delegasi dari akun Anda.',
		observer:
			'Yang diperiksa di sini adalah kode kontrak yang menerima delegasi dari akun pengirim.',
		means:
			'Akun ini bisa mengganti delegasinya nanti; yang dijelaskan di sini adalah keadaannya sekarang.'
	},
	'Domain has no chain ID': {
		say: 'Permintaan yang ditandatangani ini tidak menyebut jaringan.',
		means:
			'Domainnya tidak memiliki ID jaringan. Apakah tanda tangan ini juga diterima di jaringan lain bergantung pada apakah kontrak pemeriksanya menambahkan jaringan itu sendiri; Elume tidak menentukan hal itu.'
	},
	'Not bound to a chain': {
		say: 'Tanda tangan ini mungkin juga bisa dipakai di jaringan lain.',
		means:
			'Di jaringan lain mana pun tempat kontrak yang sama menerimanya, tanda tangan ini juga berlaku.'
	},
	'Whether the token honours this': {
		say: 'Elume tidak memeriksa apakah token ini menangani tanda tangan seperti ini sesuai standarnya.',
		means: 'Apa yang benar-benar dilakukan token ditentukan oleh kodenya sendiri.'
	},
	'Looks like Sign-In with Ethereum (EIP-4361)': {
		say: 'Ini pesan untuk masuk ke sebuah situs dengan dompet Anda.',
		observer: 'Ini pesan untuk masuk ke sebuah situs dengan dompet pengirim.',
		means:
			'Elume tidak memeriksa apakah situs yang disebutnya adalah situs yang meminta Anda menandatangani.',
		observerMeans:
			'Elume tidak memeriksa apakah situs yang disebutnya adalah situs yang meminta pengirim menandatangani.'
	},

	// Order
	'Part of the proceeds goes to another address': {
		say: 'Sebagian dari yang dibayarkan order ini masuk ke alamat lain.',
		means: 'Selain yang dibayarkan kepada Anda, order ini menyebut pembayaran kepada pihak lain.',
		observerMeans:
			'Selain yang dibayarkan kepada pengirim, order ini menyebut pembayaran kepada pihak lain.'
	},
	'Almost nothing comes back to the offerer': {
		say: 'Order ini memberikan aset dengan imbalan yang hampir tidak ada.',
		means:
			'Total yang dibayarkan order ini kepada Anda sangat kecil; siapa pun yang mengeksekusinya mengambil apa yang Anda berikan.',
		observerMeans:
			'Total yang dibayarkan order ini kepada pengirim sangat kecil; siapa pun yang mengeksekusinya mengambil apa yang diberikan pengirim.'
	},
	'What comes back to the offerer': {
		say: 'Order ini menyebut apa yang Anda terima kembali untuk apa yang Anda berikan; harganya tidak diketahui di sini.',
		observer:
			'Order ini menyebut apa yang diterima kembali oleh pengirim untuk apa yang diberikannya; harganya tidak diketahui di sini.',
		means: 'Elume membaca jumlahnya, bukan nilai aset-aset itu: bandingkan keduanya sendiri.'
	},
	'Nothing comes back to the signer': {
		say: 'Anda memberikan aset, dan semua yang dibayarkan order ini pergi ke alamat lain.',
		observer: 'Pengirim memberikan aset, dan semua yang dibayarkan order ini pergi ke alamat lain.',
		means:
			'Siapa pun yang mengeksekusinya mengambil apa yang Anda berikan; tidak satu pun yang dibayarkan order ini sampai kepada Anda.',
		observerMeans:
			'Siapa pun yang mengeksekusinya mengambil apa yang diberikan pengirim; tidak satu pun yang dibayarkan order ini sampai kepada pengirim.'
	},
	'Cancelling it before it is used': {
		say: 'Cara membatalkan tanda tangan ini sebelum dipakai: lewat nonce-nya, bukan dengan mencabut izin.',
		means: 'Mencabut izin tidak membuat tanda tangan ini tak bisa dipakai; hanya memakai nonce-nya lebih dulu yang membatalkannya.'
	},
	'The sign-in account is not the signer': {
		say: 'Pesan ini masuk atas nama akun lain, bukan akun yang diminta menandatanganinya.',
		means: 'Tanda tangannya milik Anda, tetapi atas pesan yang menyebut akun lain.',
		observerMeans: 'Tanda tangannya milik pengirim, tetapi atas pesan yang menyebut akun lain.'
	},
	'A module can act for the Safe alone': {
		say: 'Ini mengaktifkan sebuah modul: sesudahnya modul itu dapat memindahkan apa pun dari Safe tanpa tanda tangan pemilik mana pun.',
		means: 'Selama modul itu belum dinonaktifkan, ambang batas tanda tangan para pemilik tidak berlaku baginya.'
	},
	"Another account's assets move": {
		say: 'Dalam eksekusi ini, aset milik akun lain keluar.',
		means: 'Eksekusi ulang menunjukkan aset keluar dari akun selain akun pengirim.'
	},
	'The data reads as a grant, but the address has no code': {
		say: 'Datanya terbaca seperti pemberian izin, tetapi alamat yang dipanggil tidak punya kode, jadi tidak ada yang berjalan di sana.',
		means:
			'Pada blok yang dibaca, panggilan ini tidak memberi izin dan tidak memindahkan apa pun; kontrak masih bisa dibuat di alamat itu nanti.'
	},
	'Nothing comes back to the offerer': {
		say: 'Order ini memberikan aset dan tidak membayar apa pun kepada Anda.',
		observer: 'Order ini memberikan aset dan tidak membayar apa pun kepada pengirim.',
		means:
			'Siapa pun yang mengeksekusinya mengambil apa yang Anda berikan; pembayaran apa pun masuk ke pihak lain.',
		observerMeans:
			'Siapa pun yang mengeksekusinya mengambil apa yang diberikan pengirim; pembayaran apa pun masuk ke pihak lain.'
	},
	'Payments to others': {
		say: 'Pembayaran dalam order ini masuk ke alamat selain alamat Anda.',
		observer: 'Pembayaran dalam order ini masuk ke alamat selain alamat pengirim.',
		means: 'Sebagian dari yang dibayarkan order ini ditetapkan untuk pihak lain.'
	},
	'What comes back for each item given': {
		say: 'Order ini menjual beberapa aset sekaligus tanpa menyebutkan imbalan untuk masing-masing aset.',
		means: 'Hanya total imbalannya yang disebutkan, tanpa rincian per butir.'
	},
	'What the items are worth': {
		say: 'Elume tidak mengetahui nilai butir-butir ini.',
		means: 'Tidak ada harga di sini: hanya apa yang diberikan dan apa yang kembali.'
	},
	'Whether the items can move': {
		say: 'Elume tidak memeriksa apakah butir-butir ini bisa dipindahkan saat ini.',
		means:
			'Agar order ini dapat dieksekusi, Anda perlu memberi izin kepada Seaport (atau conduit-nya); hal itu tidak dibaca.',
		observerMeans:
			'Agar order ini dapat dieksekusi, pengirim perlu memberi izin kepada Seaport (atau conduit-nya); hal itu tidak dibaca.'
	},
	'Whether the tokens can move': {
		say: 'Elume tidak memeriksa apakah kontrak settlement sudah diberi izin untuk memindahkan token yang Anda jual.',
		observer:
			'Elume tidak memeriksa apakah kontrak settlement sudah diberi izin untuk memindahkan token yang dijual pengirim.',
		means:
			'Perdagangan CoW memerlukan izin dari Anda kepada vault relayer-nya; hal itu tidak dibaca.',
		observerMeans:
			'Perdagangan CoW memerlukan izin dari pengirim kepada vault relayer-nya; hal itu tidak dibaca.'
	},
	'The reactor cannot fill this order as signed': {
		say: 'Jumlah dalam tanda tangan tidak sesuai dengan order-nya, jadi order ini tidak bisa dieksekusi seperti yang ditandatangani.',
		means:
			'Reactor menyusun ulang transfer dari isi order dan memeriksa tanda tangannya; ketidaksesuaian akan ditolak.'
	},
	"UniswapX's order format, but not a reactor Elume lists": {
		say: 'Ini terbaca sebagai order UniswapX, tetapi alamat yang menerima tanda tangan bukan salah satu kontrak UniswapX yang terdaftar di Elume.',
		means:
			'Order UniswapX biasanya ditujukan ke kontrak reactor yang dipublikasikannya; alamat ini tidak ada di daftar itu.'
	},
	'What the witness means': {
		say: 'Order yang dilampirkan pada tanda tangan ditafsirkan oleh kontrak pihak lain.',
		means: 'Elume tidak menafsirkan apa tepatnya yang diikat oleh tanda tangan ini.'
	},
	"A hook grants or sends the signer's tokens to another address than CoW's vault relayer": {
		say: 'Sebuah hook dalam order ini memberi izin atau mengirim token Anda ke alamat selain vault relayer CoW.',
		observer:
			'Sebuah hook dalam order ini memberi izin atau mengirim token milik pengirim ke alamat selain vault relayer CoW.',
		means:
			'Hook berjalan otomatis di sekitar perdagangan; hook ini memakai tanda tangan Anda untuk memberikan akses ke token Anda.',
		observerMeans:
			'Hook berjalan otomatis di sekitar perdagangan; hook ini memakai tanda tangan pengirim untuk memberikan akses ke token milik pengirim.'
	},

	// Swap
	'Accepts less than this run returned': {
		observerMeans:
			'Jika harga bergerak atau ada pihak yang bertransaksi lebih dulu, pengirim bisa menerima jauh lebih sedikit dari yang ditampilkan sekarang.',
		say: (v) =>
			v.min && v.got
				? `Batas minimum hasil swap ini adalah ${v.min}${v.assumed ? ' (jika nilai itu dalam satuan token yang diterima)' : ''}; simulasi ini menghasilkan ${v.got}.`
				: 'Batas minimum hasil swap ini lebih kecil dari hasil simulasi ini.',
		means:
			'Jika harga bergerak atau ada pihak yang bertransaksi lebih dulu, Anda bisa menerima jauh lebih sedikit dari yang ditampilkan sekarang.'
	},

	// Kontrak
	'Upgradeable proxy': {
		say: (v) => `${it(v.subject)} bisa diganti kodenya oleh pihak yang mengelolanya.`,
		means:
			'Proksi ini menyimpan alamat kode yang dijalankannya: yang terlihat adalah kode itu saat ini, dan siapa pun yang mengendalikan proksi bisa mengarahkannya ke kode lain kapan saja.'
	},
	'Proxy readings disagree': {
		say: (v) =>
			`Dua sumber berbeda pendapat tentang kode mana yang benar-benar dijalankan ${v.subject ?? 'kontrak ini'}.`,
		means:
			'Proksi meneruskan setiap panggilan ke kode lain; kedua sumber menyebut kode yang berbeda.'
	},
	'Not a recognized proxy': {
		say: (v) =>
			`${it(v.subject)} memanggil kode lain, tetapi tidak dengan susunan proksi yang umum.`,
		means:
			'Bisa jadi ini proksi buatan sendiri atau kode yang memakai library; kode mana yang berjalan belum sepenuhnya pasti.'
	},
	'No verified sources': {
		say: (v) =>
			`${it(v.subject)} tidak memiliki kode sumber yang dipublikasikan dan bisa diperiksa.`,
		means: 'Tanpa kode sumbernya, apa yang dilakukannya tidak bisa dibaca.'
	},
	'Implementation: {}': {
		say: (v) => IMPL[v.args[0]] ?? `Kode yang dijalankan proksi ini: ${v.args[0]}.`,
		means:
			'Proksi meneruskan setiap panggilan ke kode itu, jadi kode itulah yang menentukan apa yang dilakukan kontrak.'
	},
	'Partial match': {
		say: (v) =>
			`Kode sumber ${v.subject ?? 'kontrak ini'} yang dipublikasikan cocok dengan kodenya di blockchain, meskipun tidak persis kata per kata.`,
		means: 'Kodenya sama; yang mungkin berbeda hanya komentar, nama, atau susunan file.'
	},
	'Function not in the ABI': {
		say: 'Fungsi yang dipanggil tidak ada di antarmuka kontrak ini yang dipublikasikan.',
		means:
			'Panggilan ini mungkin sampai ke kode yang tidak dikenali Elume, misalnya proksi buatan sendiri atau fungsi fallback.'
	},
	'Called function, probably {}': {
		say: (v) => `Fungsi yang dipanggil kemungkinan ${v.args[0]}.`,
		means:
			'Fungsi ini dicari berdasarkan nomornya di basis data publik; fungsi yang berbeda bisa memakai nomor yang sama.'
	},
	'Arguments, if the function is {}': {
		say: (v) => `Jika fungsinya ${v.args[0]}, argumennya terbaca seperti ini.`,
		means:
			'Tanpa antarmuka kontrak itu sendiri, argumennya mengikuti fungsi yang ditemukan di basis data.'
	},
	'Not a contract': {
		say: 'Alamat ini tidak memiliki kode kontrak saat dibaca (kode tetap bisa dipasang di sana nanti).',
		means:
			'Data yang dikirim ke sana tidak menjalankan kode apa pun saat ini; Elume tidak dapat mengetahui kode apa yang mungkin dipasang di sana nanti.'
	},
	'Address profile': {
		say: 'Elume menanyakan alamat ini kepada sebuah block explorer.',
		means:
			'Misalnya siapa yang membuatnya, kapan, dan berapa transaksinya; itu keterangan dari block explorer tersebut.'
	},
	'EntryPoint {}': {
		say: (v) => `Ini alamat standar EntryPoint ${v.args[0]}.`,
		means:
			'EntryPoint adalah kontrak pintu masuk bersama untuk akun cerdas; yang diperiksa hanya alamatnya.'
	},
	'Names shown for addresses': {
		say: 'Nama di halaman ini adalah nama yang dipakai token dan alamat itu untuk menyebut dirinya sendiri.',
		means:
			'Kontrak bisa menamai dirinya apa saja, jadi alamatnya ditampilkan di samping setiap nama.'
	},
	"Rendered with Elume's ERC-20 template": {
		say: 'Ini ditampilkan sebagai tindakan token standar.',
		means:
			'Tidak ada file deskriptor untuk kontrak ini; nomor fungsinya termasuk nomor fungsi token, jadi dibaca seperti itu. Kontrak ini mungkin tidak berperilaku seperti token standar.'
	},
	'What the token list and the ERC-20 template say this does': {
		say: 'Ini tindakannya menurut daftar token dan templat token standar.',
		means:
			'Daftar menyebut nama tokennya dan standar menyebut fungsinya; kode token itu sendiri yang menentukan apa yang sebenarnya terjadi.'
	},
	'What the template says this does': {
		say: 'Ini tindakannya menurut templat token standar.',
		means:
			'Templat mengikuti nomor fungsinya; kode kontrak yang menentukan apa yang sebenarnya terjadi.'
	},
	'What the descriptor says this does': {
		say: 'Ini keterangan tindakan menurut file deskriptor untuk dompet.',
		means: 'Keterangan ini berasal dari penulis file deskriptor, bukan dari kode kontrak.'
	},
	'Descriptor not attested': {
		say: 'File deskriptor ini belum disahkan oleh auditor yang Anda percayai.',
		means: 'Jadi yang ditampilkannya hanya pratinjau.'
	},
	'Arguments the descriptor hides on purpose': {
		observerMeans:
			'Argumen itu tetap termasuk dalam isi yang ditandatangani pengirim; dompet hanya tidak menampilkannya.',
		say: 'File deskriptor sengaja menyembunyikan sebagian argumen.',
		means:
			'Argumen itu tetap termasuk dalam isi yang Anda tanda tangani; dompet hanya tidak menampilkannya.'
	},
	'Arguments this rendering does not show': {
		say: 'Sebagian argumen termasuk dalam isi yang Anda tanda tangani, tetapi tidak muncul di tampilan ini.',
		observer:
			'Sebagian argumen termasuk dalam isi yang ditandatangani pengirim, tetapi tidak muncul di tampilan ini.',
		means: 'File deskriptor tidak menampilkannya dan juga tidak menandainya sebagai tersembunyi.'
	},
	'The rendering is incomplete': {
		say: 'File deskriptor untuk dompet tidak dapat membaca seluruh permintaan ini.',
		means: 'Sebagian isinya tidak memiliki format tampilan.'
	},
	'contract call': {
		say: 'Ini panggilan ke sebuah kontrak.',
		means:
			'Transaksi ini memanggil fungsi sebuah kontrak; apa yang terjadi ditentukan oleh kode kontrak itu.'
	},
	'plain transfer, by shape': {
		say: 'Ini terlihat seperti transfer biasa.',
		means:
			'Transaksi ini tidak membawa data panggilan; jika penerimanya kontrak, kodenya tetap bisa berjalan.'
	},
	'Transaction type: not stated': {
		say: 'Permintaan ini tidak menyebutkan tipe transaksi; dompet yang menentukan.',
		means: TX_TYPE
	},
	'Transaction type: set code (EIP-7702)': {
		observerMeans:
			'Transaksi seperti ini dapat mengganti kode akun pengirim dengan kode sebuah kontrak.',
		say: 'Transaksi ini mengubah kode sebuah akun (EIP-7702).',
		means: 'Transaksi seperti ini dapat mengganti kode akun Anda dengan kode sebuah kontrak.'
	},
	'Transaction type: legacy': {
		say: 'Tipe transaksi: legacy.',
		means: TX_TYPE
	},
	'Transaction type: access list (EIP-2930)': {
		say: 'Tipe transaksi: access list (EIP-2930).',
		means: TX_TYPE
	},
	'Transaction type: dynamic fee (EIP-1559)': {
		say: 'Tipe transaksi: biaya dinamis (EIP-1559).',
		means: TX_TYPE
	},
	'Transaction type: blob (EIP-4844)': {
		say: 'Tipe transaksi: blob (EIP-4844).',
		means: TX_TYPE
	},
	"The account's own call is interpreted by its code": {
		say: 'Apa yang dijalankan akun cerdas ini ditafsirkan oleh kode akun itu sendiri.',
		means: 'Setiap akun cerdas berbeda; isinya hanya ditampilkan jika ada file deskriptornya.'
	},
	'What the call forwards, by its signature': {
		say: 'Menurut nama fungsinya, panggilan ini meneruskan panggilan-panggilan lain.',
		means: 'Itu dibaca dari namanya; apa yang benar-benar berjalan ditentukan oleh kode kontrak.'
	},

	// Akun cerdas dan Safe
	'A failing operation is still included': {
		say: 'Meskipun gagal, operasi ini tetap dimasukkan ke blok dan biayanya tetap dibayar.',
		means: 'Kegagalan hanya membatalkan dampaknya, bukan biayanya.'
	},
	'Refused by the EntryPoint, then run without it': {
		say: 'EntryPoint menolak operasi ini; hasil di bawah ini berasal dari menjalankan operasi ini langsung, tanpa EntryPoint.',
		means:
			'Jika dikirim apa adanya, operasi ini tidak akan berjalan, kecuali yang gagal adalah sesuatu yang hanya disediakan bundler.'
	},
	Validation: {
		say: 'Operasi ini tidak lolos pemeriksaan EntryPoint.',
		means:
			'Operasi yang tidak lolos tidak dijalankan; Elume menjalankannya tanpa pemeriksaan itu, sebagai perkiraan.'
	},
	'User operation execution context': {
		say: 'Simulasi ini berjalan sedikit berbeda dari bundle sungguhan.',
		means:
			'Pemanggilnya sama dengan yang sungguhan, tetapi pengirim transaksi dan batas gasnya diperkirakan.'
	},
	'Safe execution context': {
		say: 'Simulasi menjalankan ini sebagai Safe itu sendiri.',
		means: 'Seperti di blockchain, Safe yang melakukan panggilannya.'
	},
	'Approvals assumed': {
		say: 'Simulasi mengasumsikan pemilik lain sudah menyetujui.',
		means:
			'Safe memerlukan persetujuan dari cukup banyak pemilik; di sini hal itu diasumsikan, tidak dicocokkan dengan tanda tangan sungguhan.'
	},
	'Approvals given as approved hashes': {
		say: 'Simulasi memberikan persetujuan para pemilik dalam bentuk lain.',
		means:
			'Bagi Safe hasilnya sama; guard yang memeriksa byte tanda tangan mungkin melihat perbedaan.'
	},
	DELEGATECALL: {
		say: 'Ini menjalankan kode lain sebagai Safe Anda sendiri.',
		observer: 'Ini menjalankan kode lain sebagai Safe milik pengirim itu sendiri.',
		means: 'Kode itu mendapat kendali penuh atas storage dan aset Safe.'
	},
	'DELEGATECALL to {}': {
		say: (v) => `Ini menjalankan kode milik ${v.args[0]} sebagai Safe Anda sendiri.`,
		observer: (v) =>
			`Ini menjalankan kode milik ${v.args[0]} sebagai Safe milik pengirim itu sendiri.`,
		means: 'DELEGATECALL menjalankan kode tujuan di dalam Safe, dengan hak milik Safe itu sendiri.'
	},
	'DELEGATECALL, emulated': {
		say: 'Simulasi menjalankan kode tujuan sebagai Safe dengan cara pengganti, tidak persis seperti yang akan dilakukan Safe.',
		means:
			'Beberapa hal bisa berbeda dari eksekusi sebenarnya: pemanggil yang dilihat kode itu, kode Safe sendiri bila dibaca dari dalam panggilan, serta pemeriksaan, guard, dan pengembalian gas Safe di sekitarnya.'
	},
	'A DELEGATECALL that reads as a token call': {
		say: 'Ini terlihat seperti transfer token, tetapi sebenarnya menjalankan kode lain sebagai Safe itu sendiri.',
		means:
			'Nama fungsinya hanyalah nama; yang berjalan adalah kode tujuan, dan kode itu dapat memakai semua yang dimiliki Safe.'
	},
	'The Safe would not execute it as signed': {
		say: 'Safe tidak akan mengeksekusi transaksi ini dalam bentuk yang ditandatangani.',
		means:
			'Misalnya, nonce-nya sudah terpakai; jadi tidak ada yang disimulasikan dan tidak ada dampak yang ditampilkan.'
	},
	"The Safe's implementation changes": {
		say: 'Ini mengganti kode yang dijalankan Safe Anda.',
		observer: 'Ini mengganti kode yang dijalankan Safe milik pengirim.',
		means: 'Sejak itu, kode baru tersebut menentukan semua yang dilakukan Safe.'
	},
	"What the Safe's call does": {
		say: 'Elume tidak dapat meringkas transaksi Safe ini menjadi beberapa tindakan yang jelas.',
		means: 'Laporan lengkap di mode Pro mencantumkan apa yang diketahui tentangnya.'
	},
	'Whether the nonce is current': {
		say: 'Elume tidak memeriksa apakah nonce transaksi Safe ini adalah nonce yang sedang berlaku.',
		means: 'Jika nonce-nya untuk masa depan, tanda tangan ini mungkin masih bisa dipakai nanti.'
	},
	'Who owns the Safe': {
		say: 'Elume tidak memeriksa apakah Anda pemilik Safe ini atau berapa pemilik yang harus menandatangani.',
		observer:
			'Elume tidak memeriksa apakah pengirim pemilik Safe ini atau berapa pemilik yang harus menandatangani.',
		means: 'Hal itu tidak dibaca dari blockchain kali ini.'
	},
	'What the delegatecall does beyond one run': {
		say: 'Apa yang dilakukan kode itu dalam situasi lain tidak dapat ditunjukkan simulasi ini.',
		means: 'Simulasi menjalankannya sekali, pada kondisi satu blok.'
	},
	'Who signs it': {
		say: 'Permintaan ini tidak menyebutkan siapa yang menandatanganinya.',
		means:
			'Jadi apakah penanda tangan pemilik aset ini, atau penerima hasilnya, tidak bisa diketahui di sini.'
	},
	"The verifying contract (not Permit2's canonical address)": {
		say: 'Kontrak yang memeriksa tanda tangan ini tidak berada di alamat standar Permit2.',
		means:
			'Kontrak ini memakai format Permit2 tetapi menyebut alamat lain sebagai pemeriksa; kode di alamat itulah yang menentukan apa yang bisa dilakukan tanda tangan ini.'
	},
	'What is signed': {
		say: 'Elume tidak dapat menentukan secara pasti apa yang ditandatangani.',
		means:
			'Ekspor ini tidak menyebutkan Safe mana di jaringan mana, padahal digest yang ditandatangani para pemilik dihitung dari keduanya.'
	},
	'Not compiled locally': {
		say: 'Kode sumber kontrak ini tidak dikompilasi ulang di browser Anda untuk diperiksa.',
		means:
			'Pemeriksaan dari penyedia kode sumbernya diterima di sini berdasarkan keterangannya saja, tidak dihasilkan ulang.'
	},
	"Called function, per {}'s ABI": {
		say: (v) => `Fungsi yang dipanggil, menurut antarmuka dari ${v.args[0]}.`,
		means:
			'Antarmuka ini berasal dari penyedia kode sumber tersebut: keterangannya sendiri, tidak dihasilkan ulang di sini.'
	},
	"Arguments, per {}'s ABI": {
		say: (v) => `Argumennya, menurut antarmuka dari ${v.args[0]}.`,
		means: 'Tipe dan namanya berasal dari penyedia kode sumber tersebut: keterangannya sendiri.'
	},
	'Universal Router commands': {
		say: 'Daftar perintah router Uniswap, dibaca dengan tabel perintah yang dipublikasikan Uniswap.',
		means: 'Apakah kontrak ini menjalankannya sesuai tabel itu ditentukan oleh kodenya.'
	},
	'V4 swap actions are listed by name only': {
		say: 'Langkah-langkah swap V4 hanya dicantumkan namanya; parameternya tidak dibaca.',
		means: 'Berapa yang ditukar setiap langkah, dan untuk siapa, tidak dibaca di sini.'
	},
	'Run through the EntryPoint': {
		say: 'Simulasi ini menjalankan operasi lewat EntryPoint, seperti yang dilakukan bundler.',
		means: 'Jadi pemeriksaan EntryPoint (tanda tangan, biaya) juga dijalankan.'
	},
	'An authorization would be skipped': {
		say: 'Tanda tangan, nonce, atau jaringan otorisasi ini tidak cocok: jaringan melewatinya, dan tidak ada yang didelegasikan.',
		means:
			'Jaringan hanya menerapkan otorisasi yang tanda tangan, nonce, dan jaringannya semuanya cocok; selain itu dilewati.'
	},
	'An authorization is skipped': {
		say: 'Dalam simulasi, jaringan melewati otorisasi ini: akunnya tidak didelegasikan.',
		means: 'Otorisasi yang dilewati tidak mengubah kode akun; sisa transaksinya tetap berjalan.'
	},
	'Whether an authorization applies is not determined': {
		say: 'Elume tidak dapat menentukan apakah otorisasi ini berlaku.',
		means:
			'Hal itu bergantung pada tanda tangan, nonce akun pada saat itu, dan jaringannya, yang tidak semuanya diperiksa di sini.'
	},
	'An authorization valid on every chain': {
		say: 'Otorisasi ini berlaku di semua jaringan.',
		means:
			'ID jaringannya 0: di mana pun nonce akun cocok, tanda tangan yang sama mendelegasikan akun ini di jaringan EVM mana pun.'
	},
	'An address fails its checksum': {
		say: 'Ada alamat dalam permintaan ini yang tidak lolos checksum huruf besar-kecil.',
		means:
			'Salah ketik atau suntingan manual bisa menyebabkan ini; alamat dibaca seperti yang tertulis, tetapi apakah itu alamat yang dimaksud tidak diketahui.'
	},
	'The account does not answer as a Safe': {
		say: 'Akun ini tidak menjawab seperti Safe.',
		means:
			'Transaksi Safe yang ditandatangani untuknya hanya dieksekusi jika akun ini Safe (atau bekerja seperti Safe); dampak di sini diemulasikan seolah-olah akun ini Safe.'
	},
	'No approval answered': {
		say: 'Elume tidak dapat membaca apakah pengeksekusi order sudah diberi izin untuk memindahkan butir-butir ini.',
		means:
			'Kontrak tidak menjawab pertanyaan soal izin, jadi apakah butir-butir ini bisa dipindahkan tidak diketahui.'
	},
	'No code at a listed address': {
		say: 'Alamat ini ada di daftar Elume, tetapi tidak ada kode di alamat itu pada jaringan ini.',
		means: 'Di sini alamat ini bukan kontrak yang terdaftar, jadi tidak diberi nama.'
	},
	'Read at the latest block, not the position asked for': {
		say: 'Kontrak ini dibaca pada blok terbaru, bukan pada posisi yang diminta.',
		means:
			'Blok itu tidak dapat dibaca, jadi kode dan kondisinya bisa berbeda dari yang dipakai simulasi.'
	},
	'The message mentions what a transaction would': {
		say: 'Teks pesan ini menyebut hal yang hanya dilakukan transaksi (transfer, pemberian izin).',
		means:
			'Menandatangani pesan tidak memindahkan apa pun dengan sendirinya; apa yang dilakukan pihak pemegang tanda tangan dengan pesan itu tidak diketahui.'
	},
	'The order cannot be filled yet': {
		say: 'Seaport (atau conduit-nya) belum diberi izin untuk memindahkan apa yang diberikan order ini, jadi order ini belum bisa dieksekusi.',
		means:
			'Sampai Anda memberi izin, butir-butirnya tidak bisa dipindahkan, jadi order ini tidak bisa dieksekusi dalam kondisinya sekarang.',
		observerMeans:
			'Sampai pengirim memberi izin, butir-butirnya tidak bisa dipindahkan, jadi order ini tidak bisa dieksekusi dalam kondisinya sekarang.'
	},
	'What accepts this signature': {
		say: 'Elume tidak dapat mengetahui siapa yang menerima tanda tangan ini.',
		means:
			'Tanda tangan pesan diperiksa oleh kode atau layanan mana pun yang menerimanya; permintaan ini tidak menyebutkan yang mana.'
	},
	'Where this signature is used': {
		say: 'Elume tidak dapat mengetahui di mana tanda tangan ini akan dipakai.',
		means:
			'Kecuali teksnya menyebutkannya, tanda tangan pesan tidak terikat ke situs, kontrak, atau jaringan mana pun.'
	},
	'The offerer does not own an offered item': {
		say: 'Penanda tangan tidak memiliki salah satu butir yang diberikan order ini.',
		means:
			'Selama belum memilikinya, butir itu tidak bisa dipindahkan, jadi order ini tidak bisa dieksekusi dalam kondisinya sekarang.'
	},
	ABI: {
		say: 'Tidak ditemukan antarmuka (ABI) untuk kontrak ini, jadi fungsi dan argumen panggilannya tidak bisa diuraikan.',
		means:
			'ABI mencantumkan fungsi dan argumen sebuah kontrak; tanpa ABI, satu-satunya pegangan hanyalah nomor fungsinya.'
	},
	// Simulasi
	'Fees, nonce and block': {
		say: 'Simulasi tidak menagih biaya dan tidak memeriksa nonce.',
		means:
			'Transaksi sungguhan juga membayar gas; waktu blok dan sejenisnya diambil dari blok tempat kondisi dibaca.'
	},
	'What a simulation cannot promise': {
		observerMeans: 'Saldo, harga, izin, dan transaksi lain yang masuk lebih dulu bisa mengubahnya.',
		say: 'Kondisi blockchain bisa berubah sebelum ini masuk blok, jadi hasilnya bisa berbeda.',
		means:
			'Saldo, harga, izin, dan transaksi lain yang masuk sebelum transaksi Anda bisa mengubahnya.'
	},
	"Events are the tokens' own account": {
		say: 'Transfer token yang ditampilkan adalah laporan dari kontrak token itu sendiri.',
		means: 'Kontrak bisa melaporkan apa saja; perubahan ETH berasal dari simulasi itu sendiri.'
	},
	'Other events': {
		say: 'Transaksi ini juga meninggalkan catatan yang bukan event token standar.',
		means: 'Apa yang mungkin dilaporkannya tidak ditampilkan di sini.'
	},
	'Assets leave your account and nothing comes back': {
		say: 'Aset keluar dari akun Anda tanpa ada yang kembali.',
		observer: 'Aset keluar dari akun pengirim tanpa ada yang kembali.',
		means: LEAVES
	},
	"Assets leave the sender's account and nothing comes back": {
		say: 'Aset keluar dari akun pengirim tanpa ada yang kembali.',
		means: LEAVES
	},
	'Assets leave the Safe and nothing comes back': {
		say: 'Aset keluar dari Safe tanpa ada yang kembali.',
		means: LEAVES
	},
	'The simulation is incomplete': {
		say: 'Simulasi tidak selesai, jadi tidak ada hasil yang ditampilkan.',
		means: 'Daripada menampilkan hasil setengah jadi, Elume tidak menampilkan apa pun.'
	},
	'The chain could not be read': {
		say: 'Elume tidak dapat membaca data yang diperlukannya dari blockchain.',
		means: 'Jadi tidak ada jawaban sebagian yang ditampilkan.'
	},
	'Whether assets move: the simulation did not run': {
		say: 'Tidak ada simulasi yang dijalankan, jadi apakah aset berpindah tidak diketahui.',
		means: 'Permintaan ini tidak menyebut jaringan, dan belum ada jaringan yang dipilih.'
	},
	'What the request moves when it runs': {
		say: 'Ini yang disebut data permintaan, bukan yang ditunjukkan saat permintaan dijalankan.',
		means: 'Simulasi tidak menunjukkannya, jadi hanya data permintaan yang dibaca.'
	},
	'Sends tokens': {
		say: 'Ini mengirim token ke alamat lain.',
		means: 'Hal ini dikenali dari nomor fungsinya sebagai transfer token standar.'
	},
	'Which tokens these are': {
		say: 'Elume tidak membaca nama dan desimal token-token ini.',
		means: 'Jadi jumlahnya berupa angka mentah dalam satuan terkecil.'
	}
};
