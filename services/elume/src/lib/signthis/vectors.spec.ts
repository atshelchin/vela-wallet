/**
 * The vendored SignThis core against SignThis's own conformance vectors (signthis.dev SPEC §7),
 * all of them, in Elume's test runner, each checked as SignThis's own tests check it:
 * `recipes.json` through the evaluator; `policy.json` through `analyse()` (refusal reason,
 * dangerous findings, opaque count); `policy2.json` (policy2-vectors.test.ts: dangerous findings
 * exactly, the creation finding, opaque count) and `accounts.json` (account-vectors.test.ts: the
 * shapes in display order, dangerous names, creation, opaque count). Also: the vendored files are
 * the recorded upstream bytes (VENDORED.md), they import nothing but each other, and the built-in
 * table of networks and tokens (SPEC §4.2) is the one upstream checked on chain (verified.json).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate } from '#lib/vendor/signthis/core/evaluate.ts';
import { analyse } from '#lib/vendor/signthis/core/analyse.ts';
import { RecipeError } from '#lib/vendor/signthis/core/errors.ts';
import { KNOWN_NETWORKS, KNOWN_TOKENS } from '#lib/vendor/signthis/core/known-data.ts';
import { bytesToHex } from '#lib/vendor/signthis/core/bytes.ts';
import { ACCOUNTS, POLICY, POLICY2, RECIPES } from './fixtures.ts';

const VENDOR = path.resolve('src/lib/vendor/signthis');

function thrown(f: () => unknown): RecipeError {
	try {
		f();
	} catch (error) {
		expect(error).toBeInstanceOf(RecipeError);
		return error as RecipeError;
	}
	throw new Error('expected a RecipeError');
}

describe('vectors/recipes.json (the evaluator)', () => {
	it('holds every vector of the pinned commit', () => {
		expect(RECIPES.length).toBe(172);
	});
	for (const [i, v] of RECIPES.entries())
		it(`${i}: ${v.name}`, () => {
			expect((v.expect === undefined) !== (v.error === undefined)).toBe(true);
			if (v.expect !== undefined) expect(bytesToHex(evaluate(v.recipe))).toBe(v.expect);
			else expect(thrown(() => evaluate(v.recipe)).code).toBe(v.error);
		});
});

describe('vectors/policy.json (analyse: SPEC §5 refusals, findings, opaque values)', () => {
	it('holds every vector of the pinned commit', () => {
		expect(POLICY.length).toBe(122);
	});
	const bare = (signature: string) => signature.slice(0, signature.indexOf('('));
	for (const [i, v] of POLICY.entries())
		it(`${i}: ${v.name}`, () => {
			expect((v.expect === undefined) !== (v.error === undefined)).toBe(true);
			if (v.expect !== undefined) {
				const { challenge, view } = analyse(v.recipe);
				expect(bytesToHex(challenge)).toBe(v.expect);
				expect(view.challenge).toBe(v.expect);
				const found = view.findings.map((f) => f.function);
				for (const name of v.dangerous ?? [])
					expect(found.some((f) => f === name || bare(f) === name)).toBe(true);
				if (v.opaque !== undefined) expect(view.opaque).toBe(v.opaque);
				return;
			}
			const e = thrown(() => analyse(v.recipe));
			expect(e.code).toBe(v.error);
			if (v.reason !== undefined) expect(e.reason).toBe(v.reason);
		});
});

const fnName = (signature: string) =>
	signature.includes('(') ? signature.slice(0, signature.indexOf('(')) : signature;

describe('vectors/policy2.json (packed challenges, Safe 1.5.0, account creation, other accounts)', () => {
	it('holds every vector of the recorded copy', () => {
		expect(POLICY2.length).toBe(100);
	});
	for (const [i, v] of POLICY2.entries())
		it(`${i}: ${v.name}`, () => {
			expect((v.expect === undefined) !== (v.error === undefined)).toBe(true);
			if (v.expect !== undefined) {
				expect(bytesToHex(evaluate(v.recipe))).toBe(v.expect);
				const { challenge, view } = analyse(v.recipe);
				expect(bytesToHex(challenge)).toBe(v.expect);
				const dangerous = view.findings.filter((f) => f.kind === 'dangerous');
				for (const name of v.dangerous ?? [])
					expect(
						`${name}: ${dangerous.some((f) => f.function === name || fnName(f.function) === name)}`
					).toBe(`${name}: true`);
				if (v.dangerous !== undefined) expect(dangerous.length).toBe(v.dangerous.length);
				if (v.creation !== undefined)
					expect(view.findings.some((f) => f.kind === 'creation')).toBe(v.creation);
				if (v.opaque !== undefined) expect(view.opaque).toBe(v.opaque);
				return;
			}
			const e = thrown(() => analyse(v.recipe));
			expect(e.code).toBe(v.error);
			if (v.reason !== undefined) expect(e.reason).toBe(v.reason);
		});
});

/** The `shape` marks of a view, in the order the view lists them (account-vectors.test.ts). */
function shapesOf(value: unknown, out: string[] = []): string[] {
	if (Array.isArray(value)) value.forEach((item) => shapesOf(item, out));
	else if (typeof value === 'object' && value !== null) {
		const object = value as Record<string, unknown>;
		if (typeof object.shape === 'string') out.push(object.shape);
		Object.values(object).forEach((member) => shapesOf(member, out));
	}
	return out;
}

describe('vectors/accounts.json (accounts other than Safe 1.4.1, wallet methods)', () => {
	it('holds every vector of the recorded copy', () => {
		expect(ACCOUNTS.length).toBe(27);
	});
	for (const [i, v] of ACCOUNTS.entries())
		it(`${i}: ${v.name}`, () => {
			expect((v.expect === undefined) !== (v.error === undefined)).toBe(true);
			expect(typeof v.source).toBe('string');
			if (v.expect !== undefined) {
				expect(bytesToHex(evaluate(v.recipe))).toBe(v.expect);
				const { challenge, view } = analyse(v.recipe);
				expect(bytesToHex(challenge)).toBe(v.expect);
				if (v.opaque !== undefined) expect(view.opaque).toBe(v.opaque);
				if (v.shapes !== undefined) expect(shapesOf(view.root)).toEqual(v.shapes);
				if (v.dangerous !== undefined)
					expect(
						view.findings
							.filter((f) => f.kind === 'dangerous')
							.map((f) => fnName(f.function))
							.sort()
					).toEqual(v.dangerous.map(fnName).sort());
				if (v.creation !== undefined)
					expect(view.findings.some((f) => f.kind === 'creation')).toBe(v.creation);
				return;
			}
			const e = thrown(() => analyse(v.recipe));
			expect(e.code).toBe(v.error);
			if (v.reason !== undefined) expect(e.reason).toBe(v.reason);
		});
});

describe('the vendored files (VENDORED.md)', () => {
	const table = fs.readFileSync(path.join(VENDOR, 'VENDORED.md'), 'utf8');
	const rows = [
		...table.matchAll(/^\| `([a-z0-9/.-]+\.(?:ts|json))` +\|(?: [^|]+\|)+ `([0-9a-f]{64})` \|$/gm)
	];
	it('lists every file it holds', () => {
		const held = ['core', 'page', 'vectors']
			.flatMap((dir) =>
				fs
					.readdirSync(path.join(VENDOR, dir), { recursive: true, withFileTypes: true })
					.filter((f) => f.isFile())
					.map((f) => path.relative(VENDOR, path.join(f.parentPath, f.name)))
			)
			.sort();
		expect(rows.map((r) => r[1]).sort()).toEqual(held);
	});
	for (const [, file, hash] of rows)
		it(`${file} is upstream's bytes below its one header line`, () => {
			const bytes = fs.readFileSync(path.join(VENDOR, file));
			const body = file.endsWith('.ts') ? bytes.subarray(bytes.indexOf(0x0a) + 1) : bytes;
			if (file.endsWith('.ts'))
				expect(bytes.subarray(0, bytes.indexOf(0x0a)).toString()).toMatch(
					file === 'core/claims.ts'
						? // Upstream's figureReadings does not type-check under TypeScript 6 (VENDORED.md).
							/^\/\* eslint-disable @typescript-eslint\/ban-ts-comment \*\/ \/\/ @ts-nocheck: [^\n]*Vendored from signthis\.dev src\/core\/claims\.ts at [0-9a-f]{40}; unmodified below this line/
						: /^\/\/ Vendored from signthis\.dev src\/(core|page)\/[a-z0-9-]+\.ts(?: at [0-9a-f]{40}|, working tree on [0-9a-f]{40} \(uncommitted\)); unmodified below this line/
				);
			expect(crypto.createHash('sha256').update(body).digest('hex')).toBe(hash);
		});
	it('imports only sibling files, with no runtime or asynchronous API', () => {
		for (const dir of ['core', 'page'])
			for (const f of fs.readdirSync(path.join(VENDOR, dir))) {
				const src = fs.readFileSync(path.join(VENDOR, dir, f), 'utf8');
				for (const m of src.matchAll(/\b(?:import|export)\b[^;]*?\bfrom\s+"([^"]+)"/g))
					expect(`${f}: ${m[1]}`).toMatch(/: \.\.?\/(?:core\/)?[a-z0-9-]+\.ts$/);
				for (const bad of [
					/\bimport\s*\(/,
					/\bfetch\s*\(/,
					/\bawait\b/,
					/\bprocess\./,
					/\bcrypto\./
				])
					expect(`${f}: ${bad.test(src)}`).toBe(`${f}: false`);
			}
	});
});

/** Upstream's record of its on-chain check of the table (vectors/tokens/verify.ts --record). */
interface Verified {
	networks: { chainId: number; name: string; coin: { symbol: string; decimals: number } | null }[];
	tokens: {
		chainId: number;
		address: string;
		symbol: string;
		decimals: number;
		onChain: { symbol: string; decimals: number };
		sources: string[];
	}[];
}

describe('the built-in networks and tokens (SPEC §4.2, TOKENS.md)', () => {
	const verified = JSON.parse(
		fs.readFileSync(path.join(VENDOR, 'vectors/tokens/verified.json'), 'utf8')
	) as Verified;
	it('holds 20 networks and 93 tokens', () => {
		expect(KNOWN_NETWORKS.length).toBe(20);
		expect(KNOWN_TOKENS.length).toBe(93);
	});
	it('every network is the one upstream checked', () => {
		const key = (n: Verified['networks'][number]) => JSON.stringify([n.chainId, n.name, n.coin]);
		expect(KNOWN_NETWORKS.map(key).sort()).toEqual(verified.networks.map(key).sort());
	});
	it('every token is the one upstream read on its chain and found in an independent source', () => {
		const key = (t: { chainId: number; address: string; symbol: string; decimals: number }) =>
			JSON.stringify([t.chainId, t.address, t.symbol, t.decimals]);
		expect(KNOWN_TOKENS.map(key).sort()).toEqual(verified.tokens.map(key).sort());
		for (const t of verified.tokens) {
			expect(`${key(t)}: ${t.onChain.symbol}/${t.onChain.decimals}`).toBe(
				`${key(t)}: ${t.symbol}/${t.decimals}`
			);
			expect(`${key(t)}: ${t.sources.length > 0}`).toBe(`${key(t)}: true`);
		}
	});
});
