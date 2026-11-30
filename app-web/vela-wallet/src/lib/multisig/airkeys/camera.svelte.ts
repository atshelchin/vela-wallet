/**
 * The camera that films an AirKeys code (spec 110 I4): its pictures handed
 * to the core's Lumen Code reader (`airkeysReceiver`, B47), each finished
 * file handed to the screen that asked, which takes it or drops it and goes
 * on filming (B43).
 *
 * The camera runs only while its screen is up (B28): it opens on the
 * person's press (`start`), and closes on `stop` — the file taken, the
 * screen left — and when the page is hidden. A board never opens one.
 * Pictures are scaled to at most 1280 px on the long side and read at a
 * modest pace (2.5 times as long as the last read took, 80 to 300 ms apart:
 * SignThis's `camera.ts`), so the page keeps its own pace.
 */
import { boardSession, noCamera } from '#lib/flows/core/scanner.svelte.ts';
import { receiver, type LumenReading, type LumenReceiver } from './core';

/** Why there is no picture — each one a different thing to do. */
export type CameraStatus =
	| 'idle'
	| 'starting'
	| 'live'
	/** The person said no — now, or once before and the browser remembers. */
	| 'denied'
	/** No camera at all. */
	| 'absent'
	/** `getUserMedia` does not exist off a secure page. */
	| 'insecure'
	/** It exists and did not open. */
	| 'unavailable'
	/** A board: no camera is asked for. */
	| 'fixture';

const MAX_SIDE = 1280;
const MIN_INTERVAL_MS = 80;
const MAX_INTERVAL_MS = 300;

function classify(error: unknown): CameraStatus {
	const name = (error as { name?: string } | null)?.name ?? '';
	if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
	if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'absent';
	return 'unavailable';
}

/**
 * What the screen does with a finished file: `true` takes it (the camera
 * closes), anything else drops it and filming goes on.
 */
export type OnFile = (bytes: Uint8Array) => boolean;

export class LumenCamera {
	status = $state<CameraStatus>('idle');
	/** How much of the code being read is in: 0 to 1, or `null` before one is seen. */
	progress = $state<number | null>(null);
	/** A code is in view. */
	located = $state(false);
	/** The front camera (a laptop's): its preview is mirrored, its pictures are not. */
	mirrored = $state(false);

	#stream: MediaStream | null = null;
	#video: HTMLVideoElement | null = null;
	#canvas: HTMLCanvasElement | null = null;
	#reader: LumenReceiver | null = null;
	#timer: ReturnType<typeof setTimeout> | null = null;
	#onfile: OnFile;
	#running = false;
	#hidden = () => {
		if (document.visibilityState === 'hidden') this.stop();
	};

	constructor(onfile: OnFile) {
		this.#onfile = onfile;
	}

	/** Open the camera into `video` and read. Call from the person's press. */
	async start(video: HTMLVideoElement): Promise<void> {
		this.stop();
		this.#running = true;
		this.progress = null;
		this.located = false;
		if (boardSession()) {
			this.status = 'fixture';
			return;
		}
		const media = typeof navigator === 'undefined' ? undefined : navigator.mediaDevices;
		if (typeof media?.getUserMedia !== 'function') {
			this.status = window.isSecureContext ? 'absent' : 'insecure';
			return;
		}
		this.status = 'starting';
		let stream: MediaStream;
		try {
			stream = await media.getUserMedia({
				audio: false,
				video: {
					facingMode: { ideal: 'environment' },
					width: { ideal: 1280 },
					height: { ideal: 720 }
				}
			});
		} catch (error) {
			if (!this.#running) return;
			const status = classify(error);
			this.status = status === 'unavailable' && (await noCamera()) ? 'absent' : status;
			this.#running = false;
			return;
		}
		if (!this.#running) {
			stream.getTracks().forEach((t) => t.stop());
			return;
		}
		this.#stream = stream;
		this.#video = video;
		const facing = stream.getVideoTracks()[0]?.getSettings().facingMode;
		this.mirrored =
			facing === 'user' || (facing === undefined && !matchMedia('(pointer: coarse)').matches);
		video.srcObject = stream;
		video.muted = true;
		video.setAttribute('playsinline', 'true');
		await video.play().catch(() => {});
		this.#reader = receiver();
		document.addEventListener('visibilitychange', this.#hidden);
		this.status = 'live';
		this.#scan();
	}

	/** Close the camera. Nothing is read after this. */
	stop(): void {
		this.#running = false;
		if (this.#timer) clearTimeout(this.#timer);
		this.#timer = null;
		this.#stream?.getTracks().forEach((t) => t.stop());
		this.#stream = null;
		if (this.#video) this.#video.srcObject = null;
		this.#video = null;
		this.#reader?.free();
		this.#reader = null;
		if (typeof document !== 'undefined')
			document.removeEventListener('visibilitychange', this.#hidden);
		if (this.status === 'live' || this.status === 'starting') this.status = 'idle';
	}

	#scan(): void {
		if (!this.#running || !this.#video || !this.#reader) return;
		const video = this.#video;
		const t0 = performance.now();
		if (video.readyState >= 2 && video.videoWidth > 0) {
			const k = Math.min(1, MAX_SIDE / Math.max(video.videoWidth, video.videoHeight));
			const w = Math.round(video.videoWidth * k);
			const h = Math.round(video.videoHeight * k);
			const canvas = (this.#canvas ??= document.createElement('canvas'));
			if (canvas.width !== w) canvas.width = w;
			if (canvas.height !== h) canvas.height = h;
			const ctx = canvas.getContext('2d', { willReadFrequently: true });
			if (ctx) {
				ctx.drawImage(video, 0, 0, w, h);
				const pixels = ctx.getImageData(0, 0, w, h).data;
				const reading = JSON.parse(
					this.#reader.readRgba(new Uint8Array(pixels.buffer), w, h, t0)
				) as LumenReading;
				this.located = reading.located;
				this.progress =
					reading.needed > 0 ? Math.min(1, reading.received / reading.needed) : this.progress;
				if (reading.file !== null) {
					const bytes = this.#reader.takeFile();
					this.progress = null;
					if (bytes && this.#onfile(bytes)) {
						this.stop();
						return;
					}
				}
			}
		}
		const took = performance.now() - t0;
		this.#timer = setTimeout(
			() => this.#scan(),
			Math.min(MAX_INTERVAL_MS, Math.max(MIN_INTERVAL_MS, 2.5 * took))
		);
	}
}
