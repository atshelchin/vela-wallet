/**
 * A SignThis request (signthis.dev SPEC §1), read the way the signing page reads it: the vendored
 * SignThis core (`#lib/vendor/signthis`, VENDORED.md) parses it, builds the challenge from its
 * recipe, applies the refusal rules (§5) and compares the result with `expect`. Nothing here
 * re-implements a rule: "the challenge" means exactly what it means on the signing page.
 *
 * Elume is an explainer (SPEC §4.1), not the signing page, so two things differ, both said on
 * screen: the rpId is not checked (only the signing page knows its own), and a challenge that
 * differs from `expect` is still built and shown (the page answers `mismatch` and shows nothing).
 *
 * Pure and synchronous; no network, no storage.
 */
import {
	MAX_REQUEST_BYTES,
	prepare,
	RequestError,
	type Prepared
} from '#lib/vendor/signthis/core/request.ts';
import { analyse } from '#lib/vendor/signthis/core/analyse.ts';
import { RecipeError } from '#lib/vendor/signthis/core/errors.ts';
import { bytesToHex } from '#lib/vendor/signthis/core/bytes.ts';
import { sha256 } from '#lib/vendor/signthis/core/sha256.ts';
import type { RecipeView } from '#lib/vendor/signthis/core/view-types.ts';
import { readingOf, type Reading } from '#lib/vendor/signthis/page/reading.ts';

/** The file name the signing page gives the request as a Lumen Code (SPEC §4.1). */
export const SIGNTHIS_FILE = 'signthis-request.json';

/** SPEC §1: a request is at most 1 MiB (the vendored core's own limit). */
export const MAX_SIGNTHIS_BYTES = MAX_REQUEST_BYTES;

/**
 * Bytes up to this size are looked at as a possible SignThis request: larger than a request may be,
 * so one just over the limit is still read as SignThis's and refused by its core (`too_large`). A
 * scan never hands over more than 1 MiB (lumen/validate.ts MAX_REQUEST_BYTES).
 */
const SHAPE_BYTES = 2 * MAX_SIGNTHIS_BYTES;

/**
 * Whether a parsed JSON value is shaped as a SignThis request: an object with a numeric `v`, a
 * string `method` and a `params` object holding `challenge` and `expect`. Loose on purpose (a
 * request of another version, or one with an unknown field, is still a SignThis request, read and
 * refused with its reason), and never true of what else Elume reads: a JSON-RPC request's `params`
 * is an array, a deep link's wrapper has `request`, and SignThis forbids both keys.
 */
export function isSignThisShape(value: unknown): boolean {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
	const o = value as Record<string, unknown>;
	if (typeof o.v !== 'number' || typeof o.method !== 'string' || 'request' in o) return false;
	const p = o.params;
	if (!p || typeof p !== 'object' || Array.isArray(p)) return false;
	return 'challenge' in p && 'expect' in p;
}

const UTF8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

/** True when these bytes are a SignThis request by shape (parsed leniently: no rule applied). */
export function isSignThisBytes(bytes: Uint8Array): boolean {
	if (bytes.length === 0 || bytes.length > SHAPE_BYTES) return false;
	try {
		return isSignThisShape(JSON.parse(UTF8.decode(bytes)));
	} catch {
		return false;
	}
}

/** True when this text (the paste box) is a SignThis request by shape. */
export function isSignThisText(text: string): boolean {
	const t = text.trim();
	if (!t.startsWith('{')) return false;
	try {
		return isSignThisShape(JSON.parse(t));
	} catch {
		return false;
	}
}

/** What the signing page answers for a request it will not show (SPEC §6), and why. */
export interface Stopped {
	code: 'malformed' | 'unsupported' | 'refused';
	/** The protocol's own token, e.g. `unknown_field`, `delegatecall_target`. */
	reason: string;
	/** The value the reason is about, when the core names one (a field, an address). */
	detail: string | null;
}

export interface SignThisRead {
	/** The request bytes exactly as received. */
	bytes: Uint8Array;
	/** SHA-256 of those bytes (SPEC §1 `requestHash`); null over the size limit. */
	requestHash: string | null;
	/** The request's `id`, when it could be read. */
	id: string | null;
	method: 'create' | 'get' | null;
	/** The rpId the requester expects, as written (not checked here). */
	rpId: string | null;
	/** Set when the page would answer `malformed`, `unsupported` or `refused`: nothing to compare. */
	stopped: Stopped | null;
	/** The challenge Elume built from the recipe, lowercase hex; null when stopped. */
	challenge: string | null;
	/** The request's `expect`, as written; null when stopped before it is read. */
	expect: string | null;
	/** `challenge === expect`. The signing page signs only then (otherwise it answers `mismatch`). */
	matches: boolean;
	/** The SignThis core's view model (SPEC §4) and the page's reading of its substance. */
	view: RecipeView | null;
	reading: Reading | null;
	/** Everything else the page reads (claims, name, credentials, route), when not stopped. */
	prepared: Prepared | null;
	/** The recipe (`params.challenge`) as parsed, when not stopped: what derive.ts reads. */
	recipe: unknown;
}

/** "malformed: unknown_field (foo)" → its parts. */
function stopOf(error: RecipeError | RequestError): Stopped {
	const m = /^[a-z_]+: [a-z_0-9]+ \((.*)\)$/s.exec(error.message);
	return {
		code: error.code as Stopped['code'],
		reason: error.reason,
		detail: m ? m[1] : null
	};
}

function hexId(value: unknown): string | null {
	return typeof value === 'string' && /^0x[0-9a-f]{32}$/.test(value) ? value : null;
}

/**
 * Reads request bytes as the signing page does. Never throws for any input bytes: a request the
 * page would not show comes back with `stopped` set.
 */
export function readSignThis(bytes: Uint8Array): SignThisRead {
	const out: SignThisRead = {
		bytes,
		requestHash: bytes.length > MAX_SIGNTHIS_BYTES ? null : bytesToHex(sha256(bytes)),
		id: null,
		method: null,
		rpId: null,
		stopped: null,
		challenge: null,
		expect: null,
		matches: false,
		view: null,
		reading: null,
		prepared: null,
		recipe: null
	};
	// A lenient first look, only for what is shown beside a failure (the core decides the rest).
	let parsed: Record<string, unknown> | null = null;
	try {
		const p = JSON.parse(UTF8.decode(bytes)) as unknown;
		if (p && typeof p === 'object' && !Array.isArray(p)) parsed = p as Record<string, unknown>;
	} catch {
		// The core says why.
	}
	if (parsed) {
		out.id = hexId(parsed.id);
		out.method = parsed.method === 'create' || parsed.method === 'get' ? parsed.method : null;
		out.rpId = typeof parsed.rpId === 'string' ? parsed.rpId : null;
	}
	// Elume is not the signing page: it has no rpId of its own, so it gives the request's own (or
	// any name when it states none) and the rpId check passes by construction.
	const rpId = out.rpId ?? 'explainer.invalid';
	try {
		const p = prepare(bytes, rpId);
		out.recipe = (parsed?.params as Record<string, unknown>).challenge;
		return settle(out, p, true);
	} catch (error) {
		if (!(error instanceof RequestError)) throw error;
		if (error.code !== 'mismatch') {
			out.stopped = stopOf(error);
			const params = parsed?.params as Record<string, unknown> | undefined;
			if (typeof params?.expect === 'string') out.expect = params.expect;
			return out;
		}
	}
	// `mismatch` comes last (SPEC §3, request.ts step 8): every other check passed. The challenge is
	// built again and shown; the request's other fields are read by preparing the same request with
	// `expect` set to that challenge, so they are read by the same code.
	const params = (parsed as Record<string, unknown>).params as Record<string, unknown>;
	const { challenge } = analyse(params.challenge);
	const built = bytesToHex(challenge);
	const again = new TextEncoder().encode(
		JSON.stringify({ ...parsed, params: { ...params, expect: built } })
	);
	const p = prepare(again, rpId);
	const read = settle(out, p, false);
	read.expect = params.expect as string;
	read.recipe = params.challenge;
	return read;
}

function settle(out: SignThisRead, p: Prepared, matches: boolean): SignThisRead {
	out.id = p.id;
	out.method = p.method;
	out.challenge = p.view.challenge;
	out.expect = p.view.challenge;
	out.matches = matches;
	out.view = p.view;
	out.reading = readingOf(p.view);
	out.prepared = p;
	return out;
}

/** base64url without padding (RFC 4648 §5), as the signing page writes `#r=`. */
export function toBase64Url(bytes: Uint8Array): string {
	let binary = '';
	for (let i = 0; i < bytes.length; i += 0x8000)
		binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Strict base64url: the alphabet only, no padding, unused low bits zero (one string per bytes). */
export function fromBase64Url(text: string): Uint8Array | null {
	if (!/^[A-Za-z0-9_-]*$/.test(text) || text.length % 4 === 1) return null;
	const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
	let binary: string;
	try {
		binary = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
	} catch {
		return null;
	}
	const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
	return toBase64Url(bytes) === text ? bytes : null;
}

/**
 * The SignThis request in a URL fragment: `#r=<base64url(request bytes)>`, exactly as the signing
 * page builds it (src/page/explainer.ts `inspectUrl`). Only when the decoded bytes are shaped as a
 * SignThis request: Elume's own `#r=` (base64url of `{ "request": … }`) is never one.
 */
export function signThisInFragment(hash: string): Uint8Array | null {
	const r = new URLSearchParams(hash.replace(/^#/, '')).get('r');
	if (!r) return null;
	const bytes = fromBase64Url(r);
	return bytes && isSignThisBytes(bytes) ? bytes : null;
}

/** The link that hands these request bytes to Elume, as the signing page builds it. */
export function signThisFragment(bytes: Uint8Array): string {
	return `r=${toBase64Url(bytes)}`;
}
