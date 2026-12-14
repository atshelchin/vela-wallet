<!--
	@component
	A glossary term's two lines, opened in place (inline in the text it
	explains, laid out as a block).
-->
<script lang="ts">
	import { termOf } from '../i18n/glossary/index.ts';
	import { i18n } from '../i18n/index.svelte.ts';
	import { simpleOf } from '../i18n/simple/index.ts';

	let { key, id, onclose }: { key: string; id?: string; onclose: () => void } = $props();
	const term = $derived(termOf(key, i18n.code));
</script>

{#if term}<span class="note" {id} role="note"
		><strong>{term.forms[0]}</strong><span class="say">{term.say}</span><button
			type="button"
			class="x"
			onclick={onclose}>{simpleOf(i18n.code).glossary.close}</button
		></span
	>{/if}

<style>
	.note {
		display: grid;
		gap: 0.2rem;
		margin: var(--space-2) 0;
		padding: var(--space-2) var(--space-3);
		border-left: 2px solid var(--accent-line, var(--line-strong));
		border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
		background: var(--surface-2);
		color: var(--ink-2);
		font-size: var(--text-sm);
		font-weight: 400;
		line-height: 1.5;
		text-align: left;
	}
	strong {
		color: var(--ink);
		font-weight: 620;
	}
	.x {
		justify-self: start;
		padding: 0;
		border: 0;
		background: none;
		color: var(--ink-3);
		font: inherit;
		font-size: var(--text-xs);
		cursor: pointer;
	}
	.x:hover {
		color: var(--accent);
	}
</style>
