// The sub3 specification (docs/INTERFACES.md, the one source of truth) as served by the site: raw at /spec.md and
// rendered to HTML, with a table of contents, at /spec.
import { Marked, type Tokens } from 'marked';
import raw from '../../../docs/INTERFACES.md?raw';

export const spec: string = raw;

export interface TocEntry {
	id: string;
	depth: 2 | 3;
	text: string;
}

/** Plain text of a heading's Markdown: code spans and emphasis unwrapped. */
function plain(markdown: string): string {
	return markdown.replace(/[`*_]/g, '').trim();
}

/**
 * A heading's anchor. Numbered headings use their section number (`## 2.4 Access` → `s2.4`), the numbers code
 * comments cite as §2.4; the others a slug of their text.
 */
export function headingId(markdown: string): string {
	const text = plain(markdown);
	const number = /^(\d+(?:\.\d+)*[a-z]?)\.?\s/.exec(text);
	if (number) return `s${number[1]}`;
	return (
		text
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-|-$/g, '') || 'section'
	);
}

const escapeHtml = (text: string) =>
	text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The specification as HTML, and its h2/h3 headings for the table of contents. The h1 is left to the page. */
export function renderSpec(markdown: string = spec): { html: string; toc: TocEntry[] } {
	const toc: TocEntry[] = [];
	const used = new Set<string>();
	const marked = new Marked({
		gfm: true,
		renderer: {
			heading({ tokens, depth, text }: Tokens.Heading) {
				if (depth === 1) return '';
				let id = headingId(text);
				for (let n = 2; used.has(id); n++) id = `${headingId(text)}-${n}`;
				used.add(id);
				if (depth === 2 || depth === 3) toc.push({ id, depth, text: plain(text) });
				const inner = this.parser.parseInline(tokens);
				return `<h${depth} id="${id}"><a class="anchor" href="#${id}" aria-label="Link to this section">#</a>${inner}</h${depth}>\n`;
			},
			table(token: Tokens.Table) {
				const cell = (c: Tokens.TableCell, tag: 'th' | 'td') => {
					const align = c.align ? ` style="text-align:${c.align}"` : '';
					return `<${tag}${align}>${this.parser.parseInline(c.tokens)}</${tag}>`;
				};
				const head = token.header.some((c) => c.text.trim())
					? `<thead><tr>${token.header.map((c) => cell(c, 'th')).join('')}</tr></thead>`
					: '';
				const body = token.rows
					.map((row) => `<tr>${row.map((c) => cell(c, 'td')).join('')}</tr>`)
					.join('');
				return `<div class="table-wrap"><table>${head}<tbody>${body}</tbody></table></div>\n`;
			},
			code({ text, lang }: Tokens.Code) {
				const language = lang ? ` class="language-${escapeHtml(lang)}"` : '';
				return `<pre><code${language}>${escapeHtml(text)}</code></pre>\n`;
			}
		}
	});
	const html = marked.parse(markdown, { async: false });
	return { html, toc };
}

/** The specification's title: its first h1. */
export const specTitle: string = /^# (.+)$/m.exec(spec)?.[1] ?? 'sub3 Specification';
