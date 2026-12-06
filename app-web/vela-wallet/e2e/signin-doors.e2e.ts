/**
 * Spec 111 B13 — the sign-in sheet's two doors, one shape on every surface:
 *
 * - **Sign in** (passkey): a wallet already on this device — the passkey is
 *   asked first, and nothing is read from a chain before it.
 * - **Add a wallet**: the wallet's address FIRST, then where its passkey is;
 *   the core reads Ethereum (`reading_chain`) before the passkey is asked, so
 *   a refusal costs no prompt.
 * - A passkey used at Sign in that matches no wallet here falls into the
 *   address path (`needs_address`), reusing its signature.
 *
 * Nothing leaves the machine: every request off this origin is answered here
 * (a JSON-RPC stand-in: no code at any address) or refused. The passkey is
 * either a recorder that refuses (the order of things), or Chrome's virtual
 * authenticator holding a key no wallet here knows (the fallback).
 */
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { en } from './live-helpers';

const ADDRESS = '0x52908400098527886E0F7030069857D2E4169EE7';
/** The legacy registry contract (`registry_chain::REGISTRY`), lowercase. */
const REGISTRY = '0x94fd1a891eb6c5f340622baf2f3a0cb70a941ea9';

/** Every JSON-RPC call off this origin, with when it was made; answered as an empty chain. */
async function emptyChain(
	page: Page
): Promise<{ method: string; params: unknown[]; at: number }[]> {
	const calls: { method: string; params: unknown[]; at: number }[] = [];
	await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, async (route) => {
		const request = route.request();
		let body: { id?: number; method?: string; params?: unknown[] } | null;
		try {
			body = request.method() === 'POST' ? JSON.parse(request.postData() ?? 'null') : null;
		} catch {
			body = null;
		}
		if (!body || typeof body.method !== 'string') return route.abort('failed');
		calls.push({ method: body.method, params: body.params ?? [], at: Date.now() });
		// The legacy registry on Gnosis (spec 111 D6, asked by key at Sign in)
		// answers as the contract does for a key it never heard of: no entry,
		// no groups.
		const call = body.params?.[0] as { to?: string; data?: string } | undefined;
		if (body.method === 'eth_call' && call?.to?.toLowerCase() === REGISTRY) {
			const data = call.data ?? '';
			const result = data.startsWith('0x2776d098')
				? '0x' + '0'.repeat(64)
				: data.startsWith('0xcc7aae8e')
					? '0x' + '0'.repeat(64) + '0'.repeat(62) + '40' + '0'.repeat(64)
					: null;
			if (result)
				return route.fulfill({
					contentType: 'application/json',
					body: JSON.stringify({ jsonrpc: '2.0', id: body.id ?? 1, result })
				});
		}
		const answers: Record<string, unknown> = { eth_chainId: '0x1', eth_getCode: '0x' };
		return route.fulfill({
			contentType: 'application/json',
			body: JSON.stringify(
				body.method in answers
					? { jsonrpc: '2.0', id: body.id ?? 1, result: answers[body.method] }
					: { jsonrpc: '2.0', id: body.id ?? 1, error: { code: -32601, message: 'stub' } }
			)
		});
	});
	return calls;
}

/** `navigator.credentials.get` recorded (when) and refused, as a closed passkey sheet is. */
async function refusingPasskey(page: Page): Promise<void> {
	await page.addInitScript(() => {
		localStorage.setItem('vela.intro.seen', String(Date.now()));
		localStorage.setItem('vela.launch.played', String(Date.now()));
		const w = window as unknown as { __passkeyAsked: number[] };
		w.__passkeyAsked = [];
		if (!navigator.credentials) return;
		navigator.credentials.get = async () => {
			w.__passkeyAsked.push(Date.now());
			throw new DOMException('The operation was cancelled.', 'NotAllowedError');
		};
	});
}

const passkeyAsked = (page: Page) =>
	page.evaluate(() => (window as unknown as { __passkeyAsked: number[] }).__passkeyAsked);

/** Open the sign-in sheet (pressed until the hydrated page answers). */
async function openDoors(page: Page): Promise<void> {
	const doors = page.getByTestId('signin-doors');
	await expect(async () => {
		if (!(await doors.isVisible())) {
			await page.getByRole('button', { name: en('onboarding.welcome.alreadyHaveWallet') }).click();
		}
		await expect(doors).toBeVisible({ timeout: 1_000 });
	}).toPass({ timeout: 20_000 });
}

test.use({ viewport: { width: 390, height: 844 } });
test.setTimeout(90_000);

test('two doors: Sign in (the three places a passkey is) and Add a wallet', async ({ page }) => {
	await emptyChain(page);
	await refusingPasskey(page);
	await page.goto('/en');
	await openDoors(page);
	const doors = page.getByTestId('signin-doors');
	await expect(doors.getByRole('heading', { name: en('onboarding.login.header') })).toBeVisible();
	await expect(doors.getByText(en('onboarding.login.signInBody'))).toBeVisible();
	await expect(doors.locator('.methods .method')).toHaveCount(3);
	// No address field at the Sign in door any more: the address is its own door.
	await expect(doors.getByRole('textbox')).toHaveCount(0);
	await expect(page.getByTestId('signin-add-wallet')).toBeVisible();
	await expect(page.getByTestId('signin-add-wallet')).toContainText(
		en('onboarding.login.addWallet')
	);
	await expect(page.getByTestId('signin-add-wallet')).toContainText(
		en('onboarding.login.addWalletBody')
	);

	// Add a wallet: the address first — Continue waits for one.
	await page.getByTestId('signin-add-wallet').click();
	const entry = page.getByTestId('signin-address');
	await expect(entry).toBeVisible();
	await expect(entry.getByText(en('onboarding.login.addAddressBody'))).toBeVisible();
	const next = page.getByTestId('signin-address-continue');
	await expect(next).toBeDisabled();
	await entry.getByRole('textbox').fill(ADDRESS);
	await expect(next).toBeEnabled();
	await next.click();

	// Then where the passkey is, under the address as typed.
	const method = page.getByTestId('signin-add-method');
	await expect(method).toBeVisible();
	await expect(
		method.getByRole('heading', { name: en('onboarding.login.addWallet') })
	).toBeVisible();
	await expect(page.getByTestId('signin-add-address')).toHaveText(ADDRESS);
	await expect(method.locator('.methods .method')).toHaveCount(3);

	// Back keeps what was typed; Back again is the Sign in door.
	await method.getByRole('button', { name: en('onboarding.common.back') }).click();
	await expect(entry.getByRole('textbox')).toHaveValue(ADDRESS);
	await page.getByTestId('signin-address-cancel').click();
	await expect(page.getByTestId('signin-doors')).toBeVisible();
	expect(await passkeyAsked(page)).toEqual([]);
});

test('Add a wallet reads Ethereum BEFORE the passkey is asked', async ({ page }) => {
	const calls = await emptyChain(page);
	await refusingPasskey(page);
	await page.goto('/en');
	await openDoors(page);
	await page.getByTestId('signin-add-wallet').click();
	await page.getByTestId('signin-address').getByRole('textbox').fill(ADDRESS);
	await page.getByTestId('signin-address-continue').click();
	await page.getByTestId('signin-add-method').locator('.methods .method').first().click();

	await expect.poll(() => passkeyAsked(page), { timeout: 30_000 }).toHaveLength(1);
	const [asked] = await passkeyAsked(page);
	const code = calls.find(
		(c) => c.method === 'eth_getCode' && String(c.params[0]).toLowerCase() === ADDRESS.toLowerCase()
	);
	expect(code, 'the wallet’s code on Ethereum was read').toBeDefined();
	expect(code!.at).toBeLessThanOrEqual(asked);
});

test('Sign in asks the passkey first — no chain read for an address before it', async ({
	page
}) => {
	const calls = await emptyChain(page);
	await refusingPasskey(page);
	await page.goto('/en');
	await openDoors(page);
	await page.getByTestId('signin-doors').locator('.methods .method').first().click();
	await expect.poll(() => passkeyAsked(page), { timeout: 30_000 }).toHaveLength(1);
	const [asked] = await passkeyAsked(page);
	expect(calls.filter((c) => c.method === 'eth_getCode' && c.at <= asked)).toEqual([]);
	// The passkey sheet was closed: said, not dropped in silence (ob-13).
	await expect(page.getByText(en('onboarding.login.statusCancelledTitle'))).toBeVisible();
});

test('a passkey no wallet here knows, used at Sign in, falls into the address path', async ({
	page,
	context
}) => {
	await emptyChain(page);
	await page.addInitScript(() => {
		localStorage.setItem('vela.intro.seen', String(Date.now()));
		localStorage.setItem('vela.launch.played', String(Date.now()));
	});
	await page.goto('/en');
	// A real assertion from Chrome's virtual authenticator, for a key no
	// wallet on this device has.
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
	const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
	const id = randomBytes(16);
	await cdp.send('WebAuthn.addCredential', {
		authenticatorId,
		credential: {
			credentialId: id.toString('base64'),
			isResidentCredential: true,
			rpId: 'localhost',
			privateKey: (privateKey.export({ type: 'pkcs8', format: 'der' }) as Buffer).toString(
				'base64'
			),
			userHandle: Buffer.from('Elsewhere\0' + '0'.repeat(36)).toString('base64'),
			signCount: 0
		}
	});

	await openDoors(page);
	await page.getByTestId('signin-doors').locator('.methods .method').first().click();
	// The same signature, and the address it is checked against.
	const fallback = page.getByTestId('signin-address');
	await expect(fallback).toBeVisible({ timeout: 30_000 });
	await expect(
		fallback.getByRole('heading', { name: en('onboarding.login.addressTitle') })
	).toBeVisible();
});
