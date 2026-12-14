/**
 * Kata-kata Bahasa Indonesia untuk nama identitas (`name.ts`). Nama jaringan dan protokol tidak
 * diterjemahkan dan tidak diberi imbuhan; kepemilikan bahasa Inggris “X's Y” menjadi “Y milik X”.
 */
import type { NameWords } from './name.ts';

export const NAMES_ID = {
	chains: {},
	chain: 'jaringan dengan ID {id}',
	// «{chain}» bisa berupa nama jaringan atau “jaringan dengan ID 5”, jadi diletakkan dalam kurung.
	sameAddress:
		'alamatnya sama dengan {what} di jaringan lain ({chain}), tetapi belum dipastikan bahwa ini kontrak yang sama',
	protocols: [
		[/^Safe's (MultiSend(?:CallOnly)? [\d.]+)$/, 'kontrak kumpulan panggilan milik Safe ({a})'],
		[/^(.+)'s settlement$/, 'settlement {a}'],
		[/^(.+?)'s (.+)$/, '{b} milik {a}']
	]
} satisfies NameWords;
