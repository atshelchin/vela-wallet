<!--
	@component
	A called function's arguments, compact, under its sentence (Simple): name ·
	value, addresses with their identicon and the core's note ("就是你自己"),
	32-byte values shortened with copy, numbers grouped. Six rows, then "N more".
	For a contract nobody has described, this table is the answer.
	`full` (a step's digest): every argument with its type, every value whole
	and wrapped — an address in full, never shortened — a tap copies it; "你"
	where the core's note says it is the sender.
-->
<script lang="ts">
	import Identicon from '../identity/Identicon.svelte';
	import { copyText } from '../announce.svelte.ts';
	import { readable } from '#lib/format/amount.ts';
	import { short4 } from '#lib/brief/index.ts';
	import { i18n } from '../i18n/index.svelte.ts';
	import { simpleOf } from '../i18n/simple/index.ts';
	import { layerWordsOf } from '../result/headlines.ts';
	import { overviewWordsOf } from '../result/words.ts';
	/** Hex longer than 128 bytes: shown by its first line and its size, whole on asking. */
	const isLongHex = (v: string) => /^0x[0-9a-fA-F]*$/.test(v) && v.length > 2 + 2 * 128;

	export interface Arg {
		name: string;
		ty: string;
		value: string;
		note?: string | null;
		/** An address's name (its card's, or a list's): beside its identicon, the short address after. */
		named?: string | null;
		/** The core's note says it is the sender (the one signing). */
		you?: boolean;
		/**
		 * The core's note on the number: its low 160 bits are the sender's address (an address packed
		 * with flags). Said with its grade: an interpretation of the number, not a fact.
		 */
		lowBitsSender?: boolean;
	}
	let {
		args,
		source = null,
		full = false
	}: { args: Arg[]; source?: string | null; full?: boolean } = $props();
	const SHOWN = 6;
	let all = $state(false);
	const m = $derived(simpleOf(i18n.code));
	const intl = $derived(i18n.locale.intl);
	const isAddress = (v: string) => /^0x[0-9a-fA-F]{40}$/.test(v);
	const isWord = (v: string) => /^0x[0-9a-fA-F]{64}$/.test(v);
	const isNumber = (ty: string, v: string) => /^u?int\d*$/.test(ty) && /^\d+$/.test(v);
	/** An array the core summarises by its length ("3 items"): the count, said in the locale. */
	const items = (ty: string, v: string): number | null => {
		const n = /\[\d*\]$/.test(ty) ? /^(\d+) items?$/.exec(v) : null;
		return n ? Number(n[1]) : null;
	};
	const shown = $derived(all || full ? args : args.slice(0, SHOWN));
	const you = $derived(i18n.t.common.you);
	const lowBits = $derived(layerWordsOf(i18n.code).digest.lowBitsSender);
	const rawValue = $derived(layerWordsOf(i18n.code).digest.rawValue);
	const interpretation = $derived(overviewWordsOf(i18n.code).grade.interpretation);
</script>

<div class="args" class:full data-testid="arg-table">
	<!-- The decoded value as the call carries it: said once, for the column (readings are notes). -->
	{#if full}<p class="cap" data-testid="arg-raw-caption">{rawValue}</p>{/if}
	<dl>
		{#each shown as a, i (i)}
			<div class="row">
				<dt lang="en">
					{a.name || m.failure.arg(i + 1)}{#if full}<span class="ty">{a.ty}</span>{/if}
				</dt>
				<dd>
					{#if full && isLongHex(a.value)}<!-- A long byte string: its first line and its size,
						     the whole of it on asking (copyable). -->
						<details class="blob" data-testid="arg-blob">
							<summary
								><span lang="en" class="mono">{a.value.slice(0, 2 + 2 * 32)}…</span><span
									class="size"
									>{layerWordsOf(i18n.code).digest.bytesOf((a.value.length - 2) / 2)}</span
								></summary
							><button
								type="button"
								class="word whole"
								onclick={() => copyText(a.value, a.name || a.ty)}
								><span lang="en">{a.value}</span></button
							>
						</details>{:else if full && !isAddress(a.value)}<button
							type="button"
							class="word whole"
							title={a.value}
							onclick={() => copyText(a.value, a.name || a.ty)}
							>{#if items(a.ty, a.value) != null}<span>{m.arrayItems(items(a.ty, a.value)!)}</span
								>{:else}<span lang="en" class:num={isNumber(a.ty, a.value)}
									>{isNumber(a.ty, a.value) ? readable(a.value, intl).full : a.value}</span
								>{/if}</button
						>{#if isNumber(a.ty, a.value) && /^\d{25,}$/.test(a.value)}<!-- A long integer: its hex too, copyable. --><button
								type="button"
								class="word whole hex"
								title={`0x${BigInt(a.value).toString(16)}`}
								onclick={() => copyText(`0x${BigInt(a.value).toString(16)}`, a.name || a.ty)}
								><span lang="en">0x{BigInt(a.value).toString(16)}</span></button
							>{/if}{:else if full && isAddress(a.value)}<span class="addr" title={a.value}
							><span class="head"
								><Identicon address={a.value} size={14} />{#if a.named}<span class="name" lang="en"
										>{a.named}</span
									>{/if}</span
							><button
								type="button"
								class="word whole"
								data-testid="arg-address"
								onclick={() => copyText(a.value, a.name || a.ty)}
								><span lang="en">{a.value}</span></button
							></span
						>{:else if isAddress(a.value)}<span class="addr" title={a.value}
							><span class="head"
								><Identicon address={a.value} size={14} />{#if a.named}<span class="name" lang="en"
										>{a.named}</span
									>{:else}<span class="mono" lang="en">{short4(a.value)}</span>{/if}</span
							>{#if a.named}<span class="mono muted" lang="en">{short4(a.value)}</span>{/if}</span
						>{:else if isWord(a.value)}<button
							type="button"
							class="word"
							title={a.value}
							onclick={() => copyText(a.value, a.name || a.ty)}
							><span lang="en">{a.value.slice(0, 10)}…{a.value.slice(-6)}</span></button
						>{:else if isNumber(a.ty, a.value)}<span class="num"
							>{readable(a.value, intl).text}</span
						>{:else if items(a.ty, a.value) != null}<span
							>{m.arrayItems(items(a.ty, a.value)!)}</span
						>{:else}<span lang="en">{a.value}</span>{/if}
					{#if a.you}<span class="you">{you}</span>{/if}
					{#if a.note}<span class="note">{a.note}</span>{/if}
					{#if a.lowBitsSender}<span class="note" data-testid="arg-low-bits"
							>{lowBits}<span class="grade" data-grade="interpretation">{interpretation}</span
							></span
						>{/if}
				</dd>
			</div>
		{/each}
	</dl>
	{#if args.length > SHOWN && !full}
		<button type="button" class="more" aria-expanded={all} onclick={() => (all = !all)}
			>{all ? m.fewer : m.moreArgs(args.length - SHOWN)}</button
		>
	{/if}
	{#if source}<p class="source">{source}</p>{/if}
</div>

<style>
	.cap {
		margin: 0;
		color: var(--ink-3);
		font-size: var(--text-xs);
		text-align: right;
	}
	/* A note graded as an interpretation: its grade word beside it, in neutral ink. */
	.grade {
		margin-left: 0.35em;
		padding: 0 0.25em;
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		font-size: var(--text-xs);
	}
	.args {
		display: grid;
		gap: var(--space-2);
		padding: var(--space-3);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface-2);
	}
	dl {
		display: grid;
		gap: 0.3rem;
		margin: 0;
	}
	.row {
		display: grid;
		grid-template-columns: minmax(5rem, auto) minmax(0, 1fr);
		gap: 0 var(--space-3);
		font-size: var(--text-sm);
	}
	dt {
		color: var(--ink-3);
		font-family: var(--font-mono);
	}
	dd {
		display: flex;
		flex-wrap: wrap;
		gap: 0 0.5rem;
		margin: 0;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	/* Identicon and name on one line, the short address after them (muted), wrapping only when full. */
	.addr {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 0.45rem;
		min-width: 0;
	}
	.addr .head {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		min-width: 0;
	}
	.name {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.mono {
		font-family: var(--font-mono);
	}
	.mono.muted {
		color: var(--ink-3);
		font-size: var(--text-xs);
		white-space: nowrap;
	}
	.word {
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		font-family: var(--font-mono);
		cursor: copy;
	}
	.num {
		font-variant-numeric: tabular-nums;
	}
	.ty {
		margin-left: 0.4em;
		color: var(--ink-3);
		font-size: var(--text-xs);
	}
	.full .row {
		grid-template-columns: minmax(0, 34%) minmax(0, 1fr);
	}
	.full dt {
		overflow-wrap: anywhere;
	}
	.full .ty {
		display: block;
		margin-left: 0;
	}
	@media (max-width: 40rem) {
		.blob summary {
			display: flex;
			flex-wrap: wrap;
			gap: 0 0.4rem;
			cursor: pointer;
			overflow-wrap: anywhere;
		}
		.blob .size {
			color: var(--ink-3);
			font-size: var(--text-xs);
		}
		/* Phone: the name and type over the value, the value the full width. */
		.full .row {
			grid-template-columns: minmax(0, 1fr);
			padding: 0.15rem 0;
		}
		.full .ty {
			display: inline;
			margin-left: 0.4em;
		}
	}
	.whole {
		text-align: left;
		overflow-wrap: anywhere;
		word-break: break-all;
	}
	.whole .num {
		word-break: normal;
	}
	.you {
		padding: 0 0.3rem;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-sm);
		color: var(--ink-2);
		font-size: var(--text-xs);
	}
	.note {
		color: var(--ink-2);
	}
	.more {
		justify-self: start;
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent);
		font: inherit;
		font-size: var(--text-sm);
		cursor: pointer;
	}
	.source {
		margin: 0;
		color: var(--ink-3);
		font-size: var(--text-sm);
	}
</style>
