// The recorded reports: every case has one, each file is a snapshot of its own
// case, and the loader refuses what is not one (so a swapped-in file from
// another exporter is checked the same way).
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CASES } from './cases.ts';
import { countOf, decisiveLines, unfoldedTypedData, withCount } from './reading.ts';
import { asSnapshot, snapshotProblem, viewOf, type Snapshot } from './snapshot.ts';
import { dateOf, loadSnapshot, recordedIds } from './snapshots.ts';

const DIR = path.join(import.meta.dirname, 'snapshots');

describe('recorded snapshots', () => {
	it('exist for every case, and nothing else is recorded', () => {
		const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json'));
		expect(files.map((f) => f.replace(/\.json$/, '')).sort()).toEqual(
			CASES.map((c) => c.id).sort()
		);
		expect(recordedIds()).toEqual(CASES.map((c) => c.id));
	});

	for (const c of CASES) {
		it(`${c.id} loads as a snapshot of its own case`, async () => {
			const s = await loadSnapshot(c.id);
			expect(s.id).toBe(c.id);
			expect(s.shelf).toBe(c.shelf);
			expect(s.report.kind).toBe('Classified');
			// The view the report components read carries the recorded result untouched.
			expect(viewOf(s).result).toBe(s.report);
			// A historical position names its block; the latest state names none.
			if (s.at.position === 'latest') expect(s.at.value).toBeNull();
			else expect(s.at.block).toBeGreaterThan(0);
			if (c.shelf === 'incident') {
				// Facts only from the fixture: its name, date and sources are carried.
				expect(typeof s.meta.name).toBe('string');
				expect(dateOf(c.id)).toBe(s.meta.date);
				expect(Array.isArray(s.meta.sources)).toBe(true);
			}
		});
	}

	it('finds the decisive statements of each incident in its reading, by exact title', async () => {
		for (const c of CASES.filter((x) => x.shelf === 'incident')) {
			const s = await loadSnapshot(c.id);
			const { found } = decisiveLines(s);
			expect(found.length, c.id).toBeGreaterThan(0);
		}
	});
});

describe('loadSnapshot', () => {
	const good = (): Snapshot => JSON.parse(fs.readFileSync(path.join(DIR, 'send-eth.json'), 'utf8'));
	const files = (value: unknown) => ({ './snapshots/send-eth.json': async () => value });

	it('loads a swapped-in file of the right shape', async () => {
		const s = { ...good(), recordedAt: '2030-01-01T00:00:00.000Z' };
		expect((await loadSnapshot('send-eth', files(s))).recordedAt).toBe(s.recordedAt);
	});

	it('refuses unknown ids, missing files and files of another case', async () => {
		await expect(loadSnapshot('../etc', files(good()))).rejects.toThrow(/no showcase case/);
		await expect(loadSnapshot('nope', files(good()))).rejects.toThrow(/no showcase case/);
		await expect(loadSnapshot('send-usdc', files(good()))).rejects.toThrow(/no recorded report/);
		await expect(loadSnapshot('send-eth', files({ ...good(), id: 'send-usdc' }))).rejects.toThrow(
			/id send-usdc is not send-eth/
		);
	});

	it('says what is wrong with a file that is not a snapshot', () => {
		const g = good();
		expect(snapshotProblem(g)).toBeNull();
		expect(snapshotProblem(null)).toBe('not an object');
		expect(snapshotProblem({ ...g, version: 2 })).toMatch(/version/);
		expect(snapshotProblem({ ...g, request: 'not json' })).toBe('the request is not JSON');
		expect(snapshotProblem({ ...g, at: { position: 'tx', value: '0x1', block: null } })).toMatch(
			/names no block/
		);
		expect(snapshotProblem({ ...g, report: { kind: 'Classified', value: {} } })).toMatch(/gist/);
		expect(() => asSnapshot({ ...g, shelf: 'other' }, 'send-eth')).toThrow(/no shelf/);
	});
});

describe('unfoldedTypedData', () => {
	it('re-indents the typed data of a typed-data request, and nothing else', () => {
		const typed = { types: {}, primaryType: 'X', domain: {}, message: { a: '1' } };
		const r = JSON.stringify({
			method: 'eth_signTypedData_v4',
			params: ['0x1', JSON.stringify(typed)]
		});
		expect(JSON.parse(unfoldedTypedData(r)!)).toEqual(typed);
		expect(
			unfoldedTypedData(JSON.stringify({ method: 'personal_sign', params: ['0x00'] }))
		).toBeNull();
		expect(unfoldedTypedData('nope')).toBeNull();
	});
});

describe('numbers on cards and titles', () => {
	/** Digits a card may carry as names: years, and names like EIP-7702, Permit2, v2. */
	const stripNames = (text: string) =>
		text
			.replace(/\{n\}/g, '')
			.replace(/\b(19|20)\d{2}\b/g, '')
			.replace(/[A-Za-z]+-?\d+/g, '');

	it('come only from the recorded gist, never from the words', async () => {
		const { SHOWCASE_LOCALES } = await import('../i18n/showcase/index.ts');
		for (const [code, messages] of Object.entries(SHOWCASE_LOCALES)) {
			for (const c of CASES) {
				const w = messages.items[c.id];
				for (const key of ['title', 'verb', 'asset', 'line', 'cardTitle', 'cardLine'] as const) {
					const text = w[key];
					if (!text) continue;
					expect(stripNames(text), `${code} ${c.id}.${key}: "${text}"`).not.toMatch(/\d/);
					if (text.includes('{n}')) {
						expect(countOf(await loadSnapshot(c.id)), `${c.id} has a count`).not.toBeNull();
					}
				}
			}
		}
		// Loads every case's snapshot: allowed longer under a full parallel run.
	}, 30_000);

	it('count what the gist counts', async () => {
		expect(countOf(await loadSnapshot('eip7702-batch-approve-2025'))).toBe(10);
		expect(countOf(await loadSnapshot('kevin-rose-seaport-2023'))).toBe(41);
		expect(withCount('Approve ×{n}', 10, 'en')).toBe('Approve ×10');
	});
});
