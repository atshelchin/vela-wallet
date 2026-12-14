/**
 * Test helper (node only; not a spec): SignThis requests built from SignThis's conformance
 * vectors (services/signthis/vectors), the way the signing page's own harness builds them
 * (services/signthis `dev/samples.ts`):
 * `{ v: 1, id, method, params: { challenge: <recipe>, expect }, claims }`, serialised with
 * JSON.stringify. The bytes are what the signing page would hand over.
 */
import fs from 'node:fs';
import path from 'node:path';

const DIR = path.resolve('../signthis/vectors');

export interface Vector {
	name: string;
	recipe: unknown;
	expect?: string;
	error?: string;
	reason?: string;
	dangerous?: string[];
	opaque?: number;
	source?: string;
	creation?: boolean;
	shapes?: string[];
}

export const RECIPES = JSON.parse(
	fs.readFileSync(path.join(DIR, 'recipes.json'), 'utf8')
) as Vector[];
export const POLICY = JSON.parse(
	fs.readFileSync(path.join(DIR, 'policy.json'), 'utf8')
) as Vector[];

export const POLICY2 = JSON.parse(
	fs.readFileSync(path.join(DIR, 'policy2.json'), 'utf8')
) as Vector[];
export const ACCOUNTS = JSON.parse(
	fs.readFileSync(path.join(DIR, 'accounts.json'), 'utf8')
) as Vector[];
export const ALL = [...RECIPES, ...POLICY, ...POLICY2, ...ACCOUNTS];

export function vector(name: string): Vector {
	const v = ALL.find((x) => x.name === name);
	if (!v) throw new Error(`no vector named ${name}`);
	return v;
}

/** A fixed id per name, so a test's bytes (and the request hash) never change. */
const idOf = (name: string) =>
	`0x${Buffer.from(name.padEnd(16, '.').slice(0, 16), 'utf8').toString('hex')}`;

export interface RequestOptions {
	method?: 'get' | 'create';
	/** Overrides the vector's own expect (a wrong expect: `mismatch`). */
	expect?: string;
	claims?: Record<string, unknown>;
	rpId?: string;
	/** Extra top-level fields (an unknown one makes the request malformed). */
	extra?: Record<string, unknown>;
}

/** The request object for a vector's recipe. */
export function requestFor(name: string, o: RequestOptions = {}): Record<string, unknown> {
	const v = vector(name);
	const expect = o.expect ?? v.expect ?? `0x${'00'.repeat(32)}`;
	const method = o.method ?? 'get';
	return {
		v: 1,
		id: idOf(name),
		method,
		...(o.rpId ? { rpId: o.rpId } : {}),
		params:
			method === 'create'
				? { name: 'Alice', challenge: v.recipe, expect }
				: { challenge: v.recipe, expect },
		claims: o.claims ?? { requester: 'Elume test' },
		...o.extra
	};
}

/** The request bytes, as JSON.stringify writes them (what the signing page receives and hands on). */
export function requestBytes(name: string, o: RequestOptions = {}): Uint8Array {
	return new TextEncoder().encode(JSON.stringify(requestFor(name, o)));
}

/** `/inspect#r=…` exactly as the signing page builds it (signthis.dev src/page/explainer.ts). */
export function inspectPath(bytes: Uint8Array): string {
	return `/inspect#r=${Buffer.from(bytes).toString('base64url')}`;
}

/** The Vela-derived vectors the e2e and derivation tests use, by what they are. */
export const VELA = {
	transfer: 'vela/safeop-erc20-send',
	batch: 'vela/safeop-batch-multisend-with-fee-leg',
	undeployed: 'vela/safeop-undeployed-with-initcode',
	multisigExecute: 'vela/safeop-multisig-execute',
	personalSign: 'vela/safemessage-personal-sign',
	siwe: 'vela/safemessage-siwe',
	typedV4: 'vela/safemessage-eth_signTypedData_v4-permit',
	approval: 'vela/multisig-member-approval',
	signIn: 'text/vela-signin',
	registry: 'vela/registry-member-proof'
} as const;

/** Round-2 vectors (policy2.json, accounts.json) the tests and the e2e use. */
export const ACCOUNT = {
	creation: 'account/safe-1.4.1/initcode-written-as-steps',
	coinbase: 'account/erc4337-v0.6/coinbase-smart-wallet-execute-erc20',
	unattributed: 'account/kernel-v3.3/replayable-userop-chainid-0'
} as const;
