/**
 * Bahasa Indonesia untuk antarmuka: kerangka halaman, halaman-halaman, akun, dokumentasi, dan pesan
 * kesalahan. Kuncinya persis sama dengan en.ts (`satisfies Messages`). Apa pun yang memuat angka,
 * bentuk jamak, atau nilai adalah fungsi, jadi komponen tidak pernah merangkai kata sendiri.
 * Sapaan: “Anda”; label dan tombol tanpa kata ganti. Bilangan tidak berubah bentuk (“3 poin”).
 */
import type { GistPart, TicketLine } from '../gist/parts.ts';
import type { Messages } from './en.ts';
import { signInUntil, type GistItem, type GistKind, type GistRole } from '../gist/types.ts';
import { dateFor, pluralFor } from './format.ts';

const p = pluralFor('id');
const d = dateFor('id');

type Template = (item: GistItem, w: TemplateWords) => TicketLine[];
interface TemplateWords {
	amount: (amount: NonNullable<GistItem['amount']>) => string;
	until: (until: NonNullable<GistItem['until']>) => string;
	/** The direction word before the other party ("to", "from", "at"). */
	role: (party: NonNullable<GistItem['party']>) => string;
	/** Before whose account it is, when not the signer's. */
	fromAccount: string;
	/** The hook an item comes from, by its phase. */
	hook: (phase: string) => string;
	/** Until when a signature can be submitted, when what it grants has no end of its own. */
	usable: (until: NonNullable<GistItem['until']>) => string;
}

type Leg = { amount: GistItem['amount']; asset: GistItem['asset'] };
/** An amount and its asset, the core's own values; qualifiers as words. */
const value = (leg: Leg, w: TemplateWords, lead: string[] = []): GistPart[] => {
	const a = leg.amount;
	return [
		...lead.map((text) => ({ t: 'word' as const, text })),
		...(a?.at_least && !lead.length ? [{ t: 'word' as const, text: 'paling sedikit' }] : []),
		...(a?.at_most && !lead.length ? [{ t: 'word' as const, text: 'paling banyak' }] : []),
		...(a?.increase ? [{ t: 'word' as const, text: '+' }] : []),
		...(a ? [{ t: 'amount' as const, amount: a, text: w.amount(a) }] : []),
		...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
		...(a?.raw && !a.unlimited ? [{ t: 'note' as const, text: 'unit mentah' }] : [])
	];
};
const action = (text: string): TicketLine => ({ line: 'action', parts: [{ t: 'verb', text }] });
const valueLine = (leg: Leg, w: TemplateWords, lead: string[] = []): TicketLine[] =>
	leg.amount || leg.asset ? [{ line: 'value', parts: value(leg, w, lead) }] : [];
const partyLine = (p: GistItem['party'], w: TemplateWords): TicketLine[] =>
	p ? [{ line: 'party', parts: [{ t: 'party', party: p, label: w.role(p) }] }] : [];
const untilLine = (i: GistItem, w: TemplateWords): TicketLine[] =>
	i.until
		? [{ line: 'until', parts: [{ t: 'until', until: i.until, text: w.until(i.until) }] }]
		: i.usable_until
			? [
					{
						line: 'until',
						parts: [{ t: 'until', until: i.usable_until, text: w.usable(i.usable_until) }]
					}
				]
			: [];
const accountLine = (i: GistItem, w: TemplateWords, label = w.fromAccount): TicketLine[] =>
	i.account ? [{ line: 'account', parts: [{ t: 'account', address: i.account, label }] }] : [];
const viaLine = (i: GistItem, w: TemplateWords): TicketLine[] =>
	i.via ? [{ line: 'via', parts: [{ t: 'note', text: w.hook(i.via.phase) }] }] : [];
/** `sign`: a balance change reads as one ("− 1 ETH", "+ 207.48 USDC"). */
const simple =
	(verb: string, sign?: '−' | '+'): Template =>
	(i, w) => [
		...viaLine(i, w),
		action(verb),
		...valueLine(i, w, sign ? [sign] : []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	];

/** One leg as a label–value row: the amount and asset, with no lead word (the label says it). */
const rowLine = (label: string, leg: Leg, w: TemplateWords, star = false): TicketLine[] =>
	leg.amount || leg.asset
		? [
				{
					line: 'row',
					label,
					parts: [
						...(leg.amount?.increase ? [{ t: 'word' as const, text: '+' }] : []),
						...(leg.amount
							? [{ t: 'amount' as const, amount: leg.amount, text: w.amount(leg.amount) }]
							: []),
						...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
						...(star ? [{ t: 'note' as const, text: '*' }] : []),
						...(leg.amount?.raw && !leg.amount.unlimited && !star
							? [{ t: 'note' as const, text: 'unit mentah' }]
							: [])
					]
				}
			]
		: [];

/** A swap's bound (least return, quote) as a row; `*` when its unit is assumed. */
const boundRow = (i: GistItem, bound: GistItem['counter_min'], label: string, w: TemplateWords) =>
	bound
		? rowLine(
				label,
				{
					amount: bound.amount,
					asset: bound.amount.raw && !bound.unit_assumed ? null : (i.counter?.asset ?? null)
				},
				w,
				bound.unit_assumed
			)
		: [];

const templates: Record<GistKind, Template> = {
	Send: simple('Kirim', '−'),
	Receive: simple('Terima', '+'),
	Allow: simple('Beri izin'),
	AllowOnce: simple('Beri izin sekali pakai'),
	AllowAll: simple('Beri izin atas semua'),
	Revoke: simple('Cabut izin'),
	Order: (i, w) => [
		action('Order'),
		...rowLine(i.amount?.at_most ? 'Memberikan paling banyak' : 'Memberikan', i, w),
		...(i.counter
			? rowLine(
					`${i.counter_for_all ? 'Total didapat' : 'Mendapatkan'}${i.counter.amount?.at_least ? ' paling sedikit' : ''}`,
					i.counter,
					w
				)
			: []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	],
	Delegate: simple('Serahkan kendali akun'),
	Control: (i, w) => [
		...viaLine(i, w),
		action('Serahkan kendali'),
		...accountLine(i, w, 'atas'),
		...partyLine(i.party, w),
		...untilLine(i, w)
	],
	Execute: simple('Jalankan'),
	Deploy: simple('Buat kontrak'),
	SignMessage: simple('Tanda tangani pesan'),
	SignIn: (i, w) => simple('Masuk')(signInUntil(i), w),
	Call: simple('Panggil'),
	NoMovement: simple('Tidak ada yang berpindah'),
	Hook: simple('Jalankan panggilan'),
	Swap: (i, w) => [
		...viaLine(i, w),
		action('Swap'),
		...rowLine('Bayar', i, w),
		...(i.counter ? rowLine('Dapat', i.counter, w) : []),
		...(i.counter && i.counter.amount?.simulated !== false
			? [
					{
						line: 'caption' as const,
						parts: [{ t: 'note' as const, text: 'menurut simulasi pada kondisi saat ini' }]
					}
				]
			: []),
		...boundRow(i, i.counter_min, 'Paling sedikit', w),
		...boundRow(i, i.counter_quoted, 'Jumlah kuotasi', w),
		...(i.counter_min?.unit_assumed || i.counter_quoted?.unit_assumed
			? [
					{
						line: 'caption' as const,
						parts: [
							{
								t: 'note' as const,
								text: `* dengan asumsi nilainya dalam satuan ${i.counter?.asset?.symbol ?? ''}`
							}
						]
					}
				]
			: []),
		...partyLine(i.party, w),
		...untilLine(i, w)
	]
};

/** Kata arah sebelum pihak lain. */
const roles: Record<GistRole, string> = {
	Recipient: 'kepada',
	Sender: 'dari',
	Spender: 'kepada',
	Operator: 'kepada',
	Delegate: 'kepada',
	Verifier: 'di',
	Target: 'di',
	Site: 'di',
	Controller: 'kepada',
	Via: 'lewat'
};

export const id: Messages = {
	meta: {
		/** Ditampilkan pada blok teks bahasa Inggris milik core di lokal lain. */
		originalShort: 'Asli',
		original: 'Teks asli (bahasa Inggris)',
		language: 'Bahasa',
		offer: 'Baca halaman ini dalam bahasa Indonesia',
		offerDismiss: 'Tidak, terima kasih'
	},
	common: {
		copy: (what: string) => `Salin ${what}`,
		copied: (what: string) => `${what} disalin`,
		copyFailed: 'Tidak dapat menyalin: browser menolak akses ke clipboard',
		value: 'nilai',
		address: 'alamat',
		token: 'token',
		account: 'akun',
		callData: 'data panggilan',
		hookTarget: 'tujuan hook',
		slot: 'slot',
		code: 'kode',
		link: 'Tautan',
		none: 'Tidak ada.',
		enlargeIcon: 'Perbesar ikon',
		close: 'Tutup',
		whole: 'semua',
		less: 'lebih sedikit',
		escapes: 'karakter tak terlihat ditampilkan sebagai kode escape',
		blankLines: (n: number) => `[${n} baris kosong diciutkan]`,
		blankSpaces: (n: number) => `[${n} spasi diciutkan]`,
		foldedAttempts: 'tidak satu pun node yang ditanya berhasil menjalankannya',
		foldedDetail: 'detail teknis',
		you: 'Anda'
	},
	nav: {
		skip: 'Lewati ke konten',
		home: 'Elume, beranda',
		main: 'Utama',
		inspect: 'Periksa',
		docs: 'Developer',
		account: 'Akun',
		accountOf: 'Akun:',
		theme: (which: 'system' | 'light' | 'dark') =>
			`Tema: ${{ system: 'sistem', light: 'terang', dark: 'gelap' }[which]}. Ganti tema`,
		footer: 'Kaki halaman',
		principle: 'Jelaskan apa yang Anda tanda tangani. Tunjukkan apa dampaknya.'
	},
	basis: {
		tag: {
			Verified: 'terverifikasi',
			Rpc: 'RPC, belum terbukti',
			Claim: 'klaim',
			Simulated: 'simulasi',
			Inference: 'tafsiran',
			Inconclusive: 'tidak dapat disimpulkan'
		},
		short: {
			Inconclusive: 'tak dapat disimpulkan'
		},
		meaning: {
			Verified:
				'Dihitung atau diperiksa di sini, dari permintaan itu sendiri atau dari data yang sudah diperiksa (hash, dekode, kompilasi).',
			Rpc: 'Jawaban sebuah node tentang blockchain. Belum terbukti: node bisa keliru atau berbohong.',
			Claim:
				'Pernyataan pihak ketiga: penyedia kode sumber, registri file deskriptor, event milik token itu sendiri. Diterima sebagaimana dinyatakan pihak itu.',
			Simulated:
				'Teramati dengan menjalankan permintaan ini di revm pada kondisi blok yang disebutkan. Ini hasil pada kondisi itu, bukan janji.',
			Inference:
				'Bacaan Elume, berdasarkan bentuk, selector, atau kebiasaan umum. Sifatnya tidak pasti dan selalu ditandai sebagai tafsiran.',
			Inconclusive:
				'Tidak dapat ditentukan di sini, beserta alasannya. Tidak pernah sama dengan “tidak ada”.'
		}
	},
	kind: {
		Transaction: 'Transaksi',
		'Batch of calls (EIP-5792)': 'Kumpulan panggilan',
		'Typed data (EIP-712)': 'Data terstruktur',
		'Message (personal_sign)': 'Pesan',
		'Raw signature (eth_sign)': 'Tanda tangan mentah',
		'ERC-4337 user operation': 'UserOperation',
		'EIP-7702 authorization': 'Otorisasi EIP-7702'
	} as Record<string, string>,
	chain: (id: string) => `jaringan dengan ID ${id}`,
	gist: {
		templates,
		roles,
		count: (n: number) => `×${p.number(n)}`,
		unlimited: 'Tanpa batas jumlah',
		never: 'Tidak pernah kedaluwarsa',
		usable: (when: string) => `dapat dipakai sampai ${when}`,
		until: (when: string) => `sampai ${when}`,
		native: 'koin bawaan',
		fromAccount: 'dari akun',
		hook: (phase: string): string =>
			phase === 'pre'
				? 'Lewat hook, sebelum perdagangan'
				: phase === 'post'
					? 'Lewat hook, sesudah perdagangan'
					: 'Lewat hook'
	},
	ticket: {
		notReduced: 'Elume tidak dapat meringkas ini menjadi satu tindakan sederhana',
		editRequest: 'Ubah permintaan',
		copyAddress: (address: string) => `Salin alamat ${address}`
	},
	amount: {
		what: 'jumlah',
		copy: (value: string) => `Salin ${value}`
	},
	identity: {
		KnownProtocol: 'Alamat yang tercantum dengan nama ini di daftar Elume',
		ContractName: 'Nama kontrak itu sendiri, dari kode sumbernya yang terverifikasi',
		Ens: 'Nama ENS yang mengarah ke alamat ini',
		SelfDeclared:
			'Nama yang diberikan alamat itu untuk dirinya sendiri: siapa pun bisa memakai nama apa pun',
		ExplorerName: 'Nama dari block explorer: klaim explorer itu, tidak diperiksa di sini',
		unnamed: 'tanpa nama'
	},
	details: {
		compare: 'Cocokkan dengan dompet Anda',
		compareLede:
			'Layar konfirmasi dompet seharusnya menampilkan nilai-nilai ini persis sama. Sebuah halaman bisa menunjukkan satu permintaan kepada Elume dan permintaan lain kepada dompet: nilai yang berbeda akan memperlihatkannya.',
		compareTechnical:
			'Jika dompet juga menampilkan field teknis (tampilan lanjutan seperti advanced details di MetaMask atau View Raw di Rabby, atau layar dompet perangkat keras), field itu juga harus sama:',
		compareKey: {
			network: 'Jaringan',
			from: 'Penanda tangan',
			to: 'Ke',
			value: 'Nilai',
			calldata: 'Data panggilan',
			selector: 'Selector fungsi',
			verifying: 'Kontrak verifikasi',
			domain: 'Nama domain',
			primaryType: 'Tipe utama',
			separator: 'Domain separator',
			messageHash: 'Hash pesan',
			digest: 'Digest tanda tangan',
			digestPrefixed: 'Digest, jika dompet menambahkan prefiks pesan',
			digestRaw: 'Digest, jika dompet menandatangani byte apa adanya',
			entryPoint: 'EntryPoint',
			nonce: 'Nonce',
			data: 'Data yang ditandatangani',
			callTo: 'Ke',
			callValue: 'Nilai'
		},
		compareCall: (n: number) => `Panggilan ${n}`,
		compareUpgrade:
			'Jika dompet menyatakan akan mengubah akun Anda menjadi akun cerdas, itu cara dompet menjalankan kumpulan panggilan ini: perubahan terpisah pada akun Anda, bukan bagian dari permintaan ini.',
		notSet: 'tidak diisi'
	},
	report: {
		stale:
			'Permintaan atau pengaturan berubah setelah hasil ini dibuat. Periksa lagi untuk memperbaruinya.',
		classification: 'Klasifikasi',
		classificationPrefix: 'Klasifikasi: ',
		copyLink: 'Salin tautan',
		linkCopied: 'Tautan disalin',
		atBlock: (n: string) => `Disimulasikan pada blok historis ${p.number(Number(n))}`,
		atTx: (hash: string) =>
			`Disimulasikan tepat sebelum transaksi ${hash.length > 14 ? `${hash.slice(0, 8)}…${hash.slice(-4)}` : hash}`,
		atClear: 'Hapus blok historis dan jalankan lagi pada kondisi terbaru',
		sections: 'Bagian laporan',
		part: {
			signing: 'Apa yang Anda tanda tangani',
			sent: 'Apa yang dikirim',
			now: 'Apa yang dilakukannya sekarang',
			later: 'Apa yang dimungkinkannya bagi pihak lain nanti',
			unknown: 'Apa yang masih belum diketahui',
			evidence: 'Bukti'
		},
		nextShare: (n: number) => `${p.number(n)} berikutnya:`,
		stillChecking: (sections: string[]) =>
			`Masih diperiksa: ${sections.join(' · ')}. Setiap bagian terisi begitu jawabannya tiba.`,
		factsFromRequest: 'Fakta yang dibaca dari permintaan',
		whatIsSigned: 'Apa yang ditandatangani',
		notComputed: 'Tidak dihitung (lihat di bawah).',
		descriptorSays: 'Menurut file deskriptor ERC-7730',
		noRendering: 'Tidak ada tampilan.',
		seeWhy: 'Lihat alasannya di bagian bukti',
		inferences: 'Tafsiran (belum pasti)',
		effects: 'Dampak (apa yang dilakukan permintaan ini)',
		simulation: 'Simulasi',
		nowEmpty:
			'Laporan ini tidak mencantumkan dampak apa pun dan tidak memiliki simulasi untuk permintaan ini. Ini tidak berarti permintaan ini tidak melakukan apa-apa: lihat apa yang masih belum diketahui.',
		permissions: 'Izin yang diberikan',
		noneInterpreted: 'Tidak ada yang ditafsirkan: lihat apa yang tidak dapat ditentukan di bawah.',
		chainShows: 'Apa yang ditunjukkan blockchain tentang tanda tangan ini',
		hooks: 'Hook yang disebutkan dalam app data order ini',
		hookBefore: 'Sebelum perdagangan:',
		hookAfter: 'Sesudah perdagangan:',
		hookLine: (gas: string) => `Batas gas ${gas}; data panggilan`,
		hookFrom: (dapp: string) => `; dari ${dapp}`,
		risks: 'Potensi risiko',
		noRisks: 'Belum ada yang ditemukan pada tahap ini. Ini tidak berarti permintaan ini aman.',
		noRisksYet: (notFinished: string[], notChecked: string[]) =>
			[
				'Sejauh ini belum ada potensi risiko yang tercantum.',
				notFinished.length ? `Belum selesai: ${notFinished.join('; ')}.` : '',
				notChecked.length ? `Tidak diperiksa: ${notChecked.join('; ')}.` : '',
				'Ini tidak berarti permintaan ini aman.'
			]
				.filter(Boolean)
				.join(' '),
		unknownLede:
			'Semua hal yang tidak dapat dipastikan laporan ini, dikumpulkan dari setiap bagian. Setiap butir juga tetap berada di tempatnya di bagian bukti.',
		notFinished: 'Belum selesai',
		notCheckedHeading: 'Tidak diperiksa',
		undetermined: 'Tidak dapat ditentukan, tidak dapat disimpulkan, atau tidak dianalisis',
		nothingUnknown:
			'Tidak ada bagian laporan ini yang menandai sesuatu sebagai tidak dapat ditentukan atau tidak dapat disimpulkan. Ini tidak berarti semuanya sudah diketahui: baca cakupannya.',
		evidenceLede:
			'Setiap bagian laporan ditampilkan lengkap di sini, seperti yang dihasilkan mesin Elume. Setiap pernyataan di atas berasal dari salah satu bagian ini.',
		expandAll: 'Buka semua',
		collapseAll: 'Tutup semua',
		request: 'Permintaan',
		requestMeta: (facts: number, risks: number, effects: number, inferences: number) =>
			[
				p.count(facts, { other: 'fakta' }),
				risks > 0 ? p.count(risks, { other: 'potensi risiko' }) : '',
				effects > 0 ? p.count(effects, { other: 'dampak' }) : '',
				p.count(inferences, { other: 'tafsiran' })
			]
				.filter(Boolean)
				.join(' · '),
		showInEvidence: 'Tampilkan di bagian bukti: ',
		notRun: {
			noChainChecked: 'Tidak diperiksa: permintaan ini tidak menyebut jaringan.',
			noChainRendered: 'Tidak ditampilkan: permintaan ini tidak menyebut jaringan.',
			noChainSimulated: 'Tidak disimulasikan: permintaan ini tidak menyebut jaringan.',
			noChainRead: 'Tidak dibaca: permintaan ini tidak menyebut jaringan.',
			skippedSimulation: (why: string) => `Tidak disimulasikan: ${why}.`,
			skippedChain: (why: string) => `Tidak dibaca: ${why}.`,
			hint: 'Masukkan ID jaringan di atas, lalu periksa lagi.',
			hintEmbed: 'Sertakan ID jaringan bersama permintaan.'
		},
		panel: {
			signature: 'Apa yang diizinkan tanda tangan ini',
			simulation: 'Simulasi',
			chain: 'Dibaca dari blockchain',
			appData: 'App data order ini',
			readable: (title: string) => `ERC-7730 · ${title}`
		}
	},
	findings: {
		risks: 'Potensi risiko',
		noRisks: 'Belum ada yang ditemukan pada tahap ini. Ini tidak berarti permintaan ini aman.',
		effects: 'Dampak (apa yang dilakukan permintaan ini)',
		inferences: 'Tafsiran (belum pasti)',
		factsContract: 'Fakta yang dipastikan untuk kontrak ini',
		factsDescriptor: 'Fakta tentang file deskriptor',
		contractMeta: (facts: number, risks: number, inferences: number) =>
			[
				p.count(facts, { other: 'fakta' }),
				risks > 0 ? p.count(risks, { other: 'potensi risiko' }) : '',
				inferences > 0 ? p.count(inferences, { other: 'tafsiran' }) : ''
			].filter(Boolean),
		notCheckedContract:
			'Tidak diperiksa: permintaan ini tidak menyebut jaringan. Masukkan ID jaringan di atas, lalu periksa lagi.',
		notRenderedReadable:
			'Tidak ditampilkan: permintaan ini tidak menyebut jaringan. Masukkan ID jaringan di atas, lalu periksa lagi.',
		readableMeta: (intent: string) => `“${intent}” · keterangan file deskriptor`,
		noRendering: 'Tidak ada tampilan'
	},
	signature: {
		meta: (grants: number, chain: boolean, appData: boolean, unknowns: boolean) =>
			[
				'Apa yang ditandatangani',
				grants > 0 ? p.count(grants, { other: 'izin' }) : '',
				chain ? 'dibaca dari blockchain' : '',
				appData ? 'app data order ini' : '',
				unknowns ? 'yang tidak dapat ditentukan' : ''
			].filter(Boolean),
		signed: 'Apa yang ditandatangani',
		notComputed: 'Tidak dihitung (lihat di bawah).',
		grants: 'Izin yang diberikan',
		noneInterpreted: 'Tidak ada yang ditafsirkan: lihat apa yang tidak dapat ditentukan di bawah.',
		risks: 'Potensi risiko (dibaca dari pesan)',
		noRisks: 'Tidak ada yang ditemukan dalam pesan ini. Ini tidak berarti menandatanganinya aman.',
		chain: 'Dibaca dari blockchain (belum terbukti)',
		notRead: (why: string) => `Tidak dibaca: ${why}.`,
		chainFindings: 'Apa yang ditunjukkan blockchain tentang tanda tangan ini',
		nothingStops: 'Tidak ada yang mencegah tanda tangan ini dipakai.',
		appData: 'App data order ini (dokumen yang dirujuk hash appData yang ditandatangani)',
		askedOutside: 'Ditanyakan ke layanan luar',
		before: 'Sebelum perdagangan',
		after: 'Sesudah perdagangan',
		appRisks: 'Potensi risiko (dibaca dari app data)',
		undetermined: 'Tidak dapat ditentukan',
		effects:
			'Dampak panggilan yang disetujui (apa yang dilakukannya; tidak dengan sendirinya berarti risiko)',
		unknowns: 'Yang tidak dapat ditentukan di sini',
		nothingListed: 'Tidak ada yang tercantum.'
	},
	simulation: {
		notSimulated: 'Tidak disimulasikan',
		notSimulatedNoChain: 'Tidak disimulasikan: tidak ada jaringan',
		skipped: (why: string) => `Tidak disimulasikan: ${why}.`,
		noChain:
			'Tidak disimulasikan: permintaan ini tidak menyebut jaringan. Masukkan ID jaringan di atas, lalu periksa lagi.',
		meta: (observed: number, movements: number, storage: number, created: number) =>
			[
				'Cara dijalankan',
				p.count(observed, { other: 'perubahan saldo' }),
				p.count(movements, { other: 'event token' }),
				storage > 0 ? p.count(storage, { other: 'perubahan storage' }) : '',
				created > 0 ? p.count(created, { other: 'kontrak dibuat' }) : ''
			]
				.filter(Boolean)
				.join(' · '),
		howItRan: 'Cara dijalankan',
		problems: 'Masalah yang teramati',
		noProblems: 'Tidak ada yang teramati dalam eksekusi ini.',
		observed: 'Perubahan saldo (teramati pada kondisi hasil simulasi)',
		noObserved: 'Tidak ada perubahan saldo yang teramati.',
		movements: 'Perpindahan token (menurut laporan event token itu sendiri)',
		noMovements: 'Tidak ada event token standar.',
		storage: 'Perubahan storage (pada kondisi hasil simulasi)',
		created: 'Kontrak yang dibuat (seperti yang terjadi dalam simulasi)',
		heuristics: 'Heuristik (pola yang layak diperhatikan, bukan temuan)',
		noHeuristics: 'Tidak ada pola yang cocok. Ini tidak berarti permintaan ini aman.',
		unsupported: 'Tidak disimulasikan, atau hanya diperkirakan',
		noUnsupported: 'Tidak ada, selain batasan yang disebutkan di bawah.',
		inferences: 'Asumsi, dan apa yang tidak dapat dijanjikan simulasi',
		col: {
			account: 'Akun',
			asset: 'Aset',
			change: 'Perubahan',
			readFrom: 'Dibaca dari',
			event: 'Event',
			from: 'Dari',
			to: 'Ke',
			amount: 'Jumlah',
			slot: 'Slot',
			before: 'Sebelum',
			after: 'Sesudah',
			holds: 'Isinya',
			address: 'Alamat',
			how: 'Cara',
			result: 'Hasil'
		},
		you: '(Anda)',
		notKnown: 'tidak diketahui',
		notDerived: 'tidak diturunkan',
		token: 'token',
		from: 'dari',
		to: 'ke',
		more: 'Perubahan storage dan kontrak yang dibuat ada di bagian bukti simulasi'
	},
	args: {
		standing: {
			Reproduced: {
				label: 'Argumen, didekode dengan ABI yang dihasilkan ulang',
				note: 'Byte-nya dibaca menurut tipe milik kontrak itu sendiri. Apa yang dilakukan panggilan ini ditentukan kodenya.'
			},
			Channel: {
				label: 'Argumen, didekode dengan ABI dari penyedia kode sumber (tidak dihasilkan ulang)',
				note: 'Tipe dan namanya adalah klaim penyedia tersebut.'
			},
			Database: {
				label: 'Argumen, jika fungsinya memang sesuai signature dari basis data ini',
				note: 'Dari 4byte, tanpa nama: selector ini mungkin milik signature lain.'
			},
			ListedCode: {
				label: 'Argumen, didekode dengan antarmuka protokol yang dicatat Elume di alamat ini',
				note: 'Kode di sini sama dengan kode yang tercatat untuk protokol itu, jadi antarmukanya berlaku.'
			}
		},
		none: 'Tidak ada argumen.',
		name: 'Nama',
		type: 'Tipe',
		value: 'Nilai'
	},
	rendering: {
		standing: {
			Attested: {
				label: 'Keterangan file deskriptor, disahkan oleh auditor yang Anda percayai',
				note: 'Pengesahan ini menyangkut file deskriptornya, bukan permintaan ini atau hasilnya.'
			},
			Unattested: {
				label:
					'Pratinjau: keterangan file deskriptor, belum disahkan oleh auditor yang Anda percayai',
				note: 'Siapa pun bisa mengajukan file deskriptor ke registri. Bacalah sebagai klaim.'
			},
			Template: {
				label: 'Tafsiran: templat ERC-20 milik Elume, dipilih berdasarkan selector fungsi',
				note: 'Belum dipastikan bahwa kontrak ini berperilaku seperti token standar.'
			}
		}
	},
	form: {
		request: 'Transaksi, permintaan tanda tangan, atau otorisasi EIP-7702 yang disalin dari dompet',
		placeholder:
			'Tempel apa yang diminta dompet untuk Anda tanda tangani (transaksi, permintaan tanda tangan, otorisasi EIP-7702), hash transaksi, atau tautan block explorer',
		local:
			'Tanpa koneksi dompet, tanpa kunci. Periksa mengirim alamat dan panggilan dalam permintaan ke layanan yang tercantum',
		examplesLink: 'Lihat contoh →',
		/**
		 * Cara menyalin permintaan dari dompet. Label tombol dan menu dompet dikutip dalam bahasa
		 * Inggris, seperti di kode sumber setiap dompet (diperiksa 21 Nov 2026); tampilan dompet
		 * berbahasa Indonesia bisa memakai label lain.
		 */
		guide: {
			ask: 'Cara menyalin permintaan dari dompet?',
			sent: 'Sudah terkirim? Tempel hash transaksinya, atau halamannya di block explorer (Etherscan, Blockscout, OKLink…): Elume membacanya dari blockchain dan menjelaskannya pada kondisi tepat sebelum transaksi itu masuk blok, atau seolah-olah dikirim sekarang.',
			hide: 'Sembunyikan',
			pick: 'Dompet Anda',
			transaction: 'Transaksi',
			signature: 'Tanda tangan',
			missing: 'Tidak ikut tersalin:',
			wallets: {
				metamask: {
					name: 'MetaMask',
					tx: [
						'Klik ikon slider di kanan atas (“Show advanced details”); pengaturan ini tetap aktif untuk konfirmasi berikutnya.',
						'Gulir ke bagian “Data”.',
						'Klik ikon salin di baris “Data”: seluruh calldata tersalin (untuk panggilan yang tidak dapat didekode MetaMask, calldata ditampilkan di bawah “Hex”). Tempel di sini.',
						'Alamat tujuannya: di bawah “Interacting with”, klik alamatnya, lalu “Copy address to clipboard”.'
					],
					sig: [
						'Klik ikon salin di baris “Message” (tetap tampil meskipun bagian itu diciutkan).',
						'Data terstruktur: seluruh objek EIP-712 tersalin (domain, types, primaryType, message). Tempel di sini.',
						'Pesan biasa (personal_sign): yang tersalin adalah teks hasil dekode, dengan karakter tak terlihat ditulis sebagai \\uXXXX, jadi tidak selalu byte yang persis sama. “Sign-in request” menyalin field hasil uraiannya (JSON), bukan teks aslinya.'
					],
					missing:
						'Salinan transaksi hanya berisi calldata-nya. Alamat tujuan dan jaringannya tidak ikut tersalin: Elume menanyakan alamatnya (langkah 4 menyalinnya), lalu jaringannya. Jumlah koin bawaan yang ikut dikirim juga tidak ikut tersalin, dan tidak ada field untuk itu di sini: baca dari layar dompet. Transaksi kumpulan panggilan (EIP-7702) tidak memiliki “Data” di tingkat atas: setiap panggilan memiliki “Data” sendiri.'
				},
				metamaskMobile: {
					name: 'MetaMask Mobile',
					tx: [
						'Ketuk baris “Advanced details”.',
						'Di lembar “Advanced details”, ketuk ikon salin di baris “Data”. Tempel di sini.'
					],
					sig: [
						'Ketuk baris “Message”.',
						'Ketuk ikon salin di bagian atas lembar “Message”: data terstruktur tersalin persis seperti yang dikirim situs. Tempel di sini.'
					],
					missing:
						'Salinan transaksi hanya berisi calldata-nya: Elume menanyakan alamat tujuan dan jaringannya; jumlah koin bawaan yang ikut dikirim tidak ikut tersalin, dan tidak ada field untuk itu di sini. Transaksi EIP-7702 tidak memiliki baris “Data”; kumpulan panggilan menampilkan “Data” untuk setiap panggilan.'
				},
				rabby: {
					name: 'Rabby',
					tx: [
						'Klik “View Raw >” di kanan atas kartu aksi.',
						'Tab DATA berisi seluruh transaksi (chainId, from, to, value, data, serta nonce dan gas yang ditetapkan Rabby); HEX hanya berisi calldata.',
						'Tidak ada tombol salin di popup: pilih teks DATA, salin, lalu tempel di sini.'
					],
					sig: [
						'Data terstruktur: klik ikon salin di samping judul “Sign Typed Data”; yang tersalin persis seperti yang dikirim situs.',
						'Teks: ikon salin di samping “Sign Text” menyalin teks hasil dekode; “View Raw >” → DATA menampilkan parameter mentahnya (biasanya hex).',
						'Tempel di sini.'
					],
					missing:
						'DATA memuat semuanya (nonce dan gas-nya ditetapkan Rabby). HEX hanya berisi calldata: Elume lalu menanyakan alamat tujuan dan jaringannya, dan jumlah koin bawaan yang ikut dikirim tidak ikut tersalin.'
				},
				rabbyMobile: {
					name: 'Rabby Mobile',
					tx: [
						'Ketuk “View Raw”.',
						'Ketuk ikon salin di DATA (seluruh transaksi; HEX hanya berisi calldata), lalu tempel di sini.'
					],
					sig: [
						'Permintaannya berjudul “Sign Typed Data” atau “Sign Text”.',
						'Ketuk “View Raw”, lalu ikon salin di DATA, dan tempel di sini.'
					],
					missing:
						'DATA memuat semuanya (nonce dan gas-nya ditetapkan Rabby). HEX hanya berisi calldata: Elume lalu menanyakan alamat tujuan dan jaringannya, dan jumlah koin bawaan yang ikut dikirim tidak ikut tersalin.'
				},
				safe: {
					name: 'Safe{Wallet}',
					tx: [
						'Buka transaksinya di antrean (atau di “Review details”), lalu buka bagian “Transaction details”.',
						'Tab “JSON” berisi field SafeTx dengan tombol salin: salin, lalu tempel di sini.',
						'Tab “Data” mencantumkan To, Value, Data (dengan tombol salin), Operation (“0 (call)” / “1 (delegate call)”), dan Nonce.',
						'Tab “Hashes” berisi “Domain hash”, “Message hash”, dan “safeTxHash”, masing-masing bisa disalin: cocokkan di langkah ⑤.'
					],
					sig: [
						'Pesan off-chain: tombol salin di samping “Message:”. Tempel di sini.',
						'“SafeMessage details” menampilkan “SafeMessage hash”, “Domain hash”, dan “Message hash”: cocokkan di langkah ⑤.'
					],
					missing:
						'JSON-nya hanya berisi field SafeTx: alamat Safe dan jaringannya tidak ikut tersalin.'
				},
				rainbow: {
					name: 'Rainbow',
					tx: [
						'Buka tab “Data” (dari “Overview / Details / Data”).',
						'Klik “Copy”: calldata tersalin. Tempel di sini.'
					],
					sig: [
						'Ekstensi: klik tombol salin di “Overview”.',
						'Aplikasi ponsel: kartu “Message” memiliki tombol “Copy”. Tempel di sini.'
					],
					missing:
						'Salinan transaksi hanya berisi calldata-nya: Elume menanyakan alamat tujuan dan jaringannya; jumlah koin bawaan yang ikut dikirim tidak ikut tersalin, dan tidak ada field untuk itu di sini. Rainbow Mobile tidak memiliki tampilan calldata mentah untuk transaksi.'
				}
			},
			other: {
				name: 'Dompet lain',
				says: [
					'Panduan ini hanya mencakup dompet di atas, yang tombol salinnya sudah diperiksa di kode masing-masing. Jika dompet Anda tidak menyediakan cara untuk menyalin permintaan, Elume tidak dapat membacanya sebelum Anda menandatangani.',
					'Yang tetap bisa dilakukan: setelah transaksi terkirim, tempel hash-nya atau halamannya di block explorer di sini.',
					'Jangan pernah menempel kode ke console browser karena disuruh sebuah situs atau seseorang: begitulah banyak pengurasan dompet bermula.'
				],
				docs: 'Untuk developer: menangkap permintaan di komputer sendiri'
			}
		},
		advanced: 'Pengaturan lanjutan',
		set: {
			chain: (id: string) => `jaringan dengan ID ${id}`,
			at: 'kondisi pada titik tertentu',
			rpc: 'RPC Anda',
			trust: 'memercayai verifikasi penyedia kode sumber',
			auditors: 'auditor yang Anda percayai',
			appData: 'app data order'
		},
		contractChecks: 'Pemeriksaan kontrak',
		at: 'Kondisi pada sebuah blok, atau tepat sebelum sebuah transaksi (opsional; kosong: terbaru)',
		atPlaceholder: 'latest, nomor blok, atau hash transaksi',
		atByMoment:
			'Tidak dipakai untuk transaksi yang dimasukkan lewat hash-nya: kondisinya ditentukan oleh pilihan waktu di atas laporan.',
		rpc: 'RPC Anda untuk jaringan permintaan ini (opsional)',
		verify: 'Verifikasi kode sumber',
		verifyBrowser: 'dengan mengompilasinya di browser ini',
		verifyTrust: 'tidak: percayai verifikasi dari Sourcify atau Blockscout',
		descriptors: 'File deskriptor ERC-7730',
		auditors: 'Auditor yang Anda percayai (alamat, opsional; ERC-8176)',
		auditorsHint:
			'Secara bawaan, tidak ada auditor yang dipercaya. Tanpa auditor, setiap file deskriptor ditampilkan sebagai pratinjau.',
		appDataLegend: 'App data order CoW (dokumen yang dibawanya)',
		appData: 'Dokumen app data, jika halaman yang meminta tanda tangan menampilkannya (opsional)',
		appDataHint:
			'Hanya dipakai jika keccak256-nya sama dengan appData yang ditandatangani order ini. Jika tidak, Elume hanya mengirim hash itu ke API CoW, dan jawabannya hanya dipakai jika hash-nya sama.',
		inspect: 'Periksa',
		clear: 'Hapus'
	},
	inspect: {
		title: 'Periksa permintaan tanda tangan',
		metaTitle: 'Periksa permintaan tanda tangan · Elume',
		badLink:
			'Permintaan dalam tautan ini tidak dapat dibaca: bagian setelah #r= rusak atau terpotong. Tempel permintaannya langsung.',
		description:
			'Tempel permintaan tanda tangan dan lihat apa yang dilakukannya, apa yang dimungkinkannya bagi pihak lain, dan apa yang masih belum diketahui, dengan keterangan bagaimana setiap pernyataan diketahui.'
	},
	privacy: {
		metaTitle: 'Ke mana data Anda pergi · Elume',
		title: 'Ke mana data Anda pergi',
		description:
			'Apa yang tetap di browser Anda saat memeriksa permintaan, dan setiap layanan yang dihubungi halaman atau server, beserta apa persisnya yang dikirim.',
		lede: 'Elume tidak pernah terhubung ke dompet Anda dan tidak pernah memerlukan kunci Anda. Apa yang Anda tempel tetap di halaman ini sampai Anda menekan Periksa; setelah itu, apa yang disebutkannya dikirim untuk membaca blockchain, kontrak, dan daftar. Siapa menerima apa:',
		summary: (data: string) => [
			'Sebelum Periksa, statistik halaman Elume (tj.appsdata.org): satu kunjungan untuk setiap halaman yang Anda buka (alamatnya tanpa bagian setelah #, judul, perujuk, bahasa, ukuran layar), tidak pernah apa yang Anda tempel. Sakelarnya ada di bawah.',
			'Saat Periksa, relay Elume (situs ini, yang meneruskan ke Alchemy): pembacaan blockchain untuk alamat yang terlibat, dan seluruh transaksi (from, to, value, data panggilan) untuk simulasi; untuk hash transaksi, hash-nya.',
			'Saat Periksa, Sourcify dan Blockscout: alamat yang terlibat (kode sumber kontrak, nama, profil alamat); GoPlus: paling banyak empat alamat yang disebut laporan, selama sakelarnya aktif.',
			`Saat Periksa, ${data}: ID jaringan dan alamat token (nama, logo); daftar yang tetap Anda aktifkan (GitHub, Uniswap) diunduh utuh, paling sering sekali sehari, tanpa apa pun dari permintaan.`,
			'Hanya saat Anda memintanya: penjelasan dengan bahasa sederhana (openrouter.ai, lewat server Elume) dan masuk (sub3.dev). Daftar lengkap host ada di akhir halaman ini.'
		],
		analytics:
			'Statistik (Rybbit, di `tj.appsdata.org`) hanya dimuat di elume.dev, tidak pernah di `/embed`, dan diatur agar hanya menghitung kunjungan halaman: Elume memeriksa pengaturan itu sebelum memuatnya, dan tidak memuatnya jika tidak sesuai. Perekaman sesi dimatikan di tag skrip dan diblokir oleh kebijakan keamanan halaman. Skrip ini menyimpan ID pengunjung acak di browser ini (localStorage `rybbit-visitor-id`). Tidak ada yang dimuat jika browser Anda mengirim Global Privacy Control atau Do Not Track; untuk menolaknya di browser ini dengan cara lain, matikan sakelar di bawah.',
		countViews: 'Hitung kunjungan halaman saya di statistik Elume (browser ini)',
		countViewsOff: 'Mati: mulai sekarang browser ini tidak mengirim kunjungan halaman.',
		staysTitle: 'Apa yang tetap di halaman',
		stays: [
			'Laporan disusun di browser ini. Apa yang Anda tempel hanya disimpan di tab ini (tetap ada setelah dimuat ulang, hilang saat tab ditutup).',
			'Tautan laporan (`/inspect#r=…`) membawa permintaan setelah tanda `#`: browser tidak pernah mengirim bagian itu ke server.',
			'Elume tidak pernah memerlukan kunci pribadi atau frasa pemulihan rahasia Anda, dan pemeriksaan tidak meminta apa pun dari dompet Anda. Masuk (opsional) berarti menandatangani satu pesan.',
			'Browser ini menyimpan zona waktu Anda dalam cookie (`elume.tz`, hanya namanya, misalnya `Asia/Jakarta`), yang dikirim bersama setiap permintaan halaman agar waktu yang ditulis server sesuai zona Anda. Bahasa yang Anda pilih disimpan di localStorage (`elume.lang`), hanya agar situs berhenti menawarkan bahasa lain.'
		],
		rpcTitle: 'Membaca blockchain',
		rpc: 'Untuk membaca blockchain, halaman mengirim panggilan (pengirim, penerima, nilai, data panggilan) ke node RPC: secara bawaan ke relay Elume; jika Anda mengatur RPC sendiri di Pengaturan lanjutan, halaman bertanya ke RPC itu lebih dulu, dan jika gagal, ke relay Elume, lalu ke node publik.',
		ownRpc: 'Tanyakan node RPC Anda sendiri lebih dulu',
		listsTitle: 'Daftar alamat dan GoPlus',
		listsLede:
			'Sakelar ini berlaku untuk setiap pemeriksaan di browser ini dan disimpan di sana (localStorage). Sebuah daftar diambil utuh, paling sering sekali sehari: host daftar itu melihat alamat IP Anda, tetapi tidak mengetahui apa pun tentang permintaannya; daftar yang dimatikan tidak diambil, dan laporan tidak mencocokkan alamat dengan daftar itu.',
		list: {
			'uniswap-default': {
				name: 'Uniswap Labs Default',
				what: 'Daftar token, dari Uniswap Labs: menyebut nama token (simbol, desimal). Dari tokens.uniswap.org.'
			},
			'safe-deployments': {
				name: 'Safe deployments',
				what: 'Daftar putih, dari Safe: alamat kontrak milik Safe sendiri. Dari GitHub.'
			},
			'uniswap-deployments': {
				name: 'Uniswap deployments',
				what: 'Daftar putih, dari Uniswap Labs: kontrak Uniswap di setiap jaringan. Dari GitHub, dengan ID jaringan di nama file.'
			},
			ofac: {
				name: 'OFAC sanctions',
				what: 'Daftar blokir, dari 0xB10C: alamat yang terkena sanksi, dibuat setiap malam dari daftar Departemen Keuangan AS. Dari GitHub.'
			},
			scamsniffer: {
				name: 'ScamSniffer',
				what: 'Daftar blokir, dari ScamSniffer: alamat yang dilaporkan oleh ScamSniffer; file-nya tidak berubah sejak Februari 2024. Dari GitHub.'
			}
		} as Record<string, { name: string; what: string }>,
		goplus: {
			name: 'Keamanan alamat GoPlus',
			what: 'Layanan sumber tertutup yang menjawab tanpa kunci API; jawabannya ditampilkan sebagai klaim GoPlus. Aktif secara bawaan.',
			sent: 'Selama aktif, setiap alamat yang diprofilkan dikirim ke GoPlus di api.gopluslabs.io, beserta ID jaringannya: alamat yang disebut di ringkasan laporan dan zone dari order Seaport bertipe restricted, paling banyak empat per pemeriksaan; tidak pernah akun penanda tangan sendiri, dan tidak pernah pembuat sebuah kontrak.'
		},
		tokenList: {
			label: 'Daftar token Anda sendiri',
			hint: 'URL https ke daftar dalam format Uniswap Token Lists. Browser Anda mengambilnya paling sering sekali sehari; host-nya melihat alamat IP Anda, tetapi tidak melihat apa pun tentang permintaannya.',
			invalid: 'Tidak disimpan: URL harus diawali https:// dan menyebut sebuah host.',
			save: 'Simpan',
			remove: 'Hapus'
		},
		profiles:
			'Profil alamat tidak memiliki sakelar: setiap alamat yang diprofilkan dikirim ke instance Blockscout jaringannya, dan setiap kontrak yang diprofilkan ke Sourcify (lihat tabel di bawah).',
		saved: 'Tersimpan. Berlaku mulai pemeriksaan berikutnya.',
		hostsTitle: 'Setiap layanan yang dapat dihubungi situs ini atau sebuah pemeriksaan',
		hosts:
			'Daftar yang sama dengan yang diterbitkan server di `/api/v1/config`: dicatat sekali di kode, dan diuji terhadap host yang benar-benar dihubungi mesin pemeriksa.',
		cols: {
			host: 'Host',
			use: 'Untuk apa',
			sends: 'Apa yang dikirim',
			when: 'Kapan, dan dari mana'
		},
		side: {
			browser: 'browser Anda',
			server: 'server Elume',
			both: 'browser Anda atau server Elume'
		} as Record<string, string>,
		aiTitle: '“Jelaskan dengan bahasa sederhana”',
		ai: (provider: string, writer: string, verifier: string) =>
			`“Jelaskan dengan bahasa sederhana” mengirim laporan, yang memuat alamat Anda dan data panggilan, ke server Elume, yang meneruskannya lewat ${provider} ke model yang menulis penjelasan (${writer}) dan model yang memeriksanya (${verifier}).`,
		aiOff: 'Server ini tidak menyediakan penjelasan dengan bahasa sederhana.',
		aiUnknown:
			'Pengaturan server tidak dapat diambil, jadi halaman ini tidak dapat menyebutkan model mana yang dipakai “Jelaskan dengan bahasa sederhana”.',
		aiCache:
			'Baris penjelasan yang sudah diverifikasi disimpan di cache server paling lama tujuh hari, dengan kunci berupa hash dari bukti, tanpa identitas akun.',
		csp: 'Kebijakan keamanan konten halaman ini tidak membatasi koneksi ke host-host ini: daftar ini menjelaskan apa yang dilakukan halaman, bukan apa yang dicegah kebijakan itu.'
	},
	examples: {
		items: {
			'unlimited-approve': {
				title: 'Izin token tanpa batas jumlah',
				blurb:
					'Pemberian izin USDC yang ditandatangani saat front-end Curve dibajak (Agustus 2022), disimulasikan pada kondisi blockchain saat ini.'
			},
			'permit2-approve': {
				title: 'Pemberian izin Permit2 kepada alamat yang tidak dikenal',
				blurb:
					'Permit2.approve untuk USDC: jumlah terbesar, tidak pernah kedaluwarsa, ke sebuah alamat uji.'
			},
			'uniswapx-order': {
				title: 'Order UniswapX',
				blurb: 'Dutch order V2 sungguhan, ditandatangani lewat Permit2 dan dieksekusi di mainnet.'
			},
			'cow-hooks': {
				title: 'Order CoW dengan hook',
				blurb:
					'Order CoW Protocol sungguhan yang app data-nya menyebut hook; dokumennya diambil berdasarkan hash-nya.'
			},
			eip7702: {
				title: 'Delegasi EIP-7702',
				blurb:
					'Sebuah akun mendelegasikan kodenya ke kontrak 29 byte, disimulasikan pada posisi transaksi itu sendiri.'
			},
			userop: {
				title: 'UserOperation ERC-4337',
				blurb: 'Akun cerdas yang mengirim USDC, dengan tanda tangan yang tidak diterima akunnya.'
			},
			'safe-multisend': {
				title: 'Transaksi Safe',
				blurb:
					'Kumpulan panggilan Safe{Wallet} sungguhan (MultiSend) seperti yang ditandatangani seorang pemilik, disusun ulang dari eksekusinya di mainnet.'
			},
			'personal-sign': {
				title: 'Masuk dengan Ethereum',
				blurb: 'Pesan untuk masuk lewat personal_sign (format EIP-4361).'
			}
		}
	},
	landing: {
		metaTitle: 'Elume · Pahami apa yang Anda tanda tangani',
		description:
			'Elume menjelaskan permintaan tanda tangan Ethereum dengan pernyataan yang diberi label bukti: apa yang Anda tanda tangani, apa yang dimungkinkannya bagi pihak lain, dan apa yang masih belum diketahui. Elume tidak memberi tahu Anda apakah harus menandatanganinya atau tidak.',
		title: 'Pahami apa yang Anda tanda tangani.'
	},
	ai: {
		auto: 'Jelaskan otomatis',
		firstAuto: (n: number | null, billed: boolean, explained: boolean) =>
			`${explained ? 'Dijelaskan secara otomatis' : 'Penjelasan AI berjalan secara otomatis'}${billed && n ? `; ${p.number(n)} poin hanya terpakai jika penjelasan berhasil dibuat` : ''}`,
		askEachTime: 'Tanyakan setiap kali',
		dismiss: 'Tetap jelaskan otomatis (sembunyikan catatan ini)',
		no: 'Tidak',
		gate: {
			line: (n: number | null) =>
				n
					? `Penjelasan AI hanya tersedia setelah masuk · ${p.number(n)} poin per permintaan`
					: 'Penjelasan AI hanya tersedia setelah masuk',
			go: 'Masuk lalu jelaskan',
			details: 'Rincian',
			points: [
				'Anda menandatangani pesan untuk masuk di sub3.dev dengan dompet Anda; gratis',
				'Laporan ini (berisi alamat Anda) dikirim ke Elume dan model AI',
				'Semua fitur lain di browser gratis, tanpa perlu masuk'
			],
			privacy: 'Ke mana data Anda pergi'
		},
		costTag: (n: number) => `${p.number(n)} poin`,
		sent: (ai: { provider?: string; writer?: string; verifier?: string } | null) =>
			`Yang dikirim: laporan ini, yang memuat alamat Anda dan data panggilan (tidak pernah kunci Anda). Laporan dikirim ke server Elume, yang meneruskannya ${ai?.provider ? `lewat ${ai.provider} ` : ''}ke ${ai?.writer ? `model yang menulis penjelasan (${ai.writer})` : 'model yang menulis penjelasan'} dan ${ai?.verifier ? `model yang memeriksanya (${ai.verifier})` : 'model yang memeriksanya'}.`,
		sendGo: 'Kirim lalu jelaskan',
		signin: {
			what: 'Masuk dilakukan lewat sub3.dev, layanan masuk dan pembayaran yang dipakai Elume: dompet Anda menampilkan satu pesan masuk untuk ditandatangani (permintaan ini bisa Anda tempel di sini dan periksa dulu). Masuk tidak dikenai biaya.',
			window:
				'Tombol ini membuka jendela baru di sub3.dev. Setelah masuk, Anda kembali ke sini dan penjelasan dimulai.',
			cost: (n: number) =>
				`Penjelasan sebuah permintaan dengan bahasa sederhana memakai ${p.number(n)} poin (poin didapat dari paket langganan); tidak ada poin yang terpakai jika penjelasan tidak berhasil dibuat.`,
			free: 'Pemeriksaan di browser gratis dan tidak perlu masuk.',
			go: 'Masuk dengan sub3 lalu jelaskan',
			back: 'Sudah masuk dengan sub3: sedang menjelaskan.'
		},
		cancel: 'Batal',
		waiting: 'Menunggu laporan selesai…',
		noPoints:
			'Poin Anda habis. Beli paket poin, atau tunggu siklus berikutnya dari paket langganan Anda.',
		noPlan: (frozen: number) =>
			`Tidak ada paket langganan aktif: poin hanya bisa dipakai selama ada paket langganan, jadi Anda perlu berlangganan lebih dulu.${frozen > 0 ? ` Setelah itu, ${p.number(frozen)} poin Anda bisa dipakai lagi.` : ''}`,
		subscribe: (price: string) => `Berlangganan · ${price} per bulan`,
		buy: (price: string) => `Beli paket poin · ${price}`,
		yourAccount: 'Akun Anda',
		tooMany: (seconds?: number) =>
			seconds
				? `Terlalu banyak permintaan. Coba lagi dalam ${p.number(seconds)} dtk.`
				: 'Terlalu banyak permintaan. Coba lagi nanti.',
		notConfigured: 'Penjelasan dengan bahasa sederhana belum tersedia di server ini.',
		noAnswer: 'Tidak ada jawaban dari server Elume. Periksa koneksi Anda.',
		retry: 'Coba lagi',
		ownWording: 'kata-kata laporan itu sendiri',
		recorded: 'Penjelasan AI ini direkam bersama kasusnya',
		cost: (n: number) =>
			`Penjelasan sebuah permintaan memakai ${p.number(n)} poin; tidak ada poin yang terpakai jika penjelasan tidak berhasil dibuat. Membuka permintaan yang sama lagi dalam satu hari menampilkan hasil terakhir dan tidak memakai poin.`,
		charged: (c: { kind: string; points: number; left?: number | null; reason?: string }) =>
			c.reason === 'already_counted'
				? 'Permintaan ini sudah dihitung dalam 24 jam terakhir: tidak ada poin yang terpakai.'
				: c.kind === 'plan' || c.kind === 'pack'
					? `${p.number(c.points)} poin terpakai${c.kind === 'plan' ? ' dari paket langganan Anda' : ' dari paket poin'}${typeof c.left === 'number' ? `; sisa ${p.number(c.left)} poin` : ''}.`
					: ''
	},
	sandbox: {
		badge: 'Sandbox — uang uji coba',
		hint: 'Penagihan berjalan di sandbox sub3: USDC uji coba di Arc Testnet'
	},
	account: {
		metaTitle: 'Akun · Elume',
		title: 'Akun',
		lede: 'Pemeriksaan di browser gratis dan tidak memerlukan akun: menempel permintaan, laporan lengkap, simulasi, bukti, tautan langsung, dan embed. Akun hanya diperlukan untuk penjelasan dengan bahasa sederhana dan HTTP API.',
		yours: 'Akun Anda',
		unavailableTitle: 'Tidak tersedia di sini',
		unavailable: 'Akun tidak dikonfigurasi di server ini. Pemeriksaan tidak memerlukan akun:',
		inspectLink: 'periksa sebuah permintaan',
		offTitle: 'Penagihan dimatikan di server ini',
		off: 'Ini lingkungan pengembangan lokal: API dan penjelasan terbuka, dengan identitas pengembangan yang tetap.',
		signInTitle: 'Masuk',
		signInText:
			'sub3 adalah layanan masuk dan pembayaran yang dipakai Elume. Masuk di sana juga berarti menandatangani: dompet Anda menampilkan satu pesan masuk, yang bisa Anda tempel di sini dan periksa dulu. Tanpa transaksi, tanpa biaya, dan Elume tidak pernah melihat kunci apa pun. Sesi disimpan di browser ini paling lama tujuh hari.',
		signIn: 'Masuk dengan sub3',
		freeNote:
			'Pemeriksaan di browser gratis, tanpa perlu masuk; penjelasan AI dan pemeriksaan lewat API memakai poin.',
		signedIn: 'Sudah masuk',
		confirming: 'Mengonfirmasi alamat dengan server…',
		validUntil: (when: number) => `Sesi berlaku sampai ${d.time(when)}.`,
		refresh: 'Muat ulang',
		signOut: 'Keluar',
		plan: 'Paket langganan dan poin',
		activeUntil: (end: number) => `aktif sampai ${d.day(end)}`,
		ended: (end: number) => `berakhir ${d.day(end)}`,
		noPlan: 'Tidak ada paket langganan.',
		balance: (n: number) => `Sisa ${p.number(n)} poin`,
		planPart: (n: number, end: number | null) =>
			`${p.number(n)} di antaranya adalah poin paket langganan siklus ini${end ? `, berakhir ${d.day(end)}` : ', berakhir bersama siklusnya'}.`,
		frozen: (n: number) => `${p.number(n)} poin lagi bisa dipakai jika ada paket langganan aktif.`,
		rule: (n: number) =>
			`Memeriksa di browser Anda tidak memakai poin. Penjelasan AI untuk sebuah permintaan memakai ${p.number(n)} poin, begitu pula memeriksa permintaan lewat API. Membuka permintaan yang sama lagi dalam satu hari menampilkan hasil terakhir dan tidak memakai poin; menyusunnya ulang memakai ${p.number(n)} poin lagi. Tidak ada poin yang terpakai jika gagal.`,
		autoExplain: (n: number) =>
			`Jelaskan otomatis dengan AI saat laporan dibuka (${p.number(n)} poin per permintaan)`,
		pending: 'Ada pembayaran yang masih menunggu konfirmasi.',
		buyTitle: 'Paket langganan dan paket poin',
		buyText: (sandbox: boolean) =>
			`Dibayar dengan USDC lewat halaman checkout sub3${sandbox ? ', di jaringan uji coba dengan USDC uji coba' : ''}. Elume menambahkan poin setelah pembayarannya dikonfirmasi di blockchain.`,
		planEyebrow: 'Paket langganan',
		planPoints: (n: number) => `${p.number(n)} poin per siklus`,
		packEyebrow: 'Paket poin',
		perMonth: 'per bulan',
		packTitle: (n: string) => `${n} poin`,
		packNeedsPlan: 'Paket poin menambah poin paket langganan: Anda perlu berlangganan lebih dulu.',
		renew: 'Perpanjang',
		subscribe: 'Berlangganan',
		buy: 'Beli',
		freeTitle: 'Gratis, tanpa akun',
		free: [
			'Laporan lengkap untuk permintaan apa pun: klasifikasi, kontrak dan kode sumber, argumen, file deskriptor ERC-7730, pembacaan blockchain, simulasi, dan setiap hal yang belum diketahui.',
			'Tautan langsung ke laporan (`/inspect#r=…`), dan laporan yang bisa disematkan (`/embed`) untuk dompet dan dapp.',
			'Laporan disusun di browser Anda, dengan membaca blockchain lewat node RPC. Lihat dokumentasi untuk API-nya.'
		],
		docsLink: 'dokumentasi developer',
		apiError: {
			invalid_request: 'Server tidak menerima permintaan ini.',
			sign_in: 'Silakan masuk lagi.',
			payment_required: 'Ini memerlukan poin.',
			not_found: 'Tidak tersedia di server ini.',
			too_large: 'Laporannya terlalu besar untuk dikirim.',
			rate_limited: 'Terlalu banyak permintaan. Coba lagi nanti.',
			not_configured: 'Tidak tersedia di server ini.',
			upstream: 'Layanan yang diandalkan server tidak menjawab. Coba lagi nanti.',
			network: 'Tidak ada jawaban dari server.',
			other: (status: number) => `Server menjawab dengan kesalahan (HTTP ${status}).`,
			saidBy: { server: 'kata-kata server itu sendiri', browser: 'kata-kata browser itu sendiri' }
		},
		notice: {
			expired: 'Sesi Anda sudah berakhir atau tidak berlaku lagi. Silakan masuk lagi.',
			explainExpired: 'Sesi Anda sudah berakhir. Masuk lagi untuk mendapatkan penjelasan.',
			invalid: 'Sesi tidak valid. Silakan masuk lagi.',
			mismatch: 'Proses masuk tidak dapat dikonfirmasi untuk alamat ini. Silakan masuk lagi.',
			notConfigured: 'Fitur masuk tidak dikonfigurasi di server ini.',
			wrongSite: 'Tautan itu tidak mengarah ke situs sub3 milik server ini.',
			confirmed: 'Pembayaran dikonfirmasi.',
			confirming: 'Pembayaran diterima, menunggu konfirmasi…',
			stillConfirming:
				'Masih menunggu konfirmasi. Muat ulang dalam satu menit: pembayaran akan tampil di sini setelah dikonfirmasi.',
			closed: 'Jendela sub3 ditutup sebelum selesai.',
			cancelled: 'Dibatalkan.',
			ignored: 'Hasil masuk atau checkout yang tidak diminta halaman ini diabaikan.',
			sub3: 'sub3 berhenti sebelum selesai.',
			sub3By: 'kata-kata sub3 sendiri',
			audience: (origin: string, audience: string) =>
				`Proses masuk situs ini tidak berlangsung di alamat ini (${origin}); buka ${audience} untuk masuk.`
		}
	},
	embed: {
		metaTitle: 'Laporan Elume',
		open: 'Buka di Elume',
		waiting: 'Menunggu permintaan.',
		waitingHint:
			"Kirimkan permintaan lewat fragmen URL (`#r=…`) atau dengan `postMessage({ type: 'elume:inspect', request })`.",
		foot: 'Jelaskan apa yang Anda tanda tangani. Tunjukkan apa dampaknya.'
	},
	docs: {
		metaTitle: 'Developer · Elume',
		description:
			'Elume untuk agen dan developer aplikasi: HTTP API, paket poin x402, laporan yang bisa disematkan, tautan langsung, dan model bukti.',
		eyebrow: 'Untuk agen dan developer aplikasi',
		title: 'Developer',
		lede: 'Satu mesin, dua jalan masuk: laporan gratis di browser (juga sebagai embed dan lewat tautan langsung), dan HTTP API untuk agen dan backend. Agen bisa membaca semua yang ada di bawah dalam satu fetch di `/llms.txt`; skema yang bisa dibaca mesin ada di `/api/v1/openapi.json`.',
		shortcut: 'Di halaman Periksa, tekan ⌘/Ctrl + Enter untuk memeriksa.',
		server: 'Server ini',
		billing: 'penagihan',
		billingMode: {
			live: 'live',
			sandbox: 'sandbox',
			off: 'mati',
			unconfigured: 'belum dikonfigurasi'
		},
		colon: ': ',
		sentenceGap: ' ',
		aiAvailable: 'Penjelasan AI',
		available: 'tersedia',
		notConfigured: 'belum dikonfigurasi',
		prices: (n: number) => `harga: ${p.number(n)} poin per permintaan`,
		notAvailable: 'API berbayar tidak tersedia di sini: ',
		onPage: 'Di halaman ini',
		toc: {
			evidence: 'Model bukti',
			deepLink: 'Tautan langsung',
			capture: 'Menangkap permintaan (developer)',
			embed: 'Menyematkan laporan',
			api: 'HTTP API',
			x402: 'Membayar sebagai agen (x402)',
			errors: 'Kesalahan'
		},
		evidenceText:
			'Laporan adalah sekumpulan pernyataan: fakta (label dan nilai) dan temuan (judul dan rincian), dikelompokkan sebagai fakta, dampak, potensi risiko, tafsiran, dan hal yang belum diketahui. Setiap pernyataan membawa `basis`: bagaimana pernyataan itu diketahui. Tidak ada vonis keamanan di field mana pun; jangan menyimpulkannya sendiri.',
		evidencePoints: [
			'Dari yang terkuat sampai yang terlemah: Verified, Rpc, Claim, Simulated, Inference, Inconclusive. Pernyataan yang dibangun dari beberapa dasar bernilai sama dengan dasar yang terlemah.',
			'Bagian yang masih berjalan berstatus pending (belum selesai); bagian yang belum selesai, dilewati, atau tidak diperiksa tidak dapat ditentukan, tidak pernah “tidak ada”.',
			'Setiap laporan juga membawa `gist`: daftar singkat milik core tentang apa yang dilakukan dan diizinkan permintaan ini, setiap butirnya menyatakan ulang sebuah pernyataan laporan, beserta dasar pernyataan itu.',
			'Dan `brief`: bacaan sederhana dalam bentuk data, setiap baris berupa id dengan slot yang diberi peran dan kondisi. Tampilkan setiap kondisi sebuah baris, atau jangan tampilkan baris itu sama sekali. Slot dan kondisi setiap id: `/api/v1/brief-table.json`.',
			'Penjelasan AI adalah pernyataan ulang: setiap kalimat mengutip id bukti (`E1`, `E2`, …, dari `evidence`), membawa dasar terlemah di antaranya, dan dibuang jika tidak mengutip apa pun atau memberikan vonis.'
		],
		deepLinkText:
			'Tautkan langsung ke sebuah laporan: `/inspect#r=<JSON base64url>`, dengan `{ request, chain?, at?, appData? }`. Fragmen itu sendiri tidak pernah dikirim ke server; browser pengunjung menyusun laporannya, dan untuk membaca blockchain browser itu mengirim panggilan dan alamat ke node RPC (secara bawaan relay Elume) dan ke registri publik. Awali path dengan prefiks bahasa untuk memilihnya (`/zh-hans/inspect#r=…` untuk bahasa Tionghoa Aksara Sederhana). “Salin tautan” pada laporan membuatkan satu tautan.',
		deepLinkCode: 'Membuat tautan langsung',
		captureText:
			'Untuk developer yang menguji situsnya sendiri di komputer sendiri, dengan dompet yang tidak bisa menyalin permintaan: di developer console halaman itu, sebelum mengklik tombol situs, jalankan baris di bawah. Setelah itu, setiap permintaan situs ke dompet dicatat di log sebagai JSON; tempel baris yang berisi eth_sendTransaction, wallet_sendCalls, eth_signTypedData_v4, atau personal_sign ke Elume. Lakukan ini hanya di situs yang Anda kendalikan, dan jangan pernah menjalankan kode yang dikirim orang lain kepada Anda.',
		captureCode: 'Mencatat apa yang diminta halaman dari dompet',
		captureCaveats: [
			'Ini menunjukkan apa yang dikirim situs, bukan apa yang akan ditandatangani dompet: dompet bisa mengubah nonce dan gas-nya.',
			'Jika tidak ada yang tercatat, situs itu memakai objek provider lain (EIP-6963).',
			'Tab Network tidak menampilkan permintaan ke dompet (permintaan itu dikirim lewat pesan di dalam halaman): eth_estimateGas atau eth_call di sana hanyalah perkiraan situs itu sendiri.'
		],
		embedText:
			'`/embed` adalah laporan tanpa tampilan situs di sekitarnya, untuk iframe di dompet atau dapp. Laporan disusun di browser pengguna akhir (dengan membaca blockchain lewat node RPC, secara bawaan relay Elume) dan gratis. Kirimkan permintaannya lewat fragmen (seperti di atas, `/embed#r=…`) atau lewat pesan:',
		embedCode: 'Menyematkan dan berkomunikasi dengannya',
		embedTable: {
			message: 'Pesan',
			direction: 'Arah',
			body: 'Isi',
			toFrame: 'ke frame',
			fromFrame: 'dari frame',
			inspect: '`request` (objek atau teks persis), `chain?`, `at?`, `appData?`, `lang?`',
			ready: 'frame sudah mendengarkan',
			report: '`report`: hasil dari core sebagai JSON biasa, setelah setiap bagian selesai',
			resize: '`height` dalam piksel CSS'
		},
		embedNote:
			'Hanya pesan dari jendela penyemat yang dibaca; pesan pertama menetapkan origin-nya, dan `elume:report` serta `elume:resize` hanya dikirim ke origin itu. Permintaan yang hanya dikirim lewat fragmen tetap ditampilkan, tetapi tidak ada laporan yang dikirimkan. Tambahkan `?theme=light` atau `?theme=dark` untuk mengunci tema, `?lang=zh` untuk bahasa.',
		apiText:
			'JSON masuk dan keluar, CORS terbuka, bilangan besar sebagai string desimal. Server menjalankan mesin yang sama dengan browser, dengan dua perbedaan yang dinyatakannya di `meta`: berjalan di server (`ranOn`), dan tidak pernah mengompilasi kode sumber kontrak: verifikasinya mengikuti penyedia kode sumber (`sources: "trusted-channel"`).',
		configNoteStrong: 'Bergantung pada konfigurasi server.',
		configNote:
			'Endpoint berbayar memerlukan penagihan sub3 yang sudah dikonfigurasi (live atau sandbox); jika tidak, endpoint itu menjawab `503 not_configured`. Saat penagihan dimatikan (hanya untuk pengembangan lokal), endpoint itu terbuka. Penjelasan juga memerlukan model bahasa yang sudah dikonfigurasi (`ai` di `/api/v1/config`).',
		endpoints: {
			endpoint: 'Endpoint',
			auth: 'Autentikasi',
			what: 'Fungsinya',
			public: 'publik',
			bearerOrX402: 'Bearer (paket poin x402)',
			bearer: 'Bearer',
			config: 'Mode penagihan, situs dan produk sub3, ketersediaan AI, harga.',
			inspect:
				'Laporan untuk satu permintaan; dengan `explain: true`, sekaligus penjelasan, dengan harga yang sama.',
			explain:
				'Penjelasan sebuah laporan (dari browser atau dari inspect). Bukti dihitung ulang di server.',
			account: 'Paket langganan, poin, dan tautan pembelian.',
			openapi: 'Skemanya.'
		},
		inspectTitle: 'Inspect',
		inspectText:
			'Field opsional: `chain` (jika permintaan tidak menyebut jaringan), `at` (`"latest"`, nomor blok, atau hash transaksi: kondisi tepat sebelum transaksi itu), `rpc` (hanya https), `appData` (dokumen order CoW, byte persis), `auditors` (alamat auditor ERC-8176), `explain`, `locale`.',
		request: 'Permintaan',
		deadline:
			'Batas waktu yang memotong eksekusi tetap menjawab 200, dengan `meta.complete: false` dan bagian yang belum selesai di `meta.pending`: bagian itu tidak dapat ditentukan, bukan tidak ada.',
		explainTitle: 'Explain',
		signInTitle: 'Masuk',
		signInText:
			'Identitas berupa token sesi sub3 (JWT EdDSA yang audience-nya origin ini), dikirim sebagai `Authorization: Bearer`. Pengguna mendapatkannya dari halaman masuk sub3 (halaman akun melakukannya); agen yang hanya memiliki kunci dompet mengikuti proses masuk tanpa tampilan (headless) di `/llms.txt`.',
		x402Cost: (n: number) =>
			`Biaya: ${p.number(n)} poin per permintaan (inspect, dengan atau tanpa \`explain\`; atau explain). Poin paket langganan dipakai lebih dulu, lalu paket poin, yang menambah poin paket langganan dan hanya bisa dipakai selama ada paket langganan aktif. Tidak ada poin yang terpakai untuk eksekusi yang gagal atau tidak menghasilkan apa pun. Permintaan yang sama yang dikirim lagi dalam satu hari mengembalikan hasil yang tersimpan terakhir kali (\`meta.stored\`) dan tidak memakai poin; untuk menyusunnya ulang, kirim \`fresh: true\`, dengan biaya ${p.number(n)} poin lagi.`,
		x402Steps: [
			'Panggil API. Jika poin habis, API menjawab `402 payment_required`: dengan `reason: "no_points"` dan tautan `purchase` (resource x402 milik sub3 untuk paket poin) serta `checkout` yang di-hosting; atau, tanpa paket langganan aktif, `reason: "no_plan"` dan halaman `subscribe` paket langganan yang di-hosting, untuk pengguna manusia.',
			'Jika `pending` > 0, ada pembayaran yang masih menunggu konfirmasi: tunggu lalu coba lagi; jangan membayar lagi.',
			'Jika tidak, lakukan GET ke salah satu `purchase[].url` dengan klien x402 (skema `exact`). sub3 menyelesaikannya dan menjawab dengan order-nya.',
			'Ulangi permintaan yang sama (`Idempotency-Key` memastikan hanya ditagih sekali). Elume membaca order dari sub3 dan menambahkan poinnya tepat satu kali.'
		],
		x402More: 'Langkah persis, header, dan aturan pengulangannya ada di `/llms.txt`.',
		errorsShape: '`{ "error": "<untuk manusia>", "code": "<untuk program>" }`',
		errorCols: { status: 'Status', code: 'Kode', meaning: 'Arti' },
		errors: {
			invalid_request: 'Body-nya bukan permintaan yang bisa dibaca API ini.',
			sign_in: 'Token tidak ada, sudah kedaluwarsa, atau untuk origin lain.',
			payment_required:
				'Tidak ada poin yang bisa dipakai: poin habis (`no_points`), atau tidak ada paket langganan aktif (`no_plan`); apa yang perlu dibeli disertakan.',
			too_large: 'Body-nya terlalu besar.',
			conflict: 'Permintaan yang sama sedang berjalan untuk akun ini; coba lagi setelah selesai.',
			rate_limited:
				'Terlalu banyak permintaan dari akun atau alamat ini dalam waktu singkat (inspect maupun explain); tunggu sesuai jumlah detik di `Retry-After`.',
			unfaithful:
				'Tidak ada penjelasan yang lolos pemeriksaan bukti. Tidak ada poin yang terpakai.',
			not_configured:
				'Belum dikonfigurasi di sini, atau sub3 / model tidak menjawab: tidak diketahui, tidak pernah berarti “belum dibayar”.'
		}
	},
	error: {
		notFoundTitle: 'Halaman tidak ditemukan',
		notFound: 'Tidak ada halaman di alamat ini.',
		noCase: 'Tidak ada kasus di alamat ini.',
		failedTitle: 'Halaman ini tidak dapat ditampilkan',
		failed: 'Terjadi kesalahan saat menampilkannya. Coba muat ulang halaman.',
		status: (code: number) => `Kesalahan ${code}`,
		metaTitle: (title: string) => `${title} · Elume`,
		inspect: 'Periksa sebuah permintaan',
		cases: 'Lihat kasus-kasus'
	}
};
