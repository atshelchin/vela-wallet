<!--
	@component
	A call's arguments, decoded in the core with the function's parameter
	types. Labelled with where those types come from (decided in the core),
	so a database guess never reads like the contract's own ABI.
-->
<script lang="ts">
	import type { CallView } from '#lib/core/inspect.ts';

	let { call }: { call: CallView } = $props();

	const STANDING = {
		Reproduced: {
			label: 'Arguments, decoded with the reproduced ABI',
			note: 'The bytes as the contract’s own types read them. What the call does is its code.'
		},
		Channel: {
			label: 'Arguments, decoded with the source channel’s ABI (not reproduced)',
			note: 'The types and names are the channel’s claim.'
		},
		Database: {
			label: 'Arguments, if the function is this database signature',
			note: 'From 4byte, without names: the selector may belong to another signature.'
		}
	} as const;
	const standing = $derived(STANDING[call.standing.kind]);
</script>

<figure class="arguments" data-testid="arguments" data-standing={call.standing.kind}>
	<figcaption>
		<strong data-testid="arguments-standing">{standing.label}</strong>
		<span class="muted">{standing.note}</span>
	</figcaption>
	<p><code data-testid="function">{call.signature}</code></p>
	{#if call.rows.length === 0}
		<p class="muted">No arguments.</p>
	{:else}
		{@render table(call.rows)}
	{/if}
	{#if call.nested}
		<section class="nested" data-testid="nested">
			<h5>{call.nested.schema}</h5>
			<ol>
				{#each call.nested.items as item, i (i)}
					<li data-testid="nested-item">
						<strong>{item.label}</strong>
						{#if item.summary}<span class="muted"> · {item.summary}</span>{/if}
						{#if item.notes.length > 0}
							<ul class="notes">
								{#each item.notes as note, j (j)}<li>{note}</li>{/each}
							</ul>
						{/if}
						{#if item.rows.length > 0}{@render table(item.rows)}{/if}
					</li>
				{/each}
			</ol>
		</section>
	{/if}
</figure>

{#snippet table(rows: CallView['rows'])}
	<table>
		<thead>
			<tr><th>Name</th><th>Type</th><th>Value</th></tr>
		</thead>
		<tbody>
			{#each rows as row, i (i)}
				<tr>
					<td style:padding-left="{row.depth}rem">{row.name}</td>
					<td><code>{row.ty}</code></td>
					<td>
						<code class="value">{row.value}</code>
						{#if row.note}<span class="muted">{row.note}</span>{/if}
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
{/snippet}

<style>
	.arguments {
		margin: 0.75rem 0;
		padding: 0.75rem;
		border: 1px dashed #888;
	}
	[data-standing='Channel'],
	[data-standing='Database'] {
		border-color: #8a5a00;
	}
	figcaption {
		display: grid;
		gap: 0.125rem;
	}
	table {
		border-collapse: collapse;
		width: 100%;
	}
	th,
	td {
		text-align: left;
		vertical-align: top;
		padding: 0.125rem 0.5rem 0.125rem 0;
	}
	td:last-child {
		display: grid;
		overflow-wrap: anywhere;
	}
	.value {
		white-space: pre-wrap;
		word-break: break-all;
	}
	.muted {
		color: #666;
	}
	.nested {
		margin-top: 0.75rem;
		border-top: 1px dotted #888;
	}
	.nested h5 {
		margin: 0.5rem 0;
		font-size: 0.95rem;
	}
	.nested ol {
		list-style: none;
		padding-left: 0;
	}
	.nested > ol > li {
		margin-bottom: 0.5rem;
	}
	.notes {
		margin: 0.25rem 0;
		color: #444;
	}
</style>
