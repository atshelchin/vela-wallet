import { describe, expect, it } from 'vitest';
import { displayName, zhProtocol } from './name.ts';

describe('displayName (shared with the explain layer)', () => {
	it('a listed protocol off its chain is said as a claim, never as the protocol', () => {
		expect(displayName('same address as Permit2 on chain 1', 'zh')).toBe(
			'与以太坊主网上的 Permit2 地址相同（未确认是同一合约）'
		);
		expect(displayName('same address as Permit2 on chain 8453', 'en')).toBe(
			'same address as Permit2 on Base (not confirmed to be the same contract)'
		);
		expect(displayName('same address as X on chain 999999', 'en')).toContain('chain 999999');
		expect(displayName('Permit2', 'zh')).toBe('Permit2');
	});

	it('a listed protocol reads the natural Chinese way; other names stay the core’s', () => {
		expect(displayName("Uniswap's Universal Router v2", 'zh', 'KnownProtocol')).toBe(
			'Uniswap 的 Universal Router v2'
		);
		expect(displayName("Safe's MultiSendCallOnly 1.4.1", 'zh', 'KnownProtocol')).toBe(
			'Safe 的批量工具（MultiSendCallOnly 1.4.1）'
		);
		expect(zhProtocol("CoW Protocol's settlement")).toBe('CoW Protocol 的结算合约');
		// A contract's own name (a claim) is not rewritten; English is never rewritten.
		expect(displayName("Someone's Router", 'zh', 'ContractName')).toBe("Someone's Router");
		expect(displayName("Uniswap's Universal Router v2", 'en', 'KnownProtocol')).toBe(
			"Uniswap's Universal Router v2"
		);
	});

	it('imports nothing from the interface', async () => {
		const { readFileSync } = await import('node:fs');
		const source = readFileSync(new URL('./name.ts', import.meta.url), 'utf8');
		expect(source).not.toMatch(/from\s+['"][^'"]*(ui\/|svelte|\.svelte)/);
	});
});
