<!--
	@component
	One expandable evidence section. The heading holds the toggle (the ARIA
	disclosure pattern), so the section stays a titled region even when
	closed. Closed content stays in the page (hidden="until-found"): find in
	page reaches it and opens it, and nothing in it is ever dropped.
-->
<script lang="ts">
	import { idPrefix } from './ids.ts';
	const P = idPrefix();
	import type { Snippet } from 'svelte';
	import Icon from '../Icon.svelte';
	import { useReport } from './context.svelte.ts';

	let {
		id,
		title,
		level = 3,
		testid,
		label,
		meta,
		tone,
		children
	}: {
		id: string;
		title: string;
		level?: 2 | 3 | 4;
		testid?: string;
		/** Accessible name of the region; default: the heading. */
		label?: string;
		/** A line under the title: status, counts in words. Stays visible. */
		meta?: Snippet;
		tone?: 'pending' | 'idle';
		children: Snippet;
	} = $props();

	const report = useReport();
	let local = $state(false);
	const open = $derived(report ? report.isOpen(id) : local);
	const setOpen = (value: boolean) => (report ? report.setOpen(id, value) : (local = value));
	const heading = $derived(`h${level}`);
</script>

<section
	class="panel"
	class:open
	data-panel={id}
	data-tone={tone}
	data-testid={testid}
	aria-label={label}
	aria-labelledby={label ? undefined : `${P}${id}-h`}
>
	<svelte:element this={heading} class="ph" id="{P}{id}-h"
		><button
			type="button"
			class="toggle"
			aria-expanded={open}
			aria-controls="{P}{id}-b"
			onclick={() => setOpen(!open)}
			><span class="title">{title}</span><span class="chev"><Icon name="chevron" /></span></button
		></svelte:element
	>
	{#if meta}<div class="meta">{@render meta()}</div>{/if}
	<div
		class="body"
		id="{P}{id}-b"
		hidden={open ? undefined : 'until-found'}
		onbeforematch={() => setOpen(true)}
	>
		{@render children()}
	</div>
</section>

<style>
	.panel {
		min-width: 0;
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--surface);
		box-shadow: var(--shadow-sm);
		transition: border-color var(--dur) var(--ease);
	}
	.panel:hover {
		border-color: var(--line-strong);
	}
	.ph {
		font-size: var(--text-md);
		font-weight: 620;
		margin: 0;
	}
	.toggle {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--space-4);
		width: 100%;
		padding: var(--space-4) var(--space-5);
		border: 0;
		border-radius: var(--radius-lg);
		background: none;
		color: var(--ink);
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.title {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.chev {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		margin-top: -0.05rem;
		border-radius: 999px;
		color: var(--ink-3);
		background: var(--surface-2);
		transition: transform var(--dur) var(--ease);
	}
	.open .chev {
		transform: rotate(180deg);
	}
	.meta {
		margin-top: calc(-1 * var(--space-3));
		padding: 0 var(--space-5) var(--space-4);
		font-size: var(--text-sm);
		color: var(--ink-3);
	}
	.body {
		padding: var(--space-2) var(--space-5) var(--space-5);
		border-top: 1px solid var(--line);
	}
	.body[hidden] {
		padding: 0;
		border: 0;
	}
	@media (max-width: 40rem) {
		.toggle {
			padding: var(--space-4);
		}
		.meta {
			padding: 0 var(--space-4) var(--space-4);
		}
		.body:not([hidden]) {
			padding: var(--space-2) var(--space-4) var(--space-4);
		}
	}
</style>
