/** The account page's client rows, 한국어 (the shape is en.ts's). */
import type { ClientsStrings } from './en.ts';

export const clientsKo = {
	title: '로그인된 앱',
	lede: '당신으로서 Elume에 설명을 요청하는 앱입니다. 당신의 포인트를 사용하며, 구매하거나 무엇도 바꿀 수 없습니다.',
	none: '로그인된 앱이 없습니다.',
	app: '앱',
	firstUsed: '처음 사용',
	lastUsed: '마지막 사용',
	remove: '삭제',
	removing: '삭제 중…',
	removed: (label: string) => `${label} 앱을 삭제했습니다. 다시 로그인해야 합니다.`
} satisfies ClientsStrings;
