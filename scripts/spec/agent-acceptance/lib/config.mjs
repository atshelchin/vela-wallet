// The harness's fixed layout: ports, origins, the SignThis release it serves, where it keeps state.

import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HERE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = resolve(HERE, '../../..');

/** Everything the harness writes: logs, pids, the built release, the person's passkeys. */
export const STATE = process.env.VELA_AGENT_ACCEPTANCE_DIR ?? join(homedir(), '.vela-test', 'agent-acceptance');

export const PORTS = {
	ethereum: 18545,
	base: 18546,
	directory: 18547,
	relay: 14599,
	official: 18801,
	own: 18802,
	modified: 18803,
	redis: 16391,
	iggy: 15191
};

export const CHAINS = {
	ethereum: { chainId: 1, port: PORTS.ethereum, name: 'Ethereum (fork)', symbol: 'ETH' },
	base: { chainId: 8453, port: PORTS.base, name: 'Base (fork)', symbol: 'ETH' }
};

export const rpcUrl = (chain) => `http://127.0.0.1:${CHAINS[chain].port}`;
export const RELAY_URL = `http://127.0.0.1:${PORTS.relay}`;

/**
 * The three SignThis origins. All on the host `localhost`, so every passkey made on them belongs to
 * the rpId `localhost` (SIGNTHIS-PROTOCOL-001 §4.1: a loopback `http` origin is an endpoint, and
 * its host is the rpId it serves). They differ by port, so each is its own origin: an answer made
 * on one is not an answer of another (§4.3 rule 5).
 */
export const ORIGINS = {
	official: `http://localhost:${PORTS.official}`,
	own: `http://localhost:${PORTS.own}`,
	modified: `http://localhost:${PORTS.modified}`
};
export const RP_ID = 'localhost';

/** USD Coin, Circle's FiatTokenV2_2 on both chains (balances: mapping at storage slot 9). */
export const USDC = {
	1: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
	8453: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'
};
export const USDC_BALANCE_SLOT = 9n;

const PARAMETERS = JSON.parse(readFileSync(join(ROOT, 'docs/spec/VELA-ACCOUNT-001/parameters.json'), 'utf8'));

/** The SignThis versions the specification pins (VELA-ACCOUNT-001 A.8; parameters.json). */
export const PINNED = PARAMETERS.services.signThisWebVersions.map((h) => h.replace(/^0x/, '').toLowerCase());

/** The release the harness serves: the one Vela opens (A.8), rebuilt from its source commit. */
const RELEASES = JSON.parse(readFileSync(join(ROOT, 'services/signthis/releases.json'), 'utf8')).releases;
export const RELEASE = RELEASES.find((r) => r.H === PINNED[0]);
if (!RELEASE) throw new Error(`no release ${PINNED[0]} in services/signthis/releases.json`);

export const PARAMS = PARAMETERS;
export const CHAIN_RPCS = JSON.parse(readFileSync(join(ROOT, 'scripts/chain-rpcs.json'), 'utf8'));
