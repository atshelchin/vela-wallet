/**
 * Les mots français des formateurs communs (`gist-amount.ts`, `integer.ts`) : les précisions
 * d’un montant et la longueur d’un grand entier, en gabarits. Un montant est un nombre suivi de son
 * symbole, sans abréviation (k, M, Md) : « au moins 1 000 USDT », « environ 0,5 ETH ». « Au
 * moins » et « au plus » ne s’échangent jamais ; « sans plafond » porte sur le montant, jamais
 * sur la durée, et se lit aussi bien seul dans une case que dans une phrase (« dépenser sans
 * plafond »).
 */
import type { FormatWords } from './words.ts';

export const FORMAT_FR = {
	amount: {
		unlimited: 'sans plafond',
		raw: '{n} (unités brutes)',
		near: 'environ {n}',
		atLeast: 'au moins {n}',
		atMost: 'au plus {n}',
		increase: '{n} de plus'
	},
	longInteger: '{ty} · {n} {n|one:chiffre|many:de chiffres|other:chiffres}'
} satisfies FormatWords;
