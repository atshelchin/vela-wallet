/**
 * Every locale has exactly the keys of en.ts (the source of truth), no key
 * is left unused by the interface, and every gist kind and role has a
 * ticket template in every locale.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { EVERY_KIND } from '../gist/fixtures.ts';
import { ticketOf } from '../gist/render.ts';
import { GIST_KINDS, GIST_ROLES, kindOf } from '../gist/types.ts';
import { en } from './en.ts';
import { LOCALES } from './locales.ts';

/** Leaf paths ("report.part.signing"); arrays, functions and the gist tables are leaves. */
function leaves(value: unknown, prefix = ''): string[] {
	if (value && typeof value === 'object' && !Array.isArray(value)) {
		return Object.entries(value).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k));
	}
	return [prefix];
}

/** Every source file of the interface, as one text. */
function sources(): string {
	const roots = ['src/lib', 'src/routes'];
	const files: string[] = [];
	const walk = (dir: string) => {
		for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
			const full = path.join(dir, entry.name);
			if (entry.isDirectory()) {
				if (!['i18n', 'generated', 'server', 'explain'].includes(entry.name)) walk(full);
			} else if (/\.(svelte|ts)$/.test(entry.name) && !/\.spec\.ts$/.test(entry.name)) {
				files.push(full);
			}
		}
	};
	roots.forEach(walk);
	return files.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
}

describe('locales', () => {
	const keys = leaves(en).sort();

	for (const locale of LOCALES) {
		it(`${locale.code} has exactly the keys of en`, () => {
			expect(leaves(locale.messages).sort()).toEqual(keys);
		});

		it(`${locale.code} has a template for every gist kind and a word for every role`, () => {
			for (const kind of GIST_KINDS) {
				expect(typeof locale.messages.gist.templates[kind], kind).toBe('function');
			}
			for (const role of GIST_ROLES) {
				expect(locale.messages.gist.roles[role], role).toBeTruthy();
			}
			for (const item of EVERY_KIND) {
				const lines = ticketOf(item, locale.messages, locale.intl);
				// One action line, first after where it runs.
				expect(lines.filter((l) => l.line === 'action')).toHaveLength(1);
				expect(lines.filter((l) => l.line !== 'via')[0].line).toBe('action');
				const parts = lines.flatMap((l) => l.parts);
				// Values pass through untouched.
				const amounts = parts.filter((p) => p.t === 'amount');
				for (const p of amounts) {
					if (p.t === 'amount' && !p.amount.unlimited) expect(p.text).toBe(p.amount.text);
				}
				// An order and a swap read as labelled rows: what leaves, then what comes back.
				const rows = lines.filter((l) => l.line === 'row');
				if (['Order', 'Swap'].includes(kindOf(item))) {
					expect(rows.length).toBeGreaterThanOrEqual(2);
					for (const row of rows) expect(row.label).toBeTruthy();
				}
			}
		});
	}

	it('no key of en is unused by the interface', async () => {
		const unusedIn = (text: string) => {
			// Each table searched once (many keys share it): the search is over megabytes of source.
			const indexed = new Map<string, boolean>();
			const readByIndex = (parent: string) => {
				let hit = indexed.get(parent);
				if (hit === undefined) indexed.set(parent, (hit = text.includes(`${parent}[`)));
				return hit;
			};
			return keys.filter((key) => {
				const parts = key.split('.');
				// A key read by index (t.basis.tag[kind]) counts for its whole table.
				for (let i = parts.length - 1; i > 0; i--)
					if (readByIndex(parts.slice(0, i).join('.'))) return false;
				return !text.includes(key);
			});
		};
		// The source tree is read while it may be written (a formatter or an editor rewriting a
		// file truncates it first): a key missed on one read is read again after a pause, and only
		// a key unused on both reads counts. A tree that does not change reads the same both times.
		let unused = unusedIn(sources());
		if (unused.length) {
			await new Promise((done) => setTimeout(done, 500));
			const again = unusedIn(sources());
			unused = unused.filter((k) => again.includes(k));
		}
		expect(unused).toEqual([]);
		// Reading and searching the whole source tree: slow on a loaded machine, never wrong.
	}, 60_000);
});
