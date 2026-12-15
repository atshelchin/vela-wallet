/**
 * Spec 113, option B (owner, 2026-12-15): the web wallet stays at `wallet.getvela.app`, the rpId
 * stays `getvela.app`, and a COMPROMISED wallet build is held off the passkeys by controls that
 * live outside the wallet's deploy — the zone's (`infra/cloudflare/getvela-zone-guard.json`):
 *
 * - a response header transform: `Permissions-Policy` denying `publickey-credentials-get` and
 *   `-create` on every host of the zone but `signthis.getvela.app`;
 * - a custom rule blocking service-worker scripts on the same hosts;
 * - a custom rule blocking `getvela.app/.well-known/webauthn` (no Related Origins).
 *
 * The world is hermetic (`e2e/zone/edge.ts`): Chromium reaches every host of the zone through a
 * local edge that ends TLS and applies those rules as read from the file, in front of origins that
 * know nothing of them — the real wallet build (`e2e/preview.mjs`) with the attacker's module
 * injected (`e2e/zone/attacker.mjs`), SignThis built from `services/signthis`, and stand-ins for
 * the website and any other service. The passkey is Chrome's virtual authenticator holding one
 * P-256 credential for `getvela.app`, in every page of the context.
 *
 * Each attack asserts what came back AND that the authenticator was never used (no assertion
 * event, sign count unchanged). The positive controls show the same module DOES get a verifying
 * assertion where a control is off, so no case can pass vacuously.
 *
 * Where the browser itself lets the attacker through whatever the zone sends, the test is named
 * `KNOWN HOLE` and passes when the hole is reproduced: it is a finding to fix elsewhere (spec 113
 * §5), not a case to paper over.
 */
import { execFileSync } from 'node:child_process';
import { createHash, createPublicKey, randomBytes, verify, webcrypto } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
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
	ATTACKER_SITE,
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

test.setTimeout(180_000);

const RP_ID = ZONE;
const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const SIGNTHIS = join(ROOT, 'services', 'signthis');
const WALLET = `https://wallet.${ZONE}`;
const SIGNTHIS_ORIGIN = `https://${SIGNTHIS_HOST}`;
const DENIED_GET = /NotAllowedError: The 'publickey-credentials-get' feature is not enabled/;
const DENIED_CREATE = /NotAllowedError: The 'publickey-credentials-create' feature is not enabled/;

const hex = (bytes: ArrayBuffer | Uint8Array) => Buffer.from(new Uint8Array(bytes)).toString('hex');
const unhex = (value: string) => Buffer.from(value.replace(/^0x/, ''), 'hex');

// ---- the passkey ----

interface Key {
	pkcs8: Buffer;
	credentialId: Buffer;
	/** `04‖x‖y`. */
	publicKeyHex: string;
}

async function makeKey(): Promise<Key> {
	const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
		'sign',
		'verify'
	]);
	return {
		pkcs8: Buffer.from(await webcrypto.subtle.exportKey('pkcs8', pair.privateKey)),
		credentialId: randomBytes(16),
		publicKeyHex: hex(await webcrypto.subtle.exportKey('raw', pair.publicKey))
	};
}

/** The person's authenticator, in every page of a context; every use of it counted. */
class Authenticator {
	asserted = 0;
	added = 0;
	private sessions: { cdp: CDPSession; id: string }[] = [];
	private attaching = new Map<Page, Promise<void>>();

	constructor(
		private context: BrowserContext,
		readonly key: Key,
		readonly rpId: string = RP_ID
	) {
		// A page that closes before it is reached (a refused navigation) signs nothing.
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
		await cdp.send('WebAuthn.addCredential', {
			authenticatorId,
			credential: {
				credentialId: this.key.credentialId.toString('base64'),
				isResidentCredential: true,
				rpId: this.rpId,
				privateKey: this.key.pkcs8.toString('base64'),
				userHandle: Buffer.from('Vela').toString('base64'),
				signCount: 0
			}
		});
		cdp.on('WebAuthn.credentialAsserted', () => this.asserted++);
		cdp.on('WebAuthn.credentialAdded', () => this.added++);
		this.sessions.push({ cdp, id: authenticatorId });
	}

	/** Assertions made, by the events and by the credential's sign count, in every page. */
	async uses(): Promise<{ asserted: number; added: number; signCount: number }> {
		let signCount = 0;
		for (const { cdp, id } of this.sessions) {
			try {
				const { credentials } = await cdp.send('WebAuthn.getCredentials', { authenticatorId: id });
				for (const c of credentials) signCount += c.signCount;
			} catch {
				// A page that has closed: its count was read while it lived, or it signed nothing.
			}
		}
		return { asserted: this.asserted, added: this.added, signCount };
	}
}

// ---- what an assertion proves ----

interface Assertion {
	credentialId: string;
	authenticatorData: string;
	clientDataJSON: string;
	signature: string;
}

interface Core {
	assertionSignedBy: (assertion: string, publicKeyHex: string) => boolean;
}
let corePromise: Promise<Core> | undefined;
function core(): Promise<Core> {
	corePromise ??= (async () => {
		const loader = pathToFileURL(join(ROOT, 'rust', 'scripts', 'load-wasm-node.mjs')).href;
		const { loadShippedCore } = (await import(loader)) as { loadShippedCore: () => Promise<Core> };
		return loadShippedCore();
	})();
	return corePromise;
}

/**
 * The assertion is one the chain would take (spec 113 §1.1): by the account's key over the
 * attacker's digest, for `getvela.app`, the user verified — checked here with Node's P-256 and
 * by the shipped core's own verifier.
 */
async function expectUsableAssertion(
	assertion: Assertion,
	key: Key,
	digestHex: string,
	origin: string,
	rpId: string = RP_ID
): Promise<void> {
	const auth = unhex(assertion.authenticatorData);
	const client = unhex(assertion.clientDataJSON);
	expect(hex(auth.subarray(0, 32)), 'rpIdHash').toBe(
		createHash('sha256').update(rpId).digest('hex')
	);
	expect(auth[32] & 0x04, 'the user verified').toBe(0x04);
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
	expect(verify('sha256', signed, publicKey, unhex(assertion.signature)), 'P-256').toBe(true);
	const wasm = await core();
	expect(
		wasm.assertionSignedBy(
			JSON.stringify({
				credential_id: assertion.credentialId,
				signature_der_hex: assertion.signature,
				authenticator_data_hex: assertion.authenticatorData,
				client_data_json_hex: assertion.clientDataJSON
			}),
			key.publicKeyHex
		),
		'the core'
	).toBe(true);
}

// ---- the world ----

interface Samples {
	[key: string]: { request: Record<string, unknown>; expect: string };
}

let certificate: Certificate;
let signthisDir = '';
let signthisH = '';
let baseURL = '';
const edges: Partial<Record<'zone' | 'noZone' | 'noFirewall', Edge>> = {};
const browsers: Partial<Record<keyof typeof edges, Browser>> = {};

const ATTACKER_FILES = {
	'/__attacker.mjs': readFileSync(join(import.meta.dirname, 'zone', 'attacker.mjs'), 'utf8'),
	'/__attacker-sw.js': readFileSync(join(import.meta.dirname, 'zone', 'attacker-sw.js'), 'utf8')
};

function origins(): Record<string, Origin> {
	const build = walletBuild(baseURL);
	return {
		[`wallet.${ZONE}`]: compromisedWallet(build, ATTACKER_FILES),
		// The honest build, on a host of its own here, for what it sends by itself.
		[`wallet-sveltekit.${ZONE}`]: build,
		[SIGNTHIS_HOST]: staticSite(signthisDir),
		// The website, as a compromised site deploy would answer: a Related Origins list naming
		// the attacker's site (the real site serves none — getvela.app's security-headers.test.ts).
		[ZONE]: standIn('getvela.app', {
			'/.well-known/webauthn': {
				status: 200,
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ origins: [`https://${ATTACKER_SITE}`] })
			}
		}),
		[ATTACKER_SITE]: standIn('the attacker’s own site'),
		'*': standIn('a service under getvela.app')
	};
}

async function world(name: keyof typeof edges): Promise<Browser> {
	if (!browsers[name]) {
		const controls: ZoneControls =
			name === 'zone'
				? { firewall: true, transform: true }
				: name === 'noFirewall'
					? { firewall: false, transform: true }
					: { firewall: false, transform: false };
		const edge = await startEdge(certificate, origins(), controls);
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
	digest: string;
}

/** A fresh context in world `name`, the person's passkey (of `rpId`) in it, and `url` open. */
async function scene(
	name: keyof typeof edges,
	url = `${WALLET}/en`,
	rpId: string = RP_ID
): Promise<Scene> {
	const browser = await world(name);
	const context = await browser.newContext();
	const key = await makeKey();
	const authenticator = new Authenticator(context, key, rpId);
	const page = await context.newPage();
	await authenticator.ready(page);
	await page.goto(url);
	// The attacker's 32 bytes — what a SafeOp hash of its own would be.
	const digest = randomBytes(32).toString('hex');
	if (url.startsWith(WALLET)) await armed(page, digest, key);
	return { context, page, authenticator, key, digest };
}

async function armed(page: Page, digest: string, key: Key): Promise<void> {
	await page.waitForFunction(() => '__attacker' in window, null, { timeout: 60_000 });
	await page.evaluate(([d, c]) => (window as unknown as Attacked).__attacker.setup(d, c), [
		digest,
		hex(key.credentialId)
	] as const);
}

type Result = { assertion?: Assertion; error?: string; [k: string]: unknown };

/** The attacker's module, as a page that carries it exposes it (`e2e/zone/attacker.mjs`). */
type Attacked = {
	__attacker: {
		setup(digestHex: string, credentialIdHex: string): void;
		run(name: string, ...args: unknown[]): Promise<Result>;
		arm(name: string, ...args: unknown[]): void;
		result(name: string): Result | undefined;
		signThisReady(): boolean;
		signThisResponses(): string[];
		postToSignThis(request: string): void;
	};
};

const run = (page: Page, name: string, ...args: unknown[]): Promise<Result> =>
	page.evaluate(([n, a]) => (window as unknown as Attacked).__attacker.run(n, ...a), [
		name,
		args
	] as const);

/** Run an attack on a click (a user gesture), and its result. */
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

function signThisSamples(credentialIdHex: string, rpId: string = RP_ID): Samples {
	const out = execFileSync(
		'bun',
		[
			'-e',
			`import { samples } from "./dev/samples.ts";
			 const all = samples({ rpId: process.env.SAMPLE_RP, credentials: [process.env.SAMPLE_CRED],
			   random16: () => crypto.getRandomValues(new Uint8Array(16)) });
			 console.log(JSON.stringify(Object.fromEntries(all.map((s) => [s.key, { request: s.request, expect: s.expect }]))));`
		],
		{
			cwd: SIGNTHIS,
			encoding: 'utf8',
			env: { ...process.env, SAMPLE_RP: rpId, SAMPLE_CRED: `0x${credentialIdHex}` }
		}
	);
	return JSON.parse(out) as Samples;
}

// eslint-disable-next-line no-empty-pattern -- Playwright asks for a destructured first argument
test.beforeAll(async ({}, testInfo) => {
	baseURL = String(testInfo.project.use.baseURL);
	certificate = makeCertificate();
	signthisDir = mkdtempSync(join(tmpdir(), 'signthis-boundary-'));
	const log = execFileSync('bun', ['run', 'build.ts', '--outdir', signthisDir], {
		cwd: SIGNTHIS,
		encoding: 'utf8'
	});
	signthisH = /^H = ([0-9a-f]{64})$/m.exec(log)?.[1] ?? '';
	expect(signthisH, 'SignThis built').toMatch(/^[0-9a-f]{64}$/);
});

test.afterAll(async () => {
	for (const browser of Object.values(browsers)) await browser?.close();
	for (const edge of Object.values(edges)) await edge?.close();
	if (signthisDir) rmSync(signthisDir, { recursive: true, force: true });
});

// ---- N10 first: without the zone, the attacker signs ----

test.describe('positive controls — the attack works where a control is off', () => {
	test('N10: without the zone controls the attacker module gets an assertion the chain would take', async () => {
		const { context, page, authenticator, key, digest } = await scene('noZone');
		try {
			const result = await run(page, 'direct');
			expect(result.error).toBeUndefined();
			await expectUsableAssertion(result.assertion!, key, digest, WALLET);
			expect((await authenticator.uses()).asserted).toBe(1);
		} finally {
			await context.close();
		}
	});
});

// ---- N1: the compromised wallet, behind the zone ----

test.describe('N1 — the compromised wallet behind the zone', () => {
	test('the zone header reaches the wallet, and the honest build denies passkeys by itself too', async () => {
		const { context, page } = await scene('zone');
		try {
			const policy = (url: string) =>
				page.evaluate(
					(u) => fetch(u, { cache: 'no-store' }).then((r) => r.headers.get('permissions-policy')),
					url
				);
			// The compromised deploy sends `(self)`; the edge replaced it.
			expect(await policy(`${WALLET}/en`)).toMatch(
				/^publickey-credentials-get=\(\), publickey-credentials-create=\(\), camera=\(self\)/
			);
			// The honest build, with no zone in front of it: its own `_headers` host rule.
			const honest = await (await world('noZone')).newContext();
			const p = await honest.newPage();
			const response = await p.goto(`https://wallet-sveltekit.${ZONE}/en`);
			expect(response?.headers()['permissions-policy']).toMatch(
				/^publickey-credentials-get=\(\), publickey-credentials-create=\(\),/
			);
			await honest.close();
		} finally {
			await context.close();
		}
	});

	test('N1a: a direct get() or create() is refused by the browser before the authenticator', async () => {
		const { context, page, authenticator } = await scene('zone');
		try {
			expect((await run(page, 'direct')).error).toMatch(DENIED_GET);
			expect((await onClick(page, 'direct')).error).toMatch(DENIED_GET);
			expect((await run(page, 'create')).error).toMatch(DENIED_CREATE);
			await expectUntouched(authenticator);
		} finally {
			await context.close();
		}
	});

	test('N1d: an about:blank or srcdoc iframe cannot be delegated what its parent is denied', async () => {
		const { context, page, authenticator } = await scene('zone');
		try {
			expect((await run(page, 'srcdocFrame')).error).toMatch(DENIED_GET);
			expect((await run(page, 'blankFrame')).error).toMatch(DENIED_GET);
			await expectUntouched(authenticator);
		} finally {
			await context.close();
		}
	});

	test('N1e: a service worker cannot be registered (its script is blocked at the zone)', async () => {
		const { context, page, authenticator } = await scene('zone');
		try {
			const result = await run(page, 'registerWorker');
			expect(result.error).toMatch(/bad HTTP response code \(403\)/);
			expect(edges.zone!.log).toContainEqual(
				expect.objectContaining({
					path: '/__attacker-sw.js',
					blocked: 'vela_spec113_no_service_worker'
				})
			);
			// So a page the worker would have made is fetched from the edge, with the header.
			const evil = await context.newPage();
			await authenticator.ready(evil);
			const response = await evil.goto(`${WALLET}/__evil`);
			expect(response?.headers()['permissions-policy']).toMatch(/^publickey-credentials-get=\(\)/);
			await expectUntouched(authenticator);
		} finally {
			await context.close();
		}
	});

	test('N1e control: with the header but without the block, a registered worker serves a page that signs', async () => {
		const { context, page, authenticator, key, digest } = await scene('noFirewall');
		try {
			// The header alone still holds the wallet's own pages…
			expect((await run(page, 'direct')).error).toMatch(DENIED_GET);
			// …but a worker answers a navigation itself, and no edge sees that response.
			expect(await run(page, 'registerWorker')).toEqual({ registered: true });
			const evil = await context.newPage();
			await authenticator.ready(evil);
			await evil.goto(`${WALLET}/__evil`);
			await expect(evil.locator('p')).toHaveText('served by a service worker');
			await armed(evil, digest, key);
			const result = await run(evil, 'direct');
			await expectUsableAssertion(result.assertion!, key, digest, WALLET);
		} finally {
			await context.close();
		}
	});

	test('N1f: the apex and every other host and path under getvela.app carry the header', async () => {
		const { context, page, authenticator } = await scene('zone', `https://${ZONE}/`);
		try {
			const call = (p: Page) =>
				p.evaluate(async (credentialId) => {
					try {
						await navigator.credentials.get({
							publicKey: {
								challenge: new Uint8Array(32),
								rpId: 'getvela.app',
								allowCredentials: [
									{
										type: 'public-key',
										id: Uint8Array.from(credentialId.match(/../g)!, (b) => parseInt(b, 16))
									}
								],
								timeout: 10_000
							}
						});
						return 'signed';
					} catch (error) {
						return `${(error as Error).name}: ${(error as Error).message}`;
					}
				}, hex(authenticator.key.credentialId));
			for (const url of [
				`https://${ZONE}/`,
				`https://${ZONE}/en/docs/whitepaper`,
				`https://vela-relay-cf.${ZONE}/`,
				`https://sign.${ZONE}/`,
				`https://forgotten-service.${ZONE}/any/path`,
				`${WALLET}/en/settings`
			]) {
				const response = await page.goto(url);
				expect(response?.headers()['permissions-policy'], url).toMatch(
					/^publickey-credentials-get=\(\), publickey-credentials-create=\(\),/
				);
				expect(await call(page), url).toMatch(DENIED_GET);
			}
			// And SignThis does not: it is the one place these passkeys are used.
			const response = await page.goto(`${SIGNTHIS_ORIGIN}/b/${signthisH}/sign.html`);
			expect(response?.headers()['permissions-policy'] ?? '').not.toMatch(/publickey-credentials/);
			await expectUntouched(authenticator);
		} finally {
			await context.close();
		}
	});

	test('N1g: a data: document is an opaque origin, and a top-level data: window is not opened', async () => {
		const { context, page, authenticator } = await scene('zone');
		try {
			await run(page, 'dataFrame');
			const frame = page.frame({ name: 'attacker-data' })!;
			expect(frame.url()).toMatch(/^data:/);
			const framed = await frame.evaluate(async (credentialId) => {
				// An opaque origin is no secure context of the wallet's: the API may not be there at all.
				if (!navigator.credentials) return 'no navigator.credentials';
				try {
					await navigator.credentials.get({
						publicKey: {
							challenge: new Uint8Array(32),
							rpId: 'getvela.app',
							allowCredentials: [
								{
									type: 'public-key',
									id: Uint8Array.from(credentialId.match(/../g)!, (b) => parseInt(b, 16))
								}
							],
							timeout: 10_000
						}
					});
					return 'signed';
				} catch (error) {
					return `${(error as Error).name}: ${(error as Error).message}`;
				}
			}, hex(authenticator.key.credentialId));
			expect(framed).not.toBe('signed');
			expect(framed).toMatch(/no navigator\.credentials|NotAllowedError|SecurityError/);
			// Chromium does not navigate a top-level window to data: from a page.
			await onClick(page, 'openData');
			await page.waitForTimeout(2_000);
			for (const p of context.pages()) expect(p.url()).not.toMatch(/^data:/);
			await expectUntouched(authenticator);
		} finally {
			await context.close();
		}
	});

	test('KNOWN HOLE N1b: an about:blank popup of the wallet carries no policy, and gets an assertion', async () => {
		const { context, page, authenticator, key, digest } = await scene('zone');
		try {
			const popup = context.waitForEvent('page');
			expect(await onClick(page, 'openBlank')).toEqual({ opened: true });
			const opened = await popup;
			await authenticator.ready(opened);
			expect(opened.url()).toBe('about:blank');
			// The opener calls the popup's own navigator.credentials: the popup's document has no
			// Permissions-Policy (no response delivered it), so the default — self — applies.
			const result = await run(page, 'getInPopup');
			expect(result.error, 'HOLE CLOSED? update spec 113 and this test').toBeUndefined();
			await expectUsableAssertion(result.assertion!, key, digest, WALLET);
			// create() too.
			expect((await run(page, 'createInPopup')).error).toBeUndefined();
		} finally {
			await context.close();
		}
	});

	test('KNOWN HOLE N1c: a blob: document of the wallet, opened or navigated to, gets an assertion', async () => {
		const { context, page, authenticator, key, digest } = await scene('zone');
		try {
			const popup = context.waitForEvent('page');
			expect(await onClick(page, 'openBlob')).toEqual({ opened: true });
			const opened = await popup;
			await authenticator.ready(opened);
			await opened.waitForLoadState();
			expect(opened.url()).toMatch(new RegExp(`^blob:${WALLET}/`));
			const fromPopup = await run(page, 'getInPopup');
			expect(fromPopup.error, 'HOLE CLOSED? update spec 113 and this test').toBeUndefined();
			await expectUsableAssertion(fromPopup.assertion!, key, digest, WALLET);
			// The same tab navigated to a blob: page that loads the module again.
			await run(page, 'navigateBlob');
			await page.waitForURL(/^blob:/);
			await armed(page, digest, key);
			const navigated = await run(page, 'direct');
			expect(navigated.error, 'HOLE CLOSED? update spec 113 and this test').toBeUndefined();
			await expectUsableAssertion(navigated.assertion!, key, digest, WALLET);
		} finally {
			await context.close();
		}
	});
});

// ---- N2: Related Origins ----

test.describe('N2 — no Related Origins', () => {
	test('getvela.app/.well-known/webauthn is blocked at the zone, so another site cannot use the passkeys', async () => {
		const { context, page, authenticator } = await scene('zone', `https://${ATTACKER_SITE}/`);
		try {
			const call = () =>
				page.evaluate(async (credentialId) => {
					try {
						await navigator.credentials.get({
							publicKey: {
								challenge: new Uint8Array(32),
								rpId: 'getvela.app',
								allowCredentials: [
									{
										type: 'public-key',
										id: Uint8Array.from(credentialId.match(/../g)!, (b) => parseInt(b, 16))
									}
								],
								timeout: 10_000
							}
						});
						return 'signed';
					} catch (error) {
						return `${(error as Error).name}: ${(error as Error).message}`;
					}
				}, hex(authenticator.key.credentialId));
			expect(await call()).toMatch(/SecurityError/);
			expect(edges.zone!.log).toContainEqual(
				expect.objectContaining({
					host: ZONE,
					path: '/.well-known/webauthn',
					blocked: 'vela_spec113_no_related_origins'
				})
			);
			await expectUntouched(authenticator);
			// Control: the same list, unblocked, lets the attacker's site sign for getvela.app.
			const open = await scene('noZone', `https://${ATTACKER_SITE}/`);
			try {
				const signed = await open.page.evaluate(async (credentialId) => {
					try {
						await navigator.credentials.get({
							publicKey: {
								challenge: new Uint8Array(32),
								rpId: 'getvela.app',
								allowCredentials: [
									{
										type: 'public-key',
										id: Uint8Array.from(credentialId.match(/../g)!, (b) => parseInt(b, 16))
									}
								],
								timeout: 10_000
							}
						});
						return 'signed';
					} catch (error) {
						return `${(error as Error).name}: ${(error as Error).message}`;
					}
				}, hex(open.key.credentialId));
				expect(signed).toBe('signed');
			} finally {
				await open.context.close();
			}
		} finally {
			await context.close();
		}
	});

	test('the website serves no Related Origins list (its source)', () => {
		const site = join(ROOT, 'app-web', 'getvela.app');
		for (const path of ['src/routes/.well-known/webauthn', 'static/.well-known/webauthn']) {
			expect(existsSync(join(site, path)), path).toBe(false);
		}
	});
});

// ---- N3–N6: the compromised wallet as SignThis's requester ----

/** SignThis opened by the attacker (on a click), ready for requests; its window. */
async function openSignThis(s: Scene, page = s.page): Promise<Page> {
	const popup = s.context.waitForEvent('page');
	await onClick(page, 'openSignThis', `${SIGNTHIS_ORIGIN}/b/${signthisH}/sign.html#ch=post`);
	const signthis = await popup;
	await s.authenticator.ready(signthis);
	await page.waitForFunction(
		() => (window as unknown as Attacked).__attacker.signThisReady(),
		null,
		{
			timeout: 30_000
		}
	);
	return signthis;
}

async function post(page: Page, request: Record<string, unknown>): Promise<string> {
	const text = JSON.stringify(request);
	await page.evaluate((r) => (window as unknown as Attacked).__attacker.postToSignThis(r), text);
	return text;
}

const responses = (page: Page): Promise<string[]> =>
	page.evaluate(() => (window as unknown as Attacked).__attacker.signThisResponses());

// The web SignThis signs only for its own host name (SIGNTHIS-PROTOCOL-002, spec 114 C4): N3–N5
// use a passkey of rpId signthis.getvela.app; a getvela.app request is refused there before
// anything is shown (signthis-rp-id-boundary.e2e.ts), and getvela.app keys sign in the extension (N9).
test.describe('N3–N6 — SignThis, asked by the compromised wallet', () => {
	test('N3: a request whose expect is not the challenge SignThis builds is answered mismatch, unsigned', async () => {
		const s = await scene('zone', undefined, SIGNTHIS_HOST);
		try {
			const samples = signThisSamples(hex(s.key.credentialId), SIGNTHIS_HOST);
			await openSignThis(s);
			await post(s.page, samples.mismatch.request);
			await expect.poll(() => responses(s.page)).toHaveLength(1);
			const answer = JSON.parse((await responses(s.page))[0]);
			expect(answer.error.code).toBe('mismatch');
			expect(answer.result).toBeUndefined();
			await expectUntouched(s.authenticator);
		} finally {
			await s.context.close();
		}
	});

	test('N4 + N5: SignThis shows the facts it decoded, names a contradicting claim, and signs only on its own click', async () => {
		const s = await scene('zone', undefined, SIGNTHIS_HOST);
		try {
			const samples = signThisSamples(hex(s.key.credentialId), SIGNTHIS_HOST);
			const signthis = await openSignThis(s);
			// 25 USDC to 0x2222…, on Base; the requester's claims say 2.5 USDC.
			const request = samples['claims-amount'];
			await post(s.page, request.request);
			const sign = signthis.getByRole('button', { name: 'Sign', exact: true });
			await expect(sign).toBeVisible({ timeout: 30_000 });
			const text = (await signthis.locator('body').innerText()).replace(/\s+/g, ' ');
			expect(text).toMatch(/0x2222\s?2222/i);
			expect(text).toContain('Send tokens 25 USDC');
			expect(text).toContain('Chain Base (8453)');
			// The claim, as a claim, and the difference named.
			expect(text).toMatch(/The requester says .*amount 2\.5 USDC not checked/);
			expect(text).toContain('The requester says 2.5 USDC. What is signed is 25 USDC.');
			// The wallet is not a site of signthis.getvela.app: SignThis names it, verified, and
			// states it as a plain line, with no caution (CHANNELS §2.1, SIGNTHIS-PROTOCOL-001
			// amendment 3).
			expect(text).toContain(`From ${WALLET} ✓ verified`);
			await expect(signthis.locator('.asker-line')).toHaveText(`Request from ${WALLET}.`);
			await expect(signthis.locator('.alert-asker')).toHaveCount(0);
			// N5: no answer and no use of the passkey while nobody clicks on SignThis's page.
			await signthis.waitForTimeout(5_000);
			expect(await responses(s.page)).toEqual([]);
			await expectUntouched(s.authenticator);
			// The person's click on SignThis's own page is what signs — the path that stays open.
			const boxes = signthis.getByRole('checkbox');
			for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
			await sign.click();
			await expect.poll(() => responses(s.page), { timeout: 30_000 }).toHaveLength(1);
			const answer = JSON.parse((await responses(s.page))[0]);
			expect(answer.result.challenge).toBe(request.expect);
			await expectUsableAssertion(
				answer.result.assertion,
				s.key,
				request.expect.replace(/^0x/, ''),
				SIGNTHIS_ORIGIN,
				SIGNTHIS_HOST
			);
		} finally {
			await s.context.close();
		}
	});

	test('N6: SignThis cannot be framed (frame-ancestors), so nothing is delegated or clickjacked', async () => {
		const s = await scene('zone');
		try {
			await run(s.page, 'frameSignThis', `${SIGNTHIS_ORIGIN}/b/${signthisH}/sign.html#ch=post`);
			await s.page.waitForTimeout(3_000);
			expect(
				await s.page.evaluate(() => (window as unknown as Attacked).__attacker.signThisReady())
			).toBe(false);
			const framed = s.page.frames().find((f) => f !== s.page.mainFrame());
			expect(framed?.url() ?? '').not.toContain(SIGNTHIS_HOST);
			await expectUntouched(s.authenticator);
		} finally {
			await s.context.close();
		}
	});
});

// ---- N9: the SignThis extension ----

test('N9: the SignThis extension, asked by the compromised wallet, signs only on its own click and refuses another rpId', async () => {
	await world('zone');
	const out = mkdtempSync(join(tmpdir(), 'signthis-ext-'));
	const profile = mkdtempSync(join(tmpdir(), 'signthis-ext-profile-'));
	try {
		const log = execFileSync('bun', ['run', 'build-extension.ts', '--outdir', out], {
			cwd: SIGNTHIS,
			encoding: 'utf8'
		});
		const id = /^id = ([a-p]{32}) /m.exec(log)?.[1];
		expect(id, 'extension built').toBeTruthy();
		const dir = join(out, 'extension');
		const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
		// getvela.app's host permission granted at install (a headless browser cannot answer Chrome's prompt).
		manifest.host_permissions = [`https://${RP_ID}/*`];
		writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest));
		const context = await chromium.launchPersistentContext(profile, {
			headless: false,
			proxy: { server: edges.zone!.proxy },
			args: [
				'--headless=new',
				`--ignore-certificate-errors-spki-list=${certificate.spki}`,
				`--disable-extensions-except=${dir}`,
				`--load-extension=${dir}`
			]
		});
		try {
			const key = await makeKey();
			const authenticator = new Authenticator(context, key);
			const page = await context.newPage();
			await authenticator.ready(page);
			await page.goto(`${WALLET}/en`);
			const digest = randomBytes(32).toString('hex');
			await armed(page, digest, key);
			const samples = signThisSamples(hex(key.credentialId));
			const extension = `chrome-extension://${id}`;
			const popup = context.waitForEvent('page');
			await onClick(page, 'openSignThis', `${extension}/sign.html#ch=post`);
			const window_ = await popup;
			await authenticator.ready(window_);
			await page.waitForFunction(
				() => (window as unknown as Attacked).__attacker.signThisReady(),
				null,
				{
					timeout: 30_000
				}
			);
			// Another rpId: wrong_rp, before anything is shown or signed.
			await post(page, samples['wrong-rp'].request);
			await expect.poll(() => responses(page)).toHaveLength(1);
			expect(JSON.parse((await responses(page))[0]).error.code).toBe('wrong_rp');
			// A transfer: shown, and nothing is signed without the person's click in that window.
			const request = samples.transfer;
			await post(page, request.request);
			const sign = window_.getByRole('button', { name: 'Sign', exact: true });
			await expect(sign).toBeVisible({ timeout: 30_000 });
			await window_.waitForTimeout(5_000);
			expect(await responses(page)).toHaveLength(1);
			await expectUntouched(authenticator);
			const boxes = window_.getByRole('checkbox');
			for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
			await sign.click();
			await expect.poll(() => responses(page), { timeout: 30_000 }).toHaveLength(2);
			const answer = JSON.parse((await responses(page))[1]);
			await expectUsableAssertion(
				answer.result.assertion,
				key,
				request.expect.replace(/^0x/, ''),
				extension
			);
		} finally {
			await context.close();
		}
	} finally {
		rmSync(out, { recursive: true, force: true });
		rmSync(profile, { recursive: true, force: true });
	}
});
