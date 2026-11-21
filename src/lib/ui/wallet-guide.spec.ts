/**
 * The wallet copy guide: every wallet has its words in every locale, at most four steps for a
 * transaction and for a signature, and a line on what its copy leaves out; the wallets' own
 * labels are quoted as the wallets write them (en and zh).
 */
import { describe, expect, it } from 'vitest';
import { en } from './i18n/en.ts';
import { LOCALES } from './i18n/locales.ts';
import { MAX_STEPS, WALLET_IDS } from './wallet-guide.ts';

describe('the wallet copy guide', () => {
	it('every wallet has both locales, at most four steps each, and what its copy leaves out', () => {
		expect(LOCALES.map((l) => l.code).sort()).toEqual(['en', 'zh']);
		for (const { code, messages } of LOCALES) {
			const g = messages.form.guide;
			expect(Object.keys(g.wallets).sort(), code).toEqual([...WALLET_IDS].sort());
			for (const id of WALLET_IDS) {
				const w = g.wallets[id];
				for (const kind of ['tx', 'sig'] as const) {
					expect(w[kind].length, `${code} ${id} ${kind}`).toBeGreaterThan(0);
					expect(w[kind].length, `${code} ${id} ${kind}`).toBeLessThanOrEqual(MAX_STEPS);
					for (const step of w[kind]) expect(step.trim(), `${code} ${id}`).not.toBe('');
				}
				expect(w.missing.trim(), `${code} ${id} missing`).not.toBe('');
			}
			expect(g.other.steps.length).toBeLessThanOrEqual(MAX_STEPS);
			// The console fallback's two caveats, and that the Network tab shows no wallet requests.
			expect(g.other.caveats).toHaveLength(2);
			expect(g.other.network).toMatch(/Network/);
		}
	});

	it('quotes the wallets’ own labels, in their language', () => {
		const zh = LOCALES.find((l) => l.code === 'zh')!.messages.form.guide.wallets;
		const say = (w: { tx: string[]; sig: string[]; missing: string }) =>
			[...w.tx, ...w.sig, w.missing].join(' ');
		for (const label of ['Show advanced details', 'Data', 'Interacting with', 'Message'])
			expect(say(en.form.guide.wallets.metamask)).toContain(`“${label}`);
		for (const label of [
			'显示高级信息',
			'数据',
			'正在与下述内容交互：',
			'复制地址到剪贴板',
			'消息'
		])
			expect(say(zh.metamask)).toContain(label);
		expect(say(en.form.guide.wallets.rabby)).toContain('“View Raw >”');
		expect(say(zh.rabby)).toContain('查看原始数据');
		// Rabby Mobile's Chinese label differs from the extension's.
		expect(say(zh.rabbyMobile)).toContain('查看原始内容');
		expect(say(zh.rabbyMobile)).toContain('签署文本');
		expect(say(zh.rabby)).toContain('签名文本');
		// Safe{Wallet} is English only: its labels stay English in zh too.
		for (const label of ['Transaction details', 'Domain hash', 'Message hash', 'safeTxHash'])
			expect(say(zh.safe)).toContain(label);
		// Only verified wallets are described.
		const all = JSON.stringify(LOCALES.map((l) => l.messages.form.guide));
		expect(all).not.toMatch(/Coinbase|OKX|Trust Wallet/);
	});
});
