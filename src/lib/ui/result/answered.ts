/**
 * One rule, in one place: a generic sentence about what was not checked is never shown next to a
 * typed fact on the page that answers it. Each entry names the statement (by its core title and
 * its exact English, so a reworded sentence is the core's again), the typed fact that answers
 * it, and what is shown then: nothing (`hide`), or the sentence with the answer in it.
 */
import type { Report } from '#lib/core/inspect.ts';
import type { Row } from './layers.ts';
import type { LangKey } from '#lib/locale/registry.ts';
import { ANSWERED_EN } from './answered.en.ts';
import { ANSWERED_ZH } from './answered.zh.ts';
import { ANSWERED_ID } from './answered.id.ts';
import { ANSWERED_VI } from './answered.vi.ts';
import { ANSWERED_KO } from './answered.ko.ts';
import { ANSWERED_JA } from './answered.ja.ts';
import { ANSWERED_IT } from './answered.it.ts';
import { ANSWERED_TR } from './answered.tr.ts';
import { ANSWERED_ES_MX } from './answered.es-MX.ts';
import { ANSWERED_FR } from './answered.fr.ts';
import { ANSWERED_DE } from './answered.de.ts';
import { ANSWERED_PT_BR } from './answered.pt-BR.ts';
import { ANSWERED_ZH_HK } from './answered.zh-HK.ts';
import { ANSWERED_RU } from './answered.ru.ts';
import { ANSWERED_ZH_TW } from './answered.zh-TW.ts';
import { typesetEach } from './bind.ts';

/** The page's answer to a statement: hidden, or its sentence in every locale. */
export type Answer = 'hide' | Record<LangKey, string> | null;

/** Each locale's answered sentences (`answered.<key>.ts`), by rule and by what the fact says. */
export interface AnsweredText {
	plainTransfer: { noCode: string; contract: string; unknown: string };
}

const TEXT = typesetEach({
	en: ANSWERED_EN,
	zh: ANSWERED_ZH,
	id: ANSWERED_ID,
	vi: ANSWERED_VI,
	ko: ANSWERED_KO,
	ja: ANSWERED_JA,
	it: ANSWERED_IT,
	tr: ANSWERED_TR,
	'es-MX': ANSWERED_ES_MX,
	fr: ANSWERED_FR,
	de: ANSWERED_DE,
	'pt-BR': ANSWERED_PT_BR,
	'zh-HK': ANSWERED_ZH_HK,
	ru: ANSWERED_RU,
	'zh-TW': ANSWERED_ZH_TW
} satisfies Record<LangKey, AnsweredText>);

/** One answer's sentence in every locale. */
const said = (pick: (t: AnsweredText) => string): Record<LangKey, string> =>
	Object.fromEntries((Object.keys(TEXT) as LangKey[]).map((k) => [k, pick(TEXT[k])])) as Record<
		LangKey,
		string
	>;

/** The core's English, compared without its apostrophe style. */
const same = (a: string | null | undefined, b: string) =>
	(a ?? '').replace(/[’']/g, "'") === b.replace(/[’']/g, "'");

/** Whether the request's recipient has code at the block read (the typed account card), or null. */
function recipientHasCode(report: Report): boolean | null {
	const to = (report as { request?: { to?: string | null } | null }).request?.to?.toLowerCase();
	if (!to) return null;
	const account = (report.accounts ?? []).find((a) => a.address.toLowerCase() === to);
	if (account && typeof account.is_contract === 'boolean') return account.is_contract;
	const contract = report.contracts.find(
		(c) => (c.card ?? c.delegate_card)?.address.toLowerCase() === to
	);
	return contract ? true : null;
}

interface Rule {
	title: string;
	en: string;
	answer: (report: Report) => Answer;
}

const RULES: Rule[] = [
	{
		// A plain value send: "if the recipient is a contract…" is answered by its code at the block.
		title: 'plain transfer, by shape',
		en: 'There is no calldata, so no function is named. If the recipient is a contract, its receive or fallback code still runs; this has not been checked.',
		answer: (report) => {
			const code = recipientHasCode(report);
			return said((t) =>
				code === false
					? t.plainTransfer.noCode
					: code === true
						? t.plainTransfer.contract
						: t.plainTransfer.unknown
			);
		}
	}
];

/** What the page shows for a statement a typed fact answers (null: the statement as it is). */
export function answeredByFact(report: Report, r: Row): Answer {
	const title = r.coreTitle ?? r.label;
	for (const rule of RULES)
		if (rule.title === title && same(r.value ?? r.detail, rule.en)) return rule.answer(report);
	return null;
}

/** The rules' statements (for the test that no such pair is left on any page). */
export const ANSWERED_TITLES = RULES.map((r) => ({ title: r.title, en: r.en }));

/**
 * A digest the core could not compute, answered by the request itself: a Calldata Digest (ERC-8213)
 * of a transaction with no calldata (a plain transfer: step ⑤ already says "0 字节") is not
 * missing, it does not apply: not shown.
 */
export function digestGapShown(report: Report, gap: { term?: string | null }): boolean {
	const req = (report as { request?: { data_len?: unknown; to?: string | null } | null }).request;
	const noCalldata = !!req && (req.data_len == null || Number(req.data_len) === 0) && !!req.to;
	return !(gap.term === 'Calldata Digest' && noCalldata && !report.signature);
}
