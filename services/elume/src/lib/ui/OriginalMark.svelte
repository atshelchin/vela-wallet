<!--
	@component
	Marks a block of the core's own English text when the interface is in
	another language, so nobody takes it for a translation.
-->
<script lang="ts">
	import { i18n } from './i18n/index.svelte.ts';

	/** `compact`: one short word, for a row's title. */
	let { compact = false }: { compact?: boolean } = $props();
</script>

{#if i18n.foreign}<span class="original" class:compact lang={i18n.locale.intl}
		>{compact ? i18n.t.meta.originalShort : i18n.t.meta.original}</span
	>{/if}

<style>
	.original {
		display: inline-block;
		margin: 0 0 0.3rem;
		padding: 0 0.4rem;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-sm);
		color: var(--ink-3);
		font-size: 0.68rem;
		font-weight: 600;
		letter-spacing: 0.02em;
		line-height: 1.5;
		vertical-align: middle;
	}
	.original.compact {
		margin: 0 0.4rem 0 0;
		vertical-align: 0.15em;
	}
</style>
