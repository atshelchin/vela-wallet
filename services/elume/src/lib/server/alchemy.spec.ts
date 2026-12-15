import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
	ALCHEMY_NETWORKS,
	MAX_BATCH,
	PRIVATE_RPC_BATCH,
	PRIVATE_RPC_METHOD,
	checkBatch,
	isAllowedMethod,
	mergeBatch
} from './alchemy.ts';

describe('the private RPC’s batches', () => {
	it('checks every element as a single call is checked, and forwards only method and params', () => {
		const checked = checkBatch([
			{ jsonrpc: '2.0', id: 1, method: 'eth_getCode', params: ['0xa', 'latest'], extra: 'x' },
			{ jsonrpc: '2.0', id: 2, method: 'eth_sendRawTransaction', params: ['0x00'] },
			{ jsonrpc: '2.0', id: 3, method: 'eth_call' },
			{ jsonrpc: '2.0', id: 'four', method: 'eth_chainId', params: [] },
			null
		]);
		expect(checked).toEqual({
			ok: true,
			forward: [
				{ id: 1, call: { method: 'eth_getCode', params: ['0xa', 'latest'] } },
				{ id: 'four', call: { method: 'eth_chainId', params: [] } }
			],
			refused: [
				{ id: 2, error: PRIVATE_RPC_METHOD },
				{ id: 3, error: PRIVATE_RPC_METHOD },
				{ id: null, error: PRIVATE_RPC_METHOD }
			]
		});
		// Never a tracing method.
		const trace = checkBatch([{ id: 1, method: 'debug_traceBlockByHash', params: ['0x1'] }]);
		expect(trace.ok && trace.forward).toEqual([]);
		for (const method of ['debug_traceTransaction', 'trace_block', 'eth_sendRawTransaction']) {
			expect(isAllowedMethod(method), method).toBe(false);
		}
		// The plain reads the core makes are allowed.
		for (const method of [
			'eth_getBlockByHash',
			'eth_blockNumber',
			'eth_getTransactionByHash',
			'eth_getTransactionReceipt'
		]) {
			expect(isAllowedMethod(method), method).toBe(true);
		}
	});

	it('serves the networks the core probes a bare transaction hash on', () => {
		// elume_core::inspect::mined::RELAY_CHAINS: the 20 networks' that this relay serves.
		const core = readFileSync('rust/crates/elume-core/src/inspect/mined.rs', 'utf8');
		const list = core.match(/RELAY_CHAINS: \[u64; \d+\] = \[([^\]]+)\]/)?.[1] ?? '';
		const ids = list
			.split(',')
			.map((x) => x.trim().replace(/_/g, ''))
			.filter(Boolean);
		expect(ids.length).toBeGreaterThan(0);
		for (const id of ids) expect(Object.hasOwn(ALCHEMY_NETWORKS, id), id).toBe(true);
		const twenty = [
			'1',
			'56',
			'8453',
			'137',
			'42161',
			'43114',
			'10',
			'143',
			'4663',
			'5042',
			'196',
			'5000',
			'100',
			'4217',
			'480',
			'42220',
			'130',
			'57073',
			'1868',
			'8217'
		];
		expect(twenty.filter((c) => Object.hasOwn(ALCHEMY_NETWORKS, c)).sort()).toEqual(
			[...ids].sort()
		);
	});

	it('takes 1 to 100 calls', () => {
		expect(checkBatch([])).toEqual({ ok: false, error: PRIVATE_RPC_BATCH });
		const call = { id: 1, method: 'eth_chainId', params: [] };
		expect(checkBatch(Array(MAX_BATCH).fill(call)).ok).toBe(true);
		expect(checkBatch(Array(MAX_BATCH + 1).fill(call))).toEqual({
			ok: false,
			error: PRIVATE_RPC_BATCH
		});
	});

	it('puts the caller’s ids back, adds the refused, and leaves out what Alchemy left out', () => {
		const merged = mergeBatch(
			[{ id: 7 }, { id: 'b' }, { id: 9 }],
			[{ id: 2, error: PRIVATE_RPC_METHOD }],
			[
				{ jsonrpc: '2.0', id: 2, result: '0x2' },
				{ jsonrpc: '2.0', id: 1, error: { code: 3, message: 'reverted' } }
			]
		);
		expect(merged).toEqual([
			{ jsonrpc: '2.0', id: 7, error: { code: 3, message: 'reverted' } },
			{ jsonrpc: '2.0', id: 'b', result: '0x2' },
			{ jsonrpc: '2.0', id: 2, error: PRIVATE_RPC_METHOD }
		]);
		// Alchemy refusing the batch as a whole is not a batch answer.
		expect(mergeBatch([{ id: 1 }], [], { error: { code: 429, message: 'slow down' } })).toBeNull();
	});
});
