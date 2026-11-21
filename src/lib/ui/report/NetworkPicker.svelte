<!--
	@component
	For a request that names no network: one line asking for one, the
	networks by name (most used first, the rest behind "More"), and "Other"
	for any chain ID with an optional RPC URL. A choice runs the request again
	right away and is kept, to be offered next time ("Last used: Base ·
	Change"), never applied by itself. Once chosen, the card's network chip says the network
	is the user's choice, not the request's. Shown in both modes, under the
	ticket. Without `onchain` (a recorded report) only the line shows.
-->
<script lang="ts">
	import { browser } from '$app/env';
	import type { InspectView, Report } from '#lib/core/inspect.ts';
	import { i18n } from '../i18n/index.svelte.ts';
	import { simpleOf } from '../i18n/simple/index.ts';
	import {
		keepChain,
		lastChain,
		needsChain,
		networkName,
		networksWith,
		requestHasChain,
		SHOWN_NETWORKS,
		type ChainChoice
	} from './network.ts';
	import ChainLogo from '../identity/ChainLogo.svelte';
	import { searchChains } from './network.ts';

	let {
		report,
		view,
		onchain
	}: {
		report: Report;
		view: InspectView;
		onchain?: (choice: ChainChoice) => void;
	} = $props();
	const m = $derived(simpleOf(i18n.code).network);
	const needs = $derived(needsChain(report));
	/** The network is set here, and the request itself names none. */
	const chosen = $derived(!!view.chain && !requestHasChain(view.input) ? view.chain : null);
	const list = $derived(networksWith((view as { chains?: { id: bigint; name: string }[] }).chains));
	const name = (id: string) => networkName(id, list) ?? `${m.chainId} ${id}`;

	/** The last network chosen (read in the browser; kept on a new choice). */
	let last: string | null = $derived(browser ? lastChain() : null);
	let choosing = $state(false);
	let more = $state(false);
	let other = $state(false);
	let chainId = $state('');
	let rpc = $state('');
	const valid = $derived(/^\d{1,12}$/.test(chainId.trim()));
	/** Every network the core names (its chain options), searchable by name or id. */
	let query = $state('');
	const found = $derived(searchChains(list, query));

	function choose(choice: ChainChoice) {
		keepChain(choice.chain);
		last = choice.chain;
		choosing = false;
		onchain?.(choice);
	}
</script>

{#if needs && !chosen}
	<div class="net" data-testid="network-picker" role="group" aria-label={m.ask}>
		<p class="ask">{m.ask}</p>
		{#if onchain}
			{#if last && !choosing}
				<div class="chips">
					<button type="button" class="chip primary" onclick={() => choose({ chain: last! })}
						>{m.useLast(name(last))}</button
					>
				</div>
				<p class="last">
					{m.last(name(last))}<span aria-hidden="true"> · </span><button
						type="button"
						class="link"
						onclick={() => (choosing = true)}>{m.change}</button
					>
				</p>
			{:else}
				<div class="chips">
					{#each more ? list : list.slice(0, SHOWN_NETWORKS) as n (n.id)}
						<button
							type="button"
							class="chip"
							data-chain={n.id}
							onclick={() => choose({ chain: n.id })}><ChainLogo chainId={n.id} />{n.name}</button
						>
					{/each}
					<button
						type="button"
						class="chip quiet"
						aria-expanded={more}
						onclick={() => (more = !more)}>{more ? m.fewer : m.more}</button
					>
					<button
						type="button"
						class="chip quiet"
						aria-expanded={other}
						onclick={() => (other = !other)}>{m.other}</button
					>
				</div>
				{#if other}
					<form
						class="other"
						onsubmit={(e) => {
							e.preventDefault();
							if (valid) choose({ chain: chainId.trim(), rpc: rpc.trim() || undefined });
						}}
					>
						<label class="search"
							><span>{m.search}</span><input
								type="search"
								autocomplete="off"
								spellcheck="false"
								data-testid="network-search"
								bind:value={query}
							/></label
						>
						{#if query.trim()}
							{#if found.length}
								<div class="chips found">
									{#each found as n (n.id)}
										<button
											type="button"
											class="chip"
											data-chain={n.id}
											onclick={() => choose({ chain: n.id, rpc: rpc.trim() || undefined })}
											><ChainLogo chainId={n.id} />{n.name}<span class="id">{n.id}</span></button
										>
									{/each}
								</div>
							{:else if /^\d{1,12}$/.test(query.trim())}
								<!-- A chain ID nobody names here: run on it as typed. -->
								<div class="chips found">
									<button
										type="button"
										class="chip"
										data-chain={query.trim()}
										onclick={() => choose({ chain: query.trim(), rpc: rpc.trim() || undefined })}
										><ChainLogo chainId={query.trim()} />{m.chainId}
										<span class="id">{query.trim()}</span></button
									>
								</div>
							{:else}<p class="hint">{m.noMatch}</p>{/if}
						{/if}
						<label
							><span>{m.chainId}</span><input
								inputmode="numeric"
								autocomplete="off"
								bind:value={chainId}
								aria-invalid={chainId !== '' && !valid}
							/></label
						>
						<label
							><span>{m.rpc}</span><input
								type="url"
								autocomplete="off"
								spellcheck="false"
								placeholder="https://"
								bind:value={rpc}
							/></label
						>
						<button type="submit" class="chip primary" disabled={!valid}>{m.run}</button>
						{#if chainId !== '' && !valid}<p class="bad">{m.badChain}</p>{/if}
					</form>
				{/if}
			{/if}
		{/if}
	</div>
{/if}

<style>
	.net {
		display: grid;
		gap: var(--space-2);
		width: 100%;
		padding: var(--space-3) var(--space-4);
		border: 1px dashed var(--line-strong);
		border-radius: var(--radius);
		background: var(--surface-2);
		text-align: left;
	}
	.ask {
		font-weight: 600;
		font-size: var(--text-sm);
	}
	.last,
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.3rem 0.75rem;
		border: 1px solid var(--line-strong);
		border-radius: 999px;
		background: var(--surface);
		color: var(--ink);
		font: inherit;
		font-size: var(--text-sm);
		cursor: pointer;
	}
	.chip:hover {
		border-color: var(--accent-line, var(--accent));
	}
	.chip.primary {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--ink-inverse, #fff);
	}
	.chip.primary:disabled {
		opacity: 0.5;
		cursor: default;
	}
	.chip .id {
		color: var(--ink-3);
		font-variant-numeric: tabular-nums;
	}
	.found,
	.search {
		flex-basis: 100%;
	}
	.other .search input {
		width: min(100%, 22rem);
	}
	.hint {
		flex-basis: 100%;
		margin: 0;
		color: var(--ink-3);
		font-size: var(--text-sm);
	}
	.chip.quiet {
		border-style: dashed;
		color: var(--ink-2);
	}
	.link {
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent);
		font: inherit;
		cursor: pointer;
	}
	.other {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: var(--space-2) var(--space-3);
	}
	.other label {
		display: grid;
		gap: 0.2rem;
		font-size: var(--text-xs);
		color: var(--ink-3);
	}
	.other input {
		min-width: 0;
		width: 9rem;
		padding: 0.3rem 0.5rem;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-sm);
		background: var(--surface);
		color: var(--ink);
		font: inherit;
		font-size: var(--text-sm);
	}
	.other input[type='url'] {
		width: 16rem;
		max-width: 100%;
	}
	.bad {
		width: 100%;
		color: var(--ink-2);
		font-size: var(--text-xs);
	}
</style>
