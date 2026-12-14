import { describe, expect, it } from 'vitest';
import { phrases, unbrokenParts } from './unbroken.ts';

describe('unbrokenParts', () => {
	it('cuts out every abbreviated address, the text unchanged when joined', () => {
		const t = '· proceeds: ≈0.001253297 WETH to 0xFb79…7804 (0.01%), via 0x9Eb5F…8881≠';
		const parts = unbrokenParts(t);
		expect(parts.map((p) => p.text).join('')).toBe(t);
		expect(parts.filter((p) => p.short).map((p) => p.text)).toEqual([
			'0xFb79…7804',
			'0x9Eb5F…8881≠'
		]);
	});
	it('a full address or a text without one is a single plain piece', () => {
		const full = '0x000000000022D473030F116dDEE9F6B43aC78BA3';
		expect(unbrokenParts(full)).toEqual([{ text: full, short: false }]);
		expect(unbrokenParts('调用 2')).toEqual([{ text: '调用 2', short: false }]);
		expect(unbrokenParts('0x00008…90000')).toEqual([{ text: '0x00008…90000', short: true }]);
	});
});

describe('phrases (u24: Chinese lines break between words)', () => {
	it('keeps 兑换 and 无上限 whole, the text unchanged when joined', () => {
		for (const t of ['一笔会失败的兑换（OKX 路由）', '把 USDC 无上限交给陌生地址 · Curve 2022']) {
			const p = phrases(t, 'zh');
			expect(p.join('')).toBe(t);
			for (const w of ['兑换', '无上限', '陌生', '地址'])
				if (t.includes(w))
					expect(
						p.some((x) => x.includes(w)),
						`${w} in ${p.join('|')}`
					).toBe(true);
		}
	});
	it('never starts a piece with closing punctuation nor ends one with an opening bracket', () => {
		const t = '它之后允许做的事见卡片上的“签完之后”。（另见第 ② 步）';
		for (const code of ['zh', 'zh-TW', 'zh-HK']) {
			const p = phrases(t, code);
			expect(p.join('')).toBe(t);
			for (const x of p.slice(1)) expect(x).not.toMatch(/^[，。”）、]/);
			for (const x of p.slice(0, -1)) expect(x).not.toMatch(/[（“]$/);
		}
	});
	it('other languages and texts without Han or kana: one piece', () => {
		expect(phrases('which token it is depends on the network', 'en')).toEqual([
			'which token it is depends on the network'
		]);
		expect(phrases('Wer den Vertrag aufruft', 'de')).toHaveLength(1);
		expect(phrases('USDT 0x1234', 'zh')).toEqual(['USDT 0x1234']);
		// Japanese: the browser's own phrases (app.css `word-break: auto-phrase`).
		expect(phrases('この呼び出しを解釈しています', 'ja')).toHaveLength(1);
	});
});
