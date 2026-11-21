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
