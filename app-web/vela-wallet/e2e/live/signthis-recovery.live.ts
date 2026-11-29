/**
 * Spec 110 D3, live: recovery on the web wallet, against the REAL SignThis
 * page — blocked in the browser (route interception), then let through.
 *
 *   bun run dev --port 5173
 *   bunx playwright test -c playwright.live.config.ts e2e/live/signthis-recovery.live.ts
 *
 * (a) `signthis.getvela.app` refused at connect: the site's request opens the
 *     short sheet, the page's check fails and the sheet says so; the door
 *     tries again by itself, ten-plus seconds apart, and after the third
 *     failure — another host answering each time — the core offers recovery.
 *     The person takes it: the wallet's own full sheet, saying it is not
 *     SignThis; the confirm makes the wallet's OWN passkey call, on its own
 *     origin, and the site gets that signature.
 * (b) Let through again: the next request goes to SignThis (the short sheet,
 *     the real page in the press, signed there) — nothing stored kept it in
 *     recovery.
 * (c) One failure, then the page back: the offer never shows.
 *
 * Why the wallet is opened as `https://wallet.getvela.app`: recovery's
 * signature is the wallet's own `navigator.credentials` call for
 * `getvela.app`, which a browser makes only from an origin under that domain.
 * Every request to that origin is answered by the local dev server through
 * route interception — nothing goes to the real host; the page is the
 * working tree's. `robots.txt` there is the "other host" the probe asks (the
 * wallet's own origin). Every other host is refused and listed; nothing but
 * SignThis is real. The key, its id and the account are made fresh per run.
 */
import { webcrypto } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { en } from '../live-helpers';

const SHOTS = 'e2e/live/.shots/signthis';
const H = '3226f51ea3223bd6b89af56cb2e9061fdcaa4f302c63467b993b12609bff6895';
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

/** Count every time the offer is drawn on this page. */
async function countOffers(page: Page): Promise<() => Promise<number>> {
	await page.evaluate(() => {
		const w = window as unknown as { __offers: number };
		w.__offers = 0;
		let shown = false;
		new MutationObserver(() => {
			const now = document.querySelector('[data-testid="signthis-recovery-use"]') !== null;
			if (now && !shown) w.__offers += 1;
			shown = now;
		}).observe(document.body, { subtree: true, childList: true });
	});
	return () => page.evaluate(() => (window as unknown as { __offers: number }).__offers);
}

test('(a) blocked: the failure, the offer after the third spaced failure, a signature made in the wallet; (b) let through: SignThis again', async ({
	context,
	page
}) => {
	const step = stepper('a');
	const key = await freshKey();
	step(`account ${key.address}`);
	const net = await network(context);
	await seed(context, key);
	await openWallet(page);
	// The wallet's own authenticator: what recovery signs with.
	await authenticator(context, page, key);
	const offers = await countOffers(page);

	const first = 'Recovery: sign this in Vela';
	const started = Date.now();
	await personalSign(page, first, key.address);
	step('a site asked personal_sign; signthis.getvela.app refused at connect');

	const failed = page.getByTestId('signthis-door-failed');
	await expect(failed).toBeVisible({ timeout: 60_000 });
	await expect(failed).toContainText(en('componentsUi.signing.signthis.unreachable'));
	await expect(page.getByTestId('signthis-recovery-use')).toHaveCount(0);
	step(`the sheet says: ${JSON.stringify((await failed.innerText()).replace(/\s+/g, ' '))}`);
	for (const path of await shots(page, 'h-recovery-failure')) step(`screenshot ${path}`);

	// The door tries again by itself; the third spaced failure is the core's offer.
	const use = page.getByTestId('signthis-recovery-use');
	await expect(use).toBeVisible({ timeout: 90_000 });
	const offeredAfter = Date.now() - started;
	const tries = net.signthisTries.filter((t) => t.path === `/b/${H}/sign.html`);
	step(
		`offered after ${(offeredAfter / 1000).toFixed(1)} s, ${tries.length} tries of the page, ${(
			(tries[tries.length - 1].at - tries[0].at) /
			1000
		).toFixed(1)} s from first to last; other-host probes: ${net.probes}`
	);
	expect(tries.length).toBeGreaterThanOrEqual(3);
	for (let i = 1; i < tries.length; i++) {
		expect(tries[i].at - tries[i - 1].at).toBeGreaterThanOrEqual(10_000);
	}
	expect(net.probes).toBeGreaterThanOrEqual(3);
	await expect(failed).toContainText(en('componentsUi.signing.signthis.recoveryDown'));
	await expect(failed).toContainText(en('componentsUi.signing.signthis.recoveryWhat'));
	step(`the offer says: ${JSON.stringify((await failed.innerText()).replace(/\s+/g, ' '))}`);
	for (const path of await shots(page, 'h-recovery-offer')) step(`screenshot ${path}`);
	expect(await offers()).toBe(1);

	// The person takes it: the wallet's own full sheet, said as not SignThis.
	await use.click();
	const on = page.getByTestId('signing-recovery-on');
	await expect(on).toBeVisible({ timeout: 30_000 });
	await expect(on).toHaveText(en('componentsUi.signing.signthis.recoveryOn'));
	const confirm = page.getByTestId('signing-confirm');
	await expect(confirm).toBeVisible();
	await expect(confirm).not.toHaveText(en('componentsUi.signing.signthis.open'));
	const sheet = page.locator('[data-signing-top]').locator('xpath=ancestor::*[@role="dialog"][1]');
	const sheetText = (await sheet.innerText()).replace(/\s+/g, ' ');
	step(`the recovery sheet says: ${JSON.stringify(sheetText.slice(0, 400))}`);
	expect(sheetText).toContain(first);
	for (const path of await shots(page, 'h-recovery-sheet')) step(`screenshot ${path}`);

	let popups = 0;
	context.on('page', () => (popups += 1));
	await expect(confirm).toBeEnabled({ timeout: 30_000 });
	await confirm.click();
	step('confirmed on the recovery sheet');
	const out = await answered(page);
	step(`site's answer: ${JSON.stringify(out).slice(0, 200)}…`);
	expect(out.error).toBeNull();
	expect(typeof out.answer).toBe('string');
	// Signed by the wallet itself, on its own origin — not by SignThis.
	expect(String(out.answer)).toContain(hexOf(`"origin":"${WALLET}"`));
	expect(String(out.answer)).not.toContain(hexOf(`"origin":"${SIGNTHIS}"`));
	expect(out.asks).toBe(1);
	expect(popups).toBe(0);
	step('the wallet asked its own passkey once; no SignThis window was opened');

	// (b) SignThis answers again: the next request goes there — nothing kept it in recovery.
	const stepB = stepper('b');
	net.blocked = false;
	const second = 'Back on SignThis';
	await personalSign(page, second, key.address);
	const open = page.getByTestId('signing-confirm');
	await expect(open).toHaveText(en('componentsUi.signing.signthis.open'), { timeout: 60_000 });
	await expect(open).toBeEnabled({ timeout: 60_000 });
	await expect(page.getByTestId('signing-recovery-on')).toHaveCount(0);
	stepB('the short sheet again, its check passed: "Continue in SignThis"');
	const popupOpened = context.waitForEvent('page');
	await open.click();
	const popup = await popupOpened;
	await authenticator(context, popup, key);
	await popup.waitForLoadState('domcontentloaded');
	expect(popup.url()).toBe(`${SIGNTHIS}/b/${H}/sign.html#ch=post`);
	const sign = popup.getByRole('button', { name: 'Sign', exact: true });
	await expect(sign).toBeVisible({ timeout: 60_000 });
	await expect(popup.locator('body')).toContainText(second);
	const boxes = popup.getByRole('checkbox');
	for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
	const closed = popup.waitForEvent('close', { timeout: 60_000 });
	await sign.click();
	await closed;
	const back = await answered(page);
	stepB(`site's answer: ${JSON.stringify(back).slice(0, 200)}…`);
	expect(back.error).toBeNull();
	expect(String(back.answer)).toContain(hexOf(`"origin":"${SIGNTHIS}"`));
	// Still the one ask of (a): this signature was SignThis's.
	expect(back.asks).toBe(1);
	stepB('signed on SignThis; the wallet asked no passkey for it');
	step(`refused hosts (never reached): ${[...net.refused].sort().join(', ') || 'none'}`);
});

test('(c) one failure, then the page back: the offer never shows', async ({ context, page }) => {
	const step = stepper('c');
	const key = await freshKey();
	const net = await network(context);
	net.blockLeft = 1;
	await seed(context, key);
	await openWallet(page);
	const offers = await countOffers(page);
	await personalSign(page, 'One failure only', key.address);
	const failed = page.getByTestId('signthis-door-failed');
	await expect(failed).toBeVisible({ timeout: 60_000 });
	step(`the sheet says: ${JSON.stringify((await failed.innerText()).replace(/\s+/g, ' '))}`);
	// The door's own next try finds the page.
	const confirm = page.getByTestId('signing-confirm');
	await expect(confirm).toHaveText(en('componentsUi.signing.signthis.open'), { timeout: 60_000 });
	await expect(confirm).toBeEnabled({ timeout: 60_000 });
	step('the next try passed: "Continue in SignThis"');
	// And for well past three spaced tries' worth of time, no offer.
	await page.waitForTimeout(30_000);
	expect(await offers()).toBe(0);
	await expect(page.getByTestId('signthis-recovery-use')).toHaveCount(0);
	const tries = net.signthisTries.filter((t) => t.path === `/b/${H}/sign.html`);
	step(
		`tries of the page: ${tries.map((t) => (t.refused ? 'refused' : 'served')).join(', ')}; offers drawn: 0`
	);
});

test("(d) a blackhole: SignThis never answers while the wallet's own origin does — the offer, then a signature in the wallet", async ({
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
	await authenticator(context, page, key);
	const started = Date.now();
	await personalSign(page, 'Signed while SignThis drops packets', key.address);
	const failed = page.getByTestId('signthis-door-failed');
	await expect(failed).toBeVisible({ timeout: 60_000 });
	await expect(failed).toContainText(en('componentsUi.signing.signthis.slow'));
	step(
		`after ${((Date.now() - started) / 1000).toFixed(1)} s the sheet says: ${JSON.stringify((await failed.innerText()).replace(/\s+/g, ' '))}`
	);
	const use = page.getByTestId('signthis-recovery-use');
	await expect(use).toBeVisible({ timeout: 4 * 60_000 });
	const tries = net.signthisTries.filter((t) => t.path === `/b/${H}/sign.html`);
	step(
		`offered after ${((Date.now() - started) / 1000).toFixed(1)} s: ${tries.length} tries, none answered; gaps ${tries
			.slice(1)
			.map((t, i) => ((t.at - tries[i].at) / 1000).toFixed(1))
			.join(' s, ')} s; other-host probes answered: ${net.probes}`
	);
	expect(tries.length).toBeGreaterThanOrEqual(3);
	await expect(failed).toContainText(en('componentsUi.signing.signthis.recoveryDown'));
	for (const path of await shots(page, 'h-recovery-blackhole-offer')) step(`screenshot ${path}`);
	await use.click();
	await expect(page.getByTestId('signing-recovery-on')).toBeVisible({ timeout: 30_000 });
	const confirm = page.getByTestId('signing-confirm');
	await expect(confirm).toBeEnabled({ timeout: 30_000 });
	await confirm.click();
	step('confirmed; the deployment is tried once more (it runs out of time), then the wallet signs');
	const out = await answered(page);
	expect(out.error).toBeNull();
	expect(String(out.answer)).toContain(hexOf(`"origin":"${WALLET}"`));
	expect(out.asks).toBe(1);
	step(`signed by the wallet itself (origin ${WALLET}); wallet passkey asks: ${out.asks}`);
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
