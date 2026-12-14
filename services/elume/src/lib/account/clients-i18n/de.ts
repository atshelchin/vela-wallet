/** The account page's client rows, Deutsch (the shape is en.ts's). */
import type { ClientsStrings } from './en.ts';

export const clientsDe = {
	title: 'Angemeldete Apps',
	lede: 'Apps, die Elume in Ihrem Namen um Erklärungen bitten. Sie verbrauchen Ihre Punkte; kaufen oder ändern können sie nichts.',
	none: 'Keine App ist angemeldet.',
	app: 'App',
	firstUsed: 'Erste Nutzung',
	lastUsed: 'Letzte Nutzung',
	remove: 'Entfernen',
	removing: 'Wird entfernt …',
	removed: (label: string) => `${label} wurde entfernt: Die App muss sich neu anmelden.`
} satisfies ClientsStrings;
