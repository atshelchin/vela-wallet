/**
 * Finding a network the way a person types it: in this page, on a list kept
 * in memory, never by asking anyone about the query.
 *
 * Two lists are searched together:
 * - `SHIPPED`, shipped with the app: every network Elume has its own rules
 *   for (the core's table, `rust/crates/elume-core/src/simulate/chains.rs`
 *   `NETWORKS`; chain-search.spec.ts keeps the two the same), the picker's
 *   featured list and the networks Elume's relay serves, with Elume's own
 *   name for each and the aliases people use. Searchable at once, with no
 *   network.
 * - the chain directory's list of every chain it names (`chainIndexUrl`,
 *   ~2,900 chains: id, name, short name, coin symbol), fetched once per page
 *   when the picker's fields are first focused (the browser keeps it for a
 *   day per the service's own cache header), then merged in. Its names are
 *   the directory's claim, shown as it gives them; the alias table only
 *   helps find a network, it renames none.
 *
 * Ranking: an exact chain ID or exact name (or alias) first; then networks
 * Elume has rules for, then the rest of its list, then the directory's; a
 * name that starts with the query before one that merely contains it;
 * mainnets before testnets, and a testnet right after its mainnet when both
 * match. One typo is forgiven only when nothing else matches.
 */
import { chainIndexUrl } from '#lib/hosts.ts';

export interface Net {
	/** The chain ID, in decimal. */
	id: string;
	/** The name shown: Elume's own for a shipped network, else the directory's, as it gives it. */
	name: string;
	testnet: boolean;
	/** Elume has this network's own rules (the core's table); any other runs on Ethereum's current rules. */
	ruled: boolean;
	/** Where it is from: Elume's own list (`shipped`) or only the directory. */
	from: 'shipped' | 'directory';
}

interface Shipped {
	id: string;
	name: string;
	/** Other ways people write it (lower case; spaces, hyphens and dots do not matter). */
	also?: string[];
	/** A testnet: the chain ID of its mainnet. */
	of?: string;
	/** Not in the core's table of network rules. */
	unruled?: true;
}

/**
 * Elume's own networks: the core's table of network rules first (in its
 * order), then the rest of the picker's list and the relay's. Names as
 * Elume says them everywhere else (`CHAIN_NAMES`, the core's words).
 */
export const SHIPPED: readonly Shipped[] = [
	{ id: '1', name: 'Ethereum', also: ['eth', 'ethereum mainnet', 'mainnet', 'ether', '以太坊'] },
	{ id: '11155111', name: 'Sepolia', of: '1', also: ['ethereum sepolia', 'eth sepolia'] },
	{ id: '560048', name: 'Hoodi', of: '1', also: ['ethereum hoodi', 'eth hoodi'] },
	{
		id: '56',
		name: 'BNB Chain',
		also: ['bnb', 'bsc', 'binance', 'binance smart chain', 'bnb smart chain', 'bep20']
	},
	{ id: '137', name: 'Polygon', also: ['matic', 'pol', 'polygon pos', 'polygon mainnet'] },
	{ id: '43114', name: 'Avalanche', also: ['avax', 'avalanche c-chain', 'c chain'] },
	{ id: '100', name: 'Gnosis', also: ['xdai', 'gnosis chain', 'gno'] },
	{ id: '42161', name: 'Arbitrum One', also: ['arb', 'arb1', 'arbitrum'] },
	{ id: '42170', name: 'Arbitrum Nova', also: ['nova', 'arb nova'] },
	{ id: '4663', name: 'Robinhood Chain', also: ['robinhood', 'rh'] },
	{ id: '10', name: 'OP Mainnet', also: ['op', 'optimism', 'oeth'] },
	{ id: '8453', name: 'Base', also: ['base mainnet'] },
	{ id: '480', name: 'World Chain', also: ['worldchain', 'world', 'wld'] },
	{ id: '130', name: 'Unichain', also: ['uni'] },
	{ id: '57073', name: 'Ink' },
	{ id: '1868', name: 'Soneium' },
	{ id: '5000', name: 'Mantle', also: ['mnt'] },
	{ id: '42220', name: 'Celo' },
	{ id: '196', name: 'X Layer', also: ['xlayer', 'okx', 'okb', 'x layer mainnet'] },
	{ id: '5042', name: 'Arc', also: ['arc mainnet', 'arc network'] },
	{ id: '5042002', name: 'Arc Testnet', of: '5042', also: ['arc network testnet'] },
	{ id: '4217', name: 'Tempo', also: ['tempo mainnet', 'presto'] },
	{ id: '42431', name: 'Tempo Moderato', of: '4217', also: ['moderato', 'tempo testnet'] },
	{ id: '143', name: 'Monad', also: ['mon', 'monad mainnet'] },
	{ id: '8217', name: 'Kaia', also: ['klaytn', 'klay', 'kaia mainnet'] },
	{ id: '1001', name: 'Kaia Kairos', of: '8217', also: ['kairos', 'baobab', 'kaia testnet'] },
	// The rest of the picker's list and the relay's: no rules of their own in Elume.
	{ id: '59144', name: 'Linea', unruled: true },
	{ id: '324', name: 'zkSync Era', also: ['zksync', 'era', 'zk sync'], unruled: true },
	{ id: '534352', name: 'Scroll', unruled: true },
	{ id: '7777777', name: 'Zora', unruled: true },
	{ id: '1101', name: 'Polygon zkEVM', also: ['zkevm'], unruled: true },
	{ id: '84532', name: 'Base Sepolia', of: '8453', unruled: true },
	{ id: '421614', name: 'Arbitrum Sepolia', of: '42161', also: ['arb sepolia'], unruled: true },
	{ id: '11155420', name: 'OP Sepolia', of: '10', also: ['optimism sepolia'], unruled: true }
];

/** The chain IDs Elume has its own rules for (the core's table). */
export const RULED: ReadonlySet<string> = new Set(
	SHIPPED.filter((s) => !s.unruled).map((s) => s.id)
);
export const isRuled = (id: string) => RULED.has(id);
/** Elume's own name for a network it ships, if it does. */
export const shippedName = (id: string) => SHIPPED.find((s) => s.id === id)?.name ?? null;

/** One chain as the directory lists it (its claim). */
export interface DirChain {
	id: string;
	name: string;
	short?: string;
	symbol?: string;
}

// --- Text ---------------------------------------------------------------------

/**
 * Lower case, accents off, anything but letters and digits a single space. Network names are
 * Latin: a Turkish keyboard's "İ" (I + a combining dot, dropped with the accents) and dotless "ı"
 * both search as "i".
 */
export const norm = (s: string) =>
	s
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/ı/g, 'i')
		.replace(/[^a-z0-9㐀-鿿]+/g, ' ')
		.trim();
const compact = (s: string) => s.replace(/ /g, '');

/** A directory name that says it is a testnet (the directory has no flag for it). */
const TESTNET =
	/testne+t|test\b|\b(?:sepolia|goerli|holesky|hoodi|devnet|kovan|rinkeby|ropsten|amoy|mumbai|fuji|chiado|alfajores|baklava|kairos|moderato|andantino)\b/i;
export const looksTestnet = (name: string) => TESTNET.test(name);

/** Words that do not tell one network family from another ("Arc Network Testnet" is Arc's). */
const NOT_FAMILY = new Set([
	'mainnet',
	'testnet',
	'testneet',
	'test',
	'network',
	'chain',
	'net',
	'sepolia',
	'goerli',
	'holesky',
	'hoodi',
	'devnet',
	'deprecated',
	'old',
	'smart'
]);
const family = (name: string) =>
	norm(name)
		.split(' ')
		.filter((w) => w && !NOT_FAMILY.has(w))
		.join('');

// --- The index ----------------------------------------------------------------

interface Key {
	text: string;
	compact: string;
	words: string[];
	/** A name or alias can match exactly; a short name or symbol only as a prefix. */
	exact: boolean;
	symbol?: true;
}

interface Entry {
	net: Net;
	keys: Key[];
	/** Shipped: the mainnet's ID; else the family names (directory testnets find their mainnet). */
	of?: string;
	families: string[];
	tier: number;
}

const key = (s: string, exact: boolean, symbol = false): Key | null => {
	const text = norm(s);
	if (!text) return null;
	return { text, compact: compact(text), words: text.split(' '), exact, ...(symbol && { symbol }) };
};

export interface ChainIndex {
	entries: Entry[];
	byId: Map<string, Entry>;
}

/**
 * The searchable index: Elume's list, the picker's own extra networks (`extra`, e.g. a chain the
 * core named from the directory), and the directory's list when it has arrived.
 */
export function buildIndex(
	directory: readonly DirChain[] | null = null,
	extra: readonly { id: string; name: string }[] = []
): ChainIndex {
	const byId = new Map<string, Entry>();
	const entries: Entry[] = [];
	const add = (e: Entry) => {
		byId.set(e.net.id, e);
		entries.push(e);
	};
	for (const s of SHIPPED) {
		const ruled = !s.unruled;
		add({
			net: {
				id: s.id,
				name: s.name,
				testnet: !!s.of,
				ruled,
				from: 'shipped'
			},
			keys: [s.name, ...(s.also ?? [])].map((t) => key(t, true)).filter((k) => !!k),
			of: s.of,
			families: [family(s.name)],
			tier: ruled ? 0 : 1
		});
	}
	for (const d of directory ?? []) {
		const known = byId.get(d.id);
		const keys = [
			key(d.name, true),
			d.short ? key(d.short, false) : null,
			d.symbol ? key(d.symbol, false, true) : null
		].filter((k) => !!k);
		if (known) {
			// Elume's own network: the directory's name finds it too (Elume's name is the one shown).
			known.keys.push(...keys);
			known.families.push(family(d.name));
			continue;
		}
		add({
			net: {
				id: d.id,
				name: d.name,
				testnet: looksTestnet(d.name),
				ruled: false,
				from: 'directory'
			},
			keys,
			families: [family(d.name)],
			tier: 2
		});
	}
	for (const x of extra) {
		if (byId.has(x.id) || !/^\d+$/.test(x.id)) continue;
		const k = key(x.name, true);
		add({
			net: {
				id: x.id,
				name: x.name,
				testnet: looksTestnet(x.name),
				ruled: false,
				from: 'directory'
			},
			keys: k ? [k] : [],
			families: [family(x.name)],
			tier: 2
		});
	}
	return { entries, byId };
}

// --- Search -------------------------------------------------------------------

/** How well an entry matches: lower is better. */
const EXACT = 0;
const PREFIX = 1;
const WORDS = 2;
const CONTAINS = 3;

/** The chain ID a query states: decimal, or hex with 0x. */
export function queryId(q: string): string | null {
	const s = q.trim();
	if (/^\d{1,16}$/.test(s)) return String(Number(s));
	if (/^0x[0-9a-f]{1,14}$/i.test(s)) return String(parseInt(s.slice(2), 16));
	return null;
}

function level(e: Entry, q: { text: string; compact: string; words: string[]; id: string | null }) {
	let best = 9;
	if (q.id && e.net.id === q.id) return EXACT;
	// Digits: the ID's prefix ("5042" → 5042002).
	if (/^\d+$/.test(q.compact) && e.net.id.startsWith(q.compact)) best = PREFIX;
	for (const k of e.keys) {
		if (k.symbol) {
			// A ticker ("avax"): shared by many chains, so only as good as a substring.
			if (k.compact === q.compact) best = Math.min(best, CONTAINS);
			continue;
		}
		if (k.compact === q.compact) {
			// A name or alias as typed; a short name ("arb1") as good as a prefix.
			if (k.exact) return EXACT;
			best = Math.min(best, PREFIX);
		} else if (k.compact.startsWith(q.compact)) best = Math.min(best, PREFIX);
		else if (q.words.every((w) => k.words.some((kw) => kw.startsWith(w))))
			best = Math.min(best, WORDS);
		else if (
			q.compact.length >= 2 &&
			// Within the words as written; across their joins only for a longer query
			// ("op" is not in "tempo-presto"; "chainsepolia" is in "World Chain Sepolia").
			(k.text.includes(q.text) || (q.compact.length >= 4 && k.compact.includes(q.compact)))
		)
			best = Math.min(best, CONTAINS);
	}
	return best;
}

/** At most one edit apart (insert, delete, change, or two letters swapped). */
export function oneEdit(a: string, b: string): boolean {
	if (a === b) return true;
	const la = a.length;
	const lb = b.length;
	if (Math.abs(la - lb) > 1) return false;
	let i = 0;
	while (i < la && i < lb && a[i] === b[i]) i++;
	if (la === lb) {
		const rest = (x: string, y: string) => x.slice(i + 1) === y.slice(i + 1);
		return (
			rest(a, b) ||
			(i + 1 < la && a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
		);
	}
	return la > lb ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

export interface Found {
	nets: Net[];
	/** Found only by forgiving one typo: nothing matched as typed. */
	closest: boolean;
}

/** The networks matching `query`, best first (see the ranking above). */
export function searchNetworks(index: ChainIndex, query: string, max = 12): Found {
	const text = norm(query);
	const q = {
		text,
		compact: compact(text),
		words: text.split(' ').filter(Boolean),
		id: queryId(query)
	};
	if (!q.compact) return { nets: [], closest: false };
	let hits = index.entries.map((e) => ({ e, l: level(e, q) })).filter((h) => h.l < 9);
	let closest = false;
	if (!hits.length && q.compact.length >= 3 && !/^\d+$/.test(q.compact)) {
		hits = index.entries
			.filter((e) =>
				e.keys.some(
					(k) =>
						!k.symbol &&
						k.exact &&
						(oneEdit(q.compact, k.compact) ||
							(q.words.length === 1 && k.words.some((w) => w.length >= 3 && oneEdit(q.compact, w))))
				)
			)
			.map((e) => ({ e, l: CONTAINS }));
		closest = hits.length > 0;
	}
	const rank = (h: { e: Entry; l: number }) => [
		h.l === EXACT ? 0 : 1,
		h.e.tier,
		h.l,
		h.e.net.testnet ? 1 : 0,
		h.e.net.name.length
	];
	hits.sort((a, b) => {
		const ra = rank(a);
		const rb = rank(b);
		for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return ra[i] - rb[i];
		return Number(a.e.net.id) - Number(b.e.net.id);
	});
	// A testnet right after its mainnet, when both match (unless the testnet is the exact match).
	const mains = hits.filter((h) => !h.e.net.testnet);
	const parent = new Map<Entry, Entry>();
	for (const h of hits) {
		if (!h.e.net.testnet || h.l === EXACT) continue;
		let p: Entry | undefined;
		if (h.e.of) p = mains.find((m) => m.e.net.id === h.e.of)?.e;
		else {
			const fam = h.e.families.filter(Boolean);
			const same = mains.filter((m) => m.e.families.some((f) => fam.includes(f)));
			const id = Number(h.e.net.id);
			p = same.sort(
				(a, b) => Math.abs(Number(a.e.net.id) - id) - Math.abs(Number(b.e.net.id) - id)
			)[0]?.e;
		}
		if (p) parent.set(h.e, p);
	}
	const out: Entry[] = [];
	const placed = new Set<Entry>();
	const place = (e: Entry) => {
		if (placed.has(e)) return;
		placed.add(e);
		out.push(e);
		for (const h of hits) if (parent.get(h.e) === e) place(h.e);
	};
	// Every exact match first (the first rule), then their testnets, then the rest.
	const exact = hits.filter((h) => h.l === EXACT);
	for (const h of exact) {
		placed.add(h.e);
		out.push(h.e);
	}
	for (const x of exact) for (const h of hits) if (parent.get(h.e) === x.e) place(h.e);
	for (const h of hits) if (!parent.has(h.e)) place(h.e);
	for (const h of hits) place(h.e);
	return { nets: out.slice(0, max).map((e) => e.net), closest };
}

// --- The directory's list ------------------------------------------------------

/** The directory's chain index (`{ data: [{ chainId, name, shortName, nativeCurrencySymbol }], index }`), checked. */
export function parseDirectory(json: unknown): DirChain[] {
	const data = (json as { data?: unknown } | null)?.data;
	if (!Array.isArray(data)) throw new Error('chain index: no data');
	const out: DirChain[] = [];
	const seen = new Set<string>();
	for (const d of data as Record<string, unknown>[]) {
		const id = d?.chainId;
		const name = typeof d?.name === 'string' ? d.name.trim().slice(0, 80) : '';
		if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0 || !name) continue;
		const sid = String(id);
		if (seen.has(sid)) continue;
		seen.add(sid);
		const str = (v: unknown) =>
			typeof v === 'string' && v.trim() ? v.trim().slice(0, 40) : undefined;
		out.push({ id: sid, name, short: str(d.shortName), symbol: str(d.nativeCurrencySymbol) });
	}
	if (!out.length) throw new Error('chain index: empty');
	return out;
}

let pending: Promise<DirChain[]> | null = null;
let loaded: DirChain[] | null = null;

/** The directory's list if it has already arrived on this page. */
export const directoryNow = () => loaded;

/**
 * The directory's list: one request per page (shared by every picker), answered by the browser's
 * cache for a day (the service sends `Cache-Control: public, max-age=86400` and an ETag). A failure
 * is not kept: the next call (the next focus, never a keystroke) asks again.
 */
export function loadDirectory(get: typeof fetch = fetch): Promise<DirChain[]> {
	if (loaded) return Promise.resolve(loaded);
	pending ??= get(chainIndexUrl, { credentials: 'omit', referrerPolicy: 'no-referrer' })
		.then((r) => {
			if (!r.ok) throw new Error(`chain index: HTTP ${r.status}`);
			return r.json();
		})
		.then((j) => (loaded = parseDirectory(j)))
		.catch((e: unknown) => {
			pending = null;
			throw e;
		});
	return pending;
}

/** For tests: forget the list, as a new page would. */
export function forgetDirectory() {
	pending = null;
	loaded = null;
}
