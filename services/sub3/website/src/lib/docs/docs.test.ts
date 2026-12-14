// The integration guide quotes the tested examples verbatim, and the served CLI and example list stay usable.
import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import raw from './integration.md?raw';
import humanRaw from './human.md?raw';
import { localize, serveGuide } from './guide';
import { localizeHuman, render, slug } from './human';
import { guideSite, promptFor } from './prompt';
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

	it('names https://sub3.dev/llms.txt on production and the sandbox, and the local site locally', () => {
		expect(guideSite('production', 'https://sub3.dev')).toBe('https://sub3.dev');
		expect(guideSite('sandbox', 'https://sub3.dev/sandbox')).toBe('https://sub3.dev');
		expect(guideSite('local', 'http://localhost:5317')).toBe('http://localhost:5317');
		expect(promptFor('acme/app', guideSite('sandbox', 'https://sub3.dev/sandbox'))).toBe(
			'Add sub3 to this app for my product acme/app, following https://sub3.dev/llms.txt.'
		);
	});

	it('tells agents, before the first section, to leave setup and keys to the human', () => {
		const top = raw.slice(0, raw.indexOf('\n## '));
		expect(top).toContain('Do not\n  register merchants');
		expect(top).toMatch(/never ask for, read or\s+handle a private key/);
		expect(top).toContain('`unknown_product`');
		expect(top).toContain('https://sub3.dev/sandbox/dashboard');
		expect(top).toContain('GET https://sub3.dev/sandbox/v1/products/<handle>/<key>');
		expect(top).toContain('**`acme/app` in this guide is a placeholder**');
		expect(top).toContain('STOP writing code');
		expect(top).toContain('**Never invent items.**');
	});

	it('takes agents from the sandbox to production by one setting, naming both networks', () => {
		for (const text of [
			'`SUB3_ENVIRONMENT=sandbox`',
			'`SUB3_ENVIRONMENT` to `production` only',
			'https://sub3.dev/sandbox/dashboard',
			'https://sub3.dev/dashboard',
			'register the production handle early'
		])
			expect(raw).toContain(text);
		// The CLI is only an optional, advanced tool, never the recommended path.
		expect(raw).not.toContain('SUB3_PRIVATE_KEY');
		expect(raw).toContain('**Advanced, optional: automating setup.**');
	});

	it('serves the same text as the sandbox and as production, never swapping their URLs', () => {
		const local = {
			api: 'http://127.0.0.1:8317',
			site: 'http://localhost:5317',
			chainId: 5042002,
			note: ''
		};
		const sandbox = serveGuide(raw, 'sandbox', local);
		const production = serveGuide(raw, 'production', local);
		expect(sandbox).toBe(production);
		const lines = sandbox.split('\n');
		// Wherever production is named, its own URLs are there, and the sandbox's where the sandbox is named.
		for (const line of lines.filter((l) => /^\| \*\*Production\*\*/.test(l))) {
			expect(line).toContain('`https://sub3.dev`');
			expect(line).not.toContain('sandbox');
		}
		for (const line of lines.filter((l) => /^\| \*\*Sandbox\*\*/.test(l))) {
			expect(line).toContain('`https://sub3.dev/sandbox`');
		}
		expect(sandbox).toContain(
			'Base URL: `https://sub3.dev` on production, `https://sub3.dev/sandbox` on the sandbox.'
		);
		// The bugs a sandbox copy once had: production described with the sandbox's addresses.
		expect(sandbox).not.toMatch(/Production[^\n]*https:\/\/sub3\.dev\/sandbox/);
		expect(sandbox).toMatch(/https:\/\/sub3\.dev\/sandbox`? on the sandbox/);
		// No host from before the sandbox moved under sub3.dev.
		expect(sandbox).not.toMatch(/(api|api-sandbox|sandbox)\.sub3\.dev/);
	});

	it('maps requests to item kinds, gives the paywall recipe, testing and deployment notes', () => {
		for (const text of [
			'## 2. Plan: map the request to item kinds',
			'**tell the developer**',
			'**The most common case: a whole-site paywall.**',
			'**any active tier or any lifetime item**',
			'https://sub3.dev/examples/testing/fake-sub3.mjs',
			'https://sub3.dev/examples/node/README.md',
			'https://sub3.dev/examples/cloudflare/README.md',
			'https://sub3.dev/examples/frameworks.md',
			"The session token's `aud` is exactly `APP_ORIGIN`",
			'The fragment replaces any `#hash`',
			"**Never change the merchant's `url`**"
		])
			expect(raw).toContain(text);
		// Every example file the guide names is served.
		for (const [, path] of raw.matchAll(/https:\/\/sub3\.dev\/examples\/([^)\s`]+)/g))
			expect(Object.keys(sources), path).toContain(path.replace(/[.,:;]$/, ''));
	});

	it('is served unchanged on production and the sandbox, and localized only for local', () => {
		const local = {
			api: 'http://127.0.0.1:8317',
			site: 'http://localhost:5317',
			chainId: 5042002,
			note: '> NOTE\n\n'
		};
		expect(serveGuide(raw, 'production', local)).toBe(raw);
		expect(serveGuide(raw, 'sandbox', local)).toBe(raw);
		const served = serveGuide(raw, 'local', local);
		expect(served).toContain('http://localhost:5317/llms.txt');
		expect(served).toContain('> NOTE');
		expect(served).toContain('https://sub3.dev/sandbox/dashboard');
		// API paths go to the local API, pages to the local site.
		expect(served).toContain('http://127.0.0.1:8317/v1/access');
		expect(served).not.toContain('http://localhost:5317/v1/');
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

	it('says how agents buy, as a preview found through /v1/network, and how to pay only once', () => {
		const start = raw.indexOf('## 7. Agents as customers: x402 purchase links (preview)');
		const section = raw.slice(start, raw.indexOf('\n## 8. '));
		expect(start).toBeGreaterThan(0);
		for (const text of [
			'`https://sub3.dev/sandbox/v1/x402/acme/app/credits?user=0x…[&units=1]`',
			'only where `GET /v1/network` gives a `router`',
			'a preview that may still change',
			'**Pay once per 402**',
			'send the same signed payment again',
			'pays at most $1',
			'https://sub3.dev/examples/agent/README.md'
		])
			expect(section).toContain(text);
		// The section's example link is the sandbox's: an integration is tried there first.
		expect(section).not.toMatch(/https:\/\/sub3\.dev\/v1\/x402/);
		const all = blocks.map((b) => b.code).join('\n');
		expect(all).toContain('function purchaseLinks');
		expect(all).toContain('function charge');
		// The agent itself is a tested example, served with its test.
		expect(Object.keys(sources)).toContain('agent/agent.mjs');
		expect(sources['agent/agent.mjs']).toContain('export async function signIn');
		expect(sources['agent/agent.mjs']).toContain('export async function buy');
	});

	it('stays short enough to read in one fetch', () => {
		expect(raw.split(/\s+/).length).toBeLessThan(6000);
	});

	it('localizes URLs and chain ids and inserts the environment note before the first rule', () => {
		const local = localize(raw, {
			api: 'https://api.test',
			site: 'https://site.test',
			chainId: 5042002,
			note: '> NOTE\n\n'
		});
		expect(local).not.toMatch(/https:\/\/sub3\.dev(?!\/sandbox)/);
		expect(local).toContain('https://api.test/.well-known/jwks.json');
		expect(local).toContain('https://site.test/llms.txt');
		expect(local).not.toContain('"chainId": 5042,');
		expect(local.indexOf('> NOTE')).toBeLessThan(local.indexOf('## Which call'));
		expect(local.indexOf('> NOTE')).toBeGreaterThan(local.indexOf('Agents, before anything else'));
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

	it('starts with the sentence for agents and sends people to the dashboard first', () => {
		expect(humanRaw).toContain(`\n> ${promptFor('acme/app', 'https://sub3.dev')}\n`);
		const step1 = humanRaw.slice(
			humanRaw.indexOf('## 1.'),
			humanRaw.indexOf('<summary>Advanced: automate setup')
		);
		expect(step1).toContain('%SANDBOX_SITE%/dashboard');
		expect(step1).not.toContain('sub3.mjs');
	});

	it('has the seven steps, with stable anchors and copyable code', () => {
		const { title, html, toc } = render(humanRaw);
		expect(title).toBe('Add sub3 to your app');
		expect(toc.map((h) => h.id)).toEqual([
			'what-you-ll-build',
			'create-your-handle-and-product-in-the-dashboard',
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

	it('is the same on production and the sandbox, naming both networks', () => {
		const text = localizeHuman(humanRaw);
		expect(text).not.toMatch(/%[A-Z_]+%/);
		expect(text).toContain('https://sub3.dev/sandbox/dashboard');
		expect(text).toContain('https://sub3.dev/dashboard');
		expect(text).toContain('`SUB3_ENVIRONMENT=production`');
	});

	it('uses the local URLs locally, except where it names a network on purpose', () => {
		const text = localizeHuman(humanRaw, { api: 'https://api.test', site: 'https://site.test' });
		expect(text).not.toMatch(/%[A-Z_]+%/);
		expect(text).toContain('https://site.test/llms.txt');
		expect(text).toContain('https://api.test/.well-known/jwks.json');
		expect(text).toContain('https://sub3.dev/sandbox/dashboard');
		// "Go live" names production itself, wherever the guide is served.
		expect(text).toContain(
			'points it at `https://sub3.dev` instead of\n   `https://sub3.dev/sandbox`'
		);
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
