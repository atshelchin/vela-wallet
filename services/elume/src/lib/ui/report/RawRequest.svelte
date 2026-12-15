<!--
	@component
	Step ⑤'s raw data: the request as pasted (what a wallet would be handed),
	JSON indented, long hex wrapped, with a copy button for the exact text.
	For typed data (EIP-712) the message inside it follows, parsed and
	indented, with its own copy button. Nothing here interprets the request.
	On a narrow screen each block starts folded to six lines.
-->
<script lang="ts">
	import CopyButton from '../CopyButton.svelte';
	import { i18n } from '../i18n/index.svelte.ts';
	import { simpleOf } from '../i18n/simple/index.ts';
	import { unfoldedTypedData } from '../showcase/reading.ts';

	let { request }: { request: string } = $props();
	const m = $derived(simpleOf(i18n.code).raw);
	let expanded = $state({ raw: false, typed: false });

	/** The pasted text, indented when it is JSON; the same characters otherwise. */
	const shown = $derived.by(() => {
		const text = request.trim();
		try {
			return { text: JSON.stringify(JSON.parse(text), null, 2), formatted: true };
		} catch {
			return { text, formatted: false };
		}
	});
	/** Typed data: the message string inside params, parsed and indented. */
	const typed = $derived(unfoldedTypedData(request.trim()));
	const isLong = (text: string) => text.split('\n').length > 6 || text.length > 360;
</script>

{#snippet block(
	key: 'raw' | 'typed',
	name: string,
	note: string | null,
	text: string,
	copy: string,
	copyLabel: string
)}
	{@const long = isLong(text)}
	<div class="block" data-testid={key === 'raw' ? undefined : 'raw-typed'}>
		<p class="cap">
			<span class="name">{name}</span><CopyButton
				value={copy}
				what={i18n.t.common.code}
				label={copyLabel}
			/>
		</p>
		{#if note}<p class="note">{note}</p>{/if}
		<pre class:folded={long && !expanded[key]} lang="en"><code>{text}</code></pre>
		{#if long}
			<button
				type="button"
				class="more"
				aria-expanded={expanded[key]}
				onclick={() => (expanded[key] = !expanded[key])}
				>{expanded[key] ? m.collapse : m.expand}</button
			>
		{/if}
	</div>
{/snippet}

<section class="raw" data-testid="raw-request" aria-label={m.raw}>
	{@render block(
		'raw',
		m.raw,
		shown.formatted ? m.formatted : null,
		shown.text,
		request.trim(),
		m.copy
	)}
	{#if typed}
		{@render block('typed', m.typed, m.typedNote, typed, typed, m.copyTyped)}
	{/if}
</section>

<style>
	.raw {
		display: grid;
		gap: var(--space-4);
		min-width: 0;
	}
	.block {
		display: grid;
		gap: var(--space-2);
		min-width: 0;
	}
	.cap {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		font-size: var(--text-sm);
	}
	.name {
		font-weight: 620;
	}
	.note {
		color: var(--ink-3);
		font-size: var(--text-xs);
	}
	pre {
		margin: 0;
		padding: var(--space-3) var(--space-4);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface-2);
		color: var(--ink-2);
		font-size: var(--text-xs);
		line-height: 1.55;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		word-break: break-all;
		max-height: 36rem;
		overflow: auto;
	}
	.more {
		display: none;
		justify-self: start;
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent);
		font: inherit;
		font-size: var(--text-sm);
		cursor: pointer;
	}
	@media (max-width: 52rem) {
		pre.folded {
			max-height: calc(6 * 1.55em + 2 * var(--space-3));
			overflow: hidden;
			mask-image: linear-gradient(#000 70%, transparent);
		}
		.more {
			display: inline;
		}
	}
</style>
