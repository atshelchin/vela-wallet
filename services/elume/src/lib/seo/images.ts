/**
 * Link-preview images (Open Graph, 1200×630): for now one static image per live locale, its words
 * in that locale (static/og/<file>; drawn by scripts/og-images.mjs from the landing page's own
 * title). Per-case images would go beside them, built when the cases are recorded
 * (static/og/<prefix>/cases/<id>.png, from the case's title, date and mechanism line), and be
 * passed to `Seo` by the case page.
 */
import type { LiveLocale } from '#lib/locale/registry.ts';
import { SITE } from './site.ts';

/** The default image of each live locale: a new live locale needs its own (a type error until then). */
const DEFAULT_IMAGE = {
	en: 'en.png',
	'zh-CN': 'zh-hans.png'
} as const satisfies Record<LiveLocale, string>;

export interface OgImage {
	url: string;
	width: number;
	height: number;
}

export function ogImage(locale: string): OgImage {
	const file = DEFAULT_IMAGE[locale as LiveLocale] ?? DEFAULT_IMAGE.en;
	return { url: `${SITE}/og/${file}`, width: 1200, height: 630 };
}
