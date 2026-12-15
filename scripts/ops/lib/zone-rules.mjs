/**
 * Spec 113: the zone controls of `infra/cloudflare/getvela-zone-guard.json`, read and evaluated
 * the way Cloudflare's edge evaluates them — for the hermetic suite's stand-in for the zone
 * (`app-web/vela-wallet/e2e/zone/edge.ts`) and for `zone-guard.mjs`'s own check of the file.
 *
 * Only the part of Cloudflare's Rules language the file uses is understood, and anything else is
 * an error, not a guess: a rule this module cannot read fails the suite instead of passing it.
 *
 *   expression := or
 *   or         := and ("or" and)*
 *   and        := not ("and" not)*
 *   not        := "not" not | "(" or ")" | any | compare
 *   any        := "any(" field "[*]" ("eq" | "ne") string ")"
 *   compare    := field ("eq" | "ne") string | field "in" "{" string* "}"
 *   field      := http.host | http.request.uri.path | http.request.headers["<lowercase name>"]
 *
 * Header names are lowercase, as Cloudflare presents them; a header field is an array of every
 * value the request carried under that name.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const GUARD_FILE = join(
	dirname(fileURLToPath(import.meta.url)),
	'..',
	'..',
	'..',
	'infra',
	'cloudflare',
	'getvela-zone-guard.json'
);

/** The phases this file may hold, and the actions each may use. */
export const PHASES = {
	http_response_headers_transform: ['rewrite'],
	http_request_firewall_custom: ['block']
};

/** The guard file, parsed and checked (every expression readable, every action known). */
export function loadGuard(file = GUARD_FILE) {
	const guard = JSON.parse(readFileSync(file, 'utf8'));
	checkGuard(guard);
	return guard;
}

/** Throws on anything this module (and so the hermetic suite) would not evaluate exactly. */
export function checkGuard(guard) {
	if (typeof guard.zone !== 'string' || typeof guard.signing_host !== 'string') {
		throw new Error('zone guard: zone and signing_host are required');
	}
	const refs = new Set();
	for (const [phase, body] of Object.entries(guard.phases ?? {})) {
		const actions = PHASES[phase];
		if (!actions) throw new Error(`zone guard: unknown phase ${phase}`);
		for (const rule of body.rules ?? []) {
			if (!rule.ref || refs.has(rule.ref))
				throw new Error(`zone guard: missing or repeated ref ${rule.ref}`);
			refs.add(rule.ref);
			if (!actions.includes(rule.action))
				throw new Error(`zone guard: ${rule.ref}: action ${rule.action}`);
			parse(rule.expression);
			if (rule.action === 'rewrite') {
				for (const [name, op] of Object.entries(rule.action_parameters?.headers ?? {})) {
					if (op.operation !== 'set' || typeof op.value !== 'string') {
						throw new Error(`zone guard: ${rule.ref}: header ${name} must be a "set" with a value`);
					}
				}
			}
		}
	}
}

// ---- the expression language, the part the file uses ----

function tokenize(source) {
	const tokens = [];
	const re =
		/\s*(?:(\()|(\))|(\{)|(\})|("(?:[^"\\]|\\.)*")|(\[\*\])|(\[)|(\])|([A-Za-z_][A-Za-z0-9_.]*))/y;
	let at = 0;
	while (at < source.length) {
		if (/^\s*$/.test(source.slice(at))) break;
		re.lastIndex = at;
		const m = re.exec(source);
		if (!m) throw new Error(`expression: cannot read at ${at}: ${source.slice(at, at + 20)}`);
		at = re.lastIndex;
		const text = m[0].trim();
		if (m[5]) tokens.push({ kind: 'string', value: JSON.parse(m[5]) });
		else if (m[9]) tokens.push({ kind: 'word', value: m[9] });
		else tokens.push({ kind: 'punct', value: text });
	}
	return tokens;
}

const FIELDS = new Set(['http.host', 'http.request.uri.path']);

/** Parse an expression into a tree; throws on anything outside the subset above. */
export function parse(source) {
	const tokens = tokenize(source);
	let i = 0;
	const peek = () => tokens[i];
	const take = (value) => {
		const t = tokens[i];
		if (!t || (value !== undefined && t.value !== value)) {
			throw new Error(`expression: expected ${value ?? 'more'} in ${source}`);
		}
		i++;
		return t;
	};
	const string = () => {
		const t = take();
		if (t.kind !== 'string') throw new Error(`expression: expected a string in ${source}`);
		return t.value;
	};
	const field = () => {
		const t = take();
		if (t.kind !== 'word') throw new Error(`expression: expected a field in ${source}`);
		if (t.value === 'http.request.headers') {
			take('[');
			const name = string();
			take(']');
			if (name !== name.toLowerCase())
				throw new Error(`expression: header ${name} must be lowercase`);
			return { header: name };
		}
		if (!FIELDS.has(t.value))
			throw new Error(`expression: field ${t.value} is not understood here`);
		return { field: t.value };
	};
	const op = () => {
		const t = take();
		if (t.value !== 'eq' && t.value !== 'ne') throw new Error(`expression: operator ${t.value}`);
		return t.value;
	};
	function or() {
		let node = and();
		while (peek()?.value === 'or') {
			take('or');
			node = { or: [node, and()] };
		}
		return node;
	}
	function and() {
		let node = not();
		while (peek()?.value === 'and') {
			take('and');
			node = { and: [node, not()] };
		}
		return node;
	}
	function not() {
		const t = peek();
		if (t?.value === 'not') {
			take('not');
			return { not: not() };
		}
		if (t?.value === '(') {
			take('(');
			const node = or();
			take(')');
			return node;
		}
		if (t?.value === 'any') {
			take('any');
			take('(');
			const f = field();
			if (!f.header) throw new Error(`expression: any() over a header only, in ${source}`);
			take('[*]');
			const o = op();
			const value = string();
			take(')');
			return { any: f.header, op: o, value };
		}
		const f = field();
		if (f.header) throw new Error(`expression: a header is read with any(…[*] …) in ${source}`);
		if (peek()?.value === 'in') {
			take('in');
			take('{');
			const values = [];
			while (peek()?.value !== '}') values.push(string());
			take('}');
			return { field: f.field, in: values };
		}
		return { field: f.field, op: op(), value: string() };
	}
	const tree = or();
	if (i !== tokens.length) throw new Error(`expression: unread input in ${source}`);
	return tree;
}

/**
 * Evaluate a parsed (or source) expression against a request:
 * `{ host, path, headers: { "<lowercase name>": string[] } }`.
 */
export function evaluate(expression, request) {
	const node = typeof expression === 'string' ? parse(expression) : expression;
	if (node.or) return evaluate(node.or[0], request) || evaluate(node.or[1], request);
	if (node.and) return evaluate(node.and[0], request) && evaluate(node.and[1], request);
	if (node.not) return !evaluate(node.not, request);
	if (node.any !== undefined) {
		const values = request.headers?.[node.any] ?? [];
		return values.some((v) => (node.op === 'eq' ? v === node.value : v !== node.value));
	}
	const actual = node.field === 'http.host' ? request.host : request.path;
	if (node.in) return node.in.includes(actual);
	return node.op === 'eq' ? actual === node.value : actual !== node.value;
}

/**
 * What the zone does with a request: blocked by a custom rule (its ref), or the response headers
 * the transform rules set. `enabled: false` rules do nothing, as on the edge.
 */
export function zoneDecision(guard, request, { firewall = true, transform = true } = {}) {
	if (firewall) {
		for (const rule of guard.phases.http_request_firewall_custom?.rules ?? []) {
			if (rule.enabled !== false && evaluate(rule.expression, request)) {
				return { blocked: rule.ref, set: {} };
			}
		}
	}
	const set = {};
	if (transform) {
		for (const rule of guard.phases.http_response_headers_transform?.rules ?? []) {
			if (rule.enabled !== false && evaluate(rule.expression, request)) {
				for (const [name, op] of Object.entries(rule.action_parameters.headers))
					set[name] = op.value;
			}
		}
	}
	return { blocked: null, set };
}

/**
 * Spec 114: the names (hosts or DNS wildcards) at or under the signing host other than the
 * signing host itself. A page on `x.signthis.getvela.app` may use rpId `signthis.getvela.app` —
 * the rpId of every new passkey — as the browser's origin rule allows a host under its rpId; no
 * zone header can tell such a page from SignThis. So no such name may exist.
 */
export function namesUnderSigningHost(names, signingHost) {
	const host = signingHost.toLowerCase();
	return [...new Set(names.map((n) => n.toLowerCase().replace(/\.$/, '')))]
		.filter((n) => n !== host && n.endsWith('.' + host))
		.sort();
}
