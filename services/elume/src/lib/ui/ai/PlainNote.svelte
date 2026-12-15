<!--
	@component
	The AI's sentence as the block shows it, live or recorded: ONE plain sentence (two at most, the
	second from a verified source reading), then one small line (what it is, then the caller's
	`small`: the charge, or "recorded with the case"), then the quiet "Basis" control (and the
	caller's `again`), which opens what the sentence rests on: each row names its source and opens
	the step that holds it; a source row shows its verified reading. Nothing else on the surface.
	Addresses in the sentence show as the card shows them (six and six, the full one a tap away).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { friendlyModel } from './models.ts';
	import Addr from '../Addr.svelte';
	import { SPACE } from '../sep.ts';
	import { i18n } from '../i18n/index.svelte.ts';
	import { overviewWordsOf } from '../result/words.ts';
	import type { Brief, Sentence } from './brief.ts';
	import { addressPieces, addressesOf, codeSpans, localQuotes } from './code.ts';
	import { asLang, explains } from '#lib/explain/lang.ts';
	import { answersOf } from './basis.ts';
	import type { Report } from '#lib/core/inspect.ts';
	import { cardShortsOf } from '#lib/format/address.ts';
	import { recastTimes, unixTimesIn } from '#lib/format/time.ts';

	let {
		brief,
		report,
		cited,
		reveal,
		small,
		again
	}: {
		/** The explanation in the page's language, with its plain sentence. */
		brief: Brief & { plain: string };
		/** The report the sentence explains (the card's answers, the addresses it names). */
		report: Report | undefined;
		/** The statements on this page a Basis row may open, by evidence id. */
		cited: ReadonlySet<string>;
		reveal: (id: string) => Promise<boolean>;
		/** After the disclaimer, on the small line (each starts with its own separator). */
		small?: Snippet;
		/** After "Basis", on its line (each starts with its own separator). */
		again?: Snippet;
	} = $props();

	const t = $derived(i18n.t);
	/** A cited row's title (the core's) in the page's language where the titles table has it. */
	const ow = $derived(overviewWordsOf(i18n.code));
	/** The addresses the report states: a short one in the sentence is shown as the card shows it. */
	const known = $derived(addressesOf(report));
	/** The card's short form of each address (format/address.ts): the sentence shows that form. */
	const cardShort = $derived(
		cardShortsOf((report as { overview?: unknown } | undefined)?.overview)
	);
	/** The instants the report names: a time in the sentence is shown as the card shows it. */
	const times = $derived(unixTimesIn(report));
	const carded = (text: string) => recastTimes(text, times, i18n.locale.intl);

	let basisOpen = $state(false);
	/**
	 * The Basis rows: what the sentence rests on, each naming its source and opening the step that
	 * holds its first statement (`reveal`, as a card's grade mark does). A source row shows its
	 * verified reading (the old supplement line, in the page's language).
	 */
	interface BasisRow {
		kind: 'card' | 'simulation' | 'source';
		/** The statement it opens (null: none on this page, so text, not a control). */
		cite: string | null;
		head: string;
		/** A source row's contract name. */
		name: string;
		/** The fact as the card states it (card and simulation rows). */
		text: string;
		reading: Sentence | undefined;
	}
	/** The card's answers as the card words them, in the page's language (basis.ts). */
	const answers = $derived(
		explains(i18n.code) ? answersOf(report, i18n.code, i18n.locale.intl) : null
	);
	const basisRows = $derived.by(() => {
		const seen: string[] = [];
		return brief.support.flatMap((r): BasisRow[] => {
			// Only a statement on this page can be opened: a row with none is text, not a control.
			const cite = r.cites.find((c) => cited.has(c)) ?? null;
			if (r.kind === 'source') {
				const reading = r.line !== undefined ? brief.sentences[r.line] : undefined;
				// A reading not in the page's language is never shown (the server drops those too).
				if (!reading || reading.fallback) return [];
				// The contract's name only ("Disperse"), never the server's English standing note.
				const name = (reading.source ?? '').match(/^(.+?)(?:'s source| at 0x|,|$)/)?.[1] ?? '';
				return [{ kind: r.kind, cite, head: ow.aiBasisKind.source, name, text: '', reading }];
			}
			// A card or simulation row says the fact itself, as the card says it; without one in the
			// page's language (or without a statement to open) there is no row.
			const answer = r.answer ?? (r.kind === 'simulation' ? 'now' : null);
			// A simulation row says what the run moved for the signer ("模拟：你的 USDC 减少 0.5"),
			// else the card's 模拟 answer.
			const text = !answers
				? null
				: r.kind === 'simulation'
					? (answers('run') ?? answers('now'))
					: answer !== null
						? answers(answer)
						: null;
			if (!text || !cite) return [];
			const key = `${r.kind}:${answer}`;
			if (seen.includes(key)) return [];
			seen.push(key);
			const head = typeof answer === 'number' ? ow.aiBasisCall(answer) : ow.aiBasisKind[r.kind];
			return [{ kind: r.kind, cite, head, name: '', text, reading: undefined }];
		});
	});
	const id = $props.id();
</script>

{#snippet rowText(row: { head: string; name: string; text: string })}<span class="basis-kind"
		>{row.head}</span
	>{#if row.name}{SPACE}·{SPACE}<span lang="en">{row.name}</span
		>{/if}{#if row.text}{ow.aiBasisColon}<span lang={i18n.locale.intl}>{row.text}</span
		>{/if}{/snippet}

{#snippet line(
	s: Sentence
)}{#each addressPieces(carded(s.text), known) as part, i (i)}{#if part.address}<Addr
				value={part.address}
				shown={cardShort(part.address)}
			/>{:else}{#each codeSpans(part.text) as c, k (k)}{#if c.code}<code lang="en">{c.text}</code
					>{:else}{localQuotes(
						c.text,
						asLang(brief.locale)
					)}{/if}{/each}{/if}{/each}{#if s.verbatim}{SPACE}<span class="own" lang={i18n.locale.intl}
			>{t.ai.ownWording}</span
		>{/if}{/snippet}

<!-- The explanation is one sentence (two at most); everything else is behind "Basis". -->
<p class="plain" data-testid="ai-plain" lang={brief.locale}>
	{@render line({
		text: brief.plain,
		cites: [],
		basis: 'Inference',
		verbatim: false,
		fallback: false
	})}
</p>
<p class="small" data-testid="ai-small">
	<span>{ow.aiDisclaimer}</span>{@render small?.()}
</p>
<p class="acts-row">
	<button
		type="button"
		class="link quiet-link"
		data-testid="ai-basis-toggle"
		aria-expanded={basisOpen}
		aria-controls="{id}-basis"
		onclick={() => (basisOpen = !basisOpen)}>{ow.aiBasis}</button
	>{@render again?.()}
</p>
{#if basisOpen}
	<div class="basis-view" id="{id}-basis" data-testid="ai-basis">
		<ul>
			{#each basisRows as row, i (i)}
				<li data-kind={row.kind}>
					{#if row.cite}<button
							type="button"
							class="basis-row"
							data-testid="ai-basis-row"
							onclick={() => reveal(row.cite!)}>{@render rowText(row)}</button
						>{:else}<span class="basis-row-text" data-testid="ai-basis-row"
							>{@render rowText(row)}</span
						>{/if}
					{#if row.reading}<p class="basis-reading" lang={brief.locale}>
							{@render line(row.reading)}
						</p>{/if}
				</li>
			{/each}
		</ul>
		<p class="basis-foot" data-testid="ai-basis-foot">
			{ow.aiBasisFoot(friendlyModel(brief.model))}
		</p>
	</div>
{/if}

<style>
	.link {
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent);
		font: inherit;
		cursor: pointer;
		text-decoration: underline;
		text-decoration-color: var(--accent-line);
		text-underline-offset: 0.2em;
	}
	.own {
		font-size: var(--text-xs);
		color: var(--ink-3);
		white-space: nowrap;
	}
	/* Never larger or louder than the card: the card's sentence is the larger, heavier one. */
	.plain {
		margin: 0;
		color: var(--ink-2);
		font-size: var(--text-sm);
		line-height: 1.6;
	}
	.small {
		margin: 0;
		color: var(--ink-3);
		font-size: var(--text-xs);
	}
	.acts-row {
		margin: 0;
		font-size: var(--text-xs);
		color: var(--ink-3);
	}
	.quiet-link {
		color: var(--ink-3);
	}
	.basis-view {
		display: grid;
		gap: var(--space-1);
		font-size: var(--text-xs);
		color: var(--ink-2);
	}
	.basis-view ul {
		margin: 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: var(--space-1);
	}
	.basis-row {
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent);
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.basis-kind {
		color: var(--ink-3);
	}
	.basis-reading,
	.basis-foot {
		margin: 0;
		color: var(--ink-3);
	}
</style>
