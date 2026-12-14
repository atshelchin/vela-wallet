/** The account page's client rows, 日本語 (the shape is en.ts's). */
import type { ClientsStrings } from './en.ts';

export const clientsJa = {
	title: 'サインイン中のアプリ',
	lede: 'このアカウントとして Elume に説明を求めるアプリです。このアカウントのポイントを使います。購入も変更もできません。',
	none: 'サインイン中のアプリはありません。',
	app: 'アプリ',
	firstUsed: '初回利用',
	lastUsed: '最終利用',
	remove: '削除',
	removing: '削除中…',
	removed: (label: string) => `${label} を削除しました。もう一度サインインが必要です。`
} satisfies ClientsStrings;
