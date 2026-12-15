import { describe, expect, it } from 'vitest';
import { amountShown } from './gist-amount.ts';

describe('amountShown', () => {
	it('never shows raw units as whole tokens, and keeps a bound', () => {
		expect(amountShown({ raw: true, value: '1000000', at_least: true }, 'en')).toBe(
			'at least 1,000,000 (raw units)'
		);
		expect(amountShown({ raw: true, value: '1000000' }, 'zh-CN')).toBe('1,000,000（原始单位）');
	});

	it('shows the exact value, and `near` only where the core gives it, marked', () => {
		expect(amountShown({ value: '99.999999' }, 'en')).toBe('99.999999');
		expect(amountShown({ value: '99.999999', near: '100' }, 'en')).toBe('about 100');
		expect(amountShown({ value: '5', at_most: true }, 'zh-CN')).toBe('最多 5');
		expect(amountShown({ value: '5', increase: true }, 'en')).toBe('5 more');
		expect(amountShown({ value: '1', unlimited: true }, 'zh-CN')).toBe('无上限');
	});
});
