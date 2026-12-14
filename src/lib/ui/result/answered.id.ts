/**
 * Pernyataan umum yang dijawab oleh fakta bertipe, seperti yang ditulis halaman Bahasa Indonesia.
 * File milik penulis lokal id (docs/locales.md).
 */
import type { AnsweredText } from './answered.ts';

export const ANSWERED_ID = {
	plainTransfer: {
		noCode:
			'Tidak ada calldata, jadi tidak ada fungsi yang dipanggil. Penerima tidak memiliki kode pada blok yang dibaca (sebuah akun): tidak ada kode yang berjalan saat akun itu menerimanya.',
		contract:
			'Tidak ada calldata, jadi tidak ada fungsi yang dipanggil. Penerimanya kontrak: kode receive atau fallback-nya tetap berjalan saat menerima; kode itu belum diperiksa.',
		unknown:
			'Tidak ada calldata, jadi tidak ada fungsi yang dipanggil. Jika penerimanya kontrak, kode receive atau fallback-nya tetap berjalan; hal ini belum diperiksa.'
	}
} satisfies AnsweredText;
