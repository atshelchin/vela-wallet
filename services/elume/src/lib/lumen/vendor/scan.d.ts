// Types for the vendored scan.js (ours, not upstream's): only what elume uses.
export interface ScanImage {
	width: number;
	height: number;
	data: Uint8ClampedArray | Uint8Array;
}
export interface ScanCodeword {
	index: number;
	ok: boolean;
	bytes: Uint8Array | null;
	corrected: number;
	skipped?: boolean;
}
export interface ScanResult {
	ok: boolean;
	reason?: string;
	codewords: ScanCodeword[];
	headerReused?: boolean;
	stats?: { cellPx: number; corners: number[][]; cwOk: number; cwTotal: number; cwCount: number };
}
export class Scanner {
	scan(img: ScanImage, opts?: { skip?: Record<string, number[]> }): ScanResult;
}
