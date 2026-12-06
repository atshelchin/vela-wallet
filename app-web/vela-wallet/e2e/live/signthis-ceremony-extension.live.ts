/**
 * Spec 110 D16, B48, live: a create and a sign-in through SignThis's Chrome
 * extension, by the person's choice — the quiet line "Use the extension" on
 * the flow's first card, only for an extension the core accepts; every later
 * ceremony of that flow in the extension; the account then signs there with
 * no offer. And the other ways: the line not pressed (the web page, as
 * before), no extension (no line), an extension the core does not accept (no
 * line), one set to another rpId (`wrong_rp`: the card says so, and opens it
 * again), one removed mid-flow (the card says so; the person's press opens
 * the web page).
 *
 *   VITE_VELA_RPID=getvela.app bun run dev --port 5196 --host 127.0.0.1
 *   SIGNTHIS_EXTENSION=<SignThis extension package> VELA_LIVE_URL=http://localhost:5196 \
 *     bunx playwright test -c playwright.live.config.ts e2e/live/signthis-ceremony-extension.live.ts
 *
 * `SIGNTHIS_EXTENSION` is a SignThis extension package as built (`dist/extension`
 * of the SignThis repository), or one assembled from a release's three files
 * and the same manifest — the run says which `H` it loaded. Each browser gets
 * its own copy, changed in one line of its manifest only: `getvela.app`'s host
 * permission granted at install instead of asked on a click (a headless
 * browser cannot answer Chrome's prompt). The extension's id comes from the
 * manifest's key. The "not accepted" copy also has a comment appended to its
 * `sign.html`, so its hash is no release's.
 *
 * The browser reaches the dev server, `signthis.getvela.app` and Ethereum
 * stood in for (`chain-standin.ts`: a fresh wallet is not activated, so it has
 * no code there — what the address-first sign-in reads), and nothing else.
 * An account made in one profile is added in another by its address (spec
 * 111 B13, Add a wallet). Keys are
 * made fresh by Chrome's virtual authenticator in the SignThis window.
 * Screenshots go to `CEREMONY_SHOTS` (default `e2e/live/.shots/ceremony-extension`).
 */
import { createHash } from 'node:crypto';
import {
	appendFileSync,
	cpSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test';
import { extensionBuilt, EXTENSION_DIST, extensionId } from '../extension-helpers';
import { answerChain } from './chain-standin';

const ID = 'akjipodoldpmankbgdefhiljmfjeemhl';
const EXT = `chrome-extension://${ID}`;
const SIGNTHIS = 'https://signthis.getvela.app';
const WEB_H = '624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f';
const ACCEPTED = [
	'624cc5a61d77c893e058363f7b51bd8f0b465396b88aa7fdbfcc82d8dd5e131f',
	'3226f51ea3223bd6b89af56cb2e9061fdcaa4f302c63467b993b12609bff6895'
];
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 900 };
const BASE = process.env.VELA_LIVE_URL ?? 'http://localhost:5173';
const SOURCE = process.env.SIGNTHIS_EXTENSION ?? '';
const SHOTS = process.env.CEREMONY_SHOTS ?? 'e2e/live/.shots/ceremony-extension';
const EXT_ORIGIN_HEX = Buffer.from(`"origin":"${EXT}"`).toString('hex');

test.setTimeout(8 * 60_000);
test.describe.configure({ mode: 'serial' });

const WORDS = {
	en: {
		continue: 'Continue',
		thisDevice: /^This device/,
		createWallet: 'Create Wallet',
		enterWallet: 'Enter Wallet',
		haveWallet: 'I already have a wallet',
		addAnother: 'Add another',
		line: 'Use the extension',
		gone: "The SignThis extension isn't in this browser any more. Using the web page.",
		wrongRp:
			'The SignThis extension signs for another domain. Set it to getvela.app in its settings, then try again.'
	},
	zh: {
		continue: '继续',
		thisDevice: /^这台设备/,
		createWallet: '创建钱包',
		enterWallet: '进入钱包',
		haveWallet: '我已有钱包',
		addAnother: '再添加一把',
		line: '用扩展',
		gone: '这个浏览器里已经没有 SignThis 扩展了。改用网页版。',
		wrongRp: 'SignThis 扩展签名用的是另一个域名。请在它的设置里改成 getvela.app，然后重试。'
	}
} as const;
type Locale = keyof typeof WORDS;

const cleanup: string[] = [];
test.afterAll(() => {
	for (const dir of cleanup) rmSync(dir, { recursive: true, force: true });
});

/** The SignThis package under test, copied for one browser. */
function packageCopy(kind: 'as-built' | 'not-accepted'): string {
	const dir = mkdtempSync(join(tmpdir(), 'signthis-ext-'));
	cleanup.push(dir);
	cpSync(SOURCE, dir, { recursive: true });
	const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as Record<
		string,
		unknown
	>;
	manifest.host_permissions = ['https://getvela.app/*'];
	writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest));
	if (kind === 'not-accepted') appendFileSync(join(dir, 'sign.html'), '\n<!-- not a release -->\n');
	return dir;
}

function hashOf(dir: string): string {
	return createHash('sha256')
		.update(readFileSync(join(dir, 'sign.html')))
		.digest('hex');
}

/** A throwaway profile, with SignThis's extension from `dist` (or none). */
async function browserWith(dist: string | null): Promise<BrowserContext> {
	const profileDir = mkdtempSync(join(tmpdir(), 'signthis-profile-'));
	cleanup.push(profileDir);
	return chromium.launchPersistentContext(profileDir, {
		headless: false,
		baseURL: BASE,
		viewport: PHONE,
		args: [
			'--headless=new',
			...(dist ? [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`] : [])
		]
	});
}

/** The dev server, SignThis, the Ethereum stand-in; everything else refused, and named. */
async function network(context: BrowserContext) {
	const refused = new Set<string>();
	const reached = new Set<string>();
	await context.route(/^https?:\/\//, async (route) => {
		const url = new URL(route.request().url());
		if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return route.continue();
		if (url.origin === SIGNTHIS) {
			reached.add(`${route.request().method()} ${url.pathname}`);
			return route.continue();
		}
		if (await answerChain(route)) return;
		refused.add(url.host);
		return route.abort('failed');
	});
	return { refused, reached };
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

/** Every window SignThis was opened in, by its address. */
function windows(context: BrowserContext): string[] {
	const opened: string[] = [];
	context.on('page', (p) => {
		void p
			.waitForLoadState('domcontentloaded')
			.catch(() => {})
			.then(() => opened.push(p.url()));
	});
	return opened;
}

const asks = (page: Page) =>
	page.evaluate(() => (window as unknown as { __walletPasskeyAsks: number }).__walletPasskeyAsks);

/** The card on screen, at a phone's width and a desktop's. */
async function shots(page: Page, name: string, step: (l: string) => void): Promise<void> {
	mkdirSync(SHOTS, { recursive: true });
	for (const [label, size] of [
		['390x844', PHONE],
		['1280x900', DESKTOP]
	] as const) {
		await page.setViewportSize(size);
		await page.waitForTimeout(700);
		const path = `${SHOTS}/${name}-${label}.png`;
		await page.screenshot({ path });
		step(`screenshot ${path}`);
	}
	await page.setViewportSize(PHONE);
	await page.waitForTimeout(300);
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

/** Press SignThis's button for this request (ticking any acknowledgement first). */
async function pressOnSignThis(popup: Page, name: RegExp, step: (l: string) => void) {
	const button = popup.getByRole('button', { name });
	await expect(button).toBeVisible({ timeout: 60_000 });
	step(
		`SignThis (${new URL(popup.url()).origin}) shows: ${JSON.stringify((await popup.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 240))}`
	);
	const boxes = popup.getByRole('checkbox');
	for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
	await button.click();
}

/** The create flow, up to its first card. */
async function createUntilCard(page: Page, locale: Locale, name: string) {
	const w = WORDS[locale];
	await page.goto(`/${locale}/create`);
	await page.getByRole('textbox').first().fill(name);
	const boxes = page.getByRole('checkbox');
	for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check({ force: true });
	await page.getByRole('button', { name: w.continue, exact: true }).click();
	await page.getByRole('button', { name: w.thisDevice }).first().click();
	await expect(page.getByTestId('signthis-ceremony')).toBeVisible({ timeout: 60_000 });
}

/** The sign-in flow, up to its first card. */
/**
 * Welcome → the ceremony card. With `address`, through Add a wallet (spec 111
 * B13): the address first, then "This device" — how an account made in
 * another profile is added here. Without, through Sign in.
 */
async function signInUntilCard(page: Page, locale: Locale, address?: string) {
	const w = WORDS[locale];
	await page.goto(`/${locale}`);
	const doors = page.getByTestId('signin-doors');
	await expect(async () => {
		if (!(await doors.isVisible())) {
			await page.getByRole('button', { name: w.haveWallet }).first().click();
		}
		await expect(doors).toBeVisible({ timeout: 2_000 });
	}).toPass({ timeout: 60_000 });
	if (address !== undefined) {
		await page.getByTestId('signin-add-wallet').click();
		await page.getByTestId('signin-address').getByRole('textbox').fill(address);
		await page.getByTestId('signin-address-continue').click();
		await page.getByTestId('signin-add-method').getByRole('button', { name: w.thisDevice }).click();
	} else {
		await doors.getByRole('button', { name: w.thisDevice }).click();
	}
	await expect(page.getByTestId('signthis-ceremony')).toBeVisible({ timeout: 60_000 });
}

/** The extension's own page, for its settings (rpId) or to remove it. */
async function onExtensionPage<T>(context: BrowserContext, run: (page: Page) => Promise<T>) {
	const page = await context.newPage();
	await page.goto(`${EXT}/sign.html`);
	try {
		return await run(page);
	} finally {
		if (!page.isClosed()) await page.close();
	}
}

const setRpId = (context: BrowserContext, rpId: string) =>
	onExtensionPage(context, (page) =>
		page.evaluate(
			(value) =>
				(
					window as unknown as {
						chrome: { storage: { local: { set(v: Record<string, string>): Promise<void> } } };
					}
				).chrome.storage.local.set({ rpId: value }),
			rpId
		)
	);

const stored = (page: Page) =>
	page.evaluate(() => ({
		accounts: (
			JSON.parse(localStorage.getItem('vela.accounts') ?? '[]') as {
				address: string;
				signing_venue: unknown;
			}[]
		).map((a) => ({ address: a.address, venue: a.signing_venue })),
		offered: JSON.parse(localStorage.getItem('vela.signthis.extensionOffered') ?? '[]') as string[]
	}));

/** The credential made in the extension by (a), for (b) and (c2). */
let carried: { credentialId: string; privateKey: string; userHandle?: string } | null = null;
let createdAddress = '';

test.beforeAll(() => {
	test.skip(SOURCE === '', 'SIGNTHIS_EXTENSION is not set');
	const h = hashOf(SOURCE);
	expect(ACCEPTED, `the package's sign.html (${h}) is an accepted build`).toContain(h);
	console.log(`[ceremony extension] SignThis package ${SOURCE}, H = ${h}`);
});

test('(a) create through the extension: every ceremony there, then a signature there with no offer', async () => {
	const step = (l: string) => console.log(`[ceremony extension a] ${l}`);
	const context = await browserWith(packageCopy('as-built'));
	try {
		const net = await network(context);
		await profile(context);
		const opened = windows(context);
		const page = await context.newPage();
		await createUntilCard(page, 'en', 'Ext Create');
		const line = page.getByTestId('signthis-ceremony-extension');
		await expect(line).toHaveText(WORDS.en.line, { timeout: 30_000 });
		await expect(page.getByTestId('signthis-ceremony-open')).toBeEnabled({ timeout: 60_000 });
		step(
			`card: ${JSON.stringify((await page.getByRole('dialog').last().innerText()).replace(/\s+/g, ' '))}`
		);
		await shots(page, 'card-create-line-en', step);

		const popupOpened = context.waitForEvent('page');
		await line.click();
		const popup = await popupOpened;
		const { cdp, authenticatorId } = await authenticator(context, popup);
		await popup.waitForLoadState('domcontentloaded');
		expect(popup.url()).toBe(`${EXT}/sign.html#ch=post`);
		step(`the line opened the extension in the press: ${popup.url()}`);
		await pressOnSignThis(popup, /^Create passkey$/, step);
		// The key's verification signature follows in the same window (spec 111).
		await pressOnSignThis(popup, /^Sign$/, step);
		const made = (await cdp.send('WebAuthn.getCredentials', { authenticatorId })) as {
			credentials: { credentialId: string; privateKey: string; userHandle?: string }[];
		};
		expect(made.credentials).toHaveLength(1);
		carried = made.credentials[0];
		await popup.waitForEvent('close', { timeout: 60_000 });
		step('the key and its proof made in the extension; its window closed (bye)');

		const createButton = page.getByRole('button', { name: WORDS.en.createWallet, exact: true });
		await expect(createButton).toBeEnabled({ timeout: 60_000 });
		await createButton.click();
		const enter = page.getByRole('button', { name: WORDS.en.enterWallet });
		await expect(enter).toBeVisible({ timeout: 120_000 });
		createdAddress = (await page
			.getByText(/^0x[0-9a-fA-F]{40}$/)
			.first()
			.textContent())!.trim();
		step(`account ${createdAddress}`);
		await enter.click();
		await page.waitForURL(/\/en\/wallet/);
		const record = await stored(page);
		step(`stored: ${JSON.stringify(record)}`);
		expect(record.accounts[0]?.venue).toEqual({ type: 'signthis', channel: 'extension' });
		expect(record.offered).toContain(createdAddress.toLowerCase());

		// A signature with it: in the extension, and nothing offered first.
		await page.waitForFunction(
			() => (window as unknown as { vela?: { requester?: unknown } }).vela?.requester !== undefined,
			null,
			{ timeout: 60_000 }
		);
		await page.waitForTimeout(3_000);
		await expect(page.getByTestId('signthis-offer')).toHaveCount(0);
		const message = 'Signed in the extension that made this account';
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
		await expect(page.getByTestId('signthis-offer')).toHaveCount(0);
		const second = context.waitForEvent('page');
		await confirm.click();
		const signing = await second;
		await authenticator(context, signing, carried!);
		await signing.waitForLoadState('domcontentloaded');
		expect(signing.url()).toBe(`${EXT}/sign.html#ch=post`);
		await pressOnSignThis(signing, /^Sign$/, step);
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
		expect(outcome.error).toBeNull();
		expect(String(outcome.answer)).toContain(EXT_ORIGIN_HEX);
		step('the signature: made in the extension, accepted from its origin, no offer shown');
		expect(await asks(page)).toBe(0);
		step(`SignThis windows opened: ${JSON.stringify(opened)}`);
		expect(opened.filter((u) => u.startsWith(SIGNTHIS))).toEqual([]);
		step(`signthis.getvela.app requests: ${[...net.reached].join(', ') || 'none'}`);
		step(`refused hosts: ${[...net.refused].sort().join(', ') || 'none'}`);
	} finally {
		await context.close();
	}
});

test('(b) sign in through the extension on a fresh profile: the account signs there, not offered', async () => {
	test.skip(carried === null, 'needs (a)');
	const step = (l: string) => console.log(`[ceremony extension b] ${l}`);
	const context = await browserWith(packageCopy('as-built'));
	try {
		const net = await network(context);
		await profile(context);
		const opened = windows(context);
		const page = await context.newPage();
		await signInUntilCard(page, 'en', createdAddress);
		step(`the ceremony line: ${await page.getByTestId('signthis-ceremony').innerText()}`);
		const line = page.getByTestId('signthis-ceremony-extension');
		await expect(line).toBeVisible({ timeout: 30_000 });
		await expect(page.getByTestId('signthis-ceremony-open')).toBeEnabled({ timeout: 60_000 });
		await shots(page, 'card-sign-in-line-en', step);
		const popupOpened = context.waitForEvent('page');
		await line.click();
		const popup = await popupOpened;
		await authenticator(context, popup, carried!);
		await popup.waitForLoadState('domcontentloaded');
		expect(popup.url()).toBe(`${EXT}/sign.html#ch=post`);
		await pressOnSignThis(popup, /^Sign$/, step);
		await page.waitForURL(/\/en\/wallet/, { timeout: 120_000 });
		await expect(page.getByText('Ext Create').first()).toBeVisible({ timeout: 60_000 });
		const record = await stored(page);
		step(`stored: ${JSON.stringify(record)}`);
		expect(record.accounts[0]?.address.toLowerCase()).toBe(createdAddress.toLowerCase());
		expect(record.accounts[0]?.venue).toEqual({ type: 'signthis', channel: 'extension' });
		expect(record.offered).toContain(createdAddress.toLowerCase());
		await page.waitForTimeout(3_000);
		await expect(page.getByTestId('signthis-offer')).toHaveCount(0);
		expect(await asks(page)).toBe(0);
		expect(opened.filter((u) => u.startsWith(SIGNTHIS))).toEqual([]);
		step(`SignThis windows opened: ${JSON.stringify(opened)}`);
		step(`signthis.getvela.app requests: ${[...net.reached].join(', ') || 'none'}`);
	} finally {
		await context.close();
	}
});

test('(c) the line not pressed: create and sign-in on the web page, as before; the offer comes on the wallet', async () => {
	test.skip(carried === null, 'needs (a)');
	const step = (l: string) => console.log(`[ceremony extension c] ${l}`);
	const context = await browserWith(packageCopy('as-built'));
	try {
		const net = await network(context);
		await profile(context);
		const opened = windows(context);
		const page = await context.newPage();
		// A create: the line is there, the button is pressed.
		await createUntilCard(page, 'en', 'Web Create');
		await expect(page.getByTestId('signthis-ceremony-extension')).toBeVisible({ timeout: 30_000 });
		const open = page.getByTestId('signthis-ceremony-open');
		await expect(open).toBeEnabled({ timeout: 60_000 });
		const popupOpened = context.waitForEvent('page');
		await open.click();
		const popup = await popupOpened;
		await authenticator(context, popup);
		await popup.waitForLoadState('domcontentloaded');
		expect(popup.url()).toBe(`${SIGNTHIS}/b/${WEB_H}/sign.html#ch=post`);
		await pressOnSignThis(popup, /^Create passkey$/, step);
		await pressOnSignThis(popup, /^Sign$/, step);
		await popup.waitForEvent('close', { timeout: 60_000 });
		await page.getByRole('button', { name: WORDS.en.createWallet, exact: true }).click();
		const enter = page.getByRole('button', { name: WORDS.en.enterWallet });
		await expect(enter).toBeVisible({ timeout: 120_000 });
		await enter.click();
		await page.waitForURL(/\/en\/wallet/);
		const made = await stored(page);
		step(`stored after a create on the web page: ${JSON.stringify(made)}`);
		expect(made.accounts[0]?.venue).toEqual({ type: 'in_vela' });
		expect(made.offered).toEqual([]);
		// D13, unchanged: the offer on the wallet.
		await expect(page.getByTestId('signthis-offer')).toBeVisible({ timeout: 60_000 });
		step('the once-per-account offer appears for it (D13)');
		await page.getByTestId('signthis-offer-keep').click();

		// A sign-in of (a)'s account in the same browser: the button again.
		await page.evaluate(() => {
			localStorage.removeItem('vela.accounts');
			localStorage.removeItem('vela.activeAccountIndex');
		});
		await signInUntilCard(page, 'en', createdAddress);
		await expect(page.getByTestId('signthis-ceremony-extension')).toBeVisible({ timeout: 30_000 });
		const openIn = page.getByTestId('signthis-ceremony-open');
		await expect(openIn).toBeEnabled({ timeout: 60_000 });
		const again = context.waitForEvent('page');
		await openIn.click();
		const signIn = await again;
		await authenticator(context, signIn, carried!);
		await signIn.waitForLoadState('domcontentloaded');
		expect(signIn.url()).toBe(`${SIGNTHIS}/b/${WEB_H}/sign.html#ch=post`);
		await pressOnSignThis(signIn, /^Sign$/, step);
		await page.waitForURL(/\/en\/wallet/, { timeout: 120_000 });
		const found = await stored(page);
		step(`stored after a sign-in on the web page: ${JSON.stringify(found)}`);
		expect(
			found.accounts.find((a) => a.address.toLowerCase() === createdAddress.toLowerCase())?.venue
		).toEqual({
			type: 'in_vela'
		});
		expect(await asks(page)).toBe(0);
		step(`SignThis windows opened: ${JSON.stringify(opened)}`);
		expect(opened.filter((u) => u.startsWith(EXT))).toEqual([]);
		step(`signthis.getvela.app requests: ${[...net.reached].join(', ')}`);
	} finally {
		await context.close();
	}
});

test('(d) no extension installed, and (e) one the core does not accept: no line, nothing said', async () => {
	const step = (l: string) => console.log(`[ceremony extension d/e] ${l}`);
	for (const [label, dist] of [
		['no extension', null],
		['an extension the core does not accept', packageCopy('not-accepted')]
	] as const) {
		if (dist) step(`not-accepted copy: sign.html H = ${hashOf(dist)}`);
		const context = await browserWith(dist);
		try {
			await network(context);
			await profile(context);
			const page = await context.newPage();
			for (const flow of ['create', 'sign-in'] as const) {
				if (flow === 'create') await createUntilCard(page, 'en', 'No Line');
				else await signInUntilCard(page, 'en');
				await expect(page.getByTestId('signthis-ceremony-open')).toBeEnabled({ timeout: 60_000 });
				await page.waitForTimeout(3_000);
				await expect(page.getByTestId('signthis-ceremony-extension')).toHaveCount(0);
				await expect(page.getByTestId('signthis-door-notice')).toHaveCount(0);
				step(
					`${label}, ${flow}: card ${JSON.stringify((await page.getByRole('dialog').last().innerText()).replace(/\s+/g, ' '))} — no line`
				);
				if (flow === 'create')
					await shots(page, `card-create-no-line-${dist ? 'unaccepted' : 'absent'}-en`, step);
			}
		} finally {
			await context.close();
		}
	}
});

test('(f) the extension set to another rpId: the card says so; set right, the same card opens it again', async () => {
	const step = (l: string) => console.log(`[ceremony extension f] ${l}`);
	for (const locale of ['en', 'zh'] as const) {
		const context = await browserWith(packageCopy('as-built'));
		try {
			await network(context);
			await profile(context);
			await setRpId(context, 'example.org');
			step(`${locale}: the extension's rpId set to example.org`);
			const page = await context.newPage();
			await createUntilCard(page, locale, 'Wrong Rp');
			const line = page.getByTestId('signthis-ceremony-extension');
			await expect(line).toBeVisible({ timeout: 30_000 });
			if (locale === 'zh') {
				await expect(page.getByTestId('signthis-ceremony-open')).toBeEnabled({ timeout: 60_000 });
				await shots(page, 'card-create-line-zh', step);
			}
			const first = context.waitForEvent('page');
			await line.click();
			const refusing = await first;
			await refusing.waitForLoadState('domcontentloaded').catch(() => {});
			const said = page.getByTestId('signthis-ceremony-wrong-rp');
			await expect(said).toHaveText(WORDS[locale].wrongRp, { timeout: 60_000 });
			await expect(page.getByTestId('signthis-ceremony-extension')).toHaveCount(0);
			const open = page.getByTestId('signthis-ceremony-open');
			await expect(open).toBeEnabled({ timeout: 60_000 });
			step(
				`${locale}: card after the refusal: ${JSON.stringify((await page.getByRole('dialog').last().innerText()).replace(/\s+/g, ' '))}`
			);
			await shots(page, `card-wrong-rp-${locale}`, step);
			if (locale === 'zh') continue;
			await setRpId(context, 'getvela.app');
			await page.bringToFront();
			const second = context.waitForEvent('page');
			await open.click();
			const popup = await second;
			await authenticator(context, popup);
			await popup.waitForLoadState('domcontentloaded');
			expect(popup.url()).toBe(`${EXT}/sign.html#ch=post`);
			await pressOnSignThis(popup, /^Create passkey$/, step);
			await pressOnSignThis(popup, /^Sign$/, step);
			await popup.waitForEvent('close', { timeout: 60_000 });
			await expect(
				page.getByRole('button', { name: WORDS.en.createWallet, exact: true })
			).toBeEnabled({ timeout: 60_000 });
			step('set back to getvela.app: the same card opened the extension and the key was made');
			expect(await asks(page)).toBe(0);
		} finally {
			await context.close();
		}
	}
});

test('(g) the extension removed mid-flow: the card says so, and only the press opens the web page', async () => {
	const step = (l: string) => console.log(`[ceremony extension g] ${l}`);
	for (const locale of ['en', 'zh'] as const) {
		const w = WORDS[locale];
		const context = await browserWith(packageCopy('as-built'));
		try {
			const net = await network(context);
			await profile(context);
			const opened = windows(context);
			const page = await context.newPage();
			await createUntilCard(page, locale, 'Gone Midway');
			const line = page.getByTestId('signthis-ceremony-extension');
			await expect(line).toBeVisible({ timeout: 30_000 });
			const first = context.waitForEvent('page');
			await line.click();
			const popup = await first;
			await authenticator(context, popup);
			await popup.waitForLoadState('domcontentloaded');
			expect(popup.url()).toBe(`${EXT}/sign.html#ch=post`);
			await pressOnSignThis(popup, /^Create passkey$/, step);
			await pressOnSignThis(popup, /^Sign$/, step);
			await popup.waitForEvent('close', { timeout: 60_000 });
			step(`${locale}: the first key made in the extension`);

			// The extension removed, as the person would from Chrome's menu.
			await onExtensionPage(context, async (ext) => {
				await ext
					.evaluate(() =>
						(
							window as unknown as {
								chrome: { management: { uninstallSelf(o: unknown): Promise<void> } };
							}
						).chrome.management.uninstallSelf({ showConfirmDialog: false })
					)
					.catch(() => {});
			}).catch(() => {});
			await page.bringToFront();
			const gone = await page.evaluate(
				(url) =>
					fetch(url, { cache: 'no-store' }).then(
						(r) => `served ${r.status}`,
						() => 'not served'
					),
				`${EXT}/sign.html`
			);
			step(`${locale}: the extension removed; its page is ${gone}`);
			expect(gone).toBe('not served');

			// A second key, in the same flow.
			await page.getByRole('button', { name: w.addAnother }).first().click();
			await page.getByRole('button', { name: w.thisDevice }).first().click();
			const notice = page.getByTestId('signthis-door-notice');
			await expect(notice).toHaveText(w.gone, { timeout: 60_000 });
			await expect(page.getByTestId('signthis-ceremony-extension')).toHaveCount(0);
			const open = page.getByTestId('signthis-ceremony-open');
			await expect(open).toBeEnabled({ timeout: 60_000 });
			const before = opened.length;
			await page.waitForTimeout(3_000);
			expect(opened.length, 'nothing opened by itself').toBe(before);
			step(
				`${locale}: card: ${JSON.stringify((await page.getByRole('dialog').last().innerText()).replace(/\s+/g, ' '))}`
			);
			await shots(page, `card-extension-gone-${locale}`, step);
			if (locale === 'zh') continue;
			const second = context.waitForEvent('page');
			await open.click();
			const web = await second;
			await authenticator(context, web);
			await web.waitForLoadState('domcontentloaded');
			expect(web.url()).toBe(`${SIGNTHIS}/b/${WEB_H}/sign.html#ch=post`);
			await pressOnSignThis(web, /^Create passkey$/, step);
			await pressOnSignThis(web, /^Sign$/, step);
			await web.waitForEvent('close', { timeout: 60_000 });
			step('the person pressed: the second key made on the web page');
			await page.getByRole('button', { name: w.createWallet, exact: true }).click();
			const enter = page.getByRole('button', { name: w.enterWallet });
			await expect(enter).toBeVisible({ timeout: 120_000 });
			await enter.click();
			await page.waitForURL(/\/en\/wallet/);
			const record = await stored(page);
			step(`stored: ${JSON.stringify(record)}`);
			// The flow moved to the web page by the person's press: saved as before.
			expect(record.accounts[0]?.venue).toEqual({ type: 'in_vela' });
			expect(await asks(page)).toBe(0);
			step(`SignThis windows opened: ${JSON.stringify(opened)}`);
			step(`signthis.getvela.app requests: ${[...net.reached].join(', ')}`);
		} finally {
			await context.close();
		}
	}
});

test('(h) Vela’s Chrome extension: the same card, and a create through the SignThis extension from its page', async () => {
	test.skip(!extensionBuilt(), 'extension/dist is missing — run `bun run build:extension`');
	const step = (l: string) => console.log(`[ceremony extension h] ${l}`);
	const vela = extensionId();
	const signthis = packageCopy('as-built');
	const profileDir = mkdtempSync(join(tmpdir(), 'signthis-profile-'));
	cleanup.push(profileDir);
	const context = await chromium.launchPersistentContext(profileDir, {
		headless: false,
		viewport: PHONE,
		args: [
			'--headless=new',
			`--disable-extensions-except=${EXTENSION_DIST},${signthis}`,
			`--load-extension=${EXTENSION_DIST},${signthis}`
		]
	});
	try {
		const net = await network(context);
		await context.addInitScript((id) => {
			if (location.protocol !== 'chrome-extension:' || location.hostname !== id) return;
			localStorage.setItem('vela.intro.seen', String(Date.now()));
			localStorage.setItem('vela.launch.played', String(Date.now()));
		}, vela);
		const opened = windows(context);
		const page = await context.newPage();
		await page.goto(`chrome-extension://${vela}/en/create.html`);
		await page.getByRole('textbox').first().fill('Vela Ext');
		const boxes = page.getByRole('checkbox');
		for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check({ force: true });
		await page.getByRole('button', { name: WORDS.en.continue, exact: true }).click();
		await page.getByRole('button', { name: WORDS.en.thisDevice }).first().click();
		await expect(page.getByTestId('signthis-ceremony')).toBeVisible({ timeout: 60_000 });
		await expect(page.getByTestId('signthis-ceremony-open')).toBeEnabled({ timeout: 60_000 });
		const found = await page.evaluate(
			(url) =>
				fetch(url, { cache: 'no-store' }).then(
					(r) => `served ${r.status}`,
					(e: Error) => `not served (${e.message})`
				),
			`${EXT}/sign.html`
		);
		step(`from Vela's extension page, SignThis's sign.html is ${found}`);
		const line = page.getByTestId('signthis-ceremony-extension');
		await expect(line).toBeVisible({ timeout: 30_000 });
		step(
			`card in Vela's extension: ${JSON.stringify((await page.getByRole('dialog').last().innerText()).replace(/\s+/g, ' '))}`
		);
		await shots(page, 'card-create-line-vela-extension-en', step);
		const popupOpened = context.waitForEvent('page');
		await line.click();
		const popup = await popupOpened;
		await authenticator(context, popup);
		await popup.waitForLoadState('domcontentloaded');
		expect(popup.url()).toBe(`${EXT}/sign.html#ch=post`);
		await pressOnSignThis(popup, /^Create passkey$/, step);
		await pressOnSignThis(popup, /^Sign$/, step);
		await popup.waitForEvent('close', { timeout: 60_000 });
		const createButton = page.getByRole('button', { name: WORDS.en.createWallet, exact: true });
		await expect(createButton).toBeEnabled({ timeout: 60_000 });
		await createButton.click();
		const enter = page.getByRole('button', { name: WORDS.en.enterWallet });
		await expect(enter).toBeVisible({ timeout: 120_000 });
		await enter.click();
		await page.waitForURL(/\/en\/wallet/);
		const record = await stored(page);
		step(`stored in Vela's extension: ${JSON.stringify(record)}`);
		expect(record.accounts[0]?.venue).toEqual({ type: 'signthis', channel: 'extension' });
		expect(opened.filter((u) => u.startsWith(SIGNTHIS))).toEqual([]);
		step(
			`SignThis windows opened: ${JSON.stringify(opened.filter((u) => u.includes('sign.html')))}`
		);
		step(`signthis.getvela.app requests: ${[...net.reached].join(', ') || 'none'}`);
	} finally {
		await context.close();
	}
});
