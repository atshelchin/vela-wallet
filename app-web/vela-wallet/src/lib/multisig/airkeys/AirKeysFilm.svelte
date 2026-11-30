<script lang="ts">
	/**
	 * The filming screen's picture (spec 110 I4): the camera opens when this
	 * mounts — always on the person's press, which put this screen up — and
	 * closes when it goes, when the file is taken, or when the page is hidden
	 * (B28). Under the picture: how much of a code is read, or the one line of
	 * why the last file was dropped, or why there is no picture.
	 */
	import { untrack } from 'svelte';
	import { fillTemplate } from '#lib/i18n/fill.ts';
	import type { MultisigMessages } from '../messages';
	import { LumenCamera, type OnFile } from './camera.svelte';

	interface Props {
		m: MultisigMessages;
		/** What the camera is for: the answer, or an accounts code. */
		purpose: 'answer' | 'accounts';
		/** Takes a finished file (`true`: the camera closes) or drops it. */
		onfile: OnFile;
		/** The one line of why the last file was dropped, or `null`. */
		dropped: string | null;
	}

	let { m, purpose, onfile, dropped }: Props = $props();
	const a = $derived(m.airkeys);

	let video = $state<HTMLVideoElement | null>(null);
	const camera = new LumenCamera((bytes) => onfile(bytes));

	$effect(() => {
		const v = video;
		if (!v) return;
		untrack(() => void camera.start(v));
		return () => camera.stop();
	});

	/** The page came back: the camera stays closed until the person asks (B28). */
	const paused = $derived(camera.status === 'idle');

	const problem = $derived.by(() => {
		switch (camera.status) {
			case 'denied':
				return purpose === 'answer' ? a.cameraAnswer : a.cameraCode;
			case 'absent':
				return a.noCamera;
			case 'insecure':
				return a.insecure;
			case 'unavailable':
				return a.cameraFailed;
			default:
				return null;
		}
	});

	function again() {
		if (video) void camera.start(video);
	}
</script>

<div class="film" data-testid="airkeys-film" data-status={camera.status}>
	<video bind:this={video} class:mirrored={camera.mirrored} muted playsinline></video>
	{#if camera.status === 'live' && camera.progress !== null}
		<div class="progress" role="progressbar" aria-valuenow={Math.round(camera.progress * 100)}>
			<span style:width="{Math.round(camera.progress * 100)}%"></span>
		</div>
	{/if}
	{#if problem || paused}
		<div class="problem" role="alert">
			<p>{problem ?? a.cameraPaused}</p>
			{#if camera.status !== 'absent' && camera.status !== 'insecure'}
				<button type="button" class="again" onclick={again}>{a.tryAgain}</button>
			{/if}
		</div>
	{/if}
</div>
<p class="status" role="status" aria-live="polite" data-testid="airkeys-film-status">
	{#if dropped}
		<span class="dropped">{dropped}</span>
	{:else if camera.status === 'live' && camera.progress !== null}
		{fillTemplate(a.reading, { percent: Math.round(camera.progress * 100) })}
	{:else}
		&nbsp;
	{/if}
</p>

<style>
	.film {
		position: relative;
		flex: 1 1 auto;
		min-height: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		background: #000;
		overflow: hidden;
	}

	video {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	video.mirrored {
		transform: scaleX(-1);
	}

	.progress {
		position: absolute;
		left: 16px;
		right: 16px;
		bottom: 16px;
		height: 6px;
		border-radius: 3px;
		background: rgb(255 255 255 / 25%);
		overflow: hidden;
	}

	.progress span {
		display: block;
		height: 100%;
		background: #2bdc74;
	}

	.problem {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 12px;
		padding: 24px;
		background: rgb(11 13 16 / 92%);
		text-align: center;
	}

	.problem p {
		margin: 0;
		max-width: 28ch;
		font-size: calc(var(--text-base, 15px) * var(--text-scale, 1));
	}

	.again {
		min-height: 44px;
		padding: 0 20px;
		border: 1px solid rgb(255 255 255 / 40%);
		border-radius: 22px;
		background: transparent;
		color: inherit;
		font: inherit;
		cursor: pointer;
	}

	.status {
		margin: 0;
		padding: 10px 20px 0;
		min-height: 1.5em;
		text-align: center;
		font-size: calc(var(--text-base, 15px) * var(--text-scale, 1));
		color: #c5cad3;
	}

	.dropped {
		color: #ffd60a;
	}
</style>
