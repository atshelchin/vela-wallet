/**
 * The files getvela.app serves for programs (spec 111 D16, part 2): the
 * whitepaper as Markdown and every machine-readable file its Appendix A cites,
 * each at a fixed address, byte for byte the repository's own file. An AI agent
 * — or anyone — can implement a Vela client from these alone (whitepaper A.13).
 *
 * Every route that serves one of them is prerendered from this list, `llms.txt`
 * lists exactly this list, and `machine-files.test.ts` (and the e2e run) fail
 * when a served file is not its source.
 */

/** Raw text of the repository's files, read at build time. */
const SPEC = import.meta.glob('../../../../../docs/spec/**/*.{json,md}', {
	query: '?raw',
	import: 'default',
	eager: true
}) as Record<string, string>;
const SIGNTHIS = import.meta.glob('../../../../../services/signthis/*.md', {
	query: '?raw',
	import: 'default',
	eager: true
}) as Record<string, string>;
const WHITEPAPER = import.meta.glob('../../content/docs/**/whitepaper.md', {
	query: '?raw',
	import: 'default',
	eager: true
}) as Record<string, string>;

export interface MachineFile {
	/** Where it is served, from the site's root: `/spec/VELA-ACCOUNT-001/vectors.json`. */
	path: string;
	/** The repository file it is, from the repository's root. */
	source: string;
	/** One line for `llms.txt`. */
	title: string;
	description: string;
	/** `llms.txt` section. */
	section: 'Whitepaper' | 'Specifications' | 'SignThis protocol text';
	/** Included in `llms-full.txt` (Markdown only). */
	full: boolean;
}

const ROOT = '../../../../../';

function text(glob: Record<string, string>, key: string): string {
	const found = glob[key];
	if (found === undefined) throw new Error(`machine-files: ${key} is not in the build`);
	return found;
}

/** The list, in the order `llms.txt` gives it. */
export const MACHINE_FILES: MachineFile[] = [
	{
		path: '/whitepaper.md',
		source: 'app-web/getvela.app/src/content/docs/whitepaper.md',
		title: 'Vela whitepaper (English, authoritative)',
		description:
			'Why Vela exists, its nine principles, what you have to trust, and Appendix A: the account specification VELA-ACCOUNT-001, with A.13, the step-by-step walkthrough for an AI agent and its worked example.',
		section: 'Whitepaper',
		full: true
	},
	{
		path: '/zh/whitepaper.md',
		source: 'app-web/getvela.app/src/content/docs/zh/whitepaper.md',
		title: 'Vela 白皮书（简体中文）',
		description:
			'The same whitepaper in Simplified Chinese (a translation; the English text governs).',
		section: 'Whitepaper',
		full: false
	},
	{
		path: '/spec/VELA-ACCOUNT-001/parameters.json',
		source: 'docs/spec/VELA-ACCOUNT-001/parameters.json',
		title: 'VELA-ACCOUNT-001 parameters',
		description:
			'Every normative value of Appendix A: contract addresses and code hashes, selectors, type strings, WebAuthn settings, the relay and SignThis defaults, the pinned SignThis versions.',
		section: 'Specifications',
		full: false
	},
	{
		path: '/spec/VELA-ACCOUNT-001/vectors.json',
		source: 'docs/spec/VELA-ACCOUNT-001/vectors.json',
		title: 'VELA-ACCOUNT-001 test vectors',
		description:
			'Test keys, addresses, a signed first operation, signature encodings, and `walkthrough`: every request, answer and encoding of the A.13 worked example.',
		section: 'Specifications',
		full: false
	},
	{
		path: '/spec/VELA-RELAY-API-001/README.md',
		source: 'docs/spec/VELA-RELAY-API-001/README.md',
		title: 'VELA-RELAY-API-001: Vela Relay JSON-RPC',
		description:
			'The relay a Vela account submits through: methods, the in-band fee, the Ethereum record guard (-32040, -32041), errors, worked examples.',
		section: 'Specifications',
		full: true
	},
	{
		path: '/spec/VELA-RELAY-API-001/openrpc.json',
		source: 'docs/spec/VELA-RELAY-API-001/openrpc.json',
		title: 'VELA-RELAY-API-001 OpenRPC document',
		description: 'Every relay method, its parameters, results and errors, as OpenRPC 1.3.2.',
		section: 'Specifications',
		full: false
	},
	{
		path: '/spec/SIGNTHIS-PROTOCOL-001/README.md',
		source: 'docs/spec/SIGNTHIS-PROTOCOL-001/README.md',
		title: 'SIGNTHIS-PROTOCOL-001: SignThis protocol v1',
		description:
			'The signing page every Vela signature is made on: requests, channels, the answer, pinned versions, and the checks a requester applies before opening a page and before accepting an answer.',
		section: 'Specifications',
		full: true
	},
	{
		path: '/spec/SIGNTHIS-PROTOCOL-001/request.schema.json',
		source: 'docs/spec/SIGNTHIS-PROTOCOL-001/request.schema.json',
		title: 'SignThis request schema',
		description: 'JSON Schema 2020-12 of a SignThis request.',
		section: 'Specifications',
		full: false
	},
	{
		path: '/spec/SIGNTHIS-PROTOCOL-001/answer.schema.json',
		source: 'docs/spec/SIGNTHIS-PROTOCOL-001/answer.schema.json',
		title: 'SignThis answer schema',
		description: 'JSON Schema 2020-12 of a SignThis answer.',
		section: 'Specifications',
		full: false
	},
	{
		path: '/spec/SIGNTHIS-PROTOCOL-001/normative.json',
		source: 'docs/spec/SIGNTHIS-PROTOCOL-001/normative.json',
		title: 'SignThis normative text record',
		description: 'The SHA-256 of each normative SignThis file as published (append-only).',
		section: 'Specifications',
		full: false
	},
	// Spec 114: SIGNTHIS-PROTOCOL-002 — one rule changed (a web page signs only for its own host
	// name); its normative text is SignThis's own files, served below under its identifier.
	{
		path: '/spec/SIGNTHIS-PROTOCOL-002/README.md',
		source: 'docs/spec/SIGNTHIS-PROTOCOL-002/README.md',
		title: 'SIGNTHIS-PROTOCOL-002: SignThis protocol v1 with one rule changed',
		description:
			'SIGNTHIS-PROTOCOL-001 with one rule changed: a web page signs only for its own host name. Messages are unchanged; a requester tells the two apart by signer.version.',
		section: 'Specifications',
		full: true
	},
	...(['request.schema.json', 'answer.schema.json', 'normative.json'] as const).map(
		(name): MachineFile => ({
			path: `/spec/SIGNTHIS-PROTOCOL-002/${name}`,
			source: `docs/spec/SIGNTHIS-PROTOCOL-002/${name}`,
			title: `SIGNTHIS-PROTOCOL-002 ${name}`,
			description: {
				'request.schema.json': 'JSON Schema 2020-12 of a SignThis request (as 001).',
				'answer.schema.json': 'JSON Schema 2020-12 of a SignThis answer (as 001).',
				'normative.json':
					'The SHA-256 of each normative SIGNTHIS-PROTOCOL-002 file as published (append-only).'
			}[name],
			section: 'Specifications',
			full: false
		})
	),
	{
		path: '/spec/ELUME-API-001/README.md',
		source: 'docs/spec/ELUME-API-001/README.md',
		title: 'ELUME-API-001: Elume HTTP API',
		description:
			'The optional explainer SignThis can hand a request to. A Vela account never depends on it.',
		section: 'Specifications',
		full: true
	},
	{
		path: '/spec/ELUME-API-001/openapi.json',
		source: 'docs/spec/ELUME-API-001/openapi.json',
		title: 'ELUME-API-001 OpenAPI document',
		description: 'Elume’s HTTP API as OpenAPI.',
		section: 'Specifications',
		full: false
	},
	// SIGNTHIS-PROTOCOL-001's normative text at its last revision, kept byte for byte.
	...(['SPEC', 'CHANNELS', 'DEPLOY'] as const).map((name): MachineFile => ({
		path: `/spec/SIGNTHIS-PROTOCOL-001/${name}.md`,
		source: `docs/spec/SIGNTHIS-PROTOCOL-001/text/${name}.md`,
		title: `SignThis ${name}.md (SIGNTHIS-PROTOCOL-001)`,
		description: `SIGNTHIS-PROTOCOL-001's ${name}.md at its last revision (normative for pages of protocol 001).`,
		section: 'SignThis protocol text',
		full: false
	})),
	// SignThis's own files: SIGNTHIS-PROTOCOL-002's normative text, and the two SPEC.md cites.
	...(['SPEC', 'CHANNELS', 'DEPLOY', 'TOKENS', 'EXAMPLES'] as const).flatMap(
		(name): MachineFile[] => [
			{
				path: `/spec/SIGNTHIS-PROTOCOL-002/${name}.md`,
				source: `services/signthis/${name}.md`,
				title: `SignThis ${name}.md`,
				description: {
					SPEC: 'Normative: the request, the recipe, what the page shows and refuses, the answer.',
					CHANNELS:
						'Normative: how a request reaches the page and the answer comes back (link, postMessage, camera, paste, native messaging).',
					DEPLOY: 'Normative: versions and their hashes, integrity, identities, the rpId, threats.',
					TOKENS:
						'Cited by SPEC.md: the networks and tokens the signing page knows, and how it names them.',
					EXAMPLES: 'Cited by SPEC.md: recipes for real operations (informative).'
				}[name],
				section: 'SignThis protocol text',
				full: true
			},
			{
				path: `/spec/SIGNTHIS-PROTOCOL-002/${name}.zh.md`,
				source: `services/signthis/${name}.zh.md`,
				title: `SignThis ${name}.zh.md`,
				description: `${name}.md in Simplified Chinese (a translation; the English text governs).`,
				section: 'SignThis protocol text',
				full: false
			}
		]
	)
];

/** The file's text, exactly as committed. */
export function machineFileText(file: MachineFile): string {
	if (file.source.startsWith('app-web/getvela.app/src/content/')) {
		return text(WHITEPAPER, `../../${file.source.slice('app-web/getvela.app/src/'.length)}`);
	}
	if (file.source.startsWith('services/signthis/')) return text(SIGNTHIS, ROOT + file.source);
	return text(SPEC, ROOT + file.source);
}

/** By served path. */
export function machineFile(path: string): MachineFile | undefined {
	return MACHINE_FILES.find((f) => f.path === path);
}

/** The content type a file is served with (the static host derives the same from its extension). */
export function contentType(path: string): string {
	if (path.endsWith('.json')) return 'application/json; charset=utf-8';
	if (path.endsWith('.md')) return 'text/markdown; charset=utf-8';
	return 'text/plain; charset=utf-8';
}

const SITE = 'https://getvela.app';

/** `/llms.txt` (llmstxt.org): what Vela is, and each file with one line. */
export function llmsTxt(): string {
	const lines = [
		'# Vela',
		'',
		'> Vela is an open-source, self-custodial wallet: a Safe smart account whose owners are WebAuthn passkeys, the same address on every network, usable without its developers. Its whitepaper’s Appendix A (VELA-ACCOUNT-001) specifies the account completely; A.13 walks an AI agent through creating an account, saving it to Ethereum, and sending transactions, with the person signing on SignThis.',
		'',
		'Everything below is served as the repository’s own file, byte for byte (github.com/atshelchin/vela-wallet). Start with the whitepaper; an agent follows A.13. An agent never holds a private key: the person signs every operation with their passkey.',
		''
	];
	for (const section of ['Whitepaper', 'Specifications', 'SignThis protocol text'] as const) {
		lines.push(`## ${section}`, '');
		for (const f of MACHINE_FILES.filter((x) => x.section === section)) {
			lines.push(`- [${f.title}](${SITE}${f.path}): ${f.description}`);
		}
		lines.push('');
	}
	lines.push(
		'## Optional',
		'',
		`- [llms-full.txt](${SITE}/llms-full.txt): the English whitepaper and every specification text above (Markdown) in one file.`,
		''
	);
	return lines.join('\n');
}

/** `/llms-full.txt`: the Markdown files of the list, whole, one after another. */
export function llmsFullTxt(): string {
	const parts = [
		'# Vela — the whitepaper and its specifications, in full',
		'',
		`Each part below is one file, as served at the address in its heading. The machine-readable files (JSON) are listed in ${SITE}/llms.txt.`,
		''
	];
	for (const f of MACHINE_FILES.filter((x) => x.full)) {
		parts.push(`<!-- ${SITE}${f.path} (${f.source}) -->`, '', machineFileText(f).trimEnd(), '', '');
	}
	return parts.join('\n');
}
