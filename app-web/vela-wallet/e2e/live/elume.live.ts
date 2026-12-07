/**
 * Spec 110 step 7, live: the web wallet signs in to Elume and shows Elume's
 * explanation — against a LOCAL Elume (a copy of its working tree, a local
 * D1, a stand-in for sub3 and an anvil fork of Arc Testnet, so the on-chain
 * ERC-6492 check is real), with the REAL SignThis page at
 * `https://signthis.getvela.app` and a passkey of `getvela.app` in Chrome's
 * virtual authenticator.
 *
 *   (the harness)  scratchpad/elume-vela-live/start.sh   → Elume on http://localhost:5199
 *   VITE_ELUME_SITE=http://localhost:5199 bun run dev --port 5173
 *   ELUME_SHOTS=<dir> bunx playwright test -c playwright.live.config.ts e2e/live/elume.live.ts
 *
 * The browser reaches the dev server, the local Elume and
 * `signthis.getvela.app`, nothing else (every other request is refused and
 * listed). The sub3 stand-in's state is switched over its own `/__state`.
 * Nothing here identifies anyone: the key and the account are made fresh.
 */
import { webcrypto } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { en, zh } from '../live-helpers';

const ELUME = process.env.ELUME_SITE ?? 'http://localhost:5199';
const SUB3_STATE = process.env.SUB3_STATE ?? 'http://127.0.0.1:18690/__state';
const SHOTS = process.env.ELUME_SHOTS ?? 'e2e/live/.shots/elume';
const SIGNTHIS = 'https://signthis.getvela.app';
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 900 };

test.setTimeout(15 * 60_000);

const hex = (bytes: ArrayBuffer | Uint8Array) => Buffer.from(new Uint8Array(bytes)).toString('hex');
const log = (line: string) => console.log(`[elume live] ${line}`);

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

async function seed(context: BrowserContext, key: Key): Promise<void> {
	await context.addInitScript(
		([pub, id, addr]) => {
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
						name: 'Elume E2E',
						address: addr,
						public_key_hex: pub,
						created_at_iso: '2026-11-30T00:00:00.000Z',
						keys: [
							{ credential_id: id, public_key_hex: pub, name: 'Elume E2E', transports: 'internal' }
						],
						sign_in_key: { credential_id: id, method: 'platform', transports: 'internal' },
						signing_domain: 'getvela.app',
						signing_venue: { type: 'in_vela' }
					}
				])
			);
			localStorage.setItem('vela.activeAccountIndex', '0');
		},
		[hex(key.raw), hex(key.credentialId), key.address] as const
	);
}

/** The dev server, the local Elume and SignThis; everything else refused, and named. */
async function onlyOurs(context: BrowserContext) {
	const refused = new Set<string>();
	const elume: string[] = [];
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
	return { refused, elume };
}

async function shots(page: Page, name: string, focus?: string): Promise<void> {
	mkdirSync(SHOTS, { recursive: true });
	for (const [label, size] of [
		['390', PHONE],
		['desktop', DESKTOP]
	] as const) {
		await page.setViewportSize(size);
		await page.waitForTimeout(600);
		if (focus) {
			const target = page.getByTestId(focus).locator('visible=true').first();
			if (await target.count()) await target.scrollIntoViewIfNeeded();
			await page.waitForTimeout(200);
		}
		const path = `${SHOTS}/${name}-${label}.png`;
		await page.screenshot({ path });
		log(`screenshot ${path}`);
	}
	await page.setViewportSize(PHONE);
	await page.waitForTimeout(300);
}

/** The SignThis window: the passkey in its own virtual authenticator; Sign pressed. */
async function signOnSignThis(
	context: BrowserContext,
	popup: Page,
	key: Key,
	expectText: string | null,
	shot: string | null
): Promise<string> {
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
			userHandle: Buffer.from('Elume E2E').toString('base64'),
			signCount: 0
		}
	});
	await popup.waitForLoadState('domcontentloaded');
	const sign = popup.getByRole('button', { name: 'Sign', exact: true });
	await expect(sign).toBeVisible({ timeout: 60_000 });
	if (expectText !== null) await expect(popup.locator('body')).toContainText(expectText);
	const text = (await popup.locator('body').innerText()).replace(/\s+/g, ' ');
	if (shot) {
		mkdirSync(SHOTS, { recursive: true });
		await popup.screenshot({ path: `${SHOTS}/${shot}.png`, fullPage: true });
		log(`screenshot ${SHOTS}/${shot}.png`);
	}
	const boxes = popup.getByRole('checkbox');
	for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
	const closed = popup.waitForEvent('close', { timeout: 60_000 });
	await sign.click();
	await closed;
	return text;
}

/** The sheet's button: a warning makes it a hold (the person holds it), so it is held. */
async function press(button: import('@playwright/test').Locator): Promise<void> {
	await button.click({ delay: 2_500 });
}

async function plan(state: 'active' | 'none' | 'no_points'): Promise<void> {
	const r = await fetch(SUB3_STATE, { method: 'POST', body: JSON.stringify({ plan: state }) });
	expect(r.ok).toBe(true);
}

async function kept(page: Page): Promise<{ client_token: string; client_id: string } | null> {
	return page.evaluate(() => {
		const raw = localStorage.getItem('vela.elume.clients');
		const list = raw
			? (JSON.parse(raw).clients as { client_token: string; client_id: string }[])
			: [];
		return list[0] ?? null;
	});
}

/** A site's typed data, made unique by `n` (Elume answers a repeat from its store). */
function typedData(address: string, n: number): string {
	return JSON.stringify({
		types: {
			EIP712Domain: [
				{ name: 'name', type: 'string' },
				{ name: 'version', type: 'string' },
				{ name: 'chainId', type: 'uint256' },
				{ name: 'verifyingContract', type: 'address' }
			],
			Order: [
				{ name: 'maker', type: 'address' },
				{ name: 'note', type: 'string' },
				{ name: 'nonce', type: 'uint256' }
			]
		},
		primaryType: 'Order',
		domain: {
			name: 'Elume E2E Exchange',
			version: '1',
			chainId: 1,
			verifyingContract: '0x' + 'cc'.repeat(20)
		},
		message: { maker: address, note: 'An order to explain', nonce: String(n) }
	});
}

async function fireTypedData(page: Page, address: string, n: number): Promise<void> {
	await page.evaluate(
		([a, doc]) => {
			const w = window as unknown as {
				vela: { requester: { fire(method: string, params: unknown[]): Promise<unknown> } };
				__answer?: unknown;
				__error?: unknown;
			};
			w.__answer = undefined;
			w.__error = undefined;
			void w.vela.requester
				.fire('eth_signTypedData_v4', [a, doc])
				.then((result) => (w.__answer = result))
				.catch((error) => (w.__error = error));
		},
		[address, typedData(address, n)] as const
	);
}

async function answered(page: Page): Promise<{ answer: unknown; error: unknown }> {
	await page.waitForFunction(
		() => {
			const w = window as unknown as { __answer?: unknown; __error?: unknown };
			return w.__answer !== undefined || w.__error !== undefined;
		},
		null,
		{ timeout: 60_000 }
	);
	return page.evaluate(() => {
		const w = window as unknown as { __answer?: unknown; __error?: { message?: string } };
		return { answer: w.__answer, error: w.__error ? { message: w.__error.message } : null };
	});
}

async function walletAt(page: Page, locale: 'en' | 'zh'): Promise<void> {
	await page.setViewportSize(PHONE);
	await page.goto(`/${locale}/wallet`);
	await expect(page.getByText('Elume E2E').first()).toBeVisible({ timeout: 60_000 });
	await page.waitForFunction(
		() => (window as unknown as { vela?: { requester?: unknown } }).vela?.requester !== undefined,
		null,
		{ timeout: 60_000 }
	);
}

/** One typed-data signature on SignThis while Elume is asked; what the block showed. */
async function explainOnce(
	context: BrowserContext,
	page: Page,
	key: Key,
	n: number,
	shot: string | null,
	waitFor: string
): Promise<string> {
	await fireTypedData(page, key.address, n);
	const confirm = page.getByTestId('signing-confirm');
	await expect(confirm).toBeEnabled({ timeout: 60_000 });
	const popupOpened = context.waitForEvent('page');
	await press(confirm);
	const popup = await popupOpened;
	// The block, in the wallet, while SignThis has the request.
	await expect(page.getByTestId(waitFor)).toBeVisible({ timeout: 120_000 });
	const said = ((await page.getByTestId('elume-status').innerText()) || '').replace(/\s+/g, ' ');
	if (shot) {
		// Open the folded lines for one of the two shots.
		await shots(page, shot);
		const more = page.getByTestId('elume-more');
		if (await more.count()) {
			await more.click();
			await shots(page, `${shot}-open`);
		}
	}
	await signOnSignThis(context, popup, key, 'An order to explain', null);
	const outcome = await answered(page);
	expect(outcome.error).toBeNull();
	return said;
}

for (const locale of ['en', 'zh'] as const) {
	const t = locale === 'en' ? en : zh;
	test(`the web wallet (${locale}): sign in to Elume, the explained block, the offers, Disconnect`, async ({
		context,
		page
	}) => {
		const key = await freshKey();
		log(`account ${key.address}`);
		await plan('active');
		const net = await onlyOurs(context);
		await seed(context, key);
		await walletAt(page, locale);

		// 1. The form: one quiet offer, nothing sent to Elume yet.
		await fireTypedData(page, key.address, 1);
		const confirm = page.getByTestId('signing-confirm');
		await expect(confirm).toBeEnabled({ timeout: 60_000 });
		const offer = page.getByTestId('elume-explain');
		await expect(offer).toHaveText(t('componentsUi.signing.elume.explain'));
		await expect(page.getByTestId('elume-form')).toContainText(
			t('componentsUi.signing.elume.privacy')
		);
		expect(net.elume).toEqual([]);
		log('the form offers "Explain with Elume"; nothing has gone to Elume');
		await shots(page, `form-offer-${locale}`);

		// 2. The sign-in: SignThis signs the core's EIP-4361 message for the account.
		const signInOpened = context.waitForEvent('page');
		await offer.click();
		const signInPopup = await signInOpened;
		const slip = await signOnSignThis(
			context,
			signInPopup,
			key,
			'Let this Vela Wallet use your Elume account.',
			`signin-signthis-slip-${locale}`
		);
		log(`SignThis showed the sign-in message: ${JSON.stringify(slip.slice(0, 600))}`);
		await expect(page.getByTestId('elume-note')).toHaveText(t('componentsUi.signing.elume.armed'), {
			timeout: 60_000
		});
		const credential = await kept(page);
		expect(credential?.client_token).toMatch(/^elume_ct_/);
		log(`signed in: client ${credential?.client_id}; Elume was asked: ${net.elume.join(', ')}`);
		expect(net.elume).toEqual(['POST /api/v1/clients/nonce', 'POST /api/v1/clients']);
		await shots(page, `form-signed-in-${locale}`);

		// 3. The typed data, explained while SignThis has it.
		const popupOpened = context.waitForEvent('page');
		await press(confirm);
		const popup = await popupOpened;
		await expect(page.getByTestId('elume-status')).toBeVisible({ timeout: 30_000 });
		const waiting = page.getByTestId('elume-waiting');
		if (await waiting.isVisible()) {
			await shots(page, `status-waiting-${locale}`);
			log('the block said it was waiting');
		}
		await expect(page.getByTestId('elume-block')).toBeVisible({ timeout: 120_000 });
		const block = (await page.getByTestId('elume-block').innerText()).replace(/\s+/g, ' ');
		log(`the block: ${JSON.stringify(block)}`);
		await expect(page.getByTestId('elume-block')).toContainText(
			t('componentsUi.signing.elume.says')
		);
		await expect(page.getByTestId('elume-grade').first()).toBeVisible();
		await shots(page, `status-explained-${locale}`);
		await signOnSignThis(
			context,
			popup,
			key,
			'An order to explain',
			`typed-data-signthis-slip-${locale}`
		);
		expect((await answered(page)).error).toBeNull();
		const inspected = net.elume.filter((l) => l === 'POST /api/v1/inspect').length;
		expect(inspected).toBe(1);
		log('the site got its signature; Elume was asked once for the explanation');

		// 4. A fingerprint that does not match: the block is not shown.
		let tampered = 0;
		await page.route(`${ELUME}/api/v1/inspect`, async (route) => {
			tampered += 1;
			net.elume.push('POST /api/v1/inspect (answer altered)');
			const response = await route.fetch();
			const body = await response.json();
			if (body?.signthis?.challenge) body.signthis.challenge = '0x' + '11'.repeat(32);
			await route.fulfill({ response, json: body });
		});
		await fireTypedData(page, key.address, 2);
		await expect(confirm).toBeEnabled({ timeout: 60_000 });
		const mismatchOpened = context.waitForEvent('page');
		await press(confirm);
		const mismatchPopup = await mismatchOpened;
		await expect.poll(() => tampered, { timeout: 120_000 }).toBe(1);
		await expect(page.getByTestId('elume-waiting')).toHaveCount(0, { timeout: 120_000 });
		await expect(page.getByTestId('elume-block')).toHaveCount(0);
		await expect(page.getByTestId('elume-link')).toHaveCount(0);
		log('a challenge that is not the core’s: nothing shown');
		await signOnSignThis(context, mismatchPopup, key, 'An order to explain', null);
		expect((await answered(page)).error).toBeNull();
		await page.unroute(`${ELUME}/api/v1/inspect`);

		// 5. payment_required: "Read it on Elume".
		await plan('none');
		await page.evaluate(
			async ([site, token]) => {
				await fetch(`${site}/api/v1/account?fresh=1`, {
					headers: { authorization: `Bearer ${token}` }
				});
			},
			[ELUME, credential?.client_token ?? ''] as const
		);
		const noPlan = await explainOnce(
			context,
			page,
			key,
			3,
			`status-no-plan-${locale}`,
			'elume-link'
		);
		expect(noPlan).toContain(t('componentsUi.signing.elume.noPlan'));
		expect(noPlan).toContain(t('componentsUi.signing.elume.read'));
		log(`payment_required (no_plan): ${JSON.stringify(noPlan)}`);
		await plan('active');
		await page.evaluate(
			async ([site, token]) => {
				await fetch(`${site}/api/v1/account?fresh=1`, {
					headers: { authorization: `Bearer ${token}` }
				});
			},
			[ELUME, credential?.client_token ?? ''] as const
		);

		// 6. Signed in already: the form draws nothing of Elume.
		await fireTypedData(page, key.address, 5);
		await expect(confirm).toBeEnabled({ timeout: 60_000 });
		await expect(page.getByTestId('elume-form')).toHaveCount(0);
		await shots(page, `form-signed-in-quiet-${locale}`);

		// 7. Settings: the account's Elume row, then Disconnect; the token then refused.
		// Service endpoints → Request explanations (spec 111 B18).
		await page.goto(`/${locale}/settings?service=elume`);
		await expect(page.getByTestId('settings-elume').first()).toBeVisible({ timeout: 60_000 });
		await expect(page.getByTestId('settings-elume-summary').first()).toContainText(
			t('componentsUi.signing.elume.settingsPlan').replace('{{plan}}', 'pro'),
			{
				timeout: 30_000
			}
		);
		log(
			`settings: ${JSON.stringify(await page.getByTestId('settings-elume').first().innerText())}`
		);
		await shots(page, `settings-signed-in-${locale}`, 'settings-elume');
		await page.goto(`/${locale}/settings`);
		await expect(page.getByTestId('settings-elume-disconnect').first()).toBeVisible({
			timeout: 60_000
		});
		await page.getByTestId('settings-elume-disconnect').first().click();
		await expect(page.getByTestId('settings-elume-summary').first()).toHaveText(
			t('componentsUi.signing.elume.settingsDisconnected'),
			{ timeout: 30_000 }
		);
		await shots(page, `settings-disconnected-${locale}`, 'settings-elume');
		expect(net.elume).toContain(`DELETE /api/v1/clients/${credential?.client_id}`);
		expect(await kept(page)).toBeNull();
		const after = await page.evaluate(
			async ([site, token]) => {
				const r = await fetch(`${site}/api/v1/account`, {
					headers: { authorization: `Bearer ${token}` }
				});
				return { status: r.status, body: await r.text() };
			},
			[ELUME, credential?.client_token ?? ''] as const
		);
		log(`the old token after Disconnect: ${after.status} ${after.body}`);
		expect(after.status).toBe(401);
		expect(after.body).toContain('client_unknown');

		// 8. sign_in: a credential Elume no longer takes (removed on its side).
		await walletAt(page, locale);
		await fireTypedData(page, key.address, 6);
		await expect(confirm).toBeEnabled({ timeout: 60_000 });
		const againOpened = context.waitForEvent('page');
		await page.getByTestId('elume-explain').click();
		await signOnSignThis(
			context,
			await againOpened,
			key,
			'Let this Vela Wallet use your Elume account.',
			null
		);
		await expect(page.getByTestId('elume-note')).toBeVisible({ timeout: 60_000 });
		const second = await kept(page);
		expect(second?.client_token).toMatch(/^elume_ct_/);
		expect(second?.client_token).not.toBe(credential?.client_token);
		log(`signed in again (the old client was removed by Disconnect): client ${second?.client_id}`);
		await page.evaluate(
			async ([site, id, token]) => {
				await fetch(`${site}/api/v1/clients/${id}`, {
					method: 'DELETE',
					headers: { authorization: `Bearer ${token}` }
				});
			},
			[ELUME, second?.client_id ?? '', second?.client_token ?? ''] as const
		);
		const signedOut = page.getByTestId('elume-link');
		const outOpened = context.waitForEvent('page');
		await press(confirm);
		const outPopup = await outOpened;
		await expect(signedOut).toBeVisible({ timeout: 120_000 });
		const out = (await signedOut.innerText()).replace(/\s+/g, ' ');
		expect(out).toContain(t('componentsUi.signing.elume.signedOut'));
		await shots(page, `status-signed-out-${locale}`);
		await signOnSignThis(context, outPopup, key, 'An order to explain', null);
		expect((await answered(page)).error).toBeNull();
		expect(await kept(page)).toBeNull();
		log(`sign_in: ${JSON.stringify(out)}; the credential was forgotten`);

		log(`Elume was asked, in order: ${net.elume.join(', ')}`);
		log(`refused hosts (never reached): ${[...net.refused].sort().join(', ') || 'none'}`);
	});
}

const STUB = 'https://stub-rpc.test/rpc';
const RELAY = /vela-relay(-cf)?\.getvela\.app/;
// Ethereum's built-in USDC (spec 111 B4): the stablecoin every read covers.
const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48';
const RECIPIENT = '0x' + 'ab'.repeat(20);

/** Ethereum with 1.5 ETH and 100 USDC, stood in for (as `signthis.live.ts` does). */
async function stubChain(page: Page): Promise<void> {
	const { denyOffOrigin, PRICE_FEEDS, stubJsonRpc } = await import('../stub-chain');
	const {
		answerAggregate3,
		isAggregate3,
		MULTICALL_SEL: SEL,
		roundData,
		word
	} = await import('../stub-multicall');
	await denyOffOrigin(page);
	await page.route(/^https:\/\/signthis\.getvela\.app\//, (route) => route.continue());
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
						return { success: true, data: '0x' + word(1_500_000_000_000_000_000n) };
					case SEL.balanceOf:
						return inner.target === USDC
							? { success: true, data: '0x' + word(100_000_000n) }
							: { success: true, data: '0x' + word(0) };
					case SEL.decimals:
						return { success: true, data: '0x' + word(6) };
					case SEL.latestRoundData:
						// USDC's own feed at $1; every other feed the stub's ETH price.
						return {
							success: true,
							data: roundData(
								inner.target === PRICE_FEEDS.USDC.address ? 100_000_000n : 3000n * 100_000_000n
							)
						};
					default:
						return undefined;
				}
			});
		}
		return undefined;
	});
}

for (const locale of ['en', 'zh'] as const) {
	const t = locale === 'en' ? en : zh;
	test(`the wallet’s own send (${locale}): the offer on the confirm, then Elume’s words while SignThis has it`, async ({
		context,
		page
	}) => {
		const { happyRelay, seedNetworkOverrides, stubRelay } = await import('../stub-chain');
		const { CHAINS } = await import('../../src/lib/services/chains');
		const key = await freshKey();
		log(`account ${key.address}`);
		await plan('active');
		await seed(context, key);
		await stubChain(page);
		const elumeAsked: string[] = [];
		page.on('request', (r) => {
			if (r.url().startsWith(ELUME)) elumeAsked.push(`${r.method()} ${new URL(r.url()).pathname}`);
		});
		const relay = happyRelay('0x' + 'a1'.repeat(32), '0x' + 'b2'.repeat(32), () => 'pending');
		await stubRelay(page, RELAY, (method, params) => {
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
					}
				];
			}
			return relay(method, params);
		});
		await page.setViewportSize(PHONE);
		await page.goto(`/${locale}/wallet`);
		await expect(page.getByText('Elume E2E').first()).toBeVisible({ timeout: 60_000 });
		await seedNetworkOverrides(
			page,
			CHAINS.map((c) => ({ chainId: c.chainId, rpcURL: `${STUB}/${c.chainId}` }))
		);
		await page.reload();
		await expect(page.getByText('Elume E2E').first()).toBeVisible({ timeout: 60_000 });
		await page
			.getByRole('button', { name: t('componentsUi.dock.send') })
			.first()
			.click();
		await page.getByText('ETH', { exact: true }).first().click();
		await page.getByRole('textbox', { name: t('send.recipientLabel') }).fill(RECIPIENT);
		await page.getByRole('textbox', { name: 'ETH' }).fill('0.1');
		const advance = page.getByRole('button', { name: t('send.continueBtn') });
		await expect(advance).toBeEnabled({ timeout: 60_000 });
		await advance.click();
		const confirm = page.getByTestId('send-confirm');
		await expect(confirm).toBeEnabled({ timeout: 60_000 });

		// The offer, under the confirm; nothing sent to Elume yet.
		const offer = page.getByTestId('elume-explain');
		await expect(offer).toBeVisible({ timeout: 30_000 });
		expect(elumeAsked).toEqual([]);
		await shots(page, `send-confirm-offer-${locale}`, 'elume-send');
		const signInOpened = context.waitForEvent('page');
		await offer.click();
		await signOnSignThis(
			context,
			await signInOpened,
			key,
			'Let this Vela Wallet use your Elume account.',
			null
		);
		await expect(page.getByTestId('elume-note')).toBeVisible({ timeout: 60_000 });
		log('signed in from the send confirm');

		// Elume takes a moment: the wait is said plainly (held here 5 s to see it).
		await page.route(`${ELUME}/api/v1/inspect`, async (route) => {
			await new Promise((r) => setTimeout(r, 5_000));
			await route.continue();
		});
		const popupOpened = context.waitForEvent('page');
		await press(confirm);
		const popup = await popupOpened;
		await expect(page.getByTestId('elume-waiting')).toBeVisible({ timeout: 30_000 });
		await shots(page, `send-waiting-${locale}`, 'elume-send');
		await expect(page.getByTestId('elume-block')).toBeVisible({ timeout: 120_000 });
		const said = (await page.getByTestId('elume-block').innerText()).replace(/\s+/g, ' ');
		log(`the block on the own send: ${JSON.stringify(said)}`);
		await shots(page, `send-explained-${locale}`, 'elume-send');
		const said2: string[] = [];
		page.on('console', (m) => said2.push(m.text()));
		await signOnSignThis(context, popup, key, null, `send-signthis-slip-${locale}`);
		await expect
			.poll(() => said2.some((line) => line.startsWith('[UserOp] Submitting')), { timeout: 60_000 })
			.toBe(true);
		log(
			`the operation was signed and submitted (stood-in relay); Elume was asked: ${elumeAsked.join(', ')}`
		);
		expect(elumeAsked.filter((l) => l === 'POST /api/v1/inspect').length).toBe(1);
	});
}
