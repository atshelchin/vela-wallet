/**
 * An account notice in the page's language; sub3's own reason (its words, English) only after
 * it, as a marked quote: quotation marks, isolated in English, whose words on hover.
 */
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import NoticeLine from './NoticeLine.svelte';
import { i18n } from './i18n/index.svelte.ts';

const notice = { key: 'sub3', arg: 'user rejected the signature' } as const;

describe('NoticeLine: sub3’s reason', () => {
	for (const [lang, sentence, by] of [
		['zh', 'sub3 没有完成。', 'sub3 的原话'],
		['en', 'sub3 stopped before it finished.', 'sub3’s own words']
	] as const)
		it(`${lang}: the sentence in the page's language, the reason quoted after it`, async () => {
			i18n.apply(lang);
			const { container } = await render(NoticeLine, { notice });
			const line = container.querySelector('[data-testid=notice]')!;
			expect(line.textContent!.trim()).toBe(`${sentence} “user rejected the signature”`);
			const quote = line.querySelector<HTMLElement>('[data-testid=notice-said]')!;
			expect(quote.title).toBe(by);
			expect(quote.querySelector('bdi')?.getAttribute('lang')).toBe('en');
			if (lang === 'zh') {
				// Outside the quote, no English word but the product's name.
				const own = line.textContent!.replace(quote.textContent!, '').replace('sub3', '');
				expect(own).not.toMatch(/[A-Za-z]/);
			}
		});

	it('no reason: the sentence alone', async () => {
		i18n.apply('en');
		const { container } = await render(NoticeLine, { notice: { key: 'sub3', arg: '  ' } });
		expect(container.querySelector('[data-testid=notice-said]')).toBeNull();
		expect(container.textContent!.trim()).toBe('sub3 stopped before it finished.');
	});
});
