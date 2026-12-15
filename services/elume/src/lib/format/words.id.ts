/**
 * Kata-kata Bahasa Indonesia untuk formatter bersama (`gist-amount.ts`, `integer.ts`): keterangan
 * jumlah dan panjang bilangan bulat yang panjang, sebagai templat (`#lib/locale/text/template.ts`).
 * Jumlah selalu angka + simbol, tanpa singkatan (rb, jt, M, T): “paling sedikit 1.000 USDT”,
 * “sekitar 0,5 ETH”. “Paling sedikit” (≥) dan “paling banyak” (≤) tidak pernah tertukar; “tanpa
 * batas jumlah” menyangkut jumlah, bukan waktu.
 */
import type { FormatWords } from './words.ts';

export const FORMAT_ID = {
	amount: {
		unlimited: 'tanpa batas jumlah',
		raw: '{n} (unit mentah)',
		near: 'sekitar {n}',
		atLeast: 'paling sedikit {n}',
		atMost: 'paling banyak {n}',
		increase: 'tambahan {n}'
	},
	longInteger: '{ty} · {n} digit'
} satisfies FormatWords;
