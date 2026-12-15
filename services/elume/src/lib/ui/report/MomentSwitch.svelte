<!--
	@component
	A transaction entered by its hash: which state its re-run reads, chosen in two segments
	(上链前一刻 / 假如现在发送), with that state as a short phrase beside them (the attention
	style when it is not the state just before the transaction); "if sent now", the preface in one
	line: already mined, its nonce used, a repeated call can fail. The core's full sentences are
	step ①'s. It takes the place of the "state at" chip: the moment owns the state for a mined
	input.
-->
<script lang="ts">
	import { i18n } from '../i18n/index.svelte.ts';
	import { minedWordsOf, type MinedView } from '../result/mined.ts';
	import { groupedNumber, minedCardOf, minedCardWordsOf } from '../result/mined-card.ts';

	let {
		mined,
		onmoment
	}: {
		mined: MinedView;
		/** Runs it again at the other moment (a live view only). */
		onmoment?: (moment: 'BeforeMined' | 'Now') => void;
	} = $props();
	const w = $derived(minedWordsOf(i18n.code));
	const cw = $derived(minedCardWordsOf(i18n.code));
	const intl = $derived(i18n.locale.intl);
	const c = $derived(minedCardOf(mined, intl));
	const n = (x: string | null) => groupedNumber(x, intl);
	const phrase = $derived(
		c.moment.kind === 'before'
			? cw.moment.before
			: c.moment.kind === 'blockStart'
				? cw.moment.blockStart(n(c.moment.block), n(c.moment.n))
				: c.moment.kind === 'unread'
					? cw.moment.unread
					: c.moment.kind === 'now'
						? cw.moment.now(n(c.moment.block))
						: null
	);
	/** A transaction not yet mined runs "now" only: the other segment is not offered. */
	const pending = $derived(mined.status === 'Pending');
</script>

<div class="moment" data-testid="moment">
	<div class="switch" role="group" aria-label={w.switchLabel}>
		<span class="k">{w.moment}</span>
		{#each [['BeforeMined', w.before], ['Now', w.now]] as const as [m, label] (m)}
			<button
				type="button"
				data-testid="moment-{m === 'Now' ? 'now' : 'before'}"
				aria-pressed={mined.momentRun === m}
				disabled={!onmoment || mined.momentRun === m || (pending && m === 'BeforeMined')}
				onclick={() => onmoment?.(m)}>{label}</button
			>
		{/each}
		{#if phrase}<span class="phrase" class:attn={c.moment.attention} data-testid="moment-phrase"
				>{phrase}</span
			>{/if}
	</div>
	<!-- What the two segments do, in one line (u23 D9). -->
	<p class="preface" data-testid="moment-explain">{w.switchExplain}</p>
	{#if c.preface}<p class="preface" data-testid="moment-preface">
			{cw.preface(
				n(c.preface.block),
				{ kind: c.preface.status, label: cw.status[c.preface.status] },
				n(c.preface.nonce)
			)}
		</p>{/if}
</div>

<style>
	.moment {
		display: grid;
		gap: 0.25rem;
		margin: 0 0 var(--space-2);
		font-size: var(--text-sm);
	}
	.switch {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem;
	}
	.k {
		color: var(--ink-3);
		margin-inline-end: 0.25rem;
	}
	.phrase {
		margin-inline-start: 0.25rem;
		color: var(--ink-2);
	}
	/* Not the state just before it, or "if sent now": the attention level, never red. */
	.phrase.attn,
	.preface {
		padding: 0.1rem var(--space-2);
		border-left: 3px solid var(--attention);
		border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
		background: var(--attention-bg);
		color: var(--ink);
		font-weight: 600;
	}
	.preface {
		margin: 0;
		line-height: 1.45;
	}
	button {
		font: inherit;
		padding: 0.15rem 0.6rem;
		border: 1px solid var(--line-strong);
		border-radius: 999px;
		background: transparent;
		color: inherit;
		cursor: pointer;
	}
	button[aria-pressed='true'] {
		background: var(--ink);
		color: var(--surface);
		border-color: var(--ink);
		cursor: default;
	}
	button:disabled:not([aria-pressed='true']) {
		opacity: 0.5;
		cursor: not-allowed;
	}
</style>
