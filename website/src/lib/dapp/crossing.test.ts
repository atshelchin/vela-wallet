// Paying from another network: what the wallet is asked to sign, what is sent, and that a signed payment is sent
// again rather than signed anew.
import { afterEach, describe, expect, test, vi } from 'vitest';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { getAddress, type Hex } from 'viem';
import { ApiError } from '../api';
import {
	authorizationFor,
	isKeySignature,
	paymentHeader,
	purchaseUrl,
	quoteCrossing,
	sameAccount,
	sendPayment,
	typedData,
	type Accepted
} from './crossing';

const payTo = '0x2d4DeD1b8E7B77E84C1e2F4Ee8bD2E971a597a21';
const accepted: Accepted = {
	scheme: 'exact',
	network: 'eip155:84532',
	asset: '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
	amount: '530081',
	payTo,
	maxTimeoutSeconds: 300,
	extra: {
		name: 'USDC',
		version: '2',
		order: { kind: 3, units: 1 },
		transfer: {
			recipient: '0x6f244fe3eeab1b5d85964142e52b99c3fa7baec7',
			feeRate: 156000,
			refundTo: '0x1111111111111111111111111111111111111111',
			memoHash: `0x${'ab'.repeat(32)}`,
			relayTo: '0x6e563571637e09bcb284101ba2f799a517f0de02',
			relayFee: '30000'
		}
	}
};
const nonce = `0x${'07'.repeat(32)}` as Hex;

afterEach(() => vi.unstubAllGlobals());

test('the link names the user, the refund address, the units and the network to pay on', () => {
	const url = new URL(
		purchaseUrl('acme/app', 'pro', { user: '0xaa', refund: '0xbb', units: 12, chainId: 84532 })
	);
	expect(url.pathname.endsWith('/v1/x402/acme/app/pro')).toBe(true);
	expect(Object.fromEntries(url.searchParams)).toEqual({
		user: '0xaa',
		refund: '0xbb',
		units: '12',
		network: '84532'
	});
});

test('the wallet signs the quoted amount to the quoted address, under the token’s own domain', async () => {
	const account = privateKeyToAccount(generatePrivateKey());
	const authorization = authorizationFor(accepted, account.address, 1_800_000_000, nonce);
	expect(authorization).toEqual({
		from: account.address,
		to: getAddress(payTo),
		value: '530081',
		validAfter: '0',
		validBefore: '1800000300',
		nonce
	});
	const document = typedData(accepted, authorization);
	expect(document.domain).toEqual({
		name: 'USDC',
		version: '2',
		chainId: 84532,
		verifyingContract: accepted.asset
	});
	expect(document.primaryType).toBe('TransferWithAuthorization');
	// What a wallet returns for eth_signTypedData_v4 of that document.
	const signature = await account.signTypedData({
		domain: document.domain,
		types: { TransferWithAuthorization: document.types.TransferWithAuthorization },
		primaryType: 'TransferWithAuthorization',
		message: {
			...authorization,
			value: BigInt(authorization.value),
			validAfter: 0n,
			validBefore: BigInt(authorization.validBefore)
		}
	});
	expect(await isKeySignature(accepted, authorization, signature)).toBe(true);
	// Someone else's key, a contract account's signature, an ERC-6492 wrapper: not this address's key.
	const other = await privateKeyToAccount(generatePrivateKey()).signTypedData({
		domain: document.domain,
		types: { TransferWithAuthorization: document.types.TransferWithAuthorization },
		primaryType: 'TransferWithAuthorization',
		message: {
			...authorization,
			value: BigInt(authorization.value),
			validAfter: 0n,
			validBefore: BigInt(authorization.validBefore)
		}
	});
	expect(await isKeySignature(accepted, authorization, other)).toBe(false);
	expect(await isKeySignature(accepted, authorization, `0x${'00'.repeat(65)}`)).toBe(false);
	expect(
		await isKeySignature(accepted, authorization, `${signature}${'64'.repeat(32)}` as Hex)
	).toBe(false);

	// The payment the endpoint reads: the option as it was quoted, the transfer and its signature.
	const header = paymentHeader(accepted, authorization, signature);
	const sent = JSON.parse(
		new TextDecoder().decode(Uint8Array.from(atob(header), (c) => c.charCodeAt(0)))
	);
	expect(sent).toEqual({ x402Version: 2, accepted, payload: { authorization, signature } });
});

test('an address is the same account on both networks, or the page can tell that it is not', () => {
	expect(sameAccount({ here: '0x', there: '0x' })).toBe('key-or-new');
	expect(sameAccount({ here: '0x6080aa', there: '0x6080AA' })).toBe('same-contract');
	expect(sameAccount({ here: '0x', there: '0x6080aa' })).toBe('one-side');
	expect(sameAccount({ here: '0x6080aa', there: '0x' })).toBe('one-side');
	expect(sameAccount({ here: '0x6080aa', there: '0x6080bb' })).toBe('different');
});

describe('the endpoint', () => {
	const answer = (status: number, body: unknown) =>
		new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

	test('a quote is the option for the chosen network; anything else is the API’s refusal', async () => {
		const arc = {
			...accepted,
			network: 'eip155:5042002',
			extra: { ...accepted.extra, transfer: undefined }
		};
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => answer(402, { accepts: [arc, accepted], code: 'payment_required' }))
		);
		const crossing = await quoteCrossing('https://sub3.test/v1/x402/acme/app/pro', 84532);
		expect(crossing.accepted).toEqual(accepted);
		expect(crossing.amount).toBe(530081n);
		expect(crossing.relayFee).toBe(30000n);

		// The network is not offered at the moment: only this environment's own option came back.
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => answer(402, { accepts: [arc] }))
		);
		await expect(quoteCrossing('https://sub3.test/x', 84532)).rejects.toMatchObject({
			code: 'crossing_unavailable'
		});
		vi.stubGlobal(
			'fetch',
			vi.fn(async () =>
				answer(409, { error: 'the user already owns this item', code: 'already_owned' })
			)
		);
		await expect(quoteCrossing('https://sub3.test/x', 84532)).rejects.toMatchObject({
			status: 409,
			code: 'already_owned'
		});
	});

	test('a payment on its way, or with a lost answer, is sent again as it is', async () => {
		vi.useFakeTimers();
		const order = { payer: '0xea3f', orderId: '0x01', user: '0xaa', action: 'purchase', units: 1 };
		const answers = [
			() => answer(202, { code: 'crossing' }),
			() => Promise.reject(new TypeError('Failed to fetch')),
			() => answer(502, { code: 'unavailable' }),
			() => answer(200, order)
		];
		const fetched = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () =>
			answers.shift()!()
		);
		vi.stubGlobal('fetch', fetched);
		let waits = 0;
		const sending = sendPayment(
			{ url: 'https://sub3.test/pay', header: 'c2lnbmVk' },
			() => waits++
		);
		await vi.runAllTimersAsync();
		expect(await sending).toEqual(order);
		expect(waits).toBe(3);
		expect(fetched).toHaveBeenCalledTimes(4);
		// Every time the same signed payment: nothing is signed again.
		for (const [url, init] of fetched.mock.calls) {
			expect(url).toBe('https://sub3.test/pay');
			expect((init.headers as Record<string, string>)['PAYMENT-SIGNATURE']).toBe('c2lnbmVk');
		}
		vi.useRealTimers();
	});

	test('a refusal is final and says why', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () =>
				answer(402, { error: 'the order could no longer be bought', code: 'refunded' })
			)
		);
		const refused = sendPayment({ url: 'https://sub3.test/pay', header: 'c2lnbmVk' });
		await expect(refused).rejects.toBeInstanceOf(ApiError);
		await expect(
			sendPayment({ url: 'https://sub3.test/pay', header: 'c2lnbmVk' })
		).rejects.toMatchObject({ status: 402, code: 'refunded' });
	});
});
