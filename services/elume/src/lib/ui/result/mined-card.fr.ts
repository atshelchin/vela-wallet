/**
 * Les mots de la carte pour une transaction confirmée, en français (gabarits que `mined-card.ts`
 * lie). `{status|…}` est le mot de statut en minuscules, en cours de phrase ; les statuts sont
 * dits d’une transaction (féminin).
 */
import type { MinedCardTemplates } from './mined-card.ts';

export const MINED_CARD_FR = {
	status: {
		Succeeded: 'Réussie',
		Failed: 'Échouée',
		Pending: 'Pas encore confirmée',
		NotRead: 'Reçu non lu'
	},
	fee: 'frais: {fee}',
	moment: {
		before: 'sur l’état juste avant sa confirmation',
		blockStart:
			'sur l’état au début du bloc {block} (sans appliquer {n|one:la transaction qui la précède|many:les {n} transactions qui la précèdent|other:les {n} transactions qui la précèdent})',
		unread: 'l’état juste avant sa confirmation n’a pas pu être lu',
		now: 'sur l’état le plus récent (bloc {block})'
	},
	preface:
		'Déjà confirmée dans le bloc {block} ({status|Succeeded:réussie|Failed:échouée|Pending:pas encore confirmée|NotRead:reçu non lu}); le nonce {nonce} est utilisé: elle ne peut donc pas être renvoyée telle quelle, et le même appel, relancé, peut échouer.',
	rerun: {
		matches: 'identique au résultat sur la blockchain',
		matchesGasNotCompared: 'même résultat que sur la blockchain (gas non comparé)',
		notReproduced:
			'La réexécution ne reproduit pas le résultat de la blockchain: les modifications ci-dessus sont celles de la réexécution et peuvent différer de ce qui s’est passé',
		gasDiffers:
			'Le gas diffère de celui de la blockchain: {run} ici, {chain} sur la blockchain; la réexécution n’est pas exacte',
		blockStart:
			'Non exécutée sur l’état qui la précède immédiatement: le résultat peut différer de celui de la blockchain',
		notCompared: 'Non comparé au résultat de la blockchain',
		original:
			'transaction d’origine sur la blockchain: {status|Succeeded:réussie|Failed:échouée|Pending:pas encore confirmée|NotRead:reçu non lu}'
	},
	receiptDetails: 'Détails du reçu'
} satisfies MinedCardTemplates;
