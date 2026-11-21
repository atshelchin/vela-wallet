import { describe, expect, it } from 'vitest';
import { codeSpans } from './code.ts';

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
