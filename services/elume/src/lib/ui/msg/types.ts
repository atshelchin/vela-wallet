/**
 * The core's messages (core round 24) as the report carries them (`Fact.msg`, `Finding.msg`,
 * `StatementRef.msg`): a sentence's id and its named, typed slots. Plain JSON: numbers of 64 bits
 * may arrive as strings.
 */
import type {
	MsgId as CoreMsgId,
	MsgWord as CoreMsgWord,
	QuoteBy as CoreQuoteBy,
	MsgSep as CoreMsgSep
} from '#lib/core/generated/inspect/inspect.ts';

/** Every message id the core emits (one per sentence pattern). */
export type MsgKey = CoreMsgId['kind'];
/** Every word of the core's closed sets. */
export type WordKey = CoreMsgWord['kind'];
export type QuoteByKey = CoreQuoteBy['kind'];
export type SepKey = CoreMsgSep['kind'];

type Num = number | string | bigint;

export type MsgValue =
	| { kind: 'Address'; address: string }
	| { kind: 'Amount'; raw: string; decimals: Num | null; symbol: string | null }
	| { kind: 'Count'; n: Num }
	| { kind: 'Ordinal'; n: Num }
	| { kind: 'Big'; digits: string }
	| { kind: 'Hash'; hash: string }
	| { kind: 'Selector'; selector: string }
	| { kind: 'Function'; signature: string }
	| { kind: 'Block'; number: Num; hash: string | null }
	| { kind: 'Time'; unix: Num }
	| { kind: 'Duration'; seconds: Num }
	| { kind: 'Bytes'; n: Num }
	| { kind: 'Hex'; hex: string }
	| { kind: 'Ident'; ident: string }
	| { kind: 'Name'; name: string }
	| { kind: 'Label'; label: string }
	| { kind: 'Quote'; text: string; by: { kind: QuoteByKey } }
	| { kind: 'Nested'; msg: Msg }
	| { kind: 'List'; items: MsgValue[]; sep: { kind: SepKey } }
	| { kind: 'Word'; word: { kind: WordKey } }
	| { kind: 'Flag'; on: boolean };

export interface MsgSlot {
	name: string;
	value: MsgValue;
}

export interface Msg {
	id: { kind: MsgKey };
	slots: MsgSlot[];
}

/** A template: `{name}` is a slot, `{{` and `}}` are braces. */
export type Template = string;
export type Templates = Record<MsgKey, Template>;

/** The message a statement carries, if any (`msg` on a fact, finding or statement row). */
export const msgOf = (x: unknown): Msg | null => {
	const m = (x as { msg?: unknown } | null | undefined)?.msg as Msg | null | undefined;
	return m && typeof m === 'object' && m.id && Array.isArray(m.slots) ? m : null;
};
