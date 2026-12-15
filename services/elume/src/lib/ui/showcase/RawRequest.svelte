<!--
	@component
	The request exactly as signed: its JSON-RPC text, monospace, long hex
	wrapped. For typed data, the message inside params[1] can be shown
	unfolded (only re-indented: the same JSON). Nothing here interprets it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import CopyButton from '../CopyButton.svelte';
	import { i18n } from '../i18n/index.svelte.ts';
	import { sc } from '../i18n/showcase/index.ts';
	import { unfoldedTypedData } from './reading.ts';

	let {
		request,
		heading = true,
		maxHeight = '32rem',
		collapsible = false,
		actions
	}: {
		request: string;
		/** Show the pane's title and the "raw" note. */
		heading?: boolean;
		/** The scroll box's height; the text itself is never cut. */
		maxHeight?: string;
		/** On narrow screens, folded to four lines under the reading, opened in place. */
		collapsible?: boolean;
		actions?: Snippet;
	} = $props();

	const s = $derived(sc.t.case);
	const unfolded = $derived(unfoldedTypedData(request));
	let view = $state<'verbatim' | 'unfolded'>('verbatim');
	const shown = $derived(view === 'unfolded' && unfolded ? unfolded : request);
	const uid = $props.id();
	let open = $state(false);
</script>

<section
	class="raw"
	class:collapsible
	class:open
	style:--max={maxHeight}
	aria-labelledby={heading ? `${uid}-h` : undefined}
	data-testid="raw-request"
>
	{#if heading}
		<header>
			<h2 id="{uid}-h">{s.rawTitle}</h2>
			<p class="sub">{s.rawSub}</p>
		</header>
	{/if}
	<div class="bar">
		{#if unfolded}
			<div class="seg" role="group" aria-label={s.rawTitle}>
				<button type="button" aria-pressed={view === 'verbatim'} onclick={() => (view = 'verbatim')}
					>{s.rawVerbatim}</button
				>
				<button type="button" aria-pressed={view === 'unfolded'} onclick={() => (view = 'unfolded')}
					>{s.rawUnfolded}</button
				>
			</div>
		{:else}
			<span class="lang mono">JSON-RPC</span>
		{/if}
		<span class="tools">
			{@render actions?.()}
			<CopyButton value={request} what={i18n.t.common.code} label={s.copyRequest} />
		</span>
	</div>
	{#if view === 'unfolded' && unfolded}<p class="note">{s.rawUnfoldedNote}</p>{/if}
	<!-- A scrolling box must be reachable by keyboard to be scrolled without a mouse. -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<pre class="text" id="{uid}-text" tabindex="0" aria-label={s.rawVerbatim}><code>{shown}</code
		></pre>
	{#if collapsible}
		<button
			type="button"
			class="unfold"
			aria-expanded={open}
			aria-controls="{uid}-text"
			onclick={() => (open = !open)}>{open ? s.rawFold : s.rawUnfold}</button
		>
	{/if}
</section>

<style>
	.raw {
		display: grid;
		gap: var(--space-3);
		min-width: 0;
	}
	header {
		display: grid;
		gap: 0.2rem;
	}
	h2 {
		font-size: var(--text-md);
		font-weight: 650;
	}
	.sub,
	.note {
		font-size: var(--text-sm);
		color: var(--ink-3);
		line-height: 1.45;
	}
	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
		flex-wrap: wrap;
	}
	.tools {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
	}
	.lang {
		font-size: var(--text-xs);
		color: var(--ink-3);
		letter-spacing: 0.04em;
	}
	.seg {
		display: inline-flex;
		padding: 2px;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface-2);
	}
	.seg button {
		min-height: 1.9rem;
		padding: 0 0.7rem;
		border: 0;
		border-radius: calc(var(--radius) - 2px);
		background: transparent;
		color: var(--ink-3);
		font-size: var(--text-sm);
		font-weight: 560;
		cursor: pointer;
	}
	.seg button[aria-pressed='true'] {
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--shadow-sm);
	}
	.text {
		max-height: var(--max);
		margin: 0;
		padding: var(--space-3) var(--space-4);
		overflow: auto;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface-2);
		color: var(--ink-2);
		font-size: 0.78rem;
		line-height: 1.55;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		word-break: break-all;
		tab-size: 2;
	}
	.unfold {
		display: none;
		justify-self: start;
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent);
		font-size: var(--text-sm);
		cursor: pointer;
	}
	@media (max-width: 64rem) {
		.collapsible .unfold {
			display: inline;
		}
		/* Four lines and the padding. */
		.collapsible:not(.open) .text {
			max-height: calc(4 * 1.55em + 2 * var(--space-3));
			overflow: hidden;
		}
		.collapsible .sub {
			display: none;
		}
	}
</style>
