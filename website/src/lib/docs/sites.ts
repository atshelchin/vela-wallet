// The two public sub3 networks, for links that must point at a specific one whatever this deployment is. Each is
// one base URL for its hosted pages and its API (the same Worker serves both, docs/INTERFACES.md §8).
export const PRODUCTION_SITE = 'https://sub3.dev';
/** The sandbox: Arc Testnet with free test USDC (deployments/5042002.json). */
export const SANDBOX_SITE = 'https://sub3.dev/sandbox';
/** A real app built on sub3 (examples/cloudflare), on the sandbox: anyone can try it with test USDC. It also runs on
 *  Arc Mainnet, at https://demo.sub3.dev/. */
export const DEMO_SITE = 'https://demo.sub3.dev/sandbox/';
