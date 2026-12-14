/**
 * A statement's value in the reader's language where the shell can word it: the core's fixed
 * answers and its fixed sentence formats with value slots (addresses, numbers, identifiers), as
 * the titles table does (`#lib/brief/titles`). Matched on the core's exact English, so a changed
 * sentence shows as the core's again, marked, never a stale translation; a slot that holds words
 * (not a value) does not match, unless the entry says that slot is a name (a list's, a channel's).
 */
import { localTimeOf } from '#lib/format/time.ts';
import type { Row } from './layers.ts';
import { readsCoreLanguage } from './source.ts';
import { pick, say } from '#lib/locale/text/say.ts';
import type { Perspective } from './perspective.ts';
import type { LangKey } from '#lib/locale/registry.ts';
import { VALUES_EN } from './values.en.ts';
import { VALUES_ZH } from './values.zh.ts';
import { VALUES_ID } from './values.id.ts';
import { VALUES_VI } from './values.vi.ts';
import { VALUES_KO } from './values.ko.ts';
import { VALUES_JA } from './values.ja.ts';
import { VALUES_IT } from './values.it.ts';
import { VALUES_TR } from './values.tr.ts';
import { VALUES_ES_MX } from './values.es-MX.ts';
import { VALUES_FR } from './values.fr.ts';
import { VALUES_DE } from './values.de.ts';
import { VALUES_PT_BR } from './values.pt-BR.ts';
import { VALUES_ZH_HK } from './values.zh-HK.ts';
import { VALUES_RU } from './values.ru.ts';
import { VALUES_ZH_TW } from './values.zh-TW.ts';
import { typesetEach } from './bind.ts';

/** Each locale's templates for the entries below, by the core's English. */
export type ValueTemplates = Record<string, string>;

const TEMPLATES = typesetEach({
	en: VALUES_EN,
	zh: VALUES_ZH,
	id: VALUES_ID,
	vi: VALUES_VI,
	ko: VALUES_KO,
	ja: VALUES_JA,
	it: VALUES_IT,
	tr: VALUES_TR,
	'es-MX': VALUES_ES_MX,
	fr: VALUES_FR,
	de: VALUES_DE,
	'pt-BR': VALUES_PT_BR,
	'zh-HK': VALUES_ZH_HK,
	ru: VALUES_RU,
	'zh-TW': VALUES_ZH_TW
} satisfies Record<LangKey, ValueTemplates>);

interface Entry {
	/** The statement titles it applies to. */
	titles: string[];
	/**
	 * The core's English; `{}` a value slot. Each locale's template is keyed by it
	 * (`values.<key>.ts`: `{v0}`, `{v1}`… the values in order).
	 */
	en: string;
	/** Slots that are names (may hold words). */
	names?: number[];
	/** Slots that are whole numbers (a block, a count, gas): grouped the page's way, in every language. */
	numbers?: number[];
	/** Slots that are a provider's UTC timestamp: said in the page's time convention (#lib/format/time.ts). */
	times?: number[];
	/**
	 * The core's English speaks to the signer ("your account"): the templates select on the
	 * reader's perspective, and the entry applies in English too on a transaction already sent.
	 */
	who?: true;
}

const IMPL = (t: string) => [t, `Implementation · ${t}`, `Implementation: ${t}`];

const ENTRIES: Entry[] = [
	{ titles: ['Broadcast'], en: 'yes: signed and sent to the network' },
	{
		titles: ['Broadcast'],
		en: 'not stated: a bare transaction object does not say whether it is sent or only signed'
	},
	{ titles: ['Outcome'], en: 'succeeds' },
	{ titles: ['Outcome'], en: 'reverts: Error("{}")', names: [0] },
	{ titles: ['Calldata', 'Selector', ...IMPL('ABI')], en: 'none' },
	{ titles: ['Calldata'], en: '{} bytes', numbers: [0] },
	// Gas figures: grouped as the step's digest groups them ("227,305").
	...['Gas used (simulated)', 'Gas limit', 'Base gas', 'Safe tx gas', 'Gas refund'].map((t) => ({
		titles: [t],
		en: '{}',
		numbers: [0]
	})),
	{ titles: ['Domain name', 'Domain version'], en: 'not set' },
	{
		titles: IMPL('Proxy'),
		en: 'no: the code has no DELEGATECALL, so it runs only its own code'
	},
	{
		titles: ['Proxy'],
		en: 'EIP-1967 proxy: runs the code of {}'
	},
	{ titles: ['Proxy'], en: 'Safe proxy: runs the code of {}' },
	{
		titles: ['Coverage'],
		en: 'every argument of the call is shown or marked hidden by the descriptor'
	},
	{
		titles: ['Coverage'],
		en: 'every argument of the message is shown or marked hidden by the descriptor'
	},
	{ titles: ['code'], en: 'has code' },
	{ titles: ['code'], en: 'no code' },
	{ titles: ['code'], en: '{}: has code' },
	{ titles: ['code'], en: '{}: no code' },
	{
		titles: ['Balances'],
		en: 'unchanged for your account: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes',
		who: true
	},
	{
		titles: ['Balances'],
		en: 'unchanged for the Safe: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes'
	},
	{
		titles: ['Envelope'],
		en: 'none: read as a transaction because it has {}'
	},
	{
		titles: ['Envelope'],
		en: 'none: read as an EIP-7702 authorization because it has {}'
	},
	{
		titles: ['Grants an unlimited token allowance'],
		en: "{}Sets the allowance of {} over the sender's tokens at {} to {}, unlimited in effect ({} raw units or more): it can then transfer them, at any time, until the allowance is spent or revoked. The function is identified by its {}-byte selector as {}; another function could share it, and its contract's code decides what it does."
	},
	{
		titles: IMPL('Not compiled locally'),
		en: "Elume is set to trust the channel's verification instead of compiling: {}'s verification ({}) and ABI are taken on its word, not reproduced here.",
		names: [0, 1]
	},
	{ titles: ['lists'], en: 'not on any list' },
	{
		titles: ['lists'],
		en: 'not checked: {} could not be loaded ({}: no list files here)',
		names: [0]
	},
	{
		titles: IMPL('source'),
		en: '{} serves verified sources',
		names: [0]
	},
	{ titles: IMPL('source'), en: 'no verified sources found' },
	{
		titles: IMPL('ABI'),
		en: 'as {} serves it, not reproduced ({} functions)',
		names: [0]
	},
	{
		titles: IMPL('Bytecode'),
		en: "{} bytes, as returned by Elume's RPC service (not proven)",
		numbers: [0]
	},
	{
		titles: IMPL('Bytecode'),
		en: "none, as returned by Elume's RPC service (not proven)"
	},
	{
		titles: ['deployer'],
		en: 'Deployer: {} sent the creation transaction'
	},
	{
		titles: ['age'],
		en: 'Age: created {} days ({} blocks) before block {}',
		numbers: [0, 1, 2]
	},
	{
		titles: ['profile'],
		en: 'Code: a contract ({} bytes of code)',
		numbers: [0]
	},
	{
		titles: ['profile'],
		en: 'Code: no code at this block: an account'
	},
	{
		titles: ['profile'],
		en: 'Nonce: {} transactions sent',
		numbers: [0]
	},
	{ titles: ['profile'], en: 'Native balance: {} wei', numbers: [0] },
	// The name Blockscout gives the address (a name, as the provider gives it).
	{ titles: ['profile'], en: 'Name: {}', names: [0] },
	{
		titles: ['profile'],
		en: 'GoPlus: GoPlus sets none of its flag fields for this address'
	},
	{
		titles: ['profile'],
		en: 'Name not known: Blockscout gives it no name'
	},
	{
		titles: ['profile'],
		en: 'Name not known: Blockscout: HTTP {}'
	},
	{
		titles: ['profile'],
		en: 'Name not known: Blockscout: no answer in time'
	},
	{
		titles: ['profile'],
		en: 'the deployer {}: Name not known: Blockscout gives it no name'
	},
	{
		titles: ['profile'],
		en: "Transactions: {} or more (Blockscout's first page)",
		numbers: [0]
	},
	{ titles: ['profile'], en: 'answered ({})', names: [0] },
	{ titles: ['profile'], en: 'Token holdings: no ERC-20 tokens' },
	{
		titles: ['profile'],
		en: 'First transaction: {} in block {} ({})',
		numbers: [1],
		times: [2]
	}
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A slot holding a value, not words: no lowercase word of two letters or more outside code. */
const isValue = (v: string) =>
	!/(^|[^\w.@/`-])[a-z]{2,}(?=$|[^\w(/`-])/.test(
		v.replace(/`[^`]*`/g, '').replace(/0x[0-9a-fA-F…]+/g, '')
	);

const COMPILED = ENTRIES.map((e) => ({
	...e,
	re: new RegExp(`^${e.en.split('{}').map(escape).join('(.*?)')}$`)
}));

/**
 * The value of a statement in `code`, where an entry words it; else null (the core's English).
 * In English only the entries with numbers or times apply: the core's own sentence, its numbers
 * grouped and its times in the page's convention (null when that changes nothing).
 */
export function valueOf(
	r: Row,
	code: LangKey,
	intl: string,
	who: Perspective = 'signer'
): string | null {
	const value = r.value ?? r.detail;
	if (!value) return null;
	const title = r.coreTitle ?? r.label;
	const plain = value.replace(/[’]/g, "'");
	const group = new Intl.NumberFormat(intl, { useGrouping: 'always' });
	const source = readsCoreLanguage(code);
	for (const e of COMPILED) {
		if (!e.titles.includes(title)) continue;
		// The core's own language: only an entry that formats a number or a time changes anything.
		if (source && !e.numbers?.length && !e.times?.length && !(e.who && who === 'observer'))
			continue;
		const m = e.re.exec(plain);
		if (!m) continue;
		const slots = m.slice(1);
		if (slots.some((s, i) => !e.names?.includes(i) && s !== '' && !isValue(s))) continue;
		// A number as a count (grouped the locale's way; a template's plural selector reads it).
		const shown = slots.map((s, i): string | number | bigint =>
			e.numbers?.includes(i) && /^\d+$/.test(s)
				? BigInt(s) <= BigInt(Number.MAX_SAFE_INTEGER)
					? Number(s)
					: group.format(BigInt(s))
				: e.times?.includes(i)
					? localTimeOf(s, intl)
					: s
		);
		const template = (TEMPLATES[code] as ValueTemplates)[e.en];
		if (template == null) continue;
		const text = say(code, template, {
			...Object.fromEntries(shown.map((v, i) => [`v${i}`, v])),
			who: pick(who)
		})
			// A leading `{}` the core may leave empty: a locale's template spaces after it
			// ("{v0} Gönderenin…"), English writes none ("{v0}Sets…"). One space, never at the start.
			.replace(/^ +/, '')
			.replace(/ {2,}/g, ' ');
		return source && text === plain ? null : text;
	}
	return null;
}

/** The entries (for the tests). */
export const VALUE_ENTRIES: readonly Entry[] = ENTRIES;
