/**
 * Argumen yang dibaca sebagai jumlah (langkah ① dan kartu), dalam Bahasa Indonesia: jumlah dalam
 * unit mentah, dan alasan dibaca demikian. File milik penulis lokal id (docs/locales.md).
 */
import type { InferredText } from './inferred.ts';

export const INFERRED_ID = {
	raw: '{n}{at|true: token dari kontrak {token}|false:}; desimalnya tidak dapat ditentukan',
	because: {
		out: 'dalam eksekusi ini, tepat sejumlah ini dari token tersebut keluar dari {@who|signer:Anda|observer:pengirim}',
		in: 'dalam eksekusi ini, tepat sejumlah ini dari token tersebut masuk ke {@who|signer:Anda|observer:pengirim}',
		least:
			'dibaca bersama jumlah yang diterima dalam eksekusi ini (argumen jumlah minimum yang diterima)'
	}
} satisfies InferredText;
