/**
 * Spec 111 B14 — a wallet not activated on Ethereum yet.
 *
 * - **From each of its passkeys**: a two-passkey wallet this browser never
 *   held, not on Ethereum, is added with BOTH of its passkeys — the first
 *   alone doesn't make the address, so the sign-in collects the next one and
 *   saves the wallet the moment together they do (no service: the chain is a
 *   stand-in with no code anywhere and no registry record).
 * - **Receive, Ethereum only**: once in, Receive warns and offers Ethereum
 *   only; every other network says it opens after activation, with no copy
 *   and no code.
 * - **Its own Save still confirming**: with a chain-1 submit of its own just
 *   noted and nothing on the pool yet, the home card says it is confirming
 *   and Receive says the save is still confirming — never "can't confirm" —
 *   and still offers Ethereum only.
 *
 * Nothing leaves the machine. The passkeys are Chrome's virtual
 * authenticator, one credential at a time (the first is taken out before the
 * second goes in, so the second ceremony can only be the second passkey).
 */
import { generateKeyPairSync, randomBytes, randomUUID, type KeyObject } from 'node:crypto';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { multiKeyAddress, rpcHostChains } from './core-facts';
import { CHAINS } from '../src/lib/services/chains';
import { en } from './live-helpers';

test.use({ viewport: { width: 390, height: 844 } });
test.setTimeout(120_000);

/**
 * Every JSON-RPC call answered as a chain with no code and no registry record
 * — each endpoint saying which network it is, as a real node does (the pool
 * checks `eth_chainId`; Gnosis is where the legacy registry is read).
 */
async function emptyChain(page: Page): Promise<void> {
	const hosts = await rpcHostChains(CHAINS.map((c) => c.chainId));
	for (const c of CHAINS) {
		try {
			hosts.set(new URL(c.rpcURL).host, c.chainId);
		} catch {
			// Not a URL.
		}
	}
	await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, async (route) => {
		const request = route.request();
		let body: { id?: number; method?: string; params?: { data?: string }[] } | null;
		try {
			body = request.method() === 'POST' ? JSON.parse(request.postData() ?? 'null') : null;
		} catch {
			body = null;
		}
		if (!body || typeof body.method !== 'string') return route.abort('failed');
		const word = (n: number) => n.toString(16).padStart(64, '0');
		const zero = '0x' + word(0);
		// The legacy registry's `getGroupsOfKey`: none (`(0, [])`, ABI-encoded).
		const groups = '0x' + word(0) + word(0x40) + word(0);
		const data = body.params?.[0]?.data ?? '';
		const chainId = hosts.get(new URL(request.url()).host) ?? 1;
		const answers: Record<string, unknown> = {
			eth_chainId: `0x${chainId.toString(16)}`,
			eth_getCode: '0x',
			eth_call: data.startsWith('0xcc7aae8e') ? groups : zero,
			eth_getBalance: '0x0',
			eth_blockNumber: '0x1'
		};
		return route.fulfill({
			contentType: 'application/json',
			body: JSON.stringify(
				body.method in answers
					? { jsonrpc: '2.0', id: body.id ?? 1, result: answers[body.method] }
					: { jsonrpc: '2.0', id: body.id ?? 1, error: { code: -32601, message: 'stub' } }
			)
		});
	});
}

interface Passkey {
	id: Buffer;
	privateKey: KeyObject;
	xy: Uint8Array;
	name: string;
}

function passkey(name: string): Passkey {
	const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
	const jwk = publicKey.export({ format: 'jwk' });
	const xy = new Uint8Array(64);
	xy.set(Buffer.from(jwk.x as string, 'base64url'), 0);
	xy.set(Buffer.from(jwk.y as string, 'base64url'), 32);
	return { id: randomBytes(16), privateKey, xy, name };
}

async function authenticator(context: BrowserContext, page: Page) {
	const cdp = await context.newCDPSession(page);
	await cdp.send('WebAuthn.enable');
	const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
		options: {
			protocol: 'ctap2',
			transport: 'internal',
			hasResidentKey: true,
			hasUserVerification: true,
			isUserVerified: true,
			automaticPresenceSimulation: true
		}
	});
	return {
		add: (key: Passkey) =>
			cdp.send('WebAuthn.addCredential', {
				authenticatorId,
				credential: {
					credentialId: key.id.toString('base64'),
					isResidentCredential: true,
					rpId: 'localhost',
					privateKey: (key.privateKey.export({ type: 'pkcs8', format: 'der' }) as Buffer).toString(
						'base64'
					),
					userHandle: Buffer.from(`${key.name}\0${randomUUID()}`).toString('base64'),
					signCount: 0
				}
			}),
		remove: (key: Passkey) =>
			cdp.send('WebAuthn.removeCredential', {
				authenticatorId,
				credentialId: key.id.toString('base64')
			})
	};
}

test('a two-passkey wallet not yet active is added with both passkeys; Receive is Ethereum only', async ({
	page,
	context
}) => {
	await emptyChain(page);
	await page.addInitScript(() => {
		localStorage.setItem('vela.intro.seen', String(Date.now()));
		localStorage.setItem('vela.launch.played', String(Date.now()));
	});
	const first = passkey('Family');
	const second = passkey('Family · Phone');
	const address = await multiKeyAddress([first.xy, second.xy]);
	await page.goto('/en');
	const keys = await authenticator(context, page);
	await keys.add(second);

	// Add a wallet: the address, then where the passkey is.
	const doors = page.getByTestId('signin-doors');
	await expect(async () => {
		if (!(await doors.isVisible())) {
			await page.getByRole('button', { name: en('onboarding.welcome.alreadyHaveWallet') }).click();
		}
		await expect(doors).toBeVisible({ timeout: 1_000 });
	}).toPass({ timeout: 20_000 });
	await page.getByTestId('signin-add-wallet').click();
	await page.getByTestId('signin-address').getByRole('textbox').fill(address);
	await page.getByTestId('signin-address-continue').click();
	await page.getByTestId('signin-add-method').locator('.methods .method').first().click();

	// The later passkey alone doesn't make the address: the collection.
	const collect = page.getByTestId('signin-collect');
	await expect(collect).toBeVisible({ timeout: 30_000 });
	await expect(
		collect.getByRole('heading', { name: en('onboarding.login.collect.title') })
	).toBeVisible();
	await expect(collect.getByText('Family · Phone')).toBeVisible();

	// The other passkey: the wallet is found and opens.
	await keys.remove(second);
	await keys.add(first);
	await collect.locator('.methods .method').first().click();
	await expect(page).toHaveURL(/\/en\/wallet/, { timeout: 30_000 });
	const saved = await page.evaluate(() =>
		JSON.parse(localStorage.getItem('vela.accounts') ?? '[]')
	);
	expect(saved).toHaveLength(1);
	expect(String(saved[0].address).toLowerCase()).toBe(address.toLowerCase());
	expect(saved[0].keys).toHaveLength(2);
	expect(saved[0].activated ?? false).toBe(false);
	expect(saved[0].name).toBe('Family');

	// Receive: the warning, Ethereum open, every other network closed.
	await page
		.getByRole('button', { name: en('componentsUi.dock.receive') })
		.first()
		.click();
	const notice = page.getByTestId('receive-before-activation').first();
	await expect(notice).toBeVisible({ timeout: 30_000 });
	await expect(notice).toContainText(en('receive.beforeActivation.notActive'));
	await expect(page.getByTestId('receive-row-locked').first()).toBeVisible();
	await expect(page.getByTestId('receive-row-locked').first()).toHaveText(
		en('receive.beforeActivation.othersLocked')
	);
	await expect(page.getByRole('button', { name: en('componentsUi.funding.showQr') })).toHaveCount(
		1
	);

	// Its own Save, just submitted, not on the pool yet (no code, no
	// transaction named): still confirming — said so, not "can't confirm".
	await page.evaluate(
		([sender, userOpHash]) => {
			localStorage.setItem(
				'vela.chainOneOperations',
				JSON.stringify([{ sender, userOpHash, transactionHash: null, submittedAtMs: Date.now() }])
			);
		},
		[address.toLowerCase(), '0x' + randomBytes(32).toString('hex')]
	);
	await page.reload();
	await expect(page.getByTestId('activate-confirming')).toHaveText(
		en('activation.card.confirming'),
		{ timeout: 30_000 }
	);
	await page
		.getByRole('button', { name: en('componentsUi.dock.receive') })
		.first()
		.click();
	const confirming = page.getByTestId('receive-before-activation').first();
	await expect(confirming).toContainText(en('activation.gate.deploymentPendingReason'), {
		timeout: 30_000
	});
	await expect(confirming).not.toContainText(en('activation.gate.unknownReason'));
	await expect(confirming).toContainText(en('receive.beforeActivation.notActive'));
	await expect(page.getByTestId('receive-row-locked').first()).toHaveText(
		en('receive.beforeActivation.othersLocked')
	);
	await expect(page.getByRole('button', { name: en('componentsUi.funding.showQr') })).toHaveCount(
		1
	);
});
