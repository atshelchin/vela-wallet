/**
 * The keys of the dApp area (`./area`) — what Vela Connect keeps for the
 * sites that connect to the wallet (spec 027, spec 109).
 */

/** Per-origin connect grant. */
export const PERM_PREFIX = 'vela.perm.';
/** The snapshot read to answer a granted origin without asking anyone. */
export const EXT_CACHE_KEY = 'vela.ext.cache';
/**
 * The chain an origin switched itself to — `vela.chain.<origin>` → number.
 * Written on `wallet_switchEthereumChain`; read so a signature for that
 * origin is asked for on the chain the site is on.
 */
export const CHAIN_PREFIX = 'vela.chain.';
/**
 * The network catalog the wallet publishes: which chain ids exist (built-in
 * and custom), and where their nodes and bundler are.
 */
export const CHAINS_KEY = 'vela.ext.chains';
/**
 * dapp-17: the network the person last put a site on, per space —
 * `{ mainnet?: number, testnet?: number }`, written on a chain switch; where
 * a NEW site starts (`network_space::site_start_chain`).
 */
export const LAST_CHAIN_KEY = 'vela.ext.lastChain';
/**
 * r10: where each account lives — `{ [address, lower case]: chain ids }`,
 * written only by the wallet page once it has read that account's holdings
 * (`setExtAccountChains`); where a NEW site starts after the network last used
 * (`network_space::site_start_chain_for`). Never part of the catalog.
 */
export const ACCOUNT_CHAINS_KEY = 'vela.ext.accountChains';
/**
 * The person's own sites while the wallet is in the parallel space: every
 * `vela.perm.*` and `vela.chain.*` entry as it stood on the way in, kept in one
 * record so no reader of those prefixes can take a site set aside for a
 * connected one (`space-sites.ts`).
 */
export const SPACE_SITES_KEY = 'vela.parallelSpace.realSitesBackup';
