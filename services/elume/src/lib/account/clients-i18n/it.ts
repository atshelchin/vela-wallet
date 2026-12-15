/** The account page's client rows, Italiano (the shape is en.ts's). */
import type { ClientsStrings } from './en.ts';

export const clientsIt = {
	title: 'App con accesso',
	lede: 'Le app che chiedono spiegazioni a Elume a tuo nome. Usano i tuoi punti; non possono comprare né cambiare nulla.',
	none: 'Nessuna app ha effettuato l’accesso.',
	app: 'App',
	firstUsed: 'Primo uso',
	lastUsed: 'Ultimo uso',
	remove: 'Rimuovi',
	removing: 'Rimozione…',
	removed: (label: string) => `${label} rimossa: dovrà accedere di nuovo.`
} satisfies ClientsStrings;
