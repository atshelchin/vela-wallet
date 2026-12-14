/**
 * Kata-kata untuk pihak-pihak di langkah ①, tampilan panggilan, dan digest di langkah ⑤, dalam
 * Bahasa Indonesia (templat; `party-words.ts` memilih setiap kalimat dengan kode yang sama untuk
 * setiap lokal). `listName` dan `answered` tetap kode (nama protokol dari name.id.ts lewat `displayName`). Penanda dari GoPlus adalah
 * kata-kata GoPlus (“Menurut GoPlus: …”), bukan penilaian Elume. File milik penulis lokal id.
 */
import { readable } from '#lib/format/amount.ts';
import { answeredDay } from './party-day.ts';
import type { PartyText } from './party-words.ts';

export const PARTY_ID = {
	tag: {
		ListedProtocol: 'tabel Elume menyebutnya {name}{hasCode|true: · {code}|false:}',
		OnBlockList: 'ada di daftar {list}',
		OnAllowList: 'disebut di daftar {list} sebagai {label}',
		OnTokenList: 'ada di daftar token {list}{sym|true: sebagai {symbol}|false:}',
		OnNoList:
			'{any|false:tidak ada di daftar mana pun|true:tidak ada di {n} daftar yang diperiksa: {lists}}',
		ProviderFlag: '{provider}{day}: {flag}',
		Contract: 'kontrak',
		NoCodeAtBlock: 'tidak ada kode pada blok ini',
		DelegatedAccount: 'akun yang didelegasikan (EIP-7702)',
		DeployedDaysBefore: 'dibuat {days} hari {pinned|true:sebelum blok ini|false:yang lalu}',
		SourceReproduced: 'kode sumber dihasilkan ulang di sini',
		SourceByChannel: 'kode sumber dari {channel}',
		SourceNotFound: 'kode sumber tidak ditemukan'
	},
	cardTag: {
		ListedProtocol: 'disebut di tabel Elume{hasCode|true: · {code}|false:}',
		OnAllowList: 'disebut di daftar {list}'
	},
	tagTitle: {
		OnBlockList: 'daftar blokir yang diterbitkan {publisher}: fakta tentang daftar itu',
		DeployedDaysBefore: 'sebelum blok {block}, tempat profilnya dibaca',
		OnNoList: 'tidak ada di daftar mana pun yang diaktifkan',
		ListedProtocol:
			'Tabel Elume mencatat alamat ini dengan nama ini di jaringan ini, dan pemeriksaan kode membandingkan kodenya dengan kode yang tercatat: ini menunjukkan kontrak mana ini, bukan apa yang akan dilakukannya dengan yang Anda tandatangani.',
		OnAllowList:
			'Daftar kontrak milik sendiri yang diterbitkan sebuah protokol: daftar ini menunjukkan kontrak mana ini, bukan apa yang akan dilakukannya dengan yang Anda tandatangani.'
	},
	code: {
		Matches: 'kodenya sesuai catatan',
		Differs: 'kodenya berbeda',
		NotRead: 'kodenya tidak dibaca',
		NoHashOnFile: 'tidak ada hash yang tercatat'
	},
	listName: (title) => title,
	listSep: ', ',
	flagRecorded: ' (dijawab saat direkam{dated|true:, {day}|false:})',
	flagAnswered: ' (dijawab {dated|true:pada {day}|false:hari ini})',
	atBlock: 'dibaca pada blok {block}',
	claimBy:
		'{by|GoPlus:menurut GoPlus ({hasHost|true:{host}, |false:}layanan sumber tertutup)|other:menurut Blockscout{hasHost|true: ({host})|false:}}',
	bytes: '{n} byte',
	days: '{d} hari {pinned|true:sebelum blok ini|false:yang lalu}',
	daysTitle: 'sebelum blok {block}',
	block: 'blok {n}',
	nonce: 'nonce {n}',
	txs: '{n}{more|true: atau lebih|false:} transaksi',
	list: {
		BlockList: 'ada di daftar {list} (diterbitkan {publisher})',
		AllowList: 'disebut di daftar {list}{hasLabel|true: sebagai {label}|false:}',
		TokenList: 'ada di daftar token {list}{hasLabel|true: sebagai {label}|false:}'
	},
	notLoaded: 'tidak dapat membaca {titles}',
	goplusCreated: 'membuat {n} kontrak yang ditandai berbahaya',
	from: {
		kind: {
			Descriptor: 'sebuah file deskriptor ERC-7730',
			TokenList: 'sebuah daftar token, dengan templat ERC-20',
			SelectorTemplate: 'templat ERC-20, menurut selector-nya',
			AbiReproduced: 'kode sumber yang dihasilkan ulang di sini{named|true: ({channel})|false:}',
			Reproduced: 'kode sumber yang dihasilkan ulang di sini{named|true: ({channel})|false:}',
			AbiByChannel:
				'ABI yang disediakan {named|true:{channel}|false:penyedia kode sumber}, tidak dikompilasi di sini',
			ChannelWord:
				'ABI yang disediakan {named|true:{channel}|false:penyedia kode sumber}, tidak dikompilasi di sini',
			ListedCode: 'ABI kontrak yang terdaftar di Elume',
			SignatureDatabase:
				'basis data signature publik yang cocok dengan selector-nya: tanpa nama parameter, dan fungsi lain bisa memakai selector yang sama'
		},
		none: 'tidak ada yang menamainya',
		via: '; lewat kontrak implementasi {via}'
	},
	answered: (a, intl, recorded) => {
		const d = answeredDay(a, intl, recorded);
		const when =
			d === 'recorded'
				? 'saat direkam'
				: recorded
					? `saat direkam (${d})`
					: d === 'today'
						? 'hari ini'
						: `pada ${d}`;
		return `dijawab ${when}, bukan pada blok ${readable(a.after, intl).full}`;
	},
	unlisted: '{n} token lain tidak ada di daftar mana pun',
	likeListed:
		'{kind|Same:simbolnya sama dengan {symbol} di daftar {list}, tetapi alamatnya lain|CaseDiffers:simbolnya hanya berbeda huruf besar-kecil dari {symbol} di daftar {list}, tetapi alamatnya lain|HiddenCharacters:simbolnya menjadi {symbol} di daftar {list} setelah karakter tak terlihat dihapus, tetapi alamatnya lain|LookAlike:simbolnya mirip {symbol} di daftar {list}, tetapi alamatnya lain|other:simbolnya serupa dengan {symbol} di daftar {list}, tetapi alamatnya lain}',
	disagree: '{list} mencantumkan {field} {listed}; tabel Elume mencatat {elume}',
	gapReasons: {
		NotAnsweredYet: 'belum dijawab',
		NoAnswer: 'penyedia layanan tidak menjawab',
		ErrorStatus: 'penyedia layanan mengembalikan status kesalahan',
		RpcNull: 'RPC tidak mengembalikan apa pun',
		NoRecord: 'penyedia layanan tidak memiliki catatan tentangnya',
		ChainNotCovered: 'jaringan ini di luar cakupan penyedia layanan',
		SwitchedOff: 'dinonaktifkan di pengaturan',
		SkippedForBudget: 'dilewati agar jumlah permintaan tetap sedikit',
		NotRead: 'tidak dibaca',
		IdentifiedByCodeHash: 'tidak ditanyakan (dikenali dari hash kodenya)',
		SignersOwnAccount: 'tidak ditanyakan (ini akun penanda tangan sendiri)'
	},
	gapReason: ': {reason}',
	proxyNames:
		'dinamai menurut kontrak implementasinya: {impl} · proksinya menyebut dirinya {proxy}',
	claimant: {
		Erc7730Descriptor: 'File deskriptor ERC-7730',
		Attestation: 'Pengesahan (ERC-8176)',
		SourceChannel: 'Penyedia kode sumber',
		TheToken: 'Token itu sendiri',
		ExplorerProfile: 'Profil block explorer',
		ElumeList: 'Daftar Elume',
		ChainDirectory: 'Direktori jaringan',
		CowApi: 'API CoW',
		ListPublisher: 'Penerbit daftar',
		GoPlus: 'GoPlus',
		ElumeInference: 'Tafsiran Elume',
		Other: 'Sumber lain'
	},
	profile: 'Profil alamat',
	deployerOf: 'Profil pembuat kontrak',
	label: {
		kind: 'Jenis',
		age: 'Dibuat',
		deployer: 'Pembuat kontrak',
		activity: 'Aktivitas',
		balance: 'Saldo',
		holdings: 'Aset yang dimiliki',
		name: 'Nama dari explorer',
		mark: 'Tanda dari explorer',
		goplus: 'GoPlus',
		lists: 'Daftar',
		differences: 'Kedua sumber mendefinisikannya secara berbeda'
	},
	word: {
		contract: 'kontrak',
		noCode: 'tidak ada kode (sebuah akun)',
		noCodeAtBlock: 'tidak ada kode pada blok itu',
		deployerSender: 'pembuat kontrak (pengirim transaksi pembuatan)',
		creatorInTx: 'pembuat (alamat yang menjalankan pembuatan kontrak di dalamnya)',
		deployerPerSourcify: 'Sourcify: pembuat kontrak (pengirim transaksi pembuatan)',
		creatorPerBlockscout: 'Blockscout: pembuat (alamat yang menjalankan pembuatan kontrak)',
		delegatedTo: 'didelegasikan kepada',
		goplusOff: 'dinonaktifkan di pengaturan',
		goplusPending: 'sedang ditanyakan…',
		goplusNoFlag:
			'jawabannya tidak berisi satu pun penanda (GoPlus hanya menandai yang ada dalam catatannya)',
		goplusNoData: 'tidak ada data di jaringan ini',
		onNoList: 'tidak ada di daftar mana pun yang diaktifkan',
		notOnLoaded: 'tidak ada di daftar mana pun yang dibaca',
		noListEnabled: 'tidak ada daftar yang diaktifkan',
		listsLoading: 'memuat daftar…',
		moreTokens: 'dan lainnya',
		atLeast: 'atau lebih'
	},
	noProfile: 'Tidak ada profil alamat',
	gap: 'tidak dapat ditentukan',
	firstSeen: 'transaksi pertama',
	why: 'alasan',
	copy: 'Salin',
	goplusSays: 'Menurut GoPlus: ',
	goplusFlag: {
		Cybercrime: 'terlibat kejahatan siber',
		MoneyLaundering: 'terlibat pencucian uang',
		FinancialCrime: 'terlibat kejahatan keuangan',
		DarkwebTransactions: 'memiliki transaksi dark web',
		PhishingActivities: 'terlibat phishing',
		StealingAttack: 'terlibat serangan pencurian',
		BlackmailActivities: 'terlibat pemerasan',
		Sanctioned: 'terkena sanksi',
		Mixer: 'sebuah mixer',
		FakeKyc: 'terlibat KYC palsu',
		FakeToken: 'terlibat token palsu',
		FakeStandardInterface: 'memalsukan antarmuka standar',
		HoneypotRelatedAddress: 'terkait honeypot (token yang bisa dibeli tetapi tidak bisa dijual)',
		MaliciousMiningActivities: 'terlibat penambangan jahat (malicious mining)',
		GasAbuse: 'menyalahgunakan gas',
		Reinit: 'terlibat inisialisasi ulang (reinit)',
		BlacklistDoubt: 'dicurigai berperilaku jahat'
	},
	views: {
		label: 'Tiga cara membaca calldata yang sama',
		key: { descriptor: 'Deskriptor', abi: 'ABI', raw: 'Mentah' },
		absent: {
			descriptor: 'tidak ada file deskriptor',
			abi: 'tidak ada ABI untuk mendekode',
			raw: 'tidak ada calldata'
		},
		noDescriptor: {
			NoneRegistered: 'tidak ada file deskriptor yang terdaftar untuknya',
			NoCodeAtAddress:
				'tidak ada kode di alamat ini pada jaringan ini: tidak ada file deskriptor yang berlaku'
		},
		provenance: 'Nama dari: ',
		registry: 'Registri ERC-7730',
		official: 'registri resmi',
		attested: 'sudah disahkan',
		unattested: 'belum disahkan',
		template: 'menurut templat selector',
		listed: 'menurut daftar token dari {by} dan templat ERC-20',
		selector: 'Selector',
		length: 'Panjang',
		hex: 'Data',
		digest: 'Calldata Digest',
		showAll: 'Tampilkan semua {n} byte'
	},
	compare: {
		title: 'Digest',
		term: {
			calldata: 'Calldata Digest (ERC-8213)',
			eip712: 'EIP-712 Digest',
			domain: 'Domain Hash',
			message: 'Message Hash',
			erc191: 'Digest tanda tangan (EIP-191)',
			userOpHash: 'userOpHash',
			authorization: 'Hash otorisasi EIP-7702'
		},
		hint: {
			calldata:
				'Dompet atau dompet perangkat keras yang mendukung ERC-8213 menampilkan digest calldata ini saat blind signing; nilainya harus sama persis',
			eip712:
				'Hash yang benar-benar ditandatangani; dompet yang menampilkan satu hash seharusnya menampilkan hash ini',
			domain:
				'Dompet perangkat keras yang melakukan blind signing data terstruktur menampilkannya sebagai “Domain hash”; nilainya harus sama',
			message:
				'Dompet perangkat keras yang melakukan blind signing data terstruktur menampilkannya sebagai “Message hash”; nilainya harus sama',
			erc191:
				'Hash yang benar-benar ditandatangani, dengan prefiks EIP-191; dompet yang menampilkan hash seharusnya menampilkan hash ini',
			userOpHash:
				'Hash yang dihitung EntryPoint untuk UserOperation ini; dompet atau bundler yang menampilkan userOpHash seharusnya menampilkan hash ini',
			authorization:
				'Hash yang benar-benar ditandatangani untuk otorisasi ini; dompet atau dompet perangkat keras yang menampilkan hash otorisasi seharusnya menampilkan hash ini'
		},
		call: 'panggilan {n}',
		notComputed: 'tidak dihitung',
		bytes: '{n} byte'
	},
	claimMark: 'klaim sendiri',
	claimTitle: 'simbol yang dinyatakan token itu sendiri (lewat symbol()), bukan dari daftar',
	listsLink: 'Daftar dan sumber'
} satisfies PartyText;
