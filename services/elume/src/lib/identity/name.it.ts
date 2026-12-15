/**
 * I nomi delle identità (`name.ts`) in italiano: il nome di un protocollo in lista resta com’è,
 * con il prodotto prima e il protocollo dopo «di» («Universal Router v2 di Uniswap»: «di» non si
 * elide e non si unisce all’articolo, quindi va bene per ogni nome); una rete senza nome, con il
 * suo chain ID; e la frase per l’indirizzo di un protocollo in lista su una rete che la sua lista
 * non copre.
 */
import type { NameWords } from './name.ts';

export const NAMES_IT = {
	chains: {},
	chain: 'rete con chain ID {id}',
	// {chain} è il nome di una rete o «rete con chain ID 5»; {what}, il nome di un protocollo:
	// entrambi dopo un nome italiano o tra parentesi.
	sameAddress:
		'stesso indirizzo del contratto {what} su un’altra rete ({chain}); non è confermato che sia lo stesso contratto',
	protocols: [
		[/^Safe's (MultiSend(?:CallOnly)? [\d.]+)$/, '{a} di Safe (contratto per gruppi di chiamate)'],
		[/^(.+)'s settlement$/, 'contratto di regolamento di {a}'],
		[/^(.+?)'s (.+)$/, '{b} di {a}']
	]
} satisfies NameWords;
