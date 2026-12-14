<!--
	@component
	An amount as people read it (grouped, cut short, never rounded), with a
	dotted underline when digits are hidden. Hover shows the exact value; a tap
	copies it; its accessible name is the exact value.
-->
<script lang="ts">
	import { copyText } from '../announce.svelte.ts';
	import { i18n } from '../i18n/index.svelte.ts';
	import { readable } from './amount.ts';

	let {
		value,
		unit = '',
		exact = false
	}: {
		value: string;
		unit?: string;
		/** Show every digit (the details page). */ exact?: boolean;
	} = $props();
	const shown = $derived(readable(value, i18n.locale.intl));
	const label = $derived(unit ? `${shown.full} ${unit}` : shown.full);
	let copied = $state(false);
	async function copy() {
		if (await copyText(shown.full, i18n.t.amount.what)) {
			copied = true;
			setTimeout(() => (copied = false), 1200);
		}
	}
</script>

{#if shown.numeric}<button
		type="button"
		class="amount"
		class:cut={shown.cut && !exact}
		class:copied
		title={label}
		aria-label={i18n.t.amount.copy(label)}
		onclick={copy}>{exact ? shown.full : shown.text}</button
	>{:else}<span class="amount plain">{value}</span>{/if}

<style>
	.amount {
		display: inline;
		padding: 0;
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		color: inherit;
		font: inherit;
		font-variant-numeric: tabular-nums;
		cursor: copy;
		white-space: nowrap;
	}
	.amount.plain {
		cursor: auto;
		white-space: normal;
	}
	.amount:hover:not(.plain) {
		background: var(--surface-2);
	}
	.amount.copied {
		background: var(--accent-soft);
	}
	/* Digits hidden: a dotted underline is the only sign; a tap copies the exact value. */
	.amount.cut {
		text-decoration: underline dotted;
		text-decoration-color: var(--ink-3);
		text-decoration-thickness: 1.5px;
		text-underline-offset: 0.2em;
	}
</style>
