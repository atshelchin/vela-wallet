/**
 * The scan page's state: a camera (or a recorded video) in, frames to the
 * scan worker, progress out, then the received request. Frames are read from
 * a <video> into a canvas in this page and posted to a Worker of this page;
 * no frame and no byte of the content is sent anywhere.
 */
import { LumenReceiver, type LumenProgress, type LumenStep } from './receiver.ts';
import type { FromWorker, ToWorker } from './scan.worker.ts';
import {
	displayName,
	readReceived,
	type ReceivedProblem,
	type ReceivedRequest
} from './validate.ts';

export type ScanPhase =
	| 'intro'
	| 'starting'
	| 'scanning'
	| 'denied'
	| 'no-camera'
	| 'unsupported'
	| 'failed'
	| 'received'
	| 'refused';

/** The long side frames are scanned at: enough for a code filling a third of the view. */
const MAX_SIDE = 1280;

const EMPTY: LumenProgress = {
	state: 'idle',
	received: 0,
	needed: null,
	size: null,
	seen: false,
	added: 0
};

export class LumenScan {
	phase: ScanPhase = $state('intro');
	progress: LumenProgress = $state(EMPTY);
	/** The request received, once it reads as one. */
	request: ReceivedRequest | null = $state(null);
	/** Why the received content was refused. */
	problem: ReceivedProblem | null = $state(null);
	/** The sender's file name, for display only. */
	name = $state('');
	/** Frames scanned, and the last scan's time, for the quiet status line. */
	frames = $state(0);
	ms = $state(0);
	/** A file-check failure restarted the transfer (rare): said once. */
	restarted = $state(false);
	/** Where the frames come from. */
	source: 'camera' | 'file' | null = $state(null);
	error = $state('');

	#video: HTMLVideoElement | null = null;
	#stream: MediaStream | null = null;
	#canvas: HTMLCanvasElement | null = null;
	#worker: Worker | null = null;
	#local: LumenReceiver | null = null;
	#busy = false;
	#timer: ReturnType<typeof setTimeout> | null = null;
	#spare: ArrayBuffer | null = null;
	#id = 0;
	/** Which start is current: bumped by every stop, so a late camera answer knows it is stale. */
	#run = 0;
	#objectUrl: string | null = null;

	get supported(): boolean {
		return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
	}

	/** Opens the rear camera (asked only after the page explained why). */
	async startCamera(video: HTMLVideoElement) {
		this.#reset('camera');
		const run = this.#run;
		if (!this.supported) {
			this.phase = 'unsupported';
			return;
		}
		this.phase = 'starting';
		let stream: MediaStream;
		try {
			stream = await navigator.mediaDevices.getUserMedia({
				audio: false,
				video: {
					facingMode: { ideal: 'environment' },
					width: { ideal: 1920 },
					height: { ideal: 1080 }
				}
			});
		} catch (error) {
			if (run !== this.#run) return;
			const name = error instanceof DOMException ? error.name : '';
			this.phase =
				name === 'NotAllowedError' || name === 'SecurityError'
					? 'denied'
					: name === 'NotFoundError' || name === 'OverconstrainedError'
						? 'no-camera'
						: 'failed';
			this.error = error instanceof Error ? error.message : String(error);
			return;
		}
		if (run !== this.#run) {
			// Stopped (or left the page) while the browser was asking: let the camera go at once.
			stream.getTracks().forEach((t) => t.stop());
			return;
		}
		this.#stream = stream;
		this.#video = video;
		video.srcObject = this.#stream;
		video.muted = true;
		video.playsInline = true;
		try {
			await video.play();
		} catch {
			// iOS may refuse autoplay until the stream is live; frames still arrive.
		}
		if (run !== this.#run) return;
		this.phase = 'scanning';
		this.#loop();
	}

	/** Decodes a recorded video of a Lumen Code instead of the camera. */
	async startFile(video: HTMLVideoElement, file: File) {
		this.#reset('file');
		const run = this.#run;
		this.#objectUrl = URL.createObjectURL(file);
		this.#video = video;
		video.srcObject = null;
		video.src = this.#objectUrl;
		video.muted = true;
		video.playsInline = true;
		video.loop = true;
		this.phase = 'starting';
		try {
			await video.play();
		} catch (error) {
			if (run !== this.#run) return;
			this.phase = 'failed';
			this.error = error instanceof Error ? error.message : String(error);
			return;
		}
		if (run !== this.#run) return;
		this.phase = 'scanning';
		this.#loop();
	}

	/**
	 * Lets the camera, the frame loop and the worker go. Anything still
	 * starting (a permission prompt, a video loading) is abandoned: it checks
	 * the run it belongs to when it resumes, and stops its own tracks.
	 */
	stop() {
		this.#run++;
		if (this.#timer) clearTimeout(this.#timer);
		this.#timer = null;
		this.#stream?.getTracks().forEach((t) => t.stop());
		this.#stream = null;
		if (this.#video) {
			this.#video.pause();
			this.#video.srcObject = null;
			this.#video.removeAttribute('src');
			this.#video.load();
		}
		if (this.#objectUrl) URL.revokeObjectURL(this.#objectUrl);
		this.#objectUrl = null;
		this.#worker?.terminate();
		this.#worker = null;
		this.#local = null;
		this.#busy = false;
	}

	/** Leaving or hiding the page while the camera is on: let it go, back to the start. */
	leave() {
		if (this.phase !== 'starting' && this.phase !== 'scanning') return;
		this.again();
	}

	/** Back to the start, keeping nothing of what was received. */
	again() {
		this.stop();
		this.#reset(null);
		this.phase = 'intro';
	}

	#reset(source: 'camera' | 'file' | null) {
		this.stop();
		this.source = source;
		this.progress = EMPTY;
		this.request = null;
		this.problem = null;
		this.name = '';
		this.frames = 0;
		this.ms = 0;
		this.restarted = false;
		this.error = '';
	}

	#ensureWorker(): boolean {
		if (this.#worker || this.#local) return !!this.#worker;
		try {
			// The worker's URL, resolved by Vite at build time (not reactive state).
			// eslint-disable-next-line svelte/prefer-svelte-reactivity
			this.#worker = new Worker(new URL('./scan.worker.ts', import.meta.url), { type: 'module' });
			this.#worker.onmessage = (e: MessageEvent<FromWorker>) => this.#answer(e.data);
			this.#worker.onerror = () => {
				// A browser without module workers: scan here instead.
				this.#worker?.terminate();
				this.#worker = null;
				this.#local = new LumenReceiver();
				this.#busy = false;
			};
			return true;
		} catch {
			this.#local = new LumenReceiver();
			return false;
		}
	}

	#loop() {
		if (this.phase !== 'scanning') return;
		const video = this.#video;
		if (video && !this.#busy && video.readyState >= 2 && video.videoWidth > 0) this.#grab(video);
		this.#timer = setTimeout(() => this.#loop(), 40);
	}

	#grab(video: HTMLVideoElement) {
		const k = Math.min(1, MAX_SIDE / Math.max(video.videoWidth, video.videoHeight));
		const w = Math.round(video.videoWidth * k);
		const h = Math.round(video.videoHeight * k);
		this.#canvas ??= document.createElement('canvas');
		const canvas = this.#canvas;
		if (canvas.width !== w || canvas.height !== h) {
			canvas.width = w;
			canvas.height = h;
		}
		const g = canvas.getContext('2d', { willReadFrequently: true });
		if (!g) return;
		g.drawImage(video, 0, 0, w, h);
		const image = g.getImageData(0, 0, w, h);
		this.#busy = true;
		const id = ++this.#id;
		if (this.#ensureWorker() && this.#worker) {
			let buffer = image.data.buffer as ArrayBuffer;
			if (this.#spare && this.#spare.byteLength === buffer.byteLength) {
				new Uint8Array(this.#spare).set(image.data);
				buffer = this.#spare;
				this.#spare = null;
			}
			const msg: ToWorker = { type: 'frame', id, width: w, height: h, buffer };
			this.#worker.postMessage(msg, [buffer]);
		} else if (this.#local) {
			const t0 = performance.now();
			void this.#local
				.push({ width: w, height: h, data: image.data })
				.then((step) => this.#step(step, performance.now() - t0))
				.finally(() => (this.#busy = false));
		}
	}

	#answer(msg: FromWorker) {
		if (msg.buffer) this.#spare = msg.buffer;
		this.#busy = false;
		if (msg.type === 'error') {
			this.error = msg.message;
			return;
		}
		this.#step(msg.step, msg.ms);
	}

	#step(step: LumenStep, ms: number) {
		if (this.phase !== 'scanning') return;
		this.frames++;
		this.ms = Math.round(ms);
		this.progress = step.progress;
		if (step.kind === 'checksum') this.restarted = true;
		if (step.progress.state === 'refused') {
			this.problem = { code: 'too-large', bytes: step.progress.size ?? 0 };
			this.phase = 'refused';
			this.stop();
			return;
		}
		if (step.kind !== 'done') return;
		this.stop();
		this.name = displayName(step.name);
		const read = readReceived(step.bytes);
		if (read.ok) {
			this.request = read.value;
			this.phase = 'received';
		} else {
			this.problem = read.problem;
			this.phase = 'refused';
		}
	}
}
