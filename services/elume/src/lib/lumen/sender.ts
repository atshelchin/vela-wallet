/**
 * Showing a request as a Lumen Code: the reference sender and renderer
 * (vendor/, see VENDORED.md), set for a short text on a phone or laptop
 * screen. The page draws `frameOf(…)` into a canvas about 12 times a second.
 */
import { Renderer } from './vendor/render.js';
import { preparePayload, Sender, type Prepared } from './vendor/transfer.js';

/** The name sent with a request; the receiver only displays it. */
export const REQUEST_NAME = 'request.json';

export function prepareRequest(text: string): Promise<Prepared> {
	return preparePayload(new TextEncoder().encode(text), REQUEST_NAME);
}

/** C4 colours, 16% error correction: the guide's recommended defaults (§3.6). */
export function senderFor(prepared: Prepared, cells: { X: number; Y: number }): Sender {
	return new Sender(prepared, { mode: 1, ecc: 1, X: cells.X, Y: cells.Y });
}

/**
 * A grid that fills `px` device pixels at `cellPx` per cell (2 cells of
 * quiet zone each side), within the protocol's 40…511 cells per side.
 */
export function gridFor(pxWide: number, pxHigh: number, cellPx: number): { X: number; Y: number } {
	const fit = (px: number) => Math.max(40, Math.min(160, Math.floor(px / cellPx) - 4));
	return { X: fit(pxWide), Y: fit(pxHigh) };
}

const renderers = new WeakMap<Sender, Renderer>();

/** The sender's next frame as RGBA pixels, `cellPx` device pixels per cell. */
export function frameOf(
	tx: Sender,
	cellPx: number
): { width: number; height: number; data: Uint8ClampedArray } {
	const { cells, layout } = tx.nextFrame();
	let r = renderers.get(tx);
	if (!r) {
		r = new Renderer(layout, 1, cellPx, 2);
		renderers.set(tx, r);
	}
	const px = new Uint32Array(r.width * r.height);
	r.draw(cells, px);
	return { width: r.width, height: r.height, data: new Uint8ClampedArray(px.buffer) };
}
