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
		intl: tag === 'zh' ? 'zh-CN' : 'en-US',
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
		intl: tag === 'zh' ? 'zh-CN' : 'en-US',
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
const short = (a: string) =>
	/^0x[0-9a-fA-F]{40}$/.test(a) ? `${a.slice(0, 8)}…${a.slice(-6)}` : a;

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
const OWN: Record<string, (l: Obj) => { en: string; zh: string }> = {
	RunSucceeds: () => ({ en: 'In this simulation, it succeeds.', zh: '按这次模拟，它会成功。' }),
	OffChainSignature: () => ({
		en: 'This is an off-chain signature: signing it sends nothing to the chain by itself.',
		zh: '这是链下签名：签名本身不会往链上发送任何东西。'
	}),
	WhenExecuted: () => ({
		en: 'Signing changes nothing by itself; it takes effect once the account executes it.',
		zh: '签名本身不改变任何东西；账户执行时才生效。'
	}),
	NotSimulated: () => ({ en: 'It was not simulated.', zh: '没有模拟。' }),
	RunChangesControl: (l) => {
		const writes = byRole(l, 'ControlWrite');
		return {
			en: `In this simulation, it changes control${writes.length ? `: ${writes.join('; ')}` : ''}.`,
			zh: `按这次模拟，它会改变控制权${writes.length ? `：${writes.join('；')}` : ''}。`
		};
	},
	RunRevokes: (l) => {
		const assets = byRole(l, 'Asset');
		return {
			en: `In this simulation, it takes back a permission${assets.length ? ` over ${assets.join(', ')}` : ''}.`,
			zh: `按这次模拟，它会收回${assets.length ? ` ${assets.join('、')} 的` : ''}授权。`
		};
	},
	RunGrants: (l) => {
		const assets = byRole(l, 'Asset');
		return {
			en: `In this simulation, it changes permissions${assets.length ? ` over ${assets.join(', ')}` : ''}.`,
			zh: `按这次模拟，它会改变${assets.length ? ` ${assets.join('、')} 的` : ''}授权。`
		};
	},
	RecipientUnidentified: (l) => ({
		en: `Elume cannot identify the recipient ${byRole(l, 'Party')[0] ?? ''}.`.replace(' .', '.'),
		zh: `Elume 无法识别收款方 ${byRole(l, 'Party')[0] ?? ''}。`
	}),
	Unclear: () => ({
		en: 'What this request does cannot be told from it.',
		zh: '从请求本身看不出它会做什么。'
	}),
	Skipped: () => ({
		en: 'The network skips this authorization: nothing is delegated.',
		zh: '网络会跳过这份授权：不会发生委托。'
	}),
	CallFunction: (l) => ({
		en: `You call ${byRole(l, 'Text', 'Function')[0] ?? 'a function'} on ${byRole(l, 'Party')[0] ?? 'a contract'}${byRole(l, 'Args').length ? ` (${byRole(l, 'Args')[0]})` : ''}.`,
		zh: `你调用 ${byRole(l, 'Party')[0] ?? '合约'} 的 ${byRole(l, 'Text', 'Function')[0] ?? '函数'}${byRole(l, 'Args').length ? `（${byRole(l, 'Args')[0]}）` : ''}。`
	}),
	MaySpendAllUntilRevoked: (l) => ({
		en: `Afterwards ${byRole(l, 'Party')[0] ?? 'the spender'} may spend all your ${byRole(l, 'Asset')[0] ?? 'tokens'} until it is revoked.`,
		zh: `此后 ${byRole(l, 'Party')[0] ?? '对方'} 可以动用你全部的 ${byRole(l, 'Asset')[0] ?? '代币'}，直到撤销。`
	}),
	MaySpendUpTo: (l) => ({
		en: `Afterwards ${byRole(l, 'Party')[0] ?? 'the spender'} may spend up to ${byRole(l, 'Amount')[0] ?? 'the amount'} ${byRole(l, 'Asset')[0] ?? ''}.`.replace(
			/ \./,
			'.'
		),
		zh: `此后 ${byRole(l, 'Party')[0] ?? '对方'} 最多可以动用 ${byRole(l, 'Amount')[0] ?? '这笔'} ${byRole(l, 'Asset')[0] ?? ''}。`
	}),
	MayMoveOnlyAs: (l) => ({
		en: `Afterwards ${byRole(l, 'Party')[0] ?? 'the spender'} may move ${byRole(l, 'Asset')[0] ?? 'the tokens'} only as its code allows.`,
		zh: `此后 ${byRole(l, 'Party')[0] ?? '对方'} 只能按它的代码动用 ${byRole(l, 'Asset')[0] ?? '这些代币'}。`
	}),
	NoLongerMay: (l) => ({
		en: `Afterwards ${byRole(l, 'Party')[0] ?? 'the spender'} may no longer move ${byRole(l, 'Asset')[0] ?? 'the tokens'}.`,
		zh: `此后 ${byRole(l, 'Party')[0] ?? '对方'} 不能再动用 ${byRole(l, 'Asset')[0] ?? '这些代币'}。`
	}),
	MayActAsDelegate: (l) => ({
		en: `Afterwards ${byRole(l, 'Party')[0] ?? 'the delegate'} may act for you there.`,
		zh: `此后 ${byRole(l, 'Party')[0] ?? '对方'} 可以在那里代你操作。`
	}),
	MayControl: (l) => ({
		en: `Afterwards ${byRole(l, 'Party')[0] ?? 'the other side'} may control the account.`,
		zh: `此后 ${byRole(l, 'Party')[0] ?? '对方'} 可以控制这个账户。`
	}),
	MayRunAsAccount: (l) => ({
		en: `Afterwards code at ${byRole(l, 'Party')[0] ?? 'the other side'} may run as the account.`,
		zh: `此后 ${byRole(l, 'Party')[0] ?? '对方'} 的代码可以以这个账户的身份运行。`
	}),
	MayFill: () => ({
		en: 'Afterwards the order can be filled by whoever its terms allow.',
		zh: '此后，订单条款允许的人可以成交这份订单。'
	}),
	MayUseSignature: () => ({
		en: 'Afterwards whoever holds the signature may submit it.',
		zh: '此后，拿到这份签名的人可以提交它。'
	}),
	SendMany: (l) => ({
		en: `You send to ${byRole(l, 'Count')[0] ?? 'several'} recipients${byRole(l, 'Amount')[0] ? `, ${byRole(l, 'Amount')[0]} ${byRole(l, 'Asset')[0] ?? ''} in all` : ''}.`,
		zh: `你向 ${byRole(l, 'Count')[0] ?? '多个'} 个地址付款${byRole(l, 'Amount')[0] ? `，共 ${byRole(l, 'Amount')[0]} ${byRole(l, 'Asset')[0] ?? ''}` : ''}。`
	}),
	AllowMany: (l) => ({
		en: `You give ${byRole(l, 'Count')[0] ?? 'several'} permissions to spend your tokens.`,
		zh: `你给出 ${byRole(l, 'Count')[0] ?? '多份'} 份动用代币的授权。`
	}),
	AllowManyUnlimited: (l) => ({
		en: `You give ${byRole(l, 'Count')[0] ?? 'several'} unlimited permissions to spend your tokens.`,
		zh: `你给出 ${byRole(l, 'Count')[0] ?? '多份'} 份不设上限的代币授权。`
	})
};

/** The overview's three answers in this locale, as the writer's "already shown". */
export function overviewSaid(view: unknown, tag: ExplainLocaleCode, native = 'ETH'): BriefSaid[] {
	const report = reportOf(view) as Obj | null;
	const o = report && isObj(report.overview) ? (report.overview as Obj) : null;
	if (!o) return [];
	const f: BriefFormat = {
		code: tag,
		intl: tag === 'zh' ? 'zh-CN' : 'en-US',
		native,
		checking: false
	};
	const out: BriefSaid[] = [];
	// No asset moves in the run: the card's flow is empty, which the card shows too.
	const flow = Array.isArray(o.flow) ? o.flow : [];
	const nothingMoves =
		!flow.length &&
		['RunSucceeds', 'WhenExecuted', 'RunGrants', 'RunRevokes', 'RunChangesControl'].includes(
			kindOf(isObj(o.now) ? o.now.id : '')
		);
	for (const [k, place] of [
		['what', 'lead'],
		['now', 'also'],
		['later', 'also']
	] as const) {
		const l = o[k];
		if (!isObj(l)) continue;
		const id = kindOf(l.id);
		let text = '';
		let notes: string[] = [];
		let own = false;
		try {
			const r = renderLine(l as unknown as BriefLine, f);
			if (!r.verbatim && !r.unglossed) {
				text = r.text;
				notes = r.notes;
			}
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
				const r = renderLine(l.point as unknown as BriefLine, f);
				if (!r.verbatim && !r.unglossed) notes = [...notes, r.text, ...r.notes];
			} catch {
				// not shown
			}
		}
		const grade = kindOf(l.grade);
		out.push({
			place,
			id,
			text,
			notes: [
				...notes,
				...(grade ? [`grade: ${grade}`] : []),
				...(own ? ['worded here from the id'] : [])
			],
			label: k
		});
	}
	if (nothingMoves && out.length) {
		out[out.length - 1].notes.push(
			tag === 'zh'
				? '这次模拟里余额没有变化，没有资产转出'
				: 'in this run no balance changes and no asset moves'
		);
	}
	return out;
}
