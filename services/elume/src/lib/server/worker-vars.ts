/**
 * The `vars` of the Worker configuration (wrangler.jsonc), read from its
 * text: vite.config.ts takes the build-time settings from it (the analytics
 * settings: prerendered pages and the CSP are built, not served by the
 * Worker), and the tests check what it holds. No node imports.
 */

/** JSON with comments (line and block) and trailing commas, as wrangler.jsonc is written. */
export function parseJsonc(text: string): unknown {
	let out = '';
	let i = 0;
	while (i < text.length) {
		const c = text[i];
		if (c === '"') {
			const start = i++;
			while (i < text.length && text[i] !== '"') i += text[i] === '\\' ? 2 : 1;
			out += text.slice(start, ++i);
		} else if (c === '/' && text[i + 1] === '/') {
			while (i < text.length && text[i] !== '\n') i++;
		} else if (c === '/' && text[i + 1] === '*') {
			const end = text.indexOf('*/', i + 2);
			i = end < 0 ? text.length : end + 2;
		} else if (c === ',') {
			// A trailing comma: the next thing that is not whitespace or a comment closes.
			let j = i + 1;
			for (;;) {
				while (j < text.length && /\s/.test(text[j])) j++;
				if (text.startsWith('//', j)) while (j < text.length && text[j] !== '\n') j++;
				else if (text.startsWith('/*', j)) {
					const end = text.indexOf('*/', j + 2);
					j = end < 0 ? text.length : end + 2;
				} else break;
			}
			if (text[j] !== '}' && text[j] !== ']') out += c;
			i++;
		} else {
			out += c;
			i++;
		}
	}
	return JSON.parse(out);
}

/** The top-level `vars` (strings only); empty when there are none. */
export function readWorkerVars(text: string): Record<string, string> {
	const config = parseJsonc(text) as { vars?: Record<string, unknown> };
	const vars: Record<string, string> = {};
	for (const [name, value] of Object.entries(config?.vars ?? {})) {
		if (typeof value === 'string') vars[name] = value;
	}
	return vars;
}
