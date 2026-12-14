<!--
	@component
	The account page's client rows: the apps signed in to this address with a client credential
	(docs/api.md "Client credentials"), each with its label, first and last use, and Remove. Read
	with the page's own sub3 session; a client credential cannot list or remove others.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import ApiErrorLine from '#lib/ui/ApiErrorLine.svelte';
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import { dateFor } from '#lib/ui/i18n/format.ts';
	import type { ApiError } from './api.ts';
	import { listClients, removeClient, type ClientRow } from './clients-api.ts';
	import { clientsOf } from './clients-i18n/index.ts';

	let { token }: { token: string } = $props();

	const s = $derived(clientsOf(i18n.code));
	const d = $derived(dateFor(i18n.locale.intl));

	let rows: ClientRow[] | null = $state(null);
	let error: ApiError | null = $state(null);
	let removing: string | null = $state(null);
	let removed: string | null = $state(null);

	async function load() {
		const r = await listClients(token);
		if (r.ok) {
			rows = r.data.clients;
			error = null;
		} else error = r;
	}

	async function remove(row: ClientRow) {
		removing = row.client_id;
		const r = await removeClient(token, row.client_id);
		removing = null;
		if (!r.ok) {
			error = r;
			return;
		}
		removed = row.label;
		await load();
	}

	onMount(() => void load());
</script>

<section class="card wide clients" aria-labelledby="clients-h" data-testid="clients">
	<h2 id="clients-h">{s.title}</h2>
	<p class="muted small">{s.lede}</p>
	{#if rows === null && !error}
		<div class="lines" aria-hidden="true"><span class="skeleton" style:width="60%"></span></div>
	{:else if rows && rows.length === 0}
		<p class="muted" data-testid="clients-none">{s.none}</p>
	{:else if rows}
		<table>
			<thead>
				<tr>
					<th scope="col">{s.app}</th>
					<th scope="col">{s.firstUsed}</th>
					<th scope="col">{s.lastUsed}</th>
					<th scope="col"><span class="sr-only">{s.remove}</span></th>
				</tr>
			</thead>
			<tbody>
				{#each rows as row (row.client_id)}
					<tr data-testid="client-row">
						<th scope="row">
							<span class="label">{row.label}</span>
							<span class="muted small app">{row.app}</span>
						</th>
						<td>{d.day(Date.parse(row.created_at) / 1000)}</td>
						<td>{d.time(Date.parse(row.last_used_at))}</td>
						<td class="end">
							<button
								type="button"
								class="btn small quiet"
								disabled={removing !== null}
								onclick={() => remove(row)}
								>{removing === row.client_id ? s.removing : s.remove}</button
							>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}
	{#if removed}<p class="notice" data-testid="client-removed">{s.removed(removed)}</p>{/if}
	{#if error}<p class="notice" data-testid="clients-error"><ApiErrorLine {error} /></p>{/if}
</section>

<style>
	.clients {
		display: grid;
		gap: var(--space-3);
		align-content: start;
		padding: var(--space-5);
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--surface);
		grid-column: 1 / -1;
	}
	h2 {
		font-size: var(--text-lg);
	}
	.small {
		font-size: var(--text-sm);
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: var(--text-sm);
	}
	th,
	td {
		text-align: start;
		padding: var(--space-2) var(--space-2) var(--space-2) 0;
		border-top: 1px solid var(--line);
		vertical-align: baseline;
	}
	thead th {
		border-top: 0;
		color: var(--ink-3);
		font-weight: 500;
	}
	tbody th {
		font-weight: 600;
	}
	.label {
		display: block;
		overflow-wrap: anywhere;
	}
	.app {
		display: block;
		font-weight: 400;
	}
	.end {
		text-align: end;
		padding-right: 0;
	}
	.notice {
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius);
		background: var(--surface-2);
		font-size: var(--text-sm);
		color: var(--ink-2);
	}
	.lines {
		display: grid;
		gap: 0.55rem;
	}
</style>
