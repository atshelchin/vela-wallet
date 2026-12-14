// Where the sub3 API and relay live: under the site itself (https://sub3.dev, the sandbox at https://sub3.dev/sandbox),
// which one Worker serves. Override for local development with PUBLIC_SUB3_API (e.g. http://127.0.0.1:8317).

// Local Vite development uses the local API by default; production builds stay on mainnet.
const configuredEnvironment =
	import.meta.env.PUBLIC_SUB3_ENVIRONMENT ?? (import.meta.env.DEV ? 'local' : 'production');
if (!['production', 'sandbox', 'local'].includes(configuredEnvironment)) {
	throw new Error('PUBLIC_SUB3_ENVIRONMENT must be production, sandbox or local.');
}
export const ENVIRONMENT: 'production' | 'sandbox' | 'local' = configuredEnvironment as
	'production' | 'sandbox' | 'local';
export const LOCAL = ENVIRONMENT === 'local';
/** Local development runs on Arc Testnet (with its own contract) or, for automated tests, on an isolated Anvil chain
 *  (`npm run dev -- --anvil`); only Anvil has the unlocked local test wallet. */
export const LOCAL_ANVIL = LOCAL && import.meta.env.PUBLIC_SUB3_LOCAL_CHAIN === 'anvil';
export const SANDBOX = ENVIRONMENT === 'sandbox';
export const API: string =
	(import.meta.env.PUBLIC_SUB3_API as string | undefined) ??
	(import.meta.env.DEV || LOCAL
		? 'http://127.0.0.1:8317'
		: SANDBOX
			? 'https://sub3.dev/sandbox'
			: 'https://sub3.dev');

/** The PeerConnect relay, mounted under the API's /relay. */
export const RELAY: string = `${API.replace(/^http/, 'ws')}/relay`;

export const SITE_NAME = 'sub3';

/** This deployment's site (PUBLIC_SUB3_SITE): https://sub3.dev, https://sub3.dev/sandbox, or a test deployment. Its
 *  path is the build's base (vite.config.ts). */
export const SITE: string =
	(import.meta.env.PUBLIC_SUB3_SITE as string | undefined) ??
	(import.meta.env.DEV || LOCAL
		? 'http://localhost:5317'
		: SANDBOX
			? 'https://sub3.dev/sandbox'
			: 'https://sub3.dev');

/** The Vela web wallet (Vela Connect, the "Vela" wallet option): https://wallet.getvela.app, or a local Vela in
 *  development (PUBLIC_VELA_WALLET, default http://localhost:5173 — Vela's own `bun run dev`). */
export const VELA_WALLET: string =
	(import.meta.env.PUBLIC_VELA_WALLET as string | undefined) ??
	(import.meta.env.DEV || LOCAL ? 'http://localhost:5173' : 'https://wallet.getvela.app');
