/**
 * VELA-ACCOUNT-001 principle 4.5, domain independence (spec 111 D15): an
 * account whose passkey is bound to `getvela.app` still signs while
 * `getvela.app` and every host under it answer nothing — through SignThis's
 * own Chrome extension, the signing path that does not need the domain.
 *
 * - The extension is built here from `services/signthis`
 *   (`build-extension.ts`, its id fixed by `extension.pub`), and its `H` must
 *   be one the core accepts (`signThisPins().extensionVersions`). One line of
 *   its manifest differs: `getvela.app`'s host permission granted at install
 *   (`host_permissions`) instead of asked on a click
 *   (`optional_host_permissions`), because a headless browser cannot answer
 *   Chrome's prompt. The page's three files — what `H` is — are untouched.
 * - The requester is the wallet itself, the deploy bundle this suite serves
 *   on `localhost`, pinned to `getvela.app`'s passkeys
 *   (`__VELA_WEBAUTHN_PROXY_RPID__`), as a copy of the wallet served from any
 *   host would be. The account chose the SignThis extension.
 * - Every request to `getvela.app` or a host under it fails as an
 *   unresolvable name, and every other host but `localhost` is refused: no
 *   service of Vela's answers.
 * - The passkey is Chrome's virtual authenticator in the extension's window.
 *
 * Passes when the wallet's core accepted the answer (the site got its
 * signature) and the assertion verifies here, independently: its
 * `authenticatorData` is for `SHA-256("getvela.app")` with the user verified,
 * its `clientDataJSON` comes from the extension's origin, and its signature
 * verifies under the account's public key.
 */
import { execFileSync } from 'node:child_process';
import { createHash, createPublicKey, verify, webcrypto } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test';

const SIGNTHIS = fileURLToPath(new URL('../../../services/signthis', import.meta.url));
const RP_ID = 'getvela.app';
const MESSAGE = 'Signed with getvela.app unreachable';

const hex = (bytes: ArrayBuffer | Uint8Array) => Buffer.from(new Uint8Array(bytes)).toString('hex');
const unhex = (value: string) => Buffer.from(value.replace(/^0x/, ''), 'hex');

interface Core {
	computeSafeAddress: (x: Uint8Array, y: Uint8Array) => { address: string };
	signThisPins: () => string;
}

async function core(): Promise<Core> {
	const loader = pathToFileURL(
		fileURLToPath(new URL('../../../rust/scripts/load-wasm-node.mjs', import.meta.url))
	).href;
	const { loadShippedCore } = (await import(loader)) as { loadShippedCore: () => Promise<Core> };
	return loadShippedCore();
}

/** SignThis's extension, built from this checkout; its folder, `H` and id. */
function buildExtension(): { dir: string; H: string; id: string } {
	const out = mkdtempSync(join(tmpdir(), 'signthis-build-'));
	const log = execFileSync('bun', ['run', 'build-extension.ts', '--outdir', out], {
		cwd: SIGNTHIS,
		encoding: 'utf8'
	});
	const H = /^H = ([0-9a-f]{64})$/m.exec(log)?.[1];
	const id = /^id = ([a-p]{32}) /m.exec(log)?.[1];
	if (!H || !id) throw new Error(`build-extension.ts said no H or id:\n${log}`);
	// getvela.app's host permission at install: the one line that differs.
	const dir = join(out, 'extension');
	const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as Record<
		string,
		unknown
	>;
	manifest.host_permissions = [`https://${RP_ID}/*`];
	writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest));
	return { dir, H, id };
}

async function authenticatorIn(
	context: BrowserContext,
	page: Page,
	key: { pkcs8: Buffer; credentialId: Uint8Array }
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
			credentialId: Buffer.from(key.credentialId).toString('base64'),
			isResidentCredential: true,
			rpId: RP_ID,
			privateKey: key.pkcs8.toString('base64'),
			userHandle: Buffer.from('Domain Gone').toString('base64'),
			signCount: 0
		}
	});
}

test('an account signs with its getvela.app passkey while getvela.app answers nothing (principle 4.5)', async ({
	baseURL
}) => {
	test.setTimeout(5 * 60_000);
	const wasm = await core();
	const built = buildExtension();
	const pins = JSON.parse(wasm.signThisPins()) as {
		extensionId: string;
		extensionVersions: string[];
	};
	// The bytes are a release the wallet accepts, under the id it pins.
	expect(pins.extensionVersions).toContain(built.H);
	expect(built.id).toBe(pins.extensionId);
	expect(
		createHash('sha256')
			.update(readFileSync(join(built.dir, 'sign.html')))
			.digest('hex')
	).toBe(built.H);
	const origin = `chrome-extension://${built.id}`;

	const profile = mkdtempSync(join(tmpdir(), 'signthis-profile-'));
	const context = await chromium.launchPersistentContext(profile, {
		headless: false,
		baseURL,
		args: [
			'--headless=new',
			`--disable-extensions-except=${built.dir}`,
			`--load-extension=${built.dir}`
		]
	});
	try {
		// The domain is gone: every request to it, or to any host under it,
		// fails as an unresolvable name. Nothing else but this machine answers.
		const gone = new RegExp(`^https?://([a-z0-9-]+\\.)*${RP_ID.replace('.', '\\.')}(?=[:/]|$)`);
		const toDomain: string[] = [];
		const elsewhere = new Set<string>();
		await context.route(/^https?:\/\//, (route) => {
			const url = route.request().url();
			if (gone.test(url)) {
				toDomain.push(url);
				return route.abort('namenotresolved');
			}
			const { hostname, host } = new URL(url);
			if (hostname === 'localhost' || hostname === '127.0.0.1') return route.continue();
			elsewhere.add(host);
			return route.abort('failed');
		});

		const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
			'sign',
			'verify'
		]);
		const raw = new Uint8Array(await webcrypto.subtle.exportKey('raw', pair.publicKey));
		const key = {
			pkcs8: Buffer.from(await webcrypto.subtle.exportKey('pkcs8', pair.privateKey)),
			credentialId: webcrypto.getRandomValues(new Uint8Array(16))
		};
		const address = wasm.computeSafeAddress(raw.slice(1, 33), raw.slice(33, 65)).address;

		await context.addInitScript(
			([pub, id, addr]) => {
				if (location.hostname !== 'localhost') return;
				// A copy of the wallet served from a host of its own, signing for
				// getvela.app's passkeys — what remains when the domain is gone.
				(
					window as unknown as { __VELA_WEBAUTHN_PROXY_RPID__?: string }
				).__VELA_WEBAUTHN_PROXY_RPID__ = 'getvela.app';
				// SignThis's answers, as they arrive, for the check below.
				const answers: string[] = [];
				(window as unknown as { __signthis: string[] }).__signthis = answers;
				window.addEventListener('message', (event) => {
					const data = event.data as { signthis?: string; response?: string } | null;
					if (data?.signthis === 'response' && typeof data.response === 'string') {
						answers.push(data.response);
					}
				});
				localStorage.setItem('vela.intro.seen', String(Date.now()));
				localStorage.setItem('vela.launch.played', String(Date.now()));
				localStorage.setItem('vela.dev.console', '1');
				if (localStorage.getItem('vela.accounts')) return;
				localStorage.setItem(
					'vela.accounts',
					JSON.stringify([
						{
							id,
							name: 'Domain Gone',
							address: addr,
							public_key_hex: pub,
							created_at_iso: '2026-12-14T00:00:00.000Z',
							keys: [
								{
									credential_id: id,
									public_key_hex: pub,
									name: 'Domain Gone',
									transports: 'internal'
								}
							],
							sign_in_key: { credential_id: id, method: 'platform', transports: 'internal' },
							signing_domain: 'getvela.app',
							signing_venue: { type: 'signthis', channel: 'extension' }
						}
					])
				);
				localStorage.setItem('vela.activeAccountIndex', '0');
			},
			[hex(raw), hex(key.credentialId), address] as const
		);

		const page = await context.newPage();
		await page.goto('/en/wallet');
		await expect(page.getByText('Domain Gone').first()).toBeVisible({ timeout: 60_000 });
		await page.waitForFunction(
			() => (window as unknown as { vela?: { requester?: unknown } }).vela?.requester !== undefined,
			null,
			{ timeout: 60_000 }
		);

		// A site's personal_sign, as the wallet's own test requester asks it.
		await page.evaluate(
			([message, account]) => {
				const w = window as unknown as {
					vela: { requester: { fire(method: string, params: unknown[]): Promise<unknown> } };
					__answer?: unknown;
					__error?: unknown;
				};
				void w.vela.requester
					.fire('personal_sign', [message, account])
					.then((r) => (w.__answer = r))
					.catch((e) => (w.__error = e));
			},
			['0x' + Buffer.from(MESSAGE, 'utf8').toString('hex'), address] as const
		);
		const confirm = page.getByTestId('signing-confirm');
		await expect(confirm).toBeEnabled({ timeout: 60_000 });
		const opened = context.waitForEvent('page');
		await confirm.click();
		const signthis = await opened;
		await authenticatorIn(context, signthis, key);
		await signthis.waitForLoadState('domcontentloaded');
		expect(signthis.url()).toBe(`${origin}/sign.html#ch=post`);
		const sign = signthis.getByRole('button', { name: 'Sign', exact: true });
		await expect(sign).toBeVisible({ timeout: 60_000 });
		const boxes = signthis.getByRole('checkbox');
		for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
		await sign.click();

		// The wallet's core took the answer: the site has its signature.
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
				__error?: { message?: string };
				__signthis: string[];
			};
			return {
				answer: w.__answer,
				error: w.__error?.message ?? null,
				signthis: w.__signthis
			};
		});
		expect(outcome.error).toBeNull();
		expect(String(outcome.answer)).toMatch(/^0x[0-9a-f]+$/i);

		// And independently of the wallet: the assertion SignThis returned.
		expect(outcome.signthis).toHaveLength(1);
		const answer = JSON.parse(outcome.signthis[0]) as {
			signer: { rpId: string };
			result: {
				assertion: { authenticatorData: string; clientDataJSON: string; signature: string };
			};
		};
		expect(answer.signer.rpId).toBe(RP_ID);
		const { authenticatorData, clientDataJSON, signature } = answer.result.assertion;
		const auth = unhex(authenticatorData);
		const client = unhex(clientDataJSON);
		expect(hex(auth.subarray(0, 32))).toBe(createHash('sha256').update(RP_ID).digest('hex'));
		expect(auth[32] & 0x04, 'the user verified').toBe(0x04);
		const data = JSON.parse(client.toString('utf8')) as { type: string; origin: string };
		expect(data.type).toBe('webauthn.get');
		expect(data.origin).toBe(origin);
		const publicKey = createPublicKey({
			key: {
				kty: 'EC',
				crv: 'P-256',
				x: Buffer.from(raw.slice(1, 33)).toString('base64url'),
				y: Buffer.from(raw.slice(33, 65)).toString('base64url')
			},
			format: 'jwk'
		});
		const signed = Buffer.concat([auth, createHash('sha256').update(client).digest()]);
		expect(verify('sha256', signed, publicKey, unhex(signature)), 'the account’s key').toBe(true);

		console.log(
			`[4.5] H ${built.H.slice(0, 12)}…, ${toDomain.length} request(s) to ${RP_ID} and its hosts, every one unresolved; other hosts refused: ${[...elsewhere].sort().join(', ') || 'none'}`
		);
	} finally {
		await context.close();
		rmSync(profile, { recursive: true, force: true });
		rmSync(join(built.dir, '..'), { recursive: true, force: true });
	}
});
