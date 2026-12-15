/**
 * A transaction entered by its hash (`Report.mined`): its statements, sorted into the places the
 * page shows them. Each is the core's typed message (worded by `msg/`), with the grade its basis
 * gives: the receipt's facts (one RPC's answer, named), the re-run's comparison (a simulation),
 * what cannot be known (an inference). Nothing here composes a sentence of its own.
 */
import type { Report } from '#lib/core/inspect.ts';
import type { Msg } from '../msg/types.ts';
import { gradeOf, type Grade } from './words.ts';
import type { LangKey } from '#lib/locale/registry.ts';
import { MINED_EN } from './mined.en.ts';
import { MINED_ZH } from './mined.zh.ts';
import { MINED_VI } from './mined.vi.ts';
import { MINED_KO } from './mined.ko.ts';
import { MINED_JA } from './mined.ja.ts';
import { MINED_IT } from './mined.it.ts';
import { MINED_TR } from './mined.tr.ts';
import { MINED_ES_MX } from './mined.es-MX.ts';
import { MINED_FR } from './mined.fr.ts';
import { MINED_DE } from './mined.de.ts';
import { MINED_ID } from './mined.id.ts';
import { MINED_PT_BR } from './mined.pt-BR.ts';
import { MINED_ZH_HK } from './mined.zh-HK.ts';
import { MINED_RU } from './mined.ru.ts';
import { MINED_ZH_TW } from './mined.zh-TW.ts';
import { typesetEach } from './bind.ts';

export type MinedRoleKey =
	| 'Link'
	| 'OnChain'
	| 'Fee'
	| 'Confirmations'
	| 'Source'
	| 'Sender'
	| 'Pre155'
	| 'Rebuilt'
	| 'ArbitrumGas'
	| 'Bundle'
	| 'Moment'
	| 'NowPreface'
	| 'Authorizations'
	| 'Original'
	| 'Agreement'
	| 'Gas'
	| 'FeeNotIncluded'
	| 'Later';

export interface MinedLine {
	role: MinedRoleKey;
	/** The fact's label: the key its row in the facts step has. */
	label: string;
	msg: Msg;
	/** Null where the basis is inconclusive: it states no grade. */
	grade: Grade | null;
}

export interface MinedView {
	hash: string;
	chainId: number;
	moment: 'BeforeMined' | 'Now';
	momentRun: 'BeforeMined' | 'Now';
	status: 'Succeeded' | 'Failed' | 'Pending' | 'NotRead';
	/** The card's 链上 / On chain row: status, block, place, time; the fee; confirmations. */
	onChain: MinedLine[];
	/** Above the card, beside the switch: which state, and (now) the preface first. */
	momentLines: MinedLine[];
	/** Under the re-run: how it compares with the receipt, or what the original did. */
	rerun: MinedLine[];
	/** The rest, under the card: the link, the sender, how it was rebuilt, a bundle. */
	notes: MinedLine[];
}

const tagOf = (v: unknown): string =>
	typeof v === 'string' ? v : ((v as { kind?: string } | null | undefined)?.kind ?? '');

/** The report's mined part, sorted; null for a request. */
export function minedOf(report: Report | null | undefined): MinedView | null {
	const m = (report as { mined?: unknown } | null | undefined)?.mined as
		| {
				hash: string;
				chain_id: number | bigint;
				moment: unknown;
				moment_run: unknown;
				status: unknown;
				statements: {
					role: unknown;
					fact: { label: string; basis: unknown; msg: Msg | null };
				}[];
		  }
		| null
		| undefined;
	if (!m) return null;
	const lines: MinedLine[] = m.statements
		.filter((s) => s.fact.msg)
		.map((s) => ({
			role: tagOf(s.role) as MinedRoleKey,
			label: s.fact.label,
			msg: s.fact.msg as Msg,
			grade: tagOf(s.fact.basis) === 'Inconclusive' ? null : gradeOf(s.fact.basis)
		}));
	const of = (...roles: MinedRoleKey[]) => roles.flatMap((r) => lines.filter((l) => l.role === r));
	return {
		hash: m.hash,
		chainId: Number(m.chain_id),
		moment: tagOf(m.moment) as MinedView['moment'],
		momentRun: tagOf(m.moment_run) as MinedView['momentRun'],
		status: tagOf(m.status) as MinedView['status'],
		onChain: of('OnChain', 'Fee', 'Confirmations'),
		// "Now": the preface comes first, then which state.
		momentLines: of('NowPreface', 'Authorizations', 'Moment'),
		rerun: of('Original', 'Agreement', 'Gas', 'FeeNotIncluded', 'Later'),
		notes: of('Link', 'Bundle', 'Sender', 'Pre155', 'Rebuilt', 'ArbitrumGas', 'Source')
	};
}

/** The page's own words about a mined transaction (each language's own, no sentence of the core's). */
export interface MinedWords {
	onChain: string;
	moment: string;
	before: string;
	now: string;
	/** The switch's accessible name. */
	switchLabel: string;
	/** The lookup page's heading, and its network choice. */
	lookup: string;
	choose: string;
	/** One line under the moment switch: what each segment does (u23 D9). */
	switchExplain: string;
	/** Under 以后 of a mined transaction: how a reader sees or takes back what is still granted. */
	nextStep: string;
	/** The transaction is one Elume's recorded cases is built from: a line, and the link's words. */
	recordedCase: string;
	openCase: string;
}

export const MINED_WORDS = typesetEach({
	en: MINED_EN,
	zh: MINED_ZH,
	vi: MINED_VI,
	ko: MINED_KO,
	ja: MINED_JA,
	it: MINED_IT,
	tr: MINED_TR,
	'es-MX': MINED_ES_MX,
	fr: MINED_FR,
	de: MINED_DE,
	id: MINED_ID,
	'pt-BR': MINED_PT_BR,
	'zh-HK': MINED_ZH_HK,
	ru: MINED_RU,
	'zh-TW': MINED_ZH_TW
} satisfies Record<LangKey, MinedWords>);

export const minedWordsOf = (code: LangKey): MinedWords => MINED_WORDS[code];
