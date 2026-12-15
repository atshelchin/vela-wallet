import { describe, expect, it } from 'vitest';
import { exactAmount, readable, showAmount } from './amount.ts';

describe('showAmount', () => {
	it('keeps six significant digits, cutting, never rounding', () => {
		expect(showAmount('12.531720062991069298')).toEqual({
			text: '12.5317',
			full: '12.531720062991069298',
			cut: true,
			numeric: true
		});
		// 1.9999999 would round up to 2: it must not.
		expect(showAmount('1.9999999').text).toBe('1.99999');
		expect(showAmount('182.209339').text).toBe('182.209');
		expect(showAmount('0.10537917339163679').text).toBe('0.105379');
	});

	it('keeps six significant digits below 1', () => {
		expect(showAmount('0.001253297336032710').text).toBe('0.00125329');
		expect(showAmount('0.99999999').text).toBe('0.999999');
		expect(showAmount('0.000000000000000001').text).toBe('0.000000000000000001');
	});

	it('from 1,000 up: grouped, at most two decimals', () => {
		expect(showAmount('22662.707394').text).toBe('22,662.7');
		expect(showAmount('1000.999').text).toBe('1,000.99');
		const huge = '115792089237316195423570985008687907853269984665640564039457584007913129639935';
		const shown = showAmount(huge);
		expect(shown.text.replace(/,/g, '')).toBe(huge);
		expect(shown.cut).toBe(false);
	});

	it('drops trailing zeros and says when nothing was cut', () => {
		expect(showAmount('1.5000')).toMatchObject({ text: '1.5', cut: false });
		expect(showAmount('100')).toMatchObject({ text: '100', cut: false });
		expect(showAmount('0')).toMatchObject({ text: '0', cut: false });
		expect(showAmount('0.0')).toMatchObject({ text: '0', cut: false });
	});

	it('keeps the sign', () => {
		expect(showAmount('-1.234567').text).toBe('−1.23456');
		expect(showAmount('+207.48').text).toBe('+207.48');
	});

	it('passes anything else through untouched', () => {
		for (const v of ['unlimited (the largest uint256)', 'Unlimited', '1e18', '0x10', '']) {
			expect(showAmount(v)).toEqual({ text: v, full: v, cut: false, numeric: false });
		}
	});

	it('never shows more than the exact value', () => {
		for (const v of ['0.12345678', '98765.43219', '3.0000099', '0.00099999999', '999.9999999']) {
			const shown = Number(showAmount(v).text.replace(/,/g, ''));
			expect(shown).toBeLessThanOrEqual(Number(v));
		}
	});

	it('uses the locale’s separators', () => {
		expect(showAmount('1234567.891', 'de').text).toBe('1.234.567,89');
	});
});

describe('readable: one rule for Simple and Pro', () => {
	it('keeps within one part in a million of the exact value (4 to 12 digits), cut, never rounded', () => {
		// A shortened form is marked "≈"; the exact one is `full` (and `exactAmount`).
		expect(readable('0.099999999999999999', 'en').text).toBe('≈0.0999999');
		expect(readable('22662.707394', 'en').text).toBe('≈22,662.7');
		expect(readable('1234.56789', 'en').text).toBe('≈1,234.567');
		expect(readable('1234.56789', 'en').full).toBe('1,234.56789');
		expect(exactAmount('127.937849', 'en')).toBe('127.937849');
		expect(readable('0.000975', 'en').text).toBe('0.000975');
		expect(readable('unlimited', 'en').text).toBe('unlimited');
		// A whole number short of four digits is itself, with no dangling point.
		expect(readable('300', 'en').text).toBe('300');
		expect(readable('300.5', 'en').text).toBe('300.5');
		expect(readable('-300', 'en').text).toBe('−300');
	});
});
