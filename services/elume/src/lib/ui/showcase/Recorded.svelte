<!--
	@component
	Which chain state a recorded reading was computed on, led by the
	incident's own date and block; when it was recorded, small; why the
	position is not the incident's own (in plain words, the core's own text
	under them); and "Run it live".
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import Icon from '../Icon.svelte';
	import { CHAIN_NAMES } from '../chains.ts';
	import { encodeInspection } from '../deeplink.ts';
	import { i18n } from '../i18n/index.svelte.ts';
	import { asideOf } from '../sep.ts';
	import { sc } from '../i18n/showcase/index.ts';
	import { positionWhy, stateUsed, unpinnedCards } from './reading.ts';
	import type { Snapshot } from './snapshot.ts';

	let {
		snapshot,
		compact = false,
		more
	}: {
		snapshot: Snapshot;
		compact?: boolean;
		/** More about this recording, inside "About this recording" (the case page's rebuild notes). */
		more?: Snippet;
	} = $props();
	const s = $derived(sc.t.case);
	const at = $derived(snapshot.at);
	// The incident's own date is "What happened"'s, right above: beside the block's state it read
	// as that block's date (an approval signed the day before the loss), so it is not repeated (u23 D9).
	const date: string | null = null;
	/** Exactly what the report says it used: its own "State read at" (or "Read at"). */
	const used = $derived(stateUsed(snapshot));
	const state = $derived(
		used.kind === 'before-tx'
			? s.stateTx(used.block, used.index)
			: used.kind === 'block-start'
				? s.stateBlock(used.block, used.missing)
				: used.kind === 'after-block'
					? s.stateAfter(used.block)
					: s.stateNone
	);
	/** Without a date before it, the state line starts the sentence: its first letter capitalised. */
	const sentenceStart = (t: string) =>
		t ? t.charAt(0).toLocaleUpperCase(i18n.locale.intl) + t.slice(1) : t;
	/** The case asked for the incident's own position and the report is not there. */
	const moved = $derived(!!at.wanted && used.kind !== 'before-tx');
	const why = $derived(positionWhy(snapshot));
	/** Only where the report has a contract card it read on today's chain, not at its position. */
	const contractsNow = $derived(
		used.kind !== 'none' && snapshot.at.position !== 'latest' && unpinnedCards(snapshot) > 0
	);
	const whyText = $derived(
		!why
			? null
			: why.kind === 'no-tx'
				? s.whyNoTx(why.method, CHAIN_NAMES[why.chain] ?? why.chain)
				: why.kind === 'partial'
					? s.whyPartial(why.count, why.hosts)
					: s.whyOther
	);
	const live = $derived(
		`${i18n.href(resolve('/inspect'))}#${encodeInspection({
			request: snapshot.request,
			chain: snapshot.input.chain ?? undefined,
			at: at.value ?? undefined,
			appData: snapshot.input.appData ?? undefined
		})}`
	);
</script>

<div class="recorded" class:compact data-testid="recorded">
	<div class="where">
		<p class="state" data-testid="recorded-state">
			{#if date}<span class="date">{date}</span><span aria-hidden="true" class="sep"
					>&nbsp;·&nbsp;</span
				>{/if}<span>{date ? state : sentenceStart(state)}</span>{#if moved}<span class="moved"
					>{asideOf(i18n.code, s.notIncidentPosition)}</span
				>{/if}
		</p>
		<p class="when">{s.recorded(snapshot.recordedAt)}</p>
	</div>
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
	<a class="btn small" href={live} title={s.runLiveHint} data-testid="run-live">
		{s.runLive}
		<Icon name="arrow" size={14} />
	</a>
	<!-- What it will do, in sight (u23 D9): the same block, read live; never "now" as "today". -->
	<p class="live-hint" data-testid="run-live-hint">{s.runLiveHint}</p>
	{#if !compact && (contractsNow || whyText || more)}
		<details class="why" data-testid="recorded-why">
			<summary>{s.aboutRecording}</summary>
			{#if whyText}<p data-testid="recorded-why-text">{whyText}</p>{/if}
			{#if contractsNow}
				<p data-testid="contracts-now">{s.contractsNow}</p>
			{/if}
			{#if whyText && at.note}
				<p class="core">
					<!-- The label already says these are the core's own words: no second mark. -->
					<span class="label">{s.original}</span>
					<span lang="en">{at.note}</span>
				</p>
			{/if}
			{@render more?.()}
		</details>
	{/if}
</div>

<style>
	.live-hint {
		margin: 0;
		color: var(--ink-3);
		font-size: var(--text-xs);
		line-height: 1.45;
	}
	.recorded {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2) var(--space-3);
	}
	.where {
		display: grid;
		gap: 0.1rem;
		min-width: 0;
	}
	.state {
		font-size: var(--text-sm);
		color: var(--ink-2);
	}
	.date {
		font-weight: 650;
		color: var(--ink);
	}
	.moved {
		color: var(--ink-3);
	}
	.when {
		font-size: var(--text-xs);
		color: var(--ink-3);
	}
	.why {
		flex-basis: 100%;
		font-size: var(--text-sm);
		color: var(--ink-2);
	}
	.why summary {
		cursor: pointer;
		width: fit-content;
		color: var(--ink-3);
	}
	.why p {
		margin-top: var(--space-1);
	}
	.core {
		font-size: var(--text-xs);
		color: var(--ink-3);
		overflow-wrap: anywhere;
	}
	.label {
		margin-right: 0.35rem;
		font-weight: 600;
	}
</style>
