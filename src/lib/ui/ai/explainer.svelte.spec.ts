/**
 * The explainer's decisions, in the browser: a report whose supplement skip is certain from the
 * report alone (Kevin Rose's order, a sign-in) is not run by itself, and asked, it is sent (the
 * answer always has the plain paragraph); signed in with a plan
 * (here: billing off) it runs by itself from the first time, a notice beside the result until
 * answered ("ask me each time", or dismissed), the answer kept.
 */
import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { account } from '#lib/account/session.svelte.ts';
import type { Config } from '#lib/account/types.ts';
import type { InspectView } from '#lib/core/inspect.ts';
import { Explainer } from './explainer.svelte.ts';
import siwe from '../showcase/snapshots/siwe.json';
import seaport from '../showcase/snapshots/kevin-rose-seaport-2023.json';
import okx from '../showcase/snapshots/okx-swap-fails.json';

const CONFIG = {
	billing: 'off',
	sub3: null,
	ai: { enabled: true, provider: 'openrouter', writer: 'w', verifier: 'v' },
	prices: { perRequest: 1 }
} as unknown as Config;

const ANSWER = {
	explanation: {
		locale: 'en',
		lines: [{ text: 'The source shows it would pay the receiver you set.', cites: ['S1'] }]
	},
	evidence: [],
	charged: { kind: 'free', points: 0, reason: 'billing_off', left: null }
};

let posts: string[] = [];
let stop: () => void = () => {};

/** An explainer on a snapshot's report, inside an effect root (as a component would hold it). */
function explainerOn(snapshot: { report: unknown }) {
	let explainer!: Explainer;
	stop = $effect.root(() => {
		explainer = new Explainer(() => ({
			view: { result: snapshot.report } as unknown as InspectView,
			run: 1,
			inspection: null
		}));
	});
	flushSync();
	return explainer;
}

const settle = async () => {
	for (let i = 0; i < 5; i++) {
		await new Promise((r) => setTimeout(r, 10));
		flushSync();
	}
};

beforeEach(() => {
	localStorage.clear();
	sessionStorage.clear();
	posts = [];
	account.config = CONFIG;
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: RequestInfo | URL) => {
			const url = String(input instanceof Request ? input.url : input);
			posts.push(new URL(url, location.href).pathname);
			const body = url.includes('/api/v1/explain') ? ANSWER : {};
			return new Response(JSON.stringify(body), {
				headers: { 'content-type': 'application/json' }
			});
		})
	);
});
afterEach(() => {
	stop();
	vi.unstubAllGlobals();
	account.config = null;
});

describe('the explainer', () => {
	it.each([
		["Kevin Rose's order", seaport],
		['the showcase sign-in', siwe]
	])(
		'%s: no supplement line can come, so it does not run by itself; asked, the server writes the plain paragraph',
		async (_name, snapshot) => {
			localStorage.setItem('elume.ai.auto', '1');
			const explainer = explainerOn(snapshot);
			await settle();
			// Not run unasked (nothing charged unasked for the paragraph alone).
			expect(explainer.phase.kind).toBe('idle');
			expect(posts.filter((p) => p === '/api/v1/explain')).toEqual([]);
			// Pressed: one request (the answer carries the plain paragraph for every request).
			explainer.start();
			await settle();
			expect(posts.filter((p) => p === '/api/v1/explain')).toHaveLength(1);
			expect(explainer.phase).toMatchObject({ kind: 'done' });
		}
	);

	it('the first automatic run is not held back: it runs, with the notice beside its result', async () => {
		const explainer = explainerOn(okx);
		await settle();
		expect(posts.filter((p) => p === '/api/v1/explain')).toHaveLength(1);
		expect(explainer.phase).toMatchObject({ kind: 'done' });
		expect(explainer.autoNotice).toBe(true);
	});

	it('"ask me each time" is kept, hides the notice and keeps the result', async () => {
		const explainer = explainerOn(okx);
		await settle();
		explainer.answerAutoNotice(false);
		await settle();
		expect(localStorage.getItem('elume.ai.auto')).toBe('0');
		expect(explainer.autoNotice).toBe(false);
		expect(explainer.phase).toMatchObject({ kind: 'done' });
	});

	it('dismissing keeps it automatic and stops the notice', async () => {
		const explainer = explainerOn(okx);
		await settle();
		explainer.answerAutoNotice(true);
		expect(localStorage.getItem('elume.ai.auto')).toBe('1');
		expect(explainer.autoNotice).toBe(false);
	});

	it('"ask me each time" set: nothing is sent until asked', async () => {
		localStorage.setItem('elume.ai.auto', '0');
		const explainer = explainerOn(okx);
		await settle();
		expect(explainer.phase.kind).toBe('idle');
		expect(posts).not.toContain('/api/v1/explain');
	});

	it('with automatic runs on, a report with something to explain is sent by itself', async () => {
		localStorage.setItem('elume.ai.auto', '1');
		explainerOn(okx);
		await settle();
		expect(posts.filter((p) => p === '/api/v1/explain')).toHaveLength(1);
	});

	it('files an answer under the language it was asked in, even when another is picked meanwhile', async () => {
		localStorage.setItem('elume.ai.auto', '1');
		let release: () => void = () => {};
		const gate = new Promise<void>((r) => (release = r));
		vi.stubGlobal(
			'fetch',
			vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
				const url = String(input instanceof Request ? input.url : input);
				if (!url.includes('/api/v1/explain')) return new Response('{}');
				const locale = JSON.parse(String(init?.body ?? '{}')).locale;
				await gate;
				return new Response(
					JSON.stringify({ ...ANSWER, explanation: { ...ANSWER.explanation, locale } }),
					{ headers: { 'content-type': 'application/json' } }
				);
			})
		);
		const explainer = explainerOn(okx);
		await settle();
		expect(explainer.phase.kind).toBe('loading');
		explainer.picked = 'zh';
		release();
		await settle();
		const kept = Object.keys(sessionStorage).filter((k) => k.startsWith('elume.explain.'));
		expect(kept).toHaveLength(1);
		expect(kept[0].endsWith('.en')).toBe(true);
		expect(JSON.parse(sessionStorage.getItem(kept[0])!).result.explanation.locale).toBe('en');
	});
});
