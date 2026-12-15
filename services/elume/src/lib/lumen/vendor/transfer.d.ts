// Types for the vendored transfer.js (ours, not upstream's): only what elume uses.
export interface Prepared {
	payload: Uint8Array;
	meta: { name: string; fileSize: number; crc: number; flags: number; payloadLength: number };
}
export interface Layout {
	X: number;
	Y: number;
}
export function preparePayload(fileBytes: Uint8Array, name: string): Promise<Prepared>;
export class Sender {
	constructor(prepared: Prepared, options?: { mode?: number; ecc?: number; X?: number; Y?: number; tid?: number });
	readonly K: number;
	readonly T: number;
	perFrame: number;
	nextFrame(): { cells: Uint8Array; layout: Layout; seq: number };
}
export interface ReceiverProgress {
	tid: number;
	T: number;
	state: 'collecting' | 'receiving' | 'refused' | 'complete';
	name: string | null;
	size: number | null;
	payloadLength: number | null;
	received: number;
	needed: number | null;
	blocks: number | null;
	done: boolean;
}
export class Receiver {
	constructor(limits?: { maxSize?: number; maxKept?: number; maxTransfers?: number });
	push(bytes: Uint8Array): Promise<'discard' | 'keep' | 'add' | 'accept' | 'refuse'>;
	progress(): ReceiverProgress | null;
	tryFinish(): Promise<
		{ name: string; bytes: Uint8Array; error?: undefined } | { error: 'checksum'; name: string; bytes?: undefined } | null
	>;
}
