/**
 * Spec 110 D3, live, in Vela's Chrome extension (stage 3 follow-up):
 * `signthis.getvela.app` refused at connect; the request window's door fails,
 * tries again by itself, and after the third spaced failure — the extension's
 * "other host" being the networks it already reads (`eth_blockNumber` through
 * its RPC pool, stood in for here and counted) — the core offers recovery. The
 * person takes it: the wallet's own full sheet, and the extension's OWN page
 * calls `navigator.credentials` for `getvela.app` (its host permission). Then
 * SignThis is let through, and the next request goes there.
 *
 * Based on `signthis-extension.live.ts` (Vela's Chrome extension — the same client, packaged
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
import {
	extensionBuilt,
	extensionId,
	loadExtension,
	noRequestWindow,
	requestWindow
} from '../extension-helpers';
import { en } from '../live-helpers';

const APP_ROOT = join(import.meta.dirname, '../..');
const SHOTS = 'e2e/live/.shots/signthis';
const H = '3226f51ea3223bd6b89af56cb2e9061fdcaa4f302c63467b993b12609bff6895';
const SIGNTHIS = 'https://signthis.getvela.app';
const PORT = 8818;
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

const EXT_SHOTS = SHOTS;

test('the Chrome extension: blocked SignThis → the offer → a signature in the extension’s own page; then SignThis again', async () => {
	test.skip(!extensionBuilt(), 'extension/dist is missing — run `bun run build:extension`');
	const step = (line: string) => console.log(`[extension recovery] ${line}`);
	const server = await serveSite();
	const context = await loadExtension();
	const id = extensionId();
	const EXT_ORIGIN_HEX = Buffer.from(`"origin":"chrome-extension://${id}"`).toString('hex');
	step(`extension loaded from extension/dist, id ${id}`);
	try {
		const net = {
			blocked: true,
			tries: [] as { at: number; refused: boolean }[],
			rpc: [] as { at: number; host: string; method: string; from: string }[],
			refused: new Set<string>()
		};
		await context.route(/^https?:\/\//, async (route) => {
			const request = route.request();
			const url = new URL(request.url());
			if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return route.continue();
			if (url.origin === SIGNTHIS) {
				if (url.pathname === `/b/${H}/sign.html`)
					net.tries.push({ at: Date.now(), refused: net.blocked });
				if (net.blocked) return route.abort('connectionrefused');
				return route.continue();
			}
			// The networks the wallet already reads: any JSON-RPC POST is answered
			// as a node would for a block number, and every other method refused
			// as a node that cannot — enough for the probe, counted with where
			// it came from.
			if (request.method() === 'POST') {
				type Call = { id?: number; method?: string };
				const body = ((): Call | Call[] | null => {
					try {
						return request.postDataJSON() as Call | Call[] | null;
					} catch {
						return null;
					}
				})();
				const calls = Array.isArray(body) ? body : body ? [body] : [];
				if (calls.length > 0 && calls.every((c) => typeof c?.method === 'string')) {
					const from = request.frame()?.url() ?? '';
					for (const c of calls)
						net.rpc.push({ at: Date.now(), host: url.host, method: c.method!, from });
					const one = (c: { id?: number; method?: string }) =>
						c.method === 'eth_blockNumber'
							? { jsonrpc: '2.0', id: c.id ?? 1, result: '0x10' }
							: c.method === 'eth_chainId'
								? { jsonrpc: '2.0', id: c.id ?? 1, result: '0x1' }
								: { jsonrpc: '2.0', id: c.id ?? 1, error: { code: -32601, message: 'not here' } };
					return route.fulfill({
						contentType: 'application/json',
						headers: { 'access-control-allow-origin': '*' },
						body: JSON.stringify(Array.isArray(body) ? calls.map(one) : one(calls[0]))
					});
				}
			}
			net.refused.add(url.host);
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
		const credential = {
			credentialId: Buffer.from(credentialId).toString('base64'),
			isResidentCredential: true,
			rpId: 'getvela.app',
			privateKey: pkcs8.toString('base64'),
			userHandle: Buffer.from('Recovery Ext').toString('base64'),
			signCount: 0
		};
		const authenticator = async (target: import('@playwright/test').Page) => {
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
			await cdp.send('WebAuthn.addCredential', { authenticatorId, credential });
		};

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
							name: 'Recovery Ext',
							address: addr,
							public_key_hex: pub,
							created_at_iso: '2026-11-28T00:00:00.000Z',
							keys: [
								{
									credential_id: cid,
									public_key_hex: pub,
									name: 'Recovery Ext',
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
		await expect(wallet.getByText('Recovery Ext').first()).toBeVisible({ timeout: 60_000 });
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
		step('the site is connected');

		const ask = (message: string) =>
			site.evaluate(
				([m, a]) =>
					(window as unknown as { __ask(m: string, p?: unknown[]): Promise<AskResult> }).__ask(
						'personal_sign',
						[m, a]
					),
				['0x' + Buffer.from(message, 'utf8').toString('hex'), address] as const
			);
		const first = 'Signed in the extension while SignThis is down';
		const rpcBefore = net.rpc.length;
		const started = Date.now();
		const asked = ask(first);
		const win = await requestWindow(context);
		await authenticator(win);
		const failed = win.getByTestId('signthis-door-failed');
		await expect(failed).toBeVisible({ timeout: 60_000 });
		mkdirSync(EXT_SHOTS, { recursive: true });
		await win.screenshot({ path: `${EXT_SHOTS}/l-extension-recovery-failure.png` });
		const use = win.getByTestId('signthis-recovery-use');
		await expect(use).toBeVisible({ timeout: 2 * 60_000 });
		const probes = net.rpc
			.slice(rpcBefore)
			.filter(
				(r) => r.method === 'eth_blockNumber' && r.from.startsWith(`chrome-extension://${id}`)
			);
		step(
			`offered after ${((Date.now() - started) / 1000).toFixed(1)} s; tries of the page: ${net.tries.length}, gaps ${net.tries
				.slice(1)
				.map((t, i) => ((t.at - net.tries[i].at) / 1000).toFixed(1))
				.join(' s, ')} s`
		);
		step(
			`eth_blockNumber from the extension's pages meanwhile: ${probes.length}, by host: ${JSON.stringify(probes.reduce<Record<string, number>>((n, p) => ({ ...n, [p.host]: (n[p.host] ?? 0) + 1 }), {}))}; at ${probes.map((p) => ((p.at - started) / 1000).toFixed(1)).join(', ')} s`
		);
		await win.screenshot({ path: `${EXT_SHOTS}/l-extension-recovery-offer.png` });
		await use.click();
		await expect(win.getByTestId('signing-recovery-on')).toBeVisible({ timeout: 30_000 });
		await win.screenshot({ path: `${EXT_SHOTS}/l-extension-recovery-sheet.png` });
		const confirm = win.getByTestId('signing-confirm');
		await expect(confirm).toBeEnabled({ timeout: 30_000 });
		let windows = 0;
		context.on('page', (p) => {
			if (p.url().startsWith(SIGNTHIS)) windows += 1;
		});
		await confirm.click();
		const answer = (await asked) as AskResult;
		step(`the site's answer: ${JSON.stringify(answer).slice(0, 160)}…`);
		expect(answer.ok).toBe(true);
		expect(String(answer.result)).toContain(EXT_ORIGIN_HEX);
		expect(windows).toBe(0);
		step(
			`signed by the extension's own page (origin chrome-extension://${id}); no SignThis window`
		);

		// SignThis back: the next request goes there (in a new window).
		await noRequestWindow(context);
		net.blocked = false;
		const second = 'Back on SignThis from the extension';
		const asked2 = ask(second);
		const win2 = await requestWindow(context);
		const open = win2.getByTestId('signing-confirm');
		await expect(open).toHaveText(en('componentsUi.signing.signthis.open'), { timeout: 60_000 });
		await expect(open).toBeEnabled({ timeout: 60_000 });
		const popupOpened = context.waitForEvent('page');
		await open.click();
		const popup = await popupOpened;
		await authenticator(popup);
		await popup.waitForLoadState('domcontentloaded');
		expect(popup.url()).toBe(`${SIGNTHIS}/b/${H}/sign.html#ch=post`);
		const sign = popup.getByRole('button', { name: 'Sign', exact: true });
		await expect(sign).toBeVisible({ timeout: 60_000 });
		const boxes = popup.getByRole('checkbox');
		for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
		await sign.click();
		const answer2 = (await asked2) as AskResult;
		expect(answer2.ok).toBe(true);
		expect(String(answer2.result)).toContain(ORIGIN_HEX);
		step('SignThis answered again: the next request was signed there');
		step(`refused hosts: ${[...net.refused].sort().join(', ') || 'none'}`);
	} finally {
		await context.close();
		server.closeAllConnections();
		await new Promise((resolve) => server.close(() => resolve(null)));
	}
});
