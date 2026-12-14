import { describe, expect, it } from 'vitest';
import { addressPieces, addressesOf, codeSpans } from './code.ts';

describe('codeSpans', () => {
	it('turns backticked names into code spans, without the backticks', () => {
		expect(codeSpans('至少收到（`minReturn`），代 `onBehalfOf` 借')).toEqual([
			{ text: '至少收到（', code: false },
			{ text: 'minReturn', code: true },
			{ text: '），代 ', code: false },
			{ text: 'onBehalfOf', code: true },
			{ text: ' 借', code: false }
		]);
	});

	it('leaves an unmatched backtick as text', () => {
		expect(codeSpans('a `b and c')).toEqual([{ text: 'a `b and c', code: false }]);
		expect(codeSpans('x `y` z `')).toEqual([
			{ text: 'x ', code: false },
			{ text: 'y', code: true },
			{ text: ' z `', code: false }
		]);
	});

	it('reads nothing else: markup stays text, never HTML', () => {
		const pieces = codeSpans('<b>bold</b> `<img src=x onerror=alert(1)>` **md**');
		expect(pieces).toEqual([
			{ text: '<b>bold</b> ', code: false },
			{ text: '<img src=x onerror=alert(1)>', code: true },
			{ text: ' **md**', code: false }
		]);
	});
});

describe('addressPieces', () => {
	const SAFE = '0x1Db92e2EeBC8E0c075a02BeA49a2935BcD2dFCF4';
	const LOOK = '0x1Db9aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaFCF4';
	it('resolves a short address to the one full address the report states', () => {
		const known = addressesOf({ a: SAFE.toLowerCase(), b: { c: SAFE } });
		expect(known).toEqual([SAFE]);
		expect(addressPieces('让 Safe 0x1Db9…FCF4 换掉实现', known)).toEqual([
			{ text: '让 Safe ', address: null },
			{ text: '0x1Db9…FCF4', address: SAFE },
			{ text: ' 换掉实现', address: null }
		]);
	});
	it('leaves a short address that fits none, or two look-alikes, as text', () => {
		expect(addressPieces('to 0x1Db9…FCF4.', [])).toEqual([
			{ text: 'to 0x1Db9…FCF4.', address: null }
		]);
		expect(addressPieces('to 0x1Db9…FCF4.', [SAFE, LOOK])).toEqual([
			{ text: 'to 0x1Db9…FCF4.', address: null }
		]);
	});
	it('takes a full address as itself', () => {
		expect(addressPieces(`to ${SAFE}`, [])).toEqual([
			{ text: 'to ', address: null },
			{ text: SAFE, address: SAFE }
		]);
	});
});
