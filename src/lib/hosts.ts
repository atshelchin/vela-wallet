/**
 * Every host an inspection (and an explanation, and sign-in) can contact,
 * one entry per distinct use, with exactly what is sent: the one list the
 * privacy text and `/api/v1/config` (`hosts`) are both built from, so what is
 * said and what is done cannot drift apart. Plain data, no imports: the
 * browser and the server can both import it.
 *
 * Checked by src/lib/server/hosts.spec.ts against the hosts the core and the
 * shells name in their code, and against a recorded run (which hosts were
 * asked, with which paths and JSON-RPC methods).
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

export type HostSide = 'browser' | 'server' | 'both';

export interface Host {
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

const entry = (h: Omit<Host, 'purpose'> & { use: string }): Host => ({
	host: h.host,
	purpose: `${h.use}. Sent: ${h.sends}.`,
	sends: h.sends,
	side: h.side,
	when: h.when
});

const CHAIN_READS =
	'JSON-RPC reads: code, storage slots, balances and nonces of the addresses involved, view calls (eth_call) to them, and the block';

export const HOSTS: readonly Host[] = [
	entry({
		host: '(this site) /api/rpc',
		use: "elume's RPC relay, for chain reads and the simulation's access list",
		sends: `${CHAIN_READS}; for the simulation, the whole transaction (from, to, value, calldata) in an eth_createAccessList call`,
		side: 'browser',
		when: 'every inspection on a supported chain, unless your own RPC answers'
	}),
	entry({
		host: '*.g.alchemy.com',
		use: "the node behind elume's RPC relay (it forwards only read calls)",
		sends: `what the relay was sent: ${CHAIN_READS}, and the whole transaction in eth_createAccessList`,
		side: 'server',
		when: "whenever elume's RPC relay or a server inspection reads the chain"
	}),
	entry({
		host: '(your RPC, if you give one)',
		use: 'chain reads and the access list, asked first',
		sends: `${CHAIN_READS}; the whole transaction in eth_createAccessList`,
		side: 'both',
		when: 'when you set an RPC'
	}),
	entry({
		host: 'ethereum-data.getvela.app',
		use: "chain data: the chain's public RPC lists, and its name and native currency (name, symbol, decimals); never ERC-7730 descriptors",
		sends: 'the chain ID in the URL (GET /chains/eip155-<id>.json)',
		side: 'both',
		when: "when the core needs a public RPC (elume's relay unavailable, or another chain), and to name the chain and its coin"
	}),
	entry({
		host: 'ethereum-data.getvela.app',
		use: 'network and token logos (GET /chainlogos/eip155-<id>.png, /assets/eip155-<id>/<address>/logo.png)',
		sends:
			"the chain id, and for a token logo the token's address, in the URL; browser only, after Inspect",
		side: 'browser',
		when: 'when a report that names the chain or the token is shown'
	}),
	entry({
		host: 'ethereum-data.getvela.app',
		use: "token data: a token's name, symbol and decimals (GET /assets/eip155-<id>/<address>/info.json)",
		sends: "the chain id, and the token's address, in the URL; browser only, after Inspect",
		side: 'browser',
		when: 'when a report names a token'
	}),
	entry({
		host: '(public RPCs from the directory)',
		use: 'chain reads, as a fallback',
		sends: `${CHAIN_READS}; never the whole transaction (no access list is asked of a public RPC)`,
		side: 'both',
		when: "only when neither your RPC nor elume's relay answers; the report names which RPC answered"
	}),
	entry({
		host: '*.publicnode.com',
		use: "the core's built-in public RPCs (Ethereum, OP, Gnosis, Polygon, Base, Arbitrum, Sepolia), as the last fallback",
		sends: `${CHAIN_READS}; never the whole transaction`,
		side: 'both',
		when: 'only when the directory has none that answers'
	}),
	entry({
		host: 'sourcify.dev',
		use: "verified contract sources, ABI and proxy resolution (Sourcify's server)",
		sends: 'the chain ID and each contract address (GET /server/v2/contract/<chain>/<address>)',
		side: 'both',
		when: 'for each contract the request involves'
	}),
	entry({
		host: '(Blockscout) eth.blockscout.com, explorer.optimism.io, base.blockscout.com, arbitrum.blockscout.com, eth-sepolia.blockscout.com',
		use: "an address profile for every address the gist names (who it is, whether it has code), recipients included, on that chain's instance",
		sends: 'each such address (GET /api/v2/addresses/<address>)',
		side: 'both',
		when: 'every inspection on Ethereum, OP Mainnet, Base, Arbitrum One or Sepolia'
	}),
	entry({
		host: '(Blockscout) the same instances, and explorer.testnet.arc.io, api-explorer.linea.build',
		use: "the rest of an address profile: its first page of transactions (oldest first: the first transaction and a count), its ERC-20 holdings (for an address the request names), and the deployer's own address and transactions",
		sends:
			'each profiled address (GET /api/v2/addresses/<address>, …/transactions?sort=block_number&order=asc, …/tokens?type=ERC-20)',
		side: 'both',
		when: 'every inspection, for at most four addresses the gist names and the called contract’s deployer, on a chain with an instance elume knows'
	}),
	entry({
		host: 'sourcify.dev',
		use: "a contract's deployment record (creation transaction, block, deployer) for its profile",
		sends:
			'the chain ID and the contract address (GET /server/v2/contract/<chain>/<address>?fields=deployment)',
		side: 'both',
		when: 'for each profiled address that has code'
	}),
	entry({
		host: 'api.gopluslabs.io',
		use: "GoPlus's address security API, a closed service that answers without a key; its answer is shown as GoPlus's claim (on by default; the lists settings turn it off)",
		sends:
			'each address the request names, with the chain ID (GET /api/v1/address_security/<address>?chain_id=<id>)',
		side: 'both',
		when: 'every inspection while the setting is on, for at most four addresses the gist names'
	}),
	entry({
		host: 'tokens.uniswap.org',
		use: 'the Uniswap Labs Default token list (Uniswap Token Lists format), and any token list you add, on its own host',
		sends: 'nothing about you or the request: the whole list file (GET /), cached for a day',
		side: 'both',
		when: 'at most once a day, when a list is older than a day'
	}),
	entry({
		host: 'raw.githubusercontent.com',
		use: "address lists: Safe's and Uniswap's deployment lists (allow lists), 0xB10C's OFAC sanctions files and ScamSniffer's address file (block lists)",
		sends:
			"nothing about you or the request: the whole list files (safe-global/safe-deployments, Uniswap/contracts deployments/json/<chain>.json, 0xB10C/ofac-sanctioned-digital-currency-addresses, scamsniffer/scam-database), cached for a day; the chain ID in Uniswap's file name",
		side: 'both',
		when: 'at most once a day, when a list is older than a day'
	}),
	entry({
		host: '(Blockscout) the same instances',
		use: 'verified contract sources, when Sourcify has none',
		sends: 'the contract address (GET /api/v2/smart-contracts/<address>)',
		side: 'both',
		when: 'for a contract Sourcify does not have, on those chains'
	}),
	entry({
		host: 'api.4byte.sourcify.dev',
		use: 'function signature names for selectors no verified ABI explains (4byte database)',
		sends: 'the 4-byte selector only (GET …/lookup?function=<selector>)',
		side: 'both',
		when: 'when a call’s selector is not in a verified ABI'
	}),
	entry({
		host: 'raw.githubusercontent.com',
		use: 'ERC-7730 clear-signing descriptors (ethereum/clear-signing-erc7730-registry)',
		sends:
			"the registry's two index files, then the descriptor files the index names for the request's contract or EIP-712 domain (the file names reveal which protocol)",
		side: 'both',
		when: 'every inspection of a contract call or an EIP-712 message'
	}),
	entry({
		host: 'api.cow.fi',
		use: "a CoW order's app data document",
		sends: "the order's appData hash only (GET /<network>/api/v1/app_data/<hash>)",
		side: 'both',
		when: 'for CoW orders whose app data you did not supply'
	}),
	entry({
		host: 'binaries.soliditylang.org',
		use: 'the solc compiler, to reproduce a contract’s verified source in your browser',
		sends: 'the compiler version (GET list.json, then that build); never the sources',
		side: 'browser',
		when: 'when sources are compiled in the browser (never on the server)'
	}),
	entry({
		host: 'sourcify.dev, (Blockscout) the instances above',
		use: "the explanation: the called contract's full source files, from the channel the report names, to read what the called function does (the verified reading is kept, per function version)",
		sends:
			"the chain ID and the called contract address (GET /server/v2/contract/<chain>/<address>?fields=sources,abi,compilation, or /api/v2/smart-contracts/<address>); from elume's server, never the request",
		side: 'server',
		when: 'only when you ask for an explanation, the first time a function version is read'
	}),
	entry({
		host: 'openrouter.ai',
		use: 'the AI explanation (a writer model and a verifier model)',
		sends:
			"the report's evidence items (its facts and findings as text, with the addresses and amounts they name) and the language",
		side: 'server',
		when: 'only when you ask for an explanation'
	}),
	entry({
		host: 'sub3.dev',
		use: 'sign-in, plan and payments',
		sends:
			'your wallet address, the signed sign-in message, and reads of your access and orders; never the request you inspect',
		side: 'both',
		when: 'only for the account, the explanation and the paid API'
	})
];
