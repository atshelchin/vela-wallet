<script lang="ts">
	// A page that needs a wallet, open in a phone browser with none: its link is copied and pasted into the wallet
	// app's browser. `compact`: the copy alone (beside a QR code).
	import { tick } from 'svelte';

	let {
		url,
		compact = false,
		onretry
	}: { url: string; compact?: boolean; onretry?: () => void } = $props();
	let copied = $state(false);
	let manual = $state(false);
	let linkField: HTMLTextAreaElement | undefined = $state();

	$effect(() => {
		void url;
		copied = false;
		manual = false;
	});

	async function selectLink() {
		manual = true;
		await tick();
		linkField?.focus();
		linkField?.select();
	}

	async function copy() {
		try {
			await navigator.clipboard.writeText(url);
			copied = true;
			manual = false;
		} catch {
			copied = false;
			await selectLink();
		}
	}
</script>

<div class="handoff" class:compact>
	{#if !compact}
		<h3>Open this page in your wallet app</h3>
		<p class="muted">Copy the link, then paste it into your wallet app’s browser.</p>
	{/if}
	<button class="copy" class:primary={!compact} onclick={copy} disabled={!url}>
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="1.8"
			aria-hidden="true"
		>
			{#if copied}<path d="m5 12 4 4L19 6" />
			{:else}<rect x="8" y="8" width="12" height="13" rx="2" /><path
					d="M15 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3"
				/>{/if}
		</svg>
		{copied ? 'Link copied' : 'Copy link'}
	</button>
	<div class="small muted" role="status" aria-live="polite">
		{#if copied}Now open your wallet’s browser and paste the link.
		{:else if manual}Press and hold the link to copy it.{/if}
	</div>
	{#if manual}
		<textarea
			bind:this={linkField}
			aria-label="Link to open in your wallet"
			readonly
			value={url}
			rows="3"
			onfocus={(event) => event.currentTarget.select()}></textarea>
	{/if}
	{#if onretry}<button class="text-action small" onclick={onretry}
			>Already in your wallet? Check again</button
		>{/if}
</div>

<style>
	.handoff {
		display: grid;
		justify-items: center;
		gap: 12px;
		text-align: center;
		width: 100%;
		min-width: 0;
	}
	h3 {
		font-size: 1.125rem;
		margin: 0;
	}
	p {
		margin: 0;
		max-width: 34ch;
	}
	.copy {
		gap: 8px;
	}
	.copy.primary {
		width: 100%;
		min-height: 48px;
	}
	.copy svg {
		width: 18px;
		height: 18px;
		flex: none;
	}
	[role='status']:empty {
		display: none;
	}
	textarea {
		width: 100%;
		min-width: 0;
		font-size: 0.8rem;
		line-height: 1.5;
		overflow-wrap: anywhere;
		resize: vertical;
	}
	.text-action {
		border: 0;
		background: none;
		color: var(--muted);
		padding: 6px 0;
		height: auto;
		min-height: 32px;
		white-space: normal;
		text-decoration: underline;
		text-underline-offset: 3px;
		font-weight: 400;
	}
	.text-action:hover {
		color: var(--text);
	}
	.compact .copy {
		width: auto;
		min-height: 40px;
	}
</style>
