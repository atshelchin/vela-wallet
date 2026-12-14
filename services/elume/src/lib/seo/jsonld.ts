/**
 * Structured data (schema.org JSON-LD) that is true of the page it is on: every value is
 * something the page itself shows. No ratings or reviews (there are none), no price that is not
 * final (paid plans are priced by the billing provider at run time: only the free in-browser
 * inspection is stated, at 0).
 */
import { REGISTRY, type LocaleCode } from '#lib/locale/registry.ts';
import { absolute, SITE } from './site.ts';

type Node = Record<string, unknown>;

export const ORG_ID = `${SITE}/#org`;
export const WEBSITE_ID = `${SITE}/#website`;
export const APP_ID = `${SITE}/#app`;

/** The graph as the text of a `<script type="application/ld+json">` (nothing in it closes the tag). */
export function jsonLd(nodes: Node[]): string {
	return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes })
		.replace(/</g, '\\u003c')
		.replace(/>/g, '\\u003e')
		.replace(/&/g, '\\u0026');
}

export const organization = (): Node => ({
	'@type': 'Organization',
	'@id': ORG_ID,
	name: 'Elume',
	url: `${SITE}/`,
	logo: `${SITE}/logo.svg`
});

export const website = (locale: LocaleCode, description: string): Node => ({
	'@type': 'WebSite',
	'@id': WEBSITE_ID,
	name: 'Elume',
	url: absolute(locale, '/'),
	description,
	inLanguage: REGISTRY[locale].htmlLang,
	publisher: { '@id': ORG_ID }
});

/** The in-browser inspector, with the one offer the site states as final: it is free. */
export const webApplication = (
	locale: LocaleCode,
	{ description, free }: { description: string; free: string }
): Node => ({
	'@type': 'WebApplication',
	'@id': APP_ID,
	name: 'Elume',
	url: absolute(locale, '/inspect'),
	description,
	applicationCategory: 'UtilitiesApplication',
	operatingSystem: 'Any (web browser)',
	browserRequirements: 'Requires JavaScript and WebAssembly',
	inLanguage: REGISTRY[locale].htmlLang,
	isAccessibleForFree: true,
	offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD', description: free },
	publisher: { '@id': ORG_ID }
});

/** Home › … › the page (the last item has no URL: it is the page itself). */
export const breadcrumbs = (
	locale: LocaleCode,
	items: readonly { name: string; path?: string }[]
): Node => ({
	'@type': 'BreadcrumbList',
	itemListElement: items.map((it, i) => ({
		'@type': 'ListItem',
		position: i + 1,
		name: it.name,
		...(it.path ? { item: absolute(locale, it.path) } : {})
	}))
});

/** A list of pages shown on the page (the cases index). */
export const itemList = (
	locale: LocaleCode,
	items: readonly { name: string; path: string }[]
): Node => ({
	'@type': 'ItemList',
	itemListElement: items.map((it, i) => ({
		'@type': 'ListItem',
		position: i + 1,
		name: it.name,
		url: absolute(locale, it.path)
	}))
});

export interface ArticleFacts {
	path: string;
	headline: string;
	description: string;
	/** ISO time the page's content was made (a case: its recording). */
	published: string;
	modified: string;
	/** Source URLs the page cites and links. */
	citations: readonly string[];
	image: string;
}

export const article = (locale: LocaleCode, a: ArticleFacts): Node => ({
	'@type': 'Article',
	'@id': `${absolute(locale, a.path)}#article`,
	mainEntityOfPage: absolute(locale, a.path),
	// Google shows at most 110 characters of a headline.
	headline:
		[...a.headline].length > 110 ? `${[...a.headline].slice(0, 109).join('')}…` : a.headline,
	description: a.description,
	image: a.image,
	datePublished: a.published,
	dateModified: a.modified,
	inLanguage: REGISTRY[locale].htmlLang,
	author: { '@id': ORG_ID },
	publisher: { '@id': ORG_ID },
	...(a.citations.length ? { citation: [...a.citations] } : {})
});
