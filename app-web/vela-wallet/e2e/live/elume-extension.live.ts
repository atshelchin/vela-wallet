/**
 * Spec 110 step 7, live, in Vela's Chrome extension (the same client,
 * packaged): a site's typed data in the extension's request window — the
 * offer to sign in to Elume, the sign-in on the REAL SignThis page, Elume's
 * explanation in the window while SignThis has the request — then the
 * extension's settings: the account's Elume row and Disconnect.
 *
 *   (the harness)  scratchpad/elume-vela-live/start.sh   → Elume on http://localhost:5199
 *   VITE_ELUME_SITE=http://localhost:5199 VELA_EXTENSION_DIST=<dir> … bun extension/build.mjs
 *   ELUME_EXTENSION_DIST=<dir> ELUME_SHOTS=<dir> bunx playwright test -c playwright.live.config.ts e2e/live/elume-extension.live.ts
 *
 * The browser reaches the extension, a local test site, the local Elume and
 * `signthis.getvela.app`, nothing else. The key and the account are fresh.
 */
import { webcrypto } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { extensionId, loadExtension, requestWindow } from '../extension-helpers';
import { en } from '../live-helpers';

const APP_ROOT = join(import.meta.dirname, '../..');
const ELUME = 'http://localhost:5199';
const SHOTS = process.env.ELUME_SHOTS ?? 'e2e/live/.shots/elume';
const DIST = process.env.ELUME_EXTENSION_DIST ?? '';
const SIGNTHIS = 'https://signthis.getvela.app';
const PORT = 8818;

test.setTimeout(10 * 60_000);
const hex = (b: ArrayBuffer | Uint8Array) => Buffer.from(new Uint8Array(b)).toString('hex');
const log = (line: string) => console.log(`[elume extension] ${line}`);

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

async function sign(
	context: BrowserContext,
	popup: Page,
	credentialId: Uint8Array,
	pkcs8: Buffer,
	expectText: string
): Promise<void> {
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
			userHandle: Buffer.from('Elume Ext').toString('base64'),
			signCount: 0
		}
	});
	await popup.waitForLoadState('domcontentloaded');
	const button = popup.getByRole('button', { name: 'Sign', exact: true });
	await expect(button).toBeVisible({ timeout: 60_000 });
	await expect(popup.locator('body')).toContainText(expectText);
	const boxes = popup.getByRole('checkbox');
	for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
	await button.click();
}

async function shot(page: Page, name: string): Promise<void> {
	mkdirSync(SHOTS, { recursive: true });
	await page.screenshot({ path: `${SHOTS}/${name}.png` });
	log(`screenshot ${SHOTS}/${name}.png`);
}

interface AskResult {
	ok: boolean;
	result?: unknown;
}

test('the Chrome extension: sign in to Elume, Elume’s words in the request window, Disconnect', async () => {
	test.skip(DIST === '', 'ELUME_EXTENSION_DIST names a build made with VITE_ELUME_SITE');
	const server = await serveSite();
	const context = await loadExtension({ dist: DIST, viewport: { width: 420, height: 860 } });
	const id = extensionId();
	try {
		const elume: string[] = [];
		const refused = new Set<string>();
		await context.route(/^https?:\/\//, (route) => {
			const url = new URL(route.request().url());
			if (url.origin === ELUME) {
				elume.push(`${route.request().method()} ${url.pathname}`);
				return route.continue();
			}
			if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return route.continue();
			if (url.origin === SIGNTHIS) return route.continue();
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
		log(`account ${address}`);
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
							name: 'Elume Ext',
							address: addr,
							public_key_hex: pub,
							created_at_iso: '2026-11-30T00:00:00.000Z',
							keys: [
								{
									credential_id: cid,
									public_key_hex: pub,
									name: 'Elume Ext',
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
		await expect(wallet.getByText('Elume Ext').first()).toBeVisible({ timeout: 60_000 });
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
		await expect.poll(() => connectWin.isClosed(), { timeout: 15_000 }).toBe(true);
		log('the site is connected');

		const doc = JSON.stringify({
			types: {
				EIP712Domain: [
					{ name: 'name', type: 'string' },
					{ name: 'chainId', type: 'uint256' }
				],
				Note: [{ name: 'text', type: 'string' }]
			},
			primaryType: 'Note',
			domain: { name: 'Elume Ext Test', chainId: 1 },
			message: { text: 'Explain me from the extension' }
		});
		const asked = site.evaluate(
			([a, d]) =>
				(window as unknown as { __ask(m: string, p?: unknown[]): Promise<AskResult> }).__ask(
					'eth_signTypedData_v4',
					[a, d]
				),
			[address, doc] as const
		);
		const win = await requestWindow(context);
		const confirm = win.getByTestId('signing-confirm');
		await expect(confirm).toBeEnabled({ timeout: 60_000 });
		const offer = win.getByTestId('elume-explain');
		await expect(offer).toHaveText(en('componentsUi.signing.elume.explain'), { timeout: 30_000 });
		expect(elume).toEqual([]);
		await shot(win, 'extension-form-offer-en');

		const signInOpened = context.waitForEvent('page');
		await offer.click();
		await sign(
			context,
			await signInOpened,
			credentialId,
			pkcs8,
			'Let this Vela Wallet use your Elume account.'
		);
		await expect(win.getByTestId('elume-note')).toBeVisible({ timeout: 60_000 });
		log(`signed in from the extension; Elume was asked: ${elume.join(', ')}`);
		const kept = await win.evaluate(() => localStorage.getItem('vela.elume.clients'));
		expect(kept).toContain('elume_ct_');

		const popupOpened = context.waitForEvent('page');
		await confirm.click({ delay: 2_500 });
		const popup = await popupOpened;
		await expect(win.getByTestId('elume-status')).toBeVisible({ timeout: 30_000 });
		await expect(win.getByTestId('elume-block').or(win.getByTestId('elume-link'))).toBeVisible({
			timeout: 120_000
		});
		log(
			`the request window's block: ${JSON.stringify((await win.getByTestId('elume-status').innerText()).replace(/\s+/g, ' '))}`
		);
		await shot(win, 'extension-status-explained-en');
		await sign(context, popup, credentialId, pkcs8, 'Explain me from the extension');
		const answer = (await asked) as AskResult;
		expect(answer.ok).toBe(true);
		log('the site got its signature');

		// The extension's settings: the account's Elume row, then Disconnect.
		// Service endpoints → Request explanations (spec 111 B18).
		await wallet.goto(`chrome-extension://${id}/en/settings.html?service=elume`);
		const row = wallet.getByTestId('settings-elume').locator('visible=true').first();
		await expect(row).toBeVisible({ timeout: 60_000 });
		await expect(
			wallet.getByTestId('settings-elume-summary').locator('visible=true').first()
		).toContainText('Plan: pro', { timeout: 30_000 });
		await row.scrollIntoViewIfNeeded();
		await shot(wallet, 'extension-settings-signed-in-en');
		await wallet.getByTestId('settings-elume-disconnect').locator('visible=true').first().click();
		await expect(
			wallet.getByTestId('settings-elume-summary').locator('visible=true').first()
		).toHaveText(en('componentsUi.signing.elume.settingsDisconnected'), { timeout: 30_000 });
		await shot(wallet, 'extension-settings-disconnected-en');
		const token = (JSON.parse(kept ?? '{}').clients?.[0]?.client_token ?? '') as string;
		const after = await fetch(`${ELUME}/api/v1/account`, {
			headers: { authorization: `Bearer ${token}` }
		});
		const body = await after.text();
		log(`the old token after Disconnect: ${after.status} ${body}`);
		expect(after.status).toBe(401);
		log(`Elume was asked, in order: ${elume.join(', ')}`);
		log(`refused hosts (never reached): ${[...refused].sort().join(', ') || 'none'}`);
	} finally {
		await context.close();
		server.closeAllConnections();
		await new Promise((resolve) => server.close(() => resolve(null)));
	}
});
