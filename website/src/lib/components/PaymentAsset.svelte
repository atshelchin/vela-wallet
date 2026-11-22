<script lang="ts">
	// What the user pays with: a stablecoin, on one of the networks it can be paid on. With one network (the usual
	// case) it is a single preselected option. With several, the currency is named once and the person chooses the
	// network: it is the same money everywhere, only where it is paid from differs.
	import type { Network } from '#lib/api.ts';
	import { t } from '#lib/i18n/index.ts';

	/** One way to pay: a network and its stablecoin. `note` says what choosing it adds (a crossing fee). */
	export type PayOption = Pick<Network, 'chainId' | 'token' | 'symbol' | 'name'> & {
		testnet?: boolean;
		note?: string;
	};

	let { options, selected = $bindable(0) }: { options: PayOption[]; selected?: number } = $props();
</script>

{#snippet coin(symbol: string)}
	{#if symbol.toUpperCase() === 'USDC'}
		<svg viewBox="0 0 32 32" aria-hidden="true">
			<circle cx="16" cy="16" r="16" fill="#2775CA" />
			<path
				fill="#fff"
				d="M20.4 18.1c0-2.3-1.4-3.1-4.2-3.4-2-.3-2.4-.8-2.4-1.7s.7-1.5 2-1.5c1.2 0 1.8.4 2.1 1.4.1.2.2.3.4.3h1c.3 0 .4-.2.4-.4-.3-1.4-1.3-2.5-2.8-2.7V8.6c0-.3-.2-.4-.5-.5h-.9c-.3 0-.4.2-.5.5v1.5c-1.9.3-3.1 1.5-3.1 3.1 0 2.2 1.3 3 4.1 3.4 1.9.3 2.4.8 2.4 1.8s-.9 1.7-2.2 1.7c-1.7 0-2.3-.7-2.5-1.7-.1-.3-.2-.4-.5-.4h-1c-.3 0-.4.2-.4.4.3 1.6 1.3 2.7 3.3 3v1.5c0 .3.2.4.5.5h.9c.3 0 .4-.2.5-.5V22c1.9-.3 3.2-1.6 3.2-3.3z"
			/>
			<path
				fill="#fff"
				d="M12.9 24.8c-4.9-1.8-7.5-7.2-5.6-12.1 1-2.7 3.1-4.7 5.6-5.6.3-.1.4-.3.4-.6v-.9c0-.2-.1-.4-.4-.5h-.2c-5.9 1.8-9.1 8.1-7.3 14 1.1 3.5 3.8 6.2 7.3 7.3.2.1.5 0 .5-.3.1-.1.1-.2.1-.4v-.9c0-.2-.2-.4-.4-.5zm6.5-19.4c-.2-.1-.5 0-.5.3-.1.1-.1.2-.1.4v.9c0 .3.2.5.4.6 4.9 1.8 7.5 7.2 5.6 12.1-1 2.7-3.1 4.7-5.6 5.6-.3.1-.4.3-.4.6v.9c0 .2.1.4.4.5h.2c5.9-1.8 9.1-8.1 7.3-14-1.1-3.5-3.9-6.3-7.3-7.3z"
			/>
		</svg>
	{:else}
		<span class="coin" aria-hidden="true">{symbol.slice(0, 1)}</span>
	{/if}
{/snippet}

{#snippet mark()}
	<span class="check" aria-hidden="true">
		<svg viewBox="0 0 16 16"><path d="M4 8.5 6.8 11 12 5.5" /></svg>
	</span>
{/snippet}

<div class="pay">
	{#if options.length > 1}
		<!-- One currency, several networks: the currency once, then the choice of network. -->
		<div class="asset">
			<span class="token">{@render coin(options[0].symbol)}</span>
			<span class="symbol grow">{options[0].symbol}</span>
			{#if options[0].testnet}<span class="tag">{t('checkout.assetTestnet')}</span>{/if}
		</div>
		<!-- A list, one line per network: it stays readable with four or five of them. -->
		<div class="networks" role="radiogroup" aria-label={t('checkout.assetNetworksLabel')}>
			{#each options as net, i (`${net.chainId}:${net.token}`)}
				<button
					type="button"
					role="radio"
					class="choice"
					aria-checked={selected === i}
					class:selected={selected === i}
					onclick={() => (selected = i)}
				>
					{@render mark()}
					<span class="name">{net.name}</span>
					{#if net.note}<span class="note">{net.note}</span>{/if}
				</button>
			{/each}
		</div>
	{:else}
		<div class="options" role="radiogroup" aria-label={t('checkout.assetOptionsLabel')}>
			{#each options as net, i (`${net.chainId}:${net.token}`)}
				<button
					type="button"
					role="radio"
					aria-checked={selected === i}
					class:selected={selected === i}
					onclick={() => (selected = i)}
				>
					<span class="token">
						{@render coin(net.symbol)}
						<span class="chain" class:test={net.testnet} title={net.name} aria-hidden="true"
							>{net.name.slice(0, 1)}</span
						>
					</span>
					<span class="text">
						<span class="symbol">{net.symbol}</span>
						<span class="network"
							>{net.note
								? t('checkout.assetOnNote', { network: net.name, note: net.note })
								: t('checkout.assetOn', { network: net.name })}</span
						>
					</span>
					{#if net.testnet}<span class="tag">{t('checkout.assetTestnet')}</span>{/if}
					{@render mark()}
				</button>
			{/each}
		</div>
	{/if}
</div>

<style>
	.pay {
		margin: 0;
	}
	.options {
		display: grid;
		/* Never wider than the card, whatever an option says. */
		grid-template-columns: minmax(0, 1fr);
		gap: 8px;
	}
	.asset {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 2px 2px 12px;
	}
	.grow {
		flex: 1;
	}
	.networks {
		border: 1px solid var(--line);
		border-radius: 12px;
		overflow: hidden;
	}
	button {
		display: flex;
		align-items: center;
		gap: 12px;
		width: 100%;
		height: auto;
		padding: 14px;
		text-align: left;
		font: inherit;
		color: var(--text);
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: 12px;
		cursor: pointer;
		transition:
			border-color 0.15s,
			background 0.15s;
	}
	button.choice {
		gap: 10px;
		padding: 11px 14px;
		border: 0;
		border-radius: 0;
	}
	button.choice + button.choice {
		border-top: 1px solid var(--line);
	}
	.name {
		flex: 1;
		min-width: 0;
		font-weight: 500;
	}
	button.selected .name {
		font-weight: 600;
	}
	.note {
		flex: none;
		font-size: 13px;
		color: var(--muted);
	}
	button:hover {
		border-color: var(--line-strong);
	}
	button.selected {
		border-color: var(--selected);
		background: var(--surface-2);
	}
	.token {
		position: relative;
		width: 34px;
		height: 34px;
		flex: none;
	}
	.token :global(svg),
	.coin {
		width: 34px;
		height: 34px;
	}
	.coin {
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: var(--text);
		color: var(--surface);
		font-weight: 700;
	}
	.chain {
		position: absolute;
		right: -3px;
		bottom: -3px;
		display: grid;
		place-items: center;
		width: 16px;
		height: 16px;
		border-radius: 50%;
		border: 2px solid var(--surface);
		background: var(--text);
		color: var(--surface);
		font-size: 9px;
		font-weight: 700;
	}
	.text {
		display: grid;
		/* The text wraps inside its own column; the tag and the mark keep their place beside it. */
		grid-template-columns: minmax(0, 1fr);
		flex: 1;
		min-width: 0;
		line-height: 1.3;
	}
	.symbol {
		font-weight: 600;
	}
	.network {
		font-size: 13px;
		color: var(--muted);
		overflow-wrap: anywhere;
	}
	.tag {
		font-size: 11px;
		font-weight: 600;
		padding: 2px 8px;
		border-radius: 999px;
		color: var(--warn);
		background: color-mix(in srgb, var(--warn) 12%, transparent);
	}
	.check {
		display: grid;
		place-items: center;
		width: 20px;
		height: 20px;
		flex: none;
		border-radius: 50%;
		border: 1.5px solid var(--line-strong);
	}
	.check :global(svg) {
		width: 12px;
		height: 12px;
		fill: none;
		stroke: transparent;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	button.selected .check {
		border-color: var(--selected);
		background: var(--selected);
	}
	button.selected .check :global(svg) {
		stroke: var(--surface);
	}
</style>
