<!--
	@component
	Step ④'s AI block (Contract 7): before sign-in ONE line, one button and a
	"details" disclosure; on another origin, where to sign in instead; signed in,
	one quiet line while it runs, then the plain sentence, its small line and
	"Basis" (`PlainNote`); a case's recording shows the same, recorded. Every
	other outcome is ONE line that stays (never no block): nothing to add (also
	when the report alone shows it, before any server is asked, and for a
	recording with no plain sentence), nothing passed the check, the AI service did not
	answer or refused (each not charged, with a retry). Its own error boundary: nothing in it (an answer it cannot
	render) takes the report down; it fails as one line.
-->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { SPACE } from '../sep.ts';
	import { i18n } from '../i18n/index.svelte.ts';
	import ExplainNote from '../ai/ExplainNote.svelte';
	import RecordedNote from '../ai/RecordedNote.svelte';
	import { isOwnRecording, recordedBrief } from '../ai/recorded.ts';
	import { explains } from '#lib/explain/lang.ts';
	import { outcomeOfResult } from '../ai/outcome.ts';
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
	/** The page's language is one the AI sentence is written in (registry `explains`). */
	const explainsHere = $derived(explains(i18n.code));
	/**
	 * The recording in this page's language only: one in another language is not this page's
	 * (decision D6: never another language's text), as if there were none.
	 */
	const ownNote = $derived(
		recordedNote && isOwnRecording(recordedNote.explanation, i18n.code) ? recordedNote : null
	);
	/** A recording's explanation, when it has a plain sentence in this page's language. */
	const recorded = $derived(
		ownNote && recordedBrief(ownNote.explanation, i18n.code) ? ownNote : null
	);
	/** A recording with no plain sentence (the card says it all): said, not hidden. */
	const recordedNothing = $derived(!!ownNote && !recorded);
	/** Why the recording has no line, worded as for a live run. */
	const recordedWhy = $derived.by(() => {
		if (!recordedNothing) return null;
		const o = outcomeOfResult({ explanation: ownNote!.explanation } as never);
		return o.kind === 'nothing' ? o : null;
	});
	const idle = $derived(!explainer || explainer.phase.kind === 'idle');
	/** This page's origin is not where the deployment signs in. */
	const wrong = $derived(wrongOrigin(account.config));
	/** A sign-in that failed, said as what it was (another origin, a real expiry, a bad session). */
	const notice = $derived(
		account.notice && SESSION_NOTICES.includes(account.notice.key) ? account.notice : null
	);
</script>

<!-- Whatever fails in here stays in here: one line, and the report around it stays. -->
<svelte:boundary onerror={(error) => console.error('AI block:', error)}>
	<!-- A page in a language the AI sentence is not written in has no AI block at all. -->
	{#if explainsHere && (recorded || recordedNothing || (!ownNote && explainer && !explainer.unavailable))}
		<!-- The AI's words: their own block; its label only once there is an explanation to label. -->
		<div class="ai" data-testid="ai-block">
			<!-- Live or recorded, the sentence says what it is in its own small line: no label over it. -->
			{#if recorded}
				<RecordedNote explanation={recorded.explanation} {report} {reveal} />
			{:else if recordedNothing}
				<p
					class="nothing"
					role="status"
					data-testid="ai-nothing"
					data-why={recordedWhy?.why ?? 'said'}
				>
					{recordedWhy?.why === 'no_code'
						? w.aiNoCode
						: recordedWhy?.why === 'no_source'
							? w.aiNoSource(recordedWhy.contract ?? '')
							: recordedWhy?.why === 'nothing_new'
								? w.aiNothingNew
								: w.aiNothingToAdd}
				</p>
			{:else if explainer}
				{#if notice}<NoticeLine {notice} />{/if}
				{#if idle && explainer.needsSignIn}
					{#if wrong}
						<!-- This origin cannot sign in: say where it can, never offer a sign-in that loops. -->
						<!-- The sentence names the sign-in origin once: that name is the link. -->
						{@const said = t.account.notice.audience(wrong.origin, wrong.audience)}
						{@const cut = wrong.audience ? said.lastIndexOf(wrong.audience) : -1}
						<p class="gate" data-testid="ai-wrong-origin">
							{#if cut < 0}{said}{:else}{said.slice(
									0,
									cut
								)}<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the deployment's own sign-in origin, another site --><a
									href={wrong.audience}>{wrong.audience}</a
								>{said.slice(cut + wrong.audience.length)}{/if}
						</p>
					{:else}
						<!-- One line, one button, the details on asking. -->
						<div class="gate" data-testid="ai-gate">
							<span
								>{t.ai.gate.line(
									explainer.note?.kind === 'signin' ? explainer.note.points : null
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
								<a href={i18n.href(resolve('/privacy'))}>{t.ai.gate.privacy}</a>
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
						>{w.explainLink}{#if explainer.note?.kind === 'cost' && explainer.note.points}<span
								class="explain-note"
								data-testid="explain-cost"
								>{SPACE}·{SPACE}{t.ai.costTag(explainer.note.points)}</span
							>{/if}</button
					>
				{/if}
				<ExplainNote {explainer} {reveal} />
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
	.nothing {
		margin: 0;
		color: var(--ink-3);
		font-size: var(--text-sm);
		line-height: 1.55;
	}
	.explain-note {
		color: var(--ink-3);
		text-decoration: none;
	}
</style>
