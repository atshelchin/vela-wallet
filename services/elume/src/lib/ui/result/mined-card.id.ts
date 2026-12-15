/**
 * Kata-kata kartu untuk transaksi yang sudah masuk blok, dalam Bahasa Indonesia (templat; diikat
 * oleh `mined-card.ts`). Status dibaca sendiri (“Berhasil”) dan di tengah kalimat dalam bentuk
 * `mid` (“berhasil”). File milik penulis lokal id.
 */
import type { MinedCardTemplates } from './mined-card.ts';

export const MINED_CARD_ID = {
	status: {
		Succeeded: 'Berhasil',
		Failed: 'Gagal',
		Pending: 'Belum masuk blok',
		NotRead: 'Bukti transaksi tidak dibaca'
	},
	fee: 'biaya {fee}',
	moment: {
		before: 'pada kondisi tepat sebelum masuk blok',
		blockStart: 'pada kondisi di awal blok {block} ({n} transaksi sebelumnya tidak diterapkan)',
		unread: 'kondisi tepat sebelum masuk blok tidak dapat dibaca',
		now: 'pada kondisi terbaru (blok {block})'
	},
	preface:
		'Sudah masuk blok {block} ({status|Succeeded:berhasil|Failed:gagal|Pending:belum masuk blok|NotRead:bukti transaksi tidak dibaca}); nonce {nonce} sudah terpakai, jadi transaksi ini tidak bisa dikirim lagi apa adanya, dan panggilan yang diulang bisa gagal.',
	rerun: {
		matches: 'sama dengan di blockchain',
		matchesGasNotCompared: 'hasilnya sama dengan di blockchain (gas tidak dibandingkan)',
		notReproduced:
			'Eksekusi ulang tidak menghasilkan ulang hasil di blockchain: perubahan di atas berasal dari eksekusi ulang, dan bisa berbeda dari apa yang benar-benar terjadi',
		gasDiffers:
			'Gas berbeda dari di blockchain: {run} di sini, {chain} di blockchain; eksekusi ulang ini tidak persis sama',
		blockStart:
			'Tidak dijalankan pada kondisi tepat sebelum transaksi ini: hasilnya bisa berbeda dari di blockchain',
		notCompared: 'Tidak dibandingkan dengan hasil di blockchain',
		original:
			'transaksi aslinya di blockchain: {status|Succeeded:berhasil|Failed:gagal|Pending:belum masuk blok|NotRead:bukti transaksi tidak dibaca}'
	},
	receiptDetails: 'Rincian bukti transaksi'
} satisfies MinedCardTemplates;
