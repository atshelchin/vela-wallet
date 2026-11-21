// The explanation's claims and rendering cache in D1: claims and renderings
// only, bounded by age and by rows; anything else passes on; D1 failures are
// "not cached", never an error.
import { describe, expect, it, vi } from 'vitest';
import { MemoryStore } from '#lib/server/ai/index.ts';
import { CACHE_TTL_MS, D1ClaimsStore } from './claims-store.ts';
import { memoryDb } from './test-helpers.ts';

const HASH = 'ab'.repeat(32);
const claims = `claims:claims-v1:${HASH}`;
const result = {
	explanation: { lines: [{ text: 'x', cites: ['E1'] }] },
	usage: { outcome: 'accepted' }
};

describe('D1ClaimsStore', () => {
	it('keeps claims and their renderings, by kind, and serves them to another isolate', async () => {
		const db = memoryDb();
		await new D1ClaimsStore(db, new MemoryStore()).put(claims, result, 30 * 24 * 3600_000);
		await new D1ClaimsStore(db, new MemoryStore()).put(`${claims}:zh`, [{ text: '这' }]);
		const other = new D1ClaimsStore(db, new MemoryStore());
		expect(await other.get(claims)).toEqual(result);
		expect(await other.get(`${claims}:zh`)).toEqual([{ text: '这' }]);
		expect(db.raw.prepare('SELECT kind FROM ai_cache ORDER BY kind').all()).toEqual([
			{ kind: 'claims' },
			{ kind: 'rendering' }
		]);
	});

	it('serves nothing older than 7 days, whatever TTL the layer asked for', async () => {
		let now = 1_800_000_000_000;
		const db = memoryDb();
		const store = new D1ClaimsStore(db, new MemoryStore(), { now: () => now });
		await store.put(claims, result, 30 * 24 * 3600_000);
		now += CACHE_TTL_MS - 1;
		expect(await store.get(claims)).toEqual(result);
		now += 2;
		expect(await store.get(claims)).toBeUndefined();
	});

	it('keeps at most the newest rows, sweeping expired ones first', async () => {
		let now = 1_800_000_000_000;
		const db = memoryDb();
		const store = new D1ClaimsStore(db, new MemoryStore(), {
			now: () => now++,
			random: () => 0,
			maxRows: 3
		});
		for (let i = 0; i < 5; i++)
			await store.put(`claims:claims-v1:${i.toString(16).padStart(64, '0')}`, result);
		expect(db.raw.prepare('SELECT COUNT(*) AS n FROM ai_cache').get()).toMatchObject({ n: 3 });
		expect(await store.get(`claims:claims-v1:${'0'.repeat(64)}`)).toBeUndefined();
		expect(await store.get(`claims:claims-v1:${'4'.padStart(64, '0')}`)).toEqual(result);
	});

	it('passes other keys on, refuses oversized values, and treats D1 failures as not cached', async () => {
		const db = memoryDb();
		const next = new MemoryStore();
		const store = new D1ClaimsStore(db, next);
		await store.put('src:v1:1:0xabc:Sourcify', { files: {} });
		expect(await next.get('src:v1:1:0xabc:Sourcify')).toEqual({ files: {} });
		await store.put(claims, { big: 'x'.repeat(300 * 1024) });
		expect(await store.get(claims)).toBeUndefined();
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const broken = new D1ClaimsStore(
			{
				prepare: () => {
					throw new Error('D1 down');
				},
				batch: async () => []
			} as never,
			next
		);
		await expect(broken.put(claims, result)).resolves.toBeUndefined();
		await expect(broken.get(claims)).resolves.toBeUndefined();
		warn.mockRestore();
	});
});
