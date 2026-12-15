/** Teks panel AirKeys, bahasa Indonesia (strukturnya: lihat en.ts). */
import type { AirKeysStrings } from './en.ts';

export const airkeysId = {
	title: 'Permintaan tanda tangan AirKeys',
	digits: {
		label: 'Cocokkan dengan ponsel Anda',
		compare: 'Ponsel menampilkan digit awal dari apa yang ditandatanganinya. Keduanya harus sama.',
		how: 'dihitung di sini oleh Elume dari permintaan'
	},
	what: {
		safeTx: 'Transaksi Safe',
		typed: (type: string) => `Data bertipe: ${type}`,
		message: 'Pesan (personal_sign)',
		messageHex: 'Pesan sebagai byte (bukan teks yang dapat dicetak)',
		safe: 'Safe',
		contract: 'Kontrak verifikasi',
		chain: 'Jaringan',
		chainHow: 'dinamai dari chainId yang ditandatangani',
		safeTxHash: 'Digest ini adalah safeTxHash transaksi ini.',
		safeTxHashHow:
			'hash transaksi menurut Safe sendiri; bergantung pada kontrak yang memang Safe (v1.3.0 atau lebih baru), yang tidak diperiksa di sini'
	},
	signer: {
		label: (index: number) => `Ditandatangani dengan akun AirKeys #${index}`,
		eoa: 'akun biasa (EOA)',
		how: 'permintaan menyebutnya; ponsel hanya menandatangani jika ini memang akunnya sendiri pada nomor itu'
	},
	proves: {
		title: 'Yang dibuktikan oleh digit yang sama',
		yes: 'Ponsel akan menandatangani data yang dibaca Elume di sini.',
		no: 'Elume tidak dapat melihat ponsel, jadi tidak dapat mengetahui apakah ponsel memindai kode yang sama ini. Delapan digit hanyalah pemeriksaan singkat: orang yang berniat bisa membuat data lain yang diawali digit yang sama.',
		not: 'Digit ini tidak mengatakan apa pun tentang apa yang dilakukan data. Laporan di bawah menjelaskannya.'
	},
	details: {
		title: 'Digest dan apa yang dijelaskan Elume',
		digest: 'Digest lengkap',
		typedHow: 'EIP-712: keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message))',
		messageHow: 'EIP-191: keccak256("\\x19Ethereum Signed Message:\\n" ‖ panjang ‖ pesan)',
		copy: 'Salin digest',
		id: 'ID permintaan',
		checks: (method: string) =>
			`Elume menjelaskannya di bawah sebagai ${method} dari akun ini. Jika disusun ulang dari permintaan itu, digest-nya sama.`,
		checksHow: 'digest dihitung ulang dari permintaan untuk mesin',
		checksFailed:
			'Jika disusun ulang dari permintaan yang akan diberikan Elume ke mesinnya, digest-nya tidak sama, jadi Elume tidak menjelaskannya.',
		threshold:
			'Tanda tangan satu pemilik tidak mengeksekusinya. Safe mengeksekusinya setelah cukup banyak pemilik (ambang batasnya) menandatangani. Laporan di bawah membaca pemilik, ambang batas, dan nonce dari blockchain bila memungkinkan.',
		request: 'Permintaan yang diberikan ke mesin',
		below:
			'Di bawah ini laporan Elume yang biasa untuk permintaan itu. Setiap pernyataannya membawa labelnya sendiri.'
	},
	stopped: {
		head: 'Ini permintaan AirKeys, tetapi tidak valid. Ponsel menolaknya.',
		reason: 'Alasan',
		rule: 'Diperiksa di sini oleh Elume, menurut aturan protokol AirKeys. Tidak ada yang ditandatangani, jadi tidak ada digit untuk dicocokkan.',
		why: {
			too_large: 'Permintaan lebih besar dari 1 MiB.',
			not_json: 'Permintaan bukan satu objek JSON dalam UTF-8.',
			member_twice: 'Sebuah objek memiliki anggota yang sama dua kali.',
			bad_number:
				'Angka JSON yang bukan bilangan bulat hingga 2^53 − 1 (tulis angka yang lebih besar sebagai string).',
			lone_surrogate: 'Sebuah teks memiliki escape surrogate tunggal, yang bukan karakter.',
			null_field: 'Ada kolom yang bernilai null.',
			version: 'Hanya versi 1 protokol ("airkeys": 1) yang dibaca.',
			type: 'Elume hanya membaca permintaan AirKeys "evm-sign".',
			unknown_field: 'Kolom yang tidak didefinisikan protokol.',
			missing_field: 'Kolom yang diwajibkan protokol tidak ada.',
			bad_id: 'id harus terdiri dari 1 sampai 64 huruf, angka, "_" atau "-".',
			bad_from: '"from" harus berupa objek dengan "index" dan "address".',
			bad_index: 'Nomor akun harus bilangan bulat dari 0 sampai 2147483647.',
			bad_address: 'Alamat bukan 0x dan 40 digit heksadesimal.',
			bad_checksum: 'Huruf besar dan kecil pada alamat tidak cocok dengan checksum EIP-55-nya.',
			both_payloads: 'Ada "typedData" sekaligus "message": satu permintaan memuat tepat satu.',
			no_payload: 'Tidak ada "typedData" maupun "message": tidak ada yang perlu ditandatangani.',
			bad_message:
				'Pesan harus berupa 0x dan heksadesimal huruf kecil, dua digit per byte, minimal satu byte.',
			bad_typed_data:
				'Data bertipe ini tidak dapat di-hash dengan cara eth_signTypedData_v4 meng-hash-nya.'
		} as Record<string, string>
	},
	privacy:
		'Membaca permintaan ini dan menghitung digest-nya dilakukan di halaman ini: permintaan tidak dikirim ke server Elume. Untuk menjelaskan apa yang dilakukannya, Elume membaca blockchain seperti untuk permintaan lain.',
	privacyLink: 'Apa yang dikirim, dan ke mana'
} satisfies AirKeysStrings;
