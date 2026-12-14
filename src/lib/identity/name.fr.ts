/**
 * Noms d’identités (`name.ts`) en français : le nom d’un protocole répertorié reste tel quel, le
 * produit d’abord et le protocole entre parenthèses (« Universal Router v2 (Uniswap) »), car
 * « d’Uniswap » / « de Permit2 » dépendrait de la première lettre du nom ; une chaîne sans nom, par
 * son ID ; et la phrase pour l’adresse d’un protocole répertorié sur une chaîne que sa liste ne
 * couvre pas.
 */
import type { NameWords } from './name.ts';

export const NAMES_FR = {
	chains: {},
	chain: 'chaîne {id}',
	// {chain} est le nom d’un réseau ou « chaîne 5 » ; {what}, le nom d’un protocole : tous deux après
	// un nom français ou entre parenthèses.
	sameAddress:
		'même adresse que celle du contrat {what} sur un autre réseau ({chain}); il n’est pas confirmé qu’il s’agisse du même contrat',
	protocols: [
		[/^Safe's (MultiSend(?:CallOnly)? [\d.]+)$/, 'bibliothèque Safe de lots d’appels ({a})'],
		[/^(.+)'s settlement$/, 'contrat de règlement ({a})'],
		[/^(.+?)'s (.+)$/, '{b} ({a})']
	]
} satisfies NameWords;
