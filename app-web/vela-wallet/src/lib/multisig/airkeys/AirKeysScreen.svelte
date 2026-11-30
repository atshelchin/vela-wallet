<script lang="ts">
	/**
	 * A screen of the AirKeys exchange (spec 110 I4): the whole window, over
	 * every sheet — a code fills it, a camera's picture fills it. One line on
	 * top, the body, the buttons below. Escape is its own (Cancel), never the
	 * sheet's underneath.
	 */
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		/** One line under the title (who is asked, what to do). */
		line?: string;
		/** Small, under the line: an address in full. */
		sub?: string;
		onclose: () => void;
		children: Snippet;
		footer: Snippet;
		testid?: string;
	}

	let { title, line, sub, onclose, children, footer, testid }: Props = $props();

	let panel = $state<HTMLElement | null>(null);

	$effect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (event.key !== 'Escape' || event.isComposing) return;
			event.preventDefault();
			event.stopImmediatePropagation();
			onclose();
		};
		window.addEventListener('keydown', onKey, { capture: true });
		const before = document.activeElement as HTMLElement | null;
		panel?.focus();
		return () => {
			window.removeEventListener('keydown', onKey, { capture: true });
			before?.focus?.();
		};
	});
</script>

<div
	class="screen"
	role="dialog"
	aria-modal="true"
	aria-label={title}
	tabindex="-1"
	bind:this={panel}
	data-testid={testid}
>
	<header>
		<h2>{title}</h2>
		{#if line}<p class="line">{line}</p>{/if}
		{#if sub}<p class="sub">{sub}</p>{/if}
	</header>
	<div class="body">
		{@render children()}
	</div>
	<footer>
		{@render footer()}
	</footer>
</div>

<style>
	.screen {
		position: fixed;
		inset: 0;
		z-index: 100;
		display: flex;
		flex-direction: column;
		background: #0b0d10;
		color: #f2f4f7;
		outline: none;
		padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom)
			env(safe-area-inset-left);
	}

	header {
		padding: 36px var(--space-5, 20px) var(--space-2, 8px);
		text-align: center;
	}

	h2 {
		margin: 0;
		font-size: calc(var(--text-lg, 18px) * var(--text-scale, 1));
		font-weight: var(--weight-semibold, 600);
	}

	.line {
		margin: var(--space-1, 4px) 0 0;
		font-size: calc(var(--text-base, 15px) * var(--text-scale, 1));
		color: #c5cad3;
		overflow-wrap: anywhere;
	}

	.sub {
		margin: 2px 0 0;
		font-family: var(--font-mono, ui-monospace, monospace);
		font-size: calc(var(--text-sm, 13px) * var(--text-scale, 1));
		color: #8f97a3;
		overflow-wrap: anywhere;
	}

	.body {
		flex: 1 1 auto;
		min-height: 0;
		display: flex;
		flex-direction: column;
		align-items: stretch;
	}

	footer {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: var(--space-2, 8px);
		padding: var(--space-3, 12px) var(--space-5, 20px) var(--space-5, 20px);
		max-width: 480px;
		width: 100%;
		margin: 0 auto;
		box-sizing: border-box;
	}
</style>
