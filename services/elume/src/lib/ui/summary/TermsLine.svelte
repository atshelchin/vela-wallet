<!--
	@component
	The jargon a step's headline uses (u23 D7), each a dotted term that opens its two lines in
	place: the headline is a button (a term cannot sit inside it), so its terms sit at the top of
	the opened step. Nothing when the headline uses none.
-->
<script lang="ts">
	import { glossed, JARGON, termOf } from '../i18n/glossary/index.ts';
	import { i18n } from '../i18n/index.svelte.ts';
	import { simpleOf } from '../i18n/simple/index.ts';
	import TermNote from './TermNote.svelte';

	let { text }: { text: string } = $props();
	const terms = $derived(
		glossed(text, i18n.code, 4, (key) => JARGON.has(key)).filter(
			(s): s is { text: string; term: string } => !!s.term && !!termOf(s.term, i18n.code)
		)
	);
	let open: string | null = $state(null);
	const id = $props.id();
</script>

{#if terms.length}
	<p class="terms" data-testid="step-terms">
		<span class="k">{simpleOf(i18n.code).glossary.terms}</span>{#each terms as s, i (s.term)}{#if i}<span
					aria-hidden="true"> · </span
				>{/if}<button
				type="button"
				class="term"
				aria-expanded={open === s.term}
				aria-controls="{id}-term"
				onclick={() => (open = open === s.term ? null : s.term)}>{s.text}</button
			>{/each}
	</p>
	{#if open}<TermNote id="{id}-term" key={open} onclose={() => (open = null)} />{/if}
{/if}

<style>
	.terms {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.3rem;
		margin: 0 0 var(--space-2);
		color: var(--ink-3);
		font-size: var(--text-sm);
	}
	.k {
		margin-right: 0.2rem;
	}
	.term {
		padding: 0;
		border: 0;
		background: none;
		color: var(--ink-2);
		font: inherit;
		text-decoration: underline dotted;
		text-underline-offset: 0.22em;
		text-decoration-thickness: 1.5px;
		cursor: help;
	}
	.term[aria-expanded='true'] {
		text-decoration-color: var(--accent);
	}
</style>
