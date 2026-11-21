<!--
	@component
	A value from the report. A long hex value (address, hash, calldata) is
	middle-truncated only when it does not fit: the full value stays in the
	DOM (for copy, find, and assistive tech, which read it whole) and in the
	tooltip, and the copy button copies it exactly. Anything else is text.
-->
<script lang="ts">
	import CopyButton from './CopyButton.svelte';
	import Text from './Text.svelte';

	let {
		value,
		what,
		copy = undefined
	}: {
		value: string;
		what?: string;
		/** Show a copy button; default: for hex values. */
		copy?: boolean;
	} = $props();

	const hex = $derived(/^0x[0-9a-fA-F]{16,}$/.test(value));
	const long = $derived(hex && value.length > 66);
	// The tail stays visible; the head gives way first.
	const cut = $derived(hex ? Math.max(value.length - (long ? 8 : 6), 0) : 0);
	const showCopy = $derived(copy ?? hex);
	let expanded = $state(false);
</script>

{#if hex}<span class="wrap"
		><span class="hexval" class:expanded title={value}
			>{#if long}<button
					type="button"
					class="toggle"
					aria-expanded={expanded}
					onclick={() => (expanded = !expanded)}
					><span class="head">{value.slice(0, cut)}</span><span class="tail"
						>{value.slice(cut)}</span
					></button
				>{:else}<span class="head">{value.slice(0, cut)}</span><span class="tail"
					>{value.slice(cut)}</span
				>{/if}</span
		>{#if showCopy}<CopyButton {value} {what} />{/if}</span
	>{:else}<span class="text"><Text text={value} /></span>{#if showCopy}<CopyButton
			{value}
			{what}
		/>{/if}{/if}

<style>
	.wrap {
		display: inline-flex;
		align-items: center;
		gap: 0.15rem;
		min-width: 0;
		max-width: 100%;
		vertical-align: bottom;
	}
	.hexval {
		display: inline-flex;
		min-width: 0;
		max-width: 100%;
		vertical-align: bottom;
		font-family: var(--font-mono);
		font-size: 0.88em;
		font-variant-ligatures: none;
	}
	.toggle {
		display: inline-flex;
		min-width: 0;
		max-width: 100%;
		padding: 0;
		border: 0;
		background: none;
		font: inherit;
		color: inherit;
		text-align: left;
		cursor: pointer;
	}
	.head {
		min-width: 2ch;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.tail {
		flex: none;
		white-space: nowrap;
	}
	.wrap:has(.expanded) {
		display: inline;
	}
	.expanded,
	.expanded .toggle {
		display: inline;
		max-width: none;
	}
	.expanded .head,
	.expanded .tail {
		white-space: normal;
		word-break: break-all;
	}
	.text {
		overflow-wrap: anywhere;
		white-space: pre-wrap;
	}
</style>
