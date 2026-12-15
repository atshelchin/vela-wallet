// Decision D6 where an explanation is read for the page (stored, cached in the session, recorded
// with a case): a line the server could not render in the explanation's language (an English
// `fallback`, as older results kept it) is never shown on another language's page.
import { describe, expect, it } from 'vitest';
import { briefOf } from './brief.ts';

const line = (text: string, fallback = false) => ({
	text,
	cites: ['E1'],
	basis: 'Inference',
	fallback
});

describe('briefOf: the page language only (D6)', () => {
	it('drops a Chinese explanation’s English fallback line, keeps its Chinese ones', () => {
		const b = briefOf({
			locale: 'zh',
			lines: [
				line('按合约源码，它会付给商户。'),
				line('The source shows it pays the merchant.', true)
			]
		});
		expect(b.sentences.map((s) => s.text)).toEqual(['按合约源码，它会付给商户。']);
	});
	it('an English explanation has no fallback to drop: its lines are its own', () => {
		const b = briefOf({
			locale: 'en',
			lines: [line('The source shows it pays the merchant.', true)]
		});
		expect(b.sentences).toHaveLength(1);
	});
});

describe('inPageLanguage: what a page shows of an explanation is in its language (any label)', () => {
	it('a plain sentence or a line in another language is never shown; positions are kept', async () => {
		const { inPageLanguage } = await import('./brief.ts');
		const b = briefOf({
			locale: 'zh',
			lines: [line('按合约源码，它会付给商户。'), line('The source shows it pays the merchant.')],
			plain: { text: 'You send 1 ETH to 0xEdb3…a7B5.' }
		});
		const shown = inPageLanguage(b, 'zh');
		expect(shown.plain).toBeNull();
		expect(shown.sentences.map((s) => s.fallback)).toEqual([false, true]);
		expect(
			inPageLanguage(briefOf({ locale: 'en', plain: { text: '你把 1 ETH 转给对方。' } }), 'en')
				.plain
		).toBeNull();
		expect(
			inPageLanguage(
				briefOf({ locale: 'zh', plain: { text: '你把 1 ETH 转给 0xEdb3…a7B5。' } }),
				'zh'
			).plain
		).toBe('你把 1 ETH 转给 0xEdb3…a7B5。');
	});
});
