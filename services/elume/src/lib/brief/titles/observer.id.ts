/**
 * Judul core untuk transaksi yang sudah dikirim (pembacanya bukan pengirim), hanya judul yang
 * menyapa penanda tangan dengan “Anda”. Di sini orang ketiga: “pengirim”.
 */
export const OBSERVER_ID: Record<string, string> = {
	'Assets leave your account and nothing comes back':
		'Aset keluar dari akun pengirim tanpa ada yang kembali',
	'Lets another address move all your tokens of a collection':
		'Mengizinkan alamat lain memindahkan semua token milik pengirim dalam satu koleksi',
	'Lets another address move one of your tokens':
		'Mengizinkan alamat lain memindahkan salah satu token milik pengirim'
};
