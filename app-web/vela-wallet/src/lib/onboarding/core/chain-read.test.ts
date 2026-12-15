/**
 * Spec 111: the onboarding machines' one chain read (`ReadChain`), through
 * the RPC pool. The node's answer goes back verbatim, its JSON-RPC error as
 * an error, and silence as `unreachable` — the three facts the core tells
 * apart; nothing here judges.
 */
import { describe, expect, it, vi } from 'vitest';

const pool = vi.hoisted(() => ({
	calls: [] as { method: string; params: unknown[]; chainId: number }[],
	options: [] as unknown[],
	answer: (() => ({ jsonrpc: '2.0', id: 1, result: '0x' })) as () => unknown
}));
vi.mock('#lib/services/rpc-adapter.ts', () => ({
	rpcCall: vi.fn(async (method: string, params: unknown[], chainId: number, options?: unknown) => {
		pool.calls.push({ method, params, chainId });
		pool.options.push(options);
		return pool.answer();
	})
}));

import { readChain } from './chain-read';

describe('readChain', () => {
	it('get_code: eth_getCode on the chain the core names, the result verbatim', async () => {
		pool.calls.length = 0;
		pool.answer = () => ({ jsonrpc: '2.0', id: 1, result: '0x6080' });
		const answer = await readChain(1, { type: 'get_code', address: '0xabc' });
		expect(answer).toEqual({ type: 'ok', result: '0x6080' });
		expect(pool.calls).toEqual([
			{ method: 'eth_getCode', params: ['0xabc', 'latest'], chainId: 1 }
		]);
	});

	it('is the person’s own ask: the pool tries every node past its cooldowns', async () => {
		pool.options.length = 0;
		pool.answer = () => ({ jsonrpc: '2.0', id: 1, result: '0x' });
		await readChain(100, { type: 'call', to: '0xreg', data: '0x1234' });
		expect(pool.options).toEqual([{ person: true }]);
	});

	it('call: eth_call with the core’s data; an empty `0x` is an answer', async () => {
		pool.calls.length = 0;
		pool.answer = () => ({ jsonrpc: '2.0', id: 1, result: '0x' });
		const answer = await readChain(100, { type: 'call', to: '0xreg', data: '0x1234' });
		expect(answer).toEqual({ type: 'ok', result: '0x' });
		expect(pool.calls[0]).toEqual({
			method: 'eth_call',
			params: [{ to: '0xreg', data: '0x1234' }, 'latest'],
			chainId: 100
		});
	});

	it('a JSON-RPC error is the node saying no', async () => {
		pool.answer = () => ({
			jsonrpc: '2.0',
			id: 1,
			error: { code: 3, message: 'execution reverted' }
		});
		expect(await readChain(1, { type: 'call', to: '0x1', data: '0x' })).toEqual({
			type: 'error',
			message: 'execution reverted'
		});
	});

	it('no node answered is unreachable — never "no code"', async () => {
		pool.answer = () => {
			throw new Error('every endpoint failed');
		};
		expect(await readChain(1, { type: 'get_code', address: '0x1' })).toEqual({
			type: 'unreachable'
		});
	});
});
