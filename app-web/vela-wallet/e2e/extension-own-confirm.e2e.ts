/**
 * Spec 111 B18 (owner, 2026-12-07): in Vela's Chrome extension, an account
 * may confirm in the extension's own screen — built-in confirm — and a wallet
 * may live under a domain of the person's own.
 *
 * - **Built-in confirm**: a `getvela.app` wallet the extension added signs a
 *   site's message in the extension's request window, with its passkey asked
 *   there for `getvela.app` (the extension's host permission lets it), never
 *   in SignThis.
 * - **A domain of one's own**: the wallet is added with its passkey under
 *   `example.com` — chosen before the first key, said plainly — found with
 *   the extension's own passkey call for that domain, filed under it, and
 *   then signs the same way, its passkey asked for `example.com`. This is
 *   Chromium's rule measured: an extension with host permission for a site
 *   (the manifest grants every site) may name that site's domain as the rpId.
 *
 * The passkeys are Chrome's virtual authenticator, added to each extension
 * page that asks; the chain is a stand-in with no code anywhere. Nothing
 * leaves the machine.
 */
import {
	createHash,
	generateKeyPairSync,
	randomBytes,
	randomUUID,
	type KeyObject
} from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { multiKeyAddress, rpcHostChains } from './core-facts';
import { CHAINS } from '../src/lib/services/chains';
import {
	confirmSigning,
	extensionBuilt,
	extensionId,
	loadExtension,
	noRequestWindow,
	requestWindow
} from './extension-helpers';
import { en } from './live-helpers';

const APP_ROOT = join(import.meta.dirname, '..');
const PORT = 8817;
const MESSAGE_HEX = '0x48656c6c6f2c2056656c61';

interface AskResult {
	ok: boolean;
	code?: number;
	message?: string;
	result?: unknown;
}

interface Passkey {
	id: Buffer;
	privateKey: KeyObject;
	xy: Uint8Array;
}

function passkey(): Passkey {
	const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
	const jwk = publicKey.export({ format: 'jwk' });
	const xy = new Uint8Array(64);
	xy.set(Buffer.from(jwk.x as string, 'base64url'), 0);
	xy.set(Buffer.from(jwk.y as string, 'base64url'), 32);
	return { id: randomBytes(16), privateKey, xy };
}

/** Chrome's virtual authenticator on `page`, holding `key` for `rpId`. */
async function authenticator(
	context: BrowserContext,
	page: Page,
	key: Passkey,
	rpId: string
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
	await cdp.send('WebAuthn.addCredential', {
		authenticatorId,
		credential: {
			credentialId: key.id.toString('base64'),
			isResidentCredential: true,
			rpId,
			privateKey: (key.privateKey.export({ type: 'pkcs8', format: 'der' }) as Buffer).toString(
				'base64'
			),
			userHandle: Buffer.from(`Own\0${randomUUID()}`).toString('base64'),
			signCount: 0
		}
	});
}

/** Every JSON-RPC call answered as a chain with no code and no registry record. */
async function emptyChain(context: BrowserContext): Promise<void> {
	const hosts = await rpcHostChains(CHAINS.map((c) => c.chainId));
	for (const c of CHAINS) {
		try {
			hosts.set(new URL(c.rpcURL).host, c.chainId);
		} catch {
			// Not a URL.
		}
	}
	await context.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, async (route) => {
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
		const groups = '0x' + word(0) + word(0x40) + word(0);
		const data = body.params?.[0]?.data ?? '';
		let chainId = 1;
		try {
			chainId = hosts.get(new URL(request.url()).host) ?? 1;
		} catch {
			// Not a URL.
		}
		const answers: Record<string, unknown> = {
			eth_chainId: `0x${chainId.toString(16)}`,
			eth_getCode: '0x',
			eth_call: data.startsWith('0xcc7aae8e') ? groups : zero,
			eth_getBalance: '0x0',
			eth_blockNumber: '0x1',
			eth_getLogs: []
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

function serveDApp(): Promise<Server> {
	const html = readFileSync(join(APP_ROOT, 'e2e/testdapp/index.html'));
	const server = createServer((_req, res) => {
		res.setHeader('content-type', 'text/html; charset=utf-8');
		res.end(html);
	});
	return new Promise((resolve) => server.listen(PORT, () => resolve(server)));
}

/**
 * Add the one-key wallet of `key` in the extension, its passkey under `own`
 * (`null`: `getvela.app`), and wait until the extension's background knows it.
 */
async function addWallet(context: BrowserContext, key: Passkey, own: string | null) {
	const id = extensionId();
	const address = await multiKeyAddress([key.xy]);
	const page = await context.newPage();
	await page.addInitScript(() => {
		localStorage.setItem('vela.intro.seen', String(Date.now()));
		localStorage.setItem('vela.launch.played', String(Date.now()));
	});
	await page.goto(`chrome-extension://${id}/en.html`);
	await authenticator(context, page, key, own ?? 'getvela.app');

	const doors = page.getByTestId('signin-doors');
	await expect(async () => {
		if (!(await doors.isVisible())) {
			await page.getByRole('button', { name: en('onboarding.welcome.alreadyHaveWallet') }).click();
		}
		await expect(doors).toBeVisible({ timeout: 1_000 });
	}).toPass({ timeout: 30_000 });

	if (own !== null) {
		// Before the first key: a domain of the person's own, said plainly.
		await page.getByTestId('own-domain-open').click();
		await page.getByTestId('own-domain-input').fill(own);
		await page.getByTestId('own-domain-save').click();
		await expect(page.getByTestId('own-domain-value')).toHaveText(own);
		await expect(page.getByTestId('own-domain')).toContainText(
			en('onboarding.create.ownDomainBody')
		);
	}

	await page.getByTestId('signin-add-wallet').click();
	await page.getByTestId('signin-address').getByRole('textbox').fill(address);
	await page.getByTestId('signin-address-continue').click();
	await page.getByTestId('signin-add-method').locator('.methods .method').first().click();
	await expect(page).toHaveURL(/\/en\/wallet\.html/, { timeout: 60_000 });

	const saved = await page.evaluate(() =>
		JSON.parse(localStorage.getItem('vela.accounts') ?? '[]')
	);
	expect(saved).toHaveLength(1);
	expect(saved[0].signing_domain).toBe(own ?? 'getvela.app');
	// A new wallet in the extension confirms in it (built-in confirm).
	expect(saved[0].signing_venue).toEqual({ type: 'in_vela' });

	await page.waitForFunction(
		() =>
			(
				window as unknown as { chrome: { storage: { local: { get(k: string): Promise<object> } } } }
			).chrome.storage.local
				.get('vela.ext.cache')
				.then((all: Record<string, unknown>) => all['vela.ext.cache'] !== undefined),
		null,
		{ timeout: 30_000 }
	);
	return address;
}

/**
 * A `getvela.app` wallet already on this extension, confirming in it — as a
 * wallet created through SignThis is filed (its passkeys are `getvela.app`'s,
 * created on SignThis), then set to "Confirm in Vela".
 */
async function seedWallet(context: BrowserContext, key: Passkey): Promise<void> {
	const id = extensionId();
	const page = await context.newPage();
	await page.addInitScript(
		({ credential, publicKey }) => {
			localStorage.setItem('vela.intro.seen', String(Date.now()));
			if (localStorage.getItem('vela.accounts') !== null) return;
			localStorage.setItem(
				'vela.accounts',
				JSON.stringify([
					{
						id: credential,
						name: 'Built-in Wallet',
						address: '0x0000000000000000000000000000000000000000',
						public_key_hex: publicKey,
						created_at_iso: '2026-12-07T00:00:00.000Z',
						keys: [],
						activated: true,
						signing_domain: 'getvela.app',
						signing_venue: { type: 'in_vela' }
					}
				])
			);
			localStorage.setItem('vela.activeAccountIndex', '0');
		},
		{ credential: key.id.toString('hex'), publicKey: '04' + Buffer.from(key.xy).toString('hex') }
	);
	await page.goto(`chrome-extension://${id}/en/wallet.html`);
	await expect(page.getByText('Built-in Wallet').first()).toBeVisible({ timeout: 60_000 });
	await page.waitForFunction(
		() =>
			(
				window as unknown as { chrome: { storage: { local: { get(k: string): Promise<object> } } } }
			).chrome.storage.local
				.get('vela.ext.cache')
				.then((all: Record<string, unknown>) => all['vela.ext.cache'] !== undefined),
		null,
		{ timeout: 30_000 }
	);
}

test.describe('the extension: built-in confirm, and a domain of one’s own (spec 111 B18)', () => {
	test.skip(!extensionBuilt(), 'extension/dist is missing — run `bun run build:extension`');
	test.setTimeout(180_000);

	let server: Server;
	test.beforeAll(async () => {
		server = await serveDApp();
	});
	test.afterAll(async () => {
		server.closeAllConnections();
		await new Promise((resolve) => server.close(() => resolve(null)));
	});

	for (const own of [null, 'example.com'] as const) {
		const rpId = own ?? 'getvela.app';
		test(`a wallet under ${rpId} signs a site's message in the extension, its passkey asked for ${rpId}`, async () => {
			const context = await loadExtension();
			await emptyChain(context);
			// VELA-ACCOUNT-001 A.9 / principle 4.5: the passkey's domain is gone.
			// Every request to it and to any host under it fails as an unresolved
			// name, so nothing below can depend on the domain being served.
			const domain = new RegExp(`^https?://([a-z0-9-]+\\.)*${rpId.replace('.', '\\.')}(?=[:/]|$)`);
			let toDomain = 0;
			await context.route(domain, (route) => {
				toDomain++;
				return route.abort('namenotresolved');
			});
			const key = passkey();
			let address: string;
			if (own === null) {
				await seedWallet(context, key);
				address = await multiKeyAddress([key.xy]);
			} else {
				address = await addWallet(context, key, own);
			}

			const site = await context.newPage();
			await site.goto(`http://localhost:${PORT}/`);
			const accounts = site.evaluate(() =>
				window.__ask('eth_requestAccounts')
			) as Promise<AskResult>;
			const connect = await requestWindow(context);
			await connect.getByRole('button', { name: 'Connect' }).click();
			expect(((await accounts).result as string[])[0]?.toLowerCase()).toBe(address.toLowerCase());
			await noRequestWindow(context);

			const asked = site.evaluate(
				([message, who]) => window.__ask('personal_sign', [message, who]),
				[MESSAGE_HEX, address] as const
			) as Promise<AskResult>;
			const win = await requestWindow(context);
			await authenticator(context, win, key, rpId);
			await expect(win.getByText('Hello, Vela')).toBeVisible({ timeout: 30_000 });
			// Built-in confirm: no SignThis window opens for it.
			await confirmSigning(win);
			const answer = await asked;
			expect(answer.code, answer.message).toBeUndefined();
			expect(String(answer.result)).toMatch(/^0x[0-9a-f]{130,}$/i);
			// The signature is the passkey's for `rpId` (authenticatorData starts
			// with SHA-256(rpId)), made while the domain answered nothing.
			const rpIdHash = createHash('sha256').update(rpId).digest('hex');
			expect(String(answer.result).toLowerCase()).toContain(rpIdHash);
			console.log(`${rpId}: ${toDomain} request(s) to the domain, every one unanswered`);
			expect(context.pages().some((page) => page.url().includes('signthis'))).toBe(false);
			await context.close();
		});
	}
});
