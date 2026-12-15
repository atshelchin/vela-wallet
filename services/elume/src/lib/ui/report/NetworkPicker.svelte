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
		anyChainAuthorization,
		SHOWN_NETWORKS,
		type ChainChoice
	} from './network.ts';
	import ChainLogo from '../identity/ChainLogo.svelte';
	import NetworkSearch from './NetworkSearch.svelte';
	import { isRuled, shippedName, type Net } from './chain-search.ts';
	import { directoryName, wantDirectory } from './directory.svelte.ts';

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
	/** An authorization for chain ID 0: valid on every chain (u23 F5), not "names no network". */
	const anyChain = $derived(anyChainAuthorization(view.input));
	/** The network is set here, and the request itself names none. */
	const chosen = $derived(!!view.chain && !requestHasChain(view.input) ? view.chain : null);
	const list = $derived(networksWith((view as { chains?: { id: bigint; name: string }[] }).chains));
	/**
	 * A network chosen from the chain directory: its name there (its claim), kept for "last used".
	 * The directory's list is fetched once, on focus of these fields (directory.svelte.ts); nothing
	 * is asked of it per chain ID or per keystroke.
	 */
	const NAMES_KEY = 'elume.chainNames';
	let dirNames: Record<string, string> = $state(
		browser
			? (() => {
					try {
						return JSON.parse(localStorage.getItem(NAMES_KEY) ?? '{}') as Record<string, string>;
					} catch {
						return {};
					}
				})()
			: {}
	);
	function keepName(id: string, n: string) {
		if (dirNames[id] === n) return;
		dirNames = { ...dirNames, [id]: n.slice(0, 80) };
		try {
			localStorage.setItem(NAMES_KEY, JSON.stringify(dirNames));
		} catch {
			// Storage refused: the name is kept for this page only.
		}
	}
	const known = (id: string) =>
		networkName(id, list) ?? shippedName(id) ?? directoryName(id) ?? dirNames[id] ?? null;
	const name = (id: string) => known(id) ?? `${m.chainId} ${id}`;

	/** The last network chosen (read in the browser; kept on a new choice). */
	let last: string | null = $derived(browser ? lastChain() : null);
	let choosing = $state(false);
	let more = $state(false);
	let other = $state(false);
	let chainId = $state('');
	let rpc = $state('');
	const valid = $derived(/^\d{1,12}$/.test(chainId.trim()));
	/** A network found by the search: chosen; a directory one's name kept for "last used". */
	function found(n: Net) {
		if (n.from === 'directory' && directoryName(n.id)) keepName(n.id, n.name);
		choose({ chain: n.id, rpc: rpc.trim() || undefined });
	}

	function choose(choice: ChainChoice) {
		keepChain(choice.chain);
		last = choice.chain;
		choosing = false;
		onchain?.(choice);
	}
</script>

{#if needs && !chosen}
	<div
		class="net"
		data-testid="network-picker"
		role="group"
		aria-label={anyChain ? m.anyChain : m.ask}
	>
		<p class="ask" data-any-chain={anyChain || undefined}>{anyChain ? m.anyChain : m.ask}</p>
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
						onfocusin={wantDirectory}
						onsubmit={(e) => {
							e.preventDefault();
							if (valid) choose({ chain: chainId.trim(), rpc: rpc.trim() || undefined });
						}}
					>
						<NetworkSearch extra={list} onchoose={found} />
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
						{#if chainId !== '' && !valid}<p class="bad">
								{m.badChain}
							</p>{:else if valid}{@const id = chainId.trim()}{#if known(id)}<p
									class="hint"
									data-testid="network-directory-name"
								>
									{known(id)}
								</p>{/if}{#if !isRuled(id)}<p class="hint" data-testid="network-rules-hint-id">
									{m.notRuled(name(id))}
								</p>{/if}{/if}
						<p class="hint" data-testid="network-not-listed">{m.notListed}</p>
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
