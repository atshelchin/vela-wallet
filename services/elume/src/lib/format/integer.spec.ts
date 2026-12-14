import { describe, expect, it } from 'vitest';
import { integerArg, longInteger } from './integer.ts';

describe('integerArg', () => {
	it('groups an amount argument up to 24 digits, with no unit or decimals guessed', () => {
		expect(integerArg('4000000000000000000000', 'en')).toEqual({
			kind: 'grouped',
			text: '4,000,000,000,000,000,000,000'
		});
		expect(integerArg('1234', 'zh-CN')).toEqual({ kind: 'grouped', text: '1,234' });
	});

	it('never shows a longer integer (a packed uint256) like an address: its type and length', () => {
		const big = (BigInt(2) ** BigInt(255) + BigInt(0x1a2b)).toString();
		const shown = integerArg(big);
		expect(shown).toEqual({ kind: 'long', digits: big.length });
		expect(longInteger('uint256', big.length, 'zh')).toBe(`uint256 · ${big.length} 位数`);
		expect(longInteger('uint256', 78, 'en')).toBe('uint256 · 78 digits');
		expect(JSON.stringify(shown)).not.toMatch(/0x/);
	});

	it('leaves anything that is not a plain integer as it is', () => {
		expect(integerArg('0xabc')).toEqual({ kind: 'other', text: '0xabc' });
	});
});
