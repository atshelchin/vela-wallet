/**
 * The SignThis panel, rendered: a recognised token shown in its units with its symbol and the
 * network by name and id, labelled as SignThis's table (not Elume's token list), the signed
 * integer and the contract still there; the §4.3 line under the claims when they contradict what
 * is signed, and nothing when they do not; a 1 MiB request read, one byte more refused.
 */
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { i18n } from '#lib/ui/i18n/index.svelte.ts';
import { bytesToHex } from '#lib/vendor/signthis/core/bytes.ts';
import { evaluate } from '#lib/vendor/signthis/core/evaluate.ts';
import recipes from '#lib/vendor/signthis/vectors/recipes.json';
import SignThis from './SignThis.svelte';
import { derive } from './derive.ts';
import { readSignThis } from './read.ts';

const USDC = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const USDT0_ARBITRUM = '0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9';
const BOB = '0x2222222222222222222222222222222222222222';
const MAX_UINT256 = ((1n << 256n) - 1n).toString();
const TRANSFER = (recipes as { name: string; recipe: unknown }[]).find(
	(v) => v.name === 'vela/safeop-erc20-send'
)!.recipe;

const call = (fn: string, args: unknown[]) => ({ op: 'call', function: fn, args });
const exec = (to: string, value: string, data: unknown) =>
	call('executeUserOp(address,uint256,bytes,uint8)', [to, value, data, '0']);
function safeOp(callData: unknown, chainId?: number): unknown {
	const r = structuredClone(TRANSFER) as {
		domain: Record<string, unknown>;
		message: Record<string, unknown>;
	};
	r.message.callData = callData;
	if (chainId !== undefined) r.domain.chainId = chainId;
	return r;
}
function request(recipe: unknown, claims: Record<string, string>, size = 0): Uint8Array {
	const text = JSON.stringify({
		v: 1,
		id: `0x${'00'.repeat(16)}`,
		method: 'get',
		params: { challenge: recipe, expect: bytesToHex(evaluate(recipe)) },
		claims
	});
	return new TextEncoder().encode(text + ' '.repeat(Math.max(0, size - text.length)));
}
async function panel(bytes: Uint8Array, lang: 'en' | 'zh' = 'en') {
	i18n.apply(lang);
	const read = readSignThis(bytes);
	const { container } = await render(SignThis, { read, derivation: derive(read) });
	const one = (id: string) => container.querySelector<HTMLElement>(`[data-testid=${id}]`);
	const all = (id: string) => [...container.querySelectorAll<HTMLElement>(`[data-testid=${id}]`)];
	return { container, one, all };
}
const text = (el: HTMLElement | null) => el?.textContent?.replace(/[ \t\n\r]+/g, ' ').trim() ?? '';

describe('a token and a network SignThis’s table knows', () => {
	it('25 USDC on Base (8453), as SignThis’s table, the signed integer and the contract still shown', async () => {
		const { one, all } = await panel(request(TRANSFER, { requester: 'Elume test' }));
		const token = one('signthis-token')!;
		expect(token.dataset.symbol).toBe('USDC');
		expect(text(token)).toContain('Amount, in the token’s units: 25\u00a0USDC');
		const grade = token.querySelector<HTMLElement>('[data-testid=signthis-grade]')!;
		expect(grade.dataset.basis).toBe('Verified');
		expect(text(grade)).toContain('SignThis’s own token table');
		expect(text(grade)).toContain('not Elume’s token list');
		expect(text(one('signthis-network'))).toBe('Base (8453)');
		// The signed integer and the whole contract address are still there.
		const leaves = all('signthis-leaf').map(text);
		expect(leaves.some((l) => l.includes('25000000'))).toBe(true);
		expect(one('signthis-substance')!.querySelector(`[title="${USDC}"]`)).not.toBeNull();
		// The fee in the chain's coin, beside its wei.
		expect(all('signthis-coin').map(text).join(' ')).toContain('0.000006833148\u00a0ETH');
	});

	it('in Chinese: the same figures, the words translated', async () => {
		const { one } = await panel(request(TRANSFER, { requester: 'Elume test' }), 'zh');
		expect(text(one('signthis-token'))).toContain('25\u00a0USDC');
		expect(text(one('signthis-token'))).toContain('金额（按代币单位）');
		expect(text(one('signthis-network'))).toBe('Base (8453)');
	});

	it('an unlimited approval: the token, with no limit', async () => {
		const approve = call('approve(address,uint256)', [BOB, MAX_UINT256]);
		const { one } = await panel(request(safeOp(exec(USDC, '0', approve)), {}));
		expect(text(one('signthis-token'))).toContain('USDC (no limit)');
	});

	it('the same bytes on a chain the table does not know: no token, no network, the chain id', async () => {
		const transfer = call('transfer(address,uint256)', [BOB, '25000000']);
		const { one, all } = await panel(request(safeOp(exec(USDC, '0', transfer), 84532), {}));
		expect(one('signthis-token')).toBeNull();
		expect(one('signthis-network')).toBeNull();
		expect(all('signthis-coin')).toEqual([]);
		expect(text(one('signthis-wrapper'))).toContain('84532');
	});
});

describe('claims that contradict what is signed (SPEC §4.3)', () => {
	it('another token: both claims marked, the two sides stated', async () => {
		const { one, all } = await panel(request(TRANSFER, { token: 'USDT', amount: '25 USDT' }));
		expect(one('signthis-claims')!.dataset.differs).toBe('true');
		expect(all('signthis-claim-differs').map(text)).toEqual(['USDT', '25 USDT']);
		const line = one('signthis-claim-mismatch')!;
		expect(line.getAttribute('role')).toBe('alert');
		expect(line.dataset.kinds).toBe('symbol');
		expect(text(line)).toContain('The requester says USDT. What is signed is 25\u00a0USDC.');
		expect(text(line)).toContain('never says a claim is true');
	});

	it('another amount: the amount marked and stated', async () => {
		const { one, all } = await panel(request(TRANSFER, { token: 'USDC', amount: '2.5 USDC' }));
		expect(all('signthis-claim-differs').map(text)).toEqual(['2.5 USDC']);
		expect(one('signthis-claim-mismatch')!.dataset.kinds).toBe('amount');
		expect(text(one('signthis-claim-mismatch'))).toContain(
			'The requester says 2.5 USDC. What is signed is 25\u00a0USDC.'
		);
	});

	it('in Chinese', async () => {
		const { one } = await panel(request(TRANSFER, { token: 'USDT' }), 'zh');
		expect(text(one('signthis-claim-mismatch'))).toContain(
			'请求方说的是 USDT，签署的内容是 25\u00a0USDC。'
		);
	});

	it('a variant spelling (USDT for 12.5 USD₮0): nothing marked, nothing said', async () => {
		const transfer = call('transfer(address,uint256)', [BOB, '12500000']);
		const { one, all } = await panel(
			request(safeOp(exec(USDT0_ARBITRUM, '0', transfer), 42161), {
				token: 'USDT',
				amount: '12.50 USDT'
			})
		);
		expect(text(one('signthis-token'))).toContain('12.5\u00a0USD₮0');
		expect(text(one('signthis-network'))).toBe('Arbitrum (42161)');
		expect(one('signthis-claims')!.dataset.differs).toBe('false');
		expect(all('signthis-claim-differs')).toEqual([]);
		expect(one('signthis-claim-mismatch')).toBeNull();
	});

	it('claims that agree: nothing said either (a claim is never called confirmed)', async () => {
		const { container, one } = await panel(request(TRANSFER, { token: 'USDC', amount: '25 USDC' }));
		expect(one('signthis-claim-mismatch')).toBeNull();
		expect(container.textContent).not.toMatch(/confirm|matches what is signed/i);
	});
});

describe('the size of a request (SPEC §1: at most 1 MiB)', () => {
	it('exactly 1 MiB: read and shown', async () => {
		const bytes = request(TRANSFER, {}, 1024 * 1024);
		expect(bytes.length).toBe(1024 * 1024);
		const { one } = await panel(bytes);
		expect(one('signthis-stopped')).toBeNull();
		expect(one('signthis-equal')).not.toBeNull();
		expect(text(one('signthis-token'))).toContain('25\u00a0USDC');
	});

	it('1 MiB and one byte: refused as too large, with the reason', async () => {
		const { one } = await panel(request(TRANSFER, {}, 1024 * 1024 + 1));
		const stopped = one('signthis-stopped')!;
		expect(stopped.dataset.code).toBe('malformed');
		expect(text(one('signthis-reason'))).toBe('too_large');
		expect(text(stopped)).toContain('larger than 1 MiB');
		expect(one('signthis-challenge')).toBeNull();
	});
});
