/**
 * Address icons: the Nimiq identicon, as the owner's wallet (vela-wallet)
 * draws it but framed round (the wallet shows the hexagon) — `identicons-esm@1.0.1` (MIT, vendored in
 * `src/lib/vendor/identicons-esm/`), seeded with the address lowercased: one address, one icon,
 * however its letters are cased (a checksummed and a lowercase copy draw the same).
 * Loaded lazily (about 100 KB of shapes), so the first paint is not slowed;
 * each address is drawn once and cached by its lowercased form.
 */
type Core = typeof import('#lib/vendor/identicons-esm/core.js');

let core: Promise<Core> | null = null;
const cache = new Map<string, string>();
const backgrounds = new Map<string, string>();

/** The library, loaded on first use. */
export const loadIdenticons = (): Promise<Core> =>
	(core ??= import('#lib/vendor/identicons-esm/core.js'));

/** The identicon's SVG for an address, once loaded (synchronously when already drawn). */
export function cachedIdenticon(address: string): string | null {
	return cache.get(address.toLowerCase()) ?? null;
}

export async function identiconSvg(address: string): Promise<string> {
	const key = address.toLowerCase();
	const hit = cache.get(key);
	if (hit) return hit;
	const { a: createIdenticon, u: params } = await loadIdenticons();
	// An Ethereum address is not a Nimiq one: drawn from its lowercased form, never "validated".
	const drawn = createIdenticon(key, { shouldValidateAddress: false, format: 'svg' }) as string;
	// Round, not hexagonal: the library's hexagon clip becomes a circle of the full size (its
	// background square fills it; the figure is centred and nothing of it is lost), under an
	// id of its own, since many identicons share one page.
	const id = `nq-${key.replace(/[^0-9a-z]/g, '').slice(0, 24)}`;
	const svg = drawn
		.replace(
			/<clipPath id="a">[\s\S]*?<\/clipPath>/,
			`<clipPath id="${id}"><circle cx="80" cy="80" r="80"/></clipPath>`
		)
		.replace(/url\(#a\)/g, `url(#${id})`);
	backgrounds.set(key, params(key).colors.background);
	cache.set(key, svg);
	return svg;
}

/** The identicon's own background colour (it fills the round frame), once drawn. */
export const identiconBackground = (address: string): string | null =>
	backgrounds.get(address.toLowerCase()) ?? null;
