/**
 * Wallets made before spec 111, after the upgrade (spec 111 D6).
 *
 * - A wallet the pre-111 build saved in this browser — its record exactly as
 *   that build wrote it — opens at Sign in with its passkey (`enter_known`).
 * - On a device that has never opened it, a wallet made before spec 111 needs
 *   NO address, as it never did: the passkey's key is looked up in the Gnosis
 *   registry contract (read-only), and the one wallet it founded is entered.
 * - A passkey whose key founded several such wallets lists them — each by
 *   its recorded name and short address — and the person picks one; nothing
 *   is typed.
 * - While the registry is read, the line says "Reading the wallet setup…" —
 *   never "from Ethereum".
 * - The registry unreachable is said ("Can't read the blockchain", Try
 *   again) — never a silent fall to the address question; "Enter the address
 *   instead" goes on to it on purpose.
 * - A passkey the registry names no wallet for is asked the address — and is
 *   not told its passkey sheet was closed.
 *
 * Nothing leaves the machine: every JSON-RPC call off this origin is answered
 * here — the registry from `fixtures/legacy-registry-pair.json` (the
 * contract's answers for a throwaway two-key wallet, encoded by the core's own
 * encoders), no code at any address, anything else an error.
 */
import { readFileSync } from 'node:fs';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { en } from './live-helpers';

type Fixture = {
	name: string;
	address: string;
	registry: string;
	calls: Record<string, string>;
	keys: { pkcs8: string; pub: string; credentialId: string; userName: string }[];
};

const PAIR: Fixture = JSON.parse(
	readFileSync(new URL('./fixtures/legacy-registry-pair.json', import.meta.url), 'utf8')
);
/** PAIR's first key founded a second wallet too, alone (unit 3). */
const TWO: {
	wallets: { name: string; address: string; keys: string[] }[];
	calls: Record<string, string>;
} = JSON.parse(
	readFileSync(new URL('./fixtures/legacy-registry-two.json', import.meta.url), 'utf8')
);

/**
 * A record exactly as the pre-111 build (210c1a417, `vite dev` on localhost)
 * saved a one-key wallet — captured from that build — and the throwaway
 * virtual credential it was made with.
 */
const PRE_111_RECORD = {
	id: 'af89071031d8a2a315d078c5bbc22a42de7c007e41b9e6c26634415bf7747429',
	name: 'Solo Old',
	address: '0x8e7d7819D6c6f8E8d63C7450E2f09CA258dC8B53',
	public_key_hex:
		'047d397784a24b7cc215c418d423e5254a6ba4f8506a41a2a89a32df7d60f6f77b3635b3eeb418c57cfad4955bde0f91e37976ff7cbdc68b4f3f2b5490b1a51d48',
	created_at_iso: '2026-12-06T16:22:05.662Z',
	keys: [
		{
			credential_id: 'af89071031d8a2a315d078c5bbc22a42de7c007e41b9e6c26634415bf7747429',
			public_key_hex:
				'047d397784a24b7cc215c418d423e5254a6ba4f8506a41a2a89a32df7d60f6f77b3635b3eeb418c57cfad4955bde0f91e37976ff7cbdc68b4f3f2b5490b1a51d48',
			name: 'Solo Old',
			transports: 'internal'
		}
	],
	sign_in_key: {
		credential_id: 'af89071031d8a2a315d078c5bbc22a42de7c007e41b9e6c26634415bf7747429',
		method: 'platform',
		transports: 'internal'
	},
	signing_domain: 'getvela.app',
	signing_venue: { type: 'in_vela' },
	signed_in_with: {
		credential_id: 'af89071031d8a2a315d078c5bbc22a42de7c007e41b9e6c26634415bf7747429',
		method: 'platform',
		transports: 'internal'
	}
};
const PRE_111_KEY = {
	pkcs8:
		'MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgYNnkp7kY/IJ7lnYoqgeJZfOVijL5NDLj+55hr+i4uMqhRANCAAR9OXeEokt8whXEGNQj5SVKa6T4UGpBoqiaMt99YPb3ezY1s+60GMV8+tSVW94PkeN5dv98vcaLTz8rVJCxpR1I',
	credentialId: PRE_111_RECORD.id,
	userName: 'Solo Old'
};

/** The registry's "no record" for a key it never heard of. */
const NO_ENTRY = '0x' + '0'.repeat(64);
const NO_GROUPS = '0x' + '0'.repeat(64) + '0'.repeat(62) + '40' + '0'.repeat(64);

/**
 * Every JSON-RPC call off this origin answered here; `registryDown`: the
 * registry's calls fail; `registryHeld`: each registry answer waits for it;
 * `calls`: the registry's recorded answers (PAIR's by default).
 */
async function stubChain(
	page: Page,
	opts: {
		registryDown?: () => boolean;
		registryHeld?: () => Promise<void>;
		calls?: Record<string, string>;
	} = {}
): Promise<{ method: string; to?: string }[]> {
	const calls: { method: string; to?: string }[] = [];
	await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, async (route) => {
		const request = route.request();
		let body: { id?: number; method?: string; params?: unknown[] } | null;
		try {
			body = request.method() === 'POST' ? JSON.parse(request.postData() ?? 'null') : null;
		} catch {
			body = null;
		}
		if (!body || typeof body.method !== 'string') return route.abort('failed');
		const id = body.id ?? 1;
		const call = body.params?.[0] as { to?: string; data?: string } | undefined;
		calls.push({ method: body.method, to: call?.to });
		const reply = (o: object) =>
			route.fulfill({
				contentType: 'application/json',
				body: JSON.stringify({ jsonrpc: '2.0', id, ...o })
			});
		if (body.method === 'eth_call' && call?.to?.toLowerCase() === PAIR.registry.toLowerCase()) {
			await opts.registryHeld?.();
			if (opts.registryDown?.()) return route.abort('failed');
			const known = (opts.calls ?? PAIR.calls)[(call.data ?? '').toLowerCase()];
			// The contract's own "no record" for any other key.
			if (known) return reply({ result: known });
			if ((call.data ?? '').startsWith('0x2776d098')) return reply({ result: NO_ENTRY });
			if ((call.data ?? '').startsWith('0xcc7aae8e')) return reply({ result: NO_GROUPS });
			return reply({ error: { code: 3, message: 'execution reverted' } });
		}
		if (body.method === 'eth_chainId') return reply({ result: '0x1' });
		if (body.method === 'eth_getCode') return reply({ result: '0x' });
		return reply({ error: { code: -32601, message: 'stub' } });
	});
	return calls;
}

/** Chrome's virtual authenticator holding exactly `keys`, for `localhost`. */
async function passkeys(
	context: BrowserContext,
	page: Page,
	keys: { pkcs8: string; credentialId: string; userName: string }[]
): Promise<void> {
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
	for (const key of keys) {
		await cdp.send('WebAuthn.addCredential', {
			authenticatorId,
			credential: {
				credentialId: Buffer.from(key.credentialId, 'hex').toString('base64'),
				isResidentCredential: true,
				rpId: 'localhost',
				privateKey: key.pkcs8,
				userHandle: Buffer.from(`${key.userName}\0${'0'.repeat(36)}`).toString('base64'),
				signCount: 1
			}
		});
	}
}

/** No splash; and whether the address sheet was ever drawn. */
async function watched(page: Page, accounts?: object[]): Promise<void> {
	await page.addInitScript((seed) => {
		localStorage.setItem('vela.intro.seen', String(Date.now()));
		localStorage.setItem('vela.launch.played', String(Date.now()));
		if (seed && localStorage.getItem('vela.accounts') === null) {
			localStorage.setItem('vela.accounts', JSON.stringify(seed));
			localStorage.setItem('vela.activeAccountIndex', '0');
		}
		const w = window as unknown as { __addressAsked: boolean };
		w.__addressAsked = false;
		new MutationObserver(() => {
			if (document.querySelector('[data-testid="signin-address"]')) w.__addressAsked = true;
		}).observe(document, { childList: true, subtree: true });
	}, accounts ?? null);
}

/** Welcome → Sign in → This device. */
async function signInHere(page: Page): Promise<void> {
	const doors = page.getByTestId('signin-doors');
	await expect(async () => {
		if (!(await doors.isVisible())) {
			await page.getByRole('button', { name: en('onboarding.welcome.alreadyHaveWallet') }).click();
		}
		await expect(doors).toBeVisible({ timeout: 1_000 });
	}).toPass({ timeout: 20_000 });
	await doors.locator('.methods .method').first().click();
}

const stored = (page: Page) =>
	page.evaluate(() => JSON.parse(localStorage.getItem('vela.accounts') ?? '[]'));

test.use({ viewport: { width: 390, height: 844 } });
test.setTimeout(90_000);

test('a wallet the pre-111 build saved here opens at Sign in', async ({ page, context }) => {
	await stubChain(page);
	await watched(page, [PRE_111_RECORD]);
	await page.goto('/en?stay');
	await passkeys(context, page, [PRE_111_KEY]);
	await signInHere(page);
	await expect(page).toHaveURL(/\/en\/wallet$/, { timeout: 30_000 });
	await expect(page.getByRole('heading', { name: 'Solo Old', level: 1 })).toBeVisible();
	expect(
		await page.evaluate(() => (window as unknown as { __addressAsked: boolean }).__addressAsked)
	).toBe(false);
	const [record] = await stored(page);
	expect(record.address).toBe(PRE_111_RECORD.address);
});

test('a wallet made before spec 111 signs in on a new device with no address', async ({
	page,
	context
}) => {
	const calls = await stubChain(page);
	await watched(page);
	await page.goto('/en');
	// The SECOND key of the pair: the wallet's name comes from the registry.
	await passkeys(context, page, [PAIR.keys[1]]);
	await signInHere(page);
	await expect(page).toHaveURL(/\/en\/wallet$/, { timeout: 30_000 });
	await expect(page.getByRole('heading', { name: PAIR.name, level: 1 })).toBeVisible();
	expect(
		await page.evaluate(() => (window as unknown as { __addressAsked: boolean }).__addressAsked)
	).toBe(false);
	const [account] = await stored(page);
	expect(account.address.toLowerCase()).toBe(PAIR.address.toLowerCase());
	expect(account.keys.map((k: { public_key_hex: string }) => k.public_key_hex)).toEqual(
		PAIR.keys.map((k) => k.pub)
	);
	expect(calls.some((c) => c.to?.toLowerCase() === PAIR.registry.toLowerCase())).toBe(true);
});

test('the registry unreachable is said, and Try again finds the wallet', async ({
	page,
	context
}) => {
	let down = true;
	await stubChain(page, { registryDown: () => down });
	await watched(page);
	await page.goto('/en');
	await passkeys(context, page, [PAIR.keys[0]]);
	await signInHere(page);
	const dialog = page
		.getByRole('alertdialog')
		.or(page.getByRole('dialog'))
		.filter({
			hasText: en('onboarding.login.chainUnreachableTitle')
		});
	await expect(dialog).toBeVisible({ timeout: 60_000 });
	expect(
		await page.evaluate(() => (window as unknown as { __addressAsked: boolean }).__addressAsked)
	).toBe(false);
	down = false;
	await dialog.getByRole('button', { name: en('common.tryAgain') }).click();
	await expect(page).toHaveURL(/\/en\/wallet$/, { timeout: 30_000 });
	await expect(page.getByRole('heading', { name: PAIR.name, level: 1 })).toBeVisible();
});

test('a passkey the registry names no wallet for is asked the address — not told it was cancelled', async ({
	page,
	context
}) => {
	await stubChain(page);
	await watched(page);
	await page.goto('/en');
	await passkeys(context, page, [{ ...PRE_111_KEY }]);
	await signInHere(page);
	await expect(page.getByTestId('signin-address')).toBeVisible({ timeout: 30_000 });
	await expect(page.getByText(en('onboarding.login.statusCancelledTitle'))).toHaveCount(0);
});

test('a passkey that founded several wallets picks one by name — no address typed', async ({
	page,
	context
}) => {
	await stubChain(page, { calls: TWO.calls });
	await watched(page);
	await page.goto('/en');
	await passkeys(context, page, [PAIR.keys[0]]);
	await signInHere(page);
	const picker = page.getByTestId('signin-choose-wallet');
	await expect(picker).toBeVisible({ timeout: 30_000 });
	await expect(picker.getByText(en('onboarding.login.chooseWallet.title'))).toBeVisible();
	await expect(picker.getByText(en('onboarding.login.chooseWallet.body'))).toBeVisible();
	const rows = picker.getByTestId('signin-choose-wallet-row');
	// Newest unit first, as the registry lists them; each by name and short address.
	await expect(rows).toHaveCount(2);
	await expect(rows.nth(0)).toContainText('Legacy Pair');
	await expect(rows.nth(1)).toContainText('Legacy Solo');
	const solo = TWO.wallets[1].address;
	await expect(rows.nth(1)).toContainText(`${solo.slice(0, 8)}…${solo.slice(-6)}`);
	await rows.nth(1).click();
	await expect(page).toHaveURL(/\/en\/wallet$/, { timeout: 30_000 });
	await expect(page.getByRole('heading', { name: 'Legacy Solo', level: 1 })).toBeVisible();
	expect(
		await page.evaluate(() => (window as unknown as { __addressAsked: boolean }).__addressAsked)
	).toBe(false);
	const [account] = await stored(page);
	expect(account.address.toLowerCase()).toBe(solo.toLowerCase());
	expect(account.keys).toHaveLength(1);
});

test('while the registry is read, the line names no Ethereum', async ({ page, context }) => {
	let release: () => void = () => {};
	const held = new Promise<void>((settle) => (release = settle));
	await stubChain(page, { registryHeld: () => held });
	await watched(page);
	await page.goto('/en');
	await passkeys(context, page, [PAIR.keys[1]]);
	await signInHere(page);
	const line = page.getByTestId('signin-reading-chain');
	await expect(line).toHaveText(en('onboarding.login.statusReadingSetup'), { timeout: 30_000 });
	release();
	await expect(page).toHaveURL(/\/en\/wallet$/, { timeout: 30_000 });
});

test('the registry unreachable: Enter the address instead goes on to the address', async ({
	page,
	context
}) => {
	await stubChain(page, { registryDown: () => true });
	await watched(page);
	await page.goto('/en');
	await passkeys(context, page, [PAIR.keys[0]]);
	await signInHere(page);
	const dialog = page
		.getByRole('alertdialog')
		.or(page.getByRole('dialog'))
		.filter({ hasText: en('onboarding.login.chainUnreachableTitle') });
	await expect(dialog).toBeVisible({ timeout: 60_000 });
	await dialog.getByRole('button', { name: en('onboarding.login.enterAddressInstead') }).click();
	await expect(page.getByTestId('signin-address')).toBeVisible({ timeout: 30_000 });
	await expect(page.getByText(en('onboarding.login.statusCancelledTitle'))).toHaveCount(0);
});
