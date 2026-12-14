/** The account page's client rows, Español (México) (the shape is en.ts's). */
import type { ClientsStrings } from './en.ts';

export const clientsEsMx = {
	title: 'Apps con sesión iniciada',
	lede: 'Apps que piden explicaciones a Elume en tu nombre. Usan tus puntos; no pueden comprar ni cambiar nada.',
	none: 'No hay apps con sesión iniciada.',
	app: 'App',
	firstUsed: 'Primer uso',
	lastUsed: 'Último uso',
	remove: 'Quitar',
	removing: 'Quitando…',
	removed: (label: string) => `Se quitó ${label}: tendrá que iniciar sesión de nuevo.`
} satisfies ClientsStrings;
