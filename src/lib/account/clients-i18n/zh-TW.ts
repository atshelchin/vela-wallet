/** The account page's client rows, 繁體中文（台灣） (the shape is en.ts's). */
import type { ClientsStrings } from './en.ts';

export const clientsZhTw = {
	title: '已登入的應用程式',
	lede: '這些應用程式以你的身分向 Elume 請求解釋，使用你的點數；它們不能購買，也不能變更任何東西。',
	none: '沒有已登入的應用程式。',
	app: '應用程式',
	firstUsed: '首次使用',
	lastUsed: '最近使用',
	remove: '移除',
	removing: '正在移除…',
	removed: (label: string) => `已移除「${label}」：它需要重新登入。`
} satisfies ClientsStrings;
