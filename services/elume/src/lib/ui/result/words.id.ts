/**
 * Kata-kata tetap pada ringkasan dalam Bahasa Indonesia (templat; diikat oleh `words.ts`). Tingkat
 * bukti: Fakta · Simulasi · Klaim · Tafsiran. File milik penulis lokal id (docs/locales.md).
 */
import type { OverviewTemplates } from './words.ts';

export const OVERVIEW_ID = {
	what: '{@who|signer:Apa yang Anda tanda tangani|observer:Apa yang diminta transaksi ini}',
	now: '{@who|signer:Simulasi|observer:Eksekusi ulang}',
	later: 'Setelahnya',
	grade: { fact: 'Fakta', simulation: 'Simulasi', claim: 'Klaim', interpretation: 'Tafsiran' },
	offChain: 'Menandatangani saja tidak mengubah apa pun di blockchain',
	ai: 'Penjelasan AI',
	aiUnbacked: 'tidak ada hasil eksekusi untuk mencocokkannya',
	aiRunning: 'Menjelaskan…',
	aiRunningFor: 'Menjelaskan… {s} dtk',
	aiEnglish: 'teks asli (bahasa Inggris)',
	aiUnverified:
		'Kali ini tidak ada penjelasan yang dapat diverifikasi; tidak ada poin yang terpakai.',
	aiNothingToAdd:
		'Kartu dan langkah-langkahnya sudah menjelaskan semuanya; tidak ada yang perlu ditambahkan AI di sini. Tidak ada poin yang terpakai.',
	aiNoCode:
		'Permintaan ini tidak memanggil kontrak apa pun, jadi tidak ada kode yang bisa dibaca AI dan tidak ada yang perlu ditambahkan. Tidak ada poin yang terpakai.',
	aiNoTopic:
		'Kartu dan langkah-langkahnya sudah menjelaskan semuanya; tidak ada yang perlu ditambahkan AI di sini. Tidak ada poin yang terpakai.',
	aiNoSource:
		'Kode sumber {contract} tidak tersedia, jadi AI tidak memiliki kode yang bisa diperiksanya dan tidak menambahkan apa pun. Tidak ada poin yang terpakai.',
	aiPlain: 'Sederhananya',
	aiFromSource: 'Dari kode sumber',
	aiSupplementNone: {
		no_source:
			'Kode sumber {contract} tidak tersedia, jadi tidak ada yang ditambahkan dari kode sumber.',
		nothing_new:
			'AI sudah membaca kode sumbernya dan tidak menemukan apa pun yang belum disebutkan kartu.'
	},
	aiDisclaimer: 'Ditulis oleh AI dan bisa keliru. Acuannya kartu di atas.',
	aiBasis: 'Dasar',
	aiBasisKind: { card: 'Kartu', simulation: 'Simulasi', source: 'Kode sumber' },
	aiBasisCall: 'Panggilan {k}',
	aiBasisColon: ': ',
	aiBasisFoot:
		'Ditulis oleh {model}; model kedua dan seperangkat aturan memeriksa setiap pernyataannya.',
	aiAgain: '{free|true:Jelaskan lagi|false:Jelaskan lagi · {n} poin}',
	aiAgainTitle:
		'Menyusun penjelasan baru dan mengganti penjelasan ini; poin hanya terpakai jika penjelasan baru berhasil dibuat.',
	aiExhausted:
		'Hari ini tidak ada penjelasan yang dapat dibuat untuk permintaan ini; Anda bisa mencoba lagi besok. Tidak ada poin yang terpakai.',
	aiConflict: 'Apa yang dibaca AI di kode sumber berbeda dari tafsiran kartu.',
	aiConflictCard: 'Baris di atas adalah bacaan AI atas kode sumber; tafsiran kartu adalah:',
	aiNothingNew:
		'AI sudah membacanya dan tidak menemukan hal baru di luar kartu dan langkah-langkahnya. Tidak ada poin yang terpakai.',
	aiRejected:
		'Tulisan model tidak lolos pemeriksaan, jadi tidak ditampilkan. Tidak ada poin yang terpakai.',
	aiNoService:
		'Layanan AI tidak menjawab kali ini, jadi tidak ada penjelasan. Tidak ada poin yang terpakai.',
	aiRefused:
		'Layanan AI menolak permintaan ini untuk sementara, jadi tidak ada penjelasan. Tidak ada poin yang terpakai.',
	aiBroken: 'Penjelasan AI tidak dapat ditampilkan; laporannya tidak terpengaruh.',
	explainLink: 'Jelaskan dengan bahasa sederhana',
	notHappening: 'yang hendak dilakukan permintaan ini; dalam simulasi ini, hal itu tidak terjadi',
	same: 'berhasil, seperti di atas',
	recorded: 'tercatat',
	example: 'contoh',
	chainTag: { chosen: 'dipilih', link: 'dari tautan', recorded: 'tercatat' },
	changeNetwork: 'Ganti jaringan',
	chainClaim: 'Nama jaringan ini adalah klaim dari direktori jaringan'
} satisfies OverviewTemplates;
