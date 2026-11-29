/**
 * Spec 110 step 3, second half, live: the web wallet finds SignThis's Chrome
 * extension (S6) — by fetching its `sign.html` and letting the core rule on
 * the hash — offers it once for the account (D13), signs one message through
 * the extension's page, and refuses, in plain words, the answer of an
 * extension whose rpId setting is not `getvela.app`.
 *
 *   bun run dev --port 5173
 *   (SignThis repo) bun run build-extension.ts --outdir <dir>
 *   SIGNTHIS_EXTENSION=<dir>/extension bunx playwright test -c playwright.live.config.ts \
 *     e2e/live/signthis-extension-offer.live.ts
 *
 * The extension is SignThis's own build of d405c34 (id
 * `akjipodoldpmankbgdefhiljmfjeemhl`, `H = 3226f51e…`), copied as it is
 * except for one line of its manifest: `getvela.app`'s host permission is
 * granted at install (`host_permissions`) instead of asked on a click
 * (`optional_host_permissions`), because a headless browser cannot answer
 * Chrome's permission prompt. The three files of the page — what `H` is —
 * are not touched, and the id comes from the same public key.
 *
 * The browser reaches the dev server and nothing else (the extension's page
 * makes no request). The key and the account are fresh.
 */
import { createHash, webcrypto } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test';

const SHOTS = 'e2e/live/.shots/signthis';
const ID = 'akjipodoldpmankbgdefhiljmfjeemhl';
const EXTENSION = `chrome-extension://${ID}`;
const H = '3226f51ea3223bd6b89af56cb2e9061fdcaa4f302c63467b993b12609bff6895';
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 900 };
const BASE = process.env.VELA_LIVE_URL ?? 'http://localhost:5173';
const SOURCE = process.env.SIGNTHIS_EXTENSION ?? '';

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
	return (await loadShippedCore()).computeSafeAddress(raw.slice(1, 33), raw.slice(33, 65)).address;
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

/** SignThis's package, with getvela.app's host permission granted at install. */
function packageCopy(): string {
	const dir = mkdtempSync(join(tmpdir(), 'signthis-ext-'));
	cpSync(SOURCE, dir, { recursive: true });
	const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as Record<
		string,
		unknown
	>;
	manifest.host_permissions = ['https://getvela.app/*'];
	writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest));
	return dir;
}

async function fire(page: Page, message: string, address: string): Promise<void> {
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
				.then((r) => (w.__answer = r))
				.catch((e) => (w.__error = e));
		},
		['0x' + Buffer.from(message, 'utf8').toString('hex'), address] as const
	);
}

async function outcome(page: Page) {
	await page.waitForFunction(
		() => {
			const w = window as unknown as { __answer?: unknown; __error?: unknown };
			return w.__answer !== undefined || w.__error !== undefined;
		},
		null,
		{ timeout: 60_000 }
	);
	return page.evaluate(() => {
		const w = window as unknown as {
			__answer?: unknown;
			__error?: { code?: number; message?: string };
		};
		return {
			answer: w.__answer,
			error: w.__error ? { code: w.__error.code, message: w.__error.message } : null
		};
	});
}

async function authenticatorIn(
	context: BrowserContext,
	popup: Page,
	key: { pkcs8: Buffer; credentialId: Uint8Array }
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
			userHandle: Buffer.from('Ext Offer').toString('base64'),
			signCount: 0
		}
	});
}

test('(c) the SignThis extension: found, offered once, a signature through it, and its refusal under another rpId', async () => {
	test.skip(SOURCE === '', 'SIGNTHIS_EXTENSION is not set');
	const step = (l: string) => console.log(`[signthis extension offer] ${l}`);
	const dist = packageCopy();
	// The page is the pinned build, byte for byte: only the manifest differs.
	expect(
		createHash('sha256')
			.update(readFileSync(join(dist, 'sign.html')))
			.digest('hex')
	).toBe(H);
	const profileDir = mkdtempSync(join(tmpdir(), 'signthis-profile-'));
	const context = await chromium.launchPersistentContext(profileDir, {
		headless: false,
		baseURL: BASE,
		args: ['--headless=new', `--disable-extensions-except=${dist}`, `--load-extension=${dist}`]
	});
	try {
		const refused = new Set<string>();
		await context.route(/^https?:\/\//, (route) => {
			const url = new URL(route.request().url());
			if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return route.continue();
			refused.add(url.host);
			return route.abort('failed');
		});
		const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
			'sign',
			'verify'
		]);
		const raw = new Uint8Array(await webcrypto.subtle.exportKey('raw', pair.publicKey));
		const key = {
			pkcs8: Buffer.from(await webcrypto.subtle.exportKey('pkcs8', pair.privateKey)),
			credentialId: webcrypto.getRandomValues(new Uint8Array(16))
		};
		const address = await safeAddress(raw);
		step(`account ${address}`);
		await context.addInitScript(
			([pub, id, addr]) => {
				if (location.hostname !== 'localhost') return;
				(
					window as unknown as { __VELA_WEBAUTHN_PROXY_RPID__?: string }
				).__VELA_WEBAUTHN_PROXY_RPID__ = 'getvela.app';
				localStorage.setItem('vela.intro.seen', String(Date.now()));
				localStorage.setItem('vela.launch.played', String(Date.now()));
				localStorage.setItem('vela.dev.console', '1');
				if (localStorage.getItem('vela.accounts')) return;
				localStorage.setItem(
					'vela.accounts',
					JSON.stringify([
						{
							id,
							name: 'Ext Offer',
							address: addr,
							public_key_hex: pub,
							created_at_iso: '2026-11-28T00:00:00.000Z',
							keys: [
								{
									credential_id: id,
									public_key_hex: pub,
									name: 'Ext Offer',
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
			},
			[hex(raw), hex(key.credentialId), address] as const
		);

		const page = await context.newPage();
		await page.setViewportSize(PHONE);
		await page.goto('/en/wallet');
		await expect(page.getByText('Ext Offer').first()).toBeVisible({ timeout: 60_000 });

		// Found by its hash, and offered once.
		const offer = page.getByTestId('signthis-offer');
		await expect(offer).toBeVisible({ timeout: 60_000 });
		step(`offered: ${JSON.stringify(await offer.innerText())}`);
		for (const p of await shots(page, 'g-extension-offer')) step(`screenshot ${p}`);
		await page.getByTestId('signthis-offer-use').click();
		await expect(offer).toBeHidden();
		await expect
			.poll(
				() =>
					page.evaluate(
						() =>
							(
								JSON.parse(localStorage.getItem('vela.accounts') ?? '[]') as {
									signing_venue: unknown;
								}[]
							)[0]?.signing_venue
					),
				{ timeout: 30_000 }
			)
			.toEqual({ type: 'signthis', channel: 'extension' });
		step('the choice is remembered: venue SignThis { extension }');
		await page.reload();
		await expect(page.getByText('Ext Offer').first()).toBeVisible({ timeout: 60_000 });
		await page.waitForTimeout(3_000);
		await expect(offer).toBeHidden();
		step('not offered again after a reload');

		// One signature through the extension's page.
		await page.waitForFunction(
			() => (window as unknown as { vela?: { requester?: unknown } }).vela?.requester !== undefined,
			null,
			{ timeout: 60_000 }
		);
		await fire(page, 'Signed in the SignThis extension', address);
		const confirm = page.getByTestId('signing-confirm');
		await expect(confirm).toBeEnabled({ timeout: 60_000 });
		for (const p of await shots(page, 'g-extension-short-sheet')) step(`screenshot ${p}`);
		const opened = context.waitForEvent('page');
		await confirm.click();
		const popup = await opened;
		await authenticatorIn(context, popup, key);
		await popup.waitForLoadState('domcontentloaded');
		expect(popup.url()).toBe(`${EXTENSION}/sign.html#ch=post`);
		step(`the extension's page opened in the press: ${popup.url()}`);
		const sign = popup.getByRole('button', { name: 'Sign', exact: true });
		await expect(sign).toBeVisible({ timeout: 60_000 });
		mkdirSync(SHOTS, { recursive: true });
		await popup.screenshot({ path: `${SHOTS}/g-extension-slip.png` });
		step(
			`the extension shows: ${JSON.stringify((await popup.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 300))}`
		);
		const boxes = popup.getByRole('checkbox');
		for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
		await sign.click();
		const first = await outcome(page);
		step(`the site's answer: ${JSON.stringify(first).slice(0, 160)}…`);
		expect(first.error).toBeNull();
		expect(String(first.answer)).toContain(Buffer.from(`"origin":"${EXTENSION}"`).toString('hex'));
		step('accepted by the core from the extension’s origin');

		// The extension set to sign for another domain: refused, said plainly.
		const settings = await context.newPage();
		await settings.goto(`${EXTENSION}/sign.html`);
		await settings.evaluate(() =>
			(
				window as unknown as {
					chrome: { storage: { local: { set(v: Record<string, string>): Promise<void> } } };
				}
			).chrome.storage.local.set({ rpId: 'example.org' })
		);
		await settings.close();
		step("the extension's rpId set to example.org");
		await page.bringToFront();
		await fire(page, 'Refused under another rpId', address);
		await expect(confirm).toBeEnabled({ timeout: 60_000 });
		const again = context.waitForEvent('page');
		await confirm.click();
		const refusing = await again;
		await refusing.waitForLoadState('domcontentloaded').catch(() => {});
		const said = page.getByText(/signs for another domain/);
		await expect(said.first()).toBeVisible({ timeout: 60_000 });
		step(`the wallet says: ${JSON.stringify(await said.first().innerText())}`);
		for (const p of await shots(page, 'g-extension-wrong-rp')) step(`screenshot ${p}`);
		await page.getByRole('button', { name: 'Done' }).click();
		const second = await outcome(page);
		step(`the site's answer: ${JSON.stringify(second).slice(0, 200)}`);
		expect(second.answer).toBeUndefined();
		expect(second.error).not.toBeNull();
		// The choice, changed later in Settings: where this account signs.
		await page.goto('/en/settings');
		const row = page.getByText('SignThis extension').first();
		await expect(row).toBeVisible({ timeout: 60_000 });
		await row.click();
		await expect(page.getByText('SignThis web page').first()).toBeVisible({ timeout: 30_000 });
		for (const p of await shots(page, 'g-settings-signthis-venue')) step(`screenshot ${p}`);
		const webRow = page.getByRole('radio', { name: /SignThis web page/ });
		// The width changed under the screenshots: open the page again if it closed.
		if (!(await webRow.isVisible())) await page.getByText('SignThis extension').first().click();
		await webRow.click();
		await expect
			.poll(
				() =>
					page.evaluate(
						() =>
							(
								JSON.parse(localStorage.getItem('vela.accounts') ?? '[]') as {
									signing_venue: unknown;
								}[]
							)[0]?.signing_venue
					),
				{ timeout: 30_000 }
			)
			.toEqual({ type: 'signthis', channel: 'web' });
		step('changed back to the web page in Settings');
		step(`refused hosts (never reached): ${[...refused].sort().join(', ') || 'none'}`);
	} finally {
		await context.close();
		rmSync(dist, { recursive: true, force: true });
		rmSync(profileDir, { recursive: true, force: true });
	}
});
