/**
 * Records the showcase: each case of src/lib/ui/showcase/cases.ts through the real engine
 * (src/lib/server/engine.ts, the server's own shell), written to
 * src/lib/ui/showcase/snapshots/<id>.json. Run by record.mjs, which sets the
 * environment; not part of the test suite.
 *
 * Nothing is invented: the request is the fixture's (or the mined
 * transaction's) exactly, the report is the engine's output unchanged, and
 * where the engine could not read the incident's own position, the snapshot
 * says so in `at.note` (the UI shows it) instead of claiming that block.
 *
 * Guards (scripts/showcase/quality.ts, unit-tested without the network):
 * - Each language's explanation is written and checked on its own: each has its sentence,
 *   nothing in it is in another language, every figure is the card's
 *   (src/lib/server/ai/recorded-checks.ts), or the case is retried, then fails loudly: a case
 *   never ships with an empty sentence.
 * - A re-recording that lost something to its RPCs or providers (against the
 *   file it would replace: its position, the block's earlier transactions, a
 *   profile not answered; always: a provider's limit text in a statement) is
 *   retried after the other cases, spaced
 *   (SHOWCASE_RETRY_PAUSE_MS × round, SHOWCASE_PACE_MS between cases, 3
 *   rounds), and only then kept, named in the run's last lines.
 *   SHOWCASE_BASELINE_DIR: compare with the snapshots there instead (a
 *   known-good earlier recording, when a file in place is itself degraded).
 * - Nothing is written that holds a key or a private RPC URL. Recording
 *   reads through the engine's own endpoints only (elume's RPC service by
 *   name, public nodes by host): a report names what it read from, so a
 *   private URL must never be one of them.
 */
import fs from 'node:fs';
import path from 'node:path';
import { it } from 'vitest';
import { ENGINE, inspectOnServer, type EngineRun } from '#lib/server/engine.ts';
import { explain, ExplainError, MemoryStore } from '#lib/server/ai/index.ts';
import { EXAMPLES } from '#lib/ui/examples/index.ts';
import { costOf, degradations, leaks } from './quality.ts';
import { recordedProblems } from '#lib/server/ai/recorded-checks.ts';
import { CASES, type ShowcaseCase } from '#lib/ui/showcase/cases.ts';
import { AI_TABLE_KEYS, EXPLAIN_KEYS, type ExplainKey } from '#lib/locale/registry.ts';
import {
	SNAPSHOT_VERSION,
	type RecordedExplanation,
	type Snapshot,
	type SnapshotAt
} from '#lib/ui/showcase/snapshot.ts';

const ROOT = path.resolve(import.meta.dirname, '../..');
const FIXTURES = path.join(ROOT, 'rust/crates/elume-core/src/inspect/fixtures');
const OUT = path.join(ROOT, 'src/lib/ui/showcase/snapshots');
const PERMIT2 = '0x000000000022d473030f116ddee9f6b43ac78ba3';
const CHAIN_IDS: Record<string, string> = { Ethereum: '1', Arbitrum: '42161', 'BNB Chain': '56' };
const NETWORKS: Record<string, string> = {
	'1': 'eth-mainnet',
	'42161': 'arb-mainnet',
	'56': 'bnb-mainnet'
};

const key = process.env.alchemy_key?.trim();
const only = (process.env.SHOWCASE_IDS ?? '').split(',').filter(Boolean);
/** '' (no explanations), 'with' (record, then explain), 'only' (explain the files already recorded). */
const EXPLAIN = process.env.SHOWCASE_EXPLAIN ?? '';
/** '1': only refresh each recorded file's `meta` from its source (a fixture's corrected wording). */
const META_ONLY = process.env.SHOWCASE_META === '1';
/**
 * The languages explained: SHOWCASE_LOCALES (comma-separated) or every explaining locale. With
 * --explain-only, the recordings of the other languages stay as they are (byte for byte).
 */
const EXPLAIN_LOCALES: readonly ExplainKey[] = (() => {
	const asked = (process.env.SHOWCASE_LOCALES ?? '').split(',').filter(Boolean);
	// (A locale whose AI tables are written but not shown yet, registry `aiTables`, may be asked.)
	const unknown = asked.filter((l) => !(AI_TABLE_KEYS as readonly string[]).includes(l));
	if (unknown.length) throw new Error(`SHOWCASE_LOCALES: no AI tables for: ${unknown.join(', ')}`);
	return asked.length ? (asked as ExplainKey[]) : EXPLAIN_KEYS;
})();
/** --measure: each case this many times (cold each time). */
const MEASURE_REPEAT = Math.max(1, Number(process.env.SHOWCASE_MEASURE_REPEAT ?? 1) || 1);

const readJson = (file: string) => JSON.parse(fs.readFileSync(path.join(FIXTURES, file), 'utf8'));

/** One read from the private RPC. The URL holds the key: it is never printed. */
async function chainRead(chain: string, method: string, params: unknown[]): Promise<unknown> {
	if (!key) throw new Error('alchemy_key is not set (.env)');
	const network = NETWORKS[chain];
	if (!network) throw new Error(`no RPC for chain ${chain}`);
	const response = await fetch(`https://${network}.g.alchemy.com/v2/${key}`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
	});
	const body = (await response.json()) as { result?: unknown; error?: { message: string } };
	if (body.error) throw new Error(`${method}: ${body.error.message}`);
	return body.result;
}

interface Tx {
	hash: string;
	from: string;
	to: string | null;
	value: string;
	input: string;
	nonce: string;
	blockNumber: string;
	chainId?: string;
}

const pretty = (value: unknown) => JSON.stringify(value, null, 2);
const word = (hex: string, i: number) => hex.slice(i * 64, i * 64 + 64);
const addressAt = (hex: string, i: number) => `0x${word(hex, i).slice(24)}`;
const uintAt = (hex: string, i: number) => BigInt(`0x${word(hex, i)}`).toString(10);

/** The Permit2 PermitSingle a Universal Router `execute` carries (command 0x0a). */
function permitSingleOf(tx: Tx, chain: string): { typed: unknown; owner: string } {
	const args = tx.input.slice(10);
	if (!tx.input.startsWith('0x3593564c'))
		throw new Error('not a Universal Router execute(bytes,bytes[],uint256)');
	const commandsAt = Number(BigInt(`0x${word(args, 0)}`)) / 32;
	const inputsAt = Number(BigInt(`0x${word(args, 1)}`)) / 32;
	const length = Number(BigInt(`0x${word(args, commandsAt)}`));
	const commands = (
		args.slice((commandsAt + 1) * 64, (commandsAt + 1) * 64 + length * 2).match(/../g) ?? []
	).map((c) => parseInt(c, 16) & 0x3f);
	const index = commands.indexOf(0x0a);
	if (index < 0) throw new Error('no PERMIT2_PERMIT command');
	const offset = Number(BigInt(`0x${word(args, inputsAt + 1 + index)}`)) / 32;
	const input = args.slice((inputsAt + 1 + offset + 1) * 64);
	// abi.encode(PermitSingle{details{token,amount,expiration,nonce},spender,sigDeadline}, bytes)
	const message = {
		details: {
			token: addressAt(input, 0),
			amount: uintAt(input, 1),
			expiration: uintAt(input, 2),
			nonce: uintAt(input, 3)
		},
		spender: addressAt(input, 4),
		sigDeadline: uintAt(input, 5)
	};
	const typed = {
		types: {
			EIP712Domain: [
				{ name: 'name', type: 'string' },
				{ name: 'chainId', type: 'uint256' },
				{ name: 'verifyingContract', type: 'address' }
			],
			PermitSingle: [
				{ name: 'details', type: 'PermitDetails' },
				{ name: 'spender', type: 'address' },
				{ name: 'sigDeadline', type: 'uint256' }
			],
			PermitDetails: [
				{ name: 'token', type: 'address' },
				{ name: 'amount', type: 'uint160' },
				{ name: 'expiration', type: 'uint48' },
				{ name: 'nonce', type: 'uint48' }
			]
		},
		primaryType: 'PermitSingle',
		domain: { name: 'Permit2', chainId: Number(chain), verifyingContract: PERMIT2 },
		message
	};
	return { typed, owner: tx.from };
}

interface Prepared {
	request: string;
	chain: string;
	at?: string;
	appData?: string;
	block?: number;
	meta: Record<string, unknown>;
}

async function prepare(source: Record<string, string | undefined>): Promise<Prepared> {
	if (source.incident) {
		const f = readJson(`incidents/${source.incident}.json`);
		const chain = String(f.chainId ?? CHAIN_IDS[f.chain] ?? '');
		if (!chain) throw new Error(`${source.incident}: unknown chain ${f.chain}`);
		return {
			request: pretty(f.request),
			chain,
			at: f.tx,
			block: f.block,
			meta: {
				source: `rust/crates/elume-core/src/inspect/fixtures/incidents/${source.incident}.json`,
				name: f.name,
				date: f.date,
				chain: f.chain,
				loss: f.loss ?? null,
				sources: f.sources ?? [],
				what_happened: f.what_happened ?? null,
				attribution: f.attribution ?? null,
				rebuild_verification: f.rebuild_verification ?? null,
				decisive: f.decisive ?? [],
				not_knowable: f.not_knowable ?? null,
				signer_note: f.signer_note ?? null,
				observed_at_block: f.observed_at_block ?? null,
				tx: f.tx,
				block: f.block
			}
		};
	}
	if (source.tx || source.urPermit) {
		const chain = source.chain ?? '1';
		const hash = source.tx ?? source.urPermit;
		const tx = (await chainRead(chain, 'eth_getTransactionByHash', [hash])) as Tx | null;
		if (!tx) throw new Error(`${hash}: not found`);
		const block = Number(BigInt(tx.blockNumber));
		if (source.urPermit) {
			const { typed, owner } = permitSingleOf(tx, chain);
			return {
				request: pretty({ method: 'eth_signTypedData_v4', params: [owner, JSON.stringify(typed)] }),
				chain,
				at: hash,
				block,
				meta: {
					source: `the PERMIT2_PERMIT command of Universal Router transaction ${hash} (block ${block}), rebuilt as the typed data its owner signed; the signature it carries is not re-verified here`,
					tx: hash,
					block
				}
			};
		}
		const request = {
			method: 'eth_sendTransaction',
			params: [
				{
					from: tx.from,
					to: tx.to,
					value: tx.value,
					data: tx.input,
					chainId: `0x${Number(chain).toString(16)}`,
					nonce: tx.nonce
				}
			]
		};
		return {
			request: pretty(request),
			chain,
			at: hash,
			block,
			meta: {
				source: `mined transaction ${hash} (block ${block}), rebuilt as the eth_sendTransaction its sender's wallet sent`,
				tx: hash,
				block
			}
		};
	}
	if (source.example) {
		const e = EXAMPLES.find((x) => x.id === source.example);
		if (!e) throw new Error(`no example ${source.example}`);
		let at = e.at;
		let block: number | undefined;
		let note = `src/lib/ui/examples (${e.source})`;
		if (!at && e.id === 'uniswapx-order') {
			// The order's own fill, from the corpus it was taken from.
			const signer = JSON.parse(e.request).params[0].toLowerCase();
			const fill = readJson('signatures/uniswapx_filled.json').cases.find(
				(c: { signer: string }) => c.signer.toLowerCase() === signer
			);
			if (fill) {
				at = fill.tx;
				block = fill.block;
				note += `; filled in ${fill.tx} (block ${fill.block}), per signatures/uniswapx_filled.json`;
			}
		}
		return {
			request: e.request,
			chain: e.chain ?? '1',
			at,
			block,
			appData: e.appData,
			meta: {
				source: note,
				constructed: e.source === 'constructed',
				tx: at ?? null,
				block: block ?? null
			}
		};
	}
	if (source.benign) {
		const c = readJson('benign/cases.json').cases.find(
			(x: { id: string }) => x.id === source.benign
		);
		return {
			request: pretty(c.request),
			chain: String(c.chainId),
			at: c.tx,
			block: c.block,
			meta: {
				source: `rust/crates/elume-core/src/inspect/fixtures/benign/cases.json (${c.id})`,
				rebuild_verification: c.rebuild_verification ?? null,
				safe: c.safe,
				version: c.version,
				tx: c.tx,
				block: c.block
			}
		};
	}
	if (source.userop) {
		const c = readJson('userops/cases.json').cases.find(
			(x: { id: string }) => x.id === source.userop
		);
		return {
			request: pretty(c.request),
			chain: String(c.chainId),
			at: c.tx,
			block: c.block,
			meta: {
				source: `rust/crates/elume-core/src/inspect/fixtures/userops/cases.json (${c.id})`,
				succeeded_on_chain: c.succeeded_on_chain,
				tx: c.tx,
				block: c.block
			}
		};
	}
	if (source.signature) {
		const f = readJson(`signatures/${source.signature}.json`);
		return {
			request: pretty({ method: f.method, params: f.params }),
			chain: '1',
			meta: {
				source: `rust/crates/elume-core/src/inspect/fixtures/signatures/${source.signature}.json`,
				constructed: true,
				tx: null,
				block: null
			}
		};
	}
	throw new Error(`unknown source ${JSON.stringify(source)}`);
}

/** Every string of a value: to find what the core says about the state it read. */
const strings = (value: unknown): string[] =>
	typeof value === 'string'
		? [value]
		: Array.isArray(value)
			? value.flatMap(strings)
			: value && typeof value === 'object'
				? Object.values(value).flatMap(strings)
				: [];

/** The core's statements about the position it read, by what they mean for the recording. */
function positionOf(run: EngineRun): { unreadable: string | null; partial: string | null } {
	if (run.settingsError) return { unreadable: run.settingsError, partial: null };
	const text = strings(run.report);
	// The transaction the position is named by is not known to the node: no state before it.
	const unreadable =
		text.find((s) =>
			/could not be read on chain \d+: eth_getTransactionByHash answered null/.test(s)
		) ??
		text.find((s) =>
			/(header not found|missing trie node|historical state .* not available)/i.test(s)
		) ??
		null;
	// The block's earlier transactions could not be laid over its start: the core says so itself.
	const partial = text.find((s) => /missing from this state/.test(s)) ?? null;
	return { unreadable, partial };
}

const DEADLINE_MS = 150_000;
const BUDGET = 2_000;

const short = (s: string) => (s.length > 400 ? `${s.slice(0, 399)}…` : s);

/** What every recording must carry from the core (round 16): the page reads these. */
const REQUIRED = ['overview', 'layers', 'request', 'chain', 'digests', 'views'] as const;

/** Records a case's report (not written: the caller checks it first). */
async function record(c: ShowcaseCase): Promise<Snapshot> {
	const p = await prepare(c.source as Record<string, string | undefined>);
	const input = { request: p.request, chain: p.chain, at: p.at ?? '', appData: p.appData };
	const deps = { alchemyKey: key, deadlineMs: DEADLINE_MS, subrequestBudget: BUDGET };
	let run = await inspectOnServer(input, deps);
	// A public node's trace of the block can fail now and then: a run that could not
	// lay the block's earlier transactions over its start is tried again (twice) before
	// it is kept, and kept as the core states it.
	for (let i = 0; i < 2 && p.at && positionOf(run).partial; i++) {
		console.log(`  ${c.id}: the block's earlier transactions were not applied; running again`);
		run = await inspectOnServer(input, deps);
	}
	let at: SnapshotAt = p.at
		? { position: 'tx', value: p.at, block: p.block ?? null, wanted: null, note: null }
		: { position: 'latest', value: null, block: null, wanted: null, note: null };
	if (p.at) {
		const first = positionOf(run);
		if (first.unreadable && p.block) {
			// The state at the start of the transaction's block: after the block before it.
			const value = String(p.block - 1);
			console.log(
				`  ${c.id}: ${short(first.unreadable).slice(0, 140)}; recording at the start of block ${p.block}`
			);
			run = await inspectOnServer({ ...input, at: value }, deps);
			at = {
				position: 'block',
				value,
				block: p.block,
				wanted: p.at,
				note: short(first.unreadable)
			};
			const second = positionOf(run);
			if (second.unreadable) {
				console.log(`  ${c.id}: block ${value} unreadable too; recording on the latest state`);
				run = await inspectOnServer({ ...input, at: '' }, deps);
				at = {
					position: 'latest',
					value: null,
					block: null,
					wanted: p.at,
					note: short(second.unreadable)
				};
			} else if (second.partial) {
				at.note = `${at.note} ${short(second.partial)}`;
			}
		} else if (first.unreadable) {
			run = await inspectOnServer({ ...input, at: '' }, deps);
			at = {
				position: 'latest',
				value: null,
				block: null,
				wanted: p.at,
				note: short(first.unreadable)
			};
		} else if (first.partial) {
			at.note = short(first.partial);
		}
	}
	const snapshot: Snapshot = {
		version: SNAPSHOT_VERSION,
		id: c.id,
		shelf: c.shelf,
		recordedAt: new Date().toISOString(),
		engine: `${ENGINE} · server shell (sources not compiled: the channel's verification) · deadline ${DEADLINE_MS / 1000} s · ${BUDGET} requests`,
		at,
		input: { chain: p.chain, at: at.value, appData: p.appData ?? null },
		request: p.request,
		report: run.report as Snapshot['report'],
		run: {
			complete: run.complete,
			pending: run.pending,
			elapsedMs: run.elapsedMs,
			subrequests: run.subrequests
		},
		meta: p.meta
	};
	const value = (run.report as { value?: Record<string, unknown> }).value ?? {};
	const missing = REQUIRED.filter((k) => value[k] == null);
	if (missing.length) throw new Error(`the report has no ${missing.join(', ')}`);
	console.log(
		`  ${c.id}: ${run.report.kind}, ${run.complete ? 'complete' : `pending ${run.pending.join(', ')}`}, ${Math.round(run.elapsedMs / 100) / 10} s, ${run.subrequests.rpc} rpc + ${run.subrequests.http} http, ${at.position}${at.value ? ` ${at.value}` : ''}`
	);
	return snapshot;
}

/** The snapshot a case has now, or null (none yet, or not one). */
function previousOf(id: string, dir = OUT): Snapshot | null {
	const file = path.join(dir, `${id}.json`);
	if (!fs.existsSync(file)) return null;
	try {
		return JSON.parse(fs.readFileSync(file, 'utf8')) as Snapshot;
	} catch {
		return null;
	}
}

/** Secrets that must never be written: their names only are ever printed. */
const SECRETS = () => ({
	alchemy_key: process.env.alchemy_key,
	openrouter_key: process.env.openrouter_key
});

/** Writes a snapshot, unless it holds a secret or a private RPC URL (then the case fails). */
const write = (snapshot: Snapshot) => {
	const text = `${JSON.stringify(snapshot, null, '\t')}\n`;
	const found = leaks(text, SECRETS());
	if (found.length) throw new Error(`not written: it would contain ${found.join(', ')}`);
	fs.mkdirSync(OUT, { recursive: true });
	fs.writeFileSync(path.join(OUT, `${snapshot.id}.json`), text);
};

/** The AI spent in this run, kept or not (a retried explanation is paid for too). */
const spent = { usd: 0, kept: 0 };

/** One line per case to tabulate: total time (engine and AI), the AI's cost per locale. */
function summary(snapshot: Snapshot, started: number, aiSpentUsd: number) {
	const ai = snapshot.explanations ?? {};
	const cost = costOf(ai);
	spent.kept += cost.total;
	console.log(
		`SUMMARY ${JSON.stringify({
			id: snapshot.id,
			tookS: Math.round((Date.now() - started) / 100) / 10,
			engineS: Math.round(snapshot.run.elapsedMs / 100) / 10,
			costUsd: cost.perLocale,
			caseCostUsd: Math.round(cost.total * 1e6) / 1e6,
			spentUsd: Math.round(aiSpentUsd * 1e6) / 1e6,
			errors: Object.fromEntries(
				Object.entries(ai)
					.filter(([, e]) => e && 'error' in e && e.error)
					.map(([l, e]) => [l, (e as { error: string }).error])
			)
		})}`
	);
}

/** A language without its sentence (or with one that may not ship), after every attempt. */
class ExplanationRejected extends Error {}

const EXPLAIN_ATTEMPTS = 3;
const EXPLAIN_PAUSE_MS = Number(process.env.SHOWCASE_EXPLAIN_PAUSE_MS ?? 20_000);

/**
 * The real explain layer (src/lib/server/ai, in process, billing off) on the
 * recorded report, in en and zh, each language's sentence written and checked on
 * its own (one claims store for the case, so zh may reuse the supplement lines
 * en verified: a cache, not a rule). Only an explanation the
 * layer accepted is kept, with its own flags (`verified`, `degraded`) and
 * model; a refusal is kept as its error code, so the page never pretends
 * there is one. Each language must have its own shippable sentence (else retried,
 * then `ExplanationRejected`). Returns what the AI cost, every attempt included.
 */
async function explainInto(snapshot: Snapshot): Promise<number> {
	const keyAi = process.env.openrouter_key?.trim();
	if (!keyAi) {
		console.log(`  ${snapshot.id}: no explanation recorded (openrouter_key is not set)`);
		return 0;
	}
	// The case's claims: kept across the attempts, so accepted claims are not paid for twice.
	const claimsStore = new MemoryStore(64, 8 * 1024 * 1024);
	let cost = 0;
	let why = '';
	for (let attempt = 1; attempt <= EXPLAIN_ATTEMPTS; attempt++) {
		const out: NonNullable<Snapshot['explanations']> = {};
		// en first: it makes the claims; zh renders them.
		for (const locale of EXPLAIN_LOCALES) {
			const started = Date.now();
			try {
				const { explanation, usage } = await explain(
					snapshot.report as Parameters<typeof explain>[0],
					locale,
					{
						openrouter_key: keyAi,
						ELUME_AI_MODEL: process.env.ELUME_AI_MODEL,
						ELUME_AI_VERIFIER_MODEL: process.env.ELUME_AI_VERIFIER_MODEL
					},
					undefined,
					{ claimsStore, unshown: true }
				);
				cost += usage.costUsd ?? 0;
				const recorded: RecordedExplanation = {
					recordedAt: new Date().toISOString(),
					explanation,
					costUsd: usage.costUsd ?? null
				};
				out[locale] = recorded;
				console.log(
					`  ${snapshot.id} [${locale}]: explained by ${explanation.model}${explanation.degraded ? ' (degraded: fixed sentences)' : ''}${usage.cache?.claims ? ' (the same claims)' : ''}, ${explanation.lines.length} lines, $${(usage.costUsd ?? 0).toFixed(6)}, ${Math.round((Date.now() - started) / 100) / 10} s`
				);
				// No sentence: why, and each draft refused on the way (usage.plain, round 11).
				if (!explanation.plain && usage.plain) {
					const tried = [...(usage.plain.firstDropped?.tried ?? []), ...(usage.plain.tried ?? [])];
					console.log(`    no sentence: ${usage.plain.reason ?? ''}`);
					for (const t of tried) console.log(`    - ${t.draft}\n      => ${t.refused}`);
				}
			} catch (error) {
				const code = error instanceof ExplainError ? error.code : 'upstream';
				const usage = error instanceof ExplainError ? error.usage : undefined;
				cost += usage?.costUsd ?? 0;
				out[locale] = { recordedAt: new Date().toISOString(), error: code };
				console.log(`  ${snapshot.id} [${locale}]: no explanation (${code})`);
			}
		}
		why = EXPLAIN_LOCALES.flatMap((l) =>
			recordedProblems(snapshot.report, l, out[l] as Parameters<typeof recordedProblems>[2])
		).join('; ');
		if (!why) {
			// Only the languages asked are replaced (--explain-only); a new report has only its own.
			snapshot.explanations = EXPLAIN === 'only' ? { ...snapshot.explanations, ...out } : out;
			spent.usd += cost;
			return cost;
		}
		console.log(`  ${snapshot.id}: NOT SHIPPABLE (attempt ${attempt}/${EXPLAIN_ATTEMPTS}): ${why}`);
		if (attempt < EXPLAIN_ATTEMPTS) await sleep(EXPLAIN_PAUSE_MS * attempt);
	}
	spent.usd += cost;
	throw new ExplanationRejected(
		`no shippable explanation after ${EXPLAIN_ATTEMPTS} attempts (${why}); $${cost.toFixed(6)} spent`
	);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Re-recordings that lost something to the RPCs: retried later, spaced, before being kept. */
const RETRIES = 3;
const BASELINE = process.env.SHOWCASE_BASELINE_DIR?.trim() || null;
const RETRY_PAUSE_MS = Number(process.env.SHOWCASE_RETRY_PAUSE_MS ?? 60_000);
const PACE_MS = Number(process.env.SHOWCASE_PACE_MS ?? 5_000);

/**
 * Explains (with --explain) and writes a recorded case. An explanation that may not ship
 * writes the fresh report without explanations, then fails the case: an old
 * explanation never stays beside a new report, and nothing is kept silently.
 */
async function finish(snapshot: Snapshot, started: number) {
	let ai = 0;
	if (EXPLAIN === 'with') {
		try {
			ai = await explainInto(snapshot);
		} catch (error) {
			delete snapshot.explanations;
			write(snapshot);
			throw error;
		}
		// Recorded with the case: one recording time for both, so the page shows one date.
		for (const e of Object.values(snapshot.explanations ?? {}))
			if (e) e.recordedAt = snapshot.recordedAt;
	}
	write(snapshot);
	summary(snapshot, started, ai);
}

it.skipIf(process.env.SHOWCASE_MEASURE === '1')(
	'records the showcase',
	{ timeout: 120 * 60_000 },
	async ({ expect }) => {
		const unknown = only.filter((id) => !CASES.some((c) => c.id === id));
		expect(unknown, 'unknown case ids').toEqual([]);
		const cases = CASES.filter((c) => only.length === 0 || only.includes(c.id));
		expect(cases.length).toBeGreaterThan(0);
		const failed: string[] = [];
		const fail = (id: string, error: unknown) => {
			failed.push(id);
			console.log(
				`  ${id}: NOT recorded: ${error instanceof Error ? error.message : String(error)}`
			);
		};
		const deferred: { c: ShowcaseCase; prev: Snapshot | null; lost: string[] }[] = [];
		for (const c of cases) {
			const started = Date.now();
			try {
				if (META_ONLY) {
					const snapshot = previousOf(c.id);
					if (!snapshot) throw new Error('no recorded file');
					snapshot.meta = (await prepare(c.source as Record<string, string | undefined>)).meta;
					write(snapshot);
					console.log(`  ${c.id}: meta refreshed`);
					continue;
				}
				if (EXPLAIN === 'only') {
					const snapshot = previousOf(c.id);
					if (!snapshot) throw new Error('no recorded file');
					// One that may not ship leaves the file as it was (its report with its own explanations).
					const ai = await explainInto(snapshot);
					write(snapshot);
					summary(snapshot, started, ai);
					continue;
				}
				// What a re-recording is held to: the file it replaces, or SHOWCASE_BASELINE_DIR's copy
				// (a known-good earlier recording, when the file in place is itself degraded).
				const prev = BASELINE ? previousOf(c.id, BASELINE) : previousOf(c.id);
				const snapshot = await record(c);
				const lost = degradations(prev, snapshot);
				if (lost.length) {
					for (const l of lost) console.log(`  ${c.id}: DEGRADED: ${l}`);
					console.log(`  ${c.id}: not kept yet; retried after the other cases`);
					deferred.push({ c, prev, lost });
					continue;
				}
				await finish(snapshot, started);
			} catch (error) {
				fail(c.id, error);
			}
		}
		// The degraded ones again, later and spaced: a public node's limits pass.
		const accepted: string[] = [];
		for (let round = 1; round <= RETRIES && deferred.length; round++) {
			const wait = RETRY_PAUSE_MS * round;
			console.log(
				`retry ${round}/${RETRIES} of ${deferred.map((d) => d.c.id).join(', ')} in ${wait / 1000} s`
			);
			await sleep(wait);
			for (const d of [...deferred]) {
				await sleep(PACE_MS);
				const started = Date.now();
				try {
					const snapshot = await record(d.c);
					const lost = degradations(d.prev, snapshot);
					if (lost.length && round < RETRIES) {
						for (const l of lost) console.log(`  ${d.c.id}: still DEGRADED: ${l}`);
						continue;
					}
					deferred.splice(deferred.indexOf(d), 1);
					if (lost.length) {
						for (const l of lost)
							console.log(`  ${d.c.id}: ACCEPTED DEGRADED after ${RETRIES} retries: ${l}`);
						accepted.push(d.c.id);
					} else console.log(`  ${d.c.id}: recovered on retry ${round}`);
					await finish(snapshot, started);
				} catch (error) {
					deferred.splice(deferred.indexOf(d), 1);
					fail(d.c.id, error);
				}
			}
		}
		console.log(
			`AI TOTAL ${JSON.stringify({ keptUsd: Math.round(spent.kept * 1e6) / 1e6, spentUsd: Math.round(spent.usd * 1e6) / 1e6 })}`
		);
		if (accepted.length) console.log(`KEPT WITH RPC DEGRADATION: ${accepted.join(', ')}`);
		if (failed.length) console.log(`FAILED: ${failed.join(', ')}`);
		expect(failed).toEqual([]);
	}
);

/**
 * `--measure`: what an explanation costs COLD, stage by stage, written nowhere in the repository.
 * Each case's recorded report (or, from SHOWCASE_EXTRA, a request run through the engine first)
 * is explained in en with empty stores (no reading, no claims: as for a contract nobody asked
 * about), then in zh with the readings en verified kept and the claims not (as the server keeps
 * them for a posted report: readings in D1 for everyone, claims per request). One JSON line a
 * run to SHOWCASE_MEASURE_OUT. Model calls are paid; nothing else is written.
 */
const MEASURE = process.env.SHOWCASE_MEASURE === '1';
const MEASURE_OUT = process.env.SHOWCASE_MEASURE_OUT ?? '';
const EXTRA = process.env.SHOWCASE_EXTRA ?? '';
const EXTRA_REPORTS = process.env.SHOWCASE_EXTRA_REPORTS?.trim() ?? '';
it.runIf(MEASURE)('measures cold explanations', { timeout: 180 * 60_000 }, async () => {
	const keyAi = process.env.openrouter_key?.trim();
	if (!keyAi) throw new Error('openrouter_key is not set');
	const env = {
		openrouter_key: keyAi,
		ELUME_AI_MODEL: process.env.ELUME_AI_MODEL,
		ELUME_AI_VERIFIER_MODEL: process.env.ELUME_AI_VERIFIER_MODEL
	};
	const jobs: { id: string; report: () => Promise<unknown> }[] = [
		...CASES.filter((c) => only.includes(c.id)).map((c) => ({
			id: c.id,
			report: async () => previousOf(c.id)?.report
		})),
		...(EXTRA
			? (
					JSON.parse(fs.readFileSync(EXTRA, 'utf8')) as {
						id: string;
						chain: string;
						request: unknown;
					}[]
				)
					.filter((x) => !only.length || only.includes(x.id) || only.includes('extra'))
					.map((x) => ({
						id: x.id,
						report: async () => {
							// SHOWCASE_EXTRA_REPORTS: a folder of these reports, kept from an earlier run (the
							// same report measured before and after a change); one missing is made and kept.
							const kept = EXTRA_REPORTS ? path.join(EXTRA_REPORTS, `${x.id}.json`) : '';
							if (kept && fs.existsSync(kept)) return JSON.parse(fs.readFileSync(kept, 'utf8'));
							const run = await inspectOnServer(
								{ request: JSON.stringify(x.request), chain: x.chain, at: '', appData: null },
								{ alchemyKey: key, deadlineMs: DEADLINE_MS, subrequestBudget: BUDGET }
							);
							const report = (run as unknown as { report?: unknown }).report;
							if (kept && report) {
								fs.mkdirSync(EXTRA_REPORTS, { recursive: true });
								fs.writeFileSync(kept, JSON.stringify(report));
							}
							return report;
						}
					}))
			: [])
	];
	for (const job of jobs.flatMap((j) => Array.from({ length: MEASURE_REPEAT }, () => j))) {
		const report = await job.report().catch((e) => {
			console.log(`  ${job.id}: no report (${e instanceof Error ? e.message : e})`);
			return null;
		});
		if (!report) continue;
		const store = new MemoryStore(512, 64 * 1024 * 1024);
		// SHOWCASE_MEASURE_WARM=1: en again after en, its readings kept (a second user's run).
		const runs =
			process.env.SHOWCASE_MEASURE_WARM === '1'
				? (['en', 'en-warm', 'zh'] as const)
				: EXPLAIN_LOCALES;
		for (const label of runs) {
			const locale = label === 'en-warm' ? 'en' : label;
			const started = Date.now();
			let usage: Partial<import('#lib/explain/types.ts').AiUsage> | undefined;
			let explanation: unknown = null;
			let error = '';
			try {
				({ usage, explanation } = await explain(
					report as Parameters<typeof explain>[0],
					locale,
					env,
					undefined,
					{
						store,
						claimsStore: new MemoryStore(64, 8 * 1024 * 1024),
						unshown: true
					}
				));
			} catch (e) {
				error = e instanceof ExplainError ? e.code : String(e);
				usage = e instanceof ExplainError ? e.usage : undefined;
			}
			const steps: Record<
				string,
				{ calls: number; in: number; out: number; cached: number; usd: number }
			> = {};
			for (const c of usage?.calls ?? []) {
				const s = (steps[c.step] ??= { calls: 0, in: 0, out: 0, cached: 0, usd: 0 });
				s.calls++;
				s.in += c.promptTokens;
				s.out += c.completionTokens + c.reasoningTokens;
				s.cached += c.cachedTokens;
				s.usd += c.costUsd ?? 0;
			}
			const e = explanation as { plain?: { text?: string }; lines?: unknown[] } | null;
			const line = {
				id: job.id,
				locale: label,
				ms: Date.now() - started,
				usd: usage?.costUsd ?? 0,
				steps,
				plain: e?.plain?.text ?? null,
				lines: e?.lines?.length ?? 0,
				reason: (usage as { reason?: string } | undefined)?.reason ?? null,
				error,
				outcome: (usage as { outcome?: string } | undefined)?.outcome ?? null,
				stopped: usage?.stopped ?? null,
				plainUsage: usage?.plain ?? null,
				topics: usage?.topics ?? null,
				// Each call as charged (the price table's check: budget.ts MODEL_PRICES).
				calls: (usage?.calls ?? []).map((c) => [
					c.step,
					c.model,
					c.provider,
					c.promptTokens,
					c.cachedTokens,
					c.completionTokens + c.reasoningTokens,
					c.costUsd
				])
			};
			console.log(`MEASURE ${JSON.stringify(line)}`);
			if (MEASURE_OUT) fs.appendFileSync(MEASURE_OUT, `${JSON.stringify(line)}\n`);
		}
	}
});
