<!--
	@component
	A section the core is still filling in: its current step, in the core's
	words, over a skeleton. Never shown as empty, never as "none".
-->
<script lang="ts">
	import { i18n } from '../i18n/index.svelte.ts';
	import { stepText } from '../i18n/steps.ts';

	let { step, lines = 3 }: { step: string; lines?: number } = $props();
	/** The step in the interface's language when there is an entry; the core's words under it. */
	const local = $derived(stepText(step, i18n.code));
</script>

<div class="pending">
	<p role="status" data-testid="progress">
		<span class="dot" aria-hidden="true"></span>{#if local}<span>{local}</span><span
				class="orig"
				lang="en">{step}</span
			>{:else}<span lang="en">{step}</span>{/if}
	</p>
	<div class="lines" aria-hidden="true">
		{#each { length: lines }, i (i)}
			<span class="skeleton" style:width="{92 - i * 17}%"></span>
		{/each}
	</div>
</div>

<style>
	.orig {
		display: block;
		color: var(--ink-3);
		font-size: var(--text-xs);
	}
	.pending {
		display: grid;
		gap: var(--space-3);
		padding: var(--space-3) 0;
	}
	p {
		display: flex;
		align-items: baseline;
		gap: 0.55rem;
		font-size: var(--text-sm);
		color: var(--ink-2);
	}
	.dot {
		flex: none;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 999px;
		background: var(--accent);
		animation: pulse 1.2s ease-in-out infinite;
		transform: translateY(-0.05rem);
	}
	@keyframes pulse {
		0%,
		100% {
			opacity: 0.35;
		}
		50% {
			opacity: 1;
		}
	}
	.lines {
		display: grid;
		gap: 0.55rem;
	}
</style>
