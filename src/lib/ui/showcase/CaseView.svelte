<!--
	@component
	One case: its title and line; for an incident, what happened as its
	record states it, for an everyday operation, what it is used for; then
	Elume's reading of the recorded request (whose step ⑤ holds the raw data
	and the request as signed); then one line on this recording, with "Run
	it live" and "Send to another device".
-->
<script lang="ts">
	import { resolve } from '$app/paths';
	import LumenShow from '#lib/lumen/LumenShow.svelte';
	import Icon from '../Icon.svelte';
	import Unbroken from '../text/Unbroken.svelte';
	import { i18n } from '../i18n/index.svelte.ts';
	import { sc, wordsOf } from '../i18n/showcase/index.ts';
	import OriginalMark from '../OriginalMark.svelte';
	import IncidentFacts from './IncidentFacts.svelte';
	import Reading from './Reading.svelte';
	import { countOf, withCount } from './reading.ts';
	import Recorded from './Recorded.svelte';
	import { metaText, type Snapshot } from './snapshot.ts';
	import { sourceText } from './source.ts';
	import { isEnglish } from '../result/rows.ts';

	let { snapshot }: { snapshot: Snapshot } = $props();
	const s = $derived(sc.t.case);
	const w = $derived(wordsOf(snapshot.id));
	const incident = $derived(snapshot.shelf === 'incident');
	/** Any number in the title or its line comes from the recorded gist. */
	const fill = (text: string) => withCount(text, countOf(snapshot), i18n.locale.intl);

	/** Where the request comes from, in this locale's words (the recorder writes English). */
	const sourceLabel = (source: string | null) => (source ? sourceText(source, s.source) : null);
	/** The recorder's engine line in this locale's words (its own fixed format), else as it is. */
	const engineText = (e: string) => {
		const m =
			/^elume-core (\S+) · server shell \(sources not compiled: the channel's verification\) · deadline (\d+) s · (\d+) requests$/.exec(
				e
			);
		return m ? s.engineWords(m[1], m[2], m[3]) : e;
	};
	const dev = $derived(
		[
			[s.sourceOf, sourceLabel(metaText(snapshot, 'source'))],
			[s.rebuild, metaText(snapshot, 'rebuild_verification')],
			[s.signerNote, metaText(snapshot, 'signer_note')],
			[s.notKnowable, metaText(snapshot, 'not_knowable')],
			[s.fields.tx, metaText(snapshot, 'tx')],
			[s.engine, engineText(snapshot.engine)]
		].filter((row): row is [string, string] => !!row[1])
	);
	/** The block the recording ran on, from its typed position. */
	const block = $derived(snapshot.at.block);
</script>

<article class="case" data-testid="case" data-case={snapshot.id}>
	<header class="head">
		<a class="back" href={i18n.href(resolve('/cases'))}
			><Icon name="back" size={14} />{sc.t.cases.back}</a
		>
		<!-- The same title and line as its card on the shelf. -->
		<h1><Unbroken text={fill(w.cardTitle ?? w.title)} /></h1>
		<p class="line">{fill(w.cardLine ?? w.line)}</p>
		{#if snapshot.meta.constructed === true}<p class="constructed">{s.constructed}</p>{/if}
	</header>

	{#if incident}
		<IncidentFacts {snapshot} />
	{:else if w.usedFor}
		<p class="used" data-testid="used-for">
			<strong>{s.usedForTitle}</strong>{s.labelGap}{w.usedFor}
		</p>
	{/if}

	<section class="reading-pane" aria-label={s.elumeTitle}>
		<Reading {snapshot} />
	</section>

	<!-- This recording: where and when; why there and the rebuild notes folded in "About this recording". -->
	<section class="recording" aria-label={s.recordingTitle} data-testid="recording">
		<Recorded {snapshot} more={dev.length ? devRows : undefined} />
		<div><LumenShow request={snapshot.request} /></div>
	</section>
</article>

{#snippet devRows()}
	<!-- In plain words first: when, at which block, and that it can run live. -->
	<p data-testid="recording-plain">
		{s.recordingPlain(snapshot.recordedAt, block, snapshot.at.position === 'tx')}
	</p>
	<details class="tech" data-testid="tech-details">
		<summary>{s.techTitle}</summary>
		<p class="label">{s.devTitle}</p>
		<dl class="dev" data-testid="dev-notes">
			{#each dev as [label, value] (label)}
				{@const english = i18n.foreign && isEnglish(value)}
				<div>
					<dt>{label}</dt>
					<dd>
						{#if english}<OriginalMark compact />{/if}<span lang={english ? 'en' : undefined}
							>{value}</span
						>
					</dd>
				</div>
			{/each}
		</dl>
	</details>
{/snippet}

<style>
	.case {
		display: grid;
		gap: var(--space-5);
	}
	.head {
		display: grid;
		gap: var(--space-2);
		max-width: var(--measure);
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		width: fit-content;
		font-size: var(--text-sm);
		color: var(--ink-3);
		text-decoration: none;
	}
	.back:hover {
		color: var(--ink);
	}
	h1 {
		font-size: var(--text-2xl);
		font-weight: 700;
		letter-spacing: -0.025em;
	}
	.line {
		font-size: var(--text-md);
		color: var(--ink-2);
	}
	.constructed {
		font-size: var(--text-sm);
		color: var(--ink-3);
	}
	.used {
		max-width: var(--measure);
		padding: var(--space-3) var(--space-4);
		border-left: 3px solid var(--line-strong);
		background: var(--surface);
		border-radius: 0 var(--radius) var(--radius) 0;
		color: var(--ink-2);
	}
	.used strong {
		color: var(--ink);
		margin-right: 0.3rem;
	}
	.label {
		font-weight: 600;
		color: var(--ink-2);
	}
	.dev {
		display: grid;
		gap: var(--space-3);
		margin: var(--space-3) 0 0;
	}
	.dev dt {
		font-size: var(--text-xs);
		font-weight: 650;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	.dev dd {
		margin: 0.15rem 0 0;
		overflow-wrap: anywhere;
	}
	/* One column as wide as the reading (40rem): the title, the intro box and the
	   card share their left edge. */
	.case {
		max-width: 40rem;
	}
	.reading-pane {
		min-width: 0;
	}
	.recording {
		display: grid;
		gap: var(--space-3);
		padding-top: var(--space-4);
		border-top: 1px solid var(--line);
		min-width: 0;
	}
	/* A wide screen: this recording (where, run it live, send) beside the column, kept in view. */
	@media (min-width: 1100px) {
		.case {
			max-width: none;
			grid-template-columns: minmax(0, 40rem) minmax(16rem, 1fr);
			column-gap: var(--space-7);
			align-items: start;
		}
		.case > :global(*) {
			grid-column: 1;
		}
		.case > .recording {
			grid-column: 2;
			grid-row: 1 / span 3;
			position: sticky;
			top: 5rem;
			padding-top: 0;
			border-top: 0;
		}
	}
</style>
