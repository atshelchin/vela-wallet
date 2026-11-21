/**
 * The sources of a contract the report names, fetched by the server from the
 * channel the report says it came from (Sourcify v2, or Blockscout v2). What
 * leaves the server: the chain id and the address, nothing else. Bounded by a
 * deadline and a size cap; a failure is a reason, never an exception.
 */
export interface AbiEntry {
	type: string;
	name?: string;
	inputs?: { name?: string; type: string; components?: AbiEntry['inputs'] }[];
	outputs?: unknown[];
	stateMutability?: string;
}

export interface ContractSource {
	chainId: string;
	address: string;
	channel: 'Sourcify' | 'Blockscout';
	/** The compilation target's contract name ("MerkleDistributor"). */
	name: string;
	/** "src/MerkleDistributor.sol:MerkleDistributor", where the channel says it. */
	target: string;
	/** Path → content. */
	files: Record<string, string>;
	abi: AbiEntry[];
	/** What identifies this verification: Sourcify's match id, or a hash of the sources. */
	matchId: string;
	/** The channel's own word for the match ("exact_match", "match", "verified"). */
	match: string;
}

export type Fetched = { ok: true; source: ContractSource } | { ok: false; reason: string };

const SOURCIFY = 'https://sourcify.dev/server';
/** The Blockscout instances the core names, per chain (rust contract_source/channels.rs). */
const BLOCKSCOUT: Record<string, string> = {
	'1': 'https://eth.blockscout.com',
	'10': 'https://explorer.optimism.io',
	'8453': 'https://base.blockscout.com',
	'42161': 'https://arbitrum.blockscout.com',
	'11155111': 'https://eth-sepolia.blockscout.com'
};
/** Universal Router's sources are ~1.5 MB; nothing legitimate is near this. */
export const MAX_SOURCE_BYTES = 8 * 1024 * 1024;

const str = (x: unknown) => (typeof x === 'string' ? x : '');

async function getJson(
	url: string,
	send: typeof fetch,
	signal: AbortSignal
): Promise<{ ok: true; json: unknown } | { ok: false; reason: string }> {
	let response: Response;
	try {
		response = await send(url, { headers: { accept: 'application/json' }, signal });
	} catch (error) {
		return {
			ok: false,
			reason:
				error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
					? 'no answer in time'
					: 'could not be reached'
		};
	}
	if (response.status === 404) return { ok: false, reason: 'not verified on the channel' };
	if (!response.ok) return { ok: false, reason: `the channel answered HTTP ${response.status}` };
	const length = Number(response.headers.get('content-length') ?? 0);
	if (length > MAX_SOURCE_BYTES) return { ok: false, reason: 'the sources are too large' };
	const text = await response.text().catch(() => null);
	if (text === null) return { ok: false, reason: 'the answer was cut off' };
	if (text.length > MAX_SOURCE_BYTES) return { ok: false, reason: 'the sources are too large' };
	try {
		return { ok: true, json: JSON.parse(text) };
	} catch {
		return { ok: false, reason: 'the answer was not JSON' };
	}
}

/** A short stable id for sources without a match id (Blockscout): their paths and sizes. */
const contentId = (files: Record<string, string>) => {
	let h = 0x811c9dc5;
	for (const [path, text] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
		for (const s of [path, String(text.length), text.slice(0, 4096)]) {
			for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
		}
	}
	return `fnv-${h.toString(16)}`;
};

/** Sourcify v2: `/server/v2/contract/{chainId}/{address}?fields=sources,abi,compilation`. */
export async function fromSourcify(
	chainId: string,
	address: string,
	send: typeof fetch,
	signal: AbortSignal
): Promise<Fetched> {
	const url = `${SOURCIFY}/v2/contract/${encodeURIComponent(chainId)}/${encodeURIComponent(address)}?fields=sources,abi,compilation`;
	const got = await getJson(url, send, signal);
	if (!got.ok) return got;
	const j = got.json as Record<string, unknown>;
	const sources = (j.sources ?? {}) as Record<string, { content?: unknown }>;
	const files = Object.fromEntries(
		Object.entries(sources).flatMap(([path, f]) =>
			typeof f?.content === 'string' ? [[path, f.content]] : []
		)
	);
	if (!Object.keys(files).length) return { ok: false, reason: 'the channel served no sources' };
	const compilation = (j.compilation ?? {}) as Record<string, unknown>;
	return {
		ok: true,
		source: {
			chainId,
			address,
			channel: 'Sourcify',
			name: str(compilation.name),
			target: str(compilation.fullyQualifiedName),
			files,
			abi: Array.isArray(j.abi) ? (j.abi as AbiEntry[]) : [],
			matchId: str(j.matchId) || contentId(files),
			match: str(j.match) || str(j.runtimeMatch) || 'match'
		}
	};
}

/** Blockscout v2: `/api/v2/smart-contracts/{address}` on the chain's instance. */
export async function fromBlockscout(
	chainId: string,
	address: string,
	send: typeof fetch,
	signal: AbortSignal
): Promise<Fetched> {
	const host = BLOCKSCOUT[chainId];
	if (!host) return { ok: false, reason: 'Elume knows no Blockscout instance for this chain' };
	const got = await getJson(
		`${host}/api/v2/smart-contracts/${encodeURIComponent(address)}`,
		send,
		signal
	);
	if (!got.ok) return got;
	const j = got.json as Record<string, unknown>;
	const files: Record<string, string> = {};
	const main = str(j.source_code);
	if (main) files[str(j.file_path) || `${str(j.name) || 'Contract'}.sol`] = main;
	for (const extra of Array.isArray(j.additional_sources) ? j.additional_sources : []) {
		const e = extra as Record<string, unknown>;
		if (str(e.source_code))
			files[str(e.file_path) || `extra-${Object.keys(files).length}.sol`] = str(e.source_code);
	}
	if (!Object.keys(files).length) return { ok: false, reason: 'the channel served no sources' };
	const name = str(j.name);
	return {
		ok: true,
		source: {
			chainId,
			address,
			channel: 'Blockscout',
			name,
			target: str(j.file_path) && name ? `${str(j.file_path)}:${name}` : name,
			files,
			abi: Array.isArray(j.abi) ? (j.abi as AbiEntry[]) : [],
			matchId: contentId(files),
			match: j.is_verified === true ? 'verified' : 'unknown'
		}
	};
}

export function fetchSource(
	chainId: string,
	address: string,
	channel: string,
	send: typeof fetch,
	signal: AbortSignal
): Promise<Fetched> {
	return channel === 'Blockscout'
		? fromBlockscout(chainId, address, send, signal)
		: fromSourcify(chainId, address, send, signal);
}
