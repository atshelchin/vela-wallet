/* eslint-disable @typescript-eslint/no-explicit-any -- the layout's props are a snippet */
/**
 * The root layout in a browser: the page language it sets for every route,
 * and the offline line.
 */
import { flushSync, tick } from 'svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';

const nav = vi.hoisted(() => ({
	route: '/[locale]/settings',
	goto: vi.fn(async () => {})
}));

// Read lazily (a getter), so the reactive session below exists by the time
// anything the layout loads asks for it.
vi.mock('#lib/session/core/session.svelte.ts', () => ({
	session: {
		get view() {
			return sessionState.view;
		}
	}
}));

vi.mock('$app/navigation', () => ({
	goto: nav.goto,
	afterNavigate: () => {},
	beforeNavigate: () => {}
}));
vi.mock('$app/state', () => ({
	page: {
		get route() {
			return { id: nav.route };
		},
		get params() {
			return { locale: pageState.locale };
		},
		data: {}
	},
	updated: { current: false }
}));
vi.mock('$app/paths', () => ({
	resolve: (path: string, params?: Record<string, string>) =>
		path.replace('[locale]', params?.locale ?? 'en')
}));

import Layout from './+layout.svelte';
import { pageLanguage } from '#lib/i18n/page-language.svelte.ts';

const children = createRawSnippet(() => ({ render: () => '<p>settings</p>' }));

/** The session the layout follows, as reactive as the real one. */
class FakeSession {
	view = $state({
		loading: false,
		has_wallet: true,
		address: '0xOne',
		active_index: 0,
		accounts: [] as { account: { address: string } }[],
		allowed_route: 'wallet' as 'loading' | 'onboarding' | 'wallet'
	});
}
const sessionState = new FakeSession();

/** The locale in the path, as reactive as `page.params` is. */
class FakePage {
	locale = $state('zh');
}
const pageState = new FakePage();

afterEach(() => {
	sessionState.view.allowed_route = 'wallet';
	sessionState.view.has_wallet = true;
	pageState.locale = 'zh';
	nav.goto.mockClear();
});

describe('the page language, for the money formatter', () => {
	it('is the path’s locale before the page renders, and follows it', async () => {
		const seen: string[] = [];
		const page = createRawSnippet(() => ({
			render: () => {
				seen.push(pageLanguage());
				return '<p>wallet</p>';
			}
		}));
		const screen = render(Layout, { props: { children: page } as any });
		expect(seen).toEqual(['zh']);

		pageState.locale = 'en';
		flushSync();
		expect(pageLanguage()).toBe('en');
		pageState.locale = 'zh';
		flushSync();
		expect(pageLanguage()).toBe('zh');
		await screen.unmount();
	});

	it('is the document’s own language too, after a switch without a reload', async () => {
		const screen = render(Layout, {
			props: { children: createRawSnippet(() => ({ render: () => '<p>wallet</p>' })) } as any
		});
		flushSync();
		expect(document.documentElement.lang).toBe('zh');
		pageState.locale = 'en';
		flushSync();
		expect(document.documentElement.lang).toBe('en');
		expect(document.documentElement.dir).toBe('ltr');
		await screen.unmount();
	});
});

describe('offline (r4b-15)', () => {
	it('is said once, as offline — not as a request that never arrived', async () => {
		const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
		nav.route = '/[locale]/wallet';
		const screen = render(Layout, { props: { children } as any });
		await tick();
		const lines = [...document.querySelectorAll('p.offline')].map((p) => p.textContent);
		expect(lines).toEqual(["You're offline. Vela updates again once you're back online."]);
		expect(document.body.textContent).not.toContain('never arrived');
		online.mockRestore();
		await screen.unmount();
	});
});
