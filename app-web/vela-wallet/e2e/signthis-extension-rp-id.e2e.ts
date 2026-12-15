/**
 * Spec 114 item 2 (verification): SignThis's Chrome extension and the two rpIds — new passkeys
 * `signthis.getvela.app`, legacy ones `getvela.app` — with every name under `getvela.app`
 * unresolvable (the domains gone, principle 4.5), as `signthis-extension-domain.e2e.ts` does for
 * the legacy rpId alone.
 *
 * 1. What Chrome allows an extension page, by host permission (granted at install here, since a
 *    headless browser cannot answer Chrome's prompt; the page's three files are untouched):
 *    `navigator.credentials.get` for each rpId from `chrome-extension://<id>/sign.html`, under
 *    the permissions {getvela.app}, {signthis.getvela.app}, both, `*.getvela.app`, none.
 * 2. What SignThis does with them: its rpId setting set to `signthis.getvela.app`, a requester
 *    (a page of its own, nothing of Vela's) asks it to sign a SafeOp for a `signthis.getvela.app`
 *    key; the answer is checked here, independently. A request for `getvela.app` is answered
 *    `wrong_rp` / `rp_id_differs` — one rpId per extension today. The setting switched to
 *    `getvela.app`, the legacy key signs too.
 *
 * `SPEC114_DUMP=<dir>` writes the answers, for the fork check of spec 114 (an assertion by a real
 * browser for `signthis.getvela.app`, verified by the deployed contracts).
 */
import { execFileSync } from 'node:child_process';
import { createHash, createPublicKey, randomBytes, verify, webcrypto } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test';

test.setTimeout(5 * 60_000);

const SIGNTHIS = fileURLToPath(new URL('../../../services/signthis', import.meta.url));
const LEGACY_RP = 'getvela.app';
const NEW_RP = 'signthis.getvela.app';
const REQUESTER = 'https://requester.example';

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

/** The requester page's state (set up by `ask`). */
type Requester = { __st: { win: Window | null; ready: boolean; answers: string[] } };
/** An extension page: its storage. */
type ExtensionPage = {
	chrome: { storage: { local: { set(items: Record<string, string>): Promise<void> } } };
};
/** A SignThis answer, as far as this suite reads it. */
type Answer = {
	signer: { rpId: string };
	error?: { code: string; reason: string };
	result: {
		assertion: { authenticatorData: string; clientDataJSON: string; signature: string };
	};
};

let built: { dir: string; H: string; id: string };
let keys: Key[];

// eslint-disable-next-line no-empty-pattern -- Playwright asks for a destructured first argument
test.beforeAll(async ({}) => {
	const out = mkdtempSync(join(tmpdir(), 'signthis-ext-rp-'));
	const log = execFileSync('bun', ['run', 'build-extension.ts', '--outdir', out], {
		cwd: SIGNTHIS,
		encoding: 'utf8'
	});
	const H = /^H = ([0-9a-f]{64})$/m.exec(log)?.[1];
	const id = /^id = ([a-p]{32}) /m.exec(log)?.[1];
	if (!H || !id) throw new Error(log);
	built = { dir: join(out, 'extension'), H, id };
	keys = [await makeKey(NEW_RP), await makeKey(LEGACY_RP)];
});

test.afterAll(() => {
	if (built) rmSync(join(built.dir, '..'), { recursive: true, force: true });
});

/** The extension with exactly `hosts` granted at install, in a fresh profile, the domains gone. */
async function launch(
	hosts: string[]
): Promise<{ context: BrowserContext; close: () => Promise<void> }> {
	const work = mkdtempSync(join(tmpdir(), 'signthis-ext-variant-'));
	const dir = join(work, 'extension');
	cpSync(built.dir, dir, { recursive: true });
	const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as Record<
		string,
		unknown
	>;
	manifest.host_permissions = hosts;
	writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest));
	const profile = join(work, 'profile');
	const context = await chromium.launchPersistentContext(profile, {
		headless: false,
		args: ['--headless=new', `--disable-extensions-except=${dir}`, `--load-extension=${dir}`]
	});
	await context.route(/^https?:\/\//, (route) => {
		const url = new URL(route.request().url());
		if (url.hostname === 'getvela.app' || url.hostname.endsWith('.getvela.app')) {
			return route.abort('namenotresolved');
		}
		if (url.origin === REQUESTER) {
			return route.fulfill({
				status: 200,
				contentType: 'text/html',
				body: '<!doctype html><title>requester</title><button id="go">go</button>'
			});
		}
		return route.abort('failed');
	});
	// The person's authenticator, both keys, in every page.
	const attach = async (page: Page) => {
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
		for (const key of keys) {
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
	};
	const attached = new Map<Page, Promise<void>>();
	(context as unknown as { __attach: (p: Page) => Promise<void> }).__attach = (p: Page) => {
		if (!attached.has(p)) attached.set(p, attach(p));
		return attached.get(p)!;
	};
	context.on(
		'page',
		(p) =>
			void (context as unknown as { __attach: (p: Page) => Promise<void> })
				.__attach(p)
				.catch(() => undefined)
	);
	return {
		context,
		close: async () => {
			await context.close();
			rmSync(work, { recursive: true, force: true });
		}
	};
}

const attachIn = (context: BrowserContext, page: Page) =>
	(context as unknown as { __attach: (p: Page) => Promise<void> }).__attach(page);

/** `get` for `key` from an extension page: 'allowed' or the error. */
function getFrom(page: Page, key: Key): Promise<string> {
	return page.evaluate(
		async ([rp, cred]) => {
			try {
				await navigator.credentials.get({
					publicKey: {
						challenge: new Uint8Array(32).fill(7),
						rpId: rp,
						allowCredentials: [
							{
								type: 'public-key',
								id: Uint8Array.from(cred.match(/../g)!, (b) => parseInt(b, 16))
							}
						],
						userVerification: 'required',
						timeout: 10_000
					}
				});
				return 'allowed';
			} catch (e) {
				return `${(e as Error).name}`;
			}
		},
		[key.rpId, hex(key.credentialId)] as const
	);
}

test('item 2.1: which host permission lets the extension use which rpId (the domains unresolvable)', async () => {
	const variants: [string, string[]][] = [
		['{getvela.app}', [`https://${LEGACY_RP}/*`]],
		['{signthis.getvela.app}', [`https://${NEW_RP}/*`]],
		['both', [`https://${LEGACY_RP}/*`, `https://${NEW_RP}/*`]],
		['*.getvela.app', ['https://*.getvela.app/*']],
		['none', []]
	];
	const table: Record<string, Record<string, string>> = {};
	for (const [name, hosts] of variants) {
		const { context, close } = await launch(hosts);
		try {
			const page = await context.newPage();
			await attachIn(context, page);
			await page.goto(`chrome-extension://${built.id}/sign.html`);
			table[name] = {
				[NEW_RP]: await getFrom(page, keys[0]),
				[LEGACY_RP]: await getFrom(page, keys[1])
			};
		} finally {
			await close();
		}
	}
	console.log(
		`[114 item 2.1] extension ${built.id}, H ${built.H.slice(0, 12)}…: ${JSON.stringify(table)}`
	);
	expect(table['{getvela.app}']).toEqual({ [NEW_RP]: 'SecurityError', [LEGACY_RP]: 'allowed' });
	expect(table['{signthis.getvela.app}']).toEqual({
		[NEW_RP]: 'allowed',
		[LEGACY_RP]: 'SecurityError'
	});
	expect(table.both).toEqual({ [NEW_RP]: 'allowed', [LEGACY_RP]: 'allowed' });
	expect(table.none).toEqual({ [NEW_RP]: 'SecurityError', [LEGACY_RP]: 'SecurityError' });
});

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

/** The requester opens the extension (postMessage channel), sends `request`; the answer. */
async function ask(
	context: BrowserContext,
	requester: Page,
	request: Record<string, unknown>,
	sign: boolean
): Promise<Answer> {
	const origin = `chrome-extension://${built.id}`;
	const opened = context.waitForEvent('page');
	await requester.evaluate((url) => {
		const w = window as unknown as {
			__st: { win: Window | null; ready: boolean; answers: string[] };
		};
		w.__st = { win: null, ready: false, answers: [] };
		window.addEventListener('message', (e) => {
			if (e.data?.signthis === 'ready') w.__st.ready = true;
			if (e.data?.signthis === 'response') w.__st.answers.push(e.data.response);
		});
		w.__st.win = window.open(url, '_blank');
	}, `${origin}/sign.html#ch=post`);
	const page = await opened;
	await attachIn(context, page);
	await requester.waitForFunction(
		() => (window as unknown as Requester).__st.ready === true,
		null,
		{
			timeout: 30_000
		}
	);
	await requester.evaluate(
		([text, o]) =>
			(window as unknown as Requester).__st.win.postMessage(
				{ signthis: 'request', request: text },
				o
			),
		[JSON.stringify(request), origin] as const
	);
	if (sign) {
		const button = page.getByRole('button', { name: 'Sign', exact: true });
		await expect(button).toBeVisible({ timeout: 30_000 });
		for (const box of await page.getByRole('checkbox').all()) await box.check();
		await button.click();
	}
	await requester.waitForFunction(
		() => (window as unknown as Requester).__st.answers.length > 0,
		null,
		{
			timeout: 30_000
		}
	);
	return JSON.parse(
		await requester.evaluate(() => (window as unknown as Requester).__st.answers[0])
	);
}

function expectAnswer(answer: Answer, key: Key, challenge: string): void {
	const origin = `chrome-extension://${built.id}`;
	expect(answer.signer.rpId).toBe(key.rpId);
	const { authenticatorData, clientDataJSON, signature } = answer.result.assertion;
	const auth = unhex(authenticatorData);
	const client = unhex(clientDataJSON);
	expect(hex(auth.subarray(0, 32))).toBe(createHash('sha256').update(key.rpId).digest('hex'));
	expect(auth[32] & 0x04).toBe(0x04);
	const data = JSON.parse(client.toString('utf8'));
	expect(data.origin).toBe(origin);
	expect(data.challenge).toBe(unhex(challenge).toString('base64url'));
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
	expect(
		verify(
			'sha256',
			Buffer.concat([auth, createHash('sha256').update(client).digest()]),
			publicKey,
			unhex(signature)
		)
	).toBe(true);
}

test('item 2.2: SignThis in the extension signs for signthis.getvela.app, and for getvela.app only after a switch', async () => {
	const { context, close } = await launch([`https://${LEGACY_RP}/*`, `https://${NEW_RP}/*`]);
	const dump = process.env.SPEC114_DUMP;
	try {
		// The person sets the extension's rpId (here written to its storage, as its settings do).
		const settings = await context.newPage();
		await settings.goto(`chrome-extension://${built.id}/sign.html`);
		await settings.evaluate(
			(rp) => (globalThis as unknown as ExtensionPage).chrome.storage.local.set({ rpId: rp }),
			NEW_RP
		);
		const requester = await context.newPage();
		await requester.goto(`${REQUESTER}/`);

		const [newKey, legacyKey] = keys;
		const forNew = sample('transfer', NEW_RP, hex(newKey.credentialId));
		const answer = await ask(context, requester, forNew.request, true);
		expectAnswer(answer, newKey, forNew.expect);
		if (dump)
			writeFileSync(
				join(dump, 'extension-new-rp.json'),
				JSON.stringify({ answer, publicKeyHex: newKey.publicKeyHex, challenge: forNew.expect })
			);

		// One rpId at a time: a request for the other is refused before anything is asked.
		const forLegacy = sample('transfer', LEGACY_RP, hex(legacyKey.credentialId));
		const refused = await ask(context, requester, forLegacy.request, false);
		expect(refused.error).toEqual(expect.objectContaining({ code: 'wrong_rp' }));
		console.log(
			`[114 item 2.2] rpId ${NEW_RP} set; a ${LEGACY_RP} request: ${JSON.stringify(refused.error)}`
		);

		// Switched back to getvela.app: the legacy key signs, the domains still gone.
		await settings.evaluate(
			(rp) => (globalThis as unknown as ExtensionPage).chrome.storage.local.set({ rpId: rp }),
			LEGACY_RP
		);
		const again = sample('transfer', LEGACY_RP, hex(legacyKey.credentialId));
		const legacy = await ask(context, requester, again.request, true);
		expectAnswer(legacy, legacyKey, again.expect);
		if (dump)
			writeFileSync(
				join(dump, 'extension-legacy-rp.json'),
				JSON.stringify({
					answer: legacy,
					publicKeyHex: legacyKey.publicKeyHex,
					challenge: again.expect
				})
			);
	} finally {
		await close();
	}
});
