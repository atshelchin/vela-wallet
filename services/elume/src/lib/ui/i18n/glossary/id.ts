/**
 * Glosarium mode Sederhana: istilah diberi garis bawah titik-titik di tempat ia muncul dalam mode
 * Sederhana, dan sekali ketuk membuka dua baris penjelasan di situ juga. `forms` adalah cara
 * istilah itu ditulis dalam teks (yang terpanjang dulu, dicocokkan sebagai kata utuh, tanpa
 * membedakan huruf besar-kecil); Bahasa Indonesia tidak menginfleksikan kata, jadi bentuknya
 * hanya variasi frasa. `say` menjelaskan apa istilah itu dan apa yang dimungkinkannya, tanpa
 * penilaian atau saran. Kuncinya sama dengan en.ts.
 */
import type { Glossary } from './types.ts';

export const glossaryId: Glossary = {
	allowance: {
		forms: ['batas izin', 'memberi izin', 'mengizinkan', 'izin'],
		say: 'Membuat alamat lain dapat memindahkan token Anda tanpa meminta persetujuan Anda lagi. Izin ini berlaku sampai habis terpakai, kedaluwarsa, atau Anda mencabutnya.'
	},
	unlimited: {
		forms: ['tanpa batas jumlah', 'berapa pun jumlahnya', 'tanpa batas'],
		say: 'Izin ini tidak membatasi jumlah: berapa pun token itu yang Anda miliki, sekarang maupun nanti, bisa dipindahkan.'
	},
	permit2: {
		forms: ['Permit2'],
		say: 'Kontrak Uniswap untuk mengelola izin token di satu tempat. Aplikasi meminta Anda mengizinkan Permit2 sekali, lalu pihak lain bisa memindahkan token lewat Permit2 dengan tanda tangan.'
	},
	signature: {
		forms: ['tanda tangan', 'menandatangani', 'ditandatangani'],
		say: 'Persetujuan atas suatu isi, dibuat dengan kunci Anda. Tanda tangan tidak harus masuk ke blockchain, tetapi siapa pun yang memegangnya bisa memakainya untuk menjalankan isinya.'
	},
	contract: {
		forms: ['kontrak'],
		say: 'Program di blockchain. Yang dilakukannya ditentukan oleh kodenya; namanya hanyalah sebutan yang dipakainya sendiri.'
	},
	proxy: {
		forms: ['kontrak proksi', 'proksi'],
		say: 'Kontrak yang menyimpan alamat kode lain dan menjalankan kode itu di setiap panggilan. Pengelolanya bisa mengubah alamat itu, jadi perilakunya bisa berubah di kemudian hari.'
	},
	hook: {
		forms: ['hook'],
		say: 'Panggilan tambahan yang dilekatkan pada order CoW dan dijalankan otomatis sebelum atau sesudah perdagangan. Apa yang dilakukannya bergantung pada kontrak yang dipanggilnya.'
	},
	simulation: {
		forms: ['disimulasikan', 'simulasi'],
		say: 'Permintaan ini dijalankan lebih dulu pada salinan kondisi blockchain saat ini untuk melihat apa yang terjadi. Kondisi blockchain bisa sudah berubah saat permintaan benar-benar dikirim.'
	},
	order: {
		forms: ['order'],
		say: 'Penawaran perdagangan yang ditandatangani: apa yang Anda berikan dan jumlah paling sedikit yang Anda terima kembali. Pihak lain dapat mengeksekusinya sampai batas waktunya.'
	},
	settlement: {
		forms: ['kontrak settlement', 'settlement'],
		say: 'Kontrak yang menjalankan order: mengambil apa yang Anda berikan dan membayarkan apa yang Anda terima kembali.'
	},
	reactor: {
		forms: ['reactor'],
		say: 'Kontrak yang dipakai UniswapX untuk mengeksekusi order. Kontrak ini menghitung transfer dari isi order dan memeriksa tanda tangan Anda.'
	},
	safe: {
		forms: ['Safe'],
		say: 'Dompet multi-tanda tangan: aset disimpan di sebuah kontrak, dan sejumlah pemilik yang sudah ditetapkan harus setuju sebelum aset itu bisa dipindahkan.'
	},
	smartAccount: {
		forms: ['akun cerdas'],
		say: 'Akun yang dikendalikan oleh kode kontrak. Cara akun ini menjalankan suatu operasi bergantung pada kodenya sendiri.'
	},
	entryPoint: {
		forms: ['EntryPoint'],
		say: 'Kontrak pintu masuk bersama untuk akun cerdas. Bundler menyerahkan UserOperation kepadanya; kontrak ini memeriksa masing-masing, lalu menjalankannya.'
	},
	delegatecall: {
		forms: ['DELEGATECALL'],
		say: 'Panggilan yang menjalankan kode kontrak lain dengan hak dan aset pemanggil. Safe memakainya lewat MultiSend untuk banyak panggilan; diarahkan ke kode lain, kode itu menguasai penuh Safe.'
	},
	eip7702: {
		forms: ['EIP-7702'],
		say: 'Pembaruan yang membuat akun biasa bisa menjalankan kode sebuah kontrak. Setelah dipasang, kode itu dapat mengendalikan apa pun yang dimiliki akun tersebut.'
	},
	nonce: {
		forms: ['nonce'],
		say: 'Nomor sekali pakai pada setiap tanda tangan atau transaksi. Nomor yang sudah terpakai tidak bisa dipakai lagi, jadi tanda tangan yang sama tidak bisa digunakan ulang.'
	},
	deadline: {
		forms: ['batas waktu', 'tanggal berakhir'],
		say: 'Waktu terakhir sebuah tanda tangan atau order bisa dipakai. Setelah itu, blockchain menolaknya.'
	},
	minimum: {
		forms: ['jumlah minimum yang diterima', 'jumlah paling sedikit', 'minimum'],
		say: 'Jumlah terkecil yang Anda terima dari sebuah swap. Jika harga bergerak, swap tetap dijalankan selama Anda menerima paling sedikit jumlah ini.'
	},
	quote: {
		forms: ['kuotasi'],
		say: 'Perkiraan aplikasi tentang hasil swap, yang dituliskan ke dalam permintaan. Perkiraan ini bukan janji.'
	},
	gas: {
		forms: ['biaya jaringan', 'biaya gas', 'gas'],
		say: 'Biaya yang ditagih jaringan untuk menjalankan transaksi, dibayar dengan ETH (atau koin bawaan jaringan itu).'
	},
	source: {
		forms: ['kode sumber'],
		say: 'Kode kontrak seperti yang ditulis manusia. Hanya jika kode ini dipublikasikan dan cocok dengan kode di blockchain, Anda bisa membaca apa yang dilakukan kontrak itu.'
	},
	descriptor: {
		forms: ['file deskriptor', 'deskriptor'],
		say: 'File (ERC-7730) yang menjelaskan bagaimana dompet sebaiknya menampilkan suatu panggilan kontrak. Isinya adalah keterangan dari pembuatnya, bukan hasil turunan dari kode.'
	},
	explorer: {
		forms: ['block explorer', 'explorer'],
		say: 'Situs web yang menampilkan alamat, transaksi, dan kontrak di blockchain (Etherscan, Blockscout). Apa yang tertulis di sana adalah keterangan situs itu sendiri.'
	},
	block: {
		forms: ['blok'],
		say: 'Sekumpulan transaksi di blockchain, satu setiap beberapa detik. Simulasi membaca kondisi pada satu blok tertentu.'
	},
	universalRouter: {
		forms: ['Universal Router'],
		say: 'Kontrak yang dilalui aplikasi Uniswap saat mengirim swap. Kontrak ini hanya mengambil dari Anda sebanyak yang diminta transaksi yang Anda kirim.'
	},
	implementation: {
		forms: ['kontrak implementasi', 'implementasi'],
		say: 'Kode yang dijalankan akun proksi (Safe, kontrak yang bisa diperbarui). Siapa pun yang mengaturnya menentukan apa yang dilakukan akun itu, beserta semua isinya.'
	},
	delegate: {
		forms: ['penerima delegasi'],
		say: 'Alamat yang diizinkan bertindak atas nama sebuah akun di dalam satu protokol (meminjam, menarik, memindahkan posisi), sebatas yang dimungkinkan kode protokol itu.'
	},
	attested: {
		forms: ['belum disahkan', 'sudah disahkan'],
		say: 'Sudah disahkan: auditor yang Anda percayai menandatangani pernyataan yang mendukung deskriptor (ERC-8176). Belum disahkan: siapa pun bisa menerbitkannya; baca sebagai klaim pembuatnya.'
	},
	selector: {
		forms: ['selector'],
		say: '4 byte pertama sebuah panggilan, yang menunjuk fungsinya. Beberapa fungsi bisa memakai selector yang sama, jadi nama yang dibaca dari selector saja hanyalah dugaan.'
	},
	sourcify: {
		forms: ['Sourcify'],
		say: 'Layanan publik yang menyimpan kode sumber kontrak yang dipublikasikan, dicocokkan dengan kode di blockchain.'
	},
	abi: {
		forms: ['ABI'],
		say: 'Daftar fungsi dan argumen sebuah kontrak, dipakai untuk membaca panggilan. ABI tersedia bersama kode sumber yang dipublikasikan.'
	}
};
