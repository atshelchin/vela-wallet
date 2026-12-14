/** The lists settings: defaults, what is stored, and the event the core is sent. */
import { describe, expect, it } from 'vitest';
import { eventListsChanged } from '#lib/core/generated/inspect/inspect.ts';
import {
	DEFAULT_LISTS,
	LISTS_KEY,
	applyLists,
	coreLists,
	isTokenListUrl,
	listsEvent,
	parseLists,
	readLists,
	writeLists
} from './lists.svelte.ts';

/** A Storage in memory. */
function memory(): Storage {
	const m = new Map<string, string>();
	return {
		get length() {
			return m.size;
		},
		clear: () => m.clear(),
		getItem: (k) => m.get(k) ?? null,
		key: (i) => [...m.keys()][i] ?? null,
		removeItem: (k) => void m.delete(k),
		setItem: (k, v) => void m.set(k, String(v))
	};
}

describe('lists settings', () => {
	it('defaults: every list on, no token list, GoPlus on; sent as empty (the core’s defaults)', () => {
		const s = readLists(memory());
		expect(s).toEqual({ disabled: [], token_lists: [], goplus: true });
		expect(s).toEqual(DEFAULT_LISTS);
		expect(listsEvent(s)).toEqual(eventListsChanged(''));
	});

	it('round-trips through one key, removed again at the defaults', () => {
		const storage = memory();
		const s = {
			disabled: ['scamsniffer' as const, 'ofac' as const],
			token_lists: ['https://tokens.example.org/list.json'],
			goplus: false
		};
		writeLists(s, storage);
		expect(storage.length).toBe(1);
		expect(JSON.parse(storage.getItem(LISTS_KEY)!)).toEqual({
			disabled: ['ofac', 'scamsniffer'],
			token_lists: ['https://tokens.example.org/list.json'],
			goplus: false
		});
		expect(readLists(storage)).toEqual({ ...s, disabled: ['ofac', 'scamsniffer'] });
		writeLists(DEFAULT_LISTS, storage);
		expect(storage.getItem(LISTS_KEY)).toBeNull();
	});

	it('produces the core’s ListsChanged JSON', () => {
		const s = { disabled: [], token_lists: [], goplus: false };
		expect(listsEvent(s)).toEqual({
			kind: 'ListsChanged',
			value: '{"disabled":[],"token_lists":[],"goplus":false}'
		});
		expect(coreLists({ ...DEFAULT_LISTS, disabled: ['uniswap-default'] })).toBe(
			'{"disabled":["uniswap-default"],"token_lists":[],"goplus":true}'
		);
	});

	it('drops what the core would refuse (it would block every inspection)', () => {
		const s = parseLists(
			JSON.stringify({
				disabled: ['ofac', 'user-1', 'nope', 3],
				token_lists: [
					'http://x.org',
					'https://nohost',
					'https://a b.org',
					' https://t.example.com/l.json '
				],
				goplus: 'yes',
				extra: 1
			})
		);
		expect(s).toEqual({
			disabled: ['ofac'],
			token_lists: ['https://t.example.com/l.json'],
			goplus: true
		});
		expect(parseLists('not json')).toEqual(DEFAULT_LISTS);
		expect(parseLists('[1]')).toEqual(DEFAULT_LISTS);
		expect(isTokenListUrl('https://tokens.uniswap.org')).toBe(true);
		expect(isTokenListUrl('https://localhost/x')).toBe(false);
	});

	it('applies the stored settings to a shell at once', () => {
		const sent: unknown[] = [];
		const stop = applyLists({ dispatch: (e) => sent.push(e) });
		expect(sent).toEqual([eventListsChanged('')]);
		stop();
	});
});
