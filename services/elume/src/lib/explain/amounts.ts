/**
 * Amounts in a line, read against the amounts its cited items state: an
 * approximation must be a truncation of a cited value (or of a simulated one),
 * a comparison ("less than", "低于") must hold between two cited amounts in the
 * same unit, and "far" ("远低于") only at ten times or more. Deterministic: the
 * values are parsed, never judged by a model.
 */
import { literal } from './regex.ts';
import { numbersIn } from './lang.ts';
import { REGISTRY, type LocaleCode } from '#lib/locale/registry.ts';
import { EXPLAIN_LOCALES } from './locales.ts';
import type { EvidenceItem } from './types.ts';

export interface Amount {
	/** As written, normalised: "183.366931" (no separators). */
	value: string;
	num: number;
	/** The token symbol right after it ("USDC"), "raw" for raw units or wei, or "" if none. */
	unit: string;
	/** "+" / "-" written right before it (a balance change), else "". */
	sign: string;
	start: number;
	end: number;
}

/** A number; digits inside a name ("AugustusV6") are the name's. */
const NUMBER = /(?<![0-9A-Za-z.])\d+(?:[,_]\d{3})*(?:\.\d+)?(?![0-9.])/g;
const RAW = /^\s*(?:raw units?\b|wei\b|个?原始单位|个?最小单位|個?原始單位|個?最小單位)/i;
const HEXISH = /\b0x[0-9a-fA-F]+\b|\b(?=[0-9a-fA-F]*[a-fA-F])(?=[0-9a-fA-F]*\d)[0-9a-fA-F]{16,}\b/g;
/** Dates and times: their digits are not amounts. */
const WHEN =
	/\b\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?Z?)?(?:\s*UTC)?|\b\d{1,2}:\d{2}(?::\d{2})?\b/g;
/** Addresses, hashes, dates and times blanked out (their digits are not amounts). */
const unhex = (text: string) =>
	text
		.normalize('NFKC')
		.replace(HEXISH, (h) => ' '.repeat(h.length))
		.replace(WHEN, (h) => ' '.repeat(h.length));
const UNIT = /^\s*(?!(?:UTC|GMT|ID|ERC|EIP|AM|PM)\b)([A-Z][A-Z0-9]{1,9})(?![A-Za-z0-9])/;
const LABEL_UNIT =
	/^(?:Balance change|Token event [A-Za-z]+(?: \([^)]*\))?): ([A-Z][A-Z0-9]{1,9})\b/;

const plain = (n: string) => n.replace(/[,_]/g, '');

/**
 * Every number in `text` outside addresses and hashes, with the symbol that follows it. `code`:
 * the locale the text is written in (its decimal mark and grouping, registry.ts): the evidence
 * and the canonical lines are English ("1,234.5"); a German line writes "1.234,5", read as
 * 1234.5, never as 1.2345.
 */
export function amountsIn(text: string, unitOfText = '', code: LocaleCode = 'en'): Amount[] {
	const t = unhex(text);
	const { decimal, group } = REGISTRY[code].numbers;
	const found =
		decimal === '.' && group === ','
			? [...t.matchAll(NUMBER)].map((m) => ({ index: m.index, raw: m[0], value: plain(m[0]) }))
			: // A number running on into another convention's marks ("1,234.5" in de) is no amount.
				// (After a mark, "...5678" is a short address's tail: NFKC made its "…" three dots.)
				numbersIn(t, code).filter(
					(n) =>
						!/^[.,]\d/.test(t.slice(n.index + n.raw.length)) && !/[.,]$/.test(t.slice(0, n.index))
				);
	return found.map((m) => {
		const value = m.value;
		const rest = t.slice(m.index + m.raw.length);
		const after = UNIT.exec(rest);
		const before = t.slice(Math.max(0, m.index - 1), m.index);
		return {
			value,
			num: Number(value),
			unit: RAW.test(rest) ? 'raw' : (after?.[1] ?? unitOfText),
			sign: /[+\-−]/.test(before) ? (before === '+' ? '+' : '-') : '',
			start: m.index,
			end: m.index + m.raw.length
		};
	});
}

/** The amounts the cited items state: a balance change or token event takes its label's symbol. */
export function citedAmounts(items: EvidenceItem[]): (Amount & { item: EvidenceItem })[] {
	return items.flatMap((i) => {
		const labelUnit = LABEL_UNIT.exec(i.label)?.[1] ?? '';
		return amountsIn(`${i.label} ${i.text}`)
			.concat(labelUnit ? amountsIn(i.text, labelUnit) : [])
			.map((a) => ({ ...a, item: i }));
	});
}

const digits = (v: string) => v.replace('.', '').replace(/^0+/, '');

/**
 * `v` is `of` cut short, never rounded up: "183" and "183.36" of "183.366931",
 * not "183.37", not "18"; at least three significant digits.
 */
export function isTruncation(v: string, of: string): boolean {
	if (v === of || !of.startsWith(v) || digits(v).length < 3) return false;
	const next = of[v.length];
	return v.includes('.') ? /\d/.test(next) : next === '.';
}

export type AmountRule =
	| 'approx_unfounded'
	| 'comparison_unchecked'
	| 'comparison_wrong'
	| 'magnitude'
	| 'amount_unbound'
	| 'amount_direction'
	| 'raw_unmarked'
	| 'bound_dropped'
	| 'unlimited_unfounded'
	| 'expiry_unfounded'
	| 'forever'
	| 'all_unfounded';
export interface AmountProblem {
	rule: AmountRule;
	message: string;
}

const LOCALES = Object.values(EXPLAIN_LOCALES);

/** Values written with an approximation marker right before (or 左右 right after). */
export function approximated(text: string): Amount[] {
	return amountsIn(text).filter(
		(a) =>
			LOCALES.some((l) => l.approx.before.test(text.slice(Math.max(0, a.start - 16), a.start))) ||
			LOCALES.some((l) => l.approx.after.source !== '^$' && l.approx.after.test(text.slice(a.end)))
	);
}

/**
 * The line's approximated values that are allowed: a truncation of a cited
 * value, or a cited value from a test run (an item with a Simulated basis, or
 * an amount the gist flags `simulated`).
 */
export function approxProblems(
	text: string,
	cited: EvidenceItem[],
	simulated: string[] = []
): { problems: AmountProblem[]; truncations: Set<string> } {
	const known = citedAmounts(cited);
	const problems: AmountProblem[] = [];
	const truncations = new Set<string>();
	for (const a of approximated(text)) {
		const cut = known.find((k) => isTruncation(a.value, k.value));
		const fromRun = known.some(
			(k) => k.value === a.value && (k.item.basis === 'Simulated' || simulated.includes(k.value))
		);
		if (cut) truncations.add(a.value);
		else if (!fromRun) {
			problems.push({
				rule: 'approx_unfounded',
				message: `"${a.value}" is marked as approximate: an approximation may only cut a cited value short (at least 3 significant digits, never rounded up), or stand before an amount from a test run. Give the cited value as it is, or a truncation of it.`
			});
		}
	}
	return { problems, truncations };
}

type Relation = 'less' | 'more';

/** Where the line compares amounts: each comparison word, its direction, and whether it says "far". */
function comparisons(text: string): { at: number; end: number; rel: Relation; far: boolean }[] {
	const out: { at: number; end: number; rel: Relation; far: boolean }[] = [];
	for (const l of LOCALES) {
		for (const rel of ['less', 'more'] as const) {
			const re = new RegExp(l.compare[rel].source, `${l.compare[rel].flags.replace('g', '')}g`);
			for (const m of text.matchAll(re)) {
				const before = text.slice(Math.max(0, m.index - 24), m.index + m[0].length);
				const far = new RegExp(l.compare.far.source, l.compare.far.flags.replace('g', '')).test(
					before
				);
				out.push({ at: m.index, end: m.index + m[0].length, rel, far });
			}
		}
	}
	return out;
}

const holds = (a: number, rel: Relation, b: number, far: boolean) =>
	rel === 'less' ? (far ? a * 10 <= b : a < b) : far ? a >= b * 10 : a > b;

/**
 * Every comparison in the line must be checkable and hold: the amount it is
 * said of is written in the line and cited; what it is compared with is either
 * written after the comparison or every other cited amount in the same unit.
 */
export function comparisonProblems(text: string, cited: EvidenceItem[]): AmountProblem[] {
	const found = comparisons(text);
	if (found.length === 0) return [];
	const known = citedAmounts(cited).filter((k) => k.unit);
	const inLine = amountsIn(text);
	/** A line value as the cited amount it stands for (exact, or truncated). */
	const resolve = (a: Amount) =>
		known.find((k) => k.value === a.value && (!a.unit || a.unit === k.unit)) ??
		known.find((k) => isTruncation(a.value, k.value) && (!a.unit || a.unit === k.unit));
	const problems: AmountProblem[] = [];
	for (const c of found) {
		const left = [...inLine].reverse().find((a) => a.end <= c.at);
		const right = inLine.find((a) => a.start >= c.end);
		const l = left && resolve(left);
		const r = right && resolve(right);
		if (!l && !r && conditionInSource(text.slice(c.end), cited)) continue;
		if (!l && !r) {
			problems.push({
				rule: 'comparison_unchecked',
				message:
					'A comparison between amounts needs the amount it is said of written in the line, as a cited item states it, and both amounts in the cited items in the same unit.'
			});
			continue;
		}
		const pairs: [number, number][] =
			l && r
				? l.unit === r.unit
					? [[l.num, r.num]]
					: []
				: l
					? known.filter((k) => k.unit === l.unit && k.value !== l.value).map((k) => [l.num, k.num])
					: known
							.filter((k) => k.unit === r!.unit && k.value !== r!.value)
							.map((k) => [k.num, r!.num]);
		if (pairs.length === 0) {
			problems.push({
				rule: 'comparison_unchecked',
				message:
					'The amounts compared must both occur in the cited items, in the same unit: cite the item that states the other amount.'
			});
		} else if (!pairs.every(([a, b]) => holds(a, c.rel, b, c.far))) {
			problems.push({
				rule: 'comparison_wrong',
				message: c.far
					? '"Far" / "远" needs ten times or more between the amounts, in the direction said; otherwise say plainly "less than" / "低于", or check the direction.'
					: 'The comparison does not hold for the cited amounts: check which is larger.'
			});
		}
	}
	return problems;
}

/**
 * A comparison with a code identifier ("below minReturn", "低于 `amountOutMin`")
 * that a cited source item contains states the contract's own condition, not
 * a claim about amounts: there is no amount to check it against.
 */
function conditionInSource(after: string, cited: EvidenceItem[]): boolean {
	// What the comparison is with: the identifier right after it, or one in backticks in its
	// clause ("below the minimum you set (`minReturn`)").
	const clause = after.split(/[;；,，。]|\.(?!\d)/)[0];
	const first = /^\s*(?:the\s+|than\s+)?`?([A-Za-z_][A-Za-z0-9_]*)`?/.exec(clause)?.[1];
	const names = [
		...(first && /[a-z][A-Z]|_/.test(first) ? [first] : []),
		...[...clause.matchAll(/`([A-Za-z_][A-Za-z0-9_]*)`/g)].map((m) => m[1])
	];
	return names.some((name) => {
		const word = new RegExp(`(?<![A-Za-z0-9_])${literal(name)}(?![A-Za-z0-9_])`);
		return cited.some((i) => i.group === 'source' && word.test(`${i.label} ${i.text}`));
	});
}

/** Whether `text` marks an assumed unit ("if in USDC units", "若以 USDC 计"). */
export const marksAssumedUnit = (text: string): boolean =>
	LOCALES.some((l) => l.unitAssumed.test(text));

// ---------------------------------------------------------------------------
// Each amount of a token bound to a cited amount of that token, in that unit
// ---------------------------------------------------------------------------

/** A magnitude word or suffix on a number: "5k", "1M", "1bn", "100万", "3 million". */
const MAGNITUDE =
	/(?<![0-9A-Za-z.])\d(?:[\d,.]*\d)?\s*(?:k|K|M|m|mm|MM|bn|B|b|thousand|million|billion|trillion|万|亿|千万|百万|萬|億|千萬|百萬|千)(?![A-Za-z0-9])/;

type Role = 'leaves' | 'arrives' | 'min' | 'quote' | 'allowance' | '';

/** What a cited amount is: a balance's sign, a minimum, a quote, an allowance. */
function citedRole(a: Amount & { item: EvidenceItem }): Role {
	const label = a.item.label;
	if (/^Balance change/.test(label))
		return a.sign === '-' ? 'leaves' : a.sign === '+' ? 'arrives' : '';
	if (/^Minimum|least/i.test(label)) return 'min';
	if (/^Quoted/i.test(label)) return 'quote';
	return '';
}

const LEAVES =
	/\b(?:send|sends|sending|pay|pays|paying|spend|spends|give|gives|giving|sell|sells|out of)\b|转出|付出|花掉|送出|给出|卖出|付给|转给|轉出|給出|賣出|付給|轉給|匯給/gi;
const ARRIVES =
	/\b(?:receiv\w*|get|gets|got|getting|return\w*|back to you|arriv\w*|in return)\b|收到|换到|得到|拿到|到手|换回|回到|換到|換回|取得/gi;

/** The direction a line gives an amount: the nearest cue before it in its clause. */
function lineRole(text: string, at: number): Role {
	const clause =
		text
			.slice(0, at)
			.split(/[,，;；。:：]/)
			.pop() ?? '';
	const last = (re: RegExp) => Math.max(-1, ...[...clause.matchAll(re)].map((m) => m.index));
	const l = last(LEAVES);
	const r = last(ARRIVES);
	return l < 0 && r < 0 ? '' : l > r ? 'leaves' : 'arrives';
}

const UP_TO = /\b(?:at most|up to)\b|最多|至多|不超过|不超過/i;
const AT_LEAST = /\b(?:at least|as little as|minimum|least)\b|至少|最低|最少|不少于|不少於/i;
const UNLIMITED =
	/\b(?:unlimited|no limit|without limit|limitless)\b|无限|没有上限|不设上限|不限量|無限|無上限|沒有上限|不設上限/i;
const NO_EXPIRY =
	/\b(?:no expiry|never expires?|does not expire|doesn't expire|no end date)\b|没有到期|没有期限|永不过期|不会过期|不设期限|沒有到期|沒有期限|永不過期|不會過期|不設期限/i;
const FOREVER = /\b(?:forever|permanent(?:ly)?|until never|for good)\b|永久|永远|永遠/i;
const ALL = /\ball (?:of )?(?:your|the|its)\b|\beverything\b|\bevery\b|全部|所有(?![者权權人])/i;

/** The words around each place `value` is written in the item (where a bound would be said). */
const around = (item: EvidenceItem, value: string): string => {
	const t = `${item.label} ${item.text}`.normalize('NFKC');
	const out: string[] = [];
	for (let i = t.indexOf(value); i >= 0; i = t.indexOf(value, i + 1)) {
		out.push(t.slice(Math.max(0, i - 40), i + value.length + 90));
	}
	return out.join('\n');
};

/**
 * The amounts of a line against its cited items: every number with a token
 * symbol is an amount the cited items state for THAT token in THAT unit (or a
 * marked truncation of one), in the direction they give it; raw units only as
 * raw units; no magnitude words; bounds, "unlimited", "no expiry" and "all" only
 * where the cited items say so; never "forever".
 */
export function amountProblems(text: string, cited: EvidenceItem[]): AmountProblem[] {
	const out: AmountProblem[] = [];
	const say = (rule: AmountRule, message: string) => out.push({ rule, message });
	const t = text.normalize('NFKC');
	const hay = cited.map((i) => `${i.label} ${i.text}`).join('\n');
	if (MAGNITUDE.test(unhex(t))) {
		say(
			'magnitude',
			'Write amounts in full digits as the cited items give them: no "k", "M", "bn", "万", "亿", "thousand"…'
		);
	}
	const known = citedAmounts(cited);
	const marked = new Set(approximated(t).map((a) => a.value));
	for (const a of amountsIn(t)) {
		const same = (k: Amount) =>
			k.value === a.value || (marked.has(a.value) && isTruncation(a.value, k.value));
		const matches = known.filter(same);
		if (a.unit && a.unit !== 'raw') {
			const bound = matches.filter((k) => k.unit === a.unit);
			if (bound.length === 0) {
				say(
					'amount_unbound',
					`${a.value} ${a.unit}: no cited item states ${a.value} of ${a.unit} (raw units are not the token's units). Give each amount with its own token, as a cited item states it.`
				);
				continue;
			}
			const said = lineRole(t, a.start);
			const roles = new Set(bound.map(citedRole).filter(Boolean));
			if (
				said &&
				roles.size > 0 &&
				!roles.has(said) &&
				!(said === 'arrives' && (roles.has('min') || roles.has('quote')))
			) {
				say(
					'amount_direction',
					`${a.value} ${a.unit} ${[...roles].includes('leaves') ? 'leaves your account' : 'comes back'} in the cited items: the line gives it the other way.`
				);
			}
			const items = bound.map((k) => around(k.item, k.value)).join('\n');
			if (UP_TO.test(items) && !UP_TO.test(t)) {
				say('bound_dropped', `${a.value} ${a.unit} is a most ("up to" / "最多"): keep the bound.`);
			}
			if (/\b(?:at least|as little as|minimum)\b/i.test(items) && !AT_LEAST.test(t)) {
				say(
					'bound_dropped',
					`${a.value} ${a.unit} is a least ("at least" / "至少"): keep the bound.`
				);
			}
		} else if (!a.unit && matches.length > 0 && matches.every((k) => k.unit === 'raw')) {
			say(
				'raw_unmarked',
				`${a.value} is in raw units (decimals not applied): say "raw units" / "原始单位", never with a token's symbol.`
			);
		}
	}
	if (UNLIMITED.test(t) && !/unlimited|no limit|largest|无限|無限|無上限|2\^\d+/i.test(hay)) {
		say('unlimited_unfounded', 'No cited item says the amount is unlimited.');
	}
	if (
		NO_EXPIRY.test(t) &&
		// An allowance that lasts until revoked has no expiry either way.
		!/\bnever\b|no expiry|does not expire|largest uint48|没有到期|沒有到期|until (?:you|it is|the sender) revoke/i.test(
			hay
		)
	) {
		say('expiry_unfounded', 'No cited item says it never expires.');
	}
	if (FOREVER.test(t)) {
		say(
			'forever',
			'Say "no expiry" / "没有到期时间" as the items do, never "forever", "永久" or "until never".'
		);
	}
	if (ALL.test(t) && !/\ball\b|\bevery\b|\bentire\b|unlimited|全部|所有/i.test(hay)) {
		say('all_unfounded', 'No cited item says "all": give the amount the items state.');
	}
	return out;
}
