/**
 * What the screen already says: the brief's lines as the Simple view renders
 * them (the shared brief module's own words, `renderLine`), so the writer sees
 * the very sentences its lines sit under and can add to them instead of
 * restating them.
 */
import type { Brief, BriefLine } from '#lib/core/inspect.ts';
import {
	assetOfBrief,
	briefOf,
	conditionKey,
	conditionText,
	renderLine,
	type BriefFormat
} from '#lib/brief/index.ts';
import type { ExplainLocaleCode } from '#lib/explain/locales.ts';
import { byLang, type ExplainKey } from '#lib/explain/lang.ts';
import { intlOfKey } from '#lib/locale/registry.ts';
import { cardShortsOf, shortAddress } from '#lib/format/address.ts';

/** As many watch lines as Simple shows before "N more". */
const WATCH_SHOWN = 3;

export interface BriefSaid {
	place: 'card' | 'lead' | 'also' | 'watch';
	/** The overview's answer it is ("what", "now", "later"), when it is one. */
	label?: 'what' | 'now' | 'later';
	id: string;
	text: string;
	/** Its caption lines (conditions, values the sentence leaves out). */
	notes: string[];
}

const reportOf = (view: unknown): unknown => {
	const v = view as { result?: unknown; kind?: string; value?: unknown };
	const result = (v && 'result' in v ? v.result : v) as { kind?: string; value?: unknown };
	return result?.kind === 'Classified' ? result.value : null;
};

/** The brief's shown lines in this locale, or [] for a report without one. */
export function briefSaid(view: unknown, tag: ExplainLocaleCode, native = 'ETH'): BriefSaid[] {
	const brief: Brief | null = briefOf(reportOf(view));
	if (!brief) return [];
	// The card's own conditions (whose assets, when) are said once, above its lines.
	const shared: unknown[] = Array.isArray(brief.conditions) ? [...brief.conditions] : [];
	const base: Omit<BriefFormat, 'asset'> = {
		code: tag,
		intl: intlOfKey(tag),
		native,
		checking: false,
		shared,
		said: new Set(shared.map(conditionKey))
	};
	const f: BriefFormat = { ...base, asset: assetOfBrief(brief, base) };
	const said = (place: BriefSaid['place'], l: BriefLine): BriefSaid[] => {
		try {
			const r = renderLine(l, f);
			return r.unglossed ? [] : [{ place, id: r.id, text: r.text, notes: r.notes }];
		} catch {
			return [];
		}
	};
	const card = shared.flatMap((c) => {
		try {
			return [conditionText(c, f)];
		} catch {
			return [];
		}
	});
	return [
		...(card.length
			? [{ place: 'card' as const, id: 'conditions', text: card.join('; '), notes: [] }]
			: []),
		...(brief.lead ? said('lead', brief.lead) : []),
		...(brief.also ?? []).flatMap((l) => said('also', l)),
		...(brief.watch ?? [])
			// Simple never shows a line that restates the lead.
			.filter((l) => !l.generic && !(l as { restates_lead?: boolean }).restates_lead)
			.flatMap((l) => said('watch', l))
			.slice(0, WATCH_SHOWN)
	];
}

/**
 * Every condition the brief states (its card's, then its lead's and also lines'), once each,
 * as "Kind: what the screen says". A kind this layer has no check for is still listed: the
 * verifier holds every line to it.
 */
export function briefConditions(view: unknown, tag: ExplainLocaleCode, native = 'ETH'): string[] {
	const brief: Brief | null = briefOf(reportOf(view));
	if (!brief) return [];
	const f: BriefFormat = {
		code: tag,
		intl: intlOfKey(tag),
		native,
		checking: false
	};
	const all: unknown[] = [
		...(Array.isArray(brief.conditions) ? brief.conditions : []),
		...[brief.lead, ...(brief.also ?? [])].flatMap((l) => (l ? [...(l.conditions ?? [])] : []))
	];
	const seen = new Set<string>();
	return all.flatMap((c) => {
		const key = conditionKey(c);
		if (seen.has(key)) return [];
		seen.add(key);
		const kind =
			c && typeof c === 'object' && typeof (c as { kind?: unknown }).kind === 'string'
				? (c as { kind: string }).kind
				: String(c);
		let text = kind;
		try {
			text = conditionText(c, f);
		} catch {
			// An unknown kind: its name stands.
		}
		return [`${kind}: ${text}`];
	});
}

// ---------------------------------------------------------------------------
// The overview's three answers (Report.overview): what you sign, what this run shows,
// what it makes possible later. Rendered with the shared brief templates where they have
// words for the id; otherwise from the id and its slots here (said so: the screen's own
// words may differ until the shared templates cover these ids).
// ---------------------------------------------------------------------------

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);
const str = (x: unknown) => (typeof x === 'string' ? x : typeof x === 'number' ? String(x) : '');
const kindOf = (x: unknown) => (isObj(x) ? str(x.kind) : str(x));
/** An address as the card shortens it (format/address.ts `cardShortsOf`): set per overview. */
let short: (a: string) => string = (a) => a;

/** A slot's value as the screen would say it, roughly: a party's name or address, a symbol, an amount. */
const slotText = (s: Obj): string => {
	switch (kindOf(s)) {
		case 'Party': {
			const p = s.party as Obj;
			const id = isObj(p?.identity) ? str((p.identity as Obj).name) : '';
			return id || short(str(p?.address)) || str(p?.name);
		}
		case 'Asset':
			return str((s.asset as Obj)?.symbol) || short(str((s.asset as Obj)?.address));
		case 'Amount':
			return str((s.amount as Obj)?.text);
		case 'Count':
			return str(s.count);
		case 'Account':
			return short(str((s.account as Obj)?.address));
		case 'Args':
			return (Array.isArray(s.args) ? s.args : [])
				.map((a) => {
					const note = kindOf((a as Obj).note);
					return `${str((a as Obj).name)} = ${short(str((a as Obj).value))}${note ? ` (${note})` : ''}`;
				})
				.join(', ');
		case 'Revert':
			return str(s.text);
		case 'ControlWrite': {
			const w = (s.write ?? {}) as Obj;
			return `${kindOf(w.slot) || 'control'} of ${short(str(w.account))}: ${short(str(w.before))} → ${short(str(w.after))}`;
		}
		default:
			return str(s.text) || kindOf(s.role);
	}
};
const byRole = (line: Obj, kind: string, role?: string) =>
	(Array.isArray(line.slots) ? (line.slots as Obj[]) : [])
		.filter((s) => kindOf(s) === kind && (!role || kindOf(s.role) === role))
		.map(slotText)
		.filter(Boolean);

/** Words for the overview ids the shared templates do not cover yet (en, zh). */
const OWN: Record<string, (l: Obj) => Record<ExplainKey, string>> = {
	RunSucceeds: () => ({
		en: 'In this simulation, it succeeds.',
		zh: '按这次模拟，它会成功。',
		'zh-TW': '依這次模擬，它會成功。'
	}),
	// A call one registry descriptor describes: the call, and the descriptor's words, attributed.
	DescribedCall: (l) => {
		const d = (Array.isArray(l.slots) ? (l.slots as Obj[]) : []).find(
			(x) => kindOf(x) === 'Described'
		);
		const c = isObj(d?.call) ? (d!.call as Obj) : {};
		const title =
			str(isObj(c.interpolated) ? (c.interpolated as Obj).text : '') ||
			str(isObj(c.intent) ? (c.intent as Obj).text : '');
		const fn = byRole(l, 'Text', 'Function')[0] ?? 'a function';
		const to = byRole(l, 'Party')[0] ?? 'a contract';
		return {
			en: `You call ${fn} on ${to}${title ? `; its descriptor reads it as “${title}”` : ''}.`,
			zh: `你调用 ${to} 的 ${fn}${title ? `；其展示说明写作“${title}”` : ''}。`,
			'zh-TW': `你呼叫 ${to} 的 ${fn}${title ? `；其描述檔寫作「${title}」` : ''}。`
		};
	},
	// The card's batch title ("2 calls, in this order" / "依次执行 2 个调用").
	Batch: (l) => ({
		en: `You run ${byRole(l, 'Count')[0] ?? 'several'} calls, in this order.`,
		zh: `你依次执行 ${byRole(l, 'Count')[0] ?? '多'} 个调用。`,
		'zh-TW': `你依序執行 ${byRole(l, 'Count')[0] ?? '多'} 個呼叫。`
	}),
	OffChainSignature: () => ({
		en: 'This is an off-chain signature: signing it sends nothing to the chain by itself.',
		zh: '这是链下签名：签名本身不会往链上发送任何东西。',
		'zh-TW': '這是鏈下簽名：光是簽署，不會往鏈上送出任何東西。'
	}),
	WhenExecuted: () => ({
		en: 'Signing changes nothing by itself; it takes effect once the account executes it.',
		zh: '签名本身不改变任何东西；账户执行时才生效。',
		'zh-TW': '光是簽署，鏈上不會有任何變動；帳戶執行時才生效。'
	}),
	NotSimulated: () => ({ en: 'It was not simulated.', zh: '没有模拟。', 'zh-TW': '沒有模擬。' }),
	RunChangesControl: (l) => {
		const writes = byRole(l, 'ControlWrite');
		return {
			en: `In this simulation, it changes control${writes.length ? `: ${writes.join('; ')}` : ''}.`,
			zh: `按这次模拟，它会改变控制权${writes.length ? `：${writes.join('；')}` : ''}。`,
			'zh-TW': `依這次模擬，它會改變控制權${writes.length ? `：${writes.join('；')}` : ''}。`
		};
	},
	RunRevokes: (l) => {
		const assets = byRole(l, 'Asset');
		return {
			en: `In this simulation, it takes back a permission${assets.length ? ` over ${assets.join(', ')}` : ''}.`,
			zh: `按这次模拟，它会收回${assets.length ? ` ${assets.join('、')} 的` : ''}授权。`,
			'zh-TW': `依這次模擬，它會撤銷${assets.length ? ` ${assets.join('、')} 的` : ''}授權。`
		};
	},
	RunGrants: (l) => {
		const assets = byRole(l, 'Asset');
		return {
			en: `In this simulation, it changes permissions${assets.length ? ` over ${assets.join(', ')}` : ''}.`,
			zh: `按这次模拟，它会改变${assets.length ? ` ${assets.join('、')} 的` : ''}授权。`,
			'zh-TW': `依這次模擬，它會改變${assets.length ? ` ${assets.join('、')} 的` : ''}授權。`
		};
	},
	RecipientUnidentified: (l) => ({
		en: `Elume cannot identify the recipient ${byRole(l, 'Party')[0] ?? ''}.`.replace(' .', '.'),
		zh: `Elume 无法识别收款方 ${byRole(l, 'Party')[0] ?? ''}。`,
		'zh-TW': `Elume 無法辨識接收方 ${byRole(l, 'Party')[0] ?? ''}。`
	}),
	Unclear: () => ({
		en: 'What this request does cannot be told from it.',
		zh: '从请求本身看不出它会做什么。',
		'zh-TW': '從請求本身看不出它會做什麼。'
	}),
	Skipped: () => ({
		en: 'The network skips this authorization: nothing is delegated.',
		zh: '网络会跳过这份授权：不会发生委托。',
		'zh-TW': '網路會跳過這份授權：不會發生委託。'
	}),
	CallFunction: (l) => ({
		en: `You call ${byRole(l, 'Text', 'Function')[0] ?? 'a function'} on ${byRole(l, 'Party')[0] ?? 'a contract'}${byRole(l, 'Args').length ? ` (${byRole(l, 'Args')[0]})` : ''}.`,
		zh: `你调用 ${byRole(l, 'Party')[0] ?? '合约'} 的 ${byRole(l, 'Text', 'Function')[0] ?? '函数'}${byRole(l, 'Args').length ? `（${byRole(l, 'Args')[0]}）` : ''}。`,
		'zh-TW': `你呼叫 ${byRole(l, 'Party')[0] ?? '合約'} 的 ${byRole(l, 'Text', 'Function')[0] ?? '函式'}${byRole(l, 'Args').length ? `（${byRole(l, 'Args')[0]}）` : ''}。`
	}),
	MaySpendAllUntilRevoked: (l) => ({
		en: `Afterwards ${byRole(l, 'Party')[0] ?? 'the spender'} may spend all your ${byRole(l, 'Asset')[0] ?? 'tokens'} until it is revoked.`,
		zh: `此后 ${byRole(l, 'Party')[0] ?? '对方'} 可以动用你全部的 ${byRole(l, 'Asset')[0] ?? '代币'}，直到撤销。`,
		'zh-TW': `之後 ${byRole(l, 'Party')[0] ?? '對方'} 可以動用你全部的 ${byRole(l, 'Asset')[0] ?? '代幣'}，直到你撤銷授權。`
	}),
	MaySpendUpTo: (l) => ({
		en: `Afterwards ${byRole(l, 'Party')[0] ?? 'the spender'} may spend up to ${byRole(l, 'Amount')[0] ?? 'the amount'} ${byRole(l, 'Asset')[0] ?? ''}.`.replace(
			/ \./,
			'.'
		),
		zh: `此后 ${byRole(l, 'Party')[0] ?? '对方'} 最多可以动用 ${byRole(l, 'Amount')[0] ?? '这笔'} ${byRole(l, 'Asset')[0] ?? ''}。`,
		'zh-TW': `之後 ${byRole(l, 'Party')[0] ?? '對方'} 最多可以動用 ${byRole(l, 'Amount')[0] ?? '這筆'} ${byRole(l, 'Asset')[0] ?? ''}。`
	}),
	MayMoveOnlyAs: (l) => ({
		en: `Afterwards ${byRole(l, 'Party')[0] ?? 'the spender'} may move ${byRole(l, 'Asset')[0] ?? 'the tokens'} only as its code allows.`,
		zh: `此后 ${byRole(l, 'Party')[0] ?? '对方'} 只能按它的代码动用 ${byRole(l, 'Asset')[0] ?? '这些代币'}。`,
		'zh-TW': `之後 ${byRole(l, 'Party')[0] ?? '對方'} 只能依它的程式碼動用 ${byRole(l, 'Asset')[0] ?? '這些代幣'}。`
	}),
	NoLongerMay: (l) => ({
		en: `Afterwards ${byRole(l, 'Party')[0] ?? 'the spender'} may no longer move ${byRole(l, 'Asset')[0] ?? 'the tokens'}.`,
		zh: `此后 ${byRole(l, 'Party')[0] ?? '对方'} 不能再动用 ${byRole(l, 'Asset')[0] ?? '这些代币'}。`,
		'zh-TW': `之後 ${byRole(l, 'Party')[0] ?? '對方'} 不能再動用 ${byRole(l, 'Asset')[0] ?? '這些代幣'}。`
	}),
	MayActAsDelegate: (l) => ({
		en: `Afterwards ${byRole(l, 'Party')[0] ?? 'the delegate'} may act for you there.`,
		zh: `此后 ${byRole(l, 'Party')[0] ?? '对方'} 可以在那里代你操作。`,
		'zh-TW': `之後 ${byRole(l, 'Party')[0] ?? '對方'} 可以在那裡代你操作。`
	}),
	MayControl: (l) => ({
		en: `Afterwards ${byRole(l, 'Party')[0] ?? 'the other side'} may control the account.`,
		zh: `此后 ${byRole(l, 'Party')[0] ?? '对方'} 可以控制这个账户。`,
		'zh-TW': `之後 ${byRole(l, 'Party')[0] ?? '對方'} 可以控制這個帳戶。`
	}),
	MayRunAsAccount: (l) => ({
		en: `Afterwards code at ${byRole(l, 'Party')[0] ?? 'the other side'} may run as the account.`,
		zh: `此后 ${byRole(l, 'Party')[0] ?? '对方'} 的代码可以以这个账户的身份运行。`,
		'zh-TW': `之後 ${byRole(l, 'Party')[0] ?? '對方'} 的程式碼可以用這個帳戶的身分執行。`
	}),
	MayFill: () => ({
		en: 'Afterwards the order can be filled by whoever its terms allow.',
		zh: '此后，订单条款允许的人可以成交这份订单。',
		'zh-TW': '之後，訂單條款允許的人都可以成交這份訂單。'
	}),
	MayUseSignature: () => ({
		en: 'Afterwards whoever holds the signature may submit it.',
		zh: '此后，拿到这份签名的人可以提交它。',
		'zh-TW': '之後，拿到這份簽名的人都可以提交它。'
	}),
	SendMany: (l) => {
		// The total with its asset once (its text may already end with the symbol: "… ETH ETH").
		const amount = byRole(l, 'Amount')[0] ?? '';
		const asset = byRole(l, 'Asset')[0] ?? '';
		const total = asset && !amount.endsWith(asset) ? `${amount} ${asset}` : amount;
		return {
			en: `You send to ${byRole(l, 'Count')[0] ?? 'several'} recipients${amount ? `, ${total} in all` : ''}.`,
			zh: `你向 ${byRole(l, 'Count')[0] ?? '多个'} 个地址付款${amount ? `，共 ${total}` : ''}。`,
			'zh-TW': `你向 ${byRole(l, 'Count')[0] ?? '多個'} 個地址付款${amount ? `，共 ${total}` : ''}。`
		};
	},
	AllowMany: (l) => ({
		en: `You give ${byRole(l, 'Count')[0] ?? 'several'} permissions to spend your tokens.`,
		zh: `你给出 ${byRole(l, 'Count')[0] ?? '多份'} 份动用代币的授权。`,
		'zh-TW': `你給出 ${byRole(l, 'Count')[0] ?? '多'} 項動用代幣的授權。`
	}),
	AllowManyUnlimited: (l) => ({
		en: `You give ${byRole(l, 'Count')[0] ?? 'several'} unlimited permissions to spend your tokens.`,
		zh: `你给出 ${byRole(l, 'Count')[0] ?? '多份'} 份不设上限的代币授权。`,
		'zh-TW': `你給出 ${byRole(l, 'Count')[0] ?? '多'} 項無上限的代幣授權。`
	})
};

/** The overview's three answers in this locale, as the writer's "already shown". */
export function overviewSaid(view: unknown, tag: ExplainLocaleCode, native = 'ETH'): BriefSaid[] {
	const report = reportOf(view) as Obj | null;
	const o = report && isObj(report.overview) ? (report.overview as Obj) : null;
	if (!o) return [];
	const f: BriefFormat = {
		code: tag,
		intl: intlOfKey(tag),
		native,
		checking: false,
		// The card as its reader sees it: for a transaction entered by its hash, said of the
		// transaction and its sender, never "you" (the writer copied the signer's "You call…").
		...(kindOf(report?.perspective) === 'Observer' && { perspective: 'observer' as const })
	};
	const out: BriefSaid[] = [];
	// Every address in the card's own short form: what the reader sees beside the sentence.
	const shortOf = cardShortsOf(o);
	short = shortOf;
	const carded = (
		r: { text: string; notes: string[]; addresses: Record<string, string> },
		line: unknown
	) => {
		let { text, notes } = r;
		// The addresses the renderer names (and the accounts and zones of the line's conditions,
		// which it says in its own short form: the card swaps those too, ui/result/overview.ts).
		const named: Record<string, string> = { ...r.addresses };
		JSON.stringify(line, (_, v) => {
			if (typeof v === 'string' && /^0x[0-9a-fA-F]{40}$/.test(v)) named[shortAddress(v)] = v;
			return typeof v === 'bigint' ? String(v) : v;
		});
		for (const [shown, full] of Object.entries(named)) {
			text = text.split(shown).join(shortOf(full));
			notes = notes.map((n) => n.split(shown).join(shortOf(full)));
		}
		return { text, notes };
	};
	// No asset moves in the run: the card's flow is empty, which the card shows too.
	const flow = Array.isArray(o.flow) ? o.flow : [];
	const nothingMoves =
		!flow.length &&
		['RunSucceeds', 'WhenExecuted', 'RunGrants', 'RunRevokes', 'RunChangesControl'].includes(
			kindOf(isObj(o.now) ? o.now.id : '')
		);
	// A batch of calls: `what` counts them, each call's own answer follows it ("Call 2: …").
	const calls = (Array.isArray(o.calls) ? o.calls : []).filter(isObj);
	const answers: {
		k: 'what' | 'now' | 'later' | null;
		place: BriefSaid['place'];
		l: unknown;
		n?: number;
	}[] = [
		{ k: 'what', place: 'lead', l: o.what },
		...calls.map((l, i) => ({ k: null, place: 'also' as const, l, n: i + 1 })),
		{ k: 'now', place: 'also', l: o.now },
		{ k: 'later', place: 'also', l: o.later }
	];
	for (const { k, place, l, n } of answers) {
		if (!isObj(l)) continue;
		const id = kindOf(l.id);
		let text = '';
		let notes: string[] = [];
		let own = false;
		try {
			const r = renderLine(l as unknown as BriefLine, f);
			if (!r.verbatim && !r.unglossed) ({ text, notes } = carded(r, l));
		} catch {
			// rendered below
		}
		if (!text) {
			const words = OWN[id]?.(l);
			text = words
				? words[tag]
				: `${id}: ${(Array.isArray(l.slots) ? (l.slots as Obj[]) : []).map(slotText).filter(Boolean).join(', ')}`;
			own = true;
		}
		// The core's one point under it is shown on the card too.
		if (isObj(l.point)) {
			try {
				const p = renderLine(l.point as unknown as BriefLine, f);
				if (!p.verbatim && !p.unglossed) {
					const r = carded(p, l.point);
					notes = [...notes, r.text, ...r.notes];
				}
			} catch {
				// not shown
			}
		}
		const grade = kindOf(l.grade);
		if (n)
			text = `${byLang(tag, { zh: `调用 ${n}：`, 'zh-TW': `第 ${n} 個呼叫：`, en: `Call ${n}: ` })}${text}`;
		out.push({
			place,
			id,
			text,
			notes: [
				...notes,
				...(grade ? [`grade: ${grade}`] : []),
				...(own ? ['worded here from the id'] : [])
			],
			...(k && { label: k })
		});
	}
	if (nothingMoves && out.length) {
		out[out.length - 1].notes.push(
			byLang(tag, {
				zh: '这次模拟里余额没有变化，没有资产转出',
				'zh-TW': '這次模擬裡餘額沒有變化，也沒有資產轉出',
				en: 'in this run no balance changes and no asset moves'
			})
		);
	}
	return out;
}
