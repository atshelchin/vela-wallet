import { describe, expect, it } from 'vitest';
import { distinctShorts, short4, shortAddress } from './address.ts';

// A vanity address: zeros at both ends, distinct digits inside them.
const VANITY = '0x00008C1a2b3c4d5e6f708192a3b4c5d6e7e90000';
const ZERO = '0x0000000000000000000000000000000000000000';
const PERMIT2 = '0x000000000022D473030F116dDEE9F6B43aC78BA3';

describe('short addresses', () => {
	it('a vanity address never reads as the zero address', () => {
		expect(VANITY).toMatch(/^0x[0-9a-fA-F]{40}$/);
		expect(short4(VANITY)).toBe('0x00008…90000');
		expect(shortAddress(VANITY)).toBe('0x00008C…e90000');
		expect(short4(PERMIT2)).toBe('0x00000000002…8BA3');
	});

	it('the zero address stays the zero address', () => {
		expect(short4(ZERO)).toBe('0x0000…0000');
		expect(shortAddress(ZERO)).toBe('0x000000…000000');
	});

	it('an ordinary address keeps its four or six digits', () => {
		const a = '0x9Eb5F8a1b2c3d4e5f60718293a4b5c6d7e4e8881';
		expect(short4(a)).toBe('0x9Eb5…8881');
		expect(shortAddress(a)).toBe('0x9Eb5F8…4e8881');
		expect(short4('not an address')).toBe('not an address');
	});

	it('the whole address when the windows would meet', () => {
		const a = '0x0000000000000000001000000000000000000000';
		expect(short4(a)).toBe(a);
	});
});

describe('distinctShorts', () => {
	it('keeps 4+4 for distinct short forms', () => {
		const m = distinctShorts(['0x9Eb5F8e83359Bb5013f3D8eee60bDCe5654e8881']);
		expect(m.get('0x9eb5f8e83359bb5013f3d8eee60bdce5654e8881')).toBe('0x9Eb5…8881');
	});

	it('widens and marks two addresses that share first and last four digits', () => {
		const a = '0x9Eb5F8e83359Bb5013f3D8eee60bDCe5654e8881';
		const b = '0x9Eb5000000000000000000000000000000008881';
		const m = distinctShorts([a, b, a.toLowerCase()]);
		const sa = m.get(a.toLowerCase())!;
		const sb = m.get(b.toLowerCase())!;
		expect(sa).not.toBe(sb);
		expect(sa.endsWith('≠')).toBe(true);
		expect(sb.endsWith('≠')).toBe(true);
	});
});
