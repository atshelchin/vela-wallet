<!--
	@component
	"What happened": an incident's date, who, what was lost and what
	happened, only as the incident's fixture records them, with its sources.
	Under it one fixed sentence naming the lines of Elume's reading that
	carry the fixture's decisive statements, by their exact titles. No
	claim about prevention, no verdict.
-->
<script lang="ts">
	import { coreTitle } from '../i18n/core-titles/index.ts';
	import { plainOf } from '../i18n/plain/index.ts';
	import { mode } from '../report/mode.svelte.ts';
	import { i18n } from '../i18n/index.svelte.ts';
	import { sc, wordsOf } from '../i18n/showcase/index.ts';
	import OriginalMark from '../OriginalMark.svelte';
	import { decisiveLines, incidentDate } from './reading.ts';
	import { metaList, metaText, type Snapshot } from './snapshot.ts';

	let { snapshot }: { snapshot: Snapshot } = $props();
	const s = $derived(sc.t.case);
	const w = $derived(wordsOf(snapshot.id));
	const uid = $props.id();

	const name = $derived(w.name ?? metaText(snapshot, 'name') ?? w.title);
	const happened = $derived(w.happened ?? metaText(snapshot, 'what_happened'));
	/** The translation stands in for the fixture's English only where one is written. */
	const happenedOriginal = $derived(i18n.foreign && !w.happened);
	const loss = $derived(metaText(snapshot, 'loss') ? (w.loss ?? metaText(snapshot, 'loss')) : null);
	const lossOriginal = $derived(i18n.foreign && !w.loss);
	const sources = $derived(metaList(snapshot, 'sources'));
	const attribution = $derived(
		snapshot.meta.attribution && typeof snapshot.meta.attribution === 'object'
			? (snapshot.meta.attribution as { status?: string; detail?: string })
			: null
	);
	const lines = $derived(decisiveLines(snapshot));
	/**
	 * The words the reading on this page shows for each finding, where its
	 * rows name their title (`data-title`): read after it renders.
	 */
	let shown = $state<Record<string, string>>({});
	$effect(() => {
		void mode.value;
		void i18n.code;
		const timer = setTimeout(() => {
			const map: Record<string, string> = {};
			for (const el of document.querySelectorAll<HTMLElement>(
				'[data-testid="elume-reading"] [data-title]'
			)) {
				if (!el.dataset.title) continue;
				// The row's line as read: without its bullet (aria-hidden) and its opened explanation.
				const copy = el.cloneNode(true) as HTMLElement;
				copy.querySelectorAll('[aria-hidden="true"], .means').forEach((n) => n.remove());
				map[el.dataset.title] = (copy.textContent ?? '').replace(/\s+/g, ' ').trim();
			}
			shown = map;
		}, 0);
		return () => clearTimeout(timer);
	});
	/** A finding in the words the reading above shows it in: plain in Simple, its title in Pro. */
	const title = (t: string) => {
		if (mode.value === 'simple') {
			if (shown[t]) return { text: shown[t], lang: i18n.locale.intl };
			const p = plainOf(t, i18n.code, i18n.locale.intl);
			return { text: p.say, lang: p.lang };
		}
		return coreTitle(t, i18n.code, i18n.locale.intl);
	};
	const hostOf = (url: string) => {
		try {
			return new URL(url).host.replace(/^www\./, '');
		} catch {
			return url;
		}
	};
</script>

<section class="facts" aria-labelledby="{uid}-h" data-testid="incident-facts">
	<h2 id="{uid}-h">{s.happenedTitle}</h2>
	<!-- The "·" between the date and the loss is the second item's own: when they wrap onto two
	     lines it falls outside the box (clipped), never left dangling at the end of the first. -->
	<p class="when">
		<span class="items">
			<span class="item">{incidentDate(metaText(snapshot, 'date'), i18n.locale.intl) ?? '—'}</span>
			{#if loss}<span class="item"
					>{s.fields.loss}
					{#if lossOriginal}<OriginalMark compact />{/if}<span
						lang={lossOriginal ? 'en' : undefined}>{loss}</span
					></span
				>{/if}
		</span>
	</p>
	<details class="more" data-testid="incident-more">
		<summary>{s.sourcesTitle}</summary>
		<!-- The incident record's own account (its terms included), with its sources. -->
		{#if happened}
			<p class="what">
				{#if happenedOriginal}<OriginalMark compact />{/if}<span
					lang={happenedOriginal ? 'en' : undefined}>{happened}</span
				>
			</p>
		{/if}
		<dl>
			<div>
				<dt>{s.fields.who}</dt>
				<dd>{name}</dd>
			</div>
			<div>
				<dt>{s.fields.chain}</dt>
				<dd>{metaText(snapshot, 'chain') ?? '—'}</dd>
			</div>
			{#if !loss}
				<div>
					<dt>{s.fields.loss}</dt>
					<dd class="muted">{s.fields.noLoss}</dd>
				</div>
			{/if}
		</dl>
		{#if metaText(snapshot, 'tx')}
			<p class="tx">
				<span class="label">{s.fields.tx}</span>
				<code data-testid="incident-tx">{metaText(snapshot, 'tx')}</code>
			</p>
		{/if}
		{#if sources.length}
			<div class="sources">
				<span class="label">{s.fields.sources}</span>
				<ul>
					{#each sources as url (url)}
						<li>
							<a href={url} rel="noreferrer noopener external" target="_blank">{hostOf(url)}</a>
						</li>
					{/each}
				</ul>
			</div>
		{/if}
		{#if attribution?.status}
			<p class="attr">
				<span class="label">{s.fields.attribution}</span>
				{s.attribution[attribution.status] ?? attribution.detail ?? attribution.status}
			</p>
		{/if}
		<div class="shows" data-testid="reading-shows">
			{#if lines.found.length}
				<p>
					<strong>{s.readingShows}</strong>{s.labelGap}{#each lines.found as t, i (t)}{@const tt =
							title(t)}<q lang={tt.lang}>{tt.text}</q>{i < lines.found.length - 1
							? ' · '
							: ''}{/each}
				</p>
			{/if}
			{#if lines.missing.length}
				<p class="missing">{s.readingMissing(lines.missing.map((t) => title(t).text))}</p>
			{/if}
			<p class="note">{s.readingNote}</p>
		</div>
	</details>
</section>

<style>
	.facts {
		display: grid;
		gap: var(--space-3);
		padding: var(--space-4) var(--space-5);
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--surface);
	}
	h2 {
		font-size: var(--text-md);
		font-weight: 650;
	}
	dl {
		margin: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
		gap: var(--space-2) var(--space-4);
	}
	dl div {
		display: grid;
		gap: 0.1rem;
	}
	dt,
	.label {
		font-size: var(--text-xs);
		font-weight: 650;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	dd {
		margin: 0;
		color: var(--ink);
		font-weight: 560;
	}
	.when {
		margin: 0;
		overflow: hidden;
		font-weight: 600;
		color: var(--ink);
	}
	/* Each item carries its "·" in its left margin; the row is pulled left by that margin, so the
	   first item of every line has its "·" outside the box, where it is clipped. */
	.when .items {
		--sep: 1.1em;
		display: flex;
		flex-wrap: wrap;
		row-gap: 0.2rem;
		margin-left: calc(-1 * var(--sep));
	}
	.when .item {
		position: relative;
		margin-left: var(--sep);
	}
	.when .item::before {
		content: '·';
		content: '·' / '';
		position: absolute;
		left: calc(-1 * var(--sep));
		width: var(--sep);
		text-align: center;
	}
	.more summary {
		cursor: pointer;
		width: fit-content;
		font-size: var(--text-sm);
		color: var(--ink-3);
	}
	.more {
		display: grid;
		gap: var(--space-3);
	}
	.more[open] {
		gap: var(--space-3);
	}
	.what {
		color: var(--ink-2);
		line-height: 1.6;
	}
	.sources {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: var(--space-2);
	}
	.sources ul {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-3);
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: var(--text-sm);
	}
	.tx {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2rem 0.5rem;
		align-items: baseline;
	}
	.tx code {
		font-size: var(--text-xs);
		color: var(--ink-2);
		overflow-wrap: anywhere;
	}
	.attr {
		font-size: var(--text-sm);
		color: var(--ink-2);
	}
	.attr .label {
		margin-right: 0.4rem;
	}
	.shows {
		display: grid;
		gap: var(--space-2);
		padding-top: var(--space-3);
		border-top: 1px solid var(--line);
	}
	.shows q {
		font-weight: 600;
		color: var(--ink);
	}
	.missing {
		font-size: var(--text-sm);
		color: var(--ink-2);
	}
	.note {
		font-size: var(--text-sm);
		color: var(--ink-3);
	}
</style>
