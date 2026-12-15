/**
 * Spec 112 (D4, K9): a 2-of-3 wallet sends — hermetically, in the parallel
 * space (fixed keys stand in for the passkeys; chain and relay stubbed).
 *
 * The stored wallet records its founding set and m = 2; the network's owners
 * are read before it signs (getOwners / getThreshold), the first key signs on
 * Confirm, the sheet says "1 of 2 signed", "Sign with another key" asks the
 * one still needed, and the operation the relay receives carries the core's
 * two-part signature (the second part's offset 130, where a one-key
 * signature's is 65). A 1-of-n wallet signs as ever: `send-lands.e2e.ts`.
 */
import { expect, test } from '@playwright/test';
import { CHAINS } from '../src/lib/services/chains';
import { en } from './live-helpers';
import {
	abiWord,
	aggregate3CallCount,
	denyOffOrigin,
	encodeAggregate3Result,
	happyRelay,
	seedNetworkOverrides,
	stubJsonRpc,
	stubRelay
} from './stub-chain';
// @ts-expect-error — a plain .mjs helper, no types.
import { loadShippedCore } from '../../../rust/scripts/load-wasm-node.mjs';

test.use({ viewport: { width: 390, height: 844 } });
test.setTimeout(150_000);

const STUB = 'https://stub-rpc.test/rpc';
const RELAY = /vela-relay(-cf)?\.getvela\.app/;
const ETH = 1_000_000_000_000_000_000n;
const PRICE_8DP = 3000n * 100_000_000n;
const RECIPIENT = '0x' + 'ab'.repeat(20);
const USER_OP_HASH = '0x' + 'a1'.repeat(32);
const TX_HASH = '0x' + 'b2'.repeat(32);
const SHARED_SIGNER = '0x94a4f6affbd8975951142c3999aeab7ecee555c2';

/** The parallel space's three fixture keys (`src/lib/dev/passkey-fixture.ts`). */
const KEYS = [
	'04197db9030a1e166bec2cee05e0ddb94b26ee0b6d6f429f1748cda4eedac36f04fe546861a9c9dfaf75719b53c75e0b933d4aad6d325f18c75776a260d507647b',
	'047802f2cc39cc6ed85c41268a580c5f0df36df3f065facfb40f84265927b7ed678438b2084cb84f0d00708e40d44ed8c9901d979bbcb390117089847672c12eec',
	'043eb2ae2f4e8090837820048baca2db04a7e7ca7dc6742f342a30c6855e7d96947f36ac5a4538dc3a8a7cbf0deea1c0ecb80bfb96a3f8ca57c98f8f400548cd56'
];
const credId = (n: number) => Buffer.from(`vela-fixture-0${n}`).toString('hex');

test('a 2-of-3 wallet collects two signatures, one key at a time', async ({ page }) => {
	const core = await loadShippedCore();
	const address: string = JSON.parse(core.mOfNAccount(JSON.stringify(KEYS), 2)).address;
	const xy = (k: string) => [Buffer.from(k.slice(2, 66), 'hex'), Buffer.from(k.slice(66), 'hex')];
	const proxies = KEYS.slice(1).map((k) => {
		const [x, y] = xy(k);
		return (core.computeWebauthnSignerAddress(x, y) as string).toLowerCase();
	});
	const ownersResult =
		'0x' +
		abiWord(32) +
		abiWord(3) +
		[SHARED_SIGNER, ...proxies].map((a) => a.slice(2).padStart(64, '0')).join('');

	await denyOffOrigin(page);
	await stubJsonRpc(page, /stub-rpc\.test\/rpc\/(\d+)/, (method, params, url) => {
		const chainId = Number(/\/rpc\/(\d+)/.exec(url)?.[1]);
		if (method === 'eth_chainId') return '0x' + chainId.toString(16);
		if (method === 'eth_blockNumber') return '0x10';
		if (method === 'eth_getCode') return '0x6080';
		if (method === 'eth_getTransactionCount') return '0x0';
		if (method === 'eth_gasPrice') return '0x3b9aca00';
		if (method === 'eth_maxPriorityFeePerGas') return '0x3b9aca00';
		if (method === 'eth_getBlockByNumber') return { baseFeePerGas: '0x3b9aca00' };
		if (method === 'eth_call') {
			const call = params[0] as { data?: string } | undefined;
			const data = call?.data ?? '';
			// The network's owners and threshold (spec 112: read before signing).
			if (data.startsWith('0xa0e67e2b')) return ownersResult;
			if (data.startsWith('0xe75235b8')) return '0x' + abiWord(2);
			const n = data ? aggregate3CallCount(data) : 0;
			const balance = chainId === 1 ? (ETH * 3n) / 2n : 0n;
			const word =
				'0x' + abiWord(balance) + abiWord(PRICE_8DP) + abiWord(0) + abiWord(0) + abiWord(0);
			if (n === 0) return '0x' + abiWord(0);
			return encodeAggregate3Result(
				Array.from({ length: n }, () => ({ success: true, data: word }))
			);
		}
		if (method === 'eth_getLogs') return [];
		return undefined;
	});
	const sent: string[] = [];
	const relay = happyRelay(USER_OP_HASH, TX_HASH);
	await stubRelay(page, RELAY, (method, params) => {
		if (method === 'eth_sendUserOperation') {
			sent.push(String((params[0] as { signature?: string }).signature ?? ''));
		}
		return relay(method, params);
	});

	await page.goto('/en/parallel');
	await page.locator('li code').first().waitFor({ timeout: 60_000 });
	await page.getByRole('button', { name: 'Enter (seed fixture wallet)' }).click();
	await page.waitForURL(/\/en\/wallet$/);

	// The fixture wallet, made 2-of-3: its founding set and m recorded.
	await page.evaluate(
		({ address, keys, ids }) => {
			const wallet = {
				id: ids[0],
				name: 'Trio',
				address,
				public_key_hex: keys[0],
				created_at_iso: '2026-12-15T00:00:00.000Z',
				keys: keys.map((k: string, i: number) => ({
					credential_id: ids[i],
					public_key_hex: k,
					name: `Key ${i + 1}`,
					transports: 'internal'
				})),
				signing_domain: 'getvela.app',
				signing_venue: { type: 'in_vela' },
				activated: true,
				founding: { keys, threshold: 2 }
			};
			localStorage.setItem('vela.accounts', JSON.stringify([wallet]));
			localStorage.setItem('vela.activeAccountIndex', '0');
		},
		{ address, keys: KEYS, ids: [1, 2, 3].map(credId) }
	);
	await seedNetworkOverrides(
		page,
		CHAINS.map((c) => ({ chainId: c.chainId, rpcURL: `${STUB}/${c.chainId}` }))
	);
	await page.reload();
	await expect(page.getByText('$4,500', { exact: true })).toBeVisible({ timeout: 25_000 });

	await page
		.getByRole('button', { name: en('componentsUi.dock.send') })
		.first()
		.click();
	await page.getByText('ETH', { exact: true }).first().click();
	await page.getByRole('textbox', { name: en('send.recipientLabel') }).fill(RECIPIENT);
	await page.getByRole('textbox', { name: 'ETH' }).fill('0.5');
	const advance = page.getByRole('button', { name: en('send.continueBtn') });
	await expect(advance).toBeEnabled({ timeout: 30_000 });
	await advance.click();
	await expect(page.getByRole('heading', { name: en('send.confirmTitle') })).toBeVisible();
	await page.getByRole('button', { name: en('send.confirmSendBtn') }).click();

	// The first key signed; one more is needed.
	const progress = page.getByTestId('multi-sign-progress');
	await expect(progress).toHaveText(
		en('componentsUi.signing.multi.progress').replace('{{k}}', '1').replace('{{m}}', '2'),
		{ timeout: 30_000 }
	);
	await expect(page.getByTestId('multi-sign-deadline')).toBeVisible();
	expect(sent).toHaveLength(0);
	await page.getByRole('button', { name: en('componentsUi.signing.multi.nextKey') }).click();

	await expect(page.getByText(en('send.txSubmittedTitle'))).toBeVisible({ timeout: 30_000 });
	expect(sent).toHaveLength(1);
	const sig = sent[0].replace(/^0x/, '');
	// validAfter ‖ validUntil (12 bytes), then two static parts of 65 bytes:
	// the first part's `s` is the offset of its dynamic part — 2 · 65 = 130.
	const firstOffset = BigInt('0x' + sig.slice(24 + 64, 24 + 128));
	expect(firstOffset).toBe(130n);
	const secondOffset = BigInt('0x' + sig.slice(24 + 130 + 64, 24 + 130 + 128));
	expect(secondOffset).toBeGreaterThan(130n);
	// Valid for up to a day (K10), not 30 minutes.
	const validUntil = Number(BigInt('0x' + sig.slice(12, 24)));
	expect(validUntil - Math.floor(Date.now() / 1000)).toBeGreaterThan(3600);
});
