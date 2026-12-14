/**
 * Ortak biçimlendiricilerin Türkçe sözcükleri (`gist-amount.ts`, `integer.ts`): bir tutarın
 * niteleyicileri ve uzun bir tam sayının uzunluğu, şablon olarak (`#lib/locale/text/template.ts`).
 * Tutar sayı ve semboldür; ek almaz, kısaltılmaz (bin, mn yok): “en az 1.000 USDT”, “yaklaşık
 * 0,5 ETH”. “En az” ile “en fazla” asla yer değiştirmez; “sınırsız” tutarla ilgilidir, süreyle
 * değil.
 */
import type { FormatWords } from './words.ts';

export const FORMAT_TR = {
	amount: {
		unlimited: 'sınırsız',
		raw: '{n} (ham birim)',
		near: 'yaklaşık {n}',
		atLeast: 'en az {n}',
		atMost: 'en fazla {n}',
		increase: '{n} daha fazla'
	},
	// Sayı burada bir dize olarak gelir; sayıdan sonra ad tekil kalır.
	longInteger: '{ty} · {n} basamak'
} satisfies FormatWords;
