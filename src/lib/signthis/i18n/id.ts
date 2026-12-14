/** Teks panel SignThis, bahasa Indonesia (strukturnya: lihat en.ts). */
import type { SignThisStrings } from './en.ts';

export const signthisId = {
	title: 'Permintaan tanda tangan SignThis',
	lede: 'Elume membaca permintaan ini seperti halaman tanda tangan SignThis membacanya, dengan kode halaman itu sendiri, di browser ini.',
	method: {
		get: 'Menandatangani dengan passkey yang sudah ada',
		create: 'Membuat passkey baru'
	},
	challenge: {
		label: 'Challenge yang dihitung Elume dari permintaan',
		compare:
			'Cocokkan dengan sidik jari yang ditampilkan halaman tanda tangan. Keduanya harus sama.',
		equal: 'Nilainya sama dengan challenge yang dihitung sendiri oleh peminta (expect).',
		differs:
			'Nilainya tidak sama dengan challenge yang dihitung sendiri oleh peminta (expect), yaitu',
		differsMeans:
			'Halaman tanda tangan menjawab permintaan ini dengan “mismatch” dan tidak menandatangani apa pun. Isi di bawah adalah yang tertulis di resep.',
		how: 'dihitung di sini dari permintaan oleh kode SignThis sendiri',
		copy: 'Salin challenge',
		fingerprint: 'Sidik jari',
		fingerprintSha256: 'Sidik jari adalah awal SHA-256 dari challenge ini.'
	},
	stopped: {
		malformed: 'Halaman tanda tangan tidak dapat membaca permintaan ini: jawabannya “malformed”.',
		unsupported: 'Halaman tanda tangan tidak mendukung permintaan ini: jawabannya “unsupported”.',
		refused: 'Halaman tanda tangan tidak akan menandatangani permintaan ini: jawabannya “refused”.',
		reason: 'Alasan yang diberikan kode SignThis',
		rule: 'Ini aturan SignThis sendiri, diterapkan oleh kodenya sendiri. Tidak ada yang ditandatangani, jadi Elume tidak punya challenge untuk dicocokkan dan tidak ada yang perlu dijelaskan.',
		why: {
			hash_of_signed_message:
				'Hash atas data yang diawali 0x19 harus ditulis sebagai langkah EIP-712 atau EIP-191, agar ditampilkan sebagaimana adanya.',
			bad_operation: 'Nilai operation sebuah eksekusi bukan 0 (call) dan bukan 1 (delegatecall).',
			delegatecall_target:
				'Delegatecall ke alamat di luar daftar SignThis (MultiSend, MultiSendCallOnly): itu menyerahkan akun kepada kode di alamat tersebut.',
			delegatecall_data:
				'Delegatecall yang datanya bukan multiSend dengan format yang benar: halaman harus dapat membaca setiap entri.',
			delegatecall_in_batch: 'Satu entri batch yang juga merupakan delegatecall.',
			no_expiry: 'SafeOp dengan validUntil 0: tanda tangannya akan berlaku selamanya.',
			too_large: 'Permintaan lebih besar dari 1 MiB, batas yang dibaca halaman tanda tangan.'
		} as Record<string, string>
	},
	rp: {
		label: 'rpId yang diharapkan peminta',
		note: 'Hanya halaman tanda tangan yang dapat memeriksanya; Elume tidak memeriksanya.'
	},
	facts: {
		amount: 'Jumlah, dalam satuan token',
		noLimit: '(tanpa batas)',
		tokenHow:
			'diturunkan oleh kode SignThis dari jaringan dan alamat token yang ditandatangani, dengan tabel token bawaan SignThis (bukan daftar token Elume, yang dipakai laporan di bawah)',
		coinHow: 'dalam koin jaringan, sebagaimana dinamai tabel bawaan SignThis',
		networkHow: 'dinamai dari chain id yang ditandatangani oleh tabel jaringan bawaan SignThis'
	},
	differ: {
		says: (said: string, signed: string) =>
			`Peminta mengatakan ${said}. Yang ditandatangani adalah ${signed}.`,
		title: 'Berbeda dari yang ditandatangani',
		how: 'ditemukan oleh kode SignThis sendiri, yang hanya menunjukkan perbedaan yang jelas dan tidak pernah menyatakan sebuah klaim benar'
	},
	read: {
		title: 'Yang ditandatangani',
		forAccount: (kind: string) => `Ditandatangani untuk akun, sebagai ${kind}`,
		chain: 'Jaringan',
		module: 'Modul Safe 4337 (kontrak verifikasi)',
		entryPoint: 'EntryPoint',
		multisig: 'Multisig yang transaksinya disetujui',
		calls: 'Yang dijalankan akun',
		message: 'Pesan',
		messageHex: 'Pesan sebagai byte (bukan teks yang dapat dicetak)',
		typed: (type: string) => `Data bertipe: ${type}`,
		text: 'Challenge-nya adalah teks ini, ditandatangani apa adanya',
		values:
			'SignThis tidak mengenali struktur apa pun dalam resep ini: semua nilai ada di “Semua nilai”.',
		send: (value: string) => `Mengirim ${value} wei`,
		to: 'Ke',
		token: 'Kontrak token',
		value: 'Nilai (wei)',
		unread: (bytes: number) =>
			`Panggilan dengan ${bytes} byte data yang tidak dapat dibaca SignThis`,
		opaque: 'buram: dapat menyembunyikan isi',
		batch: (n: number) => `Batch berisi ${n} panggilan`,
		delegate: (name: string) => `dijalankan lewat delegatecall ke ${name}`,
		executes: 'Akun ini menjalankan:',
		controls: 'Mengubah siapa yang mengendalikan akun',
		refund: 'Membayar pengembalian biaya gas (gasPrice di atas 0)',
		fee: 'Biaya jaringan tertinggi (wei)',
		feeNote:
			'Dihitung dari batas gas yang ditandatangani dan maxFeePerGas: (verificationGasLimit + callGasLimit + preVerificationGas) × maxFeePerGas.',
		paymaster:
			'Ada paymaster yang disebut (paymasterAndData tidak kosong): paymaster dapat membayar biayanya.',
		validUntil: 'Berlaku sampai',
		validAfter: 'Berlaku mulai',
		deploys: (bytes: number) =>
			`initCode tidak kosong (${bytes} byte): operasi ini men-deploy akun terlebih dahulu.`,
		byDelegatecall: 'lewat delegatecall',
		found: 'Ditemukan oleh SignThis di dalam nilai yang di-hash.',
		sender: 'Pengirim (akun)',
		entryPointVersion: (v: string) => `EntryPoint (v${v})`,
		creation: {
			title: 'Membuat akun terlebih dahulu',
			factory: 'Factory',
			singleton: 'Implementasi (singleton)',
			owners: 'Pemilik',
			threshold: 'Ambang batas',
			fallbackHandler: 'Fallback handler',
			setup: 'lalu setup menjalankan, lewat delegatecall:',
			payment: 'Membayar pembuatan'
		},
		claims: 'Kata peminta (tidak ditandatangani)',
		name: 'Nama passkey baru',
		all: (values: number, opaque: number) =>
			opaque === 0 ? `Semua nilai (${values})` : `Semua nilai (${values}, ${opaque} buram)`
	},
	source: {
		signed: 'ditandatangani',
		signedMeans:
			'bagian dari yang ditandatangani: nama atau nilai yang diubah menghasilkan tanda tangan yang ditolak kontrak',
		page: 'diturunkan',
		pageMeans: 'diturunkan oleh kode SignThis dari byte yang ditandatangani',
		requester: 'klaim peminta',
		requesterMeans: 'hanya kata peminta: tidak ditandatangani dan tidak dapat diperiksa'
	},
	derived: {
		title: 'Yang dijelaskan Elume di bawah',
		'safe-op': (n: number) =>
			n === 1
				? 'Panggilan yang dilakukan Safe ketika operasi ini dijalankan, dikirim dari alamat Safe di jaringannya.'
				: `${n} panggilan yang dilakukan Safe secara berurutan ketika operasi ini dijalankan, dikirim dari alamat Safe di jaringannya sebagai satu batch yang tidak terpisahkan.`,
		'safe-op-whole':
			'Operasi secara keseluruhan: mesin membaca SafeOp sebagai operasi pengguna ERC-4337 milik akun ini.',
		'user-op': (n: number) =>
			n === 1
				? 'Panggilan yang dilakukan akun ketika operasi pengguna ini dijalankan, dikirim dari alamat akun di jaringannya.'
				: `${n} panggilan yang dilakukan akun secara berurutan ketika operasi pengguna ini dijalankan, dikirim dari alamat akun di jaringannya sebagai satu batch yang tidak terpisahkan.`,
		'user-op-whole':
			'Operasi pengguna secara keseluruhan: mesin membacanya sebagai operasi pengguna ERC-4337 milik akun ini.',
		creation:
			'Pemilik, ambang batas, factory, dan setup ini adalah yang dienkode oleh initCode yang ditandatangani.',
		creationAddress:
			'Apakah factory membuat akun di alamat Safe pada SafeOp tidak diperiksa di sini.',
		creationSetup:
			'Apa yang dilakukan delegatecall setup terhadap akun baru tidak dijalankan atau dijelaskan di sini.',
		attributed: (v: string) =>
			`Pengirim dan jaringan adalah nilai yang di-hash pada posisi tempat EntryPoint v${v} menaruhnya dalam operasi pengguna; tidak ada bagian lain dari permintaan yang menyebutnya.`,
		executesAccount:
			'Bahwa akun melakukan panggilan ini bergantung pada apa yang dilakukan fungsi execute-nya dalam implementasi yang umum (Coinbase Smart Wallet, akun ERC-7579); kode akun tidak diperiksa di sini.',
		atomicAccount:
			'Fungsi batch akun dianggap membatalkan semua panggilan jika satu gagal; mesin menerimanya sebagai satu batch yang tidak terpisahkan. Kode akun tidak diperiksa di sini.',
		runAccount:
			'Laporan menjalankan panggilan seolah-olah akun mengirimnya langsung. Laporan tidak menjalankan EntryPoint atau validasi akun (tanda tangan passkey, nonce), jadi tidak diketahui apakah operasi akan diterima.',
		'safe-tx':
			'Transaksi Safe itu sendiri: mesin menjalankannya melalui execTransaction milik Safe.',
		message: 'Pesan yang ditandatangani Safe, dibaca sebagai permintaan personal_sign dari Safe.',
		'typed-data':
			'Data bertipe yang ditandatangani Safe, dibaca sebagai permintaan eth_signTypedData_v4 dari Safe.',
		approval:
			'Transaksi multisig yang disetujui tanda tangan ini, dibaca sebagai permintaan eth_signTypedData_v4 dari akun anggota.',
		checks:
			'Jika permintaan disusun ulang dari apa yang diberikan ke mesin, challenge-nya sama: mesin membaca persis apa yang ditandatangani.',
		checksFailed:
			'Jika permintaan disusun ulang dari apa yang akan diberikan ke mesin, challenge-nya tidak sama, jadi Elume tidak menjelaskannya.',
		checksHow: 'challenge dihitung ulang dari permintaan untuk mesin',
		executes:
			'Bahwa Safe melakukan panggilan ini bergantung pada kode Safe4337Module: executeUserOp membuat Safe menjalankan panggilan itu, dan delegatecall ke MultiSend menjalankan setiap entri sebagai panggilan dari Safe. Modul di kontrak verifikasi tidak diperiksa di sini.',
		erc1271:
			'Bahwa ini dihitung sebagai tanda tangan Safe sendiri (ERC-1271) bergantung pada fallback handler Safe (CompatibilityFallbackHandler), yang tidak diperiksa di sini.',
		approves:
			'Bahwa ini dihitung sebagai persetujuan anggota bergantung pada multisig yang memeriksa tanda tangan kontrak dengan isValidSignature milik anggota atas data transaksi ini, yang tidak diperiksa di sini.',
		signer:
			'Permintaan tidak menyebut pemilik mana yang menandatangani: mesin diberi alamat Safe sendiri sebagai penanda tangan, jadi persetujuan yang dibutuhkan proses itu diasumsikan (laporan menyebut yang mana).',
		atomic:
			'MultiSend menjalankan entri secara berurutan dan membatalkan semuanya jika satu gagal; mesin menerimanya sebagai satu batch yang tidak terpisahkan.',
		limitsTitle: 'Yang tidak dapat diketahui dari laporan di bawah',
		run: 'Laporan menjalankan panggilan seolah-olah Safe mengirimnya langsung. Laporan tidak menjalankan EntryPoint, modul, atau validasi akun (tanda tangan passkey, nonce), jadi tidak diketahui apakah operasi akan diterima.',
		gas: 'Tidak ada paymaster yang disebut: menurut ERC-4337, akun membayar biaya jaringan, paling banyak sebesar biaya tertinggi di atas. Proses laporan tidak membebankannya.',
		gasPaymaster:
			'Ada paymaster yang disebut: paymaster dapat membayar biaya jaringan menggantikan akun. Elume tidak membaca atau memeriksanya.',
		window:
			'EntryPoint hanya menerima operasi di dalam rentang waktu berlaku yang ditandatangani; proses laporan tidak menerapkan rentang itu.',
		undeployed:
			'Akun di-deploy lebih dulu oleh initCode. Proses laporan tidak men-deploy-nya: panggilan dikirim dari alamat sesuai keadaannya di jaringan saat ini.',
		userOp: 'Jelaskan SafeOp sebagai operasi pengguna',
		calls: 'Jelaskan panggilan yang dilakukan Safe',
		userOpAccount: 'Jelaskan sebagai operasi pengguna',
		callsAccount: 'Jelaskan panggilan yang dilakukan akun',
		request: 'Permintaan yang diberikan ke mesin',
		below:
			'Di bawah ini laporan Elume yang biasa untuk permintaan itu. Setiap pernyataannya membawa labelnya sendiri.'
	},
	none: {
		text: 'Challenge ini berupa teks, misalnya nonce untuk masuk atau bukti. Elume dapat menunjukkan apa yang ditandatangani, tetapi tidak dapat mengatakan apa yang dilakukan situs atau kontrak dengannya.',
		create:
			'Passkey baru. Autentikator mencatat challenge ini saat mengesahkan kunci; challenge ini tidak mengizinkan transaksi apa pun. Tidak ada yang perlu dijelaskan mesin Elume.',
		unattributed:
			'SignThis menemukan panggilan di dalam yang di-hash, tetapi tidak ada bagian permintaan yang menyebut dengan pasti akun mana yang melakukannya, atau di jaringan mana. Elume menunjukkan apa yang ditandatangani dan tidak mengaitkan panggilan ini dengan akun mana pun.',
		other:
			'Elume dapat menunjukkan apa yang ditandatangani, tetapi tidak dapat mengatakan apa yang dilakukan kontrak dengannya: SignThis tidak mengenali transaksi, pesan, atau data bertipe dalam resep ini.'
	},
	privacy:
		'Membaca permintaan ini dan menghitung challenge-nya dilakukan di halaman ini: permintaan tidak dikirim ke server Elume (tautan menaruhnya setelah #, bagian alamat yang tidak pernah dikirim browser). Untuk menjelaskan apa yang dilakukannya, Elume membaca blockchain seperti untuk permintaan lain: panggilan dan alamat di dalamnya dikirim ke node RPC (relay Elume secara default) dan ke registri publik.',
	privacyLink: 'Apa yang dikirim, dan ke mana'
} satisfies SignThisStrings;
