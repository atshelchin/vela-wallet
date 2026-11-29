/**
 * Spec 110 D14, D15, live, in Vela's Chrome extension (`extension/dist`,
 * `bun run build:extension`):
 *
 * (a) `signthis.getvela.app` refused at connect: the request window's door
 *     fails and says what failed; after the rule (three spaced failures, the
 *     extension's "other host" being the networks it already reads, stood in
 *     for here and counted) one line and a button lead to the setting — its
 *     rpId field, `getvela.app` by default. Turned on: the full sheet, the
 *     extension's OWN page calls `navigator.credentials` for `getvela.app`.
 *     SignThis let through: "SignThis is back" while the mode is on, still
 *     signed in the extension; turned off, the next request on SignThis.
 * (b) A domain that does not resolve (`vela-recovery-e2e.example`): an
 *     account whose passkey is under it, recovery set to it in Settings —
 *     a signature from the full sheet, for that rpId.
 * (c) A fresh profile, recovery for that domain, SignThis blocked: a new
 *     account's passkey and its proof made in the extension for it (the
 *     screen says the key works only in the extension or an app), then a
 *     signature with it.
 * (d) Another fresh profile, recovery for that domain: "I already have a
 *     wallet" finds the account made in (c) — the extension's own discovery
 *     call for that rpId, then the key index by public key.
 *
 *   bun run build:extension
 *   bunx playwright test -c playwright.live.config.ts e2e/live/signthis-extension-recovery.live.ts
 *
 * The browser reaches the extension, a local test site and
 * `signthis.getvela.app`, nothing else; the key index is stood in for in
 * memory. Keys and accounts are fresh.
 */
import { webcrypto } from 'node:crypto';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expect, test, type BrowserContext, type Page, type Route } from '@playwright/test';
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

test.setTimeout(6 * 60_000);
test.describe.configure({ mode: 'serial' });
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

const RP = 'vela-recovery-e2e.example';
const INDEX_HOST = 'index.signthis-live.test';
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 900 };

/** The key index, in memory: what this run registered, and nothing else. */
const registered: {
	rpId: string;
	metadata?: string;
	groupPublicKey: string;
	members: { publicKey: string; attestation?: string; credentialId?: string }[];
}[] = [];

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
		const strip = (h: string) => h.replace(/^0x/, '').toLowerCase();
		const key = url.searchParams.get('publicKey');
		const unit = url.searchParams.get('unitId');
		if (key !== null) {
			const ids = registered.flatMap((u, i) =>
				u.members.some((m) => strip(m.publicKey) === strip(key)) ? [i + 1] : []
			);
			return json({
				entry: ids.length > 0 ? { publicKey: key } : null,
				groups: { total: ids.length, unitIds: ids }
			});
		}
		const found = unit === null ? undefined : registered[Number(unit) - 1];
		if (found === undefined) return json({ error: 'not found' }, 404);
		return json({
			unit: {
				rpId: found.rpId,
				metadata: found.metadata ?? '0x',
				groupPublicKey: found.groupPublicKey
			},
			members: {
				total: found.members.length,
				items: found.members.map((m) => ({ ...m, attestation: m.attestation ?? '0x' }))
			}
		});
	}
	return json({ error: `not stood in for: ${url.pathname}` }, 404);
}

/**
 * The network: the local site; SignThis refused at connect while
 * `net.blocked`; the stand-in index; the networks the wallet reads answered
 * as a node would for a block number (the probe), counted; nothing else.
 */
async function network(context: BrowserContext) {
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
		if (url.host === INDEX_HOST) return answerIndex(route);
		if (url.origin === SIGNTHIS) {
			if (url.pathname === `/b/${H}/sign.html`)
				net.tries.push({ at: Date.now(), refused: net.blocked });
			if (net.blocked) return route.abort('connectionrefused');
			return route.continue();
		}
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
				const one = (c: Call) =>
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
	return net;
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

type Credential = {
	credentialId: string;
	isResidentCredential: boolean;
	rpId: string;
	privateKey: string;
	userHandle?: string;
	signCount: number;
};

const credentialOf = (key: Key, rpId: string, name: string): Credential => ({
	credentialId: Buffer.from(key.credentialId).toString('base64'),
	isResidentCredential: true,
	rpId,
	privateKey: key.pkcs8.toString('base64'),
	userHandle: Buffer.from(name).toString('base64'),
	signCount: 0
});

/** A virtual authenticator in `target`, holding `credentials`. */
async function authenticator(
	context: BrowserContext,
	target: Page,
	credentials: Credential[] = []
) {
	const cdp = await context.newCDPSession(target);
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
	for (const credential of credentials)
		await cdp.send('WebAuthn.addCredential', { authenticatorId, credential });
	return { cdp, authenticatorId };
}

/** Intro seen, the stand-in index as the profile's own; `account` seeded when given. */
async function profile(
	page: Page,
	account?: { key: Key; name: string; domain: string; venue: unknown }
): Promise<void> {
	await page.addInitScript(
		([indexHost, seeded]) => {
			localStorage.setItem('vela.intro.seen', String(Date.now()));
			localStorage.setItem('vela.launch.played', String(Date.now()));
			const endpoints = JSON.parse(localStorage.getItem('vela.serviceEndpoints') ?? '{}');
			if (endpoints.passkeyIndexURL === undefined) {
				endpoints.passkeyIndexURL = `https://${indexHost}`;
				localStorage.setItem('vela.serviceEndpoints', JSON.stringify(endpoints));
			}
			if (seeded === null || localStorage.getItem('vela.accounts')) return;
			const [pub, cid, addr, name, domain, venue] = seeded;
			localStorage.setItem(
				'vela.accounts',
				JSON.stringify([
					{
						id: cid,
						name,
						address: addr,
						public_key_hex: pub,
						created_at_iso: '2026-11-28T00:00:00.000Z',
						keys: [{ credential_id: cid, public_key_hex: pub, name, transports: 'internal' }],
						sign_in_key: { credential_id: cid, method: 'platform', transports: 'internal' },
						signing_domain: domain,
						signing_venue: JSON.parse(venue)
					}
				])
			);
			localStorage.setItem('vela.activeAccountIndex', '0');
		},
		[
			INDEX_HOST,
			account
				? ([
						hex(account.key.raw),
						hex(account.key.credentialId),
						account.key.address,
						account.name,
						account.domain,
						JSON.stringify(account.venue)
					] as const)
				: null
		] as const
	);
}

/** The wallet page open, its cache written (what the request window reads). */
async function openWallet(wallet: Page, id: string, name: string) {
	await wallet.goto(`chrome-extension://${id}/en/wallet.html`);
	await expect(wallet.getByText(name).first()).toBeVisible({ timeout: 60_000 });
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
}

/** The local site, connected to `address`; its `personal_sign` asker. */
async function connectSite(context: BrowserContext, address: string) {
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
	return (message: string) =>
		site.evaluate(
			([m, a]) =>
				(window as unknown as { __ask(m: string, p?: unknown[]): Promise<AskResult> }).__ask(
					'personal_sign',
					[m, a]
				),
			['0x' + Buffer.from(message, 'utf8').toString('hex'), address] as const
		);
}

/** Both widths of `page`. */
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
	return paths;
}

/** The rpId of an assertion's authenticator data, as the hash it carries. */
const rpHash = (rpId: string) => createHash('sha256').update(rpId).digest('hex');

async function withSite<T>(fn: (server: Server) => Promise<T>): Promise<T> {
	const server = await serveSite();
	try {
		return await fn(server);
	} finally {
		server.closeAllConnections();
		await new Promise((resolve) => server.close(() => resolve(null)));
	}
}

test('(a) blocked: the failure, after the rule the reminder, the setting (its rpId field) turned on, a signature in the extension; "SignThis is back"; turned off, SignThis again', async () => {
	test.skip(!extensionBuilt(), 'extension/dist is missing — run `bun run build:extension`');
	const step = (line: string) => console.log(`[extension recovery a] ${line}`);
	await withSite(async () => {
		const context = await loadExtension();
		const id = extensionId();
		const EXT_ORIGIN_HEX = Buffer.from(`"origin":"chrome-extension://${id}"`).toString('hex');
		step(`extension loaded from extension/dist, id ${id}`);
		try {
			const net = await network(context);
			const key = await freshKey();
			step(`account ${key.address}`);
			const credential = credentialOf(key, 'getvela.app', 'Recovery Ext');
			const wallet = await context.newPage();
			await profile(wallet, {
				key,
				name: 'Recovery Ext',
				domain: 'getvela.app',
				venue: { type: 'in_vela' }
			});
			await openWallet(wallet, id, 'Recovery Ext');
			const ask = await connectSite(context, key.address);
			step('the site is connected');

			const rpcBefore = net.rpc.length;
			const started = Date.now();
			const asked = ask('Signed in the extension while SignThis is down');
			const win = await requestWindow(context);
			await authenticator(context, win, [credential]);
			const failed = win.getByTestId('signthis-door-failed');
			await expect(failed).toBeVisible({ timeout: 60_000 });
			await expect(win.getByTestId('signthis-recovery-reminder')).toHaveCount(0);
			mkdirSync(SHOTS, { recursive: true });
			await win.screenshot({ path: `${SHOTS}/l-extension-recovery-failure.png` });
			const open = win.getByTestId('signthis-recovery-open');
			await expect(open).toBeVisible({ timeout: 2 * 60_000 });
			const probes = net.rpc
				.slice(rpcBefore)
				.filter(
					(r) => r.method === 'eth_blockNumber' && r.from.startsWith(`chrome-extension://${id}`)
				);
			step(
				`reminder after ${((Date.now() - started) / 1000).toFixed(1)} s; tries ${net.tries.length}, gaps ${net.tries
					.slice(1)
					.map((t, i) => ((t.at - net.tries[i].at) / 1000).toFixed(1))
					.join(' s, ')} s; eth_blockNumber probes from the extension: ${probes.length}`
			);
			await win.waitForTimeout(800);
			await win.screenshot({ path: `${SHOTS}/l-extension-recovery-reminder.png` });
			await open.click();
			const field = win.getByTestId('recovery-mode-rp');
			await expect(field).toHaveValue('getvela.app');
			await expect(win.getByTestId('recovery-mode-web-only')).toHaveCount(0);
			await win.waitForTimeout(800);
			await win.screenshot({ path: `${SHOTS}/l-extension-recovery-setting-rp.png` });
			step(`the setting's screen, its rpId field: ${await field.inputValue()}`);
			await win.getByTestId('recovery-mode-on').click();
			await expect(win.getByTestId('signing-recovery-on')).toBeVisible({ timeout: 30_000 });
			await expect(win.getByTestId('recovery-mode-mark')).toBeVisible();
			await win.waitForTimeout(800);
			await win.screenshot({ path: `${SHOTS}/l-extension-recovery-sheet.png` });
			let windows = 0;
			context.on('page', (p) => {
				if (p.url().startsWith(SIGNTHIS)) windows += 1;
			});
			const confirm = win.getByTestId('signing-confirm');
			await expect(confirm).toBeEnabled({ timeout: 30_000 });
			await confirm.click();
			const answer = (await asked) as AskResult;
			expect(answer.ok).toBe(true);
			expect(String(answer.result)).toContain(EXT_ORIGIN_HEX);
			expect(windows).toBe(0);
			step(
				`signed by the extension's own page (origin chrome-extension://${id}); no SignThis window`
			);

			// SignThis back: the mode stays on and says so; still in the extension.
			await noRequestWindow(context);
			net.blocked = false;
			const asked2 = ask('Still in recovery mode, in the extension');
			const win2 = await requestWindow(context);
			await authenticator(context, win2, [credential]);
			await expect(win2.getByTestId('signing-recovery-on')).toBeVisible({ timeout: 60_000 });
			await expect(win2.getByTestId('signing-recovery-back')).toBeVisible({ timeout: 60_000 });
			await win2.waitForTimeout(800);
			await win2.screenshot({ path: `${SHOTS}/l-extension-recovery-back.png` });
			await win2.getByTestId('signing-confirm').click();
			const answer2 = (await asked2) as AskResult;
			expect(answer2.ok).toBe(true);
			expect(String(answer2.result)).toContain(EXT_ORIGIN_HEX);
			step('"SignThis is back" on the sheet; still signed in the extension while the mode is on');
			// Turned off, from the wallet page's mark: nothing asked.
			await noRequestWindow(context);
			await wallet.bringToFront();
			await wallet.getByTestId('recovery-mode-mark').click();
			await wallet.getByTestId('recovery-mode-off').click();
			await expect(wallet.getByTestId('recovery-mode-mark')).toHaveCount(0);
			step('turned off from the wallet page');
			const asked3 = ask('Back on SignThis from the extension');
			const win3 = await requestWindow(context);
			const openPage = win3.getByTestId('signing-confirm');
			await expect(openPage).toHaveText(en('componentsUi.signing.signthis.open'), {
				timeout: 60_000
			});
			await expect(openPage).toBeEnabled({ timeout: 60_000 });
			const popupOpened = context.waitForEvent('page');
			await openPage.click();
			const popup = await popupOpened;
			await authenticator(context, popup, [credential]);
			await popup.waitForLoadState('domcontentloaded');
			expect(popup.url()).toBe(`${SIGNTHIS}/b/${H}/sign.html#ch=post`);
			const sign = popup.getByRole('button', { name: 'Sign', exact: true });
			await expect(sign).toBeVisible({ timeout: 60_000 });
			const boxes = popup.getByRole('checkbox');
			for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
			await sign.click();
			const answer3 = (await asked3) as AskResult;
			expect(answer3.ok).toBe(true);
			expect(String(answer3.result)).toContain(ORIGIN_HEX);
			step('the next request was signed on SignThis');
			step(`refused hosts: ${[...net.refused].sort().join(', ') || 'none'}`);
		} finally {
			await context.close();
		}
	});
});

test(`(b) recovery for a domain that does not resolve (${RP}): an account under it signs from the full sheet`, async () => {
	test.skip(!extensionBuilt(), 'extension/dist is missing — run `bun run build:extension`');
	const step = (line: string) => console.log(`[extension recovery b] ${line}`);
	await withSite(async () => {
		const context = await loadExtension();
		const id = extensionId();
		try {
			const net = await network(context);
			const key = await freshKey();
			const wallet = await context.newPage();
			await profile(wallet, {
				key,
				name: 'Gone Domain',
				domain: RP,
				venue: { type: 'page', url: `https://${RP}/` }
			});
			await openWallet(wallet, id, 'Gone Domain');
			// Settings → Recovery mode → the rpId typed → Turn on.
			await wallet.goto(`chrome-extension://${id}/en/settings.html`);
			const row = wallet
				.getByRole('button', { name: new RegExp(en('componentsUi.signing.signthis.modeTitle')) })
				.first();
			await expect(row).toBeVisible({ timeout: 60_000 });
			await row.click();
			const field = wallet.getByTestId('recovery-mode-rp');
			await field.fill('https://Bad Domain/');
			await wallet.getByTestId('recovery-mode-on').click();
			await expect(
				wallet.getByText(en('componentsUi.signing.signthis.modeRpInvalid'))
			).toBeVisible();
			step('a malformed rpId is refused on the screen; the mode stays off');
			await expect(wallet.getByTestId('recovery-mode-mark')).toHaveCount(0);
			await field.fill(RP);
			for (const p of await shots(wallet, 'l-extension-recovery-setting-custom'))
				step(`screenshot ${p}`);
			await wallet.getByTestId('recovery-mode-on').click();
			await expect(wallet.getByTestId('recovery-mode-mark')).toContainText(RP);
			step(`turned on for ${RP}`);
			await openWallet(wallet, id, 'Gone Domain');
			const ask = await connectSite(context, key.address);
			const asked = ask(`Signed for ${RP}, which does not resolve`);
			const win = await requestWindow(context);
			await authenticator(context, win, [credentialOf(key, RP, 'Gone Domain')]);
			await expect(win.getByTestId('signing-recovery-on')).toBeVisible({ timeout: 60_000 });
			await win.waitForTimeout(800);
			await win.screenshot({ path: `${SHOTS}/l-extension-recovery-custom-sheet.png` });
			await win.getByTestId('signing-confirm').click();
			const answer = (await asked) as AskResult;
			step(`the site's answer: ${JSON.stringify(answer).slice(0, 120)}…`);
			expect(answer.ok).toBe(true);
			// The authenticator data carries the hash of the custom rpId.
			expect(String(answer.result).toLowerCase()).toContain(rpHash(RP));
			step(`signed in the extension for ${RP} (its rpId hash in the answer)`);
			step(`refused hosts: ${[...net.refused].sort().join(', ') || 'none'}`);
		} finally {
			await context.close();
		}
	});
});

/** The credential made in (c), carried to (d) (a synced passkey). */
let carried: Credential | null = null;
let carriedAddress = '';

test(`(c) a fresh profile, recovery for ${RP}, SignThis blocked: a new account's passkey made in the extension for it, then a signature`, async () => {
	test.skip(!extensionBuilt(), 'extension/dist is missing — run `bun run build:extension`');
	const step = (line: string) => console.log(`[extension recovery c] ${line}`);
	await withSite(async () => {
		const context = await loadExtension();
		const id = extensionId();
		try {
			const net = await network(context);
			const wallet = await context.newPage();
			await profile(wallet);
			await wallet.setViewportSize(PHONE);
			await wallet.goto(`chrome-extension://${id}/en.html`);
			await expect(async () => {
				await wallet.getByRole('button', { name: 'I already have a wallet' }).click();
				await expect(wallet.getByTestId('welcome-recovery-mode')).toBeVisible({ timeout: 3_000 });
			}).toPass({ timeout: 90_000 });
			await wallet.getByTestId('welcome-recovery-mode').click();
			await wallet.getByTestId('recovery-mode-rp').fill(RP);
			await wallet.getByTestId('recovery-mode-on').click();
			await expect(wallet.getByTestId('recovery-mode-mark')).toContainText(RP);
			step(`recovery mode turned on for ${RP} from the welcome screen`);
			await wallet.goto(`chrome-extension://${id}/en/create.html`);
			const { cdp, authenticatorId } = await authenticator(context, wallet);
			await wallet.getByRole('textbox').first().fill('Made for a gone domain');
			const boxes = wallet.getByRole('checkbox');
			for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check({ force: true });
			await wallet.getByRole('button', { name: 'Continue', exact: true }).click();
			const outside = wallet.getByTestId('create-keys-only-outside');
			await expect(outside).toContainText(RP);
			step(`the screen says: ${JSON.stringify(await outside.innerText())}`);
			await wallet.getByRole('button', { name: /^This device/ }).click();
			const createButton = wallet.getByRole('button', { name: 'Create Wallet', exact: true });
			await expect(createButton).toBeEnabled({ timeout: 90_000 });
			for (const p of await shots(wallet, 'l-extension-recovery-create-custom'))
				step(`screenshot ${p}`);
			await wallet.setViewportSize(PHONE);
			const made = (await cdp.send('WebAuthn.getCredentials', { authenticatorId })) as {
				credentials: Credential[];
			};
			expect(made.credentials).toHaveLength(1);
			expect(made.credentials[0].rpId).toBe(RP);
			carried = made.credentials[0];
			step(`the key made by the extension's own page for ${made.credentials[0].rpId}`);
			await createButton.click();
			const enter = wallet.getByRole('button', { name: 'Enter Wallet' });
			await expect(enter).toBeVisible({ timeout: 120_000 });
			carriedAddress = (await wallet
				.getByText(/^0x[0-9a-fA-F]{40}$/)
				.first()
				.textContent())!.trim();
			expect(registered.at(-1)?.rpId).toBe(RP);
			step(
				`account ${carriedAddress}; filed in the stand-in index under ${registered.at(-1)?.rpId}`
			);
			await enter.click();
			await wallet.waitForURL(/wallet/);
			const stored = await wallet.evaluate(() =>
				JSON.parse(localStorage.getItem('vela.accounts') ?? '[]')
			);
			expect(stored[0]?.signing_domain).toBe(RP);
			step(
				`stored: signing_domain ${stored[0]?.signing_domain}, venue ${JSON.stringify(stored[0]?.signing_venue)}`
			);
			await openWallet(wallet, id, 'Made for a gone domain');
			const ask = await connectSite(context, carriedAddress);
			const asked = ask('Signed with a key made for a gone domain');
			const win = await requestWindow(context);
			await authenticator(context, win, [carried]);
			await expect(win.getByTestId('signing-recovery-on')).toBeVisible({ timeout: 60_000 });
			await win.getByTestId('signing-confirm').click();
			const answer = (await asked) as AskResult;
			expect(answer.ok).toBe(true);
			expect(String(answer.result).toLowerCase()).toContain(rpHash(RP));
			step(`signed in the extension for ${RP}; SignThis tries: ${net.tries.length} (all refused)`);
		} finally {
			await context.close();
		}
	});
});

test(`(d) another fresh profile, recovery for ${RP}: the account made in (c) is found`, async () => {
	test.skip(!extensionBuilt(), 'extension/dist is missing — run `bun run build:extension`');
	test.skip(carried === null, 'needs (c)');
	const step = (line: string) => console.log(`[extension recovery d] ${line}`);
	const context = await loadExtension();
	const id = extensionId();
	try {
		const net = await network(context);
		const wallet = await context.newPage();
		await profile(wallet);
		await wallet.setViewportSize(PHONE);
		await wallet.goto(`chrome-extension://${id}/en.html`);
		await authenticator(context, wallet, [carried!]);
		await expect(async () => {
			await wallet.getByRole('button', { name: 'I already have a wallet' }).click();
			await expect(wallet.getByTestId('welcome-recovery-mode')).toBeVisible({ timeout: 3_000 });
		}).toPass({ timeout: 90_000 });
		await wallet.getByTestId('welcome-recovery-mode').click();
		await wallet.getByTestId('recovery-mode-rp').fill(RP);
		await wallet.getByTestId('recovery-mode-on').click();
		await expect(wallet.getByTestId('recovery-mode-mark')).toContainText(RP);
		await wallet.getByRole('button', { name: /^This device/ }).click();
		await wallet.waitForURL(/wallet/, { timeout: 120_000 });
		const stored = await wallet.evaluate(() =>
			JSON.parse(localStorage.getItem('vela.accounts') ?? '[]')
		);
		expect(stored[0]?.address).toBe(carriedAddress);
		expect(stored[0]?.signing_domain).toBe(RP);
		step(
			`found ${stored[0]?.address} with the extension's own discovery call for ${RP}; saved under ${stored[0]?.signing_domain}, venue ${JSON.stringify(stored[0]?.signing_venue)}`
		);
		step(
			`SignThis tries: ${net.tries.length}; refused hosts: ${[...net.refused].sort().join(', ') || 'none'}`
		);
	} finally {
		await context.close();
	}
});
