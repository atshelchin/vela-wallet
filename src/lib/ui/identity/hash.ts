/**
 * Deterministic pictures from an address, computed here (no network): an
 * identicon for any address, a coloured disc for a token. They help tell
 * addresses apart at a glance and make a look-alike (same first and last
 * digits) look different; they say nothing about who is behind it.
 */

/** FNV-1a over the text, 32 bits, with a seed for more independent bits. */
export function fnv(text: string, seed = 0x811c9dc5): number {
	let h = seed >>> 0;
	for (let i = 0; i < text.length; i++) {
		h ^= text.charCodeAt(i);
		h = Math.imul(h, 0x01000193) >>> 0;
	}
	return h >>> 0;
}

export interface Identicon {
	/** 5×5 cells, mirrored left to right; true = filled. */
	cells: boolean[];
	hue: number;
	/** A second hue for the background tint. */
	hue2: number;
}

export function identiconOf(address: string): Identicon {
	const key = address.toLowerCase();
	const a = fnv(key);
	const b = fnv(key, 0x9747b28c);
	const cells: boolean[] = [];
	for (let row = 0; row < 5; row++) {
		// Three bits a row, mirrored: 15 bits of `a`.
		const half = [0, 1, 2].map((col) => ((a >>> (row * 3 + col)) & 1) === 1);
		cells.push(half[0], half[1], half[2], half[1], half[0]);
	}
	return { cells, hue: b % 360, hue2: (b >>> 9) % 360 };
}

/** A token's disc colour, from its address. */
export const discHue = (address: string) => fnv(address.toLowerCase(), 0x2f6b1d3) % 360;
