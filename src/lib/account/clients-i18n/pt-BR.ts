/** The account page's client rows, Português (Brasil) (the shape is en.ts's). */
import type { ClientsStrings } from './en.ts';

export const clientsPtBr = {
	title: 'Apps conectados',
	lede: 'Apps que pedem explicações ao Elume em seu nome. Usam seus pontos; não podem comprar nem mudar nada.',
	none: 'Nenhum app conectado.',
	app: 'App',
	firstUsed: 'Primeiro uso',
	lastUsed: 'Último uso',
	remove: 'Remover',
	removing: 'Removendo…',
	removed: (label: string) => `${label} foi removido: ele precisa entrar de novo.`
} satisfies ClientsStrings;
