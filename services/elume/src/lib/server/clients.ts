/**
 * Client credentials (docs/api.md "Client credentials"): a program that holds an Ethereum key (a
 * wallet) signs in with its own EIP-4361 signature and gets a token that reads explanations as
 * that address, and nothing else.
 *
 * - `POST /api/v1/clients/nonce`: a nonce, its `Issued At`, and what the message must name
 *   (this deployment's domain and URI, the chain sub3 bills on).
 * - `POST /api/v1/clients`: the signed message is read strictly (siwe.ts), the nonce spent, the
 *   signature asked of that chain (signature-check.ts: ERC-1271, ERC-6492 for an account not yet
 *   deployed, ecrecover for an account without code), and a token is made: opaque, kept only as
 *   its SHA-256, one per (address, installation), ninety days from its last use.
 * - The token is accepted as `Authorization: Bearer` by `/inspect`, `/explain` and `/account`
 *   (handlers.ts `authenticate`), and by nothing else: it buys nothing, changes nothing, makes no
 *   credential (an exchange takes a signature, never a bearer) and lists no clients; it may remove
 *   only itself.
 * - `GET /api/v1/clients`, `DELETE /api/v1/clients/{id}`: the address's own sub3 session lists and
 *   removes its clients (the account page).
 *
 * Fails closed like the paid API: without sub3 configured there is no chain to check a signature
 * on, and these endpoints answer 503 `not_configured`.
 */
import { KIB, bearer, json, onlyFields, readBody, readJsonObject, sha256Hex } from './api.ts';
import { callerOf, notConfigured, scopeOf, type Caller } from './billing.ts';
import { alchemyUrl } from './alchemy.ts';
import { Ledger, type SqlDb } from './ledger.ts';
import { ANONYMOUS_PER_MINUTE } from './pricing.ts';
import { Problem } from './problem.ts';
import { checkSignature, signatureKind } from './signature-check.ts';
import { SiweError, clientResources, parseSiwe, siweHash, type Siwe } from './siwe.ts';
import {
	billingOf,
	sub3For,
	type ElumeEnv,
	type Network,
	type Sub3,
	type Sub3Config
} from './sub3.ts';
import type { Fetch } from './transport.ts';

/** Every client token starts so: what tells it from a sub3 session token (a JWT) at a glance. */
export const CLIENT_TOKEN_PREFIX = 'elume_ct_';
const CLIENT_TOKEN = /^elume_ct_[A-Za-z0-9_-]{43}$/;

/** A nonce is good for this long after it is issued, and for one exchange. */
export const NONCE_TTL_MS = 10 * 60_000;
/** A client token expires this long after its last use. */
export const CLIENT_IDLE_MS = 90 * 86_400_000;
/** A use moves `last_used_at` at most this often (one write a minute per client at most). */
export const TOUCH_EVERY_MS = 60_000;
/** Clients one address may hold at once (409 beyond: remove one first). */
export const MAX_CLIENTS_PER_ADDRESS = 50;
/** An exchange's body, and the signature in it (an ERC-6492 signature carries a deployment). */
export const CLIENT_BODY_MAX = 64 * KIB;
export const MAX_SIGNATURE_BYTES = 24 * KIB;
export const MAX_MESSAGE_CHARS = 4096;
/** Nonces and exchanges per IP and minute, each counted in each Worker isolate (a brake). */
export const NONCES_PER_MINUTE = 30;
export const EXCHANGES_PER_MINUTE = 30;

/** An installation id: what the client makes once and keeps for this site (16+ random bytes, base64url). */
export const INSTALLATION = /^[A-Za-z0-9_-]{22,64}$/;
const CLIENT_ID = /^cl_[0-9a-f]{32}$/;

export interface ClientDeps {
	dev: boolean;
	fetch?: Fetch;
	now?: () => number;
	sub3?: Sub3;
	ledger?: Ledger;
	/** The RPCs a signature is checked on (tests); default: Elume's own for that chain, then sub3's. */
	rpcs?: (chainId: number) => string[];
}

export const isClientToken = (token: string | null): token is string =>
	!!token && token.startsWith(CLIENT_TOKEN_PREFIX);

// ---------------------------------------------------------------------------
// Brakes (per IP and minute, per isolate: as handlers.ts `authenticate`)
// ---------------------------------------------------------------------------

const brakes = new Map<string, { start: number; count: number }>();

/** Forgets the brakes' counters (tests). */
export function resetClientLimits(): void {
	brakes.clear();
}

function brake(kind: string, request: Request, limit: number, now: number, message: string) {
	const key = `${kind} ${request.headers.get('cf-connecting-ip') ?? 'unknown'}`;
	const slot = brakes.get(key);
	const window = slot && now - slot.start < 60_000 ? slot : { start: now, count: 0 };
	window.count++;
	if (brakes.size > 10_000) brakes.clear();
	brakes.set(key, window);
	if (window.count > limit) {
		const seconds = Math.max(1, Math.ceil((window.start + 60_000 - now) / 1000));
		throw new Problem(
			429,
			'rate_limited',
			message,
			{ retryAfter: seconds },
			{ 'retry-after': String(seconds) }
		);
	}
}

/** A refused caller is counted against the same per-IP brake as the paid API's (ANONYMOUS_PER_MINUTE). */
async function counted<T>(request: Request, deps: ClientDeps, run: () => Promise<T>): Promise<T> {
	try {
		return await run();
	} catch (error) {
		if (error instanceof Problem && error.status === 401) {
			brake(
				'refused',
				request,
				ANONYMOUS_PER_MINUTE,
				(deps.now ?? Date.now)(),
				'Too many unauthenticated requests from this address'
			);
		}
		throw error;
	}
}

// ---------------------------------------------------------------------------
// The deployment: its sub3 configuration, database and the chain it bills on
// ---------------------------------------------------------------------------

interface Live {
	config: Sub3Config;
	scope: string;
	db: SqlDb;
	sub3: Sub3;
}

/** The sub3 configuration, or 503 not_configured (billing off has no chain to check a signature on). */
function live(request: Request, env: ElumeEnv, deps: ClientDeps): Live {
	const billing = billingOf(env, { host: new URL(request.url).host, dev: deps.dev });
	if (billing.mode === 'unconfigured') throw notConfigured(billing.reason);
	if (billing.mode === 'off')
		throw notConfigured('client credentials need sub3: billing is off on this server');
	return {
		config: billing.config,
		scope: scopeOf(billing.config),
		db: env.DB as SqlDb,
		sub3: deps.sub3 ?? sub3For(billing.config)
	};
}

/** The message's domain: this deployment's sign-in audience (APP_ORIGIN) without its scheme. */
const domainOf = (origin: string) => new URL(origin).host;

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

/** An RPC URL Elume may call: https, or http on this machine (local development). */
function usableRpc(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	try {
		const url = new URL(value);
		if (url.username || url.password) return null;
		if (url.protocol === 'https:' || (url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname)))
			return url.href;
	} catch {
		// not a URL
	}
	return null;
}

/**
 * The RPCs a signature on sub3's chain is checked on: Elume's own node for that chain where it
 * has one, then the RPCs sub3 itself names for its network (`/v1/network` `addEthereumChain`).
 */
function rpcsFor(network: Network, env: ElumeEnv, deps: ClientDeps): string[] {
	if (deps.rpcs) return deps.rpcs(network.chainId);
	const out: string[] = [];
	const key = env.alchemy_key?.trim();
	const own = key ? alchemyUrl(String(network.chainId), key) : null;
	if (own) out.push(own);
	const named = (network as Network & { addEthereumChain?: { rpcUrls?: unknown } }).addEthereumChain
		?.rpcUrls;
	if (Array.isArray(named))
		for (const url of named.slice(0, 4)) {
			const usable = usableRpc(url);
			if (usable && !out.includes(usable)) out.push(usable);
		}
	return out;
}

const iso = (ms: number) => new Date(ms).toISOString();

const hex = (bytes: Uint8Array) =>
	Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

function base64url(bytes: Uint8Array): string {
	let binary = '';
	for (const b of bytes) binary += String.fromCharCode(b);
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));

// ---------------------------------------------------------------------------
// POST /api/v1/clients/nonce
// ---------------------------------------------------------------------------

export async function handleClientNonce(
	request: Request,
	env: ElumeEnv,
	deps: ClientDeps
): Promise<Response> {
	const now = (deps.now ?? Date.now)();
	const d = live(request, env, deps);
	brake('nonce', request, NONCES_PER_MINUTE, now, 'Too many nonces asked from this address');
	// No body, or `{}`: nothing is asked for.
	const text = await readBody(request, KIB);
	if (text.trim()) {
		let body: unknown;
		try {
			body = JSON.parse(text);
		} catch {
			throw new Problem(400, 'invalid_request', 'The body is not valid JSON');
		}
		if (!body || typeof body !== 'object' || Array.isArray(body))
			throw new Problem(400, 'invalid_request', 'The body must be a JSON object');
		onlyFields(body as Record<string, unknown>, []);
	}
	const network = await d.sub3.network();
	const nonce = hex(random(16));
	const issuedAt = iso(now);
	const expiresAt = now + NONCE_TTL_MS;
	await d.db.batch([
		d.db.prepare('DELETE FROM client_nonces WHERE expires_at < ?').bind(now),
		d.db
			.prepare(
				'INSERT INTO client_nonces (nonce, scope, issued_at, expires_at, used_at) VALUES (?, ?, ?, ?, NULL)'
			)
			.bind(nonce, d.scope, issuedAt, expiresAt)
	]);
	return json({
		nonce,
		issuedAt,
		expiresAt: iso(expiresAt),
		domain: domainOf(d.config.origin),
		uri: d.config.origin,
		chainId: network.chainId,
		version: '1'
	});
}

// ---------------------------------------------------------------------------
// POST /api/v1/clients
// ---------------------------------------------------------------------------

const bad = (message: string, details: Record<string, unknown> = {}) =>
	new Problem(400, 'invalid_request', message, details);

/** Characters a label may not hold: controls, format characters (bidi, zero width), separators. */
const UNPRINTABLE = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Co}\p{Cs}]/u;

export function checkLabel(label: unknown): string {
	if (typeof label !== 'string') throw bad('label must be a string', { field: 'label' });
	const chars = [...label].length;
	if (chars < 1 || chars > 64 || label.trim() !== label || UNPRINTABLE.test(label))
		throw bad(
			'label is 1–64 characters, with no control or invisible character and no space at either end',
			{ field: 'label' }
		);
	return label;
}

interface NonceRow {
	issued_at: string;
	expires_at: number;
	used_at: number | null;
}

/** Spends the nonce (once, whatever comes after); 401 sign_in when it cannot be spent. */
async function spendNonce(d: Live, nonce: string, now: number): Promise<NonceRow> {
	const row = await d.db
		.prepare(
			'SELECT issued_at, expires_at, used_at FROM client_nonces WHERE nonce = ? AND scope = ?'
		)
		.bind(nonce, d.scope)
		.first<NonceRow>();
	const again = (reason: string, message: string) =>
		new Problem(401, 'sign_in', `${message}: ask for a new nonce and sign again`, { reason });
	if (!row) throw again('nonce_unknown', 'This nonce was not issued here');
	if (row.used_at !== null) throw again('nonce_used', 'This nonce was already used');
	if (row.expires_at <= now) throw again('nonce_expired', 'This nonce has expired');
	const spent = await d.db
		.prepare(
			'UPDATE client_nonces SET used_at = ? WHERE nonce = ? AND scope = ? AND used_at IS NULL AND expires_at > ?'
		)
		.bind(now, nonce, d.scope, now)
		.run();
	if ((spent.meta.changes ?? 0) !== 1) throw again('nonce_used', 'This nonce was already used');
	return row;
}

export async function handleClientExchange(
	request: Request,
	env: ElumeEnv,
	deps: ClientDeps
): Promise<Response> {
	const now = (deps.now ?? Date.now)();
	const d = live(request, env, deps);
	brake('exchange', request, EXCHANGES_PER_MINUTE, now, 'Too many sign-ins from this address');
	// A bearer is never read here: no credential makes another one.
	const { body } = await readJsonObject(request, CLIENT_BODY_MAX);
	onlyFields(body, ['message', 'signature', 'installation', 'label']);
	const { message, signature, installation } = body;
	if (typeof message !== 'string' || !message || message.length > MAX_MESSAGE_CHARS)
		throw bad(`message is the signed EIP-4361 text, at most ${MAX_MESSAGE_CHARS} characters`, {
			field: 'message'
		});
	if (
		typeof signature !== 'string' ||
		!/^0x(?:[0-9a-fA-F]{2})+$/.test(signature) ||
		(signature.length - 2) / 2 > MAX_SIGNATURE_BYTES
	)
		throw bad(
			`signature is 0x and the signature's bytes in hex, at most ${MAX_SIGNATURE_BYTES} bytes`,
			{
				field: 'signature'
			}
		);
	if (typeof installation !== 'string' || !INSTALLATION.test(installation))
		throw bad('installation is 22–64 of A-Z a-z 0-9 _ - (16 or more random bytes, base64url)', {
			field: 'installation'
		});
	const label = checkLabel(body.label);

	let siwe: Siwe;
	try {
		siwe = parseSiwe(message);
	} catch (error) {
		if (error instanceof SiweError)
			throw bad(`message: ${error.message}`, { field: 'message', rule: error.rule });
		throw error;
	}

	// sub3's network first (its failure spends nothing); then the nonce is spent: whatever is wrong
	// after this, the message cannot be tried again.
	const network = await d.sub3.network();
	return counted(request, deps, async () => {
		const issued = await spendNonce(d, siwe.nonce, now);
		const rule = (rule: string, text: string, extra: Record<string, unknown> = {}) =>
			bad(`message: ${text}`, { field: 'message', rule, ...extra });
		const domain = domainOf(d.config.origin);
		if (siwe.domain !== domain)
			throw rule('domain', `the domain is ${domain}`, { expected: domain });
		if (siwe.uri !== d.config.origin)
			throw rule('uri', `the URI is ${d.config.origin}`, { expected: d.config.origin });
		if (siwe.chainId !== network.chainId)
			throw rule('chain_id', `the chain is the one sub3 bills on, ${network.chainId}`, {
				expected: network.chainId
			});
		if (siwe.issuedAt !== issued.issued_at)
			throw rule('issued_at', 'Issued At is the issuedAt given with the nonce', {
				expected: issued.issued_at
			});
		if (siwe.expirationTime !== null && Date.parse(siwe.expirationTime) <= now)
			throw rule('expiration_time', 'the message has expired');
		if (siwe.notBefore !== null && Date.parse(siwe.notBefore) > now)
			throw rule('not_before', 'the message is not valid yet');
		const resources = clientResources(installation, label);
		if (
			siwe.resources.length !== resources.length ||
			siwe.resources.some((r, i) => r !== resources[i])
		)
			throw rule('resources', 'the resources are the installation and the label, in that order', {
				expected: resources
			});

		const address = siwe.address.toLowerCase();
		const rpcs = rpcsFor(network, env, deps);
		const verdict = rpcs.length
			? await checkSignature(rpcs, { address, hash: siweHash(message), signature }, deps)
			: { kind: 'unchecked' as const, tried: [] };
		if (verdict.kind === 'unchecked') {
			console.warn(
				JSON.stringify({
					event: 'client_signature_unchecked',
					chainId: network.chainId,
					tried: verdict.tried
				})
			);
			throw new Problem(
				503,
				'upstream',
				`The signature could not be checked on chain ${network.chainId} (no RPC answered); ask for a new nonce and sign again`,
				{ chainId: network.chainId, tried: verdict.tried }
			);
		}
		if (verdict.kind === 'invalid')
			throw new Problem(
				401,
				'sign_in',
				`This signature is not ${address}'s on chain ${network.chainId}: ask for a new nonce and sign again`,
				{ reason: 'signature', chainId: network.chainId, kind: signatureKind(signature) }
			);

		const others = await d.db
			.prepare(
				'SELECT COUNT(*) AS n FROM clients WHERE scope = ? AND address = ? AND installation != ?'
			)
			.bind(d.scope, address, installation)
			.first<{ n: number }>();
		if (Number(others?.n ?? 0) >= MAX_CLIENTS_PER_ADDRESS)
			throw new Problem(
				409,
				'conflict',
				`This address already has ${MAX_CLIENTS_PER_ADDRESS} clients: remove one on the account page first`,
				{ limit: MAX_CLIENTS_PER_ADDRESS }
			);

		const token = CLIENT_TOKEN_PREFIX + base64url(random(32));
		const tokenHash = await sha256Hex(token);
		const row = await d.db
			.prepare(
				`INSERT INTO clients (id, scope, address, installation, label, app, token_hash, created_at, signed_in_at, last_used_at)
				 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
				 ON CONFLICT (scope, address, installation) DO UPDATE SET
				   label = excluded.label, app = excluded.app, token_hash = excluded.token_hash,
				   signed_in_at = excluded.signed_in_at, last_used_at = excluded.last_used_at
				 RETURNING id`
			)
			.bind(
				`cl_${hex(random(16))}`,
				d.scope,
				address,
				installation,
				label,
				siwe.app,
				tokenHash,
				now,
				now,
				now
			)
			.first<{ id: string }>();
		if (!row) throw new Problem(500, 'internal', 'The client could not be stored');
		return json({
			client_token: token,
			client_id: row.id,
			address,
			expires_at: iso(now + CLIENT_IDLE_MS)
		});
	});
}

// ---------------------------------------------------------------------------
// The token in use: /inspect, /explain, /account
// ---------------------------------------------------------------------------

export interface ClientCaller extends Caller {
	client: { id: string };
}

interface ClientRow {
	id: string;
	address: string;
	last_used_at: number;
}

const signInAgain = (reason: string) =>
	new Problem(
		401,
		'sign_in',
		reason === 'client_expired'
			? 'This client credential has expired (ninety days unused): sign in again'
			: 'This client credential was removed, replaced or never issued: sign in again',
		{ reason }
	);

/** The client a token stands for, or 401 sign_in. Moves its last use (at most once a minute). */
async function clientOf(d: Live, token: string, now: number): Promise<ClientRow> {
	if (!CLIENT_TOKEN.test(token)) throw signInAgain('client_unknown');
	const row = await d.db
		.prepare('SELECT id, address, last_used_at FROM clients WHERE token_hash = ? AND scope = ?')
		.bind(await sha256Hex(token), d.scope)
		.first<ClientRow>();
	if (!row) throw signInAgain('client_unknown');
	if (row.last_used_at + CLIENT_IDLE_MS <= now) {
		await d.db.prepare('DELETE FROM clients WHERE id = ?').bind(row.id).run();
		throw signInAgain('client_expired');
	}
	if (now - row.last_used_at >= TOUCH_EVERY_MS)
		await d.db
			.prepare('UPDATE clients SET last_used_at = ? WHERE id = ? AND last_used_at < ?')
			.bind(now, row.id, now)
			.run();
	return row;
}

/**
 * The caller behind a client token, as `callerOf` gives a sub3 session's: the same billing, sub3
 * and ledger, for the client's address. Billing off or unconfigured: exactly what `callerOf` says
 * without a token (the fixed development identity, or 503).
 */
export async function clientCallerOf(
	request: Request,
	env: ElumeEnv,
	token: string,
	deps: ClientDeps
): Promise<Caller | ClientCaller> {
	const billing = billingOf(env, { host: new URL(request.url).host, dev: deps.dev });
	if (billing.mode !== 'live' && billing.mode !== 'sandbox')
		return callerOf(request, env, null, deps);
	const d = live(request, env, deps);
	const now = (deps.now ?? Date.now)();
	const row = await clientOf(d, token, now);
	return {
		billing,
		user: row.address,
		sub3: d.sub3,
		ledger: deps.ledger ?? new Ledger(d.db, d.scope, deps.now ?? Date.now),
		client: { id: row.id }
	};
}

// ---------------------------------------------------------------------------
// GET /api/v1/clients, DELETE /api/v1/clients/{id}
// ---------------------------------------------------------------------------

const notForClients = (what: string) =>
	new Problem(
		403,
		'forbidden',
		`A client credential cannot ${what}: sign in with sub3 on the account page`
	);

interface ListedRow {
	id: string;
	label: string;
	app: string;
	created_at: number;
	signed_in_at: number;
	last_used_at: number;
}

export async function handleClientsList(
	request: Request,
	env: ElumeEnv,
	deps: ClientDeps
): Promise<Response> {
	const token = bearer(request);
	if (isClientToken(token)) throw notForClients('list clients');
	const caller = await counted(request, deps, () => callerOf(request, env, token, deps));
	if (caller.billing.mode !== 'live' && caller.billing.mode !== 'sandbox')
		return json({ clients: [] });
	const d = live(request, env, deps);
	const now = (deps.now ?? Date.now)();
	// Expired ones are gone, as their tokens are.
	await d.db
		.prepare('DELETE FROM clients WHERE scope = ? AND address = ? AND last_used_at <= ?')
		.bind(d.scope, caller.user, now - CLIENT_IDLE_MS)
		.run();
	const { results } = await d.db
		.prepare(
			'SELECT id, label, app, created_at, signed_in_at, last_used_at FROM clients WHERE scope = ? AND address = ? ORDER BY last_used_at DESC, id'
		)
		.bind(d.scope, caller.user)
		.all<ListedRow>();
	return json({
		address: caller.user,
		clients: results.map((r) => ({
			client_id: r.id,
			label: r.label,
			app: r.app,
			created_at: iso(r.created_at),
			signed_in_at: iso(r.signed_in_at),
			last_used_at: iso(r.last_used_at),
			expires_at: iso(r.last_used_at + CLIENT_IDLE_MS)
		}))
	});
}

export async function handleClientRemove(
	request: Request,
	env: ElumeEnv,
	deps: ClientDeps,
	id: string
): Promise<Response> {
	const token = bearer(request);
	if (isClientToken(token)) {
		// A client may remove itself, and nothing else.
		const caller = (await counted(request, deps, () =>
			clientCallerOf(request, env, token, deps)
		)) as ClientCaller;
		if (caller.client?.id !== id) throw notForClients('remove another client');
		const d = live(request, env, deps);
		await d.db.prepare('DELETE FROM clients WHERE id = ? AND scope = ?').bind(id, d.scope).run();
		return json({ client_id: id, removed: true });
	}
	const caller = await counted(request, deps, () => callerOf(request, env, token, deps));
	if (caller.billing.mode !== 'live' && caller.billing.mode !== 'sandbox')
		throw new Problem(404, 'not_found', 'No such client');
	const d = live(request, env, deps);
	if (!CLIENT_ID.test(id)) throw new Problem(404, 'not_found', 'No such client');
	const gone = await d.db
		.prepare('DELETE FROM clients WHERE id = ? AND scope = ? AND address = ?')
		.bind(id, d.scope, caller.user)
		.run();
	if ((gone.meta.changes ?? 0) === 0) throw new Problem(404, 'not_found', 'No such client');
	return json({ client_id: id, removed: true });
}
