/** The account page's client rows, Tiếng Việt (the shape is en.ts's). */
import type { ClientsStrings } from './en.ts';

export const clientsVi = {
	title: 'Ứng dụng đã đăng nhập',
	lede: 'Các ứng dụng thay bạn yêu cầu Elume giải thích. Chúng dùng điểm của bạn; chúng không thể mua hay thay đổi gì.',
	none: 'Chưa có ứng dụng nào đăng nhập.',
	app: 'Ứng dụng',
	firstUsed: 'Dùng lần đầu',
	lastUsed: 'Dùng gần nhất',
	remove: 'Gỡ',
	removing: 'Đang gỡ…',
	removed: (label: string) => `Đã gỡ ${label}: ứng dụng phải đăng nhập lại.`
} satisfies ClientsStrings;
