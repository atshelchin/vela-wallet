/**
 * Spec 111 B18 (owner, 2026-12-07): where a signature is confirmed.
 *
 * - **The web wallet confirms only in SignThis.** A site's send reaches the
 *   sheet; the person confirms, and the window that opens is the SignThis
 *   endpoint's pinned release — never a passkey prompt on the wallet's own
 *   page (its code is served fresh on every load).
 * - **Every endpoint is verified**: its `sign.html` is fetched and hashed,
 *   and only a pinned release is opened. A modified deployment is refused,
 *   with the reason, and never opened.
 * - **Settings → Service endpoints → Signing**: several endpoints, one the
 *   default, each with its check, and whether it can sign for this wallet
 *   (its host must be under the wallet's domain).
 * - **A stored trusted-page account** (the retired `sign.getvela.app`
 *   venue) is a SignThis account now: on its own domain, it signs once a
 *   SignThis there is added, and the summary says so until then.
 *
 * Nothing leaves the machine: SignThis is the release's own `sign.html`,
 * vendored byte for byte (`fixtures/signthis/<H>/sign.html`, its SHA-256 is
 * its name), served at the addresses a check asks; chain and relay are
 * stubbed. The wallet's passkeys are pinned to `getvela.app` with the seam a
 * developer uses (`__VELA_WEBAUTHN_PROXY_RPID__`), so `localhost` takes the
 * route the released wallet takes.
 */
import { createServer, type Server } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { CHAINS } from '../src/lib/services/chains';
import { en, seedSignedIn } from './live-helpers';
import {
	abiWord,
	aggregate3CallCount,
	denyOffOrigin,
	encodeAggregate3Result,
	happyRelay,
	holdPress,
	seedNetworkOverrides,
	stubJsonRpc,
	stubRelay
} from './stub-chain';

test.setTimeout(180_000);

/** The release the web launches (`signthis::pins::WEB_LAUNCH`). */
const H = '0f236eeb85f3507c5dff25cd312777e00c394f98bcefb49eb483b8c1a5165cc6';
const SIGN_HTML = readFileSync(join(import.meta.dirname, 'fixtures', 'signthis', H, 'sign.html'));
/** The same page with one byte more: not a release. */
const MODIFIED = Buffer.concat([SIGN_HTML, Buffer.from(' ')]);
const OFFICIAL = 'https://signthis.getvela.app';
/** Spec 114 (C1): the rpId of every new Vela passkey. */
const NEW_RP = 'signthis.getvela.app';

const EXAMPLES = join(import.meta.dirname, '..', '..', '..', 'docs', 'vela-connect', 'examples');
let DAPP = '';
const STUB = 'https://stub-rpc.test/rpc';
const RELAY = /vela-relay(-cf)?\.getvela\.app/;
const ETH = 1_000_000_000_000_000_000n;
const PRICE_8DP = 3000n * 100_000_000n;

function serveExamples(): Promise<Server> {
	const files: Record<string, [string, string]> = {
		'/': ['index.html', 'text/html; charset=utf-8'],
		'/index.html': ['index.html', 'text/html; charset=utf-8'],
		'/vela-connect.js': ['vela-connect.js', 'text/javascript; charset=utf-8']
	};
	const server = createServer((req, res) => {
		const file = files[new URL(req.url ?? '/', 'http://localhost').pathname];
		if (!file) {
			res.statusCode = 404;
			res.end('not found');
			return;
		}
		res.setHeader('content-type', file[1]);
		res.end(readFileSync(join(EXAMPLES, file[0])));
	});
	return new Promise((resolve) =>
		server.listen(0, () => {
			DAPP = `http://localhost:${(server.address() as { port: number }).port}`;
			resolve(server);
		})
	);
}

/**
 * SignThis deployments, by origin: what each serves at a release's address
 * (`<origin>/b/<H>/sign.html`). Registered after `denyOffOrigin`, so these
 * win; everything else off the machine stays refused.
 */
async function serveSignThis(
	target: BrowserContext | Page,
	deployments: Record<string, Buffer>
): Promise<void> {
	for (const [origin, body] of Object.entries(deployments)) {
		await target.route(`${origin}/b/**`, (route) => {
			const url = new URL(route.request().url());
			if (url.pathname === `/b/${H}/sign.html`) {
				return route.fulfill({ status: 200, contentType: 'text/html', body });
			}
			return route.fulfill({ status: 404, body: 'not found' });
		});
	}
}

/** A deployed Safe on Ethereum holding 3 ETH at $3,000. */
async function stubChain(context: BrowserContext): Promise<void> {
	await denyOffOrigin(context);
	await stubJsonRpc(context, /stub-rpc\.test\/rpc\/(\d+)/, (method, params, url) => {
		const chainId = Number(/\/rpc\/(\d+)/.exec(url)?.[1]);
		if (method === 'eth_chainId') return '0x' + chainId.toString(16);
		if (method === 'eth_blockNumber') return '0x10';
		if (method === 'eth_getCode') return '0x6080';
		if (method === 'eth_getTransactionCount') return '0x0';
		if (method === 'eth_gasPrice') return '0x3b9aca00';
		if (method === 'eth_maxPriorityFeePerGas') return '0x3b9aca00';
		if (method === 'eth_getBlockByNumber') return { baseFeePerGas: '0x3b9aca00' };
		if (method === 'eth_call') {
			const call = params[0] as { data?: string } | undefined;
			const n = call?.data ? aggregate3CallCount(call.data) : 0;
			const balance = chainId === 1 ? ETH * 3n : 0n;
			const data =
				'0x' + abiWord(balance) + abiWord(PRICE_8DP) + abiWord(0) + abiWord(0) + abiWord(0);
			if (n === 0) return '0x' + abiWord(0);
			return encodeAggregate3Result(Array.from({ length: n }, () => ({ success: true, data })));
		}
		if (method === 'eth_getLogs') return [];
		return undefined;
	});
	await stubRelay(
		context,
		RELAY,
		happyRelay('0x' + '5e'.repeat(32), '0x' + '7a'.repeat(32), () => 'pending')
	);
}

/**
 * Every document of the context: the wallet's passkeys pinned to
 * `getvela.app` (the released wallet's relying party), and every passkey call
 * a page makes counted — the web wallet must make none.
 */
async function pinAndCount(context: BrowserContext): Promise<void> {
	await context.addInitScript(() => {
		const w = window as unknown as {
			__VELA_WEBAUTHN_PROXY_RPID__?: string;
			__passkeyCalls?: number;
		};
		w.__VELA_WEBAUTHN_PROXY_RPID__ = 'getvela.app';
		w.__passkeyCalls = 0;
		const credentials = navigator.credentials;
		if (credentials) {
			const get = credentials.get.bind(credentials);
			const create = credentials.create.bind(credentials);
			credentials.get = (options) => {
				w.__passkeyCalls = (w.__passkeyCalls ?? 0) + 1;
				return get(options);
			};
			credentials.create = (options) => {
				w.__passkeyCalls = (w.__passkeyCalls ?? 0) + 1;
				return create(options);
			};
		}
	});
}

/** A `signthis.getvela.app` wallet (spec 114: every new one), signed in, its networks on the stub. */
async function enterWallet(context: BrowserContext): Promise<Page> {
	const wallet = await context.newPage();
	await seedSignedIn(wallet, undefined, { activated: true, signingDomain: NEW_RP });
	await wallet.goto('/en/wallet');
	await seedNetworkOverrides(
		wallet,
		CHAINS.map((c) => ({ chainId: c.chainId, rpcURL: `${STUB}/${c.chainId}` }))
	);
	await wallet.reload();
	await expect(wallet.getByText(/^\$9[.,]000$/)).toBeVisible({ timeout: 30_000 });
	return wallet;
}

/** The site connected, and its send's sheet up in the wallet's window. */
async function sendFromSite(context: BrowserContext, baseURL: string): Promise<Page> {
	const site = await context.newPage();
	await site.goto(`${DAPP}/?wallet=${encodeURIComponent(baseURL)}`);
	const opened = context.waitForEvent('page', { timeout: 15_000 });
	await site.click('#connect');
	const popup = await opened;
	await popup.waitForLoadState();
	await popup.getByRole('button', { name: 'Connect', exact: true }).click({ timeout: 60_000 });
	await expect(popup.getByTestId('connect-window')).toHaveAttribute('data-stage', 'idle', {
		timeout: 30_000
	});
	await site.click('#send');
	return popup;
}

test.describe('SignThis endpoints (spec 111 B18)', () => {
	let server: Server;
	test.beforeAll(async () => {
		server = await serveExamples();
	});
	test.afterAll(async () => {
		server.closeAllConnections();
		await new Promise((resolve) => server.close(() => resolve(null)));
	});

	test('web: a send is confirmed in SignThis — its pinned release opens, and no passkey is asked here', async ({
		browser,
		baseURL
	}) => {
		const context = await browser.newContext({ viewport: { width: 420, height: 800 } });
		await pinAndCount(context);
		await stubChain(context);
		await serveSignThis(context, { [OFFICIAL]: SIGN_HTML });
		await enterWallet(context);
		const popup = await sendFromSite(context, baseURL!);

		const confirm = popup.getByTestId('signing-confirm');
		await confirm.waitFor({ state: 'visible', timeout: 60_000 });
		const signThis = context.waitForEvent('page', {
			predicate: (page) => page.url().startsWith(OFFICIAL),
			timeout: 60_000
		});
		await holdPress(confirm);
		const opened = await signThis;
		// The release the check hashed, at its own address — on the endpoint.
		expect(new URL(opened.url()).origin).toBe(OFFICIAL);
		expect(new URL(opened.url()).pathname).toBe(`/b/${H}/sign.html`);
		// The wallet's own page asked no passkey: SignThis is where it is asked.
		expect(
			await popup.evaluate(() => (window as unknown as { __passkeyCalls: number }).__passkeyCalls)
		).toBe(0);
		await context.close();
	});

	test('web: a modified SignThis is refused with the reason, and never opened', async ({
		browser,
		baseURL
	}) => {
		const context = await browser.newContext({ viewport: { width: 420, height: 800 } });
		await pinAndCount(context);
		await stubChain(context);
		await serveSignThis(context, { [OFFICIAL]: MODIFIED });
		const opened: string[] = [];
		context.on('page', (page) => opened.push(page.url()));
		await enterWallet(context);
		const popup = await sendFromSite(context, baseURL!);

		const confirm = popup.getByTestId('signing-confirm');
		await confirm.waitFor({ state: 'visible', timeout: 60_000 });
		await holdPress(confirm).catch(() => {});
		const refused = popup.getByTestId('signthis-door-failed');
		await expect(refused).toBeVisible({ timeout: 60_000 });
		await expect(refused).toContainText(en('componentsUi.signing.signthis.notAccepted'));
		// Never opened: no window went to the deployment.
		await popup.waitForTimeout(1_000);
		expect(context.pages().some((page) => page.url().startsWith(OFFICIAL))).toBe(false);
		expect(opened.some((url) => url.startsWith(OFFICIAL))).toBe(false);
		await context.close();
	});

	test('settings: several endpoints, one the default — each verified, each saying whether it can sign for this wallet', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await denyOffOrigin(page);
		await serveSignThis(page, {
			[OFFICIAL]: SIGN_HTML,
			'https://signthis.example.com': SIGN_HTML,
			'https://signthis.modified.example': MODIFIED
		});
		await seedSignedIn(page, undefined, { signingDomain: NEW_RP });
		await page.goto('/en/settings');
		await page
			.locator('nav.settings-nav')
			.getByRole('button', { name: en('settings.advanced.endpointsTitle') })
			.click();

		// The summary: one calm line per service, nothing to type into.
		const signingRow = page.locator('[data-testid="service-row"][data-service="signing"]');
		await expect(signingRow).toContainText('SignThis · signthis.getvela.app');
		await expect(page.locator('main input')).toHaveCount(0);
		await signingRow.click();

		// Vela's own: official, the default, verified.
		const official = page.locator(`[data-testid="signthis-endpoint"][data-origin="${OFFICIAL}"]`);
		await expect(official).toContainText(en('settings.signthis.official'));
		await expect(official.getByTestId('signthis-default')).toBeVisible();
		await expect(official.getByTestId('signthis-endpoint-mark')).toHaveText(
			en('settings.signthis.verifiedMark')
		);

		// Add one of the person's own: the field opens only when asked.
		await expect(page.getByTestId('signthis-endpoint-input')).toHaveCount(0);
		await page.getByTestId('signthis-endpoint-open').click();
		await page.getByTestId('signthis-endpoint-input').fill('https://signthis.example.com');
		await page.getByTestId('signthis-endpoint-add').click();
		const own = page.locator(
			'[data-testid="signthis-endpoint"][data-origin="https://signthis.example.com"]'
		);
		await expect(own.getByTestId('signthis-endpoint-mark')).toHaveText(
			en('settings.signthis.verifiedMark')
		);
		// Verified, and still it cannot sign for a signthis.getvela.app wallet: an
		// endpoint serves only the rpId that is its host name (SIGNTHIS-PROTOCOL-002).
		await own.getByRole('button').first().click();
		await expect(own.getByTestId('signthis-endpoint-compat')).toHaveAttribute(
			'data-compatible',
			'false'
		);
		await expect(own.getByTestId('signthis-endpoint-compat')).toContainText('getvela.app');
		// Made the default: the badge moves, and this wallet still signs on the
		// one that can sign for it.
		await own.getByTestId('signthis-endpoint-default').click();
		await expect(own.getByTestId('signthis-default')).toBeVisible();
		await expect(official.getByTestId('signthis-default')).toHaveCount(0);

		// A modified deployment: refused by its check, said, never opened.
		await page.getByTestId('signthis-endpoint-open').click();
		await page.getByTestId('signthis-endpoint-input').fill('https://signthis.modified.example');
		await page.getByTestId('signthis-endpoint-add').click();
		const modified = page.locator(
			'[data-testid="signthis-endpoint"][data-origin="https://signthis.modified.example"]'
		);
		await expect(modified.getByTestId('signthis-endpoint-mark')).toHaveText(
			en('settings.signthis.notReleaseMark')
		);
		await modified.getByRole('button').first().click();
		await expect(modified.getByTestId('signthis-endpoint-status')).toHaveText(
			en('settings.signthis.notRelease')
		);

		// Back on the summary: still SignThis on Vela's own, no warning.
		await page.getByTestId('service-back').click();
		await expect(signingRow).toContainText('SignThis · signthis.getvela.app');
		await expect(signingRow.getByTestId('service-row-dot')).toHaveCount(0);

		// Vela's own cannot be removed; the person's own can.
		await signingRow.click();
		await official.getByRole('button').first().click();
		await expect(official.getByTestId('signthis-endpoint-remove')).toHaveCount(0);
		await modified.getByRole('button').first().click();
		await modified.getByTestId('signthis-endpoint-remove').click();
		await expect(modified).toHaveCount(0);
	});

	test('a stored trusted-page account on its own domain: SignThis, once one can sign for it', async ({
		page
	}) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await denyOffOrigin(page);
		await serveSignThis(page, { [OFFICIAL]: SIGN_HTML, 'https://signthis.example.com': SIGN_HTML });
		// The record as the retired trusted page left it (spec 102): venue
		// `page`, its passkeys under the person's own domain.
		await page.addInitScript(() => {
			localStorage.setItem('vela.intro.seen', String(Date.now()));
			if (localStorage.getItem('vela.accounts') !== null) return;
			localStorage.setItem(
				'vela.accounts',
				JSON.stringify([
					{
						id: 'own-domain-credential',
						name: 'Own Domain Wallet',
						address: '0x14fb1f4e2b9c7a5d8e3f6a1b4c7d9e2f5a8b1d1e',
						public_key_hex: '04' + 'cd'.repeat(64),
						created_at_iso: '2026-01-01T00:00:00.000Z',
						keys: [],
						// An endpoint serves the rpId that is its host name (SIGNTHIS-PROTOCOL-002).
						signing_domain: 'signthis.example.com',
						signing_venue: { type: 'page' }
					}
				])
			);
			localStorage.setItem('vela.activeAccountIndex', '0');
			// What the trusted page left behind: retired, removed on start.
			localStorage.setItem('vela.signingPages', '["https://sign.example.com"]');
		});
		await page.goto('/en/settings');
		await expect(page.getByText('Own Domain Wallet').first()).toBeVisible({ timeout: 30_000 });
		await page.getByRole('button', { name: 'Advanced' }).click();
		await page.getByText(en('settings.advanced.endpointsTitle'), { exact: true }).first().click();

		// No SignThis here can sign for signthis.example.com: the summary says so, quietly.
		const signingRow = page.locator('[data-testid="service-row"][data-service="signing"]');
		const dot = signingRow.getByTestId('service-row-dot');
		await expect(dot).toHaveAttribute(
			'aria-label',
			en('settings.signthis.noEndpoint').replaceAll('{{domain}}', 'signthis.example.com')
		);
		await signingRow.click();
		await expect(page.getByTestId('signthis-no-endpoint')).toBeVisible();

		// A SignThis on that domain is added — verified, able, in use.
		await page.getByTestId('signthis-endpoint-open').click();
		await page.getByTestId('signthis-endpoint-input').fill('https://signthis.example.com');
		await page.getByTestId('signthis-endpoint-add').click();
		const own = page.locator(
			'[data-testid="signthis-endpoint"][data-origin="https://signthis.example.com"]'
		);
		await expect(own.getByTestId('signthis-endpoint-mark')).toHaveText(
			en('settings.signthis.verifiedMark')
		);
		await own.getByRole('button').first().click();
		await expect(own.getByTestId('signthis-endpoint-compat')).toHaveText(
			en('settings.signthis.inUse')
		);
		await expect(page.getByTestId('signthis-no-endpoint')).toHaveCount(0);

		// Back: the summary names it, and the warning is gone.
		await page.locator('header button.back').first().click();
		await expect(signingRow).toContainText('SignThis · signthis.example.com');
		await expect(dot).toHaveCount(0);
		// The retired trusted page's list is gone from the device.
		expect(await page.evaluate(() => localStorage.getItem('vela.signingPages'))).toBeNull();
	});

	test('spec 114 C4: a legacy getvela.app wallet has no web endpoint — the summary says where it signs', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await denyOffOrigin(page);
		await serveSignThis(page, { [OFFICIAL]: SIGN_HTML });
		await seedSignedIn(page);
		await page.goto('/en/settings');
		await page
			.locator('nav.settings-nav')
			.getByRole('button', { name: en('settings.advanced.endpointsTitle') })
			.click();
		const signingRow = page.locator('[data-testid="service-row"][data-service="signing"]');
		await expect(signingRow.getByTestId('service-row-dot')).toHaveAttribute(
			'aria-label',
			en('settings.signthis.legacyNeedsExtension')
		);
		await signingRow.click();
		await expect(page.getByTestId('signthis-legacy')).toContainText(
			en('settings.signthis.legacyNeedsExtension')
		);
		// Vela's own endpoint cannot sign for it (C4).
		const official = page.locator(`[data-testid="signthis-endpoint"][data-origin="${OFFICIAL}"]`);
		await official.getByRole('button').first().click();
		await expect(official.getByTestId('signthis-endpoint-compat')).toHaveAttribute(
			'data-compatible',
			'false'
		);
	});
});
