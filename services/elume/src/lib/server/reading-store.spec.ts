// Verified source readings in D1: one row per function version, readings only,
// bounded; anything else (and any D1 failure) stays in memory.
import { describe, expect, it, vi } from 'vitest';
import { MemoryStore, keys } from '#lib/server/ai/source/store.ts';
import { D1ReadingStore, MAX_READING } from './reading-store.ts';
import { memoryDb } from './test-helpers.ts';

const ADDRESS = '0x00000000000000000000000000000000000005A0';
const reading = {
	sentences: [{ text: '_mark reverts for a used id.', ranges: ['src/Shop.sol:40-44'] }],
	model: 'anthropic/claude-sonnet-5.5'
};
const key = keys.reading('1', ADDRESS, '42', 'buy(bytes32)');

describe('D1ReadingStore', () => {
	it('keeps a verified reading in D1, keyed by chain, address, match id and signature', async () => {
		const db = memoryDb();
		await new D1ReadingStore(db, new MemoryStore()).put(key, reading);
		// Another isolate (a fresh memory) reads it from D1.
		expect(await new D1ReadingStore(db, new MemoryStore()).get(key)).toEqual(reading);
		expect(
			db.raw.prepare('SELECT chain_id, address, match_id, signature, model FROM ai_readings').get()
		).toMatchObject({
			chain_id: '1',
			address: ADDRESS.toLowerCase(),
			match_id: '42',
			signature: 'buy(bytes32)',
			model: reading.model
		});
		// A new version of the code is a new key: nothing is served for it.
		expect(
			await new D1ReadingStore(db, new MemoryStore()).get(
				keys.reading('1', ADDRESS, '43', 'buy(bytes32)')
			)
		).toBeUndefined();
	});

	it('keeps sources, oversized values and anything not a reading in memory only', async () => {
		const db = memoryDb();
		const memory = new MemoryStore();
		const store = new D1ReadingStore(db, memory);
		const source = keys.source('1', ADDRESS, 'Sourcify');
		await store.put(source, { files: { 'a.sol': 'contract A {}' } });
		await store.put(key, { text: 'not a reading' });
		await store.put(keys.reading('1', ADDRESS, '44', 'buy(bytes32)'), {
			...reading,
			sentences: [{ text: 'x'.repeat(MAX_READING), ranges: [] }]
		});
		expect(db.raw.prepare('SELECT COUNT(*) AS n FROM ai_readings').get()).toMatchObject({ n: 0 });
		expect(await store.get(source)).toEqual({ files: { 'a.sol': 'contract A {}' } });
	});

	it('falls back to memory when D1 fails, never failing the explanation', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const broken = {
			prepare: () => {
				throw new Error('D1 down');
			},
			batch: async () => []
		};
		const store = new D1ReadingStore(broken as never, new MemoryStore());
		await store.put(key, reading);
		expect(await store.get(key)).toEqual(reading);
		warn.mockRestore();
	});
});
