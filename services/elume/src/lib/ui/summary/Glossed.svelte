<!--
	@component
	Text with the glossary's terms dotted-underlined (Simple mode). Tapping a
	term opens two lines about it right there, under the text (or, with
	`box={false}`, wherever the parent shows `open`).
-->
<script lang="ts">
	import { glossed, PLAIN_IN_HEADLINE, termOf } from '../i18n/glossary/index.ts';
	import { i18n } from '../i18n/index.svelte.ts';
	import TermNote from './TermNote.svelte';
	import { glossSeen } from './glossSeen.ts';
	import Unbroken from '../text/Unbroken.svelte';

	let {
		text,
		open = $bindable(null),
		box = true,
		headline = false,
		only
	}: {
		text: string;
		/** The open term's key. */
		open?: string | null;
		/** Show the open term's lines here, after the text. */
		box?: boolean;
		/** In the headline: the basic words (signature, simulation, nonce) stay plain. */
		headline?: boolean;
		/** Only these terms are marked (the card's jargon, u23 D7); the rest stays plain. */
		only?: ReadonlySet<string>;
	} = $props();
	/** A term is underlined once per screen: where it first appears in the document. */
	const seen = glossSeen();
	const order = seen?.order() ?? 0;
	// Register this text's terms as it is created, before any later text renders (document order).
	// svelte-ignore state_referenced_locally
	if (seen)
		for (const s of glossed(text, i18n.code))
			if (s.term && (!only || only.has(s.term))) seen.first(s.term, order);
	const segments = $derived(
		glossed(
			text,
			i18n.code,
			3,
			(key) =>
				(!only || only.has(key)) &&
				!(headline && PLAIN_IN_HEADLINE.has(key)) &&
				(!seen || seen.first(key, order))
		)
	);
	const id = $props.id();
</script>

{#each segments as s, i (i)}{#if s.term}<button
			type="button"
			class="term"
			aria-expanded={open === s.term}
			aria-controls="{id}-term"
			onclick={() => (open = open === s.term ? null : s.term!)}>{s.text}</button
		>{:else}<Unbroken
			text={s.text}
		/>{/if}{/each}{#if box && open && termOf(open, i18n.code)}<TermNote
		id="{id}-term"
		key={open}
		onclose={() => (open = null)}
	/>{/if}

<style>
	.term {
		display: inline;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		text-decoration: underline dotted;
		text-decoration-color: color-mix(in oklab, currentColor 55%, transparent);
		text-underline-offset: 0.22em;
		text-decoration-thickness: 1.5px;
		cursor: help;
	}
	.term:hover,
	.term[aria-expanded='true'] {
		text-decoration-color: var(--accent);
	}
</style>
