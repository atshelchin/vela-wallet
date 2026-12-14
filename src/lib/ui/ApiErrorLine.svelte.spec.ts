/**
 * A failed call on /docs and /account: the page's own sentence, and the server's words after it
 * only as a marked quote (quotation marks, isolated in English, whose words on hover), as a
 * node's words are shown on the inspect page.
 */
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ApiErrorLine from './ApiErrorLine.svelte';
import { i18n } from './i18n/index.svelte.ts';

const error = { status: 503, code: 'not_configured', said: 'billing is not set up' };

describe('ApiErrorLine', () => {
	it('zh: a Chinese sentence, the server’s English only inside a marked quote', async () => {
		i18n.apply('zh');
		const { container } = await render(ApiErrorLine, { error });
		const line = container.querySelector('[data-testid=api-error]')!;
		expect(line.textContent).toBe('这台服务器不提供此项。 “billing is not set up”');
		const quote = line.querySelector<HTMLElement>('[data-testid=api-error-said]')!;
		expect(quote.title).toBe('服务器的原话');
		expect(quote.querySelector('bdi')?.getAttribute('lang')).toBe('en');
		// Outside the quote, no Latin word.
		const own = line.textContent!.replace(quote.textContent!, '');
		expect(own).not.toMatch(/[A-Za-z]/);
	});

	it('en: an English sentence; without the server’s words, no quote', async () => {
		i18n.apply('en');
		const { container } = await render(ApiErrorLine, {
			error: { status: 0, code: 'network', said: null }
		});
		const line = container.querySelector('[data-testid=api-error]')!;
		expect(line.textContent).toBe('No answer from the server.');
		expect(line.querySelector('[data-testid=api-error-said]')).toBeNull();
	});
});
