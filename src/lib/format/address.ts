const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const NONZERO = /[1-9a-fA-F]/;

/**
 * An address with its first `head` and last `tail` hex digits. A window of
 * zeros only is widened until it holds a non-zero digit, so a vanity address
 * (0x00008C…e90000) never reads as the zero address; the zero address itself
 * stays "0x0000…0000". When the windows would meet, the whole address.
 */
export function shortened(address: string, head: number, tail: number): string {
	if (!ADDRESS.test(address)) return address;
	const hex = address.slice(2);
	if (!NONZERO.test(hex)) return `0x${hex.slice(0, head)}…${hex.slice(-tail)}`;
	let h = head;
	while (!NONZERO.test(hex.slice(0, h))) h++;
	let t = tail;
	while (!NONZERO.test(hex.slice(-t))) t++;
	if (h + t >= hex.length - 1) return address;
	return `0x${hex.slice(0, h)}…${hex.slice(-t)}`;
}

/** "0x000000…0A11cE": the first and last six hex digits (shared by the interface and the server). */
export const shortAddress = (address: string) => shortened(address, 6, 6);

/** "0x9Eb5…8881": the headline's short form, four and four. */
export const short4 = (address: string) => shortened(address, 4, 4);

/**
 * Short forms for every address on one page, keyed by the full address (lowercase): 4+4, except
 * that two different addresses sharing a short form (address poisoning: same first and last
 * digits) are both widened until they differ, and marked "≠", so they never read the same.
 */
export function distinctShorts(addresses: Iterable<string>): Map<string, string> {
	const original = new Map<string, string>();
	for (const a of addresses)
		if (ADDRESS.test(a) && !original.has(a.toLowerCase())) original.set(a.toLowerCase(), a);
	const out = new Map<string, string>();
	const group = (keys: string[], width: number) => {
		const by = new Map<string, string[]>();
		for (const k of keys) {
			const s = shortened(original.get(k)!, width, width).toLowerCase();
			by.set(s, [...(by.get(s) ?? []), k]);
		}
		return by;
	};
	for (const [, keys] of group([...original.keys()], 4)) {
		if (keys.length === 1) {
			out.set(keys[0], short4(original.get(keys[0])!));
			continue;
		}
		// Widen this group until each of its addresses reads differently.
		let width = 5;
		while (width < 20 && [...group(keys, width).values()].some((g) => g.length > 1)) width++;
		for (const k of keys) out.set(k, `${shortened(original.get(k)!, width, width)}≠`);
	}
	return out;
}

/**
 * The card's short form of each address its answers name (`what`, `now`, `later`, the calls of a
 * batch, as the core's overview gives them): `distinctShorts` over exactly those addresses, so
 * that two lookalike addresses are widened and marked on the card and wherever it is said again.
 * The one form an address takes beside the card: the card itself (ui/result/overview.ts), the AI
 * sentence's facts and card words (explain/plain-facts.ts, server/ai/brief.ts) and so its checks.
 * Any other address: four and four.
 */
export function cardShortsOf(overview: unknown): (address: string) => string {
	const o = (overview ?? {}) as Record<string, unknown>;
	const all: string[] = [];
	JSON.stringify([o.what, o.now, o.later, o.calls ?? null], (_, v) => {
		if (typeof v === 'string' && ADDRESS.test(v)) all.push(v);
		return typeof v === 'bigint' ? String(v) : v;
	});
	const shorts = distinctShorts(all);
	return (address: string) =>
		ADDRESS.test(address) ? (shorts.get(address.toLowerCase()) ?? short4(address)) : address;
}

/**
 * `text` with every short address written in another form of one of `addresses` (the same first
 * and last digits: "0x8c7934…89b9A9", "0x8c79...b9A9") put in the form `shortOf` gives it: the
 * card's (`cardShortsOf`). A short form that fits none, or two, of them is left as it is (the
 * checks refuse a short form that names no account of the card).
 */
export function recastShorts(
	text: string,
	addresses: Iterable<string>,
	shortOf: (address: string) => string
): string {
	// One entry per address, whatever its case (a report writes some checksummed, some not).
	const byKey = new Map<string, string>();
	for (const a of addresses) {
		if (!ADDRESS.test(a)) continue;
		const known = byKey.get(a.toLowerCase());
		// The checksummed spelling, where the report has one.
		if (!known || known === known.toLowerCase()) byKey.set(a.toLowerCase(), a);
	}
	const fulls = [...byKey.values()];
	return text.replace(/0x([0-9a-fA-F]{4,})(?:…|\.\.\.)([0-9a-fA-F]{4,})(≠?)/g, (whole, h, t) => {
		const [head, tail] = [String(h).toLowerCase(), String(t).toLowerCase()];
		// Zeros only at either end read as the zero address: never taken for another one.
		if (/^0+$/.test(head) || /^0+$/.test(tail)) return whole;
		const fits = fulls.filter((a) => {
			const hex = a.slice(2).toLowerCase();
			return hex.startsWith(head) && hex.endsWith(tail) && head.length + tail.length < 40;
		});
		return fits.length === 1 ? shortOf(fits[0]) : whole;
	});
}

/** Every full address written anywhere in `value` (a report, a view), each once. */
export function addressesIn(value: unknown): string[] {
	const all = new Set<string>();
	JSON.stringify(value ?? null, (_, v) => {
		if (typeof v === 'string' && ADDRESS.test(v)) all.add(v);
		return typeof v === 'bigint' ? String(v) : v;
	});
	return [...all];
}
