<script lang="ts">
	/**
	 * Spec 111 B3 — a network Vela does not ship, described by the person.
	 *
	 * Nothing about a network is looked up any more: its chain ID, name, coin,
	 * RPC and explorer are what the person types here, and the core checks
	 * them (`chain_described`): the RPC must answer for that chain, and Vela's
	 * contracts must be there. Shared by Settings' wizard and the add-token
	 * sheet's network tab. What the fields hold is this form's until it is
	 * sent; the button waits for a chain ID the core can read.
	 */
	import Button from '#lib/ui/Button.svelte';
	import type { DescribeNetworkWords } from '../messages';
	import type { NetworkDescribed } from '../net-events';

	interface Props {
		words: DescribeNetworkWords;
		/** Absent: the gallery's pure picture. */
		ondescribe?: (network: NetworkDescribed) => void;
	}

	let { words, ondescribe }: Props = $props();

	let chainId = $state('');
	let name = $state('');
	let symbol = $state('');
	let rpcUrl = $state('');
	let explorer = $state('');

	/** A chain ID the core reads (`u32`, above zero), or null. */
	const parsedChainId = $derived.by(() => {
		const text = chainId.trim();
		if (!/^\d{1,10}$/.test(text)) return null;
		const id = Number(text);
		return id > 0 && id <= 0xffff_ffff ? id : null;
	});

	function send() {
		if (parsedChainId === null) return;
		ondescribe?.({
			chain_id: parsedChainId,
			name: name.trim(),
			native_symbol: symbol.trim(),
			rpc_url: rpcUrl.trim(),
			explorer_url: explorer.trim()
		});
	}
</script>

<form
	class="describe"
	data-testid="describe-network"
	onsubmit={(event) => {
		event.preventDefault();
		send();
	}}
>
	<label class="field">
		<span class="label">{words.chainId}</span>
		<input type="text" inputmode="numeric" autocomplete="off" bind:value={chainId} />
	</label>
	<label class="field">
		<span class="label">{words.name}</span>
		<input type="text" autocomplete="off" bind:value={name} />
	</label>
	<label class="field">
		<span class="label">{words.symbol}</span>
		<input type="text" autocomplete="off" autocapitalize="characters" bind:value={symbol} />
	</label>
	<label class="field">
		<span class="label">{words.rpcUrl}</span>
		<input type="url" inputmode="url" autocomplete="off" spellcheck="false" bind:value={rpcUrl} />
	</label>
	<label class="field">
		<span class="label">{words.explorer}</span>
		<input type="url" inputmode="url" autocomplete="off" spellcheck="false" bind:value={explorer} />
	</label>
	<Button variant="primary" shape="rounded" onclick={send} disabled={parsedChainId === null}>
		{words.check}
	</Button>
</form>

<style>
	.describe {
		display: flex;
		flex-direction: column;
		gap: var(--space-lg);
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: var(--space-xs);
	}

	.label {
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		font-weight: var(--weight-semibold);
		color: var(--color-fg-subtle);
	}

	input {
		min-height: var(--size-control-md);
		padding-inline: var(--space-lg);
		border: none;
		border-radius: var(--radius-lg);
		background: var(--color-bg-raised);
		font-family: var(--font-ui);
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		color: var(--color-fg-base);
		outline: none;
	}
</style>
