/**
 * Türkçe ad sözcükleri (`name.ts`). Ağ ve protokol adları çevrilmez, ek almaz, harf
 * çevirisiyle yazılmaz: hâl ekini adın ardındaki Türkçe sözcük taşır (“CoW Protocol takas
 * sözleşmesi”). İngilizcedeki “X's Y” iyelik yapısı, Türkçenin belirtisiz ad tamlaması olur
 * (“Uniswap Router”), adın kendisine ek getirmeden.
 */
import type { NameWords } from './name.ts';

export const NAMES_TR = {
	chains: {},
	// Bir ağın adı yoksa kimliğiyle: cümlede bir ad gibi durur (“Zincir 8453 ağında”).
	chain: 'Zincir {id}',
	// “{chain}” bir ağ adı ya da “Zincir 5”; eki ardındaki “ağ” sözcüğü alır.
	sameAddress: '{chain} ağındaki {what} ile aynı adres (aynı sözleşme olduğu doğrulanmadı)',
	protocols: [
		[/^Safe's (MultiSend(?:CallOnly)? [\d.]+)$/, 'Safe {a} sözleşmesi'],
		[/^(.+)'s settlement$/, '{a} takas sözleşmesi'],
		[/^(.+?)'s (.+)$/, '{a} {b}']
	]
} satisfies NameWords;
