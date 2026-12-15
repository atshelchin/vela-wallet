/** The account page's client rows, Bahasa Indonesia (the shape is en.ts's). */
import type { ClientsStrings } from './en.ts';

export const clientsId = {
	title: 'Aplikasi yang masuk',
	lede: 'Aplikasi yang meminta penjelasan dari Elume atas nama Anda. Aplikasi ini memakai poin Anda; tidak bisa membeli atau mengubah apa pun.',
	none: 'Belum ada aplikasi yang masuk.',
	app: 'Aplikasi',
	firstUsed: 'Pertama dipakai',
	lastUsed: 'Terakhir dipakai',
	remove: 'Hapus',
	removing: 'Menghapus…',
	removed: (label: string) => `${label} dihapus: aplikasi itu harus masuk lagi.`
} satisfies ClientsStrings;
