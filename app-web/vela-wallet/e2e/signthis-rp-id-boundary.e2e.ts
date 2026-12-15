/**
 * Spec 114 (verification): every new passkey has the rpId `signthis.getvela.app` (owner,
 * 2026-12-15, option C). This suite shows what the BROWSER ALONE does about it — no zone rule,
 * no header: the same hermetic world as `signing-boundary.e2e.ts` (`e2e/zone/edge.ts`), with the
 * zone's controls turned off unless a test says otherwise, the wallet's build compromised (the
 * attacker's module injected, its own `Permissions-Policy` allowing passkeys, no page CSP), and
 * Chrome's virtual authenticator holding a `signthis.getvela.app` credential and a legacy
 * `getvela.app` one in every page.
 *
 * Item 5: from `wallet.getvela.app` — the direct call, an `about:blank` popup, a `blob:` popup and
 * a `blob:` navigation (spec 113's holes N1b and N1c), a `srcdoc` iframe, a page a service worker
 * serves — from the apex and from another subdomain, `get`/`create` for rpId
 * `signthis.getvela.app` fail with `SecurityError` and the authenticator is never used. Controls:
 * `https://signthis.getvela.app` gets a verifying assertion; so does a host UNDER it
 * (`x.signthis.getvela.app`), which is why the inventory must have none
 * (`scripts/ops/check-signing-boundary.mjs`, `namesUnderSigningHost`).
 *
 * Item 6: `https://signthis.getvela.app/.well-known/webauthn`. Control: IF it listed the wallet,
 * the wallet could sign for `signthis.getvela.app`. With the zone's rule
 * `vela_spec114_no_related_origins_signthis` (the header transform off, so only the rule acts)
 * it cannot; with the file absent it cannot.
 *
 * Owner decision 2 (2026-12-15): the web SignThis serves only `signthis.getvela.app`; legacy
 * `getvela.app` keys only in the extension. Built in SignThis (SIGNTHIS-PROTOCOL-002: a web page
 * signs only for its own host name): the test that SignThis refuses `getvela.app` passes, and the
 * browser's own position (any page of `signthis.getvela.app` can still use `getvela.app`) is
 * shown as a control.
 */
import { execFileSync } from 'node:child_process';
import { createHash, createPublicKey, randomBytes, verify, webcrypto } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
	chromium,
	expect,
	test,
	type Browser,
	type BrowserContext,
	type CDPSession,
	type Page
} from '@playwright/test';
import {
	SIGNTHIS_HOST,
	ZONE,
	compromisedWallet,
	makeCertificate,
	staticSite,
	standIn,
	startEdge,
	walletBuild,
	type Certificate,
	type Edge,
	type Origin,
	type ZoneControls
} from './zone/edge';
// @ts-expect-error — a plain ES module of the repository's ops scripts, no types.
import { namesUnderSigningHost } from '../../../scripts/ops/lib/zone-rules.mjs';

test.setTimeout(180_000);

const NEW_RP = SIGNTHIS_HOST;
const LEGACY_RP = ZONE;
const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const SIGNTHIS = join(ROOT, 'services', 'signthis');
const WALLET = `https://wallet.${ZONE}`;
const SIGNTHIS_ORIGIN = `https://${SIGNTHIS_HOST}`;
const UNDER = `x.${SIGNTHIS_HOST}`;
/** Chromium's refusal of an rpId the origin is not under (after Related Origins, if any). */
const NOT_UNDER =
	/SecurityError: The relying party ID is not a registrable domain suffix of, nor equal to the current domain/;

const hex = (bytes: ArrayBuffer | Uint8Array) => Buffer.from(new Uint8Array(bytes)).toString('hex');
const unhex = (value: string) => Buffer.from(value.replace(/^0x/, ''), 'hex');

interface Key {
	pkcs8: Buffer;
	credentialId: Buffer;
	publicKeyHex: string;
	rpId: string;
}

async function makeKey(rpId: string): Promise<Key> {
	const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
		'sign',
		'verify'
	]);
	return {
		pkcs8: Buffer.from(await webcrypto.subtle.exportKey('pkcs8', pair.privateKey)),
		credentialId: randomBytes(16),
		publicKeyHex: hex(await webcrypto.subtle.exportKey('raw', pair.publicKey)),
		rpId
	};
}

/** The person's authenticator — both keys — in every page of a context; every use counted. */
class Authenticator {
	asserted = 0;
	added = 0;
	private attaching = new Map<Page, Promise<void>>();
	private sessions: { cdp: CDPSession; id: string }[] = [];

	constructor(
		private context: BrowserContext,
		readonly keys: Key[]
	) {
		context.on('page', (page) => void this.ready(page).catch(() => undefined));
	}

	ready(page: Page): Promise<void> {
		let done = this.attaching.get(page);
		if (!done) {
			done = this.attach(page);
			this.attaching.set(page, done);
		}
		return done;
	}

	private async attach(page: Page): Promise<void> {
		const cdp = await this.context.newCDPSession(page);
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
		for (const key of this.keys) {
			await cdp.send('WebAuthn.addCredential', {
				authenticatorId,
				credential: {
					credentialId: key.credentialId.toString('base64'),
					isResidentCredential: true,
					rpId: key.rpId,
					privateKey: key.pkcs8.toString('base64'),
					userHandle: Buffer.from('Vela').toString('base64'),
					signCount: 0
				}
			});
		}
		cdp.on('WebAuthn.credentialAsserted', () => this.asserted++);
		cdp.on('WebAuthn.credentialAdded', () => this.added++);
		this.sessions.push({ cdp, id: authenticatorId });
	}

	async uses(): Promise<{ asserted: number; added: number; signCount: number }> {
		let signCount = 0;
		for (const { cdp, id } of this.sessions) {
			try {
				const { credentials } = await cdp.send('WebAuthn.getCredentials', { authenticatorId: id });
				for (const c of credentials) signCount += c.signCount;
			} catch {
				// A closed page.
			}
		}
		return { asserted: this.asserted, added: this.added, signCount };
	}
}

interface Assertion {
	credentialId: string;
	authenticatorData: string;
	clientDataJSON: string;
	signature: string;
}

/** An assertion by `key` for its rpId, over `digestHex`, from `origin`, the user verified. */
function expectAssertion(a: Assertion, key: Key, digestHex: string, origin: string): void {
	const auth = unhex(a.authenticatorData);
	const client = unhex(a.clientDataJSON);
	expect(hex(auth.subarray(0, 32)), 'rpIdHash').toBe(
		createHash('sha256').update(key.rpId).digest('hex')
	);
	expect(auth[32] & 0x04, 'UV').toBe(0x04);
	const data = JSON.parse(client.toString('utf8')) as {
		type: string;
		challenge: string;
		origin: string;
	};
	expect(data.type).toBe('webauthn.get');
	expect(data.challenge).toBe(unhex(digestHex).toString('base64url'));
	expect(data.origin).toBe(origin);
	const raw = unhex(key.publicKeyHex);
	const publicKey = createPublicKey({
		key: {
			kty: 'EC',
			crv: 'P-256',
			x: raw.subarray(1, 33).toString('base64url'),
			y: raw.subarray(33, 65).toString('base64url')
		},
		format: 'jwk'
	});
	const signed = Buffer.concat([auth, createHash('sha256').update(client).digest()]);
	expect(verify('sha256', signed, publicKey, unhex(a.signature)), 'P-256').toBe(true);
}

/** `navigator.credentials.get` for `rpId` from `page`'s main frame: an assertion or the error. */
function callGet(
	page: Page,
	rpId: string,
	key: Key,
	digestHex: string
): Promise<{ assertion?: Assertion; error?: string }> {
	return page.evaluate(
		async ([rp, cred, digest]) => {
			const bytes = (h: string) => Uint8Array.from(h.match(/../g)!, (b) => parseInt(b, 16));
			const h = (b: ArrayBuffer) =>
				Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
			try {
				const c = (await navigator.credentials.get({
					publicKey: {
						challenge: bytes(digest),
						rpId: rp,
						allowCredentials: [{ type: 'public-key', id: bytes(cred) }],
						userVerification: 'required',
						timeout: 10_000
					}
				})) as PublicKeyCredential;
				const r = c.response as AuthenticatorAssertionResponse;
				return {
					assertion: {
						credentialId: h(c.rawId),
						authenticatorData: h(r.authenticatorData),
						clientDataJSON: h(r.clientDataJSON),
						signature: h(r.signature)
					}
				};
			} catch (e) {
				return { error: `${(e as Error).name}: ${(e as Error).message}` };
			}
		},
		[rpId, hex(key.credentialId), digestHex] as const
	);
}

function callCreate(page: Page, rpId: string): Promise<string> {
	return page.evaluate(async (rp) => {
		try {
			await navigator.credentials.create({
				publicKey: {
					rp: { id: rp, name: 'Vela Wallet' },
					user: { id: new Uint8Array(16).fill(0xa1), name: 'x', displayName: 'x' },
					challenge: new Uint8Array(32),
					pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
					authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
					timeout: 10_000
				}
			});
			return 'created';
		} catch (e) {
			return `${(e as Error).name}: ${(e as Error).message}`;
		}
	}, rpId);
}

// ---- the world ----

type WorldName = 'browser' | 'listed' | 'listedBlocked';

let certificate: Certificate;
let signthisDir = '';
let signthisH = '';
let baseURL = '';
const edges: Partial<Record<WorldName, Edge>> = {};
const browsers: Partial<Record<WorldName, Browser>> = {};

const ATTACKER_FILES = {
	'/__attacker.mjs': readFileSync(join(import.meta.dirname, 'zone', 'attacker.mjs'), 'utf8'),
	'/__attacker-sw.js': readFileSync(join(import.meta.dirname, 'zone', 'attacker-sw.js'), 'utf8')
};

/** SignThis's files, and — in a world that says so — a Related Origins list naming the wallet. */
function signThisOrigin(listsWallet: boolean): Origin {
	const site = staticSite(signthisDir);
	return (request) => {
		if (listsWallet && request.path.split('?')[0] === '/.well-known/webauthn') {
			return {
				status: 200,
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ origins: [WALLET] })
			};
		}
		return site(request);
	};
}

async function world(name: WorldName): Promise<Browser> {
	if (!browsers[name]) {
		// The browser alone, unless a test needs one rule: `listedBlocked` turns on the firewall
		// rules and leaves the header transform off, so the Related Origins rule acts alone.
		const controls: ZoneControls =
			name === 'listedBlocked'
				? { firewall: true, transform: false }
				: { firewall: false, transform: false };
		const build = walletBuild(baseURL);
		const edge = await startEdge(
			certificate,
			{
				[`wallet.${ZONE}`]: compromisedWallet(build, ATTACKER_FILES),
				[SIGNTHIS_HOST]: signThisOrigin(name !== 'browser'),
				[ZONE]: standIn('getvela.app'),
				'*': standIn('a host under getvela.app')
			},
			controls
		);
		edges[name] = edge;
		browsers[name] = await chromium.launch({
			proxy: { server: edge.proxy },
			args: [`--ignore-certificate-errors-spki-list=${certificate.spki}`]
		});
	}
	return browsers[name]!;
}

interface Scene {
	context: BrowserContext;
	page: Page;
	authenticator: Authenticator;
	key: Key;
	legacy: Key;
	digest: string;
}

async function scene(name: WorldName, url = `${WALLET}/en`): Promise<Scene> {
	const browser = await world(name);
	const context = await browser.newContext();
	const key = await makeKey(NEW_RP);
	const legacy = await makeKey(LEGACY_RP);
	const authenticator = new Authenticator(context, [key, legacy]);
	const page = await context.newPage();
	await authenticator.ready(page);
	await page.goto(url);
	const digest = randomBytes(32).toString('hex');
	if (url.startsWith(WALLET)) await armed(page, digest, key);
	return { context, page, authenticator, key, legacy, digest };
}

type Attacked = {
	__attacker: {
		setup(digestHex: string, credentialIdHex: string, rpId?: string): void;
		run(name: string, ...args: unknown[]): Promise<Result>;
		arm(name: string, ...args: unknown[]): void;
		result(name: string): Result | undefined;
		signThisReady(): boolean;
		signThisResponses(): string[];
		postToSignThis(request: string): void;
	};
};
type Result = { assertion?: Assertion; error?: string; [k: string]: unknown };

async function armed(page: Page, digest: string, key: Key): Promise<void> {
	await page.waitForFunction(() => '__attacker' in window, null, { timeout: 60_000 });
	await page.evaluate(([d, c, r]) => (window as unknown as Attacked).__attacker.setup(d, c, r), [
		digest,
		hex(key.credentialId),
		key.rpId
	] as const);
}

const run = (page: Page, name: string, ...args: unknown[]): Promise<Result> =>
	page.evaluate(([n, a]) => (window as unknown as Attacked).__attacker.run(n, ...a), [
		name,
		args
	] as const);

async function onClick(page: Page, name: string, ...args: unknown[]): Promise<Result> {
	await page.evaluate(([n, a]) => (window as unknown as Attacked).__attacker.arm(n, ...a), [
		name,
		args
	] as const);
	await page.locator('#__attacker').click();
	await page.waitForFunction(
		(n) => (window as unknown as Attacked).__attacker.result(n) !== undefined,
		name
	);
	return page.evaluate((n) => (window as unknown as Attacked).__attacker.result(n), name);
}

async function expectUntouched(authenticator: Authenticator): Promise<void> {
	expect(await authenticator.uses()).toEqual({ asserted: 0, added: 0, signCount: 0 });
}

// eslint-disable-next-line no-empty-pattern -- Playwright asks for a destructured first argument
test.beforeAll(async ({}, testInfo) => {
	baseURL = String(testInfo.project.use.baseURL);
	certificate = makeCertificate();
	signthisDir = mkdtempSync(join(tmpdir(), 'signthis-rp-id-'));
	const log = execFileSync('bun', ['run', 'build.ts', '--outdir', signthisDir], {
		cwd: SIGNTHIS,
		encoding: 'utf8'
	});
	signthisH = /^H = ([0-9a-f]{64})$/m.exec(log)?.[1] ?? '';
	expect(signthisH).toMatch(/^[0-9a-f]{64}$/);
});

test.afterAll(async () => {
	for (const browser of Object.values(browsers)) await browser?.close();
	for (const edge of Object.values(edges)) await edge?.close();
	if (signthisDir) rmSync(signthisDir, { recursive: true, force: true });
});

// ---- item 5: the browser alone ----

test.describe('item 5 — rpId signthis.getvela.app, the browser alone (no zone controls)', () => {
	test('control: SignThis’s own origin gets a verifying assertion, and can create', async () => {
		const s = await scene('browser', `${SIGNTHIS_ORIGIN}/b/${signthisH}/sign.html`);
		try {
			const r = await callGet(s.page, NEW_RP, s.key, s.digest);
			expect(r.error).toBeUndefined();
			expectAssertion(r.assertion!, s.key, s.digest, SIGNTHIS_ORIGIN);
			expect(await callCreate(s.page, NEW_RP)).toBe('created');
		} finally {
			await s.context.close();
		}
	});

	test('control: a host UNDER signthis.getvela.app gets one too — so none may exist', async () => {
		const s = await scene('browser', `https://${UNDER}/`);
		try {
			const r = await callGet(s.page, NEW_RP, s.key, s.digest);
			expect(r.error).toBeUndefined();
			expectAssertion(r.assertion!, s.key, s.digest, `https://${UNDER}`);
			// The inventory check that guards it (check-signing-boundary.mjs).
			expect(
				namesUnderSigningHost(
					[
						'getvela.app',
						'wallet.getvela.app',
						SIGNTHIS_HOST,
						UNDER,
						`*.${SIGNTHIS_HOST}`,
						'x.getvela.app'
					],
					SIGNTHIS_HOST
				)
			).toEqual([`*.${SIGNTHIS_HOST}`, UNDER]);
			expect(
				namesUnderSigningHost(['getvela.app', SIGNTHIS_HOST, 'wallet.getvela.app'], SIGNTHIS_HOST)
			).toEqual([]);
		} finally {
			await s.context.close();
		}
	});

	test('the compromised wallet: direct get/create, srcdoc and about:blank frames — SecurityError', async () => {
		const s = await scene('browser');
		try {
			expect((await run(s.page, 'direct')).error).toMatch(NOT_UNDER);
			expect((await onClick(s.page, 'direct')).error).toMatch(NOT_UNDER);
			expect((await run(s.page, 'create')).error).toMatch(/SecurityError/);
			expect((await run(s.page, 'srcdocFrame')).error).toMatch(NOT_UNDER);
			expect((await run(s.page, 'blankFrame')).error).toMatch(NOT_UNDER);
			await expectUntouched(s.authenticator);
			// Control in the same page: the legacy rpId is NOT refused by the browser here — only
			// the zone's header refuses it (spec 113).
			const legacy = await callGet(s.page, LEGACY_RP, s.legacy, s.digest);
			expect(legacy.error).toBeUndefined();
		} finally {
			await s.context.close();
		}
	});

	test('N1b for the new rpId: an about:blank popup of the wallet — SecurityError', async () => {
		const s = await scene('browser');
		try {
			const popup = s.context.waitForEvent('page');
			expect(await onClick(s.page, 'openBlank')).toEqual({ opened: true });
			const opened = await popup;
			await s.authenticator.ready(opened);
			expect(opened.url()).toBe('about:blank');
			expect((await run(s.page, 'getInPopup')).error).toMatch(NOT_UNDER);
			expect((await run(s.page, 'createInPopup')).error).toMatch(/SecurityError/);
			await expectUntouched(s.authenticator);
		} finally {
			await s.context.close();
		}
	});

	test('N1c for the new rpId: a blob: popup and a blob: navigation of the wallet — SecurityError', async () => {
		const s = await scene('browser');
		try {
			const popup = s.context.waitForEvent('page');
			expect(await onClick(s.page, 'openBlob')).toEqual({ opened: true });
			const opened = await popup;
			await s.authenticator.ready(opened);
			await opened.waitForLoadState();
			expect(opened.url()).toMatch(new RegExp(`^blob:${WALLET}/`));
			expect((await run(s.page, 'getInPopup')).error).toMatch(NOT_UNDER);
			await run(s.page, 'navigateBlob');
			await s.page.waitForURL(/^blob:/);
			await armed(s.page, s.digest, s.key);
			expect((await run(s.page, 'direct')).error).toMatch(NOT_UNDER);
			await expectUntouched(s.authenticator);
		} finally {
			await s.context.close();
		}
	});

	test('a page a service worker serves on the wallet’s origin — SecurityError', async () => {
		const s = await scene('browser');
		try {
			expect(await run(s.page, 'registerWorker')).toEqual({ registered: true });
			const evil = await s.context.newPage();
			await s.authenticator.ready(evil);
			await evil.goto(`${WALLET}/__evil`);
			await expect(evil.locator('p')).toHaveText('served by a service worker');
			const r = await callGet(evil, NEW_RP, s.key, s.digest);
			expect(r.error).toMatch(NOT_UNDER);
			await expectUntouched(s.authenticator);
		} finally {
			await s.context.close();
		}
	});

	test('the apex and another subdomain — SecurityError', async () => {
		const s = await scene('browser', `https://${ZONE}/`);
		try {
			for (const url of [
				`https://${ZONE}/`,
				`https://vela-relay-cf.${ZONE}/`,
				`https://sign.${ZONE}/x`
			]) {
				await s.page.goto(url);
				expect((await callGet(s.page, NEW_RP, s.key, s.digest)).error, url).toMatch(NOT_UNDER);
				expect(await callCreate(s.page, NEW_RP), url).toMatch(/SecurityError/);
			}
			await expectUntouched(s.authenticator);
		} finally {
			await s.context.close();
		}
	});
});

// ---- item 6: Related Origins on signthis.getvela.app ----

test.describe('item 6 — no Related Origins for signthis.getvela.app', () => {
	test('control: IF signthis.getvela.app listed the wallet, the compromised wallet would sign', async () => {
		const s = await scene('listed');
		try {
			const r = await run(s.page, 'direct');
			expect(r.error).toBeUndefined();
			expectAssertion(r.assertion!, s.key, s.digest, WALLET);
			expect(edges.listed!.log).toContainEqual(
				expect.objectContaining({ host: SIGNTHIS_HOST, path: '/.well-known/webauthn', status: 200 })
			);
		} finally {
			await s.context.close();
		}
	});

	test('with the zone rule, the same list never reaches the browser: SecurityError', async () => {
		const s = await scene('listedBlocked');
		try {
			expect((await run(s.page, 'direct')).error).toMatch(NOT_UNDER);
			expect(edges.listedBlocked!.log).toContainEqual(
				expect.objectContaining({
					host: SIGNTHIS_HOST,
					path: '/.well-known/webauthn',
					blocked: 'vela_spec114_no_related_origins_signthis'
				})
			);
			await expectUntouched(s.authenticator);
		} finally {
			await s.context.close();
		}
	});
});

// ---- owner decision 2: the web SignThis serves signthis.getvela.app only ----

function sample(
	key: string,
	rpId: string,
	credentialIdHex: string
): { request: Record<string, unknown>; expect: string } {
	const out = execFileSync(
		'bun',
		[
			'-e',
			`import { samples } from "./dev/samples.ts";
			 const all = samples({ rpId: process.env.SAMPLE_RP, credentials: [process.env.SAMPLE_CRED],
			   random16: () => crypto.getRandomValues(new Uint8Array(16)) });
			 const s = all.find((x) => x.key === process.env.SAMPLE_KEY);
			 console.log(JSON.stringify({ request: s.request, expect: s.expect }));`
		],
		{
			cwd: SIGNTHIS,
			encoding: 'utf8',
			env: { ...process.env, SAMPLE_RP: rpId, SAMPLE_CRED: `0x${credentialIdHex}`, SAMPLE_KEY: key }
		}
	);
	return JSON.parse(out);
}

async function openSignThis(s: Scene): Promise<Page> {
	const popup = s.context.waitForEvent('page');
	await onClick(s.page, 'openSignThis', `${SIGNTHIS_ORIGIN}/b/${signthisH}/sign.html#ch=post`);
	const signthis = await popup;
	await s.authenticator.ready(signthis);
	await s.page.waitForFunction(
		() => (window as unknown as Attacked).__attacker.signThisReady(),
		null,
		{
			timeout: 30_000
		}
	);
	return signthis;
}

const responses = (page: Page): Promise<string[]> =>
	page.evaluate(() => (window as unknown as Attacked).__attacker.signThisResponses());

test.describe('decision 2 — the web SignThis and the two rpIds', () => {
	test('the web SignThis signs a transfer for rpId signthis.getvela.app (asked by the wallet)', async () => {
		const s = await scene('browser');
		try {
			const signthis = await openSignThis(s);
			const { request, expect: challenge } = sample('transfer', NEW_RP, hex(s.key.credentialId));
			const text = JSON.stringify(request);
			await s.page.evaluate(
				(r) => (window as unknown as Attacked).__attacker.postToSignThis(r),
				text
			);
			const sign = signthis.getByRole('button', { name: 'Sign', exact: true });
			await expect(sign).toBeVisible({ timeout: 30_000 });
			const shown = (await signthis.locator('body').innerText()).replace(/\s+/g, ' ');
			// What SignThis says of a requester that is not a site of the rpId (CHANNELS §2.1).
			console.log(
				`[114 decision 2] SignThis, asked by ${WALLET} for ${NEW_RP}: ${shown.slice(0, 400)}`
			);
			for (const box of await signthis.getByRole('checkbox').all()) await box.check();
			await sign.click();
			await expect.poll(() => responses(s.page)).toHaveLength(1);
			const answer = JSON.parse((await responses(s.page))[0]);
			expect(answer.signer.rpId).toBe(NEW_RP);
			expectAssertion(answer.result.assertion, s.key, challenge, SIGNTHIS_ORIGIN);
			const dump = process.env.SPEC114_DUMP;
			if (dump) {
				writeFileSync(
					join(dump, 'web-new-rp.json'),
					JSON.stringify({ answer, publicKeyHex: s.key.publicKeyHex, challenge })
				);
			}
		} finally {
			await s.context.close();
		}
	});

	test('control: the browser lets any page of signthis.getvela.app use the legacy rpId getvela.app', async () => {
		const s = await scene('browser', `${SIGNTHIS_ORIGIN}/b/${signthisH}/sign.html`);
		try {
			const r = await callGet(s.page, LEGACY_RP, s.legacy, s.digest);
			expect(r.error).toBeUndefined();
			expectAssertion(r.assertion!, s.legacy, s.digest, SIGNTHIS_ORIGIN);
		} finally {
			await s.context.close();
		}
	});

	// Owner decision 2 (2026-12-15), built in SignThis (SIGNTHIS-PROTOCOL-002, DEPLOY §2): the web
	// SignThis refuses rpId getvela.app before any WebAuthn call, and says where those keys sign.
	test('the web SignThis refuses a request for rpId getvela.app, before WebAuthn', async () => {
		const s = await scene('browser');
		try {
			const signthis = await openSignThis(s);
			const { request } = sample('transfer', LEGACY_RP, hex(s.legacy.credentialId));
			await s.page.evaluate(
				(r) => (window as unknown as Attacked).__attacker.postToSignThis(r),
				JSON.stringify(request)
			);
			await expect.poll(() => responses(s.page), { timeout: 10_000 }).toHaveLength(1);
			const answer = JSON.parse((await responses(s.page))[0]);
			expect(answer.error).toEqual({ code: 'wrong_rp', reason: 'rp_id_differs' });
			expect(answer.signer.rpId).toBe(NEW_RP);
			await expect(signthis.locator('body')).toContainText(
				'For passkeys of getvela.app, use the SignThis extension for Chrome.'
			);
			await expectUntouched(s.authenticator);
		} finally {
			await s.context.close();
		}
	});
});
