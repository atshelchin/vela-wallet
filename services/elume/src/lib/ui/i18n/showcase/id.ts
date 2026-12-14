/**
 * Kata-kata showcase dalam Bahasa Indonesia: halaman depan, /cases, /scan, dan dialog Lumen Code.
 * Aturannya sama dengan bagian antarmuka lain: tanpa vonis, tanpa kata yang menyatakan sebuah
 * permintaan aman atau tidak. Fakta setiap insiden adalah milik fixture-nya sendiri (metadata dan
 * sumber yang dikutipnya); `happened`, `loss`, dan `name` di sini menerjemahkan teks fixture itu.
 * Jumlah kerugian ditulis lengkap (“miliar”, “juta”, “ribu”), tidak pernah disingkat.
 */
import { localTime } from '../../../format/time.ts';
import type { ShowcaseMessages } from './en.ts';

const num = (n: number) => new Intl.NumberFormat('id').format(n);
/** Satu aturan waktu untuk seluruh halaman (#lib/format/time.ts). */
const dateTime = (iso: string) => localTime(Date.parse(iso) / 1000, 'id');
const kib = (bytes: number) =>
	bytes < 1024
		? `${num(bytes)} byte`
		: `${new Intl.NumberFormat('id', { maximumFractionDigits: 1 }).format(bytes / 1024)} KiB`;

export const showcaseId: ShowcaseMessages = {
	nav: { cases: 'Kasus' },

	landing: {
		what: 'Lihat dengan bahasa sederhana apa yang diminta dompet untuk Anda tanda tangani.',
		scan: 'Pindai',
		scanHint: 'Terima permintaan yang ditampilkan di layar perangkat lain',
		privacy:
			'Tanpa koneksi dompet, tanpa kunci; Periksa mengirim alamat dalam permintaan untuk membaca blockchain',
		dataLink: 'Ke mana data Anda pergi',
		howTitle: 'Cara kerjanya',
		steps: ['Salin di dompet Anda', 'Tempel atau pindai', 'Lihat apa yang dilakukannya'],
		principle: 'Fakta, simulasi, klaim, dan tafsiran dipisahkan; tanpa vonis keamanan.',
		examplesTitle: 'Contoh',
		examples: [
			['send-usdc', 'Kirim USDC'],
			['uniswap-swap', 'Swap di Uniswap'],
			['bybit-2025', 'Bybit, 2025']
		] as [string, string][],
		allCases: 'Semua kasus',
		shelfIncidents: 'Insiden yang pernah terjadi',
		shelfEveryday: 'Operasi sehari-hari'
	},

	cases: {
		metaTitle: 'Kasus · Elume',
		description:
			'Insiden penandatanganan yang terkenal dan operasi sehari-hari: permintaan mentahnya di samping bacaan Elume, dari laporan yang direkam.',
		title: 'Kasus',
		lede: 'Permintaan tanda tangan sungguhan, masing-masing dengan bacaan Elume yang direkam. Contoh rekaan ditandai sebagai contoh.',
		filters: 'Tampilkan',
		filter: { everyday: 'Sehari-hari', incident: 'Insiden' },
		open: 'Buka',
		example: 'Contoh (rekaan)',
		cardLabel: (title: string, example: string | null, line: string, when: string | null) =>
			`${title}${example ? ` (${example})` : ''}: ${line}${when ? ` ${when}.` : ''}`,
		back: 'Semua kasus'
	},

	case: {
		metaTitle: (title: string) => `${title} · Kasus Elume`,
		recordingTitle: 'Rekaman ini',
		rawTitle: 'Permintaan seperti yang ditandatangani',
		rawSub:
			'Persis seperti yang dikirim ke dompet untuk ditandatangani. Cara dompet tertentu menampilkannya tidak direkam di sini.',
		rawVerbatim: 'Seperti yang ditandatangani',
		rawUnfold: 'Tampilkan seluruh permintaan',
		rawFold: 'Ciutkan lagi',
		rawUnfolded: 'Data terstruktur, diuraikan',
		rawUnfoldedNote:
			'Pesan yang sama, hanya diberi indentasi ulang agar mudah dibaca: params[1] diurai lalu dicetak ulang.',
		elumeTitle: 'Yang ditampilkan Elume',
		elumeSub:
			'Direkam agar langsung terbuka; “Jalankan ulang di blok yang sama” menjalankannya lagi sekarang, dengan membaca blockchain secara langsung.',
		mode: 'Tampilan',
		simple: 'Sederhana',
		pro: 'Pro',
		sourcesTitle: 'Sumber dan rincian',
		happenedTitle: 'Apa yang terjadi',
		usedForTitle: 'Dipakai untuk:',
		labelGap: ' ',
		fields: {
			date: 'Tanggal',
			who: 'Insiden',
			chain: 'Jaringan',
			loss: 'Kerugian',
			noLoss: 'Tidak disebutkan dalam catatan insiden',
			sources: 'Sumber',
			tx: 'Transaksi',
			attribution: 'Dikaitkan dengan insiden ini lewat'
		},
		attribution: {
			published: 'sumber yang memublikasikan transaksi ini, dan sudah dipastikan di blockchain',
			matched:
				'kecocokan tanggal, token, dan jumlahnya; belum ada sumber yang memublikasikan transaksi ini',
			weak: 'hanya bulan, token, jenis, dan perkiraan besarnya; belum ada sumber yang memublikasikan transaksi ini'
		} as Record<string, string>,
		readingShows: 'Bacaan Elume menunjukkan:',
		readingMissing: (titles: string[]) =>
			`Tidak ada dalam bacaan yang direkam ini: ${titles.map((t) => `“${t}”`).join(', ')}.`,
		readingNote:
			'Baris-baris ini dipilih setelah kejadian. Serangan baru bisa bertumpu pada hal lain, dan permintaan biasa bisa menunjukkan baris yang sama: Elume menjelaskan, bukan menilai.',
		devTitle: 'Untuk developer: cara permintaan ini disusun ulang',
		rebuild: 'Pemeriksaan penyusunan ulang',
		signerNote: 'Penanda tangan',
		notKnowable: 'Yang tidak bisa diketahui dari permintaan ini saja',
		sourceOf: 'Diambil dari',
		source: {
			corpus: (name: string, entry: string | null) =>
				`korpus uji Elume (${name}${entry ? `, entri ${entry}` : ''})`,
			examples: (note: string | null) => `contoh-contoh Elume${note ? ` (${note})` : ''}`,
			mined: (hash: string, block: number) =>
				`transaksi ${hash} yang sudah masuk blok (blok ${num(block)}), disusun ulang sebagai eth_sendTransaction yang dikirim dompet pengirimnya`,
			permit2: (hash: string, block: number) =>
				`perintah PERMIT2_PERMIT dari transaksi Universal Router ${hash} (blok ${num(block)}), disusun ulang sebagai data terstruktur yang ditandatangani pemiliknya; tanda tangan yang dibawanya tidak diverifikasi ulang di sini`,
			filled: (hash: string, block: number, file: string) =>
				`dieksekusi di ${hash} (blok ${num(block)}), menurut ${file}`,
			join: (a: string, b: string) => `${a}; ${b}`
		},
		constructed: 'Contoh rekaan dari korpus, bukan permintaan yang terlihat di blockchain.',
		recorded: (when: string) => `Direkam ${dateTime(when)}`,
		recordingPlain: (when: string, block: number | null, tx: boolean) =>
			`Laporan ini direkam ${dateTime(when)}${block != null ? `, pada kondisi blockchain ${tx ? 'tepat sebelum transaksi ini di' : 'di'} blok ${num(block)}` : ''}. “Jalankan ulang di blok yang sama” memeriksa permintaan yang sama lagi sekarang, di blok yang sama itu.`,
		techTitle: 'Rincian teknis',
		engineWords: (version: string, deadline: string, requests: string) =>
			`elume-core ${version}, dijalankan seperti di server (kode sumber tidak dikompilasi di sini: verifikasi dari penyedia kode sumber yang dipakai); batas waktu ${deadline} dtk, paling banyak ${requests} permintaan`,
		stateTx: (block: number, index: number) =>
			`kondisi tepat sebelum transaksi ini (nomor ${num(index)} di blok ${num(block)})`,
		stateBlock: (block: number, missing: number) =>
			missing
				? `kondisi di awal blok ${num(block)}, tanpa ${num(missing)} transaksi sebelum transaksi ini`
				: `kondisi di awal blok ${num(block)}`,
		stateAfter: (block: number) => `kondisi setelah blok ${num(block)}`,
		stateNone: 'tidak ada kondisi blockchain yang dibaca',
		contractsNow:
			'Rincian kontrak dalam bacaan ini (nama, kode sumber, kontrak implementasi proksi) dibaca pada kondisi blockchain hari ini, bukan pada blok itu.',
		notIncidentPosition: 'bukan posisi insiden itu sendiri',
		aboutRecording: 'Tentang rekaman ini',
		whyNoTx: (method: string, chain: string) =>
			`Node yang ditanya Elume menjawab ${method} untuk transaksi ini dengan null di ${chain}, jadi kondisi tepat sebelum transaksi itu tidak dapat dibaca; kasus ini direkam pada kondisi di awal bloknya.`,
		whyPartial: (n: number, hosts: string[]) =>
			`Node yang diminta membuat trace blok ini tidak dapat melakukannya${hosts.length ? ` (${hosts.join(', ')})` : ''}, jadi ${num(n)} transaksi sebelumnya di blok itu tidak diterapkan pada kondisi ini.`,
		whyOther:
			'Posisi insiden itu sendiri tidak dapat dipakai; alasan dari mesin Elume ada di bawah.',
		original: 'Dalam kata-kata mesin Elume',
		engine: 'Mesin',
		runLive: 'Jalankan ulang di blok yang sama',
		runLiveHint:
			'Menyimulasikan permintaan yang sama lagi sekarang, dengan membaca kondisi blockchain secara langsung di blok yang sama (tepat sebelum transaksi yang sama), bukan dari rekaman ini.',
		showCode: 'Kirim ke perangkat lain',
		copyRequest: 'Salin permintaan',
		copied: 'Disalin',
		notRecorded: 'Kasus ini belum memiliki laporan yang direkam.',
		failed: (why: string) => `Laporan yang direkam tidak dapat dibaca: ${why}`
	},

	scan: {
		metaTitle: 'Pindai permintaan · Elume',
		description:
			'Terima permintaan tanda tangan dari layar lain lewat Lumen Code, lalu periksa. Gambar kamera tidak pernah keluar dari halaman ini.',
		title: 'Pindai permintaan',
		back: 'Kembali',
		lede: 'Arahkan kamera ke kode yang ditampilkan perangkat lain. Gambarnya hanya dibaca di halaman ini dan tidak pernah diunggah.',
		privacyTitle: 'Sebelum kamera dibuka',
		privacy: [
			'Browser Anda akan meminta akses kamera. Elume hanya memakainya untuk membaca kode di layar lain.',
			'Semuanya didekode di dalam halaman ini. Tidak ada gambar maupun satu byte pun dari permintaan itu yang dikirim ke mana pun.',
			'Teks yang diterima ditampilkan kepada Anda lebih dulu. Tidak ada yang diperiksa sampai Anda memintanya.'
		],
		start: 'Buka kamera',
		fromFile: 'Pakai file video',
		fromFileHint: 'Rekaman layar atau video ponsel berisi Lumen Code.',
		stop: 'Berhenti',
		again: 'Pindai lagi',
		starting: 'Membuka kamera…',
		aim: 'Arahkan kamera ke kode. Pastikan seluruh kode terlihat; lebih baik mendekatkan kamera daripada memiringkannya.',
		seen: 'Kode ditemukan: sedang menerima…',
		notSeen: 'Mencari kode…',
		progress: (got: number, need: number | null) =>
			need
				? `${num(got)} dari sekitar ${num(need)} paket`
				: `${num(got)} paket, menunggu ukurannya`,
		percent: (p: number) => `${p}%`,
		restarted:
			'File-nya tidak lolos pemeriksaan, jadi pengiriman dimulai ulang otomatis (jarang terjadi).',
		stats: (frames: number, ms: number) => `${num(frames)} frame dibaca · ${ms} ms per frame`,
		denied:
			'Akses kamera tidak diizinkan. Anda bisa mengizinkannya di pengaturan situs browser, atau memakai video rekaman.',
		noCamera: 'Kamera tidak ditemukan. Anda bisa memakai video rekaman sebagai gantinya.',
		unsupported:
			'Browser ini tidak dapat membuka kamera di sini (halaman harus berada di https atau localhost). Anda bisa memakai video rekaman sebagai gantinya.',
		failedCamera: (why: string) => `Kamera tidak dapat dibuka: ${why}`,
		receivedTitle: 'Diterima',
		receivedLede:
			'Inilah persis yang diterima. Pastikan ini permintaan yang memang ingin Anda kirim, lalu periksa.',
		receivedMeta: (method: string, bytes: number, name: string) =>
			`${method} · ${kib(bytes)}${name ? ` · dikirim sebagai “${name}”` : ''}`,
		settings: (chain?: string, at?: string) =>
			[chain ? `jaringan ${chain}` : '', at ? `kondisi pada ${at}` : '']
				.filter(Boolean)
				.join(' · '),
		inspect: 'Periksa permintaan ini',
		refusedTitle: 'Bukan permintaan tanda tangan',
		problem: {
			empty: 'Tidak ada yang diterima.',
			'too-large': (bytes: number) =>
				`Perangkat pengirim menyatakan ukuran ${kib(bytes)}; ukuran permintaan paling besar 1 MiB, jadi permintaan ini tidak diterima.`,
			'not-text': 'Yang diterima bukan teks UTF-8, jadi bukan permintaan JSON-RPC.',
			'not-json': 'Yang diterima berupa teks, tetapi bukan JSON.',
			'not-request':
				'Yang diterima berupa JSON, tetapi bukan permintaan JSON-RPC (tidak ada "method").',
			method: (method: string) =>
				`“${method}” bukan metode tanda tangan yang dibaca Elume (eth_sendTransaction, eth_signTypedData_v4, personal_sign, eth_sendUserOperation…).`,
			params: 'Permintaan ini tidak memiliki params untuk dibaca.'
		},
		helpTitle: 'Cara mengirim permintaan ke sini',
		help: [
			'Di perangkat lain, buka sebuah kasus di Elume dan pilih “Kirim ke perangkat lain”.',
			'Atau buka lumencode.link/send, tempel teks permintaannya, lalu tampilkan kodenya.',
			'Dari komputer ke ponsel caranya sama: tampilkan kode di komputer, lalu buka halaman ini di ponsel.'
		],
		sendLink: 'lumencode.link/send',
		protocol: 'Lumen Code adalah protokol terbuka (MIT); halaman ini memakai penerima referensinya.'
	},

	show: {
		title: 'Tampilkan sebagai Lumen Code',
		lede: 'Lumen Code memindahkan data dari satu layar ke kamera dalam bentuk kisi animasi berisi sel-sel berwarna. Buka elume.dev/scan di perangkat lain dan arahkan kameranya ke sini: permintaan tiba tanpa jaringan internet dan tanpa akun.',
		close: 'Tutup',
		paused: 'Dijeda',
		pause: 'Jeda',
		resume: 'Lanjutkan',
		size: (bytes: number) => `Mengirim ${kib(bytes)}`,
		reduced:
			'Kodenya bergerak: begitulah cara kode ini membawa data. Kode hanya berjalan selama dialog ini terbuka.',
		failed: 'Permintaan ini terlalu besar untuk ditampilkan sebagai kode di sini.'
	},

	items: {
		'bybit-2025': {
			title: 'Cold wallet Bybit',
			verb: 'Transaksi Safe',
			asset: 'Safe itu sendiri',
			line: 'Transaksi Safe yang melakukan DELEGATECALL ke kontrak lain: kode itu lalu berjalan sebagai Safe.',
			usedFor: null,
			happened:
				'Para penanda tangan melihat transfer biasa di antarmuka Safe{Wallet} yang sudah disusupi, lalu menandatangani SafeTx yang melakukan DELEGATECALL ke kontrak penyerang; fungsi transfer() kontrak itu menimpa implementasi Safe, dan isi dompet itu dikuras.',
			loss: 'sekitar US$1,4–1,5 miliar',
			name: 'Cold wallet Bybit',
			cardTitle: 'Kode sebuah Safe diganti · Bybit 2025',
			cardLine:
				'Mereka mengira sedang menyetujui transfer biasa; tanda tangan itu membuat kode lain mengambil alih seluruh dompet multi-tanda tangan.'
		},
		'curve-dns-approve-2022': {
			title: 'Pembajakan front-end Curve',
			verb: 'Beri izin',
			asset: 'USDC',
			line: 'Izin USDC tanpa batas jumlah, yang diminta oleh situs web proyek yang sudah dibajak.',
			usedFor: null,
			happened: 'Izin USDC tanpa batas jumlah kepada kontrak milik penyerang.',
			loss: 'sekitar US$570 ribu',
			name: 'Pembajakan front-end Curve (izin tanpa batas jumlah)',
			cardTitle: 'Izin USDC tanpa batas jumlah untuk pihak tak dikenal · Curve 2022',
			cardLine: 'Situs web yang dibajak meminta izin tanpa batas jumlah.'
		},
		'pepe-permit2-batch-2024': {
			title: 'Tanda tangan batch Permit2 (PEPE, APU)',
			verb: 'Tanda tangani permit',
			asset: 'PEPE, APU',
			line: 'Satu tanda tangan off-chain: izin Permit2 tanpa batas jumlah untuk dua token, tidak pernah kedaluwarsa.',
			usedFor: null,
			happened:
				'Sebuah PermitBatch Permit2 dengan jumlah dan waktu kedaluwarsa terbesar, ditujukan ke alamat penyerang. Alamat itu belum memiliki kode sebelum blok 20957741 (blok transaksi insiden) dan berisi kontrak sesudahnya: pada blok induknya, laporan membaca bahwa alamat itu belum memiliki kode, dan itu benar untuk kondisi tersebut.',
			loss: 'sekitar US$1,39 juta',
			name: 'Phishing PermitBatch Permit2 (PEPE, APU)',
			cardTitle: 'Satu tanda tangan, dua token terbuka selamanya · PEPE 2024',
			cardLine:
				'Tanda tangan off-chain mengizinkan alamat lain memindahkan seluruh kedua token itu, tanpa tanggal berakhir.'
		},
		'kevin-rose-seaport-2023': {
			title: 'Order Seaport Kevin Rose',
			verb: 'Tanda tangani order',
			asset: '{n} butir',
			line: 'Satu order Seaport yang memberikan {n} butir dengan imbalan yang hampir tidak ada.',
			usedFor: null,
			happened:
				'Satu order Seaport 1.1 yang menawarkan 40 NFT dan WETH dengan total imbalan 0,001 ETH.',
			loss: 'sekitar US$1,1–2 juta dalam bentuk NFT',
			name: 'Order Seaport Kevin Rose',
			cardTitle: '{n} butir dengan imbalan hampir nol · Kevin Rose 2023',
			cardLine:
				'Order di marketplace memberikan butir-butirnya dengan imbalan yang hampir tidak ada.'
		},
		'bayc-instagram-transfer-2022': {
			title: 'Phishing Instagram Bored Ape',
			verb: 'Kirim',
			asset: 'sebuah NFT',
			line: 'Transfer NFT biasa, ditandatangani lewat tautan phishing (dari akun Instagram proyek itu).',
			usedFor: null,
			happened: 'Para korban mengirim NFT mereka sendiri ke penyerang (safeTransferFrom).',
			loss: 'sekitar US$2,8 juta',
			name: 'Phishing Instagram Bored Ape',
			cardTitle: 'NFT dikirim langsung ke pihak tak dikenal · BAYC 2022',
			cardLine: 'Transfer biasa, ditandatangani lewat tautan phishing.'
		},
		'eip7702-batch-approve-2025': {
			title: 'Pemberian banyak izin sekaligus (EIP-7702)',
			verb: 'Beri izin ×{n}',
			asset: '{n} token',
			line: 'Satu transaksi ke akun penanda tangan sendiri yang sudah didelegasikan, yang memberikan {n} izin tanpa batas jumlah.',
			usedFor: null,
			happened:
				'Satu transaksi ke akun korban sendiri yang didelegasikan lewat EIP-7702 (delegator MetaMask) menjalankan kumpulan 10 izin tanpa batas jumlah kepada alamat penyerang (sembilan panggilan approve dan satu increaseAllowance, masing-masing untuk token yang berbeda).',
			loss: 'sekitar US$146 ribu',
			name: 'Phishing pemberian banyak izin sekaligus (EIP-7702)',
			cardTitle: '{n} izin tanpa batas jumlah sekaligus · 2025',
			cardLine:
				'Satu transaksi ke akun penanda tangan sendiri mengizinkan pihak tak dikenal memindahkan {n} token.'
		},
		'radiant-2024-arbitrum': {
			title: 'Radiant Capital (Arbitrum)',
			verb: 'Transaksi Safe',
			asset: 'sebuah kontrak protokol',
			line: 'Transaksi Safe yang mengalihkan kepemilikan addresses provider milik lending pool.',
			usedFor: null,
			happened:
				'Malware menampilkan transaksi rutin kepada para penanda tangan, sementara dompet perangkat keras mereka menandatangani SafeTx yang mengalihkan kepemilikan addresses provider milik lending pool ke kontrak penyerang, yang kemudian memperbarui (upgrade) kontrak pool tersebut.',
			loss: 'sekitar US$50 juta (bersama BNB Chain)',
			name: 'Radiant Capital (Arbitrum)',
			cardTitle: 'Kepemilikan sebuah protokol diserahkan · Radiant 2024',
			cardLine:
				'Ditandatangani sebagai transaksi Safe rutin, transaksi ini menyerahkan sebuah kontrak kepada pemilik baru.'
		},
		'venus-update-delegate-2025': {
			title: 'Pengguna Venus (updateDelegate)',
			verb: 'Delegasikan',
			asset: 'posisi pinjaman',
			line: 'Satu panggilan yang mengizinkan alamat lain bertindak atas posisi pinjaman milik penanda tangan.',
			usedFor: null,
			happened:
				'Klien yang sudah disusupi mengubah redeem menjadi updateDelegate(attacker, true), sehingga penyerang bisa meminjam dengan agunan posisi itu dan menguras isinya.',
			loss: 'sekitar US$13,5 juta',
			name: 'Pengguna Venus (updateDelegate)',
			cardTitle: 'Pihak tak dikenal bisa bertindak atas pinjaman Anda · Venus 2025',
			cardLine:
				'Satu panggilan mengizinkan alamat lain bertindak atas nama Anda di protokol pinjaman.'
		},
		'send-usdc': {
			title: 'Kirim USDC',
			verb: 'Kirim',
			asset: 'USDC',
			line: 'Transfer stablecoin ke alamat lain.',
			usedFor: 'membayar seseorang, atau memindahkan stablecoin ke bursa kripto atau dompet lain.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'send-eth': {
			title: 'Kirim ETH',
			verb: 'Kirim',
			asset: 'ETH',
			line: 'Transfer ETH biasa, tanpa kontrak.',
			usedFor: 'membayar seseorang dengan ETH, atau mengisi saldo dompet lain.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'approve-permit2': {
			title: 'Beri izin USDT untuk Uniswap',
			verb: 'Beri izin',
			asset: 'USDT',
			line: 'Mengizinkan kontrak Permit2 milik Uniswap memindahkan USDT Anda di kemudian hari.',
			usedFor:
				'memberi izin satu kali untuk sebuah token, sebelum swap pertama token itu di Uniswap dan aplikasi sejenis.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswap-swap': {
			title: 'Swap di Uniswap',
			verb: 'Swap',
			asset: 'USDC → USDT',
			line: 'Swap antara dua stablecoin di Uniswap.',
			usedFor: 'menukar satu token dengan token lain pada harga pasar.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'lido-stake': {
			title: 'Staking ETH di Lido',
			verb: 'Staking',
			asset: 'ETH → stETH',
			line: 'Menyerahkan ETH ke Lido dan menerima stETH sebagai gantinya.',
			usedFor:
				'melakukan staking ETH di Lido, dan menerima stETH yang mewakili ETH yang dipakai untuk staking. Elume tidak memiliki model sendiri untuk panggilan ini: kartu mengambil judulnya dari file deskriptor ERC-7730 yang diterbitkan Lido DAO, menyebutkan sumber itu, dan menampilkan simulasinya di samping.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'aave-borrow': {
			title: 'Pinjam USDT di Aave',
			verb: 'Pinjam',
			asset: 'USDT',
			line: 'Meminjam USDT dari Aave dan mencatat utang Anda.',
			usedFor:
				'meminjam token dengan agunan aset yang disetor di Aave. Elume tidak memiliki model sendiri untuk panggilan ini: kartu mengambil judulnya dari file deskriptor ERC-7730 yang diterbitkan Aave DAO, menyebutkan sumber itu, dan menampilkan simulasinya di samping.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'okx-swap-fails': {
			title: 'Swap yang akan gagal (router OKX)',
			verb: 'Swap',
			asset: 'token',
			line: 'Hasilnya akan kurang dari jumlah minimum yang Anda tetapkan, jadi seluruh panggilan gagal (revert).',
			usedFor:
				'menukar satu token dengan token lain lewat kontrak swap. Simulasi menunjukkan mengapa panggilannya gagal: eksekusi menerima kurang dari jumlah minimum yang diminta panggilan itu.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'utb-swap-fails': {
			title: 'Swap yang akan gagal (kontrak UTB)',
			verb: 'Swap',
			asset: 'token',
			line: 'Salah satu panggilan tokennya gagal, jadi seluruh panggilan gagal (revert).',
			usedFor:
				'menukar satu token dengan token lain lewat kontrak swap. Eksekusi gagal pada sebuah transfer token, yang pesan kesalahannya dikutip kartu, dan Elume tidak menentukan mengapa transfer itu gagal.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'permit2-signature': {
			title: 'Izin bertanda tangan untuk Uniswap',
			verb: 'Tanda tangani permit',
			asset: 'sebuah token',
			line: 'Tanda tangan off-chain yang diminta Uniswap sebelum swap.',
			usedFor:
				'mengizinkan Uniswap memindahkan sebuah token untuk swap ini tanpa transaksi pemberian izin terpisah.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswapx-order': {
			title: 'Order UniswapX',
			verb: 'Tanda tangani order',
			asset: 'USDT → WETH',
			line: 'Order bertanda tangan yang diselesaikan pihak lain untuk Anda.',
			usedFor:
				'melakukan swap tanpa membayar sendiri biaya jaringannya: pihak lain bersaing untuk mengeksekusi order itu.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-multisend': {
			title: 'Pembayaran massal dari Safe',
			verb: 'Transaksi Safe',
			asset: 'ETH',
			line: 'Tanda tangan salah satu pemilik pada kumpulan pembayaran dari akun Safe bersama.',
			usedFor:
				'membayar beberapa orang sekaligus dari akun bersama, seperti yang dilakukan tim dan DAO.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		siwe: {
			title: 'Masuk dengan Ethereum',
			verb: 'Masuk',
			asset: 'sebuah situs web',
			line: 'Pesan untuk masuk: tanpa transaksi, tanpa token.',
			usedFor: 'masuk ke situs web dengan dompet Anda, bukan dengan kata sandi.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-revoke': {
			title: 'Cabut izin token',
			verb: 'Cabut izin',
			asset: 'LBTC',
			line: 'Sebuah Safe mengembalikan batas izin sebuah aplikasi atas suatu token menjadi nol.',
			usedFor:
				'mencabut izin sebuah aplikasi untuk memindahkan token Anda, setelah Anda tidak memakainya lagi.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		userop: {
			title: 'Pembayaran dari akun cerdas',
			verb: 'Kirim',
			asset: 'USDC',
			line: 'Pembayaran USDC dari dompet akun cerdas.',
			usedFor:
				'mengirim dari dompet akun cerdas (passkey, gas yang disponsori): dompet seperti itu mengirim operasi ini, bukan transaksi.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		}
	}
};
