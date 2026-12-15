import { copyFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

/**
 * `import mod from './x.wasm?module'` → a compiled `WebAssembly.Module`, for
 * server code.
 *
 * Cloudflare Workers forbid compiling wasm at runtime (`WebAssembly.compile`
 * on bytes throws), so the Worker build keeps a real `import` of the `.wasm`
 * file, next to the server output; when wrangler bundles `_worker.js` its
 * default module rules turn that into a pre-compiled `CompiledWasm` module.
 *
 * In `vite dev` and vitest the server runs on Node, which may compile at
 * runtime, so the import becomes a module reading and compiling the file.
 *
 * The browser does not use this: it streams the wasm from a URL (see
 * `src/lib/core/wasm.ts`).
 */
export function wasmModule(): Plugin {
	const DEV_PREFIX = '\0wasm-module:';
	const PLACEHOLDER = '__WASM_MODULE__/';
	/** basename → absolute source path, for files the build references */
	const referenced = new Map<string, string>();

	return {
		name: 'elume:wasm-module',
		enforce: 'pre',

		resolveId: {
			filter: { id: /\.wasm\?module$/ },
			handler(id, importer) {
				const bare = id.slice(0, -'?module'.length);
				const file = path.isAbsolute(bare)
					? bare
					: path.resolve(path.dirname(importer ?? ''), bare);

				if (this.environment.mode === 'build') {
					if (this.environment.config.consumer !== 'server') {
						this.error(
							`${id}: \`?module\` wasm imports are server-only (imported by ${importer}).`
						);
					}
					const name = path.basename(file);
					const existing = referenced.get(name);
					if (existing && existing !== file) {
						this.error(`two different wasm files are both named ${name}`);
					}
					referenced.set(name, file);
					return { id: PLACEHOLDER + name, external: true };
				}
				return DEV_PREFIX + file;
			}
		},

		load: {
			filter: { id: /^\0wasm-module:/ },
			handler(id) {
				const file = id.slice(DEV_PREFIX.length);
				this.addWatchFile(file);
				return [
					`import { readFileSync } from 'node:fs';`,
					`export default new WebAssembly.Module(readFileSync(${JSON.stringify(file)}));`
				].join('\n');
			}
		},

		// The external import still says `__WASM_MODULE__/x.wasm`; point it at the
		// copy `writeBundle` puts in the output root, relative to this chunk.
		renderChunk(code, chunk) {
			if (!code.includes(PLACEHOLDER)) return null;
			const from = path.posix.dirname(chunk.fileName);
			const rewritten = code.replaceAll(/__WASM_MODULE__\/([\w.-]+\.wasm)/g, (_, name: string) => {
				const rel = path.posix.relative(from, name);
				return rel.startsWith('.') ? rel : `./${rel}`;
			});
			// Only an import specifier changes, on its own line: the existing map stays valid.
			return { code: rewritten, map: null };
		},

		writeBundle(options) {
			if (!options.dir) return;
			for (const [name, file] of referenced) {
				mkdirSync(options.dir, { recursive: true });
				copyFileSync(file, path.join(options.dir, name));
			}
		}
	};
}
