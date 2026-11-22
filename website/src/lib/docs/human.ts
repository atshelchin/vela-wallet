// The step-by-step guide for people, served at /docs: human.md rendered to HTML at build time with anchored
// headings and copyable code blocks. Like llms.txt (guide.ts), it is the same on production and the sandbox and
// names both; only local development replaces the production URLs with its own.
import { Marked, Renderer, type Tokens } from 'marked';
import raw from './human.md?raw';
import type { Locale } from '../i18n/locales';
import { EN } from '../i18n/catalog';
import { localize } from './guide';
import { API, SITE, LOCAL, LOCAL_ANVIL } from '../config';
import { PRODUCTION_SITE, SANDBOX_SITE } from './sites';

export interface Heading {
	id: string;
	text: string;
}

export interface Rendered {
	title: string;
	html: string;
	/** The second-level headings, in order. */
	toc: Heading[];
	/** The anchor of every heading below the title, in order. */
	anchors: string[];
}

/** The words written into each code block's caption, in the page's language (docs.copy, docs.copyLabel). */
export interface CodeLabels {
	/** The Copy button's text. */
	copy: string;
	/** Its aria-label. */
	copyLabel: string;
}

const ENGLISH_LABELS: CodeLabels = { copy: EN.docs.copy, copyLabel: EN.docs.copyLabel };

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
		.replaceAll('%SANDBOX_SITE%', SANDBOX_SITE);
}

/**
 * `ids`: the anchors to use, heading by heading. A translation keeps the English anchors (render() of human.md gives
 * them), so that /ja/docs#register-your-handle works like /docs#register-your-handle; a test checks that every
 * translation has the same headings, in the same order and at the same depth. `labels`: the Copy button's words.
 */
export function render(
	markdown: string,
	ids?: string[],
	labels: CodeLabels = ENGLISH_LABELS
): Rendered {
	const toc: Heading[] = [];
	const anchors: string[] = [];
	let index = 0;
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
				let id = ids?.[index++] ?? slug(text);
				if (!ids) for (let n = 2; used.has(id); n++) id = `${slug(text)}-${n}`;
				used.add(id);
				anchors.push(id);
				if (depth === 2) toc.push({ id, text });
				return `<h${depth} id="${id}"><a class="anchor" href="#${id}">${inner}</a></h${depth}>\n`;
			},
			code({ text, lang }: Tokens.Code) {
				const language = (lang ?? '').split(/\s/)[0];
				return (
					`<figure class="code"><figcaption><span>${escape(language || 'text')}</span>` +
					`<button type="button" class="copy" aria-label="${escape(labels.copyLabel)}">${escape(labels.copy)}</button></figcaption>` +
					`<pre><code>${escape(text)}</code></pre></figure>\n`
				);
			},
			table(token: Tokens.Table) {
				return `<div class="table-wrap">${base.table.call(this, token)}</div>\n`;
			}
		}
	});
	const html = marked.parse(markdown, { async: false });
	return { title, html, toc, anchors };
}

const local = LOCAL ? { api: API, site: SITE } : undefined;

export const human: Rendered = render(localizeHuman(raw, local));

/** The guide's translations, human.<locale>.md beside human.md. */
export const translations = import.meta.glob<string>('./human.*.md', {
	query: '?raw',
	import: 'default',
	eager: true
});

/**
 * The guide in `locale`, or in English while it has no translation; either way with the Copy buttons in `labels`
 * (the page's language).
 */
export function humanIn(
	locale: Locale,
	labels: CodeLabels = ENGLISH_LABELS
): Rendered & { translated: boolean } {
	if (locale === 'en') return { ...human, translated: true };
	const source = translations[`./human.${locale}.md`];
	return {
		...render(localizeHuman(source ?? raw, local), human.anchors, labels),
		translated: !!source
	};
}
