/**
 * The links section of /llms.txt (the llms.txt convention: Markdown links to the pages an agent
 * may read): the site's indexable pages, every recorded case with its one-line description, the
 * same pages in each other live language, and the machine files. English, like the rest of the
 * file: it is for agents, not a page for people.
 */
import { DEFAULT_LOCALE, LIVE_LOCALES, REGISTRY } from '#lib/locale/registry.ts';
import { localePath } from '#lib/locale/url.ts';
import { showcaseEn } from '#lib/ui/i18n/showcase/en.ts';
import { CASES } from '#lib/ui/showcase/cases.ts';

/** A case's English title and line, without the count its card fills in from the recording. */
const caseLine = (id: string) => {
	const w = showcaseEn.items[id];
	const clean = (s: string) =>
		s
			.replace(/\s*\{n\}\s*/g, ' ')
			.replace(/\s+/g, ' ')
			.trim();
	return w ? { title: clean(w.title), line: clean(w.line) } : { title: id, line: '' };
};

export function llmsLinks(origin: string): string {
	const at = (path: string) => `${origin}${path === '/' ? '/' : path}`;
	const cases = CASES.map((c) => {
		const { title, line } = caseLine(c.id);
		return `- [${title}](${at(`/cases/${c.id}`)})${line ? `: ${line}` : ''}`;
	});
	const others = LIVE_LOCALES.filter((l) => l !== DEFAULT_LOCALE).map(
		(l) =>
			`- [${REGISTRY[l].name}](${at(localePath(l, '/'))}): every page in ${l}, under /${REGISTRY[l].prefix}/`
	);
	return `## Pages

- [Inspect a request in your browser](${at('/inspect')}): free, no account; the report is worked out in the browser
- [Cases](${at('/cases')}): real signing requests, each beside Elume's recorded reading
- [Developers](${at('/docs')}): the HTTP API, x402, the embeddable report, deep links, the evidence model
- [Where your data goes](${at('/privacy')}): every service a page or an inspection contacts, and what is sent

## Cases

${cases.join('\n')}

## Other languages

${others.join('\n')}

## Machine-readable

- [OpenAPI](${at('/api/v1/openapi.json')})
- [Closed vocabularies](${at('/api/v1/tables.json')})
- [Configuration](${at('/api/v1/config')}): billing, models, every contacted host, prices
- [Sitemap](${at('/sitemap.xml')})
`;
}
