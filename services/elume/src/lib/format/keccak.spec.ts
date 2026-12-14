import { describe, expect, it } from 'vitest';
import { checksum, keccak256 } from './keccak.ts';

describe('keccak256 and EIP-55', () => {
	it('hashes the empty string', () => {
		expect(keccak256('')).toBe('c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470');
	});
	it('checksums as EIP-55 does', () => {
		// The EIP's own examples, and USDC (the data service files it under this form).
		for (const a of [
			'0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed',
			'0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359',
			'0xdbF03B407c01E7cD3CBea99509d93f8DDDC8C6FB',
			'0xD1220A0cf47c7B9Be7A2E6BA89F429762e7b9aDb',
			'0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'
		])
			expect(checksum(a.toLowerCase())).toBe(a);
		expect(checksum('0x12')).toBeNull();
	});
});
