/** The account page's client rows, 简体中文 (the shape is en.ts's). */
import type { ClientsStrings } from './en.ts';

export const clientsZh = {
	title: '已登录的应用',
	lede: '这些应用以你的身份向 Elume 请求解释，使用你的点数；它们不能购买，也不能更改任何东西。',
	none: '没有已登录的应用。',
	app: '应用',
	firstUsed: '首次使用',
	lastUsed: '最近使用',
	remove: '移除',
	removing: '正在移除…',
	removed: (label: string) => `已移除“${label}”：它需要重新登录。`
} satisfies ClientsStrings;
