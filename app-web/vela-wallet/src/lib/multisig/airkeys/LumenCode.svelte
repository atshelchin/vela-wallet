<script lang="ts">
	/**
	 * A Lumen Code filling the box it is given (spec 110 I4, B45, B47): the
	 * frames the core's sender hands out for the box's size in device pixels,
	 * each drawn one pixel a cell and scaled by the whole number the core says
	 * — nearest, never smoothed — the next one `1 / fps` seconds later, on the
	 * refresh nearest that time. A new box size is a new grid, and the core
	 * starts a new transfer for it.
	 */
	import type { LumenSender } from './core';

	interface Props {
		sender: LumenSender;
		/** For screen readers: what the code carries. */
		label: string;
	}

	let { sender, label }: Props = $props();

	let box = $state<HTMLDivElement | null>(null);
	let canvas = $state<HTMLCanvasElement | null>(null);
	let size = $state({ width: 0, height: 0, dpr: 1 });

	$effect(() => {
		if (!box) return;
		const observer = new ResizeObserver(() => {
			const r = box!.getBoundingClientRect();
			size = { width: r.width, height: r.height, dpr: window.devicePixelRatio || 1 };
		});
		observer.observe(box);
		return () => observer.disconnect();
	});

	$effect(() => {
		const { width, height, dpr } = size;
		const target = canvas;
		const code = sender;
		if (!target || width < 40 || height < 40) return;
		const area = {
			width: Math.floor(width * dpr),
			height: Math.floor(height * dpr),
			// a CSS pixel is 1/96 inch; a device pixel that over the ratio
			mm: 25.4 / 96 / dpr
		};
		const cells = document.createElement('canvas');
		const cctx = cells.getContext('2d');
		const ctx = target.getContext('2d');
		if (!cctx || !ctx) return;
		let stopped = false;
		let raf = 0;
		let due = 0;
		const draw = (now: number) => {
			if (stopped) return;
			if (now >= due) {
				const frame = code.frame(area.width, area.height, dpr, area.mm, 60);
				if (frame) {
					if (cells.width !== frame.width) cells.width = frame.width;
					if (cells.height !== frame.height) cells.height = frame.height;
					cctx.putImageData(
						new ImageData(new Uint8ClampedArray(frame.rgba), frame.width, frame.height),
						0,
						0
					);
					const w = frame.width * frame.cellPx;
					const h = frame.height * frame.cellPx;
					if (target.width !== w) target.width = w;
					if (target.height !== h) target.height = h;
					target.style.width = `${w / dpr}px`;
					target.style.height = `${h / dpr}px`;
					ctx.imageSmoothingEnabled = false;
					ctx.drawImage(cells, 0, 0, w, h);
					due = (due === 0 ? now : due) + 1000 / frame.fps;
					// a tab that was away does not play the frames it missed
					if (due < now) due = now + 1000 / frame.fps;
					frame.free();
				}
			}
			raf = requestAnimationFrame(draw);
		};
		raf = requestAnimationFrame(draw);
		return () => {
			stopped = true;
			cancelAnimationFrame(raf);
		};
	});
</script>

<div class="box" bind:this={box} role="img" aria-label={label}>
	<canvas bind:this={canvas} aria-hidden="true" data-testid="airkeys-code"></canvas>
</div>

<style>
	.box {
		position: relative;
		flex: 1 1 auto;
		min-height: 0;
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		background: #0b0d10;
		overflow: hidden;
	}

	canvas {
		display: block;
		image-rendering: pixelated;
	}
</style>
