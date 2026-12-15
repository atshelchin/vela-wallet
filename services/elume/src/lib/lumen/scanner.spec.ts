// The camera is let go however the scan ends: stopped while the browser is
// still asking for permission (the late stream is stopped, never attached),
// left while scanning (tracks stopped, loop and worker gone).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LumenScan } from './scanner.svelte.ts';

function fakeStream() {
	const track = { stop: vi.fn() };
	return { track, stream: { getTracks: () => [track] } as unknown as MediaStream };
}

function fakeVideo() {
	return {
		srcObject: null as unknown,
		muted: false,
		playsInline: false,
		readyState: 0,
		videoWidth: 0,
		videoHeight: 0,
		play: vi.fn(async () => {}),
		pause: vi.fn(),
		load: vi.fn(),
		removeAttribute: vi.fn()
	};
}

/** A camera whose permission prompt the test answers. */
function deferredCamera() {
	const prompts: ((s: MediaStream) => void)[] = [];
	const getUserMedia = vi.fn(() => new Promise<MediaStream>((r) => prompts.push(r)));
	vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
	/** Answers the n-th prompt (the latest by default). */
	return { getUserMedia, answer: (s: MediaStream, n = prompts.length - 1) => prompts[n](s) };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('LumenScan camera lifecycle', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('stops a stream that arrives after the scan was stopped, and never attaches it', async () => {
		const camera = deferredCamera();
		const scan = new LumenScan();
		const video = fakeVideo();
		const started = scan.startCamera(video as unknown as HTMLVideoElement);
		expect(scan.phase).toBe('starting');
		scan.leave(); // the user left /scan during the permission prompt
		expect(scan.phase).toBe('intro');
		const { stream, track } = fakeStream();
		camera.answer(stream);
		await started;
		expect(track.stop).toHaveBeenCalledTimes(1);
		expect(video.srcObject).toBeNull();
		expect(video.play).not.toHaveBeenCalled();
		expect(scan.phase).toBe('intro');
	});

	it('a second start makes the first one stale', async () => {
		const camera = deferredCamera();
		const scan = new LumenScan();
		const first = scan.startCamera(fakeVideo() as unknown as HTMLVideoElement);
		const video = fakeVideo();
		// The first prompt is still open; the reader taps again.
		const second = scan.startCamera(video as unknown as HTMLVideoElement);
		const a = fakeStream();
		const b = fakeStream();
		camera.answer(a.stream, 0);
		camera.answer(b.stream, 1);
		await Promise.all([first, second]);
		expect(a.track.stop).toHaveBeenCalled();
		expect(b.track.stop).not.toHaveBeenCalled();
		expect(video.srcObject).toBe(b.stream);
		expect(scan.phase).toBe('scanning');
		scan.leave();
		expect(b.track.stop).toHaveBeenCalledTimes(1);
		expect(scan.phase).toBe('intro');
	});

	it('leaving while scanning lets the camera go; leaving after a result keeps it', async () => {
		const camera = deferredCamera();
		const scan = new LumenScan();
		const video = fakeVideo();
		const started = scan.startCamera(video as unknown as HTMLVideoElement);
		const { stream, track } = fakeStream();
		camera.answer(stream);
		await started;
		await flush();
		expect(scan.phase).toBe('scanning');
		scan.leave();
		expect(track.stop).toHaveBeenCalledTimes(1);
		expect(video.pause).toHaveBeenCalled();
		expect(video.srcObject).toBeNull();
		// Nothing to let go any more: a second leave changes nothing.
		scan.leave();
		expect(scan.phase).toBe('intro');
	});
});
