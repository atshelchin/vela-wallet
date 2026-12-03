/**
 * Spec 110 D14, live: Recovery mode on the web wallet, against the REAL
 * SignThis page — blocked in the browser (route interception), then let
 * through.
 *
 *   bun run dev --port 5173
 *   bunx playwright test -c playwright.live.config.ts e2e/live/signthis-recovery.live.ts
 *
 * (a) `signthis.getvela.app` refused at connect: the short sheet says what
 *     failed, with "Try again"; the door tries again by itself, ten-plus
 *     seconds apart, and after the third failure — another host answering
 *     each time — one line and a button lead to the setting. Its screen
 *     (no rpId field on the web; the line about another domain); turned on,
 *     the pending request continues on the wallet's own full sheet, saying
 *     it is not SignThis; the confirm makes the wallet's OWN passkey call.
 * (b) Let through: the mode stays on and says "SignThis is back" (sheet and
 *     mark), still signed in Vela; turned off, the next request on SignThis.
 * (c) One failure, then the page back: no reminder.
 * (d) A blackhole (never answered): the reminder too.
 * (e) An account with no readable record here: refused in its own words.
 * (f) Turned on from Settings while SignThis is fine: signed in Vela.
 * (g) Recovery mode on, SignThis blocked: a new account's passkey and its
 *     proof made in Vela, then a signature with it.
 *
 * Why the wallet is opened as `https://wallet.getvela.app`: recovery's
 * signature is the wallet's own `navigator.credentials` call for
 * `getvela.app`, which a browser makes only from an origin under that domain.
 * Every request to that origin is answered by the local dev server through
 * route interception — nothing goes to the real host; the page is the
 * working tree's. `robots.txt` there is the "other host" the probe asks (the
 * wallet's own origin). Every other host is refused and listed; nothing but
 * SignThis is real (and a stand-in key index, in memory, for (g)). The key,
 * its id and the account are made fresh per run.
 */
import { webcrypto } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expect, test, type BrowserContext, type Page, type Route } from '@playwright/test';
import { en } from '../live-helpers';

const SHOTS = 'e2e/live/.shots/signthis';
const H = '624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f';
const SIGNTHIS = 'https://signthis.getvela.app';
const WALLET = 'https://wallet.getvela.app';
const LOCAL = process.env.VELA_LIVE_URL ?? 'http://localhost:5173';
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 900 };
const hexOf = (text: string) => Buffer.from(text).toString('hex');

test.setTimeout(6 * 60_000);

const hex = (bytes: ArrayBuffer | Uint8Array) => Buffer.from(new Uint8Array(bytes)).toString('hex');

async function safeAddress(raw: Uint8Array): Promise<string> {
	const loader = pathToFileURL(
		fileURLToPath(new URL('../../../../rust/scripts/load-wasm-node.mjs', import.meta.url))
	).href;
	const { loadShippedCore } = (await import(loader)) as {
		loadShippedCore: () => Promise<{
			computeSafeAddress: (x: Uint8Array, y: Uint8Array) => { address: string };
		}>;
	};
	const core = await loadShippedCore();
	return core.computeSafeAddress(raw.slice(1, 33), raw.slice(33, 65)).address;
}

interface Key {
	raw: Uint8Array;
	pkcs8: Buffer;
	credentialId: Uint8Array;
	address: string;
}

async function freshKey(): Promise<Key> {
	const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
		'sign',
		'verify'
	]);
	const raw = new Uint8Array(await webcrypto.subtle.exportKey('raw', pair.publicKey));
	const pkcs8 = Buffer.from(await webcrypto.subtle.exportKey('pkcs8', pair.privateKey));
	const credentialId = webcrypto.getRandomValues(new Uint8Array(16));
	return { raw, pkcs8, credentialId, address: await safeAddress(raw) };
}

/** The account as an older build stored it, and a count of the wallet's own passkey calls. */
async function seed(context: BrowserContext, key: Key): Promise<void> {
	await context.addInitScript(
		([pub, id, addr]) => {
			if (location.hostname !== 'wallet.getvela.app') return;
			localStorage.setItem('vela.intro.seen', String(Date.now()));
			localStorage.setItem('vela.launch.played', String(Date.now()));
			localStorage.setItem('vela.dev.console', '1');
			if (!localStorage.getItem('vela.accounts')) {
				localStorage.setItem(
					'vela.accounts',
					JSON.stringify([
						{
							id,
							name: 'Recovery E2E',
							address: addr,
							public_key_hex: pub,
							created_at_iso: '2026-11-28T00:00:00.000Z',
							keys: [
								{
									credential_id: id,
									public_key_hex: pub,
									name: 'Recovery E2E',
									transports: 'internal'
								}
							],
							sign_in_key: { credential_id: id, method: 'platform', transports: 'internal' },
							signing_domain: 'getvela.app',
							signing_venue: { type: 'in_vela' }
						}
					])
				);
				localStorage.setItem('vela.activeAccountIndex', '0');
			}
			const w = window as unknown as { __walletPasskeyAsks: number };
			w.__walletPasskeyAsks = 0;
			const credentials = navigator.credentials;
			if (!credentials) return;
			const get = credentials.get.bind(credentials);
			credentials.get = (options?: CredentialRequestOptions) => {
				w.__walletPasskeyAsks += 1;
				return get(options);
			};
		},
		[hex(key.raw), hex(key.credentialId), key.address] as const
	);
}

/**
 * The network: the wallet's origin answered by the dev server; SignThis
 * refused at connect while `net.blocked`, else the real page; nothing else.
 */
async function network(context: BrowserContext) {
	const net = {
		blocked: true,
		/** While blocked: never answer at all (a host that drops packets), instead of refusing. */
		blackhole: false,
		/** Refuse only this many more fetches of SignThis, then let it through (`Infinity`: all). */
		blockLeft: Number.POSITIVE_INFINITY,
		signthisTries: [] as { at: number; refused: boolean; path: string }[],
		refused: new Set<string>(),
		probes: 0
	};
	await context.route(/^https?:\/\//, async (route) => {
		const url = new URL(route.request().url());
		if (url.origin === WALLET) {
			if (url.pathname === '/robots.txt') net.probes += 1;
			const headers = { ...route.request().headers() };
			delete headers.host;
			delete headers.origin;
			delete headers.referer;
			const response = await route.fetch({ url: `${LOCAL}${url.pathname}${url.search}`, headers });
			return route.fulfill({ response });
		}
		if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return route.continue();
		if (url.host === INDEX_HOST) return answerIndex(route);
		if (url.origin === SIGNTHIS) {
			const refuse = net.blocked && net.blockLeft > 0;
			net.signthisTries.push({ at: Date.now(), refused: refuse, path: url.pathname });
			if (refuse) {
				net.blockLeft -= 1;
				// A blackhole: the request is never answered (left open until the
				// page gives up on it).
				if (net.blackhole) return new Promise<void>(() => {});
				return route.abort('connectionrefused');
			}
			return route.continue();
		}
		net.refused.add(url.host);
		return route.abort('failed');
	});
	return net;
}

/**
 * The key index, set as the profile's own (a test build refuses to write to
 * the live one), stood in for in memory: challenges are random (it checks
 * nothing), a register is kept, a query by key answers from what was kept.
 */
const INDEX_HOST = 'index.signthis-live.test';
const registered: { rpId: string; members: { publicKey: string }[] }[] = [];

async function answerIndex(route: Route): Promise<void> {
	const request = route.request();
	const url = new URL(request.url());
	const json = (body: unknown, status = 200) =>
		route.fulfill({
			status,
			contentType: 'application/json',
			headers: { 'access-control-allow-origin': '*' },
			body: JSON.stringify(body)
		});
	if (request.method() === 'OPTIONS') {
		return route.fulfill({
			status: 204,
			headers: {
				'access-control-allow-origin': '*',
				'access-control-allow-headers': '*',
				'access-control-allow-methods': 'GET, POST'
			}
		});
	}
	const random = () => {
		const bytes = webcrypto.getRandomValues(new Uint8Array(32));
		return {
			challenge: '0x' + hex(bytes),
			challengeBase64url: Buffer.from(bytes).toString('base64url')
		};
	};
	if (url.pathname === '/api/health') {
		return json({
			service: 'webauthn-p256-publickey-index',
			status: 'ok',
			chainId: 100,
			domainRegistry: '0x' + '5e'.repeat(20)
		});
	}
	if (url.pathname === '/api/challenge') {
		const body = request.postDataJSON() as { members?: { publicKey: string }[] };
		if (body.members === undefined) return json(random());
		return json({
			contentHash: '0x' + '00'.repeat(32),
			groupChallenge: random(),
			members: body.members.map((m) => ({ publicKey: m.publicKey, ...random() }))
		});
	}
	if (url.pathname === '/api/register') {
		registered.push(request.postDataJSON() as (typeof registered)[number]);
		return json({ status: 'done', id: String(registered.length) });
	}
	if (url.pathname.startsWith('/api/task/')) return json({ id: '1', status: 'done' });
	if (url.pathname === '/api/query') {
		const key = (url.searchParams.get('publicKey') ?? '').replace(/^0x/, '').toLowerCase();
		const ids = registered.flatMap((u, i) =>
			u.members.some((m) => m.publicKey.replace(/^0x/, '').toLowerCase() === key) ? [i + 1] : []
		);
		return json({
			entry: ids.length > 0 ? { publicKey: key } : null,
			groups: { total: ids.length, unitIds: ids }
		});
	}
	return json({ error: `not stood in for: ${url.pathname}` }, 404);
}

/** A virtual authenticator holding the getvela.app passkey, in `target`'s page. */
async function authenticator(context: BrowserContext, target: Page, key: Key): Promise<void> {
	const cdp = await context.newCDPSession(target);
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
	await cdp.send('WebAuthn.addCredential', {
		authenticatorId,
		credential: {
			credentialId: Buffer.from(key.credentialId).toString('base64'),
			isResidentCredential: true,
			rpId: 'getvela.app',
			privateKey: key.pkcs8.toString('base64'),
			userHandle: Buffer.from('Recovery E2E').toString('base64'),
			signCount: 0
		}
	});
}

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

function stepper(name: string) {
	return (line: string) => console.log(`[recovery ${name}] ${line}`);
}

async function openWallet(page: Page): Promise<void> {
	await page.setViewportSize(PHONE);
	await page.goto(`${WALLET}/en/wallet`);
	await expect(page.getByText('Recovery E2E').first()).toBeVisible({ timeout: 90_000 });
	await page.waitForFunction(
		() => (window as unknown as { vela?: { requester?: unknown } }).vela?.requester !== undefined,
		null,
		{ timeout: 60_000 }
	);
}

/** A site's personal_sign of `text`; its answer lands in `window.__answer` / `__error`. */
async function personalSign(page: Page, text: string, address: string): Promise<void> {
	await page.evaluate(
		([m, a]) => {
			const w = window as unknown as {
				vela: { requester: { fire(method: string, params: unknown[]): Promise<unknown> } };
				__answer?: unknown;
				__error?: unknown;
			};
			w.__answer = undefined;
			w.__error = undefined;
			void w.vela.requester
				.fire('personal_sign', [m, a])
				.then((result) => (w.__answer = result))
				.catch((error) => (w.__error = error));
		},
		['0x' + Buffer.from(text, 'utf8').toString('hex'), address] as const
	);
}

async function answered(page: Page) {
	await page.waitForFunction(
		() => {
			const w = window as unknown as { __answer?: unknown; __error?: unknown };
			return w.__answer !== undefined || w.__error !== undefined;
		},
		null,
		{ timeout: 90_000 }
	);
	return page.evaluate(() => {
		const w = window as unknown as {
			__answer?: unknown;
			__error?: { code?: number; message?: string };
			__walletPasskeyAsks: number;
		};
		return {
			answer: w.__answer as string | undefined,
			error: w.__error ? { code: w.__error.code, message: w.__error.message } : null,
			asks: w.__walletPasskeyAsks
		};
	});
}

/** Count every time the reminder is drawn on this page. */
async function countReminders(page: Page): Promise<() => Promise<number>> {
	await page.evaluate(() => {
		const w = window as unknown as { __reminders: number };
		w.__reminders = 0;
		let shown = false;
		new MutationObserver(() => {
			const now = document.querySelector('[data-testid="signthis-recovery-reminder"]') !== null;
			if (now && !shown) w.__reminders += 1;
			shown = now;
		}).observe(document.body, { subtree: true, childList: true });
	});
	return () => page.evaluate(() => (window as unknown as { __reminders: number }).__reminders);
}

const sheetOf = (page: Page) =>
	page.locator('[data-signing-top]').locator('xpath=ancestor::*[@role="dialog"][1]');

test('(a) blocked: the failure, after the rule the reminder, the setting turned on, a signature from the full sheet; (b) let through: "SignThis is back" while the mode is on, still in Vela; turned off, SignThis again', async ({
	context,
	page
}) => {
	const step = stepper('a');
	const key = await freshKey();
	step(`account ${key.address}`);
	const net = await network(context);
	await seed(context, key);
	await openWallet(page);
	await authenticator(context, page, key);
	const reminders = await countReminders(page);

	const first = 'Recovery mode: sign this in Vela';
	const started = Date.now();
	await personalSign(page, first, key.address);
	const failed = page.getByTestId('signthis-door-failed');
	await expect(failed).toBeVisible({ timeout: 60_000 });
	await expect(failed).toContainText(en('componentsUi.signing.signthis.unreachable'));
	await expect(page.getByTestId('signthis-recovery-reminder')).toHaveCount(0);
	step(
		`before the rule the sheet says: ${JSON.stringify((await failed.innerText()).replace(/\s+/g, ' '))}`
	);
	for (const path of await shots(page, 'h-recovery-failure')) step(`screenshot ${path}`);

	const open = page.getByTestId('signthis-recovery-open');
	await expect(open).toBeVisible({ timeout: 90_000 });
	const tries = net.signthisTries.filter((t) => t.path === `/b/${H}/sign.html`);
	step(
		`reminder after ${((Date.now() - started) / 1000).toFixed(1)} s: ${tries.length} tries, gaps ${tries
			.slice(1)
			.map((t, i) => ((t.at - tries[i].at) / 1000).toFixed(1))
			.join(' s, ')} s; probes ${net.probes}`
	);
	expect(tries.length).toBeGreaterThanOrEqual(3);
	await expect(failed).toContainText(en('componentsUi.signing.signthis.reminder'));
	step(`the sheet says: ${JSON.stringify((await failed.innerText()).replace(/\s+/g, ' '))}`);
	for (const path of await shots(page, 'h-recovery-reminder')) step(`screenshot ${path}`);
	expect(await reminders()).toBe(1);

	// The button leads to the setting: its one screen, asked once.
	await open.click();
	const setting = page.getByTestId('recovery-mode-sheet');
	await expect(setting).toBeVisible();
	await expect(setting).toContainText(en('componentsUi.signing.signthis.modeConfirmBody'));
	// The web wallet: no rpId field, the one line about another domain.
	await expect(page.getByTestId('recovery-mode-rp')).toHaveCount(0);
	await expect(page.getByTestId('recovery-mode-web-only')).toContainText('getvela.app');
	for (const path of await shots(page, 'h-recovery-turn-on-web')) step(`screenshot ${path}`);
	await page.getByTestId('recovery-mode-on').click();
	await expect(setting).toHaveCount(0);
	step('turned on; the pending request continues on the full sheet');

	const on = page.getByTestId('signing-recovery-on');
	await expect(on).toBeVisible({ timeout: 30_000 });
	await expect(page.getByTestId('recovery-mode-mark')).toBeVisible();
	const confirm = page.getByTestId('signing-confirm');
	await expect(confirm).not.toHaveText(en('componentsUi.signing.signthis.open'));
	const text = (await sheetOf(page).innerText()).replace(/\s+/g, ' ');
	expect(text).toContain(first);
	step(`the full sheet says: ${JSON.stringify(text.slice(0, 300))}`);
	for (const path of await shots(page, 'h-recovery-sheet')) step(`screenshot ${path}`);
	let popups = 0;
	context.on('page', () => (popups += 1));
	await expect(confirm).toBeEnabled({ timeout: 30_000 });
	await confirm.click();
	const out = await answered(page);
	expect(out.error).toBeNull();
	expect(String(out.answer)).toContain(hexOf(`"origin":"${WALLET}"`));
	expect(out.asks).toBe(1);
	expect(popups).toBe(0);
	step(
		`signed by the wallet itself (origin ${WALLET}); passkey asks ${out.asks}; no SignThis window`
	);

	// (b) SignThis answers again; the mode stays on and says SignThis is back.
	const stepB = stepper('b');
	net.blocked = false;
	const second = 'Still in recovery mode';
	await personalSign(page, second, key.address);
	await expect(page.getByTestId('signing-recovery-on')).toBeVisible({ timeout: 60_000 });
	await expect(page.getByTestId('signing-recovery-back')).toBeVisible({ timeout: 60_000 });
	await expect(page.getByTestId('recovery-mode-mark')).toContainText(
		en('componentsUi.signing.signthis.modeBack')
	);
	stepB('the sheet and the mark say SignThis is back; the mode is still on');
	for (const path of await shots(page, 'h-recovery-back')) stepB(`screenshot ${path}`);
	await page.getByTestId('signing-confirm').click();
	const out2 = await answered(page);
	expect(out2.error).toBeNull();
	expect(String(out2.answer)).toContain(hexOf(`"origin":"${WALLET}"`));
	expect(out2.asks).toBe(2);
	stepB('still signed in Vela while the mode is on');
	// Turned off from the mark: nothing asked.
	await page.getByTestId('recovery-mode-mark').click();
	await page.getByTestId('recovery-mode-off').click();
	await expect(page.getByTestId('recovery-mode-mark')).toHaveCount(0);
	stepB('turned off; the mark is gone');
	const third = 'Back on SignThis';
	await personalSign(page, third, key.address);
	const openPage = page.getByTestId('signing-confirm');
	await expect(openPage).toHaveText(en('componentsUi.signing.signthis.open'), { timeout: 60_000 });
	await expect(openPage).toBeEnabled({ timeout: 60_000 });
	const popupOpened = context.waitForEvent('page');
	await openPage.click();
	const popup = await popupOpened;
	await authenticator(context, popup, key);
	await popup.waitForLoadState('domcontentloaded');
	expect(popup.url()).toBe(`${SIGNTHIS}/b/${H}/sign.html#ch=post`);
	const sign = popup.getByRole('button', { name: 'Sign', exact: true });
	await expect(sign).toBeVisible({ timeout: 60_000 });
	const boxes = popup.getByRole('checkbox');
	for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
	const closed = popup.waitForEvent('close', { timeout: 60_000 });
	await sign.click();
	await closed;
	const out3 = await answered(page);
	expect(out3.error).toBeNull();
	expect(String(out3.answer)).toContain(hexOf(`"origin":"${SIGNTHIS}"`));
	expect(out3.asks).toBe(2);
	stepB('the next request was signed on SignThis');
});

test('(c) one failure, then the page back: no reminder', async ({ context, page }) => {
	const step = stepper('c');
	const key = await freshKey();
	const net = await network(context);
	net.blockLeft = 1;
	await seed(context, key);
	await openWallet(page);
	const reminders = await countReminders(page);
	await personalSign(page, 'One failure only', key.address);
	await expect(page.getByTestId('signthis-door-failed')).toBeVisible({ timeout: 60_000 });
	const confirm = page.getByTestId('signing-confirm');
	await expect(confirm).toHaveText(en('componentsUi.signing.signthis.open'), { timeout: 60_000 });
	await expect(confirm).toBeEnabled({ timeout: 60_000 });
	await page.waitForTimeout(30_000);
	expect(await reminders()).toBe(0);
	const tries = net.signthisTries.filter((t) => t.path === `/b/${H}/sign.html`);
	step(
		`tries: ${tries.map((t) => (t.refused ? 'refused' : 'served')).join(', ')}; reminders drawn: 0`
	);
});

test("(d) a blackhole: SignThis never answers while the wallet's own origin does — the reminder", async ({
	context,
	page
}) => {
	test.setTimeout(8 * 60_000);
	const step = stepper('d');
	const key = await freshKey();
	const net = await network(context);
	net.blackhole = true;
	await seed(context, key);
	await openWallet(page);
	const started = Date.now();
	await personalSign(page, 'SignThis drops packets', key.address);
	const failed = page.getByTestId('signthis-door-failed');
	await expect(failed).toContainText(en('componentsUi.signing.signthis.slow'), { timeout: 60_000 });
	await expect(page.getByTestId('signthis-recovery-reminder')).toBeVisible({ timeout: 4 * 60_000 });
	const tries = net.signthisTries.filter((t) => t.path === `/b/${H}/sign.html`);
	step(
		`reminder after ${((Date.now() - started) / 1000).toFixed(1)} s: ${tries.length} tries, none answered; gaps ${tries
			.slice(1)
			.map((t, i) => ((t.at - tries[i].at) / 1000).toFixed(1))
			.join(' s, ')} s; probes ${net.probes}`
	);
});

test('(f) turned on while SignThis is fine, from Settings: the next request is signed in Vela', async ({
	context,
	page
}) => {
	const step = stepper('f');
	const key = await freshKey();
	const net = await network(context);
	net.blocked = false;
	await seed(context, key);
	await openWallet(page);
	await authenticator(context, page, key);
	await page.goto(`${WALLET}/en/settings`);
	const row = page
		.getByRole('button', { name: new RegExp(en('componentsUi.signing.signthis.modeTitle')) })
		.first();
	await expect(row).toBeVisible({ timeout: 60_000 });
	await row.scrollIntoViewIfNeeded();
	for (const path of await shots(page, 'h-recovery-setting-row')) step(`screenshot ${path}`);
	await row.click();
	await page.getByTestId('recovery-mode-on').click();
	await expect(page.getByTestId('recovery-mode-mark')).toBeVisible();
	for (const path of await shots(page, 'h-recovery-mark')) step(`screenshot ${path}`);
	await openWallet(page);
	await personalSign(page, 'Signed in Vela by choice', key.address);
	await expect(page.getByTestId('signing-recovery-on')).toBeVisible({ timeout: 60_000 });
	await page.getByTestId('signing-confirm').click();
	const out = await answered(page);
	expect(out.error).toBeNull();
	expect(String(out.answer)).toContain(hexOf(`"origin":"${WALLET}"`));
	step(`signed in Vela with SignThis fine; passkey asks ${out.asks}`);
});

test('(g) recovery mode on, SignThis blocked: a new account — its passkey and its proof made in Vela — then a signature with it', async ({
	context,
	page
}) => {
	const step = stepper('g');
	const net = await network(context);
	await context.addInitScript(
		([indexHost]) => {
			if (location.hostname !== 'wallet.getvela.app') return;
			localStorage.setItem('vela.intro.seen', String(Date.now()));
			localStorage.setItem('vela.launch.played', String(Date.now()));
			localStorage.setItem('vela.dev.console', '1');
			const endpoints = JSON.parse(localStorage.getItem('vela.serviceEndpoints') ?? '{}');
			if (endpoints.passkeyIndexURL === undefined) {
				endpoints.passkeyIndexURL = `https://${indexHost}`;
				localStorage.setItem('vela.serviceEndpoints', JSON.stringify(endpoints));
			}
			const w = window as unknown as { __walletPasskeyAsks: number; __walletCreates: number };
			w.__walletPasskeyAsks = 0;
			w.__walletCreates = 0;
			const credentials = navigator.credentials;
			if (!credentials) return;
			const get = credentials.get.bind(credentials);
			const create = credentials.create.bind(credentials);
			credentials.get = (o?: CredentialRequestOptions) => {
				w.__walletPasskeyAsks += 1;
				return get(o);
			};
			credentials.create = (o?: CredentialCreationOptions) => {
				w.__walletCreates += 1;
				return create(o);
			};
		},
		[INDEX_HOST] as const
	);
	let popups = 0;
	context.on('page', () => (popups += 1));
	await page.setViewportSize(PHONE);
	await page.goto(`${WALLET}/en`);
	// Turned on from the welcome screen (under "I already have a wallet"): no account yet.
	await expect(async () => {
		await page.getByRole('button', { name: 'I already have a wallet' }).click();
		await expect(page.getByTestId('welcome-recovery-mode')).toBeVisible({ timeout: 3_000 });
	}).toPass({ timeout: 90_000 });
	await page.getByTestId('welcome-recovery-mode').click();
	await page.getByTestId('recovery-mode-on').click();
	await expect(page.getByTestId('recovery-mode-mark')).toBeVisible();
	step('recovery mode turned on from the welcome screen');
	await page.goto(`${WALLET}/en/create`);
	const cdp = await context.newCDPSession(page);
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
	await expect(page.getByTestId('recovery-mode-mark')).toBeVisible({ timeout: 60_000 });
	await page.getByRole('textbox').first().fill('Made in recovery');
	const boxes = page.getByRole('checkbox');
	for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check({ force: true });
	await page.getByRole('button', { name: 'Continue', exact: true }).click();
	await page.getByRole('button', { name: /^This device/ }).click();
	const createButton = page.getByRole('button', { name: 'Create Wallet', exact: true });
	await expect(createButton).toBeEnabled({ timeout: 90_000 });
	// Its own rpId: no line about the extension.
	await expect(page.getByTestId('create-keys-only-outside')).toHaveCount(0);
	for (const path of await shots(page, 'h-recovery-create-key')) step(`screenshot ${path}`);
	const made = (await cdp.send('WebAuthn.getCredentials', { authenticatorId })) as {
		credentials: { credentialId: string; rpId: string }[];
	};
	expect(made.credentials).toHaveLength(1);
	expect(made.credentials[0].rpId).toBe('getvela.app');
	const own = await page.evaluate(() => {
		const w = window as unknown as { __walletPasskeyAsks: number; __walletCreates: number };
		return { creates: w.__walletCreates, gets: w.__walletPasskeyAsks };
	});
	expect(own).toEqual({ creates: 1, gets: 1 });
	step(
		`the key made by the wallet itself for getvela.app (create ${own.creates}, member proof ${own.gets}); no SignThis window`
	);
	await createButton.click();
	const enter = page.getByRole('button', { name: 'Enter Wallet' });
	await expect(enter).toBeVisible({ timeout: 120_000 });
	const address = (await page
		.getByText(/^0x[0-9a-fA-F]{40}$/)
		.first()
		.textContent())!.trim();
	expect(registered.at(-1)?.rpId).toBe('getvela.app');
	step(`account ${address}; filed in the stand-in index under ${registered.at(-1)?.rpId}`);
	await enter.click();
	await page.waitForURL(/\/en\/wallet/);
	const stored = await page.evaluate(() =>
		JSON.parse(localStorage.getItem('vela.accounts') ?? '[]')
	);
	step(
		`stored: signing_domain ${stored[0]?.signing_domain}, venue ${JSON.stringify(stored[0]?.signing_venue)}`
	);
	await page.waitForFunction(
		() => (window as unknown as { vela?: { requester?: unknown } }).vela?.requester !== undefined,
		null,
		{ timeout: 60_000 }
	);
	await personalSign(page, 'Signed with a key made in recovery mode', address);
	await expect(page.getByTestId('signing-recovery-on')).toBeVisible({ timeout: 60_000 });
	const confirm = page.getByTestId('signing-confirm');
	await expect(confirm).toBeEnabled({ timeout: 30_000 });
	await confirm.click();
	const out = await answered(page);
	expect(out.error).toBeNull();
	expect(String(out.answer)).toContain(hexOf(`"origin":"${WALLET}"`));
	expect(popups).toBe(0);
	const fetched = net.signthisTries.filter((t) => !t.refused).length;
	step(
		`signed in Vela (origin ${WALLET}); passkey asks ${out.asks}; SignThis fetches let through: ${fetched}; refused hosts: ${[...net.refused].sort().join(', ') || 'none'}`
	);
});

test('(e) an account with no readable record here: refused, in its own words', async ({
	context,
	page
}) => {
	const step = stepper('e');
	const key = await freshKey();
	const net = await network(context);
	net.blocked = false;
	await seed(context, key);
	await openWallet(page);
	await authenticator(context, page, key);
	// Another tab removed the account after this one loaded it.
	await page.evaluate(() => {
		localStorage.setItem('vela.accounts', '[]');
	});
	await personalSign(page, 'Nobody here signs this', key.address);
	const confirm = page.getByTestId('signing-confirm');
	await expect(confirm).toBeEnabled({ timeout: 60_000 });
	await confirm.click();
	await expect(page.getByText(en('componentsUi.signing.signthis.accountNotHere'))).toBeVisible({
		timeout: 30_000
	});
	step(`the sheet says: ${en('componentsUi.signing.signthis.accountNotHere')}`);
	mkdirSync(SHOTS, { recursive: true });
	await page.setViewportSize(PHONE);
	await page.waitForTimeout(500);
	await page.screenshot({ path: `${SHOTS}/k-account-not-here-phone.png` });
	// Done answers the site: refused, nothing signed, no passkey asked.
	await page.getByRole('button', { name: 'Done', exact: true }).click();
	const out = await answered(page);
	step(`site's answer: ${JSON.stringify(out).slice(0, 200)}`);
	expect(out.answer).toBeUndefined();
	expect(out.error).not.toBeNull();
	expect(out.asks).toBe(0);
	step(`screenshot ${SHOTS}/k-account-not-here-phone.png`);
});
