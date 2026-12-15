<script lang="ts">
	import AllowanceEditor from './AllowanceEditor.svelte';
	import AmountHero from './AmountHero.svelte';
	import BalanceChanges from './BalanceChanges.svelte';
	import CodeBlock from './CodeBlock.svelte';
	import DetailCard from './DetailCard.svelte';
	import IntentLabel from './IntentLabel.svelte';
	import IntentSentence from './IntentSentence.svelte';
	import KeyValueRows from './KeyValueRows.svelte';
	import NftHero from './NftHero.svelte';
	import PartyRow from './PartyRow.svelte';
	import PositiveNote from './PositiveNote.svelte';
	import SourceLine from './SourceLine.svelte';
	import SwapPair from './SwapPair.svelte';
	import VerdictPlace from './VerdictPlace.svelte';
	import WarningBanner from './WarningBanner.svelte';
	import type { Block } from '../model';

	/**
	 * The universal renderer: blocks in mock order, out. Nothing here knows
	 * what a swap or a permit is — which is what lets all 33 scenarios, and
	 * the ones nobody has drawn yet, come out of one code path.
	 */
	interface Props {
		blocks: Block[];
		/** `leg`: the batch leg whose card was tapped; absent = the single approval. */
		onchip?: (id: string, leg?: number) => void;
		/** The custom cap's keystrokes, on their way back to the guard. */
		oncustom?: (text: string, leg?: number) => void;
		/** cs-10: a message to read to its end has, or has not, been read (`CodeBlock`). */
		onmessageunread?: (unread: boolean) => void;
		/** dapp-15: "Check again" on a could-not-check line (`WarningBlock.recheck`). */
		onrecheck?: () => void;
		/**
		 * Spec 110 (a multisig proposal's short sheet): an address nobody has
		 * named is drawn once (its full form is under the sheet's "Details"),
		 * and a simulation that found nothing moving is one line, not a card.
		 * Off by default: the signing sheet draws as it always did.
		 */
		compact?: boolean;
	}

	let { blocks, onchip, oncustom, onmessageunread, onrecheck, compact = false }: Props = $props();

	/** The name is the address itself, or its short form ("0xABaB…aBAB"): nobody named it. */
	function unnamed(name: string, address: string): boolean {
		const n = name.trim().toLowerCase();
		const a = address.trim().toLowerCase();
		if (n === a) return true;
		const short = n.match(/^(0x[0-9a-f]+)(?:…|\.\.\.)([0-9a-f]+)$/);
		return !!short && a.startsWith(short[1]) && a.endsWith(short[2]);
	}

	/** A landed verdict that found nothing moving: its one line, for the short sheet. */
	function quietVerdict(block: Block): { note: string; source?: string } | null {
		if (!compact || block.kind !== 'verdict' || !block.landed || block.inner.length !== 1)
			return null;
		const only = block.inner[0];
		if (only.kind !== 'balances' || only.rows.length > 0 || !only.note) return null;
		return { note: only.note, source: only.source };
	}
</script>

{#each blocks as block, i (i)}
	{#if block.kind === 'intent'}
		<IntentLabel text={block.text} tone={block.tone} />
	{:else if block.kind === 'amount'}
		<AmountHero line={block.line} card={block.card} note={block.note} />
	{:else if block.kind === 'swap'}
		<SwapPair pay={block.pay} receive={block.receive} />
	{:else if block.kind === 'nft'}
		<NftHero id={block.id} collection={block.collection} />
	{:else if block.kind === 'sentence'}
		<IntentSentence text={block.text} tone={block.tone} />
	{:else if block.kind === 'allowance'}
		<AllowanceEditor
			label={block.label}
			value={block.value}
			valueTone={block.valueTone}
			chips={block.chips}
			note={block.note}
			resultingTotal={block.resultingTotal}
			custom={block.custom}
			onchip={(id) => onchip?.(id, block.leg)}
			oncustom={(text) => oncustom?.(text, block.leg)}
		/>
	{:else if block.kind === 'party'}
		<PartyRow
			label={block.label}
			name={block.name}
			address={compact && block.address && unnamed(block.name, block.address)
				? undefined
				: block.address}
			badge={block.badge}
			source={block.source}
		/>
	{:else if block.kind === 'source'}
		<SourceLine text={block.text} tone={block.tone} />
	{:else if block.kind === 'rows'}
		<KeyValueRows rows={block.rows} />
	{:else if block.kind === 'warning'}
		<WarningBanner
			tone={block.tone}
			text={block.text}
			verdict={block.verdict}
			recheck={block.recheck}
			ownNode={block.ownNode}
			{onrecheck}
		/>
	{:else if block.kind === 'positive'}
		<PositiveNote text={block.text} />
	{:else if block.kind === 'code'}
		<CodeBlock
			lines={block.lines}
			note={block.note}
			onunread={block.readToEnd ? (unread) => onmessageunread?.(unread) : undefined}
		/>
	{:else if block.kind === 'card'}
		<DetailCard title={block.title} rows={block.rows} tone={block.tone} />
	{:else if block.kind === 'verdict' && quietVerdict(block)}
		{@const quiet = quietVerdict(block)!}
		<p class="balances-line" data-testid="balances-line">
			{quiet.note}{#if quiet.source}<span class="balances-source">{` · ${quiet.source}`}</span>{/if}
		</p>
	{:else if block.kind === 'verdict'}
		<VerdictPlace inner={block.inner} rooms={block.rooms} landed={block.landed} {onrecheck} />
	{:else if compact && block.kind === 'balances' && block.rows.length === 0 && block.note}
		<p class="balances-line" data-testid="balances-line">
			{block.note}{#if block.source}<span class="balances-source">{` · ${block.source}`}</span>{/if}
		</p>
	{:else}
		<BalanceChanges
			title={block.title}
			rows={block.rows}
			note={block.note}
			noteTone={block.noteTone}
			source={block.source}
			verdict={block.verdict}
		/>
	{/if}
{/each}

<style>
	.balances-line {
		margin: 0;
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		color: var(--color-fg-base);
	}
	.balances-source {
		font-size: calc(var(--text-xs) * var(--text-scale, 1));
		color: var(--color-fg-muted);
	}
</style>
