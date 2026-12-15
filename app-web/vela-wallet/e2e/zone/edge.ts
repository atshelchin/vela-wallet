/**
 * Spec 113 (option B): the hermetic world of `signing-boundary.e2e.ts` — the zone `getvela.app`
 * on this machine, with its controls as a layer of their own, apart from every origin behind it.
 *
 *     Chromium ──proxy──▶ edge (this file) ──▶ origins
 *                          │                    ├─ wallet.getvela.app   the wallet build (e2e/preview.mjs),
 *                          │                    │                       compromised or not
 *                          │                    ├─ signthis.getvela.app  SignThis, built from services/signthis
 *                          │                    ├─ getvela.app           a stand-in for the website
 *                          │                    └─ other hosts          a stand-in for any other service
 *                          └─ the zone's rules, read from infra/cloudflare/getvela-zone-guard.json
 *                             (scripts/ops/lib/zone-rules.mjs): the custom rules block, the transform
 *                             rule sets the response header — each can be turned off for a control.
 *
 * The browser reaches every host through this edge as an HTTP proxy (CONNECT), and the edge ends
 * TLS itself with a certificate made for the run, which Chromium is told to accept by its key
 * (`--ignore-certificate-errors-spki-list`), so each page is a secure context with no certificate
 * error, as in production. A host the edge does not serve is refused: nothing leaves the machine.
 */
import { execFileSync } from 'node:child_process';
import { createHash, X509Certificate } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer, request as httpRequest, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo, Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TLSSocket } from 'node:tls';
// @ts-expect-error — a plain ES module of the repository's ops scripts, no types.
import { loadGuard, zoneDecision } from '../../../../scripts/ops/lib/zone-rules.mjs';

export const ZONE = 'getvela.app';
export const SIGNTHIS_HOST = 'signthis.getvela.app';
/** The attacker's own site, outside the zone (spec 113 N2). */
export const ATTACKER_SITE = 'vela-attacker.example';

/** A request as an origin sees it. */
export interface OriginRequest {
	method: string;
	host: string;
	path: string;
	headers: Record<string, string | string[] | undefined>;
	body: Buffer;
}
/** An origin's answer. */
export interface OriginResponse {
	status: number;
	headers: Record<string, string>;
	body: Buffer | string;
}
export type Origin = (request: OriginRequest) => Promise<OriginResponse> | OriginResponse;

/** A certificate for the zone's hosts and the attacker's site, and the hash Chromium accepts. */
export interface Certificate {
	key: Buffer;
	cert: Buffer;
	/** base64(SHA-256(SubjectPublicKeyInfo)), for `--ignore-certificate-errors-spki-list`. */
	spki: string;
}

export function makeCertificate(): Certificate {
	const dir = mkdtempSync(join(tmpdir(), 'vela-edge-cert-'));
	try {
		execFileSync(
			'openssl',
			[
				'req',
				'-x509',
				'-newkey',
				'ec',
				'-pkeyopt',
				'ec_paramgen_curve:P-256',
				'-nodes',
				'-keyout',
				join(dir, 'key.pem'),
				'-out',
				join(dir, 'cert.pem'),
				'-days',
				'2',
				'-subj',
				`/CN=${ZONE}`,
				'-addext',
				`subjectAltName=DNS:${ZONE},DNS:*.${ZONE},DNS:*.${SIGNTHIS_HOST},DNS:${ATTACKER_SITE}`
			],
			{ stdio: 'ignore' }
		);
		const key = readFileSync(join(dir, 'key.pem'));
		const cert = readFileSync(join(dir, 'cert.pem'));
		const spkiDer = new X509Certificate(cert).publicKey.export({ type: 'spki', format: 'der' });
		return { key, cert, spki: createHash('sha256').update(spkiDer).digest('base64') };
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

/** Which of the zone's controls are on: both, as applied, unless a control turns one off. */
export interface ZoneControls {
	firewall: boolean;
	transform: boolean;
}

export interface Edge {
	/** `http://127.0.0.1:<port>`: the proxy Chromium is given. */
	proxy: string;
	/** Every request the edge answered: host, path, and the rule that blocked it, if any. */
	log: { host: string; path: string; blocked: string | null; status: number }[];
	close(): Promise<void>;
}

const guard = loadGuard();

function serveOn(server: Server): Promise<number> {
	return new Promise((resolve) =>
		server.listen(0, '127.0.0.1', () => resolve((server.address() as AddressInfo).port))
	);
}

function readBody(req: IncomingMessage): Promise<Buffer> {
	return new Promise((resolve, reject) => {
		const chunks: Buffer[] = [];
		req.on('data', (c: Buffer) => chunks.push(c));
		req.on('end', () => resolve(Buffer.concat(chunks)));
		req.on('error', reject);
	});
}

/** Header values by lowercase name, as the Rules language reads them. */
function headerArrays(req: IncomingMessage): Record<string, string[]> {
	const out: Record<string, string[]> = {};
	for (let i = 0; i < req.rawHeaders.length; i += 2) {
		const name = req.rawHeaders[i].toLowerCase();
		(out[name] ??= []).push(req.rawHeaders[i + 1]);
	}
	return out;
}

/**
 * Start an edge for `origins` (by host; `*` for every other host of the zone), with the zone's
 * `controls`.
 */
export async function startEdge(
	certificate: Certificate,
	origins: Record<string, Origin>,
	controls: ZoneControls
): Promise<Edge> {
	const log: Edge['log'] = [];
	const served = (host: string) => host === ZONE || host.endsWith('.' + ZONE) || host in origins;

	const inner = createServer(async (req, res) => {
		const host = (req.headers.host ?? '').replace(/:\d+$/, '').toLowerCase();
		const url = new URL(req.url ?? '/', `https://${host}`);
		// The zone's rules run for the zone's hosts only; the attacker's own site is elsewhere.
		const inZone = host === ZONE || host.endsWith('.' + ZONE);
		const decision = (
			inZone
				? zoneDecision(guard, { host, path: url.pathname, headers: headerArrays(req) }, controls)
				: { blocked: null, set: {} }
		) as { blocked: string | null; set: Record<string, string> };
		if (decision.blocked) {
			// Cloudflare's block: a 403 page of its own, before any origin is asked.
			log.push({ host, path: url.pathname, blocked: decision.blocked, status: 403 });
			res.writeHead(403, { 'content-type': 'text/html; charset=utf-8' });
			res.end(`<!doctype html><title>Blocked</title><p>Blocked by the zone (${decision.blocked})`);
			return;
		}
		const origin = origins[host] ?? origins['*'];
		let answer: OriginResponse;
		try {
			answer = await origin({
				method: req.method ?? 'GET',
				host,
				path: `${url.pathname}${url.search}`,
				headers: req.headers,
				body: await readBody(req)
			});
		} catch (error) {
			answer = { status: 502, headers: { 'content-type': 'text/plain' }, body: String(error) };
		}
		const headers: Record<string, string> = {};
		for (const [name, value] of Object.entries(answer.headers)) headers[name.toLowerCase()] = value;
		// The transform rule: `set` replaces whatever the origin sent under that name.
		for (const [name, value] of Object.entries(decision.set)) headers[name.toLowerCase()] = value;
		log.push({ host, path: url.pathname, blocked: null, status: answer.status });
		res.writeHead(answer.status, headers);
		res.end(answer.body);
	});
	inner.keepAliveTimeout = 1_000;

	const proxy = createServer((_req, res) => {
		// Plain-HTTP proxying: nothing in this world is served over http.
		res.writeHead(403);
		res.end('the edge serves https only');
	});
	const sockets = new Set<Socket>();
	proxy.on('connection', (socket: Socket) => {
		sockets.add(socket);
		socket.on('close', () => sockets.delete(socket));
	});
	proxy.on('connect', (req: IncomingMessage, socket: Socket, head: Buffer) => {
		const [host, port] = (req.url ?? '').split(':');
		if (!served(host.toLowerCase()) || (port && port !== '443')) {
			socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
			return;
		}
		socket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
		if (head.length > 0) socket.unshift(head);
		const tls = new TLSSocket(socket, {
			isServer: true,
			key: certificate.key,
			cert: certificate.cert,
			ALPNProtocols: ['http/1.1']
		});
		tls.on('error', () => socket.destroy());
		inner.emit('connection', tls);
	});
	const port = await serveOn(proxy);
	return {
		proxy: `http://127.0.0.1:${port}`,
		log,
		close: async () => {
			for (const socket of sockets) socket.destroy();
			inner.closeAllConnections();
			await new Promise((resolve) => proxy.close(() => resolve(null)));
		}
	};
}

// ---- origins ----

/**
 * The wallet build, as `e2e/preview.mjs` serves it on `localhost`, asked with the host the browser
 * named (the build's own `_headers` host rules apply, as on Cloudflare).
 */
export function walletBuild(baseURL: string): Origin {
	const base = new URL(baseURL);
	return (request) =>
		new Promise<OriginResponse>((resolve, reject) => {
			const headers: Record<string, string> = {};
			for (const [name, value] of Object.entries(request.headers)) {
				if (value === undefined) continue;
				if (['accept-encoding', 'connection', 'proxy-connection', 'keep-alive'].includes(name)) {
					continue;
				}
				headers[name] = Array.isArray(value) ? value.join(', ') : value;
			}
			headers.host = request.host;
			const out = httpRequest(
				{
					host: base.hostname,
					port: base.port,
					method: request.method,
					path: request.path,
					headers
				},
				(res) => {
					const chunks: Buffer[] = [];
					res.on('data', (c: Buffer) => chunks.push(c));
					res.on('end', () => {
						const h: Record<string, string> = {};
						for (const [name, value] of Object.entries(res.headers)) {
							if (value === undefined) continue;
							if (
								['transfer-encoding', 'connection', 'keep-alive', 'content-length'].includes(name)
							) {
								continue;
							}
							h[name] = Array.isArray(value) ? value.join(', ') : value;
						}
						resolve({ status: res.statusCode ?? 502, headers: h, body: Buffer.concat(chunks) });
					});
					res.on('error', reject);
				}
			);
			out.on('error', reject);
			out.end(request.body);
		});
}

/**
 * The compromised wallet: the real build, plus the attacker's module in every page, and the
 * headers a compromised deploy would send — its own Permissions-Policy allowing passkeys for
 * itself and no page CSP (the wallet's own headers are defence in depth; whoever controls the
 * deploy controls them).
 */
export function compromisedWallet(build: Origin, files: Record<string, string>): Origin {
	return async (request) => {
		const path = request.path.split('?')[0];
		if (path in files) {
			return {
				status: 200,
				headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' },
				body: files[path]
			};
		}
		const answer = await build(request);
		answer.headers['permissions-policy'] =
			'publickey-credentials-get=(self), publickey-credentials-create=(self)';
		if (/text\/html/.test(answer.headers['content-type'] ?? '')) {
			// The build's page CSP is the attacker's to write too: it drops it (the zone sets none).
			const html = answer.body
				.toString()
				.replace(/<meta http-equiv="content-security-policy"[^>]*>/i, '');
			answer.body = html.replace(
				'</head>',
				'<script type="module" src="/__attacker.mjs"></script></head>'
			);
		}
		return answer;
	};
}

/** A directory served with its `_headers` rules applied (paths, `*`, `:name`, `! Name`). */
export function staticSite(dir: string): Origin {
	const rules: { pattern: string; headers: [string, string | null][] }[] = [];
	try {
		for (const line of readFileSync(join(dir, '_headers'), 'utf8').split('\n')) {
			if (line.trim() === '' || line.trim().startsWith('#')) continue;
			if (!/^\s/.test(line)) rules.push({ pattern: line.trim(), headers: [] });
			else if (line.trim().startsWith('! '))
				rules.at(-1)?.headers.push([line.trim().slice(2), null]);
			else {
				const at = line.indexOf(':');
				rules.at(-1)?.headers.push([line.slice(0, at).trim(), line.slice(at + 1).trim()]);
			}
		}
	} catch {
		// No `_headers`: none applied.
	}
	const matches = (pattern: string, path: string) => {
		if (pattern.endsWith('*')) return path.startsWith(pattern.slice(0, -1));
		const want = pattern.split('/');
		const have = path.split('/');
		return (
			want.length === have.length &&
			want.every((part, i) => (part.startsWith(':') ? have[i] !== '' : part === have[i]))
		);
	};
	const TYPES: Record<string, string> = {
		html: 'text/html; charset=utf-8',
		js: 'text/javascript; charset=utf-8',
		css: 'text/css; charset=utf-8',
		json: 'application/json',
		svg: 'image/svg+xml'
	};
	return (request) => {
		const path = decodeURIComponent(request.path.split('?')[0]);
		if (path.includes('..')) return { status: 400, headers: {}, body: '' };
		const file = path.endsWith('/') ? `${path}index.html` : path;
		let body: Buffer;
		try {
			body = readFileSync(join(dir, file));
		} catch {
			return { status: 404, headers: { 'content-type': 'text/plain' }, body: 'not found' };
		}
		const headers: Record<string, string> = {
			'content-type': TYPES[file.split('.').pop() ?? ''] ?? 'application/octet-stream'
		};
		for (const rule of rules) {
			if (!matches(rule.pattern, path)) continue;
			for (const [name, value] of rule.headers) {
				if (value === null) delete headers[name.toLowerCase()];
				else headers[name.toLowerCase()] = value;
			}
		}
		return { status: 200, headers, body };
	};
}

/** A page with nothing in it but a button, for a stand-in host; `extra` answers other paths. */
export function standIn(title: string, extra: Record<string, OriginResponse> = {}): Origin {
	return (request) => {
		const path = request.path.split('?')[0];
		if (path in extra) return extra[path];
		if (path === '/' || path.endsWith('.html') || !path.includes('.')) {
			return {
				status: 200,
				headers: { 'content-type': 'text/html; charset=utf-8' },
				body: `<!doctype html><html><head><title>${title}</title></head><body><h1>${title}</h1><button id="go">go</button></body></html>`
			};
		}
		return { status: 404, headers: { 'content-type': 'text/plain' }, body: 'not found' };
	};
}
