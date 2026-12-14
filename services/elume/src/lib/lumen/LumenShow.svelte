<!--
	@component
	"Show as Lumen Code": the request as an animated code another device's
	camera reads (elume.dev/scan, or any Lumen Code receiver). The reference
	sender and renderer draw it; frames run only while the dialog is open,
	and start paused when the system asks for reduced motion.
-->
<script lang="ts">
	import { onDestroy } from 'svelte';
	import { sc } from '#lib/ui/i18n/showcase/index.ts';
	import { frameOf, gridFor, prepareRequest, senderFor } from './sender.ts';
	import { MAX_REQUEST_BYTES } from './validate.ts';
	import type { Sender } from './vendor/transfer.js';

	let { request, label }: { request: string; label?: string } = $props();
	const uid = $props.id();
	const s = $derived(sc.t.show);

	let dialog: HTMLDialogElement | undefined = $state();
	let canvas: HTMLCanvasElement | undefined = $state();
	let running = $state(false);
	let failed = $state(false);
	let bytes = $state(0);
	let timer: ReturnType<typeof setInterval> | null = null;
	let tx: Sender | null = null;
	let cellPx = 4;

	async function open() {
		dialog?.showModal();
		failed = false;
		const data = new TextEncoder().encode(request);
		bytes = data.length;
		if (data.length > MAX_REQUEST_BYTES) {
			failed = true;
			return;
		}
		try {
			const prepared = await prepareRequest(request);
			const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
			cellPx = Math.max(3, 3 * dpr);
			// A square that fits the dialog: up to 30rem wide, at most 70% of the viewport height.
			const side = Math.floor(
				Math.min(480, window.innerWidth - 64, window.innerHeight * 0.62) * dpr
			);
			tx = senderFor(prepared, gridFor(side, side, cellPx));
		} catch {
			failed = true;
			return;
		}
		const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
		draw();
		if (!reduced) play();
	}

	function draw() {
		if (!tx || !canvas) return;
		const frame = frameOf(tx, cellPx);
		const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
		if (canvas.width !== frame.width) {
			canvas.width = frame.width;
			canvas.height = frame.height;
			canvas.style.width = `${frame.width / dpr}px`;
			canvas.style.height = `${frame.height / dpr}px`;
		}
		const g = canvas.getContext('2d');
		g?.putImageData(
			new ImageData(frame.data as Uint8ClampedArray<ArrayBuffer>, frame.width, frame.height),
			0,
			0
		);
	}

	function play() {
		if (timer) return;
		running = true;
		timer = setInterval(draw, 1000 / 12);
	}
	function pause() {
		if (timer) clearInterval(timer);
		timer = null;
		running = false;
	}
	function close() {
		pause();
		tx = null;
		dialog?.close();
	}
	onDestroy(pause);
</script>

<button
	type="button"
	class="btn small quiet show"
	onclick={open}
	title={s.lede}
	data-testid="show-lumen"
>
	<svg
		width="15"
		height="15"
		viewBox="0 0 16 16"
		fill="none"
		stroke="currentColor"
		stroke-width="1.4"
		aria-hidden="true"
		><path
			d="M2.5 2.5h4v4h-4zM9.5 2.5h4v4h-4zM2.5 9.5h4v4h-4zM9.5 9.5h1.5v1.5H9.5zM12 12h1.5v1.5H12z"
		/></svg
	>
	{label ?? sc.t.case.showCode}
</button>

<dialog bind:this={dialog} class="lumen" aria-labelledby="{uid}-title" onclose={pause}>
	<div class="head">
		<h2 id="{uid}-title">{s.title}</h2>
		<button type="button" class="btn small quiet" onclick={close}>{s.close}</button>
	</div>
	<p class="lede">{s.lede}</p>
	{#if failed}
		<p class="err" role="alert">{s.failed}</p>
	{:else}
		<div class="stage">
			<canvas bind:this={canvas} aria-label={s.title}></canvas>
		</div>
		<div class="foot">
			<span class="muted">{s.size(bytes)}</span>
			{#if running}
				<button type="button" class="btn small" onclick={pause}>{s.pause}</button>
			{:else}
				<button type="button" class="btn small primary" onclick={play}>{s.resume}</button>
			{/if}
		</div>
		<p class="hint">{s.reduced}</p>
	{/if}
</dialog>

<style>
	.show svg {
		flex: none;
	}
	.lumen {
		width: min(34rem, calc(100vw - 1.5rem));
		max-height: calc(100vh - 1.5rem);
		padding: var(--space-5);
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--shadow);
	}
	.lumen::backdrop {
		background: rgb(0 0 0 / 0.45);
	}
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
	}
	h2 {
		font-size: var(--text-md);
	}
	.lede {
		margin: var(--space-2) 0 var(--space-4);
		font-size: var(--text-sm);
		color: var(--ink-2);
	}
	.stage {
		display: grid;
		place-items: center;
		padding: var(--space-3);
		border-radius: var(--radius);
		/* The code's own ink colour around it, as its quiet zone continues. */
		background: rgb(10 13 20);
	}
	canvas {
		display: block;
		max-width: 100%;
		image-rendering: pixelated;
	}
	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-top: var(--space-3);
		font-size: var(--text-sm);
	}
	.hint {
		margin-top: var(--space-2);
	}
	.err {
		color: var(--ink-2);
	}
</style>
