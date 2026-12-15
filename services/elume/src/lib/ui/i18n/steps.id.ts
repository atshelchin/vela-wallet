/**
 * Baris kemajuan pemeriksaan dari core (“Reading the latest block…”) dan beberapa nilai yang sering
 * muncul, dalam Bahasa Indonesia: `{}` adalah nilai dari core, yang diletakkan apa adanya di
 * `{0}`, `{1}`…. Hanya penulis lokal id yang mengubah file ini (docs/locales.md).
 */
import type { StepWords } from './steps.ts';

export const STEPS_ID = {
	lines: {
		'Reading the latest block…': 'Membaca blok terbaru…',
		'Reading the chain…': 'Membaca blockchain…',
		'Reading the code on chain…': 'Membaca kode di blockchain…',
		"Reading the implementation's code…": 'Membaca kode kontrak implementasi…',
		'Reading balances…': 'Membaca saldo…',
		"Reading the moved tokens' balances before and after…":
			'Membaca saldo token yang berpindah, sebelum dan sesudah…',
		'Reading the ERC-7730 registry and rendering with its descriptor…':
			'Membaca registri ERC-7730 dan menampilkan permintaan sesuai file deskriptornya…',
		"Asking CoW's API for the app data…": 'Meminta app data ke API CoW…',
		'Starting the simulation…': 'Memulai simulasi…',
		'Simulating: round {}, {} state reads so far…':
			'Menyimulasikan: putaran {0}, sejauh ini {1} pembacaan kondisi…',
		'Reading state: round {}, {} reads so far…':
			'Membaca kondisi: putaran {0}, sejauh ini {1} pembacaan…',
		'Asking {} for verified sources…': 'Meminta kode sumber terverifikasi ke {0}…',
		'Asking {} for verified sources for the implementation…':
			'Meminta kode sumber terverifikasi kontrak implementasi ke {0}…',
		'Checking whether it is a proxy…': 'Memeriksa apakah kontrak ini proksi…',
		'Looking up the selector on 4byte.sourcify.dev…': 'Mencari selector di 4byte.sourcify.dev…',
		'Looking up transaction {} on {}…': 'Mencari transaksi {0} di {1}…',
		"Looking up transaction {} through Elume's relay on the {} networks it serves ({} answered so far)…":
			'Mencari transaksi {0} lewat relay Elume di {1} jaringan yang dilayaninya ({2} sudah menjawab)…',
		'Reading the profile of {} (the chain, an explorer, the providers)…':
			'Membaca profil {0} (blockchain, block explorer, penyedia layanan)…',
		'Reading…': 'Membaca…',
		"of the chain's native coin (18 decimals)": 'koin bawaan jaringan ini (18 desimal)',
		none: 'tidak ada',
		'not set': 'tidak diisi'
	},
	compiling: 'Mengompilasi kode sumber kontrak di browser…',
	nativeUnit: '{n} koin bawaan jaringan ini (18 desimal)'
} satisfies StepWords;
