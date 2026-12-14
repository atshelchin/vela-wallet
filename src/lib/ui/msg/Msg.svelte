<!--
	@component
	One of the core's messages (core round 24), worded in the reader's language: addresses as
	chips (the whole address on tap), identifiers and hex as code, a third party's words quoted
	and isolated (`Quote`, its writer named in the title), the rest the locale's own sentence.
-->
<script lang="ts">
	import Addr from '../Addr.svelte';
	import Quote from '../text/Quote.svelte';
	import { msgParts } from './render.ts';
	import type { Msg } from './types.ts';
	import type { LangKey } from '#lib/locale/registry.ts';

	import { foldedWords } from './render.ts';

	let { msg, code, intl }: { msg: Msg; code: LangKey; intl: string } = $props();
	const parts = $derived(msgParts(msg, code, intl));
	/** Folded raw detail opened, by part index. */
	let opened: Record<number, boolean> = $state({});
</script>

{#each parts as p, i (i)}{#if p.kind === 'address'}<Addr
			value={p.address}
		/>{:else if p.kind === 'code'}<code lang="en" title={p.full === p.text ? undefined : p.full}
			>{p.text}</code
		>{:else if p.kind === 'quote'}<Quote
			text={p.text}
			by={p.by}
			marked={p.marked}
		/>{:else if p.kind === 'amount'}<span
			class="amount"
			class:long={p.text.length > 24}
			title={p.full}>{p.text}</span
		>{:else if p.kind === 'name'}<span translate="no">{p.text}</span>{:else if p.kind === 'folded'}{p.text}
		<button
			type="button"
			class="fold"
			aria-expanded={!!opened[i]}
			data-testid="msg-folded"
			onclick={() => (opened = { ...opened, [i]: !opened[i] })}
			>{foldedWords(code).detail}</button
		>{#if opened[i]}<span class="raw" lang="en">{p.full}</span>{/if}{:else}{p.text}{/if}{/each}

<style>
	code {
		font-family: var(--font-mono);
		font-size: 0.92em;
		overflow-wrap: anywhere;
	}
	.amount {
		white-space: nowrap;
	}
	.fold {
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent);
		font: inherit;
		font-size: 0.92em;
		text-decoration: underline;
		text-underline-offset: 0.2em;
		cursor: pointer;
	}
	.raw {
		display: block;
		margin-top: 0.25rem;
		color: var(--ink-3);
		font-family: var(--font-mono);
		font-size: 0.85em;
		overflow-wrap: anywhere;
	}
	/* A raw amount of many digits (2^256 − 1 in a language's grouping) may break: it is a figure to
	   copy, not a phrase to keep on one line. */
	.amount.long {
		white-space: normal;
		overflow-wrap: anywhere;
	}
</style>
