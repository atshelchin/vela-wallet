/** The account page's client rows, Français (the shape is en.ts's). */
import type { ClientsStrings } from './en.ts';

export const clientsFr = {
	title: 'Applis connectées',
	lede: 'Les applis qui demandent des explications à Elume en votre nom. Elles utilisent vos points\u202f; elles ne peuvent rien acheter ni modifier.',
	none: 'Aucune appli connectée.',
	app: 'Appli',
	firstUsed: 'Première utilisation',
	lastUsed: 'Dernière utilisation',
	remove: 'Retirer',
	removing: 'Retrait…',
	removed: (label: string) => `${label} a été retirée\u00a0: elle devra se reconnecter.`
} satisfies ClientsStrings;
