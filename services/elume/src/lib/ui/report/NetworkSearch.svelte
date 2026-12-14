<!--
	@component
	The network picker's search: a combobox over Elume's own networks (shipped
	with the app, searchable at once) and the chain directory's full list
	(merged in when it arrives), searched in this page on every keystroke:
	nothing typed is ever sent. Arrow keys move through the results, Enter
	chooses, Escape clears. A network Elume has no rules of its own for says
	so on the hint line; testnets are tagged. Logos are only this site's
	copies here: a result's chain ID fetched from the service would tell it
	what was typed.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import ChainLogo from '../identity/ChainLogo.svelte';
	import { i18n } from '../i18n/index.svelte.ts';
	import { simpleOf } from '../i18n/simple/index.ts';
	import { buildIndex, isRuled, queryId, searchNetworks, type Net } from './chain-search.ts';
	import { directory, wantDirectory } from './directory.svelte.ts';

	let {
		extra = [],
		onchoose
	}: {
		/** The picker's own networks (a chain the core named from the directory among them). */
		extra?: readonly { id: string; name: string }[];
		onchoose: (net: Net) => void;
	} = $props();
	const m = $derived(simpleOf(i18n.code).network);
	const uid = $props.id();
	const listId = `${uid}-results`;
	const optId = (i: number) => `${uid}-opt-${i}`;

	let query = $state('');
	let active = $state(0);

	const extraKey = $derived(extra.map((x) => `${x.id}:${x.name}`).join('|'));
	/** Built once per list (Elume's, then with the directory's): not per keystroke. */
	const index = $derived.by(() => {
		void extraKey;
		return buildIndex(
			directory.list,
			untrack(() => extra)
		);
	});
	const found = $derived(searchNetworks(index, query));
	/** The results, and a chain ID typed that no list names: offered as typed. */
	const options: Net[] = $derived.by(() => {
		const id = queryId(query);
		if (!id || found.nets.some((n) => n.id === id)) return found.nets;
		return [
			...found.nets,
			{ id, name: `${m.chainId} ${id}`, testnet: false, ruled: isRuled(id), from: 'directory' }
		];
	});
	const open = $derived(!!query.trim() && options.length > 0);
	const current = $derived(open ? options[Math.min(active, options.length - 1)] : null);

	function pick(n: Net) {
		onchoose(n);
	}
	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			if (!open) return;
			e.preventDefault();
			const d = e.key === 'ArrowDown' ? 1 : -1;
			active = (active + d + options.length) % options.length;
			document.getElementById(optId(active))?.scrollIntoView?.({ block: 'nearest' });
		} else if (e.key === 'Enter' && current) {
			e.preventDefault();
			pick(current);
		} else if (e.key === 'Escape' && query) {
			e.preventDefault();
			query = '';
			active = 0;
		}
	}
</script>

<label class="search"
	><span>{m.search}</span><input
		type="search"
		autocomplete="off"
		spellcheck="false"
		role="combobox"
		aria-autocomplete="list"
		aria-expanded={open}
		aria-controls={listId}
		aria-activedescendant={current ? optId(options.indexOf(current)) : undefined}
		data-testid="network-search"
		bind:value={query}
		onfocus={wantDirectory}
		oninput={() => (active = 0)}
		{onkeydown}
	/></label
>
{#if query.trim()}
	{#if found.closest}<p class="hint" data-testid="network-closest">{m.closest}</p>{/if}
	<ul
		class="chips found"
		role="listbox"
		id={listId}
		aria-label={m.search}
		data-testid="network-results"
		hidden={!open}
	>
		{#each options as n, i (n.id)}
			<li
				role="option"
				id={optId(i)}
				tabindex="-1"
				class="chip"
				class:active={current === n}
				aria-selected={current === n}
				data-chain={n.id}
				onclick={() => pick(n)}
				onkeydown={(e) => e.key === 'Enter' && pick(n)}
				onpointermove={() => (active = i)}
			>
				<ChainLogo chainId={n.id} local />{n.name}{#if n.testnet && !n.name
						.toLowerCase()
						.includes(m.testnet)}<span class="tag">{m.testnet}</span>{/if}<span class="id"
					>{n.id}</span
				>
			</li>
		{/each}
	</ul>
	{#if !options.length}<p class="hint" data-testid="network-no-match">{m.noMatch}</p>{/if}
	{#if current && !current.ruled}<p class="hint" data-testid="network-rules-hint">
			{m.notRuled(current.name)}
		</p>{/if}
	{#if directory.status === 'loading'}<p class="hint" role="status" data-testid="network-loading">
			{m.loading}
		</p>{:else if directory.status === 'failed'}<p
			class="hint"
			role="status"
			data-testid="network-directory-failed"
		>
			{m.unreachable}
		</p>{/if}
{/if}

<style>
	.search {
		display: grid;
		gap: 0.2rem;
		flex-basis: 100%;
		font-size: var(--text-xs);
		color: var(--ink-3);
	}
	.search input {
		min-width: 0;
		width: min(100%, 22rem);
		padding: 0.3rem 0.5rem;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-sm);
		background: var(--surface);
		color: var(--ink);
		font: inherit;
		font-size: var(--text-sm);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
		flex-basis: 100%;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.chips[hidden] {
		display: none;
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
		font-size: var(--text-sm);
		cursor: pointer;
	}
	.chip:hover,
	.chip.active {
		border-color: var(--accent-line, var(--accent));
	}
	.chip.active {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.chip .id,
	.chip .tag {
		color: var(--ink-3);
		font-variant-numeric: tabular-nums;
	}
	.hint {
		flex-basis: 100%;
		margin: 0;
		color: var(--ink-3);
		font-size: var(--text-sm);
	}
</style>
