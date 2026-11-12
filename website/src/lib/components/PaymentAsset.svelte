<script lang="ts">
	// What the user pays with: one option per network, each with its single stablecoin. Today there is one
	// network per environment, so the one option is preselected; more networks add options here.
	import type { Network } from '#lib/api.ts';

	let { options, selected = $bindable(0) }: { options: Network[]; selected?: number } = $props();
</script>

<div class="pay">
	<div class="options" role="radiogroup" aria-label="Currency and network">
		{#each options as net, i (`${net.chainId}:${net.token}`)}
			<button
				type="button"
				role="radio"
				aria-checked={selected === i}
				class:selected={selected === i}
				onclick={() => (selected = i)}
			>
				<span class="token">
					{#if net.symbol.toUpperCase() === 'USDC'}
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
						<span class="coin" aria-hidden="true">{net.symbol.slice(0, 1)}</span>
					{/if}
					<span class="chain" class:test={net.testnet} title={net.name} aria-hidden="true"
						>{net.name.slice(0, 1)}</span
					>
				</span>
				<span class="text">
					<span class="symbol">{net.symbol}</span>
					<span class="network">on {net.name}</span>
				</span>
				{#if net.testnet}<span class="tag">Testnet</span>{/if}
				<span class="check" aria-hidden="true">
					<svg viewBox="0 0 16 16"><path d="M4 8.5 6.8 11 12 5.5" /></svg>
				</span>
			</button>
		{/each}
	</div>
</div>

<style>
	.pay {
		margin: 0;
	}
	.options {
		display: grid;
		gap: 8px;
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
	.token svg,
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
	.check svg {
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
	button.selected .check svg {
		stroke: var(--surface);
	}
</style>
