/**
 * The plain-gloss catalogue: every finding title seen in the benchmark's
 * requests and in the incident corpus has a gloss in every locale (fails
 * otherwise), patterns are the core's own, the wording keeps to its rules,
 * and the coverage of all the core's titles is reported.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CORE_TITLES } from '#lib/core/generated/titles/core-titles.ts';
import { MSG_TABLE } from '#lib/core/generated/titles/msg-table.ts';
import { CATALOGUES, glossKey, plainOf } from './index.ts';
import { SEEN } from './seen.ts';

const CODES = Object.keys(CATALOGUES);
const INCIDENTS = 'rust/crates/elume-core/src/inspect/fixtures/incidents';

/** The incident corpus's own decisive titles, read from its fixtures. */
function decisive(): string[] {
	if (!fs.existsSync(INCIDENTS)) return [];
	return fs
		.readdirSync(INCIDENTS)
		.filter((f) => f.endsWith('.json'))
		.flatMap((f) => {
			const d = JSON.parse(fs.readFileSync(path.join(INCIDENTS, f), 'utf8')) as {
				decisive?: string[];
			};
			return d.decisive ?? [];
		});
}

/** Every finding title in the showcase's recorded cases (what visitors read first). */
function recorded(): string[] {
	const dir = 'src/lib/ui/showcase/snapshots';
	if (!fs.existsSync(dir)) return [];
	const out = new Set<string>();
	for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) {
		const walk = (x: unknown) => {
			if (Array.isArray(x)) x.forEach(walk);
			else if (x && typeof x === 'object') {
				const o = x as Record<string, unknown>;
				if (typeof o.title === 'string' && 'basis' in o && 'detail' in o) out.add(o.title);
				Object.values(o).forEach(walk);
			}
		};
		walk(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).report);
	}
	return [...out];
}

describe('plain glosses', () => {
	// A recording older than the core may carry a title the core no longer states: not needed.
	const static_ = new Set(CORE_TITLES.filter((t) => t.kind === 'title').map((t) => t.text));
	const pattern = CORE_TITLES.filter((t) => t.kind !== 'title' && t.text.includes('{}'));
	const current = (title: string) =>
		static_.has(title) ||
		pattern.some((p) =>
			new RegExp(
				`^${p.text
					.split('{}')
					.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
					.join('.+')}$`
			).test(title)
		);
	const needed = [
		...new Set([...SEEN.benchmark, ...SEEN.incidents, ...decisive(), ...recorded().filter(current)])
	].sort();

	it('reads the recorded titles', () => {
		expect(SEEN.benchmark.length).toBeGreaterThan(40);
		expect(SEEN.incidents.length).toBeGreaterThan(40);
	});

	for (const code of CODES) {
		it(`${code} glosses every title the benchmark and the incidents show`, () => {
			expect(needed.filter((t) => !glossKey(t, code))).toEqual([]);
		});
	}

	it('has the same keys in every locale', () => {
		const keys = Object.keys(CATALOGUES.en).sort();
		for (const code of CODES) expect(Object.keys(CATALOGUES[code]).sort(), code).toEqual(keys);
	});

	it('keys only titles and patterns the core has', () => {
		// The report's titles (titles.rs), and the titles of the core's message table: an
		// overview point's title (`Text.Title`, overview.rs) is one, and the brief glosses it too.
		const titles = new Set([
			...CORE_TITLES.map((t) => t.text),
			...Object.entries(MSG_TABLE)
				.filter(([id]) => id.startsWith('Title'))
				.map(([, entry]) => entry.template)
		]);
		const unknown = Object.keys(CATALOGUES.en).filter((k) => !titles.has(k));
		expect(unknown).toEqual([]);
	});

	it('never grades or advises', () => {
		const words =
			/\b(safe(ly)?|dangerous|danger|scam|malicious|do not sign|don't sign|never sign|you should|be careful)\b|安全|危险|诈骗|骗局|恶意|不要签|千万|务必|建议你/i;
		for (const code of CODES) {
			for (const [key, gloss] of Object.entries(CATALOGUES[code])) {
				for (const part of [gloss.say, gloss.means]) {
					const text =
						typeof part === 'string' ? part : part({ args: ['X'], min: '1 A', got: '2 A' });
					// "Safe" the wallet is a name, not a grade.
					expect(words.test(text.replace(/\bSafe\b/g, 'Vault')), `${code}: ${key}`).toBe(false);
				}
			}
		}
	});

	it('fills a pattern and the item’s values in', () => {
		expect(plainOf('DELEGATECALL to MultiSend', 'zh', 'zh-CN').say).toContain('MultiSend');
		expect(plainOf('contract call', 'en', 'en').glossed).toBe(true);
		const s = plainOf('Accepts less than this run returned', 'zh', 'zh-CN', {
			min: '0.000001 USDC',
			got: '182.9 USDC'
		});
		expect(s.say).toBe('这笔兑换的最低到账数量只有 0.000001 USDC，而这次模拟换到 182.9 USDC。');
		expect(s.means).toBeTruthy();
	});

	it('falls back to the localised title, without a "means"', () => {
		const s = plainOf('Upgradeable proxy beyond tomorrow', 'zh', 'zh-CN');
		expect(s).toMatchObject({ glossed: false, means: null });
	});

	it('reports its coverage of every core title', () => {
		const all = CORE_TITLES.filter((t) => t.kind === 'title').map((t) => t.text);
		const covered = all.filter((t) => glossKey(t, 'en'));
		console.info(
			`plain glosses: ${covered.length} of ${all.length} core titles (${Math.round((100 * covered.length) / all.length)}%)`
		);
		expect(covered.length).toBeGreaterThan(0);
	});
});
