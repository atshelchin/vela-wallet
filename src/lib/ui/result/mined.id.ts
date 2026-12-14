/**
 * Kata-kata halaman sendiri tentang transaksi yang sudah masuk blok, dalam Bahasa Indonesia.
 * File milik penulis lokal id.
 */
import type { MinedWords } from './mined.ts';

export const MINED_ID = {
	onChain: 'Di blockchain',
	moment: 'Waktu',
	before: 'Tepat sebelum masuk blok',
	now: 'Jika dikirim sekarang',
	switchLabel: 'Waktu yang dibaca eksekusi ulang',
	lookup: 'Transaksi yang dicari lewat hash-nya',
	choose: 'Pilih jaringan tempat mencari',
	switchExplain:
		'Elume menjalankan ulang transaksi ini untuk menjelaskannya: “Tepat sebelum masuk blok” memutar ulang transaksi pada kondisi blockchain saat itu; “Jika dikirim sekarang” mencobanya pada kondisi blockchain hari ini.',
	nextStep:
		'Untuk melihat izin apa saja yang masih diberikan akun ini hari ini, atau untuk mencabut sebuah izin, cari alamat ini di daftar izin dompet Anda atau di halaman izin token (token approvals) sebuah block explorer.',
	recordedCase: 'Elume menyimpan satu kasus rekaman yang disusun dari transaksi ini.',
	openCase: 'Buka kasusnya'
} satisfies MinedWords;
