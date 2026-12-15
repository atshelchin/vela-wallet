/**
 * An AirKeys request over Lumen Code (`airkeys-evm-sign.json`): the reference sender's frames,
 * through the scan page's own receiver, back to the exact bytes, which validate.ts accepts as an
 * AirKeys request (by content) and keeps byte for byte for /inspect's `#r=`.
 */
import { describe, expect, it } from 'vitest';
import { LumenReceiver } from '#lib/lumen/receiver.ts';
import { readReceived } from '#lib/lumen/validate.ts';
import { Renderer } from '#lib/lumen/vendor/render.js';
import { preparePayload, Sender } from '#lib/lumen/vendor/transfer.js';
import { AIRKEYS_FILE, airKeysFragment, readAirKeys } from './read.ts';
import { bytesOf, request, SAFE_ETH } from './fixtures.ts';

describe('validate.ts and an AirKeys request', () => {
	it('accepts it by content, with its exact bytes', () => {
		const bytes = bytesOf(request({ typedData: SAFE_ETH.typedData }));
		const r = readReceived(bytes);
		expect(r.ok).toBe(true);
		if (!r.ok) return;
		expect(r.value.method).toBe('AirKeys evm-sign');
		expect(r.value.signthis).toBe(undefined);
		expect(Buffer.from(r.value.airkeys!).equals(Buffer.from(bytes))).toBe(true);
	});

	it('an invalid one too: /inspect says why', () => {
		const r = readReceived(bytesOf(request({ message: '0xABCD' })));
		expect(r.ok && r.value.airkeys !== undefined).toBe(true);
	});

	it('leaves every other request to the rules it had', () => {
		const rpc = new TextEncoder().encode('{"method":"personal_sign","params":["0x00","0x00"]}');
		const r = readReceived(rpc);
		expect(r.ok && r.value.airkeys).toBe(undefined);
	});
});

describe('over Lumen Code, without a camera', () => {
	it('arrives as airkeys-evm-sign.json, byte for byte, and links to /inspect with those bytes', async () => {
		const bytes = bytesOf(request({ typedData: SAFE_ETH.typedData }));
		const prepared = await preparePayload(bytes, AIRKEYS_FILE);
		const tx = new Sender(prepared, { mode: 1, ecc: 1, X: 64, Y: 64 });
		let renderer: Renderer | undefined;
		const rx = new LumenReceiver();
		let done: { bytes: Uint8Array; name: string } | null = null;
		for (let i = 0; i < 200 && !done; i++) {
			const { cells, layout } = tx.nextFrame();
			renderer ??= new Renderer(layout, 1, 4, 2);
			const px = new Uint32Array(renderer.width * renderer.height);
			renderer.draw(cells, px);
			const step = await rx.push({
				width: renderer.width,
				height: renderer.height,
				data: new Uint8ClampedArray(px.buffer)
			});
			if (step.kind === 'done') done = { bytes: step.bytes, name: step.name };
		}
		expect(done).not.toBeNull();
		expect(done!.name).toBe(AIRKEYS_FILE);
		expect(Buffer.from(done!.bytes).equals(Buffer.from(bytes))).toBe(true);
		const r = readReceived(done!.bytes);
		expect(r.ok && airKeysFragment(r.value.airkeys!)).toBe(
			`r=${Buffer.from(bytes).toString('base64url')}`
		);
		expect(readAirKeys(done!.bytes).digest).toBe(SAFE_ETH.digest);
	}, 60_000);
});
