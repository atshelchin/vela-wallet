/** The account page's client rows, Русский (the shape is en.ts's). */
import type { ClientsStrings } from './en.ts';

export const clientsRu = {
	title: 'Приложения со входом',
	lede: 'Приложения, которые запрашивают у Elume объяснения от вашего имени. Они тратят ваши баллы; покупать и менять что-либо они не могут.',
	none: 'Ни одно приложение не выполнило вход.',
	app: 'Приложение',
	firstUsed: 'Первое использование',
	lastUsed: 'Последнее использование',
	remove: 'Удалить',
	removing: 'Удаление…',
	removed: (label: string) => `Приложение ${label} удалено: ему нужно войти снова.`
} satisfies ClientsStrings;
