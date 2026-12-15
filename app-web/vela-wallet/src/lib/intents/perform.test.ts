/**
 * Doing an intent, where the shell decides (spec 103): a cleared history
 * leaves the feed showing none of it, and a language is the page's own URL.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const seams = vi.hoisted(() => ({
	goto: vi.fn(() => Promise.resolve()),
	// A route matches a route path; the packaged extension's files do not.
	match: vi.fn(async (path: string) => (path.includes('.html') ? null : { id: path }))
}));
vi.mock('$app/navigation', () => ({ goto: seams.goto }));
vi.mock('$app/paths', () => ({ match: seams.match }));
vi.mock('#lib/services/preferences.svelte.ts', async (original) => ({
	...(await original<typeof import('#lib/services/preferences.svelte.ts')>()),
	preferences: { setLanguage: vi.fn() }
}));
const cleared = vi.hoisted(() => ({ items: [] as string[], history: 0 }));
vi.mock('#lib/services/device-storage.ts', () => ({
	clearStorageItem: async (item: string) => {
		cleared.items.push(item);
		return [];
	},
	clearAllCaches: async () => []
}));
vi.mock('#lib/wallet/core/feed.svelte.ts', () => ({
	feed: {
		historyCleared: () => {
			cleared.history += 1;
		}
	}
}));

const { perform } = await import('./perform');

function at(pathname: string, search = '') {
	vi.stubGlobal('location', { pathname, search, assign: vi.fn() });
}

beforeEach(() => {
	seams.goto.mockClear();
	vi.unstubAllGlobals();
});

describe('clearing the transaction history', () => {
	it('has the feed read its cleared store again, so nothing cleared still shows', async () => {
		const world = {} as Parameters<typeof perform>[1];
		expect(await perform({ type: 'clear_storage_item', item: 'transactions' }, world)).toBeNull();
		expect(cleared.items).toEqual(['transactions']);
		expect(cleared.history).toBe(1);
		await perform({ type: 'clear_storage_item', item: 'rates' }, world);
		expect(cleared.history).toBe(1);
	});
});

describe('choosing a language', () => {
	const choose = (value: string) =>
		perform(
			{ type: 'set_preference', preference: { kind: 'language', value } },
			{} as Parameters<typeof perform>[1]
		);

	it('goes to this very page in the chosen locale, through the router', async () => {
		at('/en/settings', '?tab=1');
		await choose('zh');
		expect(seams.goto).toHaveBeenCalledWith('/zh/settings?tab=1');
		expect(location.assign).not.toHaveBeenCalled();
	});

	it('loads the packaged extension’s file as a document, which no route matches', async () => {
		at('/en/settings.html');
		await choose('zh');
		expect(seams.goto).not.toHaveBeenCalled();
		expect(location.assign).toHaveBeenCalledWith('/zh/settings.html');
	});
});
