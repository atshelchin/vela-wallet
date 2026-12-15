/**
 * The Lumen Code receiving pipeline, without the camera: an RGBA frame in,
 * progress and (once) the received bytes out. The scanner and the transfer
 * state machine are the reference ones (vendor/, see VENDORED.md); this file
 * only sets the receiver's limits for a signing request and reports progress.
 * It runs in the scan worker, and as is in the unit tests.
 */
import { Scanner } from './vendor/scan.js';
import { Receiver } from './vendor/transfer.js';
import { MAX_REQUEST_BYTES } from './validate.ts';

export interface Frame {
	width: number;
	height: number;
	data: Uint8ClampedArray | Uint8Array;
}

export interface LumenProgress {
	/** 'idle': no code seen yet; then the reference receiver's states. */
	state: 'idle' | 'collecting' | 'receiving' | 'refused' | 'complete';
	/** Symbols received and needed (fountain symbols, i.e. packets of data). */
	received: number;
	needed: number | null;
	/** File size the sender announced, once its descriptor arrived. */
	size: number | null;
	/** Whether this frame held a readable code. */
	seen: boolean;
	/** Packets this frame added. */
	added: number;
}

export type LumenStep =
	| { kind: 'progress'; progress: LumenProgress }
	| { kind: 'done'; progress: LumenProgress; bytes: Uint8Array; name: string }
	/** The file failed its check (size or CRC); the transfer restarts by itself. */
	| { kind: 'checksum'; progress: LumenProgress };

export class LumenReceiver {
	#scanner = new Scanner();
	#rx = new Receiver({ maxSize: MAX_REQUEST_BYTES, maxKept: 4096, maxTransfers: 2 });
	#seenAny = false;
	#done = false;

	/** Scans one frame and gives its packets to the transfer. */
	async push(frame: Frame): Promise<LumenStep> {
		const res = this.#scanner.scan({ width: frame.width, height: frame.height, data: frame.data });
		let added = 0;
		if (res.ok) {
			this.#seenAny = true;
			for (const cw of res.codewords) {
				if (!cw.ok || !cw.bytes) continue;
				const action = await this.#rx.push(cw.bytes);
				if (action === 'add' || action === 'accept' || action === 'keep') added++;
			}
		}
		const progress = this.#progress(!!res.ok, added);
		if (this.#done || progress.state === 'refused') return { kind: 'progress', progress };
		const out = await this.#rx.tryFinish();
		if (out && out.bytes) {
			this.#done = true;
			return {
				kind: 'done',
				progress: {
					...progress,
					state: 'complete',
					received: progress.needed ?? progress.received
				},
				bytes: out.bytes,
				name: typeof out.name === 'string' ? out.name : ''
			};
		}
		if (out && out.error) return { kind: 'checksum', progress };
		return { kind: 'progress', progress };
	}

	#progress(seen: boolean, added: number): LumenProgress {
		const p = this.#rx.progress();
		if (!p) {
			return {
				state: 'idle',
				received: 0,
				needed: null,
				size: null,
				seen: seen || this.#seenAny,
				added
			};
		}
		return {
			state: p.state,
			received: p.received,
			needed: p.needed,
			size: p.size,
			seen,
			added
		};
	}
}

/** 0–100, or null while the size is not known yet. */
export function percentOf(p: LumenProgress): number | null {
	if (p.state === 'complete') return 100;
	if (!p.needed) return null;
	// A fountain code needs about `needed` symbols, sometimes a few more.
	return Math.min(99, Math.floor((100 * p.received) / p.needed));
}
