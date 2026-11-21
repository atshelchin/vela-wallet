/**
 * Keccak-256 (the Ethereum hash, not SHA3-256's padding), for EIP-55
 * checksums in the browser (a copy of src/lib/server/ai/source/keccak.ts,
 * which the browser may not import). Small inputs only: a
 * BigInt sponge, written for clarity rather than speed.
 */
const MASK = (1n << 64n) - 1n;
const ROUND: bigint[] = [];
{
	// The round constants, from the LFSR of FIPS 202 §3.2.5.
	let r = 1;
	for (let i = 0; i < 24; i++) {
		let c = 0n;
		for (let j = 0; j < 7; j++) {
			r = ((r << 1) ^ (((r >> 7) & 1) * 0x71)) & 0xff;
			if (r & 2) c |= 1n << ((1n << BigInt(j)) - 1n);
		}
		ROUND.push(c);
	}
}
const ROT = [
	0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14
];
const rotl = (x: bigint, n: number) =>
	n === 0 ? x : ((x << BigInt(n)) | (x >> BigInt(64 - n))) & MASK;

function permute(s: bigint[]): void {
	for (let round = 0; round < 24; round++) {
		const c = [0, 1, 2, 3, 4].map((x) => s[x] ^ s[x + 5] ^ s[x + 10] ^ s[x + 15] ^ s[x + 20]);
		for (let x = 0; x < 5; x++) {
			const d = c[(x + 4) % 5] ^ rotl(c[(x + 1) % 5], 1);
			for (let y = 0; y < 25; y += 5) s[y + x] ^= d;
		}
		const b = new Array<bigint>(25);
		for (let x = 0; x < 5; x++) {
			for (let y = 0; y < 5; y++) {
				b[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(s[x + 5 * y], ROT[x + 5 * y]);
			}
		}
		for (let x = 0; x < 5; x++) {
			for (let y = 0; y < 25; y += 5) {
				s[y + x] = b[y + x] ^ (~b[y + ((x + 1) % 5)] & MASK & b[y + ((x + 2) % 5)]);
			}
		}
		s[0] ^= ROUND[round];
	}
}

/** keccak256 of `input` (UTF-8 for a string), as 64 hex digits. */
export function keccak256(input: string | Uint8Array): string {
	const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
	const rate = 136;
	const padded = new Uint8Array(Math.ceil((bytes.length + 1) / rate) * rate);
	padded.set(bytes);
	padded[bytes.length] ^= 0x01;
	padded[padded.length - 1] ^= 0x80;
	const s = new Array<bigint>(25).fill(0n);
	for (let off = 0; off < padded.length; off += rate) {
		for (let i = 0; i < rate / 8; i++) {
			let lane = 0n;
			for (let k = 7; k >= 0; k--) lane = (lane << 8n) | BigInt(padded[off + i * 8 + k]);
			s[i] ^= lane;
		}
		permute(s);
	}
	let out = '';
	for (let i = 0; i < 4; i++) {
		for (let k = 0; k < 8; k++)
			out += Number((s[i] >> BigInt(8 * k)) & 0xffn)
				.toString(16)
				.padStart(2, '0');
	}
	return out;
}

/** The 4-byte selector of a canonical signature ("NothingToClaim()"), as 0x + 8 hex digits. */
export const selectorOf = (signature: string) => `0x${keccak256(signature).slice(0, 8)}`;

/** An address in EIP-55 mixed case (the form the data service files tokens under). */
export function checksum(address: string): string | null {
	if (!/^0x[0-9a-fA-F]{40}$/.test(address)) return null;
	const lower = address.slice(2).toLowerCase();
	const h = keccak256(lower);
	let out = '0x';
	for (let i = 0; i < 40; i++) out += parseInt(h[i], 16) >= 8 ? lower[i].toUpperCase() : lower[i];
	return out;
}
