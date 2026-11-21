// The receiver without a camera: frames made by the reference sender and
// renderer, put on a "screen" the way a camera would see it (on a grey
// background, scaled, off-centre), scanned and reassembled by the same
// pipeline the scan page runs in its worker.
import { describe, expect, it } from 'vitest';
import { LumenReceiver, percentOf, type Frame, type LumenStep } from './receiver.ts';
import { frameOf, prepareRequest } from './sender.ts';
import { readReceived } from './validate.ts';
import { Renderer } from './vendor/render.js';
import { Sender } from './vendor/transfer.js';

const REQUEST = JSON.stringify(
	{
		method: 'eth_sendTransaction',
		params: [
			{
				from: '0x45470961fb25789654fcfc391baf77019051ef78',
				to: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
				value: '0x0',
				data: '0x095ea7b30000000000000000000000009eb5f8e83359bb5013f3d8eee60bdce5654e8881ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff',
				chainId: '0x1'
			}
		]
	},
	null,
	2
);

/** The rendered code, scaled by `k` and placed at (ox, oy) on a grey frame. */
function onScreen(
	pixels: Uint32Array,
	w: number,
	h: number,
	k: number,
	ox: number,
	oy: number
): Frame {
	const W = w * k + 2 * ox;
	const H = h * k + 2 * oy;
	const out = new Uint32Array(W * H).fill(0xff808080);
	for (let y = 0; y < h * k; y++) {
		for (let x = 0; x < w * k; x++)
			out[(y + oy) * W + x + ox] = pixels[((y / k) | 0) * w + ((x / k) | 0)];
	}
	return { width: W, height: H, data: new Uint8ClampedArray(out.buffer) };
}

async function receive(frames: () => Frame, max: number): Promise<LumenStep[]> {
	const rx = new LumenReceiver();
	const steps: LumenStep[] = [];
	for (let i = 0; i < max; i++) {
		const step = await rx.push(frames());
		steps.push(step);
		if (step.kind === 'done' || step.progress.state === 'refused') break;
	}
	return steps;
}

describe('Lumen Code receiver', () => {
	it('receives a signing request from the reference sender and reads it back exactly', async () => {
		const prepared = await prepareRequest(REQUEST);
		const tx = new Sender(prepared, { mode: 1, ecc: 1, X: 64, Y: 64 });
		let renderer: Renderer | undefined;
		const frames = () => {
			const { cells, layout } = tx.nextFrame();
			renderer ??= new Renderer(layout, 1, 4, 2);
			const px = new Uint32Array(renderer.width * renderer.height);
			renderer.draw(cells, px);
			return onScreen(px, renderer.width, renderer.height, 2, 37, 23);
		};
		const steps = await receive(frames, 80);
		const last = steps.at(-1)!;
		expect(last.kind).toBe('done');
		if (last.kind !== 'done') return;
		expect(new TextDecoder().decode(last.bytes)).toBe(REQUEST);
		expect(percentOf(last.progress)).toBe(100);
		// Progress was reported on the way.
		expect(
			steps.some((s) => s.progress.state === 'receiving' || s.progress.state === 'collecting')
		).toBe(steps.length > 1);
		const read = readReceived(last.bytes);
		expect(read.ok).toBe(true);
		if (read.ok) expect(read.value.method).toBe('eth_sendTransaction');
	});

	it('draws frames for the sending side with the same helper the page uses', async () => {
		const prepared = await prepareRequest(REQUEST);
		const tx = new Sender(prepared, { mode: 1, ecc: 1, X: 64, Y: 64 });
		const frame = frameOf(tx, 3);
		expect(frame.width).toBe((64 + 4) * 3);
		const rx = new LumenReceiver();
		let step: LumenStep | undefined;
		for (let i = 0; i < 80 && step?.kind !== 'done'; i++) step = await rx.push(frameOf(tx, 3));
		expect(step?.kind).toBe('done');
	});

	it('refuses a transfer larger than a request may be, from its descriptor', async () => {
		const big = new Uint8Array(1024 * 1024 + 4096);
		for (let i = 0; i < big.length; i++) big[i] = (Math.imul(i, 2654435761) >>> 13) & 255;
		const prepared = {
			payload: big,
			meta: { name: 'big.bin', fileSize: big.length, crc: 0, flags: 0, payloadLength: big.length }
		};
		const tx = new Sender(prepared, { mode: 1, ecc: 1, X: 64, Y: 64 });
		const steps = await receive(() => frameOf(tx, 3), 12);
		expect(steps.at(-1)!.progress.state).toBe('refused');
		expect(steps.some((s) => s.kind === 'done')).toBe(false);
	});

	it('says nothing was seen in a frame without a code', async () => {
		const rx = new LumenReceiver();
		const blank = { width: 200, height: 120, data: new Uint8ClampedArray(200 * 120 * 4).fill(200) };
		const step = await rx.push(blank);
		expect(step.kind).toBe('progress');
		expect(step.progress).toMatchObject({ state: 'idle', seen: false, added: 0 });
	});
});
