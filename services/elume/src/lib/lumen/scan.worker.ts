/**
 * Decodes camera frames off the main thread. The page sends each frame's
 * RGBA pixels (transferred, then handed back for reuse); the worker scans,
 * reassembles and answers with the progress, and once with the bytes.
 * Nothing leaves the page: there is no fetch here or anywhere in the path.
 */
import { LumenReceiver, type LumenStep } from './receiver.ts';

export type ToWorker =
	| { type: 'frame'; id: number; width: number; height: number; buffer: ArrayBuffer }
	| { type: 'reset' };

export type FromWorker =
	| { type: 'step'; id: number; step: LumenStep; buffer: ArrayBuffer; ms: number }
	| { type: 'error'; id: number; message: string; buffer: ArrayBuffer | null };

const scope = self as unknown as {
	postMessage(message: FromWorker, transfer?: Transferable[]): void;
	onmessage: ((e: MessageEvent<ToWorker>) => void) | null;
};

let rx = new LumenReceiver();

scope.onmessage = async (e) => {
	const msg = e.data;
	if (msg.type === 'reset') {
		rx = new LumenReceiver();
		return;
	}
	const t0 = performance.now();
	try {
		const data = new Uint8ClampedArray(msg.buffer);
		const step = await rx.push({ width: msg.width, height: msg.height, data });
		const transfer: Transferable[] = [msg.buffer];
		if (step.kind === 'done') transfer.push(step.bytes.buffer as ArrayBuffer);
		scope.postMessage(
			{ type: 'step', id: msg.id, step, buffer: msg.buffer, ms: performance.now() - t0 },
			transfer
		);
	} catch (error) {
		scope.postMessage({
			type: 'error',
			id: msg.id,
			message: error instanceof Error ? error.message : String(error),
			buffer: msg.buffer.byteLength ? msg.buffer : null
		});
	}
};
