// The integration guide quotes the tested examples verbatim, and the served CLI and example list stay usable.
import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import raw from './integration.md?raw';
import humanRaw from './human.md?raw';
import { localize } from './guide';
import { localizeHuman, render, slug } from './human';
import { promptFor } from './prompt';
import { cli, serveCli } from './cli';
import { sources } from './examples';

const examples = fileURLToPath(new URL('../../../../examples/', import.meta.url));

/** Every ```js block, with the example file named by a "From [`path`](…)" link in the paragraph before it. */
function snippets(markdown: string) {
	const found: { source: string | null; code: string; line: number }[] = [];
	const lines = markdown.split('\n');
	let source: string | null = null;
	let paragraph = '';
	for (let i = 0; i < lines.length; i++) {
		if (lines[i].startsWith('```')) {
			const end = lines.indexOf('```', i + 1);
			if (lines[i] === '```js')
				found.push({ source, code: lines.slice(i + 1, end).join('\n'), line: i + 1 });
			i = end;
		} else if (lines[i].trim()) {
			paragraph += ` ${lines[i]}`;
			continue;
		} else if (paragraph) {
			// A paragraph naming a file applies to the code blocks after it; any other paragraph ends that.
			source =
				/[Ff]rom \[`([^`]+)`\]\(https:\/\/sub3\.dev\/examples\/\1\)/.exec(paragraph)?.[1] ?? null;
		}
		paragraph = '';
	}
	return found;
}

/** True if `code` is in `file` verbatim, or verbatim at one deeper indentation (an excerpt from a function). */
function quotes(file: string, code: string): boolean {
	if (file.includes(code)) return true;
	return ['\t', '\t\t', '\t\t\t'].some((indent) =>
		file.includes(
			code
				.split('\n')
				.map((line) => (line ? indent + line : line))
				.join('\n')
		)
	);
}

describe('llms.txt', () => {
	const blocks = snippets(raw);

	it('gives the one sentence the home page and the dashboard show', () => {
		expect(raw).toContain(`\n> ${promptFor('acme/app', 'https://sub3.dev')}\n`);
		expect(promptFor('acme/app', 'https://sub3.dev')).toBe(
			'Add sub3 to this app for my product acme/app, following https://sub3.dev/llms.txt.'
		);
	});

	it('points people to the guide and the specification first', () => {
		const firstText = raw.split('\n').find((line, i) => i > 0 && line.trim());
		expect(firstText).toContain('https://sub3.dev/docs');
		expect(firstText).toContain('https://sub3.dev/spec');
	});

	it('quotes only code that exists verbatim in a tested example file', () => {
		expect(blocks.length).toBeGreaterThanOrEqual(12);
		for (const block of blocks) {
			expect(
				block.source,
				`code block at line ${block.line} needs a "From [\`path\`](…)" line`
			).toBeTruthy();
			const file = readFileSync(join(examples, block.source!), 'utf8');
			expect(
				file.includes(block.code),
				`line ${block.line} differs from examples/${block.source}`
			).toBe(true);
		}
	});

	it('quotes the functions that carry the rules', () => {
		const all = blocks.map((b) => b.code).join('\n');
		for (const name of [
			'function openSub3',
			'function readSub3Result',
			'function checkoutPath',
			'function verifySession',
			'function getAccess',
			'function entitlements',
			'function afterCheckout',
			'function creditOrder',
			'function syncPacks'
		])
			expect(all).toContain(name);
		expect(all).toContain("algorithms: ['EdDSA']");
	});

	it('stays short enough to read in one fetch', () => {
		expect(raw.split(/\s+/).length).toBeLessThan(5000);
	});

	it('localizes URLs and chain ids and inserts the environment note before the first rule', () => {
		const sandbox = localize(raw, {
			api: 'https://api.test',
			site: 'https://site.test',
			chainId: 5042002,
			note: '> NOTE\n\n'
		});
		expect(sandbox).not.toContain('https://sub3.dev');
		expect(sandbox).not.toContain('https://api.sub3.dev');
		expect(sandbox).toContain('https://site.test/llms.txt');
		expect(sandbox).not.toContain('"chainId": 5042,');
		expect(sandbox.indexOf('> NOTE')).toBeLessThan(sandbox.indexOf('## Which call'));
		expect(sandbox.indexOf('> NOTE')).toBeGreaterThan(sandbox.indexOf('The one sentence'));
	});
});

describe('/docs (human.md)', () => {
	const blocks = snippets(humanRaw);

	it('quotes only code that exists in a tested example file', () => {
		expect(blocks.length).toBeGreaterThanOrEqual(6);
		for (const block of blocks) {
			expect(
				block.source,
				`code block at line ${block.line} needs a "From [\`path\`](…)" line`
			).toBeTruthy();
			const file = readFileSync(join(examples, block.source!), 'utf8');
			expect(
				quotes(file, block.code),
				`human.md line ${block.line} differs from examples/${block.source}`
			).toBe(true);
		}
	});

	it('links only to example files that are served', () => {
		for (const [, path] of humanRaw.matchAll(/https:\/\/sub3\.dev\/examples\/([^)\s]+)/g))
			expect(Object.keys(sources), path).toContain(path);
	});

	it('has the seven steps, with stable anchors and copyable code', () => {
		const { title, html, toc } = render(humanRaw);
		expect(title).toBe('Add sub3 to your app');
		expect(toc.map((h) => h.id)).toEqual([
			'what-you-ll-build',
			'register-your-handle-and-create-a-product',
			'show-your-logo',
			'add-sign-in',
			'add-checkout-buttons',
			'check-access-on-your-server',
			'sell-credit-packs',
			'go-live',
			'next'
		]);
		for (const { id } of toc)
			expect(html).toContain(`<h2 id="${id}"><a class="anchor" href="#${id}">`);
		expect(html.split('<button type="button" class="copy"').length - 1).toBe(
			humanRaw.split('\n').filter((line) => /^```\w/.test(line)).length
		);
		expect(html).toContain('&lt;token&gt;'); // inline code is escaped
		expect(slug('1. Register your handle')).toBe('register-your-handle');
	});

	it("uses this deployment's URLs, except where it names a network on purpose", () => {
		const text = localizeHuman(humanRaw, { api: 'https://api.test', site: 'https://site.test' });
		expect(text).not.toMatch(/%[A-Z_]+%/);
		expect(text).toContain('https://site.test/dashboard');
		expect(text).toContain('https://api.test/.well-known/jwks.json');
		expect(text).toContain('https://sub3-testnet.atshelchin.workers.dev');
		// "Go live" names production itself, wherever the guide is served.
		expect(text).toContain('`https://sub3.dev` and `https://api.sub3.dev`');
	});
});

describe('/sub3.mjs', () => {
	it('is the CLI with the ABI inlined, so the single file runs with only viem installed', () => {
		expect(cli).not.toContain('interfaces/abi');
		expect(cli).toMatch(/^const abi = \[\{"type":"constructor"/m);
		expect(cli).toMatch(/^const DEFAULT_ENVIRONMENT = '(production|sandbox|local)';$/m);
		const dir = mkdtempSync(join(tmpdir(), 'sub3-cli-'));
		try {
			writeFileSync(join(dir, 'sub3.mjs'), cli);
			execFileSync(process.execPath, ['--check', join(dir, 'sub3.mjs')]);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	it('refuses to serve a CLI whose markers changed', () => {
		expect(() => serveCli('console.log(1)', '[]', 'production')).toThrow(/expected/);
		const served = serveCli(
			"import abi from '../../interfaces/abi/Sub3Checkout.v2.json' with { type: 'json' };\nconst DEFAULT_ENVIRONMENT = 'production';",
			'[ {"type": "function"} ]',
			'sandbox'
		);
		expect(served).toBe(
			'const abi = [{"type":"function"}];\nconst DEFAULT_ENVIRONMENT = \'sandbox\';'
		);
	});
});

describe('/examples', () => {
	it('serves only listed, existing, non-secret files', () => {
		for (const path of Object.keys(sources)) {
			expect(path).not.toMatch(/(^|\/)\.env$|\.sqlite|package-lock|node_modules/);
			expect(existsSync(join(examples, path)), path).toBe(true);
		}
		expect(sources['cli/sub3.mjs']).toBe(cli);
		expect(sources['node/sub3.mjs']).toContain('/v1/access');
	});
});
