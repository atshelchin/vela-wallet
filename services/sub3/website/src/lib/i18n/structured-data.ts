// Structured data (schema.org JSON-LD) for the home page: what sub3 is and costs, in facts a search engine or an agent
// can check against the contract (docs/INTERFACES.md §1.3), never in claims.
import { PRODUCTION_SITE } from '../docs/sites';
import type { Locale } from './locales';
import { pageUrl } from './seo';

export function structuredData(
	description: string,
	offer: string,
	locale: Locale
): Record<string, unknown>[] {
	const home = pageUrl('/', locale, PRODUCTION_SITE);
	return [
		{
			'@context': 'https://schema.org',
			'@type': 'Organization',
			'@id': `${PRODUCTION_SITE}/#organization`,
			name: 'sub3',
			url: `${PRODUCTION_SITE}/`,
			logo: `${PRODUCTION_SITE}/brand/sub3-512.png`
		},
		{
			'@context': 'https://schema.org',
			'@type': 'WebSite',
			'@id': `${PRODUCTION_SITE}/#website`,
			name: 'sub3',
			url: home,
			inLanguage: locale,
			publisher: { '@id': `${PRODUCTION_SITE}/#organization` }
		},
		{
			'@context': 'https://schema.org',
			'@type': 'SoftwareApplication',
			name: 'sub3',
			url: home,
			description,
			inLanguage: locale,
			applicationCategory: 'DeveloperApplication',
			operatingSystem: 'Web',
			publisher: { '@id': `${PRODUCTION_SITE}/#organization` },
			offers: {
				'@type': 'Offer',
				price: '20.00',
				priceCurrency: 'USD',
				description: offer
			}
		}
	];
}
