<!--
	@component
	A transaction entered by its hash or a link, before (or instead of) its report
	(`ResultView::Transaction`): the lookup's progress, what was not found and where it was asked,
	a network to choose (a bare hash not on the relay's networks, or found on several: never one
	picked), or the receipt of one that is no one's request (a deposit, a system transaction).
	Every sentence is the core's message in the reader's language.
-->
<script lang="ts">
	import Msg from '../msg/Msg.svelte';
	import { WORDS } from '../msg/words.ts';
	import { baseOf } from '#lib/locale/text/template.ts';
	import type { WordKey } from '../msg/types.ts';
	import { i18n } from '../i18n/index.svelte.ts';
	import MinedLines from '../result/MinedLines.svelte';
	import { minedOf, minedWordsOf } from '../result/mined.ts';
	import { minedCardOf, minedCardWordsOf, timeText } from '../result/mined-card.ts';
	import type { Msg as CoreMsg } from '../msg/types.ts';
	import type { ChainChoice } from './network.ts';

	/** The parts of `TxLookup` this page shows. */
	interface Lookup {
		hash: string;
		status: { kind: string };
		statements: { label: string; msg: CoreMsg | null }[];
		choose: (number | bigint)[];
		mined: unknown;
	}

	let { lookup, onchain }: { lookup: Lookup; onchain?: (choice: ChainChoice) => void } = $props();
	const w = $derived(minedWordsOf(i18n.code));
	const busy = $derived(['Probing', 'Fetching'].includes(lookup.status.kind));
	const receipt = $derived(minedOf({ mined: lookup.mined } as never));
	/** The receipt in one line, as on a card; its full statements folded under it (no steps here). */
	const chain = $derived(receipt ? minedCardOf(receipt, i18n.locale.intl).chain : null);
	const cw = $derived(minedCardWordsOf(i18n.code));
	/** The network's name, as the messages word it (a chain without one: its ID). */
	const NET: Record<string, WordKey> = {
		'1': 'NetEthereum',
		'56': 'NetBnbChain',
		'8453': 'NetBase',
		'137': 'NetPolygon',
		'42161': 'NetArbitrumOne',
		'43114': 'NetAvalanche',
		'10': 'NetOptimism',
		'143': 'NetMonad',
		'4663': 'NetRobinhood',
		'5042': 'NetArc',
		'196': 'NetXLayer',
		'5000': 'NetMantle',
		'100': 'NetGnosis',
		'4217': 'NetTempo',
		'480': 'NetWorldChain',
		'42220': 'NetCelo',
		'130': 'NetUnichain',
		'57073': 'NetInk',
		'1868': 'NetSoneium',
		'8217': 'NetKaia'
	};
	const nameOf = (id: string) => {
		const k = NET[id];
		return k ? baseOf(WORDS[i18n.code][k]) : id;
	};
</script>

<section class="lookup" data-testid="tx-lookup" data-status={lookup.status.kind} aria-busy={busy}>
	<h2 class="title">{w.lookup}</h2>
	<p class="hash" lang="en"><code>{lookup.hash}</code></p>
	{#each lookup.statements as s, i (i)}{#if s.msg}<p
				class="line"
				data-testid="lookup-line"
				data-msg={s.msg.id.kind}
			>
				<Msg msg={s.msg} code={i18n.code} intl={i18n.locale.intl} />
			</p>{/if}{/each}
	{#if receipt && chain && receipt.onChain.length}
		<div class="receipt" data-testid="lookup-receipt">
			<span class="k">{w.onChain}</span>
			<div>
				<p class="chips">
					<span class="st" data-testid="onchain-status" data-status={chain.status}
						>{cw.status[chain.status]}</span
					>{#if chain.time != null}<span class="sep" aria-hidden="true">·</span><span
							data-testid="onchain-time">{timeText(chain.time, i18n.locale.intl)}</span
						>{/if}{#if chain.fee}<span class="sep" aria-hidden="true">·</span><span
							data-testid="onchain-fee"
							title={chain.fee.exact}>{cw.fee(chain.fee.text)}</span
						>{/if}
				</p>
				<details class="full" data-testid="lookup-receipt-details">
					<summary>{cw.receiptDetails}</summary>
					<MinedLines lines={receipt.onChain} testid="onchain-line" />
				</details>
			</div>
		</div>
	{/if}
	{#if lookup.choose.length && onchain}
		<div class="choose" role="group" aria-label={w.choose} data-testid="lookup-choose">
			<span class="k">{w.choose}</span>
			{#each lookup.choose as id (String(id))}
				<button
					type="button"
					data-testid="lookup-chain-{String(id)}"
					onclick={() => onchain({ chain: String(id) })}>{nameOf(String(id))}</button
				>
			{/each}
		</div>
	{/if}
</section>

<style>
	.lookup {
		display: grid;
		gap: var(--space-2);
		padding: var(--space-4);
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-lg);
		background: var(--surface);
	}
	.title {
		margin: 0;
		font-size: var(--text-md);
	}
	.hash {
		margin: 0;
		font-size: var(--text-xs);
		overflow-wrap: anywhere;
	}
	.hash code {
		font-family: var(--font-mono);
	}
	.line {
		margin: 0;
		line-height: 1.55;
		overflow-wrap: anywhere;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0 0.4rem;
		margin: 0;
	}
	.chips .sep {
		color: var(--ink-3);
	}
	.full summary {
		color: var(--ink-3);
		font-size: var(--text-sm);
		cursor: pointer;
	}
	.receipt {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0 var(--space-3);
		font-size: var(--text-sm);
	}
	.k {
		color: var(--ink-3);
	}
	.choose {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.35rem;
	}
	.choose .k {
		flex-basis: 100%;
	}
	.choose button {
		font: inherit;
		font-size: var(--text-sm);
		padding: 0.2rem 0.65rem;
		border: 1px solid var(--line-strong);
		border-radius: 999px;
		background: transparent;
		color: inherit;
		cursor: pointer;
	}
</style>
