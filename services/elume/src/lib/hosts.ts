/**
 * Every host an inspection (and an explanation, sign-in, and the site's
 * page-view statistics: #lib/analytics/analytics.ts) can contact,
 * one entry per distinct use, with exactly what is sent: the one list the
 * privacy text and `/api/v1/config` (`hosts`) are both built from, so what is
 * said and what is done cannot drift apart. Plain data, no imports: the
 * browser and the server can both import it.
 *
 * Checked by src/lib/server/hosts.spec.ts against the hosts the core and the
 * shells name in their code, and against a recorded run (which hosts were
 * asked, with which paths and JSON-RPC methods).
 *
 * The words are English, as the API serves them. The privacy page shows each
 * entry in the reader's language from a translation keyed by `id`
 * (#lib/ui/i18n/hosts.zh.ts, typed against `HostId`): an entry added here
 * without a translation, or a translation left for a removed one, fails the
 * type-check.
 */

/**
 * The owner's data service: chain data (RPC lists, names, native currencies),
 * token data and logos. Never used for ERC-7730 descriptors. The one constant
 * every URL to it is built from (the CSP's img-src names exactly this origin,
 * and hosts.spec.ts refuses the origin written anywhere else in src/).
 */
export const ETHEREUM_DATA = 'https://ethereum-data.getvela.app';

/** A chain's file: RPC lists, name, native currency. */
export const chainDataUrl = (chainId: number | bigint) =>
	`${ETHEREUM_DATA}/chains/eip155-${chainId}.json`;
/** A chain's logo. */
export const chainLogoUrl = (chainId: number | bigint | string) =>
	`${ETHEREUM_DATA}/chainlogos/eip155-${chainId}.png`;
/** A token's logo. */
export const tokenLogoUrl = (chainId: number | bigint | string, address: string) =>
	`${ETHEREUM_DATA}/assets/eip155-${chainId}/${address}/logo.png`;
/** A token's data (name, symbol, decimals). */
export const tokenInfoUrl = (chainId: number | bigint, address: string) =>
	`${ETHEREUM_DATA}/assets/eip155-${chainId}/${address}/info.json`;
/**
 * The directory's list of every chain it names (chain ID, name, short name, coin symbol, and a
 * Fuse.js index the picker does not use): one file, ~110 KB compressed, `max-age=86400`.
 */
export const chainIndexUrl = `${ETHEREUM_DATA}/index/fuse-chains.json`;

/**
 * The requests to ethereum-data as the list states them: the same in every
 * language, so a translation imports them (only this file writes these paths).
 */
export const ETHEREUM_DATA_REQUESTS = {
	chain: 'GET /chains/eip155-<id>.json',
	logos: 'GET /chainlogos/eip155-<id>.png, /assets/eip155-<id>/<address>/logo.png',
	token: 'GET /assets/eip155-<id>/<address>/info.json',
	index: 'GET /index/fuse-chains.json'
} as const;

export type HostSide = 'browser' | 'server' | 'both';

export interface Host {
	/** Stable, unique: names the entry (host and use) for translations and API clients. */
	id: string;
	/** A host name, or a description in parentheses for a set of hosts. */
	host: string;
	/** What it is asked for, ending with "Sent: <sends>." */
	purpose: string;
	/** Exactly what leaves the visitor's device or elume's server for this host. */
	sends: string;
	/** Who contacts it: the visitor's browser, elume's server, or either. */
	side: HostSide;
	/** When it is contacted. */
	when: string;
}

/**
 * One entry in a locale's words (`ui/i18n/hosts.<key>.ts`, keyed by `id`): the entry's `use`, `sends`
 * and `when` in that language; `host` only where the English host column is a description.
 */
export interface HostWords {
	host?: string;
	use: string;
	sends: string;
	when: string;
}

const entry = <Id extends string>(
	h: Omit<Host, 'id' | 'purpose'> & { id: Id; use: string }
): Host & { id: Id } => ({
	id: h.id,
	host: h.host,
	purpose: `${h.use}. Sent: ${h.sends}.`,
	sends: h.sends,
	side: h.side,
	when: h.when
});

const CHAIN_READS =
	"JSON-RPC reads: code, storage slots, balances and nonces of the addresses involved, view calls (eth_call) to them, and block headers; and, for a transaction entered by its hash or link (or a state just before one), that transaction's hash, to read the transaction, its receipt and its block";

/** What only public RPCs are asked, never Elume's relay (it serves no trace). */
const BLOCK_TRACE =
	"for the state just before a transaction (a transaction entered by its hash, or \"state at\" a transaction's hash), the block's trace: debug_traceBlockByHash with the block's hash";

export const HOSTS = [
	entry({
		id: 'site-rpc-relay',
		host: '(this site) /api/rpc',
		use: "Elume's RPC relay, for chain reads and the simulation's access list",
		sends: `${CHAIN_READS}; for the simulation, the whole transaction (from, to, value, calldata) in an eth_createAccessList call; for a transaction hash entered without its network, that hash on each network the relay serves (eth_getTransactionByHash), to find it`,
		side: 'browser',
		when: 'every inspection on a supported chain, unless your own RPC answers'
	}),
	entry({
		id: 'alchemy-relay-node',
		host: '*.g.alchemy.com',
		use: "the node behind Elume's RPC relay (it forwards only read calls)",
		sends: `what the relay was sent: ${CHAIN_READS}, and the whole transaction in eth_createAccessList; never a trace`,
		side: 'server',
		when: "whenever Elume's RPC relay or a server inspection reads the chain"
	}),
	entry({
		id: 'own-rpc',
		host: '(your RPC, if you give one)',
		use: 'chain reads and the access list, asked first',
		sends: `${CHAIN_READS}; the whole transaction in eth_createAccessList; ${BLOCK_TRACE}`,
		side: 'both',
		when: 'when you set an RPC'
	}),
	entry({
		id: 'ethereum-data-chain',
		host: 'ethereum-data.getvela.app',
		use: "chain data: the chain's public RPC lists, and its name and native currency (name, symbol, decimals); never ERC-7730 descriptors",
		sends: `the chain ID in the URL (${ETHEREUM_DATA_REQUESTS.chain})`,
		side: 'both',
		when: "when the engine needs a public RPC (Elume's relay unavailable, or another chain), and to name the chain and its coin"
	}),
	entry({
		id: 'ethereum-data-logos',
		host: 'ethereum-data.getvela.app',
		use: `network and token logos (${ETHEREUM_DATA_REQUESTS.logos})`,
		sends:
			"the chain ID, and for a token logo the token's address, in the URL; browser only, after Inspect",
		side: 'browser',
		when: 'when a report that names the chain or the token is shown'
	}),
	entry({
		id: 'ethereum-data-tokens',
		host: 'ethereum-data.getvela.app',
		use: `token data: a token's name, symbol and decimals (${ETHEREUM_DATA_REQUESTS.token})`,
		sends: "the chain ID, and the token's address, in the URL; browser only, after Inspect",
		side: 'browser',
		when: 'when a report names a token'
	}),
	entry({
		id: 'ethereum-data-chain-index',
		host: 'ethereum-data.getvela.app',
		use: `the list of every chain the directory names (chain ID, name, short name, coin symbol), to find a network by name in the network picker (${ETHEREUM_DATA_REQUESTS.index})`,
		sends:
			'nothing about you or the request: the whole list file, kept by your browser for a day (the service’s own cache header); what you type in the picker is searched in the page and never sent',
		side: 'browser',
		when: 'the first time on a page that a field of the network picker’s “Other” gets focus; while your browser’s copy is under a day old it answers from that copy'
	}),
	entry({
		id: 'chain-data-public-rpcs',
		host: '(public RPCs from the chain data)',
		use: 'chain reads, as a fallback',
		sends: `${CHAIN_READS}; ${BLOCK_TRACE}, asked only of public RPCs since Elume's relay serves no trace; never the whole transaction (no access list is asked of a public RPC)`,
		side: 'both',
		when: "only when neither your RPC nor Elume's relay answers, and for a block's trace; the report names which RPC answered"
	}),
	entry({
		id: 'publicnode-fallback',
		host: '*.publicnode.com',
		use: "the engine's built-in public RPCs (Ethereum, OP, BNB Chain, Gnosis, Unichain, Polygon, Soneium, Tempo, Robinhood Chain, Mantle, Arc, Base, Arbitrum, Celo, Avalanche, Sepolia), as the last fallback",
		sends: `${CHAIN_READS}; ${BLOCK_TRACE} (most refuse it); never the whole transaction`,
		side: 'both',
		when: 'only when no public RPC from the chain data answers'
	}),
	entry({
		id: 'sourcify-sources',
		host: 'sourcify.dev',
		use: "verified contract sources, ABI and proxy resolution (Sourcify's server)",
		sends: 'the chain ID and each contract address (GET /server/v2/contract/<chain>/<address>)',
		side: 'both',
		when: 'for each contract the request involves'
	}),
	entry({
		id: 'blockscout-address',
		host: '(Blockscout) eth.blockscout.com, explorer.optimism.io, base.blockscout.com, arbitrum.blockscout.com, eth-sepolia.blockscout.com',
		use: "an address profile for every address the report's summary names (who it is, whether it has code), recipients included, on that chain's instance",
		sends: 'each such address (GET /api/v2/addresses/<address>)',
		side: 'both',
		when: 'every inspection on Ethereum, OP Mainnet, Base, Arbitrum One or Sepolia'
	}),
	entry({
		id: 'blockscout-profile',
		host: '(Blockscout) the five instances above, and explorer.testnet.arc.io, api-explorer.linea.build, celo.blockscout.com, unichain.blockscout.com, soneium.blockscout.com, explorer.inkonchain.com, worldchain-mainnet.explorer.alchemy.com',
		use: "the rest of an address profile: its first page of transactions (oldest first: the first transaction and a count), its ERC-20 holdings (for an address the request names), and the deployer's own address and transactions",
		sends:
			'each profiled address (GET /api/v2/addresses/<address>, …/transactions?sort=block_number&order=asc, …/tokens?type=ERC-20)',
		side: 'both',
		when: "every inspection, for at most four addresses the report's summary names and the called contract’s deployer, on a chain with an instance Elume knows"
	}),
	entry({
		id: 'sourcify-deployment',
		host: 'sourcify.dev',
		use: "a contract's deployment record (creation transaction, block, deployer) for its profile",
		sends:
			'the chain ID and the contract address (GET /server/v2/contract/<chain>/<address>?fields=deployment)',
		side: 'both',
		when: 'for each profiled address that has code'
	}),
	entry({
		id: 'goplus-address-security',
		host: 'api.gopluslabs.io',
		use: "GoPlus's address security API, a closed service that answers without a key; its answer is shown as GoPlus's claim (on by default; the lists settings turn it off)",
		sends:
			"each profiled address, with the chain ID (GET /api/v1/address_security/<address>?chain_id=<id>): the addresses the report's summary names and a restricted Seaport order's zone, at most four per inspection; never the signer's own account, and never a contract's deployer",
		side: 'both',
		when: 'every inspection that names a chain, while the setting is on'
	}),
	entry({
		id: 'uniswap-token-list',
		host: 'tokens.uniswap.org',
		use: 'the Uniswap Labs Default token list (Uniswap Token Lists format), and any token list you add, on its own host',
		sends: 'nothing about you or the request: the whole list file (GET /), cached for a day',
		side: 'both',
		when: 'at most once a day, when a list is older than a day'
	}),
	entry({
		id: 'github-address-lists',
		host: 'raw.githubusercontent.com',
		use: "address lists: Safe's and Uniswap's deployment lists (allow lists), 0xB10C's OFAC sanctions files and ScamSniffer's address file (block lists)",
		sends:
			"nothing about you or the request: the whole list files (safe-global/safe-deployments, Uniswap/contracts deployments/json/<chain>.json, 0xB10C/ofac-sanctioned-digital-currency-addresses, scamsniffer/scam-database), cached for a day; the chain ID in Uniswap's file name",
		side: 'both',
		when: 'at most once a day, when a list is older than a day'
	}),
	entry({
		id: 'blockscout-sources',
		host: '(Blockscout) the five instances above',
		use: 'verified contract sources, when Sourcify has none',
		sends: 'the contract address (GET /api/v2/smart-contracts/<address>)',
		side: 'both',
		when: 'for a contract Sourcify does not have, on those chains'
	}),
	entry({
		id: 'sourcify-4byte',
		host: 'api.4byte.sourcify.dev',
		use: 'function signature names for selectors no verified ABI explains (4byte database)',
		sends: 'the 4-byte selector only (GET …/lookup?function=<selector>)',
		side: 'both',
		when: 'when a call’s selector is not in a verified ABI'
	}),
	entry({
		id: 'github-erc7730-registry',
		host: 'raw.githubusercontent.com',
		use: 'ERC-7730 clear-signing descriptors (ethereum/clear-signing-erc7730-registry)',
		sends:
			"the registry's two index files, then the descriptor files the index names for the request's contract or EIP-712 domain (the file names reveal which protocol)",
		side: 'both',
		when: 'every inspection of a contract call or an EIP-712 message'
	}),
	entry({
		id: 'cow-app-data',
		host: 'api.cow.fi',
		use: "a CoW order's app data document",
		sends: "the order's appData hash only (GET /<network>/api/v1/app_data/<hash>)",
		side: 'both',
		when: 'for CoW orders whose app data you did not supply'
	}),
	entry({
		id: 'solc-binaries',
		host: 'binaries.soliditylang.org',
		use: 'the solc compiler, to recompile a contract’s verified source in your browser',
		sends: 'the compiler version (GET list.json, then that build); never the sources',
		side: 'browser',
		when: 'when sources are compiled in the browser (never on the server)'
	}),
	entry({
		id: 'explain-sources',
		host: 'sourcify.dev, (Blockscout) the five instances above',
		use: "for the explanation: the called contract's full source files, from the service the report took its source from, to read what the called function does (a verified reading is kept, one per function version)",
		sends:
			"the chain ID and the called contract address (GET /server/v2/contract/<chain>/<address>?fields=sources,abi,compilation, or /api/v2/smart-contracts/<address>); from Elume's server, never the request",
		side: 'server',
		when: 'only when you ask for an explanation, the first time a function version is read'
	}),
	entry({
		id: 'openrouter-explain',
		host: 'openrouter.ai',
		use: 'the AI explanation (a writer model and a verifier model)',
		sends:
			"the report's evidence items (its facts and findings as text, with the addresses and amounts they name) and the language",
		side: 'server',
		when: 'only when you ask for an explanation'
	}),
	entry({
		id: 'sub3-account',
		host: 'sub3.dev',
		use: 'sign-in, plan and payments',
		sends:
			'your wallet address, the signed sign-in message, and reads of your access and orders; never the request you inspect',
		side: 'both',
		when: 'only for the account, the explanation and the paid API'
	}),
	entry({
		id: 'client-sign-in-rpc',
		host: "(Elume's own node for the network sub3 bills on, where it has one; else the RPC sub3 names for it: rpc.testnet.arc.io on the sandbox)",
		use: 'checking the signature an app signs in with, on the network sub3 bills on (ERC-1271, or ERC-6492 for an account not deployed yet)',
		sends:
			"one eth_call that deploys nothing: the signing address, the hash of the sign-in message, the signature, and the code of ERC-6492's validator; never a request you inspect",
		side: 'server',
		when: 'only when an app signs in for a client credential (POST /api/v1/clients)'
	}),
	entry({
		id: 'analytics-page-views',
		host: 'tj.appsdata.org',
		use: "page-view statistics for elume.dev (Rybbit, run by Elume's owner): the tracker script, its settings, and one page view for each page you open",
		sends:
			"the page's address without the part after # (so never a report link's request), with only Elume's own query parameters such as ?lang= and campaign tags (never the sign-in state); the page title, the referrer your browser reports (empty when you come from another Elume page), your language and screen size, and a bot score worked out in the page; like any request, your IP address and user agent; never the request you paste, your addresses or the report. Requests: GET /api/script.js, GET /api/site/tracking-config/<site> (asked by Elume first, to check that only page views are on), POST /api/track; the script keeps a random visitor id in this browser (localStorage rybbit-visitor-id), not sent with page views",
		side: 'browser',
		when: 'every page load on elume.dev, before anything is pasted; never in /embed or on another deployment, and not when your browser sends Global Privacy Control or Do Not Track, or after you opt out'
	})
] as const satisfies readonly Host[];

/** One entry's `id`: what a translation of the list is keyed by. */
export type HostId = (typeof HOSTS)[number]['id'];
