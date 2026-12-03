/**
 * Spec 110 step 3, live: Vela's Chrome extension — the same client, packaged
 * (`extension/dist`, `bun run build:extension`) — signs a site's
 * `personal_sign` through the REAL SignThis page at
 * `https://signthis.getvela.app/b/<H>/sign.html`: the request window's short
 * sheet, its button opening the page in the same press from the
 * extension's own page, the passkey in the SignThis window's virtual
 * authenticator, and the answer accepted by the core and handed to the site.
 *
 *   bun run build:extension
 *   bunx playwright test -c playwright.live.config.ts e2e/live/signthis-extension.live.ts
 *
 * The browser reaches the extension, a local test site and
 * `signthis.getvela.app`, nothing else. The key and the account are fresh.
 */
import { webcrypto } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { extensionBuilt, extensionId, loadExtension, requestWindow } from '../extension-helpers';
import { en } from '../live-helpers';

const APP_ROOT = join(import.meta.dirname, '../..');
const SHOTS = 'e2e/live/.shots/signthis';
const H = '624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f';
const SIGNTHIS = 'https://signthis.getvela.app';
const PORT = 8817;
const ORIGIN_HEX = Buffer.from('"origin":"https://signthis.getvela.app"').toString('hex');

test.setTimeout(5 * 60_000);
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

function serveSite(): Promise<Server> {
	const html = readFileSync(join(APP_ROOT, 'e2e/testdapp/index.html'));
	const server = createServer((_req, res) => {
		res.setHeader('content-type', 'text/html; charset=utf-8');
		res.end(html);
	});
	return new Promise((resolve) => server.listen(PORT, () => resolve(server)));
}

interface AskResult {
	ok: boolean;
	code?: number;
	message?: string;
	result?: unknown;
}

test('the Chrome extension: a site’s personal_sign signed on the real SignThis page', async () => {
	test.skip(!extensionBuilt(), 'extension/dist is missing — run `bun run build:extension`');
	const step = (line: string) => console.log(`[signthis extension] ${line}`);
	const server = await serveSite();
	const context = await loadExtension();
	const id = extensionId();
	step(`extension loaded from extension/dist, id ${id}`);
	try {
		const refused = new Set<string>();
		const reached = new Set<string>();
		await context.route(/^https?:\/\//, (route) => {
			const url = new URL(route.request().url());
			if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return route.continue();
			if (url.origin === SIGNTHIS) {
				reached.add(`${route.request().method()} ${url.pathname}`);
				return route.continue();
			}
			refused.add(url.host);
			return route.abort('failed');
		});

		const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
			'sign',
			'verify'
		]);
		const raw = new Uint8Array(await webcrypto.subtle.exportKey('raw', pair.publicKey));
		const pkcs8 = Buffer.from(await webcrypto.subtle.exportKey('pkcs8', pair.privateKey));
		const credentialId = webcrypto.getRandomValues(new Uint8Array(16));
		const address = await safeAddress(raw);
		step(`account ${address}`);

		// The account, as an older build stored it (Vela's own sheet), in the
		// extension's own storage.
		const wallet = await context.newPage();
		await wallet.addInitScript(
			([pub, cid, addr]) => {
				localStorage.setItem('vela.intro.seen', String(Date.now()));
				localStorage.setItem('vela.launch.played', String(Date.now()));
				if (localStorage.getItem('vela.accounts')) return;
				localStorage.setItem(
					'vela.accounts',
					JSON.stringify([
						{
							id: cid,
							name: 'SignThis Ext',
							address: addr,
							public_key_hex: pub,
							created_at_iso: '2026-11-28T00:00:00.000Z',
							keys: [
								{
									credential_id: cid,
									public_key_hex: pub,
									name: 'SignThis Ext',
									transports: 'internal'
								}
							],
							sign_in_key: { credential_id: cid, method: 'platform', transports: 'internal' },
							signing_domain: 'getvela.app',
							signing_venue: { type: 'in_vela' }
						}
					])
				);
				localStorage.setItem('vela.activeAccountIndex', '0');
			},
			[hex(raw), hex(credentialId), address] as const
		);
		await wallet.goto(`chrome-extension://${id}/en/wallet.html`);
		await expect(wallet.getByText('SignThis Ext').first()).toBeVisible({ timeout: 60_000 });
		await wallet.waitForFunction(
			() =>
				(
					window as unknown as {
						chrome: { storage: { local: { get(k: string): Promise<Record<string, unknown>> } } };
					}
				).chrome.storage.local
					.get('vela.ext.cache')
					.then((all) => all['vela.ext.cache'] !== undefined),
			null,
			{ timeout: 30_000 }
		);
		step('account seeded in the extension');

		const site = await context.newPage();
		await site.goto(`http://localhost:${PORT}/`);
		const connected = site.evaluate(() =>
			(window as unknown as { __ask(m: string, p?: unknown[]): Promise<AskResult> }).__ask(
				'eth_requestAccounts'
			)
		);
		const connectWin = await requestWindow(context);
		await connectWin.getByRole('button', { name: 'Connect' }).click();
		expect((await connected).result).toEqual([address]);
		step('the site is connected');
		await expect.poll(() => connectWin.isClosed(), { timeout: 15_000 }).toBe(true);

		const message = 'Hello from the Vela extension and SignThis';
		const asked = site.evaluate(
			([m, a]) =>
				(window as unknown as { __ask(m: string, p?: unknown[]): Promise<AskResult> }).__ask(
					'personal_sign',
					[m, a]
				),
			['0x' + Buffer.from(message, 'utf8').toString('hex'), address] as const
		);
		const win = await requestWindow(context);
		const confirm = win.getByTestId('signing-confirm');
		await expect(confirm).toHaveText(en('componentsUi.signing.signthis.open'), { timeout: 60_000 });
		await expect(confirm).toBeEnabled({ timeout: 30_000 });
		expect([...reached]).toContain(`GET /b/${H}/sign.html`);
		mkdirSync(SHOTS, { recursive: true });
		await win.screenshot({ path: `${SHOTS}/e-extension-short-sheet.png` });
		step(
			`short sheet in the request window: ${JSON.stringify((await win.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 200))}`
		);

		const popupOpened = context.waitForEvent('page');
		await confirm.click();
		const popup = await popupOpened;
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
				credentialId: Buffer.from(credentialId).toString('base64'),
				isResidentCredential: true,
				rpId: 'getvela.app',
				privateKey: pkcs8.toString('base64'),
				userHandle: Buffer.from('SignThis Ext').toString('base64'),
				signCount: 0
			}
		});
		await popup.waitForLoadState('domcontentloaded');
		expect(popup.url()).toBe(`${SIGNTHIS}/b/${H}/sign.html#ch=post`);
		step(`SignThis opened from the extension's page at ${popup.url()}`);
		const sign = popup.getByRole('button', { name: 'Sign', exact: true });
		await expect(sign).toBeVisible({ timeout: 60_000 });
		await expect(popup.locator('body')).toContainText(message);
		await popup.screenshot({ path: `${SHOTS}/e-extension-signthis-slip.png` });
		step(
			`SignThis shows: ${JSON.stringify((await popup.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 400))}`
		);
		const boxes = popup.getByRole('checkbox');
		for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
		await sign.click();
		step('Sign pressed on SignThis');

		const answer = (await asked) as AskResult;
		step(`the site's answer: ${JSON.stringify(answer).slice(0, 200)}…`);
		expect(answer.ok).toBe(true);
		expect(String(answer.result)).toContain(ORIGIN_HEX);
		step('accepted by the core and handed to the site; its client data is from SignThis');
		step(`refused hosts (never reached): ${[...refused].sort().join(', ') || 'none'}`);
		step(`signthis.getvela.app requests: ${[...reached].join(', ')}`);
	} finally {
		await context.close();
		server.closeAllConnections();
		await new Promise((resolve) => server.close(() => resolve(null)));
	}
});
