<!--
	@component
	Step ④'s AI block (Contract 7): before sign-in ONE line, one button and a
	"details" disclosure; on another origin, where to sign in instead; signed in,
	one quiet line while it runs, then the 1–3 sentences with their cite chips,
	or ONE line when none could be verified (not charged). No explanation (none
	recorded, or `nothing_to_add` from a run by itself): no block at all; asked
	for and `nothing_to_add`, one quiet line. The label "AI 解释" only over
	sentences. Its own error boundary: nothing in it (an answer it cannot
	render) takes the report down; it fails as one line.
-->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { SPACE } from '../sep.ts';
	import { i18n } from '../i18n/index.svelte.ts';
	import ExplainNote from '../ai/ExplainNote.svelte';
	import RecordedNote from '../ai/RecordedNote.svelte';
	import { briefOf } from '../ai/brief.ts';
	import NoticeLine from '../NoticeLine.svelte';
	import type { Explainer } from '../ai/explainer.svelte.ts';
	import { account, SESSION_NOTICES, wrongOrigin } from '#lib/account/session.svelte.ts';
	import type { Report } from '#lib/core/inspect.ts';
	import { overviewWordsOf } from './words.ts';

	let {
		report,
		explainer,
		reveal,
		recordedNote = null
	}: {
		report: Report;
		explainer?: Explainer;
		reveal: (id: string) => Promise<boolean>;
		recordedNote?: { explanation: unknown; at: string | null } | null;
	} = $props();
	const t = $derived(i18n.t);
	const w = $derived(overviewWordsOf(i18n.code));
	/** A recording's explanation, when it has sentences (an empty one is no explanation). */
	const recorded = $derived(
		recordedNote && briefOf(recordedNote.explanation).sentences.length ? recordedNote : null
	);
	/** `nothing_to_add` from a run by itself: the block is not shown at all (asked for, one line). */
	const silent = $derived(
		explainer?.phase.kind === 'done' &&
			!explainer.phase.asked &&
			explainer.brief !== null &&
			!explainer.brief?.sentences.length
	);
	/** Nothing ran that the AI's words could be checked against. */
	const unbacked = $derived(
		!report.simulation ||
			(typeof report.simulation.status === 'object'
				? (report.simulation.status as { kind?: string }).kind
				: report.simulation.status) !== 'Done'
	);
	const idle = $derived(!explainer || explainer.phase.kind === 'idle');
	/** Sentences are on screen (the label is for them). */
	const explained = $derived(
		explainer?.phase.kind === 'done' && !!explainer.brief?.sentences.length
	);
	/** This page's origin is not where the deployment signs in. */
	const wrong = $derived(wrongOrigin(account.config));
	/** A sign-in that failed, said as what it was (another origin, a real expiry, a bad session). */
	const notice = $derived(
		account.notice && SESSION_NOTICES.includes(account.notice.key) ? account.notice : null
	);
</script>

<!-- Whatever fails in here stays in here: one line, and the report around it stays. -->
<svelte:boundary onerror={(error) => console.error('AI block:', error)}>
	{#if recorded || (!recordedNote && explainer && !explainer.unavailable && !silent)}
		<!-- The AI's words: their own block; its label only once there is an explanation to label. -->
		<div class="ai" data-testid="ai-block">
			{#if recorded || explained}
				<p class="ai-label">
					<span class="mark" title={w.grade.interpretation} aria-label={w.grade.interpretation}
						>○</span
					>
					{w.ai}{#if unbacked}<span class="unbacked">{SPACE}·{SPACE}{w.aiUnbacked}</span>{/if}
				</p>
			{/if}
			{#if recorded}
				<RecordedNote explanation={recorded.explanation} />
			{:else if explainer}
				{#if notice}<NoticeLine {notice} />{/if}
				{#if idle && explainer.needsSignIn}
					{#if wrong}
						<!-- This origin cannot sign in: say where it can, never offer a sign-in that loops. -->
						<p class="gate" data-testid="ai-wrong-origin">
							{t.account.notice.audience(wrong.origin, wrong.audience)}
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the deployment's own sign-in origin, another site -->
							{#if wrong.audience}<a href={wrong.audience}>{wrong.audience}</a>{/if}
						</p>
					{:else}
						<!-- One line, one button, the details on asking. -->
						<div class="gate" data-testid="ai-gate">
							<span
								>{t.ai.gate.line(
									explainer.note?.kind === 'signin' ? explainer.note.price : null
								)}</span
							>
							<button
								type="button"
								class="go"
								data-testid="explain"
								disabled={!explainer.config}
								onclick={() => explainer.start()}>{t.ai.gate.go}</button
							>
							<details class="more">
								<summary>{t.ai.gate.details}</summary>
								<ul>
									{#each t.ai.gate.points as point (point)}<li>{point}</li>{/each}
								</ul>
								<a href={resolve('/privacy')}>{t.ai.gate.privacy}</a>
							</details>
						</div>
					{/if}
				{:else if idle}
					<button
						type="button"
						class="explain"
						data-testid="explain"
						disabled={!explainer.config}
						onclick={() => explainer.start()}
						>{w.explainLink}{#if explainer.note?.kind === 'left'}<span class="explain-note"
								>{SPACE}·{SPACE}{t.ai.left(explainer.note.n)}</span
							>{/if}</button
					>
				{/if}
				<ExplainNote {explainer} {reveal} onnotes={() => {}} onunknowns={() => {}} />
			{/if}
		</div>
	{/if}
	<!-- The error itself went to the console (onerror); the person reads one line. -->
	<!-- eslint-disable-next-line @typescript-eslint/no-unused-vars -- the snippet's signature -->
	{#snippet failed(_error, reset)}
		<div class="ai" data-testid="ai-block">
			<p class="gate" role="alert" data-testid="ai-broken">
				{w.aiBroken}{SPACE}<button type="button" class="explain" onclick={reset}
					>{t.ai.retry}</button
				>
			</p>
		</div>
	{/snippet}
</svelte:boundary>

<style>
	/* Under the card, on its own surface: the AI's reading, apart from what was checked. */
	.ai {
		display: grid;
		gap: var(--space-2);
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-lg);
		background: var(--surface-2);
	}
	.mark {
		margin-right: 0.3em;
		font-size: 0.7rem;
	}
	.ai-label {
		margin: 0;
		color: var(--ink-3);
		font-size: var(--text-sm);
		font-weight: 600;
	}
	.unbacked {
		font-weight: 400;
	}
	.explain {
		justify-self: start;
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent);
		font: inherit;
		text-decoration: underline;
		text-underline-offset: 0.2em;
		cursor: pointer;
	}
	.explain:disabled {
		color: var(--ink-3);
		cursor: default;
	}
	.gate {
		margin: 0;
		line-height: 2;
		color: var(--ink-2);
		font-size: var(--text-sm);
	}
	.gate .go {
		margin: 0 var(--space-3);
		padding: 0.25rem 0.75rem;
		border: 1px solid var(--accent);
		border-radius: 999px;
		background: var(--accent);
		color: var(--ink-inverse, #fff);
		font: inherit;
		cursor: pointer;
	}
	.gate .more {
		display: inline;
		color: var(--ink-3);
	}
	.gate .more summary {
		display: inline;
		cursor: pointer;
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.gate .more ul {
		margin: var(--space-2) 0;
		padding-left: 1.1rem;
	}
	.explain-note {
		color: var(--ink-3);
		text-decoration: none;
	}
</style>
