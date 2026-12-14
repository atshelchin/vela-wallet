<!--
	@component
	An ERC-7730 rendering: the descriptor author's account of a request.
	Always labelled with what it is worth (its standing, decided in the core),
	so it can never read as a verified fact or a safety verdict.
-->
<script lang="ts">
	import OriginalMark from '#lib/ui/OriginalMark.svelte';
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import Icon from '#lib/ui/Icon.svelte';
	import Value from '#lib/ui/Value.svelte';
	import { useReport } from '#lib/ui/report/context.svelte.ts';
	import type { DisplayView } from '#lib/core/inspect.ts';
	import { cardWordsOf, cleaningText, displayIntentParts } from '#lib/ui/result/card.ts';
	import Third from '#lib/ui/text/Third.svelte';

	let { display, section }: { display: DisplayView; section?: string } = $props();
	const t = $derived(i18n.t);
	const report = useReport();
	const at = $derived(section ? { section } : undefined);

	const standing = $derived(t.rendering.standing[display.standing.kind]);
	// The publisher's sentence in parts (core round 23): its words as written, each value in this
	// interface's formatting; and what the core cleaned or cut of its text, said beside it.
	const parts = $derived(displayIntentParts(display, i18n.locale.intl));
	const cleaned = $derived(
		cleaningText(
			(display as { text_cleaning?: Parameters<typeof cleaningText>[0] }).text_cleaning,
			i18n.code,
			i18n.locale.intl
		)
	);
</script>

<figure class="rendering" data-testid="rendering" data-standing={display.standing.kind}>
	<figcaption lang={i18n.locale.intl}>
		<span class="badge"
			><Icon name={display.standing.kind === 'Template' ? 'inference' : 'claim'} size={13} /><strong
				data-testid="standing">{standing.label}</strong
			></span
		>
		<span class="note">{standing.note}</span>
	</figcaption>
	<p
		class="intent"
		lang="en"
		data-testid="intent"
		data-ev={report?.id(at, 'Intent', display.intent)}
	>
		{#if parts}{#each parts as p, i (i)}{#if p.value}<span class="val">{p.text}</span>{:else}<Third
						text={p.text}
					/>{/if}{/each}{:else}<Third text={display.intent} />{/if}
	</p>
	{#if cleaned}<p class="cleaned" lang={i18n.locale.intl} data-testid="text-cleaning">
			{cleaned}
		</p>{/if}
	{#if display.rows.length > 0}
		<dl lang="en">
			{#each display.rows as row, i (i)}
				<div
					class="row"
					data-ev={report?.id(
						at,
						row.label,
						[row.value, row.address ?? '', row.warning ?? ''].filter(Boolean).join(' · ')
					)}
				>
					<dt class:heading={row.heading} style:padding-left="{row.depth}rem">{row.label}</dt>
					<dd>
						{#if row.value}<span class="v"><Value value={row.value} what={row.label} /></span>{/if}
						{#if row.address}<span class="address"
								><Value value={row.address} what={t.common.address} /></span
							>{/if}
						{#if row.warning}{@const code = (row as { warning_code?: unknown }).warning_code}
							<!-- Its typed kind (core round 21), in this locale's words; else the core's. -->
							{#if code && i18n.foreign}<span class="warning" lang={i18n.locale.intl}
									>{cardWordsOf(i18n.code).fieldWarning(code as never)}</span
								>{:else}<span class="warning" lang="en"><OriginalMark compact />{row.warning}</span
								>{/if}{/if}
					</dd>
				</div>
			{/each}
		</dl>
	{/if}
</figure>

<style>
	.rendering {
		margin: var(--space-4) 0;
		padding: var(--space-4) var(--space-5);
		border: 1px dashed var(--basis-claim-line);
		border-radius: var(--radius);
		background: color-mix(in oklab, var(--basis-claim-bg) 45%, var(--surface));
	}
	[data-standing='Attested'] {
		border-style: solid;
	}
	[data-standing='Template'] {
		border-color: var(--basis-inference-line);
		background: var(--surface-2);
	}
	figcaption {
		display: grid;
		gap: 0.2rem;
	}
	.badge {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		color: var(--basis-claim);
		font-size: var(--text-sm);
	}
	[data-standing='Template'] .badge {
		color: var(--basis-inference);
	}
	.note,
	.address {
		color: var(--ink-3);
		font-size: var(--text-sm);
	}
	.intent {
		font-size: var(--text-lg);
		font-weight: 620;
		letter-spacing: -0.01em;
		margin: var(--space-3) 0;
	}
	.intent .val {
		font-variant-numeric: tabular-nums;
	}
	.cleaned {
		margin: calc(-1 * var(--space-2)) 0 var(--space-3);
		color: var(--ink-3);
		font-size: var(--text-xs);
	}
	dl {
		margin: 0;
		display: grid;
	}
	.row {
		display: grid;
		grid-template-columns: minmax(6rem, 12rem) minmax(0, 1fr);
		gap: var(--space-4);
		padding: 0.45rem 0;
		border-top: 1px solid var(--line);
	}
	dt {
		font-size: var(--text-sm);
		color: var(--ink-2);
	}
	dt.heading {
		font-weight: 650;
		color: var(--ink);
	}
	dd {
		margin: 0;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		min-width: 0;
		overflow-wrap: anywhere;
	}
	dd > span {
		min-width: 0;
	}
	.v {
		font-weight: 560;
	}
	.warning {
		font-size: var(--text-sm);
		color: var(--basis-claim);
	}
	@media (max-width: 34rem) {
		.row {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.1rem;
		}
	}
</style>
