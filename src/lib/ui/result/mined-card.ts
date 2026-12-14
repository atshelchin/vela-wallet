/**
 * A transaction entered by its hash, as a card again: of its statements (`minedOf`), what the
 * card says, each in one short line of the page's own words built from the statements' typed
 * slots and ids (never from their sentences), and what stays in the steps only. Every statement
 * is in the steps already (the core files each under step ① facts, ② simulation or ④
 * inferences, with its grade): taking one off the card deletes nothing from the page.
 *
 * On the card: the moment's state as a short phrase beside the switch (in the attention style
 * when the state is not just before it); "if sent now", the preface in one line at the top;
 * 链上 / On chain as one line of chips (status · time · fee); under the re-run, at most one line
 * (a quiet "matches the chain" when status and gas agree, else what differs, in the attention
 * style); under 以后, that what it left is not checked today.
 */
import type { LangKey } from '#lib/locale/registry.ts';
import { exactAmount, groupInteger } from '#lib/format/amount.ts';
import { localTime } from '#lib/format/time.ts';
import { scaled } from '../msg/render.ts';
import type { Msg, MsgValue } from '../msg/types.ts';
import type { MinedLine, MinedView } from './mined.ts';
import type { Filled } from '#lib/locale/text/template.ts';
import { boundTables, num, type Raw, type Spec } from './bind.ts';
import { MINED_CARD_EN } from './mined-card.en.ts';
import { MINED_CARD_ZH } from './mined-card.zh.ts';
import { MINED_CARD_VI } from './mined-card.vi.ts';
import { MINED_CARD_KO } from './mined-card.ko.ts';
import { MINED_CARD_JA } from './mined-card.ja.ts';
import { MINED_CARD_IT } from './mined-card.it.ts';
import { MINED_CARD_TR } from './mined-card.tr.ts';
import { MINED_CARD_ES_MX } from './mined-card.es-MX.ts';
import { MINED_CARD_FR } from './mined-card.fr.ts';
import { MINED_CARD_DE } from './mined-card.de.ts';
import { MINED_CARD_ID } from './mined-card.id.ts';
import { MINED_CARD_PT_BR } from './mined-card.pt-BR.ts';
import { MINED_CARD_ZH_HK } from './mined-card.zh-HK.ts';
import { MINED_CARD_RU } from './mined-card.ru.ts';
import { MINED_CARD_ZH_TW } from './mined-card.zh-TW.ts';

type Status = MinedView['status'];

/** The fee, from the receipt's `MinedFee` (typed amount): shown short, its exact figure on hover. */
export interface FeeChip {
	/** At a readable precision (two significant digits), "≈" when that is not the exact figure. */
	text: string;
	/** The exact figure ("0.000004300727923968 ETH"), as the step says it. */
	exact: string;
}

export interface MinedCard {
	/** 链上 / On chain, one line: the receipt's status, its block's time, the fee. */
	chain: { status: Status; time: number | null; fee: FeeChip | null };
	/** Which state the re-run read, short; `attention` when it is not just before the transaction. */
	moment: {
		kind: 'before' | 'blockStart' | 'unread' | 'now' | null;
		attention: boolean;
		block: string | null;
		n: string | null;
	};
	/** "If sent now": already mined, its nonce used, a repeated call can fail. */
	preface: { block: string | null; nonce: string | null; status: Status } | null;
	/** Under the re-run: at most one line. */
	rerun:
		| { kind: 'matches' }
		| { kind: 'matchesGasNotCompared' }
		| { kind: 'notReproduced' }
		| { kind: 'gasDiffers'; run: string | null; chain: string | null }
		| { kind: 'blockStart' }
		| { kind: 'notCompared' }
		| { kind: 'original'; status: Status }
		| null;
	/** Under 以后 (when the card has that row): what it left is not checked today. */
	later: MinedLine | null;
}

const slot = (m: Msg | undefined, name: string): MsgValue | undefined =>
	m?.slots.find((s) => s.name === name)?.value;
const numberOf = (v: MsgValue | undefined): string | null =>
	!v
		? null
		: v.kind === 'Block'
			? String(v.number)
			: v.kind === 'Count' || v.kind === 'Bytes'
				? String(v.n)
				: null;

/** An amount slot at two significant digits (the exact figure kept for the hover). */
function feeOf(v: MsgValue | undefined, intl: string): FeeChip | null {
	if (!v || v.kind !== 'Amount' || v.decimals == null) return null;
	const exactNum = scaled(String(v.raw), Number(v.decimals));
	const sym = v.symbol ? ` ${v.symbol}` : '';
	const exact = `${exactAmount(exactNum, intl)}${sym}`;
	const short = new Intl.NumberFormat(intl, {
		useGrouping: 'always',
		maximumSignificantDigits: 2,
		maximumFractionDigits: 20
	}).format(Number(exactNum));
	const same = Number(exactNum) === Number(short.replace(/,/g, ''));
	return { text: `${same ? '' : '≈'}${short}${sym}`, exact };
}

/** The moment's message, by its id: which state the re-run read. */
const MOMENT_KIND: Record<string, NonNullable<MinedCard['moment']['kind']>> = {
	MomentBeforeApplied: 'before',
	MomentBeforeFirst: 'before',
	MomentBeforeNotApplied: 'blockStart',
	MomentBeforeUnread: 'unread',
	MomentNow: 'now'
};

/** The card's part of a mined transaction's statements. */
export function minedCardOf(mined: MinedView, intl: string): MinedCard {
	const all = [...mined.onChain, ...mined.momentLines, ...mined.rerun, ...mined.notes];
	const one = (role: MinedLine['role']) => all.find((l) => l.role === role);
	const id = (l: MinedLine | undefined) => l?.msg.id.kind ?? '';
	const onChain = one('OnChain');
	const fee = one('Fee');
	const time = slot(onChain?.msg, 'time');
	const moment = one('Moment');
	const momentKind = MOMENT_KIND[id(moment)] ?? null;
	const preface = one('NowPreface');
	const agreement = one('Agreement');
	const gas = one('Gas');
	const original = one('Original');
	const rerun: MinedCard['rerun'] = (() => {
		if (mined.momentRun === 'Now')
			return original ? { kind: 'original', status: mined.status } : null;
		// What the reader must not miss first: the run does not reproduce the chain's result.
		if (id(agreement) === 'RerunNotReproduced') return { kind: 'notReproduced' };
		if (id(gas) === 'RerunGasDiffers')
			return {
				kind: 'gasDiffers',
				run: numberOf(slot(gas?.msg, 'run')),
				chain: numberOf(slot(gas?.msg, 'chain'))
			};
		if (momentKind === 'blockStart' || momentKind === 'unread') return { kind: 'blockStart' };
		if (id(agreement) === 'RerunAgrees')
			return id(gas) === 'RerunGasSame' ? { kind: 'matches' } : { kind: 'matchesGasNotCompared' };
		return agreement || gas ? { kind: 'notCompared' } : null;
	})();
	const later = one('Later') ?? null;
	return {
		chain: {
			status: mined.status,
			time: time?.kind === 'Time' ? Number(time.unix) : null,
			fee: feeOf(slot(fee?.msg, 'fee'), intl)
		},
		moment: {
			kind: momentKind,
			attention: momentKind === 'blockStart' || momentKind === 'unread',
			block: numberOf(slot(moment?.msg, 'block')),
			n: numberOf(slot(moment?.msg, 'n'))
		},
		preface: preface
			? {
					block: numberOf(slot(preface.msg, 'block')),
					nonce: numberOf(slot(preface.msg, 'nonce')),
					status: mined.status
				}
			: null,
		rerun,
		later
	};
}

/** Grouped as the card groups numbers ("26,469,551"). */
export const groupedNumber = (n: string | null, intl: string): string => {
	if (n == null) return '';
	try {
		return groupInteger(BigInt(n), intl);
	} catch {
		return n;
	}
};

/** The block's time, as the steps say it. */
export const timeText = (unix: number, intl: string) => localTime(unix, intl);

/** The card's own words for a mined transaction (no second person: the reader did not send it). */
export interface MinedCardWords {
	status: Record<Status, string>;
	fee: (fee: string) => string;
	moment: {
		before: string;
		blockStart: (block: string, n: string) => string;
		unread: string;
		now: (block: string) => string;
	};
	preface: (block: string, status: StatusSaid, nonce: string) => string;
	rerun: {
		matches: string;
		matchesGasNotCompared: string;
		notReproduced: string;
		gasDiffers: (run: string, chain: string) => string;
		blockStart: string;
		notCompared: string;
		original: (status: StatusSaid) => string;
	};
	/** A receipt with no request (a deposit): the full receipt, folded. */
	receiptDetails: string;
}

/**
 * A status inside a sentence: the locale's label (`status`), and its kind for a selector. Each
 * locale words its own running-text form (`{status|Succeeded:succeeded|…}`), or cites the label
 * as it stands (`Status: {status}`): code never changes a label's case (German nouns keep theirs).
 */
export interface StatusSaid {
	kind: Status;
	label: string;
}
const statusSlot = (s: StatusSaid): Filled => ({
	parts: [{ kind: 'text', text: s.label }],
	key: s.kind
});

const SPEC = {
	fee: (fee: string) => ({ fee }),
	moment: {
		blockStart: (block: string, n: string) => ({ block, n: num(n) }),
		now: (block: string) => ({ block })
	},
	preface: (block: string, status: StatusSaid, nonce: string) => ({
		block,
		status: statusSlot(status),
		nonce
	}),
	rerun: {
		gasDiffers: (run: string, chain: string) => ({ run, chain }),
		original: (status: StatusSaid) => ({ status: statusSlot(status) })
	}
} satisfies Spec;

/** Each locale's templates for the mined card (`mined-card.<key>.ts`). */
export type MinedCardTemplates = Raw<MinedCardWords, typeof SPEC>;

const RAW = {
	en: MINED_CARD_EN,
	zh: MINED_CARD_ZH,
	vi: MINED_CARD_VI,
	ko: MINED_CARD_KO,
	ja: MINED_CARD_JA,
	it: MINED_CARD_IT,
	tr: MINED_CARD_TR,
	'es-MX': MINED_CARD_ES_MX,
	fr: MINED_CARD_FR,
	de: MINED_CARD_DE,
	id: MINED_CARD_ID,
	'pt-BR': MINED_CARD_PT_BR,
	'zh-HK': MINED_CARD_ZH_HK,
	ru: MINED_CARD_RU,
	'zh-TW': MINED_CARD_ZH_TW
} satisfies Record<LangKey, MinedCardTemplates>;
const bound = boundTables<MinedCardWords>(RAW, SPEC);

export const MINED_CARD_WORDS: Record<LangKey, MinedCardWords> = {
	en: bound('en'),
	zh: bound('zh'),
	vi: bound('vi'),
	ko: bound('ko'),
	ja: bound('ja'),
	it: bound('it'),
	tr: bound('tr'),
	'es-MX': bound('es-MX'),
	fr: bound('fr'),
	de: bound('de'),
	id: bound('id'),
	'pt-BR': bound('pt-BR'),
	'zh-HK': bound('zh-HK'),
	ru: bound('ru'),
	'zh-TW': bound('zh-TW')
};

export const minedCardWordsOf = (code: LangKey): MinedCardWords => bound(code);
