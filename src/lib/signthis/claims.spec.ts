/**
 * SPEC §4.2–§4.3 in Elume: the token, coin and network facts the panel shows (facts.ts), and the
 * claims that contradict what is signed (claims.ts), found as the signing page finds them. The
 * cases are upstream's own (signthis.dev src/page/claims.test.ts, and the harness samples
 * `transfer`, `claims-token`, `claims-amount`, `claims-variant` of dev/samples.ts, rebuilt here
 * the way samples.ts builds them), with the outcomes upstream's test expects.
 */
import { describe, expect, it } from 'vitest';
import { analyse } from '#lib/vendor/signthis/core/analyse.ts';
import { bytesToHex } from '#lib/vendor/signthis/core/bytes.ts';
import { evaluate } from '#lib/vendor/signthis/core/evaluate.ts';
import type { CallView, RecipeView } from '#lib/vendor/signthis/core/view-types.ts';
import { readingOf, signedTokens } from '#lib/vendor/signthis/page/reading.ts';
import { claimDifferences, differenceWords } from './claims.ts';
import { amountText, coinFact, networkText, tokenFact } from './facts.ts';
import { ALL, vector, VELA } from './fixtures.ts';
import { readSignThis } from './read.ts';

const USDC = '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const USDT0_ARBITRUM = '0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9';
const BOB = '0x2222222222222222222222222222222222222222';
const CAROL = '0x3333333333333333333333333333333333333333';
const MULTISEND = '0x38869bf66a61cf6bdb996a6ae40d5853fd43b526';
const MAX_UINT256 = ((1n << 256n) - 1n).toString();
const FEE = '0.000006833148';

const call = (fn: string, args: unknown[]) => ({ op: 'call', function: fn, args });
const exec = (to: string, value: string, data: unknown, operation = '0') =>
	call('executeUserOp(address,uint256,bytes,uint8)', [to, value, data, operation]);
const entry = (to: string, value: string, data: unknown) => [
	{ type: 'uint8', value: '0' },
	{ type: 'address', value: to },
	{ type: 'uint256', value },
	{ type: 'bytes', value: data, lengthPrefix: 'uint256' }
];
const batch = (...entries: unknown[][]) =>
	exec(MULTISEND, '0', call('multiSend(bytes)', [{ op: 'packed', items: entries.flat() }]), '1');
/** The Vela SafeOp of vela/safeop-erc20-send (Base) with another callData (samples.ts `safeOp`). */
function safeOpRecipe(callData: unknown, chainId?: number): unknown {
	const r = structuredClone(vector(VELA.transfer).recipe) as {
		domain: Record<string, unknown>;
		message: Record<string, unknown>;
	};
	r.message.callData = callData;
	if (chainId !== undefined) r.domain.chainId = chainId;
	return r;
}
const viewOf = (recipe: unknown): RecipeView => analyse(recipe).view;
const signed = (v: RecipeView) => signedTokens(readingOf(v));

/** A request as dev/samples.ts builds one: `{ v, id, method, rpId, params: { challenge, expect }, claims }`. */
function requestOf(recipe: unknown, claims: Record<string, string>): Uint8Array {
	const expect = bytesToHex(evaluate(recipe));
	return new TextEncoder().encode(
		JSON.stringify({
			v: 1,
			id: `0x${'00'.repeat(16)}`,
			method: 'get',
			rpId: 'localhost',
			params: { challenge: recipe, expect },
			claims
		})
	);
}
const found = (bytes: Uint8Array) =>
	claimDifferences(readSignThis(bytes)).map((m) => `${m.kind} ${m.key}=${m.words}`);

/** The harness samples, as dev/samples.ts writes them. */
const SAMPLES = {
	transfer: requestOf(vector(VELA.transfer).recipe, {
		requester: 'SignThis dev harness',
		token: 'USDC',
		amount: '25 USDC'
	}),
	'claims-token': requestOf(vector(VELA.transfer).recipe, {
		requester: 'SignThis dev harness',
		token: 'USDT',
		amount: '25 USDT'
	}),
	'claims-amount': requestOf(vector(VELA.transfer).recipe, {
		requester: 'SignThis dev harness',
		token: 'USDC',
		amount: '2.5 USDC'
	}),
	'claims-variant': requestOf(
		safeOpRecipe(
			exec(USDT0_ARBITRUM, '0', call('transfer(address,uint256)', [BOB, '12500000'])),
			42161
		),
		{ requester: 'SignThis dev harness', token: 'USDT', amount: '12.50 USDT' }
	)
};

describe('what the request moves, in the table’s units (upstream reading.ts signedTokens)', () => {
	it('a transfer of 25 USDC on Base: the amount, the coin and its highest fee', () => {
		expect(signed(viewOf(vector(VELA.transfer).recipe))).toEqual({
			amounts: [{ symbol: 'USDC', amount: '25' }],
			coin: { symbol: 'ETH', fee: FEE }
		});
	});

	it('a batch of an approve, a transfer and a coin sent, in order', () => {
		const v = viewOf(
			safeOpRecipe(
				batch(
					entry(USDC, '0', call('approve(address,uint256)', [CAROL, '50000000'])),
					entry(USDC, '0', call('transfer(address,uint256)', [BOB, '25000000'])),
					entry(CAROL, '1000000000000000', '0x')
				)
			)
		);
		expect(signed(v)).toEqual({
			amounts: [
				{ symbol: 'USDC', amount: '50' },
				{ symbol: 'USDC', amount: '25' },
				{ symbol: 'ETH', amount: '0.001' }
			],
			coin: { symbol: 'ETH', fee: FEE }
		});
	});

	it('an unlimited approval has no amount; transferFrom and a coin sent alone count', () => {
		const approve = exec(USDC, '0', call('approve(address,uint256)', [CAROL, MAX_UINT256]));
		expect(signed(viewOf(safeOpRecipe(approve)))?.amounts).toEqual([
			{ symbol: 'USDC', amount: null }
		]);
		const from = exec(
			USDC,
			'0',
			call('transferFrom(address,address,uint256)', [CAROL, BOB, '12000000'])
		);
		expect(signed(viewOf(safeOpRecipe(from)))?.amounts).toEqual([{ symbol: 'USDC', amount: '12' }]);
		expect(signed(viewOf(safeOpRecipe(exec(BOB, '1000000000000000', '0x'))))?.amounts).toEqual([
			{ symbol: 'ETH', amount: '0.001' }
		]);
	});

	const transfer1 = call('transfer(address,uint256)', [BOB, '1']);
	for (const [why, recipe] of [
		['a token the table does not know', safeOpRecipe(exec('0x' + '44'.repeat(20), '0', transfer1))],
		['a known token’s address on another chain', safeOpRecipe(exec(USDC, '0', transfer1), 1)],
		[
			'a function the page does not know',
			safeOpRecipe(exec(CAROL, '0', call('deposit(address,uint256)', [BOB, '1000'])))
		],
		['a token call with a coin sent too', safeOpRecipe(exec(USDC, '1', transfer1))],
		['a batch with a call the page cannot read', vector(VELA.batch).recipe],
		[
			'a dangerous call',
			vector('policy/three-ways/dangerous-addOwnerWithThreshold/call-steps').recipe
		],
		['an account created first, with its setup', vector(VELA.undeployed).recipe],
		[
			'another account’s transfer of a token the table does not know',
			vector(VELA.multisigExecute).recipe
		],
		['a message', vector(VELA.personalSign).recipe],
		['typed data', vector('eip712/spec-mail-example').recipe],
		['a text', vector(VELA.signIn).recipe]
	] as const)
		it(`nothing to compare when the request does more than move known tokens: ${why}`, () => {
			expect(signed(viewOf(recipe))).toBeNull();
		});

	it('no vector the core accepts makes it throw', () => {
		for (const v of ALL) {
			let view: RecipeView;
			try {
				view = analyse(v.recipe).view;
			} catch {
				continue;
			}
			expect(() => signed(view)).not.toThrow();
		}
	});
});

describe('claimDifferences: the signing page’s §4.3 findings (upstream render.ts)', () => {
	it('the transfer as the demo sends it: no difference', () => {
		expect(found(SAMPLES.transfer)).toEqual([]);
	});

	it('claims that name another token: a symbol difference, both claims marked', () => {
		expect(found(SAMPLES['claims-token'])).toEqual(['symbol token=USDT', 'symbol amount=25 USDT']);
		const words = differenceWords(claimDifferences(readSignThis(SAMPLES['claims-token'])));
		expect(words.said).toEqual(['USDT']);
		expect(words.signed.map((f) => amountText(f, '(no limit)'))).toEqual(['25\u00a0USDC']);
	});

	it('claims that give another amount: an amount difference', () => {
		expect(found(SAMPLES['claims-amount'])).toEqual(['amount amount=2.5 USDC']);
		const words = differenceWords(claimDifferences(readSignThis(SAMPLES['claims-amount'])));
		expect(words.said).toEqual(['2.5 USDC']);
		expect(words.signed).toEqual([{ symbol: 'USDC', amount: '25' }]);
	});

	it('claims in a variant spelling (USDT for USD₮0, 12.50 for 12.5): no difference, and nothing said', () => {
		expect(found(SAMPLES['claims-variant'])).toEqual([]);
	});

	it('requests that move other things are not compared, whatever the claims say', () => {
		for (const name of [VELA.batch, VELA.personalSign, VELA.signIn, VELA.undeployed])
			expect(
				found(requestOf(vector(name).recipe, { token: 'DAI', amount: '1000000 DAI' }))
			).toEqual([]);
	});

	it('a request with a wrong expect is compared on what its recipe says', () => {
		const bytes = SAMPLES['claims-amount'];
		const o = JSON.parse(new TextDecoder().decode(bytes));
		o.params.expect = `0x${'00'.repeat(32)}`;
		const read = readSignThis(new TextEncoder().encode(JSON.stringify(o)));
		expect(read.matches).toBe(false);
		expect(claimDifferences(read).map((m) => m.kind)).toEqual(['amount']);
	});

	it('a request that is not read has nothing to compare', () => {
		expect(claimDifferences({ prepared: null, reading: null })).toEqual([]);
	});
});

/** Every CallView of the view, in order. */
function calls(value: unknown, out: CallView[] = []): CallView[] {
	if (Array.isArray(value)) value.forEach((item) => calls(item, out));
	else if (typeof value === 'object' && value !== null)
		for (const [key, member] of Object.entries(value)) {
			if (key === 'decoded') out.push(member as CallView);
			calls(member, out);
		}
	return out;
}
const tokenFacts = (recipe: unknown) =>
	calls(viewOf(recipe).root)
		.map(tokenFact)
		.filter((f) => f !== null);

describe('facts.ts: what the panel shows from SignThis’s table (upstream card.ts)', () => {
	it('25 USDC on Base, with the signed integer', () => {
		expect(tokenFacts(vector(VELA.transfer).recipe)).toEqual([
			{ symbol: 'USDC', amount: '25', digits: '25000000' }
		]);
		const read = readSignThis(SAMPLES.transfer);
		const w = read.reading!.wrappers[0]!;
		expect(networkText(w.network!.name, w.chainId!)).toBe('Base (8453)');
		expect(coinFact(read.reading!.fee!.wei, read.reading!.coin)).toBe(`${FEE}\u00a0ETH`);
	});

	it('12.5 USD₮0 on Arbitrum (42161)', () => {
		const read = readSignThis(SAMPLES['claims-variant']);
		const w = read.reading!.wrappers[0]!;
		expect(networkText(w.network!.name, w.chainId!)).toBe('Arbitrum (42161)');
		const [fact] = tokenFacts(
			JSON.parse(new TextDecoder().decode(SAMPLES['claims-variant'])).params.challenge
		);
		expect(amountText(fact!, '(no limit)')).toBe('12.5\u00a0USD₮0');
	});

	it('an unlimited approval: the token, with no limit', () => {
		const [fact] = tokenFacts(
			safeOpRecipe(exec(USDC, '0', call('approve(address,uint256)', [CAROL, MAX_UINT256])))
		);
		expect(fact).toEqual({ symbol: 'USDC', amount: null, digits: MAX_UINT256 });
		expect(amountText(fact!, '(no limit)')).toBe('USDC (no limit)');
	});

	it('nothing named by address alone, on another chain, or in a hash', () => {
		const transfer = exec(USDC, '0', call('transfer(address,uint256)', [BOB, '25000000']));
		expect(tokenFacts(safeOpRecipe(transfer, 1))).toEqual([]);
		expect(tokenFacts(safeOpRecipe(transfer, 84532))).toEqual([]);
		expect(readSignThis(requestOf(safeOpRecipe(transfer, 84532), {})).reading!.coin).toBeNull();
		expect(
			tokenFacts(
				safeOpRecipe({
					op: 'abi',
					items: [{ type: 'bytes32', value: { op: 'keccak256', data: transfer } }]
				})
			)
		).toEqual([]);
		expect(coinFact('1', null)).toBeNull();
	});

	it('a coin sent: in the coin’s units, exactly', () => {
		const read = readSignThis(requestOf(safeOpRecipe(exec(BOB, '1000000000000000', '0x')), {}));
		const line =
			read.reading!.substance.kind === 'actions' ? read.reading!.substance.lines[0] : null;
		expect(line?.kind).toBe('send');
		expect(coinFact(line!.kind === 'send' ? line!.value : '', read.reading!.coin)).toBe(
			'0.001\u00a0ETH'
		);
	});
});
