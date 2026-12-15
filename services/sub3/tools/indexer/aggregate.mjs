// Pure aggregation of decoded Sub3Checkout events; index.mjs fetches them. Kept free of I/O so it can be tested.

export const KINDS = ['registration', 'tier', 'lifetime', 'pack'];

const empty = () => ({ revenue: 0n, fees: 0n, payments: 0, customers: new Set() });

function add(stats, amount, fee, customer) {
	stats.revenue += amount;
	stats.fees += fee;
	stats.payments += 1;
	stats.customers.add(customer.toLowerCase());
}

const day = (timestamp) => new Date(Number(timestamp) * 1000).toISOString().slice(0, 10);

/**
 * @param {Array<{eventName: string, args: Record<string, any>, timestamp?: bigint|number}>} events in chain order
 * @returns the same totals the contract keeps (`globalStats`, `merchantStats`, `productStats`, `itemStats`), plus
 *          registration income, per-day series and readable names
 */
export function aggregate(events) {
	const merchants = new Map(); // merchantId -> { handle, owner, stats, products: Set }
	const products = new Map(); // productId -> { merchantId, key, stats, items: Map<itemId, stats> }
	const days = new Map(); // yyyy-mm-dd -> { revenue, fees, payments, registrations }
	const global = empty();
	let registrationFees = 0n;

	const today = (e) => {
		const key = e.timestamp === undefined ? 'unknown' : day(e.timestamp);
		if (!days.has(key)) days.set(key, { revenue: 0n, fees: 0n, payments: 0, registrations: 0 });
		return days.get(key);
	};

	for (const e of events) {
		const a = e.args;
		if (e.eventName === 'MerchantRegistered') {
			merchants.set(a.merchantId, { handle: a.handle, owner: a.owner, stats: empty(), products: new Set() });
		} else if (e.eventName === 'MerchantTransferred') {
			const m = merchants.get(a.merchantId);
			if (m) m.owner = a.newOwner;
		} else if (e.eventName === 'ProductCreated') {
			products.set(a.productId, { merchantId: a.merchantId, key: a.key, stats: empty(), items: new Map() });
			merchants.get(a.merchantId)?.products.add(a.productId);
		} else if (e.eventName === 'Paid') {
			const kind = KINDS[Number(a.kind)];
			const d = today(e);
			if (kind === 'registration') {
				registrationFees += a.fee;
				d.registrations += 1;
				continue;
			}
			add(global, a.amount, a.fee, a.beneficiary);
			const m = merchants.get(a.merchantId);
			if (m) add(m.stats, a.amount, a.fee, a.beneficiary);
			const p = products.get(a.productId);
			if (p) {
				add(p.stats, a.amount, a.fee, a.beneficiary);
				if (!p.items.has(a.itemId)) p.items.set(a.itemId, empty());
				add(p.items.get(a.itemId), a.amount, a.fee, a.beneficiary);
			}
			d.revenue += a.amount;
			d.fees += a.fee;
			d.payments += 1;
		}
	}

	const flat = (s) => ({ revenue: s.revenue, fees: s.fees, payments: s.payments, customers: s.customers.size });
	return {
		merchants: merchants.size,
		products: products.size,
		registrationFees,
		totals: flat(global),
		byMerchant: Object.fromEntries(
			[...merchants].map(([id, m]) => [
				m.handle,
				{ merchantId: id, owner: m.owner, products: m.products.size, ...flat(m.stats) }
			])
		),
		byProduct: Object.fromEntries(
			[...products].map(([id, p]) => [
				`${merchants.get(p.merchantId)?.handle ?? p.merchantId}/${p.key}`,
				{
					productId: id,
					...flat(p.stats),
					items: Object.fromEntries([...p.items].map(([itemId, s]) => [itemId, flat(s)]))
				}
			])
		),
		byDay: Object.fromEntries([...days].sort(([a], [b]) => (a < b ? -1 : 1)))
	};
}

/** Differences between event-derived totals and the contract's counters (`globalStats`), empty when they agree. */
export function reconcile(report, onChain) {
	const problems = [];
	const check = (name, fromEvents, fromChain) => {
		if (BigInt(fromEvents) !== BigInt(fromChain)) problems.push(`${name}: events ${fromEvents}, chain ${fromChain}`);
	};
	check('merchants', report.merchants, onChain.merchants);
	check('products', report.products, onChain.products);
	check('revenue', report.totals.revenue, onChain.totals.revenue);
	check('fees', report.totals.fees, onChain.totals.fees);
	check('payments', report.totals.payments, onChain.totals.payments);
	check('customers', report.totals.customers, onChain.totals.customers);
	return problems;
}
