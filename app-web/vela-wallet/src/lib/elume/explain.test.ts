/**
 * Spec 110 I2 on the web: the explained block asks Elume only for the
 * request the sheet's press hands to SignThis, for an account signed in to
 * Elume; shows only an answer bound to the core's own challenge; keeps every
 * line Elume's, with its grade; and offers only "sign in" and "Read it on
 * Elume". The core's decisions (`elume_link`) run for real (wasm); Elume is
 * a stand-in function, never a network.
 */
import '#lib/i18n/wasm-init.server.ts';
import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { elumeKept, elumeConstants, type ElumeCredential, type ElumeHttp } from './core';
import { armExplanation, elumeBlock, explainHanded, resetExplanation } from './explain.svelte';
import { elumeBlockView, ELUME_KEYS, type ElumeMessages } from './block';
import { elumeCredential, elumeSignedIn } from './link.svelte';

class MemoryStorage implements Storage {
	private map = new Map<string, string>();
	get length() {
		return this.map.size;
	}
	clear() {
		this.map.clear();
	}
	getItem(k: string) {
		return this.map.get(k) ?? null;
	}
	key(i: number) {
		return [...this.map.keys()][i] ?? null;
	}
	removeItem(k: string) {
		this.map.delete(k);
	}
	setItem(k: string, v: string) {
		this.map.set(k, v);
	}
}

const ACCOUNT = '0x72b29e75ff34751c9c5e50e0090ef2065b2675e2';
const NOW = 1_796_040_000_000;
const EXPECT = '0x' + 'ab'.repeat(32);
const ID = '0x' + '01'.repeat(16);

/** A SignThis request as the core writes one: claims, credentials, route. */
const REQUEST = JSON.stringify({
	claims: { account: 'Savings', site: 'https://app.example' },
	id: ID,
	method: 'get',
	params: {
		challenge: { eip712: {} },
		credentials: [{ id: '0xa1b2c3' }],
		expect: EXPECT,
		route: { hints: ['client-device'] }
	},
	rpId: 'getvela.app',
	v: 1
});

const credential: ElumeCredential = {
	site: 'https://elume.dev',
	address: ACCOUNT,
	client_id: 'cl_0123456789abcdef0123456789abcdef',
	client_token: 'elume_ct_AbC',
	installation: 'AAECAwQFBgcICQoLDA0ODw',
	expires_at_ms: NOW + 1_000_000
};

const m = Object.fromEntries(ELUME_KEYS.map((k) => [k, `<${k}>`])) as ElumeMessages;

function signIn(): void {
	localStorage.setItem(elumeConstants().clientsKey, elumeKept('', credential));
}

/** Elume's 200 for exactly the bytes it was sent. */
function answerFor(request: ElumeHttp, explanation: unknown, watch: unknown[] = []): string {
	const body = JSON.parse(request.body ?? '{}') as { signthis: string };
	const sent = body.signthis;
	return JSON.stringify({
		overview: {},
		layers: {},
		brief: { watch },
		gist: {},
		accounts: [],
		explanation,
		meta: { charged: { kind: 'plan', points: 1, left: 299 } },
		signthis: {
			requestHash: '0x' + createHash('sha256').update(sent).digest('hex'),
			id: ID,
			challenge: EXPECT,
			fingerprint: EXPECT.slice(2, 10),
			fingerprintOf: 'challenge',
			expect: EXPECT,
			matches: true
		}
	});
}

const words = {
	plain: { text: 'You send 0.02 ETH to 0x2222…2222.', basis: 'Inference' },
	lines: [{ text: 'The run moves 0.02 ETH.', basis: 'Simulated' }]
};

function deps(send: (r: ElumeHttp) => Promise<{ status: number; body: string }>) {
	return { send: vi.fn(send), now: () => NOW, locale: () => 'zh' };
}

async function settled(): Promise<void> {
	for (let i = 0; i < 5; i++) await Promise.resolve();
}

beforeEach(() => {
	vi.stubGlobal('localStorage', new MemoryStorage());
	resetExplanation('req-1');
});
afterEach(() => {
	vi.unstubAllGlobals();
});

describe('the explained block (spec 110 I2)', () => {
	it('asks nothing unless the sheet’s press armed this account', async () => {
		signIn();
		const d = deps(async () => ({ status: 200, body: '{}' }));
		explainHanded(ACCOUNT, REQUEST, d);
		armExplanation('0x0000000000000000000000000000000000000001', 'req-1');
		explainHanded(ACCOUNT, REQUEST, d);
		await settled();
		expect(d.send).not.toHaveBeenCalled();
		expect(elumeBlock.outcome).toBeNull();
	});

	it('sends the handed request without its claims, passkey ids and route, with gist, explain and the locale', async () => {
		signIn();
		let seen: ElumeHttp | null = null;
		const d = deps(async (r) => {
			seen = r;
			return { status: 200, body: answerFor(r, words) };
		});
		armExplanation(ACCOUNT, 'req-1');
		explainHanded(ACCOUNT, REQUEST, d);
		expect(elumeBlock.waiting).toBe(true);
		await settled();
		const sent = seen as unknown as ElumeHttp;
		expect(sent.method).toBe('POST');
		expect(sent.url).toBe('https://elume.dev/api/v1/inspect');
		expect(sent.bearer).toBe('elume_ct_AbC');
		const body = JSON.parse(sent.body ?? '{}');
		expect(Object.keys(body).sort()).toEqual(['explain', 'fields', 'locale', 'signthis']);
		expect(body).toMatchObject({ fields: 'gist', explain: true, locale: 'zh' });
		expect(body.signthis).not.toContain('Savings');
		expect(body.signthis).not.toContain('app.example');
		expect(body.signthis).not.toContain('a1b2c3');
		expect(body.signthis).not.toContain('route');
		expect(JSON.parse(body.signthis).params.expect).toBe(EXPECT);
		// Shown, Elume's words with Elume's grades.
		expect(elumeBlock.waiting).toBe(false);
		const view = elumeBlockView(
			{
				surface: 'status',
				signedIn: true,
				signingIn: false,
				failed: false,
				justSignedIn: false,
				waiting: false,
				outcome: elumeBlock.outcome
			},
			m
		);
		expect(view).toMatchObject({
			kind: 'shown',
			says: '<says>',
			plain: { text: 'You send 0.02 ETH to 0x2222…2222.', gradeLabel: '<gradeInference>' },
			lines: [{ text: 'The run moves 0.02 ETH.', gradeLabel: '<gradeSimulation>' }],
			warning: null,
			tone: 'calm'
		});
		// Only once: the next request is armed by its own press.
		explainHanded(ACCOUNT, REQUEST, d);
		expect(d.send).toHaveBeenCalledTimes(1);
	});

	it('shows nothing when the fingerprint is not the core’s own challenge', async () => {
		signIn();
		const d = deps(async (r) => ({
			status: 200,
			body: answerFor(r, words).replaceAll(EXPECT, '0x' + 'cd'.repeat(32))
		}));
		armExplanation(ACCOUNT, 'req-1');
		explainHanded(ACCOUNT, REQUEST, d);
		await settled();
		expect(elumeBlock.outcome).toEqual({ kind: 'mismatch' });
		expect(
			elumeBlockView(
				{
					surface: 'status',
					signedIn: true,
					signingIn: false,
					failed: false,
					justSignedIn: false,
					waiting: false,
					outcome: elumeBlock.outcome
				},
				m
			)
		).toBeNull();
	});

	it('what Elume says to watch is a warning of its own, raising the block to caution', async () => {
		signIn();
		const d = deps(async (r) => ({
			status: 200,
			body: answerFor(r, words, [{ generic: false }, { generic: true }])
		}));
		armExplanation(ACCOUNT, 'req-1');
		explainHanded(ACCOUNT, REQUEST, d);
		await settled();
		const view = elumeBlockView(
			{
				surface: 'status',
				signedIn: true,
				signingIn: false,
				failed: false,
				justSignedIn: false,
				waiting: false,
				outcome: elumeBlock.outcome
			},
			m
		);
		expect(view).toMatchObject({ kind: 'shown', warning: '<watch>', tone: 'caution' });
	});

	it('payment_required offers "Read it on Elume"; sign_in forgets the credential', async () => {
		signIn();
		armExplanation(ACCOUNT, 'req-1');
		explainHanded(
			ACCOUNT,
			REQUEST,
			deps(async () => ({
				status: 402,
				body: '{"code":"payment_required","reason":"no_points"}'
			}))
		);
		await settled();
		expect(elumeBlock.outcome).toMatchObject({ kind: 'payment', reason: 'no_points' });
		const handoff = (elumeBlock.outcome as { handoff: string }).handoff;
		expect(handoff.startsWith('https://elume.dev/inspect#r=')).toBe(true);
		const linked = Buffer.from(handoff.split('#r=')[1], 'base64url').toString();
		expect(linked).not.toContain('Savings');

		resetExplanation('req-2');
		armExplanation(ACCOUNT, 'req-2');
		explainHanded(
			ACCOUNT,
			REQUEST,
			deps(async () => ({
				status: 401,
				body: '{"code":"sign_in","reason":"client_unknown"}'
			}))
		);
		await settled();
		expect(elumeBlock.outcome).toMatchObject({ kind: 'sign_in', reason: 'client_unknown' });
		expect(elumeCredential(ACCOUNT)).toBeNull();
		expect(elumeSignedIn(ACCOUNT)).toBe(false);
	});

	it('every other answer ends the wait quietly', async () => {
		signIn();
		for (const [status, body] of [
			[429, '{"code":"rate_limited"}'],
			[503, '{"code":"busy"}'],
			[503, '{"code":"not_configured"}'],
			[500, 'oops']
		] as const) {
			resetExplanation('req-1');
			armExplanation(ACCOUNT, 'req-1');
			explainHanded(
				ACCOUNT,
				REQUEST,
				deps(async () => ({ status, body }))
			);
			await settled();
			expect(elumeBlock.outcome, `${status} ${body}`).toEqual({ kind: 'quiet' });
			expect(elumeBlock.waiting).toBe(false);
		}
		resetExplanation('req-1');
		armExplanation(ACCOUNT, 'req-1');
		explainHanded(
			ACCOUNT,
			REQUEST,
			deps(async () => {
				throw new TypeError('network');
			})
		);
		await settled();
		expect(elumeBlock.outcome).toEqual({ kind: 'quiet' });
	});

	it('signed out, nothing is sent: only the free hand-off', async () => {
		const d = deps(async () => ({ status: 200, body: '{}' }));
		armExplanation(ACCOUNT, 'req-1');
		explainHanded(ACCOUNT, REQUEST, d);
		await settled();
		expect(d.send).not.toHaveBeenCalled();
		expect(elumeBlock.outcome).toMatchObject({ kind: 'signed_out' });
		expect((elumeBlock.outcome as { handoff: string }).handoff).toMatch(
			/^https:\/\/elume\.dev\/inspect#r=/
		);
	});

	it('an answer for a request the sheet no longer shows is dropped', async () => {
		signIn();
		let release: (v: { status: number; body: string }) => void = () => {};
		const d = deps(
			(r) =>
				new Promise(
					(resolve) => (release = () => resolve({ status: 200, body: answerFor(r, words) }))
				)
		);
		armExplanation(ACCOUNT, 'req-1');
		explainHanded(ACCOUNT, REQUEST, d);
		resetExplanation('req-2');
		release({ status: 200, body: '' });
		await settled();
		expect(elumeBlock.outcome).toBeNull();
	});
});

describe('the form (spec 110 I3): one quiet line at most', () => {
	const input = {
		surface: 'form' as const,
		signedIn: false,
		signingIn: false,
		failed: false,
		justSignedIn: false,
		waiting: false,
		outcome: null
	};
	it('offers to sign in, with what Elume will see', () => {
		expect(elumeBlockView(input, m)).toEqual({
			kind: 'offer',
			action: '<explain>',
			note: '<privacy>',
			busy: false,
			failed: null
		});
		expect(elumeBlockView({ ...input, signingIn: true }, m)).toMatchObject({
			action: '<signingIn>',
			busy: true
		});
		expect(elumeBlockView({ ...input, failed: true }, m)).toMatchObject({
			failed: '<signInFailed>'
		});
	});
	it('signed in: nothing, or once the line that it explains when SignThis opens', () => {
		expect(elumeBlockView({ ...input, signedIn: true }, m)).toBeNull();
		expect(elumeBlockView({ ...input, signedIn: true, justSignedIn: true }, m)).toEqual({
			kind: 'note',
			text: '<armed>'
		});
	});
});
