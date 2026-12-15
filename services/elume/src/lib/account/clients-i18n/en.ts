/**
 * The account page's client rows (src/lib/account/Clients.svelte), English: the apps signed in
 * with a client credential (docs/api.md "Client credentials"). Plain text, shown as written;
 * entries that take a value are functions. Every locale has its own file (docs/locales.md §2).
 */
export const clientsEn = {
	title: 'Apps signed in',
	lede: 'Apps that ask Elume for explanations as you. They use your points; they cannot buy or change anything.',
	none: 'No app is signed in.',
	app: 'App',
	firstUsed: 'First used',
	lastUsed: 'Last used',
	remove: 'Remove',
	removing: 'Removing…',
	removed: (label: string) => `${label} was removed: it must sign in again.`
};

export type ClientsStrings = typeof clientsEn;
