// This app's rules. They work for any product without editing: they look only at the kind of item a user has
// (a tier and its level, or any lifetime item), never at item keys. The items themselves (keys, names, prices)
// are read at runtime from GET /v1/products/<handle>/<key>, so nothing here invents or hard-codes them.
export const premiumLevel = 2; // the premium feature: an active tier of level 2 or higher, or any lifetime item
export const actionCost = 1n; // each action: this cycle's allowance first, then purchased credits

/** Optional monthly quota: actions per 30-day cycle for a tier of this level (10 at level 1, 100 at level 2…). */
export const allowanceFor = (level) => (level > 0 ? 10n ** BigInt(level) : 0n);

// What the user may do now, from GET /v1/access and the rules above.
export function entitlements(access, now = Math.floor(Date.now() / 1000)) {
	const m = access.membership;
	const member = m?.active && m.end > now ? m : null;
	const cycle = member?.cycle && member.cycle.end > now ? member.cycle : null;
	const ownsLifetime = access.lifetime.length > 0;
	return {
		paid: Boolean(member) || ownsLifetime, // the whole-site paywall: any active tier or any lifetime item
		tier: member?.tier ?? null,
		level: member?.level ?? 0,
		end: member?.end ?? null,
		cycle: cycle?.id ?? null, // allowance is granted once per cycle id; an upgrade starts a new one
		allowance: cycle ? allowanceFor(member.level) : 0n,
		premium: (member?.level ?? 0) >= premiumLevel || ownsLifetime,
		lifetime: access.lifetime
	};
}

const SITES = {
	production: 'https://sub3.dev',
	sandbox: 'https://sub3.dev/sandbox',
	local: 'http://localhost:5317'
};
const APIS = {
	production: 'https://sub3.dev',
	sandbox: 'https://sub3.dev/sandbox',
	local: 'http://127.0.0.1:8317'
};

export function configuration(env = process.env) {
	const environment = env.SUB3_ENVIRONMENT ?? 'sandbox';
	if (!SITES[environment]) throw new Error('SUB3_ENVIRONMENT must be production, sandbox or local');
	const product = env.SUB3_PRODUCT ?? '';
	if (!/^[a-z0-9-]{3,32}\/[a-z0-9-]{1,32}$/.test(product))
		throw new Error('Set SUB3_PRODUCT to your product, e.g. acme/app');
	const port = Number(env.PORT ?? 3317);
	const config = {
		environment,
		product,
		port,
		origin: env.APP_ORIGIN ?? `http://localhost:${port}`, // the JWT audience: this site's exact origin
		site: env.SUB3_SITE ?? SITES[environment], // the JWT issuer and the hosted pages
		api: env.SUB3_API ?? APIS[environment],
		database: env.DATABASE ?? `./${environment}-${product.replace('/', '-')}.sqlite`
	};
	// Your origin is exact (scheme, host, port); sub3's base URLs may have a path (https://sub3.dev/sandbox).
	for (const url of [config.origin, config.site, config.api]) {
		const parsed = new URL(url);
		const exact = url === config.origin ? parsed.origin : parsed.origin + parsed.pathname.replace(/\/$/, '');
		if (exact !== url) throw new Error(`${url}: no trailing slash, query or fragment; APP_ORIGIN has no path`);
		if (parsed.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(parsed.hostname))
			throw new Error(`${url}: use HTTPS outside localhost`);
	}
	return config;
}
