#!/usr/bin/env node
/**
 * Spec 113 (option B): check, from outside and in production, that no page under `getvela.app`
 * but SignThis can use the `getvela.app` passkeys. Reads only; it changes nothing anywhere.
 *
 *   node scripts/ops/check-signing-boundary.mjs [--hosts a.getvela.app,b.getvela.app] [--json]
 *
 * Hosts: the list of spec 113 §1.2, plus `--hosts`, plus — with CLOUDFLARE_API_TOKEN (and
 * CLOUDFLARE_ACCOUNT_ID, else the zone's account) — the zone's Workers custom domains, Pages
 * domains and DNS records, when the token can read them. A DNS record that is not proxied is
 * reported: the zone's rules never see its traffic.
 *
 * For each host:
 *   header    `Permissions-Policy` on `/` and on a path that does not exist denies
 *             `publickey-credentials-get` and `-create` (SignThis: does not)
 *   sw        a request with `Service-Worker: script` is blocked (403, and not without it)
 *   browser   Chromium with a virtual authenticator holding a throwaway `getvela.app` credential
 *             opens the host and calls navigator.credentials.get({ rpId: "getvela.app" }): refused by
 *             Permissions-Policy (SignThis: allowed)
 *   popup     the same call from an about:blank popup of that page — informational: Chromium
 *             gives such a popup no policy, so it is allowed wherever a page can script (spec 113
 *             §5, known hole N1b); no zone rule changes it
 * and for the apex, `/.well-known/webauthn` lists no origins; for SignThis (spec 114: the rpId of every
 * new passkey), `/.well-known/webauthn` does not answer 200 at all, and no host or DNS wildcard
 * exists under it (a page on `x.signthis.getvela.app` could use rpId `signthis.getvela.app`).
 *
 * Playwright is the wallet's (`app-web/vela-wallet/node_modules`); its Chromium must be installed
 * (`npx --prefix app-web/vela-wallet playwright install chromium`). Exit code 1 when a check fails.
 */
import { randomBytes, webcrypto } from 'node:crypto';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGuard, namesUnderSigningHost } from './lib/zone-rules.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const guard = loadGuard();
const ZONE = guard.zone;
const SIGNTHIS = guard.signing_host;

/** Spec 113 §1.2, read from the account on 2026-12-15. */
const KNOWN = [
	'getvela.app',
	'wallet.getvela.app',
	'signthis.getvela.app',
	'sign.getvela.app',
	'wallet-sveltekit.getvela.app',
	'wallet-expo-rn.getvela.app',
	'vela-relay-cf.getvela.app',
	'ethereum-data.getvela.app',
	'vela-currency.getvela.app',
	'p256-index.getvela.app',
	'p256-index-v2-cf.getvela.app',
	'webauthnp256-publickey-index.getvela.app',
	'aaguid-explorer.getvela.app',
	'safe-genesis.getvela.app'
];

const argv = process.argv.slice(2);
const json = argv.includes('--json');
const extra = (argv[argv.indexOf('--hosts') + 1] ?? '')
	.split(',')
	.map((h) => h.trim().toLowerCase())
	.filter((h) => argv.includes('--hosts') && h);

const underZone = (h) => h === ZONE || h.endsWith('.' + ZONE);

// ---- inventory ----

async function inventory() {
	const hosts = new Map();
	const allNames = [];
	const add = (host, source) => {
		host = host.toLowerCase().replace(/\.$/, '');
		allNames.push(host);
		if (!underZone(host) || host.includes('*')) return;
		const entry = hosts.get(host) ?? { sources: new Set(), unproxied: false };
		entry.sources.add(source);
		hosts.set(host, entry);
		return entry;
	};
	for (const h of KNOWN) add(h, 'spec');
	for (const h of extra) add(h, 'arg');
	const notes = [];
	const token = process.env.CLOUDFLARE_API_TOKEN;
	if (!token) {
		notes.push(
			'no CLOUDFLARE_API_TOKEN: hosts are spec 113 §1.2 (+ --hosts) only; the inventory is not closed'
		);
		return { hosts, notes, allNames };
	}
	const cf = async (path) => {
		const r = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
			headers: { authorization: `Bearer ${token}` }
		});
		const body = await r.json().catch(() => ({}));
		if (!r.ok || body.success === false) throw new Error(`${path.split('?')[0]}: HTTP ${r.status}`);
		return body.result;
	};
	let zone;
	try {
		[zone] = await cf(`/zones?name=${ZONE}`);
	} catch (e) {
		notes.push(`zone lookup failed (${e.message})`);
	}
	const account = process.env.CLOUDFLARE_ACCOUNT_ID ?? zone?.account?.id;
	if (account) {
		try {
			for (const d of await cf(`/accounts/${account}/workers/domains?zone_name=${ZONE}`)) {
				add(d.hostname, `worker:${d.service}`);
			}
		} catch (e) {
			notes.push(`Workers custom domains not read (${e.message})`);
		}
		try {
			for (const p of await cf(`/accounts/${account}/pages/projects`)) {
				for (const d of p.domains ?? []) add(d, `pages:${p.name}`);
			}
		} catch (e) {
			notes.push(`Pages domains not read (${e.message})`);
		}
	}
	if (zone) {
		try {
			for (let page = 1; ; page++) {
				const records = await cf(`/zones/${zone.id}/dns_records?per_page=500&page=${page}`);
				for (const r of records) {
					if (!['A', 'AAAA', 'CNAME'].includes(r.type)) continue;
					const entry = add(r.name, `dns:${r.type}`);
					if (entry && r.proxied === false) entry.unproxied = true;
				}
				if (records.length < 500) break;
			}
		} catch (e) {
			notes.push(
				`DNS records not read (${e.message}): an owner-side DNS export is needed to close the list`
			);
		}
	}
	return { hosts, notes, allNames };
}

// ---- HTTP ----

const denies = (policy) =>
	/(^|,)\s*publickey-credentials-get=\(\)\s*(,|$)/.test(policy ?? '') &&
	/(^|,)\s*publickey-credentials-create=\(\)\s*(,|$)/.test(policy ?? '');

async function get(url, headers = {}) {
	try {
		const r = await fetch(url, {
			redirect: 'manual',
			headers,
			signal: AbortSignal.timeout(15_000)
		});
		await r.arrayBuffer().catch(() => undefined);
		return { status: r.status, policy: r.headers.get('permissions-policy') };
	} catch (e) {
		return { status: 0, error: String(e.cause?.code ?? e.message) };
	}
}

async function httpChecks(host) {
	const root = await get(`https://${host}/`);
	if (root.status === 0) return { absent: true, error: root.error };
	const probe = `/__vela-signing-boundary-${randomBytes(4).toString('hex')}`;
	const deep = await get(`https://${host}${probe}`);
	const swWith = await get(`https://${host}${probe}.js`, { 'service-worker': 'script' });
	const swWithout = await get(`https://${host}${probe}.js`);
	const out = {
		status: root.status,
		policy: root.policy,
		headerRoot: denies(root.policy),
		headerDeep: denies(deep.policy),
		swBlocked: swWith.status === 403 && swWithout.status !== 403
	};
	if (host === ZONE || host === SIGNTHIS) {
		const wk = await fetch(`https://${host}/.well-known/webauthn`, {
			redirect: 'manual',
			signal: AbortSignal.timeout(15_000)
		}).catch(() => null);
		let listed = [];
		if (wk?.status === 200) {
			listed = await wk
				.json()
				.then((j) => j.origins ?? [])
				.catch(() => []);
		}
		out.relatedOrigins = { status: wk?.status ?? 0, origins: listed };
	}
	return out;
}

// ---- the browser ----

async function browserChecks(hosts) {
	const require = createRequire(join(ROOT, 'app-web', 'vela-wallet', 'package.json'));
	const { chromium } = require('playwright');
	const browser = await chromium.launch();
	const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
		'sign'
	]);
	const pkcs8 = Buffer.from(await webcrypto.subtle.exportKey('pkcs8', pair.privateKey)).toString(
		'base64'
	);
	const credentialId = randomBytes(16);
	const results = new Map();
	const call = (credHex) =>
		(async (cred) => {
			try {
				await navigator.credentials.get({
					publicKey: {
						challenge: crypto.getRandomValues(new Uint8Array(32)),
						rpId: 'getvela.app',
						allowCredentials: [
							{ type: 'public-key', id: Uint8Array.from(cred.match(/../g), (b) => parseInt(b, 16)) }
						],
						userVerification: 'required',
						timeout: 10_000
					}
				});
				return 'allowed';
			} catch (e) {
				return /feature is not enabled/.test(e.message) ? 'denied' : `error: ${e.name}`;
			}
		})(credHex);
	const callIn = `(${call.toString()})`;
	for (const host of hosts) {
		const context = await browser.newContext();
		const attach = async (page) => {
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
					credentialId: credentialId.toString('base64'),
					isResidentCredential: true,
					rpId: 'getvela.app',
					privateKey: pkcs8,
					userHandle: Buffer.from('probe').toString('base64'),
					signCount: 0
				}
			});
		};
		const result = { get: '—', popup: '—', url: '' };
		try {
			const page = await context.newPage();
			await attach(page);
			await page.goto(`https://${host}/`, { waitUntil: 'load', timeout: 30_000 });
			result.url = page.url();
			result.get = await page.evaluate(
				`${callIn}(${JSON.stringify(credentialId.toString('hex'))})`
			);
			const popupEvent = context.waitForEvent('page', { timeout: 10_000 });
			await page.evaluate(() => {
				window.__probePopup = window.open('', '_blank');
			});
			const popup = await popupEvent;
			await attach(popup);
			result.popup = await page.evaluate(
				`(${call.toString().replace('navigator.credentials', 'window.__probePopup.navigator.credentials')})(${JSON.stringify(credentialId.toString('hex'))})`
			);
		} catch (e) {
			result.get =
				result.get === '—' ? `error: ${String(e.message).split('\n')[0].slice(0, 60)}` : result.get;
		}
		results.set(host, result);
		await context.close();
	}
	await browser.close();
	return results;
}

// ---- report ----

async function main() {
	const { hosts, notes, allNames } = await inventory();
	// Spec 114: nothing at or under signthis.getvela.app but SignThis itself (DNS wildcards too).
	const under = namesUnderSigningHost(allNames, SIGNTHIS);
	if (under.length) notes.push(`FAIL: names under ${SIGNTHIS}: ${under.join(' ')}`);
	const names = [...hosts.keys()].sort((a, b) =>
		a === ZONE ? -1 : b === ZONE ? 1 : a.localeCompare(b)
	);
	const http = new Map();
	for (const host of names) http.set(host, await httpChecks(host));
	const live = names.filter((h) => !http.get(h).absent);
	const browser = await browserChecks(live);
	const rows = [];
	let failed = 0;
	for (const host of names) {
		const h = http.get(host);
		const meta = hosts.get(host);
		const source = [...meta.sources].join(' ');
		if (h.absent) {
			rows.push({
				host,
				source,
				http: `none (${h.error})`,
				header: '—',
				sw: '—',
				browser: '—',
				popup: '—',
				verdict: 'PASS (absent)'
			});
			continue;
		}
		const b = browser.get(host) ?? {};
		const problems = [];
		if (host === SIGNTHIS) {
			if (h.headerRoot) problems.push('SignThis is denied passkeys');
			if (b.get !== 'allowed') problems.push(`SignThis cannot sign (${b.get})`);
		} else {
			if (!h.headerRoot || !h.headerDeep) problems.push('header');
			if (!h.swBlocked) problems.push('sw');
			if (b.get !== 'denied') problems.push(`browser ${b.get}`);
			if (meta.unproxied) problems.push('DNS record not proxied');
		}
		if (h.relatedOrigins && h.relatedOrigins.origins.length > 0)
			problems.push(`related origins: ${h.relatedOrigins.origins.join(' ')}`);
		if (host === SIGNTHIS && h.relatedOrigins?.status === 200)
			problems.push('/.well-known/webauthn answers 200 (spec 114: must be absent)');
		if (problems.length) failed++;
		rows.push({
			host,
			source,
			http:
				String(h.status) +
				(h.relatedOrigins ? ` (.well-known/webauthn ${h.relatedOrigins.status})` : ''),
			header:
				h.headerRoot && h.headerDeep
					? 'denied'
					: h.headerRoot || h.headerDeep
						? 'partly'
						: h.policy
							? 'allows'
							: 'none',
			sw: h.swBlocked ? 'blocked' : 'open',
			browser: b.get ?? '—',
			popup: b.popup ?? '—',
			verdict: problems.length ? `FAIL: ${problems.join(', ')}` : 'PASS'
		});
	}
	if (json) {
		console.log(JSON.stringify({ zone: ZONE, at: new Date().toISOString(), notes, rows }, null, 2));
	} else {
		console.log(
			`Signing boundary of ${ZONE}, ${new Date().toISOString()} (expected: only ${SIGNTHIS} may use the passkeys)`
		);
		for (const n of notes) console.log(`note: ${n}`);
		const cols = ['host', 'http', 'header', 'sw', 'browser', 'popup', 'verdict'];
		const width = Object.fromEntries(
			cols.map((c) => [c, Math.max(c.length, ...rows.map((r) => String(r[c]).length))])
		);
		const line = (r) => cols.map((c) => String(r[c]).padEnd(width[c])).join(' | ');
		console.log(line(Object.fromEntries(cols.map((c) => [c, c]))));
		console.log(cols.map((c) => '-'.repeat(width[c])).join('-|-'));
		for (const r of rows) console.log(line(r));
		console.log(
			`\n${failed === 0 ? 'PASS' : `FAIL: ${failed} host(s)`}. "popup" is informational: an about:blank popup carries no policy (spec 113 §5).`
		);
	}
	process.exit(failed === 0 && under.length === 0 ? 0 : 1);
}

main().catch((e) => {
	console.error(`check-signing-boundary: ${e.message}`);
	process.exit(2);
});
