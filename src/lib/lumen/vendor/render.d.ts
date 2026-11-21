// Types for the vendored render.js (ours, not upstream's): only what elume uses.
import type { Layout } from './transfer.js';
export class Renderer {
	constructor(layout: Layout, mode: number, s: number, quiet?: number);
	readonly width: number;
	readonly height: number;
	draw(cells: Uint8Array, out: Uint32Array): void;
}
