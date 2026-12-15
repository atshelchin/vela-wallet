/**
 * Spec 110 step 3, second half, live: the ceremonies of a `getvela.app`
 * account go to the REAL SignThis page at
 * `https://signthis.getvela.app/b/<H>/sign.html` — creating the account's
 * passkey (and its verification signature, in the same window), then a
 * signature with it; and finding that account again on a fresh browser
 * profile — by its address (spec 111 B13, Add a wallet). Each
 * ceremony is the wallet's one line and one button, the window opened in that
 * press, and an answer the core accepted. The wallet never calls
 * `navigator.credentials` itself (counted).
 *
 *   bun run dev --port 5173
 *   bunx playwright test -c playwright.live.config.ts e2e/live/signthis-ceremony.live.ts
 *
 * The dev server is `localhost`; the wallet's rpId is pinned to `getvela.app`
 * by its existing seam (`__VELA_WEBAUTHN_PROXY_RPID__`), as on Vela's hosts.
 * The browser reaches the dev server and `signthis.getvela.app` and nothing
 * else: Ethereum is stood in for (`chain-standin.ts`) — the fresh wallet is
 * not activated, so it has no code there, which is what the address-first
 * sign-in reads. Keys are made fresh by Chrome's virtual authenticator in the
 * SignThis window.
 */
import { mkdirSync } from 'node:fs';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { answerChain } from './chain-standin';

const SHOTS = 'e2e/live/.shots/signthis';
const H = '624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f';
const SIGNTHIS = 'https://signthis.getvela.app';
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 900 };
const ORIGIN_HEX = Buffer.from('"origin":"https://signthis.getvela.app"').toString('hex');
test.setTimeout(8 * 60_000);

/** The dev server, SignThis, and the Ethereum stand-in; everything else refused and named. */
async function network(context: BrowserContext) {
	const refused = new Set<string>();
	const reached = new Set<string>();
	const read = new Set<string>();
	await context.route(/^https?:\/\//, async (route) => {
		const url = new URL(route.request().url());
		if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return route.continue();
		if (url.origin === SIGNTHIS) {
			reached.add(`${route.request().method()} ${url.pathname}`);
			return route.continue();
		}
		if (await answerChain(route)) {
			read.add(url.host);
			return;
		}
		refused.add(url.host);
		return route.abort('failed');
	});
	return { refused, reached, read };
}

/** The wallet's rpId pinned to getvela.app; no splash; its own passkey calls counted. */
async function profile(context: BrowserContext): Promise<void> {
	await context.addInitScript(() => {
		if (location.hostname !== 'localhost') return;
		(window as unknown as { __VELA_WEBAUTHN_PROXY_RPID__?: string }).__VELA_WEBAUTHN_PROXY_RPID__ =
			'getvela.app';
		localStorage.setItem('vela.intro.seen', String(Date.now()));
		localStorage.setItem('vela.launch.played', String(Date.now()));
		localStorage.setItem('vela.dev.console', '1');
		const w = window as unknown as { __walletPasskeyAsks: number };
		w.__walletPasskeyAsks = 0;
		const credentials = navigator.credentials;
		if (!credentials) return;
		const get = credentials.get.bind(credentials);
		const create = credentials.create.bind(credentials);
		credentials.get = (o?: CredentialRequestOptions) => {
			w.__walletPasskeyAsks += 1;
			return get(o);
		};
		credentials.create = (o?: CredentialCreationOptions) => {
			w.__walletPasskeyAsks += 1;
			return create(o);
		};
	});
}

/** Both widths of what is on screen now. */
async function shots(page: Page, name: string): Promise<string[]> {
	mkdirSync(SHOTS, { recursive: true });
	const paths: string[] = [];
	for (const [label, size] of [
		['phone', PHONE],
		['desktop', DESKTOP]
	] as const) {
		await page.setViewportSize(size);
		await page.waitForTimeout(700);
		const path = `${SHOTS}/${name}-${label}.png`;
		await page.screenshot({ path });
		paths.push(path);
	}
	await page.setViewportSize(PHONE);
	await page.waitForTimeout(300);
	return paths;
}

/** A virtual authenticator in the SignThis window — optionally holding `credential`. */
async function authenticator(
	context: BrowserContext,
	popup: Page,
	credential?: { credentialId: string; privateKey: string; userHandle?: string }
) {
	const cdp = await context.newCDPSession(popup);
	await cdp.send('WebAuthn.enable');
	const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
		options: {
			protocol: 'ctap2',
			transport: 'internal',
			hasResidentKey: true,
			hasUserVerification: true,
			isUserVerified: true,
			automaticPresenceSimulation: true,
			defaultBackupEligibility: true,
			defaultBackupState: true
		}
	});
	if (credential) {
		await cdp.send('WebAuthn.addCredential', {
			authenticatorId,
			credential: {
				credentialId: credential.credentialId,
				isResidentCredential: true,
				rpId: 'getvela.app',
				privateKey: credential.privateKey,
				userHandle: credential.userHandle,
				signCount: 1
			}
		});
	}
	return { cdp, authenticatorId };
}

/** Press SignThis's button for this request (check any acknowledgement first). */
async function pressOnSignThis(popup: Page, name: RegExp, step: (l: string) => void, shot: string) {
	const button = popup.getByRole('button', { name });
	await expect(button).toBeVisible({ timeout: 60_000 });
	mkdirSync(SHOTS, { recursive: true });
	await popup.screenshot({ path: `${SHOTS}/${shot}.png` });
	step(
		`SignThis shows: ${JSON.stringify((await popup.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 400))}`
	);
	const boxes = popup.getByRole('checkbox');
	for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
	const label = await button.innerText();
	await button.click();
	step(`pressed "${label}" on SignThis`);
}

const asks = (page: Page) =>
	page.evaluate(() => (window as unknown as { __walletPasskeyAsks: number }).__walletPasskeyAsks);

/** The credential made in profile 1, carried to profile 2 (a synced passkey). */
let carried: { credentialId: string; privateKey: string; userHandle?: string } | null = null;
let createdAddress = '';

test.describe.configure({ mode: 'serial' });

test('(a) a new account: its passkey and its proof made on SignThis, then a signature with it', async ({
	context,
	page
}) => {
	const step = (l: string) => console.log(`[signthis ceremony a] ${l}`);
	const net = await network(context);
	await profile(context);
	await page.setViewportSize(PHONE);
	await page.goto('/en/create');
	await page.getByRole('textbox').first().fill('Ceremony');
	const boxes = page.getByRole('checkbox');
	for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check({ force: true });
	await page.getByRole('button', { name: 'Continue', exact: true }).click();
	await page.getByRole('button', { name: /^This device/ }).click();

	// The ceremony's line and its one button.
	const open = page.getByTestId('signthis-ceremony-open');
	await expect(page.getByTestId('signthis-ceremony')).toHaveText(
		'Create your passkey in SignThis.',
		{
			timeout: 60_000
		}
	);
	await expect(open).toBeEnabled({ timeout: 30_000 });
	expect([...net.reached]).toContain(`GET /b/${H}/sign.html`);
	// Stage 3: the key list under the sheet says where the key is made — never
	// the wallet's own system prompt, which is not raised.
	await expect(page.getByText('Confirm in the SignThis window.')).toBeVisible();
	await expect(page.getByText('Confirm in the system prompt.')).toHaveCount(0);
	for (const p of await shots(page, 'f-ceremony-create')) step(`screenshot ${p}`);
	const popupOpened = context.waitForEvent('page');
	await open.click();
	const popup = await popupOpened;
	const { cdp, authenticatorId } = await authenticator(context, popup);
	await popup.waitForLoadState('domcontentloaded');
	expect(popup.url()).toBe(`${SIGNTHIS}/b/${H}/sign.html#ch=post`);
	step(`SignThis opened in the press at ${popup.url()}`);
	await pressOnSignThis(popup, /^Create passkey$/, step, 'f-signthis-create');

	// The key's verification signature follows in the same window (spec 111:
	// each minted key is checked once, right after creation).
	await pressOnSignThis(popup, /^Sign$/, step, 'f-signthis-key-proof');
	const made = (await cdp.send('WebAuthn.getCredentials', { authenticatorId })) as {
		credentials: { credentialId: string; privateKey: string; userHandle?: string }[];
	};
	expect(made.credentials).toHaveLength(1);
	carried = made.credentials[0];
	await popup.waitForEvent('close', { timeout: 60_000 });
	step('the window closed after the proof (bye)');

	// The key and its proof are made: the wallet is created — saved here, its
	// keys written to Ethereum only when it is activated (spec 111).
	const createButton = page.getByRole('button', { name: 'Create Wallet', exact: true });
	await expect(createButton).toBeEnabled({ timeout: 60_000 });
	for (const p of await shots(page, 'f-ceremony-key-made')) step(`screenshot ${p}`);
	await createButton.click();
	const enter = page.getByRole('button', { name: 'Enter Wallet' });
	await expect(enter).toBeVisible({ timeout: 120_000 });
	createdAddress = (await page
		.getByText(/^0x[0-9a-fA-F]{40}$/)
		.first()
		.textContent())!.trim();
	step(`account ${createdAddress}`);
	await enter.click();
	await page.waitForURL(/\/en\/wallet/);
	const stored = await page.evaluate(() => localStorage.getItem('vela.accounts'));
	step(
		`stored record: ${stored?.replace(/"(public_key_hex|attestation[^"]*)":"[0-9a-f]+"/g, '"$1":"…"').slice(0, 400)}`
	);

	// A signature with it: a site's personal_sign through the dev requester.
	await page.waitForFunction(
		() => (window as unknown as { vela?: { requester?: unknown } }).vela?.requester !== undefined,
		null,
		{ timeout: 60_000 }
	);
	const message = 'Signed with a passkey made on SignThis';
	await page.evaluate(
		([m, a]) => {
			const w = window as unknown as {
				vela: { requester: { fire(method: string, params: unknown[]): Promise<unknown> } };
				__answer?: unknown;
				__error?: unknown;
			};
			void w.vela.requester
				.fire('personal_sign', [m, a])
				.then((r) => (w.__answer = r))
				.catch((e) => (w.__error = e));
		},
		['0x' + Buffer.from(message, 'utf8').toString('hex'), createdAddress] as const
	);
	const confirm = page.getByTestId('signing-confirm');
	await expect(confirm).toBeEnabled({ timeout: 60_000 });
	const second = context.waitForEvent('page');
	await confirm.click();
	const signing = await second;
	const again = await authenticator(context, signing, carried!);
	void again;
	await pressOnSignThis(signing, /^Sign$/, step, 'f-signthis-first-signature');
	await page.waitForFunction(
		() => {
			const w = window as unknown as { __answer?: unknown; __error?: unknown };
			return w.__answer !== undefined || w.__error !== undefined;
		},
		null,
		{ timeout: 60_000 }
	);
	const outcome = await page.evaluate(() => {
		const w = window as unknown as { __answer?: unknown; __error?: { message?: string } };
		return { answer: w.__answer, error: w.__error?.message ?? null };
	});
	step(`the site's answer: ${JSON.stringify(outcome).slice(0, 200)}…`);
	expect(outcome.error).toBeNull();
	expect(String(outcome.answer)).toContain(ORIGIN_HEX);
	expect(await asks(page)).toBe(0);
	step('the wallet asked no passkey itself');
	step(`refused hosts: ${[...net.refused].sort().join(', ') || 'none'}`);
});

test('(b) the same account added on a fresh profile — its address first, then sign-in on SignThis', async ({
	browser
}) => {
	test.skip(carried === null, 'needs (a)');
	const step = (l: string) => console.log(`[signthis ceremony b] ${l}`);
	const context = await browser.newContext({
		baseURL: process.env.VELA_LIVE_URL ?? 'http://localhost:5173'
	});
	try {
		const net = await network(context);
		await profile(context);
		const page = await context.newPage();
		await page.setViewportSize(PHONE);
		await page.goto('/en');
		const addWallet = page.getByTestId('signin-add-wallet');
		// The page hydrates first: press until its two doors are drawn.
		await expect(async () => {
			if (!(await addWallet.isVisible())) {
				await page.getByRole('button', { name: 'I already have a wallet' }).first().click();
			}
			await expect(addWallet).toBeVisible({ timeout: 2_000 });
		}).toPass({ timeout: 60_000 });
		// Spec 111 B13, Add a wallet: the address first, then where the passkey is.
		await addWallet.click();
		await page.getByTestId('signin-address').getByRole('textbox').fill(createdAddress);
		await page.getByTestId('signin-address-continue').click();
		await page
			.getByTestId('signin-add-method')
			.getByRole('button', { name: /^This device/ })
			.click();
		const open = page.getByTestId('signthis-ceremony-open');
		await expect(page.getByTestId('signthis-ceremony')).toBeVisible({ timeout: 60_000 });
		step(`the ceremony line: ${await page.getByTestId('signthis-ceremony').innerText()}`);
		await expect(open).toBeEnabled({ timeout: 30_000 });
		for (const p of await shots(page, 'f-ceremony-sign-in')) step(`screenshot ${p}`);
		const popupOpened = context.waitForEvent('page');
		await open.click();
		const popup = await popupOpened;
		await authenticator(context, popup, carried!);
		await popup.waitForLoadState('domcontentloaded');
		expect(popup.url()).toBe(`${SIGNTHIS}/b/${H}/sign.html#ch=post`);
		await pressOnSignThis(popup, /^Sign$/, step, 'f-signthis-sign-in');
		await page.waitForURL(/\/en\/wallet/, { timeout: 120_000 });
		await expect(page.getByText('Ceremony').first()).toBeVisible({ timeout: 60_000 });
		const found = await page.evaluate(
			() =>
				(JSON.parse(localStorage.getItem('vela.accounts') ?? '[]') as { address: string }[])[0]
					?.address
		);
		step(`found ${found}; created ${createdAddress}`);
		expect(found?.toLowerCase()).toBe(createdAddress.toLowerCase());
		expect(await asks(page)).toBe(0);
		step('the wallet asked no passkey itself');
		step(`chain stand-in reached at: ${[...net.read].join(', ') || 'none'}`);
		step(`refused hosts: ${[...net.refused].sort().join(', ') || 'none'}`);
	} finally {
		await context.close();
	}
});

test('(c) a ceremony whose page fails its check: what failed and Try again — never recovery', async ({
	browser
}) => {
	const step = (l: string) => console.log(`[signthis ceremony c] ${l}`);
	const context = await browser.newContext({
		baseURL: process.env.VELA_LIVE_URL ?? 'http://localhost:5173'
	});
	try {
		let refuse = true;
		await context.route(/^https?:\/\//, (route) => {
			const url = new URL(route.request().url());
			if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return route.continue();
			if (url.origin === SIGNTHIS)
				return refuse ? route.abort('connectionrefused') : route.continue();
			return route.abort('failed');
		});
		await profile(context);
		const page = await context.newPage();
		await page.setViewportSize(PHONE);
		await page.goto('/en/create');
		await page.getByRole('textbox').first().fill('Ceremony');
		const boxes = page.getByRole('checkbox');
		for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check({ force: true });
		await page.getByRole('button', { name: 'Continue', exact: true }).click();
		await page.getByRole('button', { name: /^This device/ }).click();
		const failed = page.getByTestId('signthis-door-failed');
		await expect(failed).toBeVisible({ timeout: 60_000 });
		step(
			`the ceremony sheet says: ${JSON.stringify((await failed.innerText()).replace(/\s+/g, ' '))}`
		);
		await expect(page.getByTestId('signthis-ceremony-open')).toHaveCount(0);
		for (const p of await shots(page, 'f-ceremony-check-failed')) step(`screenshot ${p}`);
		// Past three spaced tries: a ceremony is not recovery — no offer, ever.
		await page.waitForTimeout(30_000);
		await expect(page.getByTestId('signthis-recovery-use')).toHaveCount(0);
		// The page back: Try again, and the one button returns.
		refuse = false;
		await page.getByTestId('signthis-door-retry').click();
		await expect(page.getByTestId('signthis-ceremony-open')).toBeEnabled({ timeout: 60_000 });
		step('Try again with the page back: the button is open again; no window was opened before');
		expect(await asks(page)).toBe(0);
	} finally {
		await context.close();
	}
});
