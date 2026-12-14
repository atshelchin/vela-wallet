/**
 * A batch of calls (EIP-5792 `wallet_sendCalls`) on the card, replayed through the current core
 * (rust/…/fixtures/review/expert3, every read answered from its recording), in both locales:
 * the title counts the calls, each call is its own row in order (never only the first), and the
 * wallet-compare step lists each call's recipient. Also: a malformed batch's error and the
 * wallet guide's console line, in each language.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { Report } from '#lib/core/inspect.ts';
import { assetOfBrief, briefOf } from '#lib/brief/index.ts';
import { replayReport } from '#lib/explain/fixtures/replay.ts';
import { overviewOf } from './overview.ts';
import { OVERVIEW_WORDS } from './words.ts';
import { cardOf, type Card, type Thing } from './card.ts';
import { compareOf } from '../details/model.ts';
import { msgParts } from '../msg/render.ts';
import type { Msg } from '../msg/types.ts';
import { en } from '../i18n/en.ts';
import { zh } from '../i18n/zh.ts';

let report: Report;
beforeAll(async () => {
	report = await replayReport('expert3', '22-sendcalls-approve-transfer');
}, 120_000);

function cardIn(code: 'zh' | 'en', r: Report = report, checking = false): Card {
	const base = {
		code,
		intl: code === 'zh' ? 'zh-CN' : 'en',
		native: 'ETH',
		checking,
		nativeUnset: false
	};
	const brief = briefOf(r);
	const f = { ...base, asset: brief ? assetOfBrief(brief, base) : undefined };
	const ov = overviewOf(r, f, OVERVIEW_WORDS[code])!;
	expect(ov.calls).toHaveLength(2);
	// The request's kind in words, as the page gives it (the batch's: "一批调用" / "Batch of calls").
	const kindName = code === 'zh' ? '一批调用' : 'Batch of calls';
	return cardOf(r, ov, { ...f, kindName, notReduced: '—' });
}

/** The second call not read (yet): the core's `CallUnknown`, its target the only slot. */
function secondUnread(): Report {
	const r = structuredClone(report);
	type Line = { id: unknown; slots: { kind: string; role?: unknown; party?: unknown }[] };
	const calls = (r as unknown as { overview: { calls: Line[] } }).overview.calls;
	const to = calls[1].slots.find((x) => x.kind === 'Party')!;
	calls[1] = {
		...calls[1],
		id: { kind: 'CallUnknown' },
		slots: [{ ...to, role: { kind: 'Target' } }]
	};
	return r;
}

const text = (x: Thing): string =>
	x.kind === 'text'
		? x.text
		: x.kind === 'asset'
			? `${x.amount ?? ''} ${x.symbol}`.trim()
			: x.kind === 'party'
				? (x.name ?? x.short ?? '')
				: '';

describe('a batch of calls on the card', () => {
	for (const [code, w] of [
		['zh', { title: '依次执行 2 个调用', call: '调用', allow: '授权', send: '转账' }],
		['en', { title: '2 calls, in this order', call: 'Call', allow: 'Approve', send: 'Send' }]
	] as const)
		it(`lists each call in order, under a title that counts them (${code})`, () => {
			const c = cardIn(code);
			expect(c.title).toBe(w.title);
			const calls = c.rows.filter((r) => r.key === 'call');
			expect(calls.map((r) => r.label)).toEqual([`${w.call} 1`, `${w.call} 2`]);
			// Each call's own title first, then what it gives or permits (the second call is never
			// dropped because the first says something).
			expect(text(calls[0].things![0])).toBe(w.allow);
			expect(text(calls[1].things![0])).toBe(w.send);
			expect(calls[1].things!.some((x) => x.kind === 'asset')).toBe(true);
			// No 内容 row of its own: the calls are the content.
			expect(c.rows.some((r) => r.key === 'what')).toBe(false);
		});

	// While the checks run, a call not read yet is titled as its finished row is ("调用"), never
	// with the batch's own kind name: "调用 2 · 调用 · 正在识别…", then "调用 2 · 调用 · 未能识别的函数".
	for (const [code, w] of [
		['zh', { call: '调用', checking: '正在识别…', done: '未能识别的函数', batch: '一批调用' }],
		[
			'en',
			{ call: 'Call', checking: 'Identifying…', done: 'an unrecognised function', batch: 'Batch' }
		]
	] as const)
		it(`a call still being identified reads as its finished row does (${code})`, () => {
			const row = (checking: boolean) =>
				cardIn(code, secondUnread(), checking).rows.filter((r) => r.key === 'call')[1];
			const busy = row(true);
			const done = row(false);
			expect(busy.label).toBe(`${w.call} 2`);
			// Its title, what it does, then its counterparty: the same shape either way.
			const [bt, bw, ...bp] = busy.things!.map(text);
			const [dt, dw, ...dp] = done.things!.map(text);
			expect([bt, bw]).toEqual([w.call, w.checking]);
			expect([dt, dw]).toEqual([w.call, w.done]);
			expect(bp).toEqual(dp);
			for (const x of busy.things!) expect(text(x)).not.toContain(w.batch);
		});

	// The batch's own account, once in the head: its signer (the envelope's `from`).
	it('the batch names its signer once, in the head', () => {
		const from = (report as unknown as { request: { from: string } }).request.from;
		expect(from).toMatch(/^0x[0-9a-fA-F]{40}$/);
		for (const code of ['zh', 'en'] as const)
			expect(cardIn(code).sender).toEqual({ role: 'signer', address: from, name: null });
	});

	// Each call's party with its role in words, after what the call gives or permits.
	for (const [code, w] of [
		['zh', { spender: '被授权方', recipient: '接收方' }],
		['en', { spender: 'Spender', recipient: 'Recipient' }]
	] as const)
		it(`each call says its party's role (${code})`, () => {
			const calls = cardIn(code).rows.filter((r) => r.key === 'call');
			const party = (i: number) => {
				const things = calls[i].things!;
				const at = things.findIndex((x) => x.kind === 'party');
				return { at, x: things[at] as Extract<Thing, { kind: 'party' }>, things };
			};
			expect(party(0).x.roleWord).toBe(w.spender);
			expect(party(1).x.roleWord).toBe(w.recipient);
			// An approval: its title, the amount, then the spender.
			expect(party(0).things.map((x) => x.kind)).toEqual(['text', 'asset', 'party']);
		});

	// A function call: the contract right after its function, before the arguments.
	it('a function call names its contract before its arguments', () => {
		const r = structuredClone(report);
		type Line = { id: unknown; slots: Record<string, unknown>[] };
		const calls = (r as unknown as { overview: { calls: Line[] } }).overview.calls;
		const to = calls[1].slots.find((x) => x.kind === 'Party')! as { party: object };
		calls[1] = {
			...calls[1],
			id: { kind: 'CallFunction' },
			slots: [
				{ kind: 'Text', role: { kind: 'Function' }, text: 'subscribe(address,uint256,uint8)' },
				{ kind: 'Party', role: { kind: 'Target' }, party: { ...to.party, is_contract: true } },
				{
					kind: 'Args',
					role: { kind: 'Args' },
					args: [
						{
							name: 'beneficiary',
							ty: 'address',
							value: '0x1111111111111111111111111111111111111111'
						},
						{ name: 'months', ty: 'uint8', value: '1' }
					]
				}
			]
		};
		for (const [code, word] of [
			['zh', '合约'],
			['en', 'Contract']
		] as const) {
			const row = cardIn(code, r).rows.filter((x) => x.key === 'call')[1];
			const kinds = row.things!.map((x) => x.kind);
			expect(kinds.slice(0, 2)).toEqual(['text', 'party']);
			expect(kinds.slice(2).every((k) => k === 'arg')).toBe(true);
			expect((row.things![1] as Extract<Thing, { kind: 'party' }>).roleWord).toBe(word);
		}
	});

	it('the wallet-compare step names each call’s recipient', () => {
		const rows = compareOf(report);
		const to = rows.filter((r) => r.key === 'callTo');
		expect(to.map((r) => r.n)).toEqual([1, 2]);
		for (const r of to) expect(r.value).toMatch(/^0x[0-9a-fA-F]{40}$/);
	});
});

describe('a malformed batch, in the reader’s language', () => {
	const said = (m: Msg, code: 'en' | 'zh') =>
		msgParts(m, code, code === 'zh' ? 'zh-CN' : 'en')
			.map((p) => ('text' in p ? p.text : ''))
			.join('');
	it('says which part is wrong', () => {
		const m: Msg = {
			id: { kind: 'BatchCallEmpty' },
			slots: [{ name: 'call', value: { kind: 'Count', n: 2 } }]
		};
		expect(said(m, 'zh')).toBe(
			'第 2 个调用既没有接收方（“to”），也没有数据（“data”），没有可发送的内容。'
		);
		expect(said(m, 'en')).toBe(
			'Call 2 has neither a recipient (“to”) nor data (“data”): there is nothing to send.'
		);
	});
});

describe('the wallet guide’s console line', () => {
	it('names wallet_sendCalls in both languages', () => {
		expect(JSON.stringify(en)).toContain('wallet_sendCalls');
		expect(JSON.stringify(zh)).toContain('wallet_sendCalls');
	});
});
