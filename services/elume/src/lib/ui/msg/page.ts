/**
 * What a statement row shows, with its message (core round 24) worded first: the row's value as
 * the locale's sentence where the core sends a message, else as the page words it today
 * (`wordRow`: typed details, fixed text, the core's English marked "原文"). And the two scans the
 * language gate holds every page to: own-prose English on a Chinese page, Chinese on an English one,
 * outside quoted third-party words and identifiers.
 */
import type { Report } from '#lib/core/inspect.ts';
import type { Row } from '../result/layers.ts';
import { wordRow, type WordedRow } from '../result/rows.ts';
import { msgParts, msgTextOf, type Part } from './render.ts';
import type { LangKey } from '#lib/locale/registry.ts';

export interface PageRow extends WordedRow {
	/** The value's parts where a message words it (quotes and identifiers kept apart). */
	parts: Part[] | null;
}

/** A row's label and value as the page shows them, its message worded where it has one. */
export function pageRow(r: Row, code: LangKey, intl: string, report?: Report | null): PageRow {
	const w = wordRow(r, code, intl, report);
	if (!r.msg) return { ...w, parts: null };
	const parts = msgParts(r.msg, code, intl);
	const text = msgTextOf(parts);
	return { label: w.label, value: { text, lang: intl, original: false }, parts };
}

/** The text a scan reads: own words only (quotes, identifiers, hex, code and URLs out). */
export function ownText(text: string, parts: Part[] | null = null): string {
	const own = parts
		? parts.map((p) => (p.kind === 'text' || p.kind === 'amount' ? p.text : ' ')).join('')
		: text;
	return own
		.replace(/“[^”]*”/g, ' ')
		.replace(/"[^"]*"/g, ' ')
		.replace(/`[^`]*`/g, ' ')
		.replace(/https?:\/\/\S+/g, ' ')
		.replace(/0x[0-9a-fA-F…]+/g, ' ')
		.replace(/[A-Za-z_][\w.]*\([^()]*(\([^()]*\)[^()]*)*\)/g, ' ');
}

/** A run of four or more Latin-letter words in a row (own prose in English), or null. */
export function englishRun(text: string): string | null {
	const m = /(?:\b[A-Za-z][a-z'’-]*\b[ ,;:]+){3,}\b[A-Za-z][a-z'’-]*\b/.exec(text);
	return m ? m[0] : null;
}

/** Chinese characters or full-width punctuation, or null. */
export function cjk(text: string): string | null {
	const m = /[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]+/.exec(text);
	return m ? m[0] : null;
}
