/**
 * Spec 110 step 3, second half, live: the ceremonies of a `getvela.app`
 * account go to the REAL SignThis page at
 * `https://signthis.getvela.app/b/<H>/sign.html` — creating the account's
 * passkey (and its membership proof, in the same window), then a signature
 * with it; and finding that account again on a fresh browser profile. Each
 * ceremony is the wallet's one line and one button, the window opened in that
 * press, and an answer the core accepted. The wallet never calls
 * `navigator.credentials` itself (counted).
 *
 *   bun run dev --port 5173
 *   bunx playwright test -c playwright.live.config.ts e2e/live/signthis-ceremony.live.ts
 *
 * The dev server is `localhost`; the wallet's rpId is pinned to `getvela.app`
 * by its existing seam (`__VELA_WEBAUTHN_PROXY_RPID__`), as on Vela's hosts.
 * The browser reaches the dev server and `signthis.getvela.app` and nothing
 * else: the key index (registry) is stood in for here, in memory — it
 * computes the member challenge exactly as the registry contract does
 * (`keccak256(abi.encode(chainId, registry, rpId, publicKey,
 * keccak256(abi.encode(groupPublicKey, attestation))))`), so SignThis, which
 * builds the same challenge from the core's recipe, signs it. Keys are made
 * fresh by Chrome's virtual authenticator in the SignThis window.
 */
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { expect, test, type BrowserContext, type Page, type Route } from '@playwright/test';

const SHOTS = 'e2e/live/.shots/signthis';
const H = '3226f51ea3223bd6b89af56cb2e9061fdcaa4f302c63467b993b12609bff6895';
const SIGNTHIS = 'https://signthis.getvela.app';
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 900 };
const ORIGIN_HEX = Buffer.from('"origin":"https://signthis.getvela.app"').toString('hex');
/** The registry deployment the stand-in index names (`/api/health`). */
const REGISTRY_CHAIN = 100;
const REGISTRY_CONTRACT = '0x' + '5e'.repeat(20);
/**
 * The key index, set as the profile's own (Settings → Service Endpoints): a
 * test build refuses to write to the live one, and it is answered here.
 */
const INDEX_HOST = 'index.signthis-live.test';

test.setTimeout(8 * 60_000);

type Core = { keccak256: (b: Uint8Array) => Uint8Array };
let core: Core | null = null;
async function loadCore(): Promise<Core> {
	if (core) return core;
	const loader = pathToFileURL(
		fileURLToPath(new URL('../../../../rust/scripts/load-wasm-node.mjs', import.meta.url))
	).href;
	const { loadShippedCore } = (await import(loader)) as { loadShippedCore: () => Promise<Core> };
	core = await loadShippedCore();
	return core;
}

const strip = (h: string) => (h.startsWith('0x') ? h.slice(2) : h);
const word = (n: bigint | number) => BigInt(n).toString(16).padStart(64, '0');
const padRight = (hex: string) => hex + '0'.repeat((64 - (hex.length % 64)) % 64);

/** `abi.encode` of (head-typed) values: `uint`, `addr`, `b32` static; `bytes`, `string` dynamic. */
function abiEncode(
	items: { t: 'uint' | 'addr' | 'b32' | 'bytes' | 'string'; v: string | bigint }[]
) {
	let head = '';
	let tail = '';
	const headSize = items.length * 32;
	for (const item of items) {
		if (item.t === 'uint') head += word(item.v as bigint);
		else if (item.t === 'addr')
			head += strip(item.v as string)
				.toLowerCase()
				.padStart(64, '0');
		else if (item.t === 'b32') head += strip(item.v as string);
		else {
			const hex =
				item.t === 'string'
					? Buffer.from(item.v as string, 'utf8').toString('hex')
					: strip(item.v as string);
			head += word(headSize + tail.length / 2);
			tail += word(hex.length / 2) + padRight(hex);
		}
	}
	return Buffer.from(head + tail, 'hex');
}

async function keccakHex(bytes: Uint8Array): Promise<string> {
	return '0x' + Buffer.from((await loadCore()).keccak256(bytes)).toString('hex');
}

/** The registry contract's member challenge (`memberBindingFor`). */
async function memberChallenge(
	rpId: string,
	publicKey: string,
	groupPublicKey: string,
	attestation: string
) {
	const binding = await keccakHex(
		abiEncode([
			{ t: 'bytes', v: groupPublicKey },
			{ t: 'bytes', v: attestation || '0x' }
		])
	);
	return keccakHex(
		abiEncode([
			{ t: 'uint', v: BigInt(REGISTRY_CHAIN) },
			{ t: 'addr', v: REGISTRY_CONTRACT },
			{ t: 'string', v: rpId },
			{ t: 'bytes', v: publicKey },
			{ t: 'b32', v: binding }
		])
	);
}

interface Registered {
	rpId: string;
	metadata: string;
	groupPublicKey: string;
	members: {
		publicKey: string;
		attestation?: string;
		credentialId?: string;
		authenticatorAttachment?: string;
		transports?: string;
	}[];
}

/** The key index, in memory: what this run registered, and nothing else. */
const index: Registered[] = [];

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
	if (url.pathname === '/api/health') {
		return json({
			service: 'webauthn-p256-publickey-index',
			status: 'ok',
			chainId: REGISTRY_CHAIN,
			domainRegistry: REGISTRY_CONTRACT
		});
	}
	if (url.pathname === '/api/challenge') {
		const body = request.postDataJSON() as {
			rpId: string;
			groupPublicKey: string;
			publicKey?: string;
			attestation?: string;
			members?: { publicKey: string; attestation?: string }[];
		};
		const value = (hex: string) => ({
			challenge: hex,
			challengeBase64url: Buffer.from(strip(hex), 'hex').toString('base64url')
		});
		if (body.members === undefined) {
			return json(
				value(
					await memberChallenge(
						body.rpId,
						body.publicKey!,
						body.groupPublicKey,
						body.attestation ?? ''
					)
				)
			);
		}
		const members = await Promise.all(
			body.members.map(async (m) => ({
				publicKey: m.publicKey,
				...value(
					await memberChallenge(body.rpId, m.publicKey, body.groupPublicKey, m.attestation ?? '')
				)
			}))
		);
		return json({
			contentHash: '0x' + '00'.repeat(32),
			groupChallenge: value(await keccakHex(Buffer.from(body.groupPublicKey, 'utf8'))),
			members
		});
	}
	if (url.pathname === '/api/register') {
		index.push(request.postDataJSON() as Registered);
		return json({ status: 'done', id: String(index.length) });
	}
	if (url.pathname.startsWith('/api/task/')) return json({ id: '1', status: 'done' });
	if (url.pathname === '/api/query') {
		const key = url.searchParams.get('publicKey');
		const unit = url.searchParams.get('unitId');
		if (key !== null) {
			const ids = index.flatMap((u, i) =>
				u.members.some((m) => strip(m.publicKey).toLowerCase() === strip(key).toLowerCase())
					? [i + 1]
					: []
			);
			return json({
				entry: ids.length > 0 ? { publicKey: key } : null,
				groups: { total: ids.length, unitIds: ids }
			});
		}
		const found = unit === null ? undefined : index[Number(unit) - 1];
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

/** The dev server, SignThis, and the stand-in index; everything else refused and named. */
async function network(context: BrowserContext) {
	const refused = new Set<string>();
	const reached = new Set<string>();
	const indexed = new Set<string>();
	await context.route(/^https?:\/\//, async (route) => {
		const url = new URL(route.request().url());
		if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return route.continue();
		if (url.origin === SIGNTHIS) {
			reached.add(`${route.request().method()} ${url.pathname}`);
			return route.continue();
		}
		if (url.host === INDEX_HOST) {
			indexed.add(`${route.request().method()} ${url.pathname}`);
			return answerIndex(route);
		}
		refused.add(url.host);
		return route.abort('failed');
	});
	return { refused, reached, indexed };
}

/** The wallet's rpId pinned to getvela.app; no splash; its own passkey calls counted. */
async function profile(context: BrowserContext): Promise<void> {
	await context.addInitScript(() => {
		if (location.hostname !== 'localhost') return;
		(window as unknown as { __VELA_WEBAUTHN_PROXY_RPID__?: string }).__VELA_WEBAUTHN_PROXY_RPID__ =
			'getvela.app';
		localStorage.setItem('vela.intro.seen', String(Date.now()));
		localStorage.setItem('vela.launch.played', String(Date.now()));
		localStorage.setItem('vela.dev.console', '1');
		const endpoints = JSON.parse(localStorage.getItem('vela.serviceEndpoints') ?? '{}');
		if (endpoints.passkeyIndexURL === undefined) {
			endpoints.passkeyIndexURL = 'https://index.signthis-live.test';
			localStorage.setItem('vela.serviceEndpoints', JSON.stringify(endpoints));
		}
		const w = window as unknown as { __walletPasskeyAsks: number };
		w.__walletPasskeyAsks = 0;
		const credentials = navigator.credentials;
		if (!credentials) return;
		const get = credentials.get.bind(credentials);
		const create = credentials.create.bind(credentials);
		credentials.get = (o?: CredentialRequestOptions) => {
			w.__walletPasskeyAsks += 1;
			return get(o);
		};
		credentials.create = (o?: CredentialCreationOptions) => {
			w.__walletPasskeyAsks += 1;
			return create(o);
		};
	});
}

/** Both widths of what is on screen now. */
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

/** A virtual authenticator in the SignThis window — optionally holding `credential`. */
async function authenticator(
	context: BrowserContext,
	popup: Page,
	credential?: { credentialId: string; privateKey: string; userHandle?: string }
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
			automaticPresenceSimulation: true,
			defaultBackupEligibility: true,
			defaultBackupState: true
		}
	});
	if (credential) {
		await cdp.send('WebAuthn.addCredential', {
			authenticatorId,
			credential: {
				credentialId: credential.credentialId,
				isResidentCredential: true,
				rpId: 'getvela.app',
				privateKey: credential.privateKey,
				userHandle: credential.userHandle,
				signCount: 1
			}
		});
	}
	return { cdp, authenticatorId };
}

/** Press SignThis's button for this request (check any acknowledgement first). */
async function pressOnSignThis(popup: Page, name: RegExp, step: (l: string) => void, shot: string) {
	const button = popup.getByRole('button', { name });
	await expect(button).toBeVisible({ timeout: 60_000 });
	mkdirSync(SHOTS, { recursive: true });
	await popup.screenshot({ path: `${SHOTS}/${shot}.png` });
	step(
		`SignThis shows: ${JSON.stringify((await popup.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 400))}`
	);
	const boxes = popup.getByRole('checkbox');
	for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
	const label = await button.innerText();
	await button.click();
	step(`pressed "${label}" on SignThis`);
}

const asks = (page: Page) =>
	page.evaluate(() => (window as unknown as { __walletPasskeyAsks: number }).__walletPasskeyAsks);

/** The credential made in profile 1, carried to profile 2 (a synced passkey). */
let carried: { credentialId: string; privateKey: string; userHandle?: string } | null = null;
let createdAddress = '';

test.describe.configure({ mode: 'serial' });

test('(a) a new account: its passkey and its proof made on SignThis, then a signature with it', async ({
	context,
	page
}) => {
	const step = (l: string) => console.log(`[signthis ceremony a] ${l}`);
	const net = await network(context);
	await profile(context);
	await page.setViewportSize(PHONE);
	await page.goto('/en/create');
	await page.getByRole('textbox').first().fill('Ceremony');
	const boxes = page.getByRole('checkbox');
	for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check({ force: true });
	await page.getByRole('button', { name: 'Continue', exact: true }).click();
	await page.getByRole('button', { name: /^This device/ }).click();

	// The ceremony's line and its one button.
	const open = page.getByTestId('signthis-ceremony-open');
	await expect(page.getByTestId('signthis-ceremony')).toHaveText(
		'Create your passkey in SignThis.',
		{
			timeout: 60_000
		}
	);
	await expect(open).toBeEnabled({ timeout: 30_000 });
	expect([...net.reached]).toContain(`GET /b/${H}/sign.html`);
	// Stage 3: the key list under the sheet says where the key is made — never
	// the wallet's own system prompt, which is not raised.
	await expect(page.getByText('Confirm in the SignThis window.')).toBeVisible();
	await expect(page.getByText('Confirm in the system prompt.')).toHaveCount(0);
	for (const p of await shots(page, 'f-ceremony-create')) step(`screenshot ${p}`);
	const popupOpened = context.waitForEvent('page');
	await open.click();
	const popup = await popupOpened;
	const { cdp, authenticatorId } = await authenticator(context, popup);
	await popup.waitForLoadState('domcontentloaded');
	expect(popup.url()).toBe(`${SIGNTHIS}/b/${H}/sign.html#ch=post`);
	step(`SignThis opened in the press at ${popup.url()}`);
	await pressOnSignThis(popup, /^Create passkey$/, step, 'f-signthis-create');

	// The membership proof follows in the same window, with no second press.
	await pressOnSignThis(popup, /^Sign$/, step, 'f-signthis-member-proof');
	const made = (await cdp.send('WebAuthn.getCredentials', { authenticatorId })) as {
		credentials: { credentialId: string; privateKey: string; userHandle?: string }[];
	};
	expect(made.credentials).toHaveLength(1);
	carried = made.credentials[0];
	await popup.waitForEvent('close', { timeout: 60_000 });
	step('the window closed after the proof (bye)');

	// The key and its proof are made: the wallet is created (published to the index).
	const createButton = page.getByRole('button', { name: 'Create Wallet', exact: true });
	await expect(createButton).toBeEnabled({ timeout: 60_000 });
	for (const p of await shots(page, 'f-ceremony-key-made')) step(`screenshot ${p}`);
	await createButton.click();
	const enter = page.getByRole('button', { name: 'Enter Wallet' });
	await expect(enter).toBeVisible({ timeout: 120_000 });
	createdAddress = (await page
		.getByText(/^0x[0-9a-fA-F]{40}$/)
		.first()
		.textContent())!.trim();
	step(`account ${createdAddress}; registered in the stand-in index: ${index.length}`);
	expect(index).toHaveLength(1);
	expect(index[0].rpId).toBe('getvela.app');
	await enter.click();
	await page.waitForURL(/\/en\/wallet/);
	const stored = await page.evaluate(() => localStorage.getItem('vela.accounts'));
	step(
		`stored record: ${stored?.replace(/"(public_key_hex|attestation[^"]*)":"[0-9a-f]+"/g, '"$1":"…"').slice(0, 400)}`
	);

	// A signature with it: a site's personal_sign through the dev requester.
	await page.waitForFunction(
		() => (window as unknown as { vela?: { requester?: unknown } }).vela?.requester !== undefined,
		null,
		{ timeout: 60_000 }
	);
	const message = 'Signed with a passkey made on SignThis';
	await page.evaluate(
		([m, a]) => {
			const w = window as unknown as {
				vela: { requester: { fire(method: string, params: unknown[]): Promise<unknown> } };
				__answer?: unknown;
				__error?: unknown;
			};
			void w.vela.requester
				.fire('personal_sign', [m, a])
				.then((r) => (w.__answer = r))
				.catch((e) => (w.__error = e));
		},
		['0x' + Buffer.from(message, 'utf8').toString('hex'), createdAddress] as const
	);
	const confirm = page.getByTestId('signing-confirm');
	await expect(confirm).toBeEnabled({ timeout: 60_000 });
	const second = context.waitForEvent('page');
	await confirm.click();
	const signing = await second;
	const again = await authenticator(context, signing, carried!);
	void again;
	await pressOnSignThis(signing, /^Sign$/, step, 'f-signthis-first-signature');
	await page.waitForFunction(
		() => {
			const w = window as unknown as { __answer?: unknown; __error?: unknown };
			return w.__answer !== undefined || w.__error !== undefined;
		},
		null,
		{ timeout: 60_000 }
	);
	const outcome = await page.evaluate(() => {
		const w = window as unknown as { __answer?: unknown; __error?: { message?: string } };
		return { answer: w.__answer, error: w.__error?.message ?? null };
	});
	step(`the site's answer: ${JSON.stringify(outcome).slice(0, 200)}…`);
	expect(outcome.error).toBeNull();
	expect(String(outcome.answer)).toContain(ORIGIN_HEX);
	expect(await asks(page)).toBe(0);
	step('the wallet asked no passkey itself');
	step(`index requests: ${[...net.indexed].join(', ')}`);
	step(`refused hosts: ${[...net.refused].sort().join(', ') || 'none'}`);
});

test('(b) the same account found on a fresh profile: sign-in on SignThis', async ({ browser }) => {
	test.skip(carried === null, 'needs (a)');
	const step = (l: string) => console.log(`[signthis ceremony b] ${l}`);
	const context = await browser.newContext({
		baseURL: process.env.VELA_LIVE_URL ?? 'http://localhost:5173'
	});
	try {
		const net = await network(context);
		await profile(context);
		const page = await context.newPage();
		await page.setViewportSize(PHONE);
		await page.goto('/en');
		const thisDevice = page.getByRole('button', { name: /^This device/ });
		// The page hydrates first: press until its three ways in are drawn.
		await expect(async () => {
			if (!(await thisDevice.isVisible())) {
				await page.getByRole('button', { name: 'I already have a wallet' }).first().click();
			}
			await expect(thisDevice).toBeVisible({ timeout: 2_000 });
		}).toPass({ timeout: 60_000 });
		await thisDevice.click();
		const open = page.getByTestId('signthis-ceremony-open');
		await expect(page.getByTestId('signthis-ceremony')).toHaveText(
			'Find your account in SignThis.',
			{
				timeout: 60_000
			}
		);
		await expect(open).toBeEnabled({ timeout: 30_000 });
		for (const p of await shots(page, 'f-ceremony-sign-in')) step(`screenshot ${p}`);
		const popupOpened = context.waitForEvent('page');
		await open.click();
		const popup = await popupOpened;
		await authenticator(context, popup, carried!);
		await popup.waitForLoadState('domcontentloaded');
		expect(popup.url()).toBe(`${SIGNTHIS}/b/${H}/sign.html#ch=post`);
		await pressOnSignThis(popup, /^Sign$/, step, 'f-signthis-sign-in');
		await page.waitForURL(/\/en\/wallet/, { timeout: 120_000 });
		await expect(page.getByText('Ceremony').first()).toBeVisible({ timeout: 60_000 });
		const found = await page.evaluate(
			() =>
				(JSON.parse(localStorage.getItem('vela.accounts') ?? '[]') as { address: string }[])[0]
					?.address
		);
		step(`found ${found}; created ${createdAddress}`);
		expect(found?.toLowerCase()).toBe(createdAddress.toLowerCase());
		expect(await asks(page)).toBe(0);
		step('the wallet asked no passkey itself');
		step(`index requests: ${[...net.indexed].join(', ')}`);
		step(`refused hosts: ${[...net.refused].sort().join(', ') || 'none'}`);
	} finally {
		await context.close();
	}
});

test('(c) a ceremony whose page fails its check: what failed and Try again — never recovery', async ({
	browser
}) => {
	const step = (l: string) => console.log(`[signthis ceremony c] ${l}`);
	const context = await browser.newContext({
		baseURL: process.env.VELA_LIVE_URL ?? 'http://localhost:5173'
	});
	try {
		let refuse = true;
		await context.route(/^https?:\/\//, (route) => {
			const url = new URL(route.request().url());
			if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return route.continue();
			if (url.origin === SIGNTHIS)
				return refuse ? route.abort('connectionrefused') : route.continue();
			return route.abort('failed');
		});
		await profile(context);
		const page = await context.newPage();
		await page.setViewportSize(PHONE);
		await page.goto('/en/create');
		await page.getByRole('textbox').first().fill('Ceremony');
		const boxes = page.getByRole('checkbox');
		for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check({ force: true });
		await page.getByRole('button', { name: 'Continue', exact: true }).click();
		await page.getByRole('button', { name: /^This device/ }).click();
		const failed = page.getByTestId('signthis-door-failed');
		await expect(failed).toBeVisible({ timeout: 60_000 });
		step(
			`the ceremony sheet says: ${JSON.stringify((await failed.innerText()).replace(/\s+/g, ' '))}`
		);
		await expect(page.getByTestId('signthis-ceremony-open')).toHaveCount(0);
		for (const p of await shots(page, 'f-ceremony-check-failed')) step(`screenshot ${p}`);
		// Past three spaced tries: a ceremony is not recovery — no offer, ever.
		await page.waitForTimeout(30_000);
		await expect(page.getByTestId('signthis-recovery-use')).toHaveCount(0);
		// The page back: Try again, and the one button returns.
		refuse = false;
		await page.getByTestId('signthis-door-retry').click();
		await expect(page.getByTestId('signthis-ceremony-open')).toBeEnabled({ timeout: 60_000 });
		step('Try again with the page back: the button is open again; no window was opened before');
		expect(await asks(page)).toBe(0);
	} finally {
		await context.close();
	}
});
