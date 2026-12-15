/**
 * Core round 22 on the card, through the replay helper (blind5, and blind4's r08 / r16 / r19), in
 * both locales: EIP-3009 authorizations, typed data a contract may accept, a Safe message,
 * authority recorded by a token's own event, a precompile, a refused run not determined.
 */
import type { LangKey } from '#lib/locale/registry.ts';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Report } from '#lib/core/inspect.ts';
import { replayReport } from '#lib/explain/fixtures/replay.ts';
import { cardFor, cardText } from './fixtures.ts';
import { attentionOf } from './attention.ts';
import type { Card } from './card.ts';

const CASES: [string, string][] = [
	['blind5', 'n07-usdc-3009-transfer'],
	['blind5', 'n07b-usdc-3009-receive'],
	['blind5', 'n16-ecrecover-precompile-value'],
	['blind5', 'n19c'],
	['blind5', 'n21-personal-sign-safetxhash'],
	['blind5', 'n23-safemessage-opaque'],
	['blind4', 'r16-siwe-domain-uri-mismatch'],
	['blind4', 'r19-comet-allow-manager']
];
const reports: Record<string, Report> = {};
beforeAll(async () => {
	for (const [set, id] of CASES) reports[id] = await replayReport(set, id);
}, 300_000);

const card = (id: string, code: LangKey): Card => cardFor(reports[id], code)!;
const row = (c: Card, key: string) => {
	const r = c.rows.find((x) => x.key === key);
	// The 内容 row left out because the lead says it (u23 D2): the lead and its captions.
	const lead = key === 'what' && c.lead ? [c.lead.answer.text, ...c.lead.notes].join(' · ') : '';
	if (!r) return lead;
	return r
		? cardText({ ...c, title: '', points: [], lead: null, rows: [r] })
				.slice(1)
				.join(' ') + (lead ? ` ${lead}` : '')
		: '';
};

describe('EIP-3009: a signed transfer authorization', () => {
	it('n07 (zh): title, 内容 with the whole-balance caption and the nonce state, 以后 who and how long', () => {
		const c = card('n07-usdc-3009-transfer', 'zh');
		expect(c.title).toBe('授权转账');
		const what = row(c, 'what');
		expect(what).toContain('41.192124 USDC');
		expect(what).toContain('这是你当时的全部余额');
		expect(what).toContain('授权编号 0xabab…abab：还没用过');
		expect(what).not.toMatch(/never \(the largest|账户：你的账户/);
		const later = row(c, 'later');
		expect(later).toMatch(
			/^签完之后 \| 任何拿到这份签名的人都可以从你的账户把 .*USDC 转给 0x7A3B…7a8b，只能用一次（永不过期）。$/
		);
		expect(later).not.toMatch(/USDC USDC|授权编号/);
	});
	it('n07 (en)', () => {
		const c = card('n07-usdc-3009-transfer', 'en');
		expect(c.title).toBe('Authorize a transfer');
		expect(row(c, 'what')).toContain('this is your whole balance at the time');
		expect(row(c, 'later')).toMatch(
			/Anyone holding this signature can move .* USDC from your account to 0x7A3B…7a8b, once \(it never expires\)\./
		);
	});
	it('n07b: only the payee can submit it (Receive)', () => {
		expect(row(card('n07b-usdc-3009-receive', 'zh'), 'later')).toContain(
			'只有收款方 0x7A3B…7a8b 可以提交它'
		);
		expect(row(card('n07b-usdc-3009-receive', 'en'), 'later')).toContain(
			'Only the payee 0x7A3B…7a8b can submit it'
		);
	});
	it('n07: the attention level, as for a standing power (whole balance, another address, never expires: round23.spec.ts)', () => {
		expect(attentionOf(card('n07-usdc-3009-transfer', 'zh')).why).toEqual(['wholeBalanceTransfer']);
	});
});

describe('typed data a contract may accept; a Safe message', () => {
	it('n23: the Safe treats it as signed, with its threshold; the point says what 32 bytes may be', () => {
		const zh = card('n23-safemessage-opaque', 'zh');
		expect(zh.title).toBe('批准 Safe 消息');
		expect(row(zh, 'what')).toContain('Safe 会把这条消息视为已签署（门槛 1 / 1 位所有者）');
		expect(zh.points.map((p) => p.text)).toEqual(['消息内容是 32 字节，可能是任何东西的哈希。']);
		const en = card('n23-safemessage-opaque', 'en');
		expect(row(en, 'what')).toContain(
			'The Safe will treat this message as signed (threshold 1 of 1 owner)'
		);
	});
	it('n21: a message never "moves nothing"', () => {
		for (const code of ['zh', 'en'] as const) {
			const t = cardText(card('n21-personal-sign-safetxhash', code)).join(' ');
			expect(t).not.toMatch(/不会转走资产|不会动用资产|moves no assets/);
		}
	});
});

describe('authority recorded by the token’s own event', () => {
	it('r19: 模拟 says what the event records, graded simulation; 以后 takes the attention level', () => {
		const zh = card('r19-comet-allow-manager', 'zh');
		const now = zh.rows.find((r) => r.key === 'now')!;
		expect(now.answer.grade).toBe('simulation');
		expect(now.answer.text).toBe(
			'运行中，代币 cUSDCv3 0xc3d6…cdc3 自己的事件记下：你对 0x7A3B…7a8b 的无上限授权。'
		);
		expect(now.notes.join(' ')).not.toContain('依据代币');
		expect(
			card('r19-comet-allow-manager', 'en').rows.find((r) => r.key === 'now')!.answer.text
		).toBe(
			'In the run, the token cUSDCv3 (0xc3d6…cdc3)’s own event records your unlimited allowance to 0x7A3B…7a8b.'
		);
		expect(attentionOf(zh).why).toContain('standingPower');
	});
});

describe('others', () => {
	it('n16: the counterparty is a precompile, said once on the card (by the point, round 23)', () => {
		for (const code of ['zh', 'en'] as const) {
			const c = card('n16-ecrecover-precompile-value', code);
			expect(c.precompile).toBeNull();
			expect(c.points.map((p) => p.text).join(' ')).toContain('ecrecover');
		}
	});
	it('n19c: a refused run the core does not grade is not determined', () => {
		const now = card('n19c', 'zh').rows.find((r) => r.key === 'now')!;
		expect(now.answer.grade).toBeNull();
		expect(row(card('n19c', 'zh'), 'now')).toContain('没能确定');
		expect(row(card('n19c', 'en'), 'now')).toContain('Not determined');
	});
	it('r16: the sign-in names the domain and the URI’s host; the mismatch is the point', () => {
		const zh = card('r16-siwe-domain-uri-mismatch', 'zh');
		expect(row(zh, 'what')).toContain(
			'你要登录 app.uniswap.org，但消息的 URI 在 uniswap-claim.example.net'
		);
		expect(zh.points.map((p) => p.text)).toEqual(['登录消息的 URI 与它写的域名不在同一主机上。']);
	});
});
