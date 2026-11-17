<script lang="ts">
	// A page that needs a wallet, open in a phone browser with none: it opens in a wallet app's own browser (a link per
	// app), or — any other wallet — the link is copied and pasted there. `compact`: the copy alone (beside a QR code).
	import { tick } from 'svelte';
	import { WALLET_APPS } from '../dapp/wallet-apps';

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
		<div class="wallet-icon" aria-hidden="true">
			<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
				<rect x="3" y="5" width="18" height="15" rx="3" />
				<path d="M3 8h18M16 12h5v4h-5a2 2 0 0 1 0-4Z" />
			</svg>
		</div>
		<h3>Open in your wallet app</h3>
		<p class="muted">This page works inside your wallet app. Tap your wallet:</p>
		<div class="apps">
			{#each WALLET_APPS as app (app.name)}
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- another app's universal link -->
				<a class="button primary block" href={url ? app.link(url) : undefined}>Open in {app.name}</a
				>
			{/each}
		</div>
		<p class="small muted other">Another wallet? Copy the link and paste it into its browser.</p>
	{/if}
	<button class="copy" class:small={!compact} onclick={copy} disabled={!url}>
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
	.wallet-icon {
		width: 44px;
		height: 44px;
		display: grid;
		place-items: center;
		background: var(--surface-2);
		border: 1px solid var(--line);
		border-radius: 12px;
	}
	.wallet-icon svg {
		width: 25px;
		height: 25px;
	}
	h3 {
		font-size: 1.125rem;
		margin: 0;
	}
	p {
		margin: 0;
		max-width: 34ch;
	}
	.apps {
		display: grid;
		gap: 8px;
		width: 100%;
	}
	.apps a {
		min-height: 48px;
	}
	.other {
		margin-top: 4px;
	}
	.copy {
		gap: 8px;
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
