// Decision D6 on a case page: a recorded explanation in another language than the page's is not
// this page's, and is not shown (as if there were none); one in the page's language is.
import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AiBlock from '../result/AiBlock.svelte';
import { i18n } from '../i18n/index.svelte.ts';
import type { Report } from '#lib/core/inspect.ts';

const REPORT = { simulation: { status: 'Done' } } as unknown as Report;
const recording = (locale: string, text: string) => ({
	explanation: { locale, lines: [], plain: { text, basis: 'Inference' } },
	at: null
});

describe('a recorded explanation, by language (D6)', () => {
	it('an English recording on the Chinese page: not shown', async () => {
		i18n.apply('zh');
		render(AiBlock, {
			report: REPORT,
			reveal: async () => true,
			recordedNote: recording('en', 'The source shows it pays the merchant.')
		});
		expect(document.querySelector('[data-testid="ai-recorded"]')).toBeNull();
		expect(document.querySelector('[data-testid="ai-plain"]')).toBeNull();
		expect(document.body.textContent).not.toMatch(/The source shows/);
	});
	it('a Chinese recording on the Chinese page: shown', async () => {
		i18n.apply('zh');
		render(AiBlock, {
			report: REPORT,
			reveal: async () => true,
			recordedNote: recording('zh', '你把 1 USDC 付给商户。按合约源码，它会付给商户。')
		});
		await expect.element(page.getByTestId('ai-plain')).toHaveTextContent('它会付给商户');
		await expect.element(page.getByTestId('ai-small')).toHaveTextContent('和案例一起录制');
	});
});
