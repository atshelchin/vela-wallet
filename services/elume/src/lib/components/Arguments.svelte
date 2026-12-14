<!--
	@component
	A call's arguments, decoded in the core with the function's parameter
	types. Labelled with where those types come from (decided in the core),
	so a database guess never reads like the contract's own ABI.
-->
<script lang="ts">
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import Value from '#lib/ui/Value.svelte';
	import { useReport } from '#lib/ui/report/context.svelte.ts';
	import type { CallView } from '#lib/core/inspect.ts';

	let { call, section }: { call: CallView; section?: string } = $props();
	const t = $derived(i18n.t);
	const report = useReport();
	const at = $derived(section ? { section } : undefined);

	const standing = $derived(t.args.standing[call.standing.kind]);
	const rowEv = (row: CallView['rows'][number], prefix: string) =>
		report?.id(
			at,
			`${prefix}${row.name || 'argument'} (${row.ty})`,
			row.value + (row.note ? `: ${row.note}` : '')
		);
</script>

<figure class="arguments" lang="en" data-testid="arguments" data-standing={call.standing.kind}>
	<figcaption lang={i18n.locale.intl}>
		<strong data-testid="arguments-standing">{standing.label}</strong>
		<span class="note">{standing.note}</span>
	</figcaption>
	<p class="fn" data-ev={report?.id(at, 'Function', call.signature)}>
		<code data-testid="function">{call.signature}</code>
	</p>
	{#if call.rows.length === 0}
		<p class="none" lang={i18n.locale.intl}>{t.args.none}</p>
	{:else}
		{@render table(call.rows, '')}
	{/if}
	{#if call.nested}
		{@const schema = call.nested.schema}
		<section class="nested" data-testid="nested">
			<h5>{schema}</h5>
			<ol>
				{#each call.nested.items as item, i (i)}
					{@const prefix = `${schema} ${i + 1}: `}
					<li
						data-testid="nested-item"
						data-ev={report?.id(
							at,
							prefix + item.label,
							[item.summary, ...item.notes].filter(Boolean).join('; ')
						)}
					>
						<strong>{item.label}</strong>
						{#if item.summary}<span class="muted"> · {item.summary}</span>{/if}
						{#if item.notes.length > 0}
							<ul class="notes">
								{#each item.notes as note, j (j)}<li>{note}</li>{/each}
							</ul>
						{/if}
						{#if item.rows.length > 0}{@render table(item.rows, prefix)}{/if}
					</li>
				{/each}
			</ol>
		</section>
	{/if}
</figure>

{#snippet table(rows: CallView['rows'], prefix: string)}
	<!-- The labels are the page's language (upper-cased by its rules: Turkish "İ"); the values are code. -->
	<table class="data args" lang={i18n.locale.intl}>
		<thead>
			<tr><th>{t.args.name}</th><th>{t.args.type}</th><th>{t.args.value}</th></tr>
		</thead>
		<tbody>
			{#each rows as row, i (i)}
				<tr data-ev={rowEv(row, prefix)}>
					<td data-label={t.args.name} style:padding-left="{row.depth * 0.9 + 0.75}rem"
						><span lang="en">{row.name}</span></td
					>
					<td data-label={t.args.type}><code class="ty" lang="en">{row.ty}</code></td>
					<td data-label={t.args.value} class="val">
						<span class="value" lang="en"
							><Value value={row.value} what={row.name || t.common.value} /></span
						>
						{#if row.note}<span class="muted" lang="en">{row.note}</span>{/if}
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
{/snippet}

<style>
	.arguments {
		margin: var(--space-4) 0;
		padding: var(--space-4);
		border: 1px solid var(--basis-verified-line);
		border-radius: var(--radius);
		background: var(--surface);
	}
	[data-standing='Channel'] {
		border-color: var(--basis-claim-line);
		border-style: solid;
	}
	[data-standing='Database'] {
		border-color: var(--basis-inference-line);
		border-style: dashed;
	}
	figcaption {
		display: grid;
		gap: 0.15rem;
		margin-bottom: var(--space-3);
	}
	figcaption strong {
		font-size: var(--text-sm);
	}
	.note,
	.muted {
		color: var(--ink-3);
		font-size: var(--text-sm);
	}
	.fn {
		margin-bottom: var(--space-3);
		padding: 0.5rem 0.7rem;
		border-radius: var(--radius-sm);
		background: var(--surface-2);
		overflow-wrap: anywhere;
	}
	.fn code {
		font-weight: 600;
	}
	.ty {
		color: var(--ink-3);
		white-space: nowrap;
	}
	.val {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.1rem;
		overflow-wrap: anywhere;
	}
	.val > span {
		min-width: 0;
	}
	.nested {
		margin-top: var(--space-4);
		padding-top: var(--space-3);
		border-top: 1px dashed var(--line-strong);
	}
	.nested h5 {
		margin: 0 0 var(--space-2);
		font-size: var(--text-sm);
		font-weight: 650;
	}
	.nested ol {
		list-style: none;
		padding-left: 0;
		margin: 0;
		display: grid;
		gap: var(--space-3);
	}
	.notes {
		margin: 0.25rem 0;
		padding-left: 1.1rem;
		color: var(--ink-2);
		font-size: var(--text-sm);
	}
</style>
