import { keccak256, stringToHex } from 'viem';

// Edit these business rules to match your product. No private key or sub3 API key is needed.
export const plans = {
	basic: { allowance: '10' },
	pro: { allowance: '100' }
};
export const creditPacks = ['credits-200'];
export const actionCost = '1';

export const planId = (key) =>
	/^0x[0-9a-fA-F]{64}$/.test(key) ? key.toLowerCase() : keccak256(stringToHex(key));
export function configuration(env = process.env) {
	const environment = env.SUB3_ENVIRONMENT ?? 'sandbox';
	if (!['production', 'sandbox', 'local'].includes(environment))
		throw new Error('Invalid SUB3_ENVIRONMENT');
	const mode = env.DEMO_MODE ?? 'hybrid';
	if (!['login', 'subscription', 'lifetime', 'credits', 'hybrid'].includes(mode))
		throw new Error('Invalid DEMO_MODE');
	const product = (env.SUB3_PRODUCT ?? '').toLowerCase();
	if (mode !== 'login' && !/^0x[0-9a-f]{64}$/.test(product))
		throw new Error('Set SUB3_PRODUCT to your real product ID');
	const port = Number(env.PORT ?? 3000);
	const origin = env.APP_ORIGIN ?? `http://localhost:${port}`;
	const sandbox = environment === 'sandbox';
	const site =
		env.SUB3_SITE ?? (sandbox ? 'https://sub3-testnet.atshelchin.workers.dev' : 'https://sub3.dev');
	const api =
		env.SUB3_API ??
		(sandbox ? 'https://sub3-api-testnet.atshelchin.workers.dev' : 'https://api.sub3.dev');
	const chain = environment === 'local' ? Number(env.SUB3_CHAIN_ID) : sandbox ? 5042002 : 5042;
	if (!Number.isSafeInteger(chain) || chain <= 0)
		throw new Error('Local development needs SUB3_CHAIN_ID');
	for (const url of [origin, site, api]) {
		const parsed = new URL(url);
		if (parsed.origin !== url || !['http:', 'https:'].includes(parsed.protocol))
			throw new Error('URLs must be HTTP origins without trailing slashes');
		if (
			parsed.protocol === 'http:' &&
			!['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname)
		)
			throw new Error('Use HTTPS outside localhost');
	}
	return {
		environment,
		mode,
		product,
		port,
		origin,
		site,
		api,
		chain: `eip155:${chain}`,
		database: env.DATABASE ?? `./${environment}-${mode}-${product.slice(2, 12)}.sqlite`,
		metered: ['credits', 'hybrid'].includes(mode),
		subscriptions: ['subscription', 'hybrid'].includes(mode),
		credits: ['credits', 'hybrid'].includes(mode),
		planAllowances: Object.fromEntries(
			Object.entries(plans).map(([key, p]) => [planId(key), p.allowance])
		),
		packs: creditPacks.map(planId),
		lifetime: planId(env.SUB3_LIFETIME_PLAN ?? 'lifetime'),
		cost: actionCost
	};
}
