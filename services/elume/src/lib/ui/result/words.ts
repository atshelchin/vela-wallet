/**
 * The overview's fixed words (Contract 6, amended): three questions, the
 * fourth declined, the evidence grades, the AI block's label.
 */
import type { Perspective } from './perspective.ts';
import type { LangKey } from '#lib/locale/registry.ts';
import { boundTables, num, type Raw, type Spec } from './bind.ts';
import { OVERVIEW_EN } from './words.en.ts';
import { OVERVIEW_ZH } from './words.zh.ts';
import { OVERVIEW_ID } from './words.id.ts';
import { OVERVIEW_VI } from './words.vi.ts';
import { OVERVIEW_KO } from './words.ko.ts';
import { OVERVIEW_JA } from './words.ja.ts';
import { OVERVIEW_IT } from './words.it.ts';
import { OVERVIEW_TR } from './words.tr.ts';
import { OVERVIEW_ES_MX } from './words.es-MX.ts';
import { OVERVIEW_FR } from './words.fr.ts';
import { OVERVIEW_DE } from './words.de.ts';
import { OVERVIEW_PT_BR } from './words.pt-BR.ts';
import { OVERVIEW_ZH_HK } from './words.zh-HK.ts';
import { OVERVIEW_RU } from './words.ru.ts';
import { OVERVIEW_ZH_TW } from './words.zh-TW.ts';
export type Grade = 'fact' | 'simulation' | 'interpretation';
/**
 * What a grade mark shows (marks.ts): the grade, or `claim` for the third grade resting on third
 * parties' claims only. `interpretation` is shown as 推断 / Inference: the data keeps its name.
 */
export type Mark = Grade | 'claim';

export interface OverviewWords {
	what: string;
	now: string;
	later: string;
	/** Each mark's word (事实 · 模拟 · 声明 · 推断). */
	grade: Record<Mark, string>;
	/** An off-chain signature: nothing changes on chain by signing. */
	offChain: string;
	ai: string;
	/** Added to the AI label when no executed result backs it. */
	aiUnbacked: string;
	/** The AI block while an explanation is written and checked: one quiet line. */
	aiRunning: string;
	/** Still running after a few seconds: how long, so it does not look stuck. */
	aiRunningFor: (seconds: number) => string;
	/** A sentence the server left in English inside another language's explanation. */
	aiEnglish: string;
	/** The AI block when the run failed in another way (too large, a malformed answer): one line. */
	aiUnverified: string;
	/** The card and the steps already say it all (no topic, a skip, nothing new): stays, no point used. */
	aiNothingToAdd: string;
	/** No contract code in the request (a plain send, a sign-in): nothing the AI could read. */
	aiNoCode: string;
	/** A recording's older "no topic": said as what it was, the card says everything there is. */
	aiNoTopic: string;
	/** The called contract's source is not available (named): nothing checkable to read. */
	aiNoSource: (contract: string) => string;
	/** The plain paragraph's own name (the button's "大白话" / "plain language"). */
	aiPlain: string;
	/** The supplement lines' name, under the plain paragraph: what the contract's code adds. */
	aiFromSource: string;
	/**
	 * Under the plain paragraph, why there is no supplement line (no charge words: the run has
	 * produced the paragraph). `said` and `no_code` are not shown there: nothing is missing.
	 */
	aiSupplementNone: { no_source: (contract: string) => string; nothing_new: string };
	/** Under the sentence: what it is, in one small line (the charge follows it). */
	aiDisclaimer: string;
	/** The one quiet link that opens what the sentence rests on. */
	aiBasis: string;
	/** A basis row's source, by kind. */
	aiBasisKind: { card: string; simulation: string; source: string };
	/** A batch call's basis row ("调用 2"), and the colon before the fact it states. */
	aiBasisCall: (k: number) => string;
	aiBasisColon: string;
	/** The basis view's foot: which model wrote it, and that it was checked. */
	aiBasisFoot: (model: string) => string;
	/** Re-explain: a small quiet control saying its price (null: free, billing off), and its tooltip. */
	aiAgain: (points: number | null) => string;
	aiAgainTitle: string;
	/** Runs that made nothing reached the day's bound: the stored outcome, said once. */
	aiExhausted: string;
	/** The AI read the request and found nothing beyond the card and the steps. */
	aiNothingNew: string;
	/** A line's source contradicts the card's interpretation: the note's lead, and the card's words' lead. */
	aiConflict: string;
	aiConflictCard: string;
	/** Lines were written and none passed the check: one line, a retry. */
	aiRejected: string;
	/** The AI service did not answer (failed, or out of time, after the server's retries). */
	aiNoService: string;
	/** The AI service refused the request (for the server's region): never the visitor's doing. */
	aiRefused: string;
	/** The AI block itself failed to show: one line; the report around it stays. */
	aiBroken: string;
	explainLink: string;
	/** `what` when `now` says it fails or does nothing yet. */
	notHappening: string;
	/** The run only confirms the first answer. */
	same: string;
	/** A showcase recording's network (the caption's small word). */
	recorded: string;
	/** The caption's tag on a made-up example (a showcase case not seen on chain), never "recorded" (u23 D9). */
	example: string;
	/** Where a network the request does not state came from: the chip's tag. */
	chainTag: Record<'chosen' | 'link' | 'recorded', string>;
	changeNetwork: string;
	/** The network's name comes from a chain directory, not this interface: whose claim it is. */
	chainClaim: string;
}

const SPEC = {
	aiRunningFor: (s: number) => ({ s: num(s) }),
	aiNoSource: (contract: string) => ({ contract }),
	aiSupplementNone: { no_source: (contract: string) => ({ contract }) },
	aiBasisCall: (k: number) => ({ k: num(k) }),
	aiBasisFoot: (model: string) => ({ model }),
	aiAgain: (points: number | null) => ({
		free: points === null,
		n: points === null ? undefined : num(points)
	})
} satisfies Spec;

/** Each locale's overview templates (`words.<key>.ts`). */
export type OverviewTemplates = Raw<OverviewWords, typeof SPEC>;

const RAW = {
	en: OVERVIEW_EN,
	zh: OVERVIEW_ZH,
	id: OVERVIEW_ID,
	vi: OVERVIEW_VI,
	ko: OVERVIEW_KO,
	ja: OVERVIEW_JA,
	it: OVERVIEW_IT,
	tr: OVERVIEW_TR,
	'es-MX': OVERVIEW_ES_MX,
	fr: OVERVIEW_FR,
	de: OVERVIEW_DE,
	'pt-BR': OVERVIEW_PT_BR,
	'zh-HK': OVERVIEW_ZH_HK,
	ru: OVERVIEW_RU,
	'zh-TW': OVERVIEW_ZH_TW
} satisfies Record<LangKey, OverviewTemplates>;

const bound = boundTables<OverviewWords>(RAW, SPEC);

/** The signer's overview words, per locale. */
export const OVERVIEW_WORDS: Record<LangKey, OverviewWords> = {
	en: bound('en'),
	zh: bound('zh'),
	id: bound('id'),
	vi: bound('vi'),
	ko: bound('ko'),
	ja: bound('ja'),
	it: bound('it'),
	tr: bound('tr'),
	'es-MX': bound('es-MX'),
	fr: bound('fr'),
	de: bound('de'),
	'pt-BR': bound('pt-BR'),
	'zh-HK': bound('zh-HK'),
	ru: bound('ru'),
	'zh-TW': bound('zh-TW')
};

/** The overview's words in `code`, for `perspective` (default: the signer's). */
export const overviewWordsOf = (
	code: LangKey,
	perspective: Perspective = 'signer'
): OverviewWords => bound(code, perspective);

/** A statement's evidence grade, by its basis (Contract 6). */
export function gradeOf(basis: unknown): Grade {
	const k =
		basis && typeof basis === 'object' && 'kind' in basis
			? String((basis as { kind: unknown }).kind)
			: '';
	return k === 'Verified' || k === 'Rpc'
		? 'fact'
		: k === 'Simulated'
			? 'simulation'
			: 'interpretation';
}
