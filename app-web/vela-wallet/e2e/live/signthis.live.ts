/**
 * Spec 110 step 3, live: the web wallet signs through the REAL SignThis page
 * at `https://signthis.getvela.app/b/<H>/sign.html`, by default, from the
 * short sheet — no card between the sheet and the page — with a passkey of
 * `getvela.app` held in Chrome's virtual authenticator, and the answer taken
 * back through the core (`signThisAccept`).
 *
 *   bun run dev --port 5173
 *   bunx playwright test -c playwright.live.config.ts e2e/live/signthis.live.ts
 *
 * The browser reaches the dev server and `signthis.getvela.app`, nothing
 * else: every other request is refused (and listed), and where a run needs a
 * network — the wallet's own send — the chain and the relay are stood in for
 * locally (`../stub-chain.ts`), so nothing but SignThis is real. Nothing here
 * identifies anyone: the key, its credential id and the account are made
 * fresh for each run.
 *
 * Why the passkey can be the wallet's although the wallet runs on
 * `localhost`: the wallet's rpId is pinned to `getvela.app` by the existing
 * seam (`__VELA_WEBAUTHN_PROXY_RPID__`), and with SignThis the wallet never
 * asks a passkey itself. It holds
 * the account record (the key's id and public key), and the page — a real
 * `https://signthis.getvela.app` origin, under `getvela.app` — makes the
 * WebAuthn call. So the credential goes into the virtual authenticator of
 * the SignThis window, for rpId `getvela.app`.
 *
 * Screenshots of the short sheet, at a phone width and a desktop width, go to
 * `e2e/live/.shots/signthis/`.
 */
import { webcrypto } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { CHAINS } from '../../src/lib/services/chains';
import { en } from '../live-helpers';
import {
	denyOffOrigin,
	happyRelay,
	seedNetworkOverrides,
	stubChainRegistry,
	stubJsonRpc,
	stubRelay
} from '../stub-chain';
import {
	answerAggregate3,
	isAggregate3,
	MULTICALL_SEL as SEL,
	roundData,
	word
} from '../stub-multicall';

const SHOTS = 'e2e/live/.shots/signthis';
const H = '624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f';
const SIGNTHIS = 'https://signthis.getvela.app';
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 900 };
const ORIGIN_HEX = Buffer.from('"origin":"https://signthis.getvela.app"').toString('hex');

test.setTimeout(5 * 60_000);

const hex = (bytes: ArrayBuffer | Uint8Array) => Buffer.from(new Uint8Array(bytes)).toString('hex');

/** The account's Safe address, as the shipped core derives it from its key. */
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

/** Both widths of what is on screen now: the phone sheet, then the desktop's card. */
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

interface Key {
	raw: Uint8Array;
	pkcs8: Buffer;
	credentialId: Uint8Array;
	address: string;
}

/** A fresh passkey of getvela.app: its private half for SignThis's window, its public half for the record. */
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

/**
 * The account as an older build stored it — venue Vela's own sheet. Spec 110
 * moves it to SignThis with nothing rewritten.
 */
async function seed(
	context: BrowserContext,
	key: Key,
	venue: Record<string, unknown> = { type: 'in_vela' }
): Promise<void> {
	await context.addInitScript(
		([pub, id, addr, venueJson]) => {
			// The dev server is `localhost`: pin the wallet's rpId to getvela.app
			// with the existing seam (`relyingPartyId`), as Vela's own hosts are —
			// off getvela.app the web wallet's keys are its host's own and R7 is
			// unchanged (`signingRouteWebOn`).
			(
				window as unknown as { __VELA_WEBAUTHN_PROXY_RPID__?: string }
			).__VELA_WEBAUTHN_PROXY_RPID__ = 'getvela.app';
			localStorage.setItem('vela.intro.seen', String(Date.now()));
			localStorage.setItem('vela.launch.played', String(Date.now()));
			localStorage.setItem('vela.dev.console', '1');
			if (location.hostname !== 'localhost') return;
			if (localStorage.getItem('vela.accounts')) return;
			localStorage.setItem(
				'vela.accounts',
				JSON.stringify([
					{
						id,
						name: 'SignThis E2E',
						address: addr,
						public_key_hex: pub,
						created_at_iso: '2026-11-28T00:00:00.000Z',
						keys: [
							{
								credential_id: id,
								public_key_hex: pub,
								name: 'SignThis E2E',
								transports: 'internal'
							}
						],
						sign_in_key: { credential_id: id, method: 'platform', transports: 'internal' },
						signing_domain: 'getvela.app',
						signing_venue: JSON.parse(venueJson)
					}
				])
			);
			localStorage.setItem('vela.activeAccountIndex', '0');
		},
		[hex(key.raw), hex(key.credentialId), key.address, JSON.stringify(venue)] as const
	);
	// Count any passkey the wallet itself would ask: with SignThis, none.
	await context.addInitScript(() => {
		if (location.hostname !== 'localhost') return;
		const w = window as unknown as { __walletPasskeyAsks: number };
		w.__walletPasskeyAsks = 0;
		const credentials = navigator.credentials;
		if (!credentials) return;
		const get = credentials.get.bind(credentials);
		credentials.get = (options?: CredentialRequestOptions) => {
			w.__walletPasskeyAsks += 1;
			return get(options);
		};
	});
}

/** Only the dev server and signthis.getvela.app; everything else refused, and named. */
async function onlySignThis(context: BrowserContext) {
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
	return { refused, reached };
}

/** The SignThis window: its own virtual authenticator holds the getvela.app passkey. */
async function signOnSignThis(
	context: BrowserContext,
	popup: Page,
	key: Key,
	expectText: string | null,
	step: (line: string) => void,
	shotName: string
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
			credentialId: Buffer.from(key.credentialId).toString('base64'),
			isResidentCredential: true,
			rpId: 'getvela.app',
			privateKey: key.pkcs8.toString('base64'),
			userHandle: Buffer.from('SignThis E2E').toString('base64'),
			signCount: 0
		}
	});
	await popup.waitForLoadState('domcontentloaded');
	expect(popup.url()).toBe(`${SIGNTHIS}/b/${H}/sign.html#ch=post`);
	step(`SignThis opened in the same press at ${popup.url()}`);
	const sign = popup.getByRole('button', { name: 'Sign', exact: true });
	await expect(sign).toBeVisible({ timeout: 60_000 });
	if (expectText !== null) await expect(popup.locator('body')).toContainText(expectText);
	mkdirSync(SHOTS, { recursive: true });
	await popup.screenshot({ path: `${SHOTS}/${shotName}.png` });
	step(
		`SignThis shows: ${JSON.stringify(
			(await popup.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 500)
		)}`
	);
	// An acknowledgement, if the page asks one for this request.
	const boxes = popup.getByRole('checkbox');
	for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
	const closed = popup.waitForEvent('close', { timeout: 60_000 });
	await sign.click();
	step('Sign pressed on SignThis');
	await closed;
	step('SignThis window closed by the wallet after the answer (bye)');
}

function stepper(name: string) {
	return (line: string) => console.log(`[signthis ${name}] ${line}`);
}

/** Count any hand-off card the page ever draws: with SignThis, none. */
async function countCards(page: Page): Promise<() => number> {
	let cards = 0;
	await page.exposeFunction('__cardSeen', () => (cards += 1));
	await page.evaluate(() => {
		new MutationObserver(() => {
			if (document.querySelector('[data-testid="page-handoff"]'))
				(window as unknown as { __cardSeen: () => void }).__cardSeen();
		}).observe(document.body, { subtree: true, childList: true });
	});
	return () => cards;
}

async function walletWithRequester(page: Page): Promise<void> {
	await page.setViewportSize(PHONE);
	await page.goto('/en/wallet');
	await expect(page.getByText('SignThis E2E').first()).toBeVisible({ timeout: 60_000 });
	await page.waitForFunction(
		() => (window as unknown as { vela?: { requester?: unknown } }).vela?.requester !== undefined,
		null,
		{ timeout: 60_000 }
	);
}

test("(a) a site's personal_sign: the short sheet, then the real page in the same press", async ({
	context,
	page
}) => {
	const step = stepper('a');
	const key = await freshKey();
	step(`account ${key.address}`);
	const net = await onlySignThis(context);
	await seed(context, key);
	await walletWithRequester(page);
	const cards = await countCards(page);

	const message = 'Hello from the Vela SignThis e2e';
	const messageHex = '0x' + Buffer.from(message, 'utf8').toString('hex');
	await page.evaluate(
		([m, a]) => {
			const w = window as unknown as {
				vela: { requester: { fire(method: string, params: unknown[]): Promise<unknown> } };
				__answer?: unknown;
				__error?: unknown;
			};
			void w.vela.requester
				.fire('personal_sign', [m, a])
				.then((result) => (w.__answer = result))
				.catch((error) => (w.__error = error));
		},
		[messageHex, key.address] as const
	);
	step(`a site's personal_sign of "${message}" fired`);

	const confirm = page.getByTestId('signing-confirm');
	await expect(confirm).toBeVisible({ timeout: 60_000 });
	await expect(confirm).toHaveText(en('componentsUi.signing.signthis.open'));
	await expect(confirm).toBeEnabled({ timeout: 30_000 });
	expect([...net.reached]).toContain(`GET /b/${H}/sign.html`);
	step('the page was fetched and hashed when the sheet opened; the button is open');
	const sheet = page.locator('[data-signing-top]').locator('xpath=ancestor::*[@role="dialog"][1]');
	const sheetText = ((await sheet.count()) ? await sheet.innerText() : '').replace(/\s+/g, ' ');
	step(`the short sheet says: ${JSON.stringify(sheetText.slice(0, 300))}`);
	expect(sheetText).not.toContain(message);
	for (const path of await shots(page, 'a-personal-sign-short-sheet')) step(`screenshot ${path}`);

	const popupOpened = context.waitForEvent('page');
	await confirm.click();
	const popup = await popupOpened;
	await signOnSignThis(context, popup, key, message, step, 'a-signthis-slip');

	await page.waitForFunction(
		() => {
			const w = window as unknown as { __answer?: unknown; __error?: unknown };
			return w.__answer !== undefined || w.__error !== undefined;
		},
		null,
		{ timeout: 60_000 }
	);
	const outcome = await page.evaluate(() => {
		const w = window as unknown as {
			__answer?: unknown;
			__error?: { code?: number; message?: string };
			__walletPasskeyAsks: number;
		};
		return {
			answer: w.__answer,
			error: w.__error ? { code: w.__error.code, message: w.__error.message } : null,
			walletPasskeyAsks: w.__walletPasskeyAsks
		};
	});
	step(`site's answer: ${JSON.stringify(outcome).slice(0, 300)}…`);
	expect(outcome.error).toBeNull();
	expect(typeof outcome.answer).toBe('string');
	expect(String(outcome.answer)).toContain(ORIGIN_HEX);
	expect(outcome.walletPasskeyAsks).toBe(0);
	expect(cards()).toBe(0);
	step('no hand-off card was ever drawn; the wallet asked no passkey itself');
	step(`refused hosts (never reached): ${[...net.refused].sort().join(', ') || 'none'}`);
	step(`signthis.getvela.app requests: ${[...net.reached].join(', ')}`);
});

const STUB = 'https://stub-rpc.test/rpc';
const RELAY = /vela-relay(-cf)?\.getvela\.app/;
const USDC = '0x' + 'cc'.repeat(20);
const ONE_AND_A_HALF_ETH = 1_500_000_000_000_000_000n;
const HUNDRED_USDC = 100_000_000n;
const ETH_USD_8DP = 3000n * 100_000_000n;
const RECIPIENT = '0x' + 'ab'.repeat(20);
const USER_OP_HASH = '0x' + 'a1'.repeat(32);
const TX_HASH = '0x' + 'b2'.repeat(32);

/** Ethereum, 1.5 ETH and 100 USDC — two coins that can both pay a fee; stood in for here. */
async function stubChain(page: Page): Promise<void> {
	await denyOffOrigin(page);
	// The page's own deny-all would also refuse SignThis: it alone goes out.
	await page.route(/^https:\/\/signthis\.getvela\.app\//, (route) => route.continue());
	await stubChainRegistry(page, {
		1: {
			chainId: 1,
			name: 'Ethereum',
			nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
			stables: [{ symbol: 'USDC', type: 'native', contract: USDC }],
			wrappedNativeToken: null,
			dex: null,
			rpc: [`${STUB}/1`]
		}
	});
	await stubJsonRpc(page, /stub-rpc\.test\/rpc\/(\d+)/, (method, params, url) => {
		const chainId = Number(/\/rpc\/(\d+)/.exec(url)?.[1]);
		if (method === 'eth_chainId') return '0x' + chainId.toString(16);
		if (method === 'eth_blockNumber') return '0x10';
		if (method === 'eth_getCode') return '0x6080';
		if (method === 'eth_getTransactionCount') return '0x0';
		if (method === 'eth_gasPrice') return '0x3b9aca00';
		if (method === 'eth_maxPriorityFeePerGas') return '0x3b9aca00';
		if (method === 'eth_getBlockByNumber') return { baseFeePerGas: '0x3b9aca00' };
		if (method === 'eth_getLogs') return [];
		if (method === 'eth_call') {
			const call = params[0] as { data?: string } | undefined;
			if (!call?.data || !isAggregate3(call.data)) return '0x' + word(0);
			if (chainId !== 1) return answerAggregate3(call.data, () => undefined);
			return answerAggregate3(call.data, (inner) => {
				switch (inner.selector) {
					case SEL.getEthBalance:
						return { success: true, data: '0x' + word(ONE_AND_A_HALF_ETH) };
					case SEL.balanceOf:
						return inner.target === USDC
							? { success: true, data: '0x' + word(HUNDRED_USDC) }
							: { success: true, data: '0x' + word(0) };
					case SEL.decimals:
						return { success: true, data: '0x' + word(6) };
					case SEL.latestRoundData:
						return { success: true, data: roundData(ETH_USD_8DP) };
					default:
						return undefined;
				}
			});
		}
		return undefined;
	});
}

test('(b) the wallet’s own send: the fee coin chosen on the sheet, signed on SignThis, taken by the core', async ({
	context,
	page
}) => {
	const step = stepper('b');
	const key = await freshKey();
	step(`account ${key.address}`);
	const net = await onlySignThis(context);
	await seed(context, key);
	await stubChain(page);
	const methods: string[] = [];
	const relay = happyRelay(USER_OP_HASH, TX_HASH, () => 'pending');
	await stubRelay(page, RELAY, (method, params) => {
		methods.push(method);
		if (method === 'vela_getInBandGasQuote') {
			return [
				{
					recipient: '0x' + 'fe'.repeat(20),
					asset: 'native',
					feeToken: null,
					balance: '0x14d1120d7b160000',
					decimals: 18,
					symbol: 'ETH',
					usdBalance: '4500',
					usdPrice: '3000'
				},
				{
					recipient: '0x' + 'fe'.repeat(20),
					asset: 'erc20',
					feeToken: USDC,
					balance: '0x' + HUNDRED_USDC.toString(16),
					decimals: 6,
					symbol: 'USDC',
					usdBalance: '100',
					usdPrice: '1'
				}
			];
		}
		return relay(method, params);
	});
	await page.setViewportSize(PHONE);
	await page.goto('/en/wallet');
	await expect(page.getByText('SignThis E2E').first()).toBeVisible({ timeout: 60_000 });
	await seedNetworkOverrides(
		page,
		CHAINS.map((c) => ({ chainId: c.chainId, rpcURL: `${STUB}/${c.chainId}` }))
	);
	await page.reload();
	await expect(page.getByText('$4,600', { exact: true })).toBeVisible({ timeout: 30_000 });
	step('wallet loaded: 1.5 ETH and 100 USDC on a stood-in Ethereum');

	await page
		.getByRole('button', { name: en('componentsUi.dock.send') })
		.first()
		.click();
	await expect(page.getByRole('heading', { name: en('send.selectTokenTitle') })).toBeVisible();
	await page.getByText('ETH', { exact: true }).first().click();
	await page.getByRole('textbox', { name: en('send.recipientLabel') }).fill(RECIPIENT);
	await page.getByRole('textbox', { name: 'ETH' }).fill('0.1');
	const feeRow = page.getByRole('button', { name: en('send.feeTokenLabel') });
	await expect(feeRow).toContainText('USDC', { timeout: 30_000 });
	// The person's choice: the fee in ETH instead of the USDC the machine picked.
	await feeRow.click();
	await page.getByRole('button', { name: /ETH/ }).first().click();
	await expect(feeRow).toContainText('ETH', { timeout: 15_000 });
	await expect(feeRow).not.toContainText('USDC');
	step('fee coin chosen: ETH (the machine had picked USDC)');
	const advance = page.getByRole('button', { name: en('send.continueBtn') });
	await expect(advance).toBeEnabled({ timeout: 30_000 });
	await advance.click();

	await expect(page.getByRole('heading', { name: en('send.confirmTitle') })).toBeVisible();
	const confirm = page.getByTestId('send-confirm');
	await expect(confirm).toHaveText(en('componentsUi.signing.signthis.open'));
	await expect(confirm).toBeEnabled({ timeout: 30_000 });
	step('confirm: the page checked, the button opens SignThis');
	for (const path of await shots(page, 'b-send-short-sheet')) step(`screenshot ${path}`);

	// What the shell says once the core has accepted SignThis's answer and
	// the operation is signed: it goes to the relay. A development build's
	// guard refuses a POST to the live relay before it leaves
	// (`[vela-wallet] guard`), so the run ends at the submission.
	const said: string[] = [];
	page.on('console', (message) => said.push(message.text()));
	const popupOpened = context.waitForEvent('page');
	await confirm.click();
	const popup = await popupOpened;
	await signOnSignThis(context, popup, key, null, step, 'b-signthis-slip');

	await expect
		.poll(() => said.some((line) => line.startsWith('[UserOp] Submitting')), { timeout: 60_000 })
		.toBe(true);
	step(`relay methods asked (stood in): ${[...new Set(methods)].join(', ')}`);
	for (const line of said.filter((l) =>
		/^\[UserOp\] (Submitting|submit verdict)|guard: refused/.test(l)
	))
		step(`the shell said: ${line.slice(0, 160)}`);
	const asks = await page.evaluate(
		() => (window as unknown as { __walletPasskeyAsks: number }).__walletPasskeyAsks
	);
	expect(asks).toBe(0);
	step(`operation signed and submitted; wallet passkey asks: ${asks}`);
	step(`refused hosts (never reached): ${[...net.refused].sort().join(', ') || 'none'}`);
	step(`signthis.getvela.app requests: ${[...net.reached].join(', ')}`);
});

test('(c) a page that does not verify is never opened: the sheet says so in place of the button', async ({
	context,
	page
}) => {
	const step = stepper('c');
	const key = await freshKey();
	const net = await onlySignThis(context);
	await seed(context, key);
	// The real page, changed on the way: not the version the core opens.
	let tamper = true;
	await page.route(`${SIGNTHIS}/b/${H}/sign.html`, async (route) => {
		if (!tamper) return route.fallback();
		const real = await route.fetch();
		const body = (await real.text()) + '\n<!-- changed -->';
		return route.fulfill({ response: real, body });
	});
	let opened = 0;
	context.on('page', () => (opened += 1));
	await walletWithRequester(page);
	await page.evaluate(
		([m, a]) => {
			const w = window as unknown as {
				vela: { requester: { fire(method: string, params: unknown[]): Promise<unknown> } };
			};
			void w.vela.requester.fire('personal_sign', [m, a]).catch(() => {});
		},
		['0x' + Buffer.from('changed page', 'utf8').toString('hex'), key.address] as const
	);
	const failed = page.getByTestId('signthis-door-failed');
	await expect(failed).toBeVisible({ timeout: 60_000 });
	await expect(failed).toContainText(en('componentsUi.signing.signthis.notAccepted'));
	await expect(page.getByTestId('signing-confirm')).toHaveCount(0);
	step(`the sheet says: ${JSON.stringify(await failed.innerText())}`);
	for (const path of await shots(page, 'c-not-verified-short-sheet')) step(`screenshot ${path}`);
	expect(opened).toBe(0);

	// The page served as released again: Try again checks again, and the button is back.
	tamper = false;
	await page.getByTestId('signthis-door-retry').click();
	await expect(page.getByTestId('signing-confirm')).toBeEnabled({ timeout: 30_000 });
	expect(opened).toBe(0);
	step('Try again: the released page checks, the button is back; no window was ever opened');
	step(`signthis.getvela.app requests: ${[...net.reached].join(', ')}`);
});

test('(d) a site’s transaction: the short sheet with its fee choice and the verdict (drawn, not signed)', async ({
	context,
	page
}) => {
	const step = stepper('d');
	const key = await freshKey();
	await onlySignThis(context);
	await seed(context, key);
	await stubChain(page);
	await stubRelay(
		page,
		RELAY,
		happyRelay(USER_OP_HASH, TX_HASH, () => 'pending')
	);
	await page.setViewportSize(PHONE);
	await page.goto('/en/wallet');
	await expect(page.getByText('SignThis E2E').first()).toBeVisible({ timeout: 60_000 });
	await seedNetworkOverrides(
		page,
		CHAINS.map((c) => ({ chainId: c.chainId, rpcURL: `${STUB}/${c.chainId}` }))
	);
	await page.reload();
	await expect(
		page
			.getByText('$4,500', { exact: true })
			.or(page.getByText('$4,600', { exact: true }))
			.first()
	).toBeVisible({ timeout: 30_000 });
	await page.waitForFunction(
		() => (window as unknown as { vela?: { requester?: unknown } }).vela?.requester !== undefined,
		null,
		{ timeout: 60_000 }
	);
	await page.evaluate(
		([from, to]) => {
			const w = window as unknown as {
				vela: { requester: { fire(method: string, params: unknown[]): Promise<unknown> } };
			};
			void w.vela.requester
				.fire('eth_sendTransaction', [{ from, to, value: '0x2386f26fc10000' }])
				.catch(() => {});
		},
		[key.address, RECIPIENT] as const
	);
	const confirm = page.getByTestId('signing-confirm');
	await expect(confirm).toBeVisible({ timeout: 60_000 });
	await expect(confirm).toHaveText(en('componentsUi.signing.signthis.open'));
	await page.waitForTimeout(6_000);
	const sheet = page.locator('[data-signing-top]').locator('xpath=ancestor::*[@role="dialog"][1]');
	step(
		`the short sheet says: ${JSON.stringify((await sheet.innerText()).replace(/\s+/g, ' ').slice(0, 400))}`
	);
	step(`button enabled: ${await confirm.isEnabled()}`);
	for (const path of await shots(page, 'd-site-transaction-short-sheet'))
		step(`screenshot ${path}`);
});

test('(e) the extension the account chose is not in this browser: the web page, and the sheet says so once', async ({
	context,
	page
}) => {
	const step = stepper('e');
	const key = await freshKey();
	const net = await onlySignThis(context);
	// The person chose SignThis's extension for this account (D13), and this
	// browser has none.
	await seed(context, key, { type: 'signthis', channel: 'extension' });
	await walletWithRequester(page);
	await page.evaluate(
		([m, a]) => {
			const w = window as unknown as {
				vela: { requester: { fire(method: string, params: unknown[]): Promise<unknown> } };
			};
			void w.vela.requester.fire('personal_sign', [m, a]).catch(() => {});
		},
		['0x' + Buffer.from('extension gone', 'utf8').toString('hex'), key.address] as const
	);
	const confirm = page.getByTestId('signing-confirm');
	await expect(confirm).toBeEnabled({ timeout: 60_000 });
	await expect(page.locator('[role="dialog"]').first()).toContainText(
		en('componentsUi.signing.signthis.extensionGone')
	);
	step(`the sheet says, under the button: ${en('componentsUi.signing.signthis.extensionGone')}`);
	expect([...net.reached]).toContain(`GET /b/${H}/sign.html`);
	for (const path of await shots(page, 'e-extension-gone-short-sheet')) step(`screenshot ${path}`);
	// The account is back on the web page: the next sheet says nothing of it.
	const venue = await page.evaluate(
		() =>
			(
				JSON.parse(localStorage.getItem('vela.accounts') ?? '[]') as { signing_venue?: unknown }[]
			)[0]?.signing_venue
	);
	step(`the account's venue now: ${JSON.stringify(venue)}`);
	expect(venue).toEqual({ type: 'signthis', channel: 'web' });
});
