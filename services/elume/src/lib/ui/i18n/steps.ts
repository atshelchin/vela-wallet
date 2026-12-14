/**
 * The core's progress lines ("Reading the latest block…") and a few
 * common fact values, in the interface's language. Patterns like the
 * core-titles catalogue: `{}` stands for the core's value, placed with
 * `{0}`, `{1}`… untouched. A line with no entry stays the core's English
 * (shown with its original mark by the caller).
 */
import { STEPS_EN } from './steps.en.ts';
import { STEPS_ZH } from './steps.zh.ts';
import { STEPS_ID } from './steps.id.ts';
import { STEPS_VI } from './steps.vi.ts';
import { STEPS_KO } from './steps.ko.ts';
import { STEPS_JA } from './steps.ja.ts';
import { STEPS_IT } from './steps.it.ts';
import { STEPS_TR } from './steps.tr.ts';
import { STEPS_ES_MX } from './steps.es-MX.ts';
import { STEPS_FR } from './steps.fr.ts';
import { STEPS_DE } from './steps.de.ts';
import { STEPS_PT_BR } from './steps.pt-BR.ts';
import { STEPS_ZH_HK } from './steps.zh-HK.ts';
import { STEPS_RU } from './steps.ru.ts';
import { STEPS_ZH_TW } from './steps.zh-TW.ts';
import { say } from '#lib/locale/text/say.ts';
import type { LangKey } from '#lib/locale/registry.ts';

export interface StepWords {
	/** Each core line (its English, `{}` for a value) and the locale's line (`{0}`, `{1}`…). */
	lines: Record<string, string>;
	/** "Compiling X … in the browser…", said shortly; null: the core's own line. */
	compiling: string | null;
	/** "{n} of the chain's native coin (18 decimals)" (a template); null: the core's own line. */
	nativeUnit: string | null;
}

/** Every served locale's table; the core's language (English) has no entries of its own. */
const TABLES: Record<LangKey, StepWords> = {
	en: STEPS_EN,
	zh: STEPS_ZH,
	id: STEPS_ID,
	vi: STEPS_VI,
	ko: STEPS_KO,
	ja: STEPS_JA,
	it: STEPS_IT,
	tr: STEPS_TR,
	'es-MX': STEPS_ES_MX,
	fr: STEPS_FR,
	de: STEPS_DE,
	'pt-BR': STEPS_PT_BR,
	'zh-HK': STEPS_ZH_HK,
	ru: STEPS_RU,
	'zh-TW': STEPS_ZH_TW
};
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const compiled: Record<string, { re: RegExp; template: string }[]> = {};
function patterns(code: LangKey) {
	compiled[code] ??= Object.entries(TABLES[code].lines)
		.filter(([k]) => k.includes('{}'))
		// The most specific (most literal text) first: "… for the implementation…" before "…".
		.sort(([a], [b]) => b.replaceAll('{}', '').length - a.replaceAll('{}', '').length)
		.map(([k, template]) => ({
			re: new RegExp(`^${k.split('{}').map(escape).join('(.*?)')}$`),
			template
		}));
	return compiled[code];
}

/** The line in the interface's language, or null when it has no entry (the caller keeps the English). */
export function stepText(text: string, code: LangKey): string | null {
	const t = TABLES[code];
	if (t.lines[text]) return t.lines[text];
	for (const { re, template } of patterns(code)) {
		const m = re.exec(text);
		if (m) return template.replace(/\{(\d+)\}/g, (_, i) => m[Number(i) + 1] ?? '');
	}
	// "Compiling X, as Y serves its sources, with solc V in the browser…": said shortly.
	if (t.compiling && /^Compiling .+ in the browser.*…$/.test(text)) return t.compiling;
	// A value with its unit, "1 of the chain's native coin (18 decimals)".
	const unit = /^(.+?) of the chain's native coin \(18 decimals\)$/.exec(text);
	if (t.nativeUnit && unit) return say(code, t.nativeUnit, { n: unit[1] });
	return null;
}
