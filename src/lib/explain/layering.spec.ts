// The explanation layer and the server never reach into the UI: what they share with it
// (the brief's words, display names, formats) lives in dependency-free modules.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const LIB = resolve(import.meta.dirname, '..');
const ROOTS = ['explain', 'server'].map((d) => join(LIB, d));
const UI = join(LIB, 'ui');

const sources = (dir: string): string[] =>
	readdirSync(dir).flatMap((name) => {
		const path = join(dir, name);
		if (statSync(path).isDirectory()) return name === 'fixtures' ? [] : sources(path);
		return /\.ts$/.test(name) && !/\.spec\.ts$/.test(name) ? [path] : [];
	});

/** Every module a file imports (statically, `export … from`, or `import()`), resolved. */
const importsOf = (file: string): string[] =>
	[...readFileSync(file, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)]
		.map((m) => m[1])
		.flatMap((spec) => {
			const path = spec.startsWith('#lib/')
				? join(LIB, spec.slice(5))
				: spec.startsWith('.')
					? resolve(dirname(file), spec)
					: null;
			if (!path) return [];
			for (const p of [path, `${path}.ts`, join(path, 'index.ts')]) {
				if (existsSync(p) && statSync(p).isFile()) return [p];
			}
			return [path];
		});

describe('layering', () => {
	it('no module of explain/ or server/ imports src/lib/ui, directly or through another', () => {
		const seen = new Set<string>();
		const offending: string[] = [];
		const walk = (file: string, via: string[]) => {
			if (seen.has(file)) return;
			seen.add(file);
			if (file.startsWith(UI)) {
				offending.push([...via, file].map((f) => relative(LIB, f)).join(' → '));
				return;
			}
			if (!file.endsWith('.ts') || !existsSync(file)) return;
			for (const next of importsOf(file)) walk(next, [...via, file]);
		};
		for (const root of ROOTS) for (const file of sources(root)) walk(file, []);
		expect(offending).toEqual([]);
	});
});
