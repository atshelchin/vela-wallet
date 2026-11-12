// The step-by-step guide for people, served at /docs: human.md rendered to HTML at build time with anchored
// headings and copyable code blocks. Like llms.txt (guide.ts), it is the same on production and the sandbox and
// names both; only local development replaces the production URLs with its own.
import { Marked, Renderer, type Tokens } from 'marked';
import raw from './human.md?raw';
import { localize } from './guide';
import { API, SITE, LOCAL, LOCAL_ANVIL } from '../config';
import { PRODUCTION_API, PRODUCTION_SITE, SANDBOX_SITE } from './sites';

export interface Heading {
	id: string;
	text: string;
}

export interface Rendered {
	title: string;
	html: string;
	/** The second-level headings, in order. */
	toc: Heading[];
}

const escape = (text: string) =>
	text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const plain = (html: string) =>
	html
		.replace(/<[^>]+>/g, '')
		.replace(/&amp;/g, '&')
		.replace(/&#39;/g, "'")
		.replace(/&quot;/g, '"');

/** "1. Register your handle" → "register-your-handle": anchors survive renumbering. */
export function slug(text: string): string {
	return text
		.toLowerCase()
		.replace(/^\d+\.\s*/, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
}

/** Fill the links that name a network on purpose; with `local`, first replace the production URLs with its own. */
export function localizeHuman(source: string, local?: { api: string; site: string }): string {
	const text = local
		? localize(source, {
				api: local.api,
				site: local.site,
				chainId: LOCAL_ANVIL ? 31337 : 5042002,
				note: ''
			})
		: source;
	return text
		.replaceAll('%PRODUCTION_SITE%', PRODUCTION_SITE)
		.replaceAll('%PRODUCTION_API%', PRODUCTION_API)
		.replaceAll('%SANDBOX_SITE%', SANDBOX_SITE);
}

export function render(markdown: string): Rendered {
	const toc: Heading[] = [];
	const used = new Set<string>();
	let title = '';
	const base = new Renderer();
	const marked = new Marked({
		gfm: true,
		renderer: {
			heading({ tokens, depth }: Tokens.Heading) {
				const inner = this.parser.parseInline(tokens);
				const text = plain(inner);
				if (depth === 1) {
					title = text;
					return `<h1>${inner}</h1>\n`;
				}
				let id = slug(text);
				for (let n = 2; used.has(id); n++) id = `${slug(text)}-${n}`;
				used.add(id);
				if (depth === 2) toc.push({ id, text });
				return `<h${depth} id="${id}"><a class="anchor" href="#${id}">${inner}</a></h${depth}>\n`;
			},
			code({ text, lang }: Tokens.Code) {
				const language = (lang ?? '').split(/\s/)[0];
				return (
					`<figure class="code"><figcaption><span>${escape(language || 'text')}</span>` +
					`<button type="button" class="copy" aria-label="Copy code">Copy</button></figcaption>` +
					`<pre><code>${escape(text)}</code></pre></figure>\n`
				);
			},
			table(token: Tokens.Table) {
				return `<div class="table-wrap">${base.table.call(this, token)}</div>\n`;
			}
		}
	});
	const html = marked.parse(markdown, { async: false });
	return { title, html, toc };
}

export const human: Rendered = render(
	localizeHuman(raw, LOCAL ? { api: API, site: SITE } : undefined)
);
