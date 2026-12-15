<script lang="ts">
	/**
	 * Spec 111 "Activate" — in the copy, "Save this wallet to Ethereum" (the
	 * copy never says "activate"; the code keeps `activation`): the home's one
	 * card while the wallet is not active on Ethereum.
	 *
	 * B14 (owner, 2026-12-07): a title, ONE body for every wallet (its address
	 * setup is stored only in this browser until its first transaction on
	 * Ethereum mainnet saves it; cleared before then, it may not be
	 * recoverable), the browser line when `navigator.storage.persist()` was
	 * refused (`storage_key`), and Save to Ethereum — only once the core says
	 * the account can pay for it (`activate_card`'s `enabled`: some coin the
	 * relay takes on Ethereum — ETH or a supported stablecoin — covers the
	 * activation's live quote in it). No address and no amounts: an address
	 * beside "send money here" reads like a scam. The button opens the
	 * ordinary send as the activation (`activate: true`), where the fee is
	 * shown at confirm like any send's, paid in a coin that covers it (the fee
	 * machine's own choice, D4).
	 *
	 * Once Save was sent and its transaction is not on the RPC pool yet
	 * (`card.confirming`, the core's `deployment_pending`), the card says it
	 * is confirming on Ethereum in place of the button — pressing Save again
	 * would only pay twice. If the pool then shows it failed, or never shows
	 * it within ten minutes, the button comes back with one line saying the
	 * last save was not confirmed (`card.lapsed`).
	 */
	import Button from '#lib/ui/Button.svelte';
	import { UTILITY_ICONS } from '#lib/wallet/icons.ts';
	import Icon from '#lib/wallet/ui/Icon.svelte';
	import type { ActivateCard } from '#lib/core/generated/ActivateCard.ts';
	import type { PreActivation } from '#lib/core/generated/PreActivation.ts';
	import type { WalletMessages } from '../messages';

	interface Props {
		card: ActivateCard;
		/** The core's pre-activation answer; `null`: nothing more to say. */
		pre?: PreActivation | null;
		copy: WalletMessages['activation'];
		onactivate: () => void;
	}

	let { card, pre = null, copy, onactivate }: Props = $props();

	const storage = $derived(pre?.storage_key ? copy.storageAtRisk : null);
</script>

<section class="activate" data-testid="activate-card" aria-labelledby="activate-title">
	<div class="head">
		<span class="glyph"><Icon icon={UTILITY_ICONS['circle-alert']} size="md" /></span>
		<div class="text">
			<h2 class="title" id="activate-title">{copy.title}</h2>
			<p class="body" data-testid="activate-body">{copy.body}</p>
			{#if storage !== null}
				<p class="body" data-testid="activate-storage">{storage}</p>
			{/if}
		</div>
	</div>
	{#if card.confirming}
		<p class="status" data-testid="activate-confirming" role="status">{copy.confirming}</p>
	{:else if card.lapsed}
		<p class="body" data-testid="activate-lapsed">{copy.lapsed}</p>
	{/if}
	{#if card.enabled && !card.confirming}
		<!-- Neutral, not the accent: this opens the send that signs (rule 4). -->
		<Button variant="primary" shape="rounded" testid="activate-button" onclick={onactivate}>
			{copy.action}
		</Button>
	{/if}
</section>

<style>
	.activate {
		display: flex;
		flex-direction: column;
		gap: var(--space-lg);
		padding: var(--space-xl);
		border: var(--border-hairline) solid var(--color-border-base);
		border-radius: var(--radius-xl);
		background: var(--color-bg-raised);
		color: var(--color-fg-base);
		font-family: var(--font-ui);
	}

	.head {
		display: flex;
		align-items: flex-start;
		gap: var(--space-lg);
	}

	.glyph {
		display: flex;
		flex-shrink: 0;
		color: var(--color-warning-base);
	}

	.text {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: var(--space-xs);
		min-width: 0;
	}

	.title {
		margin: 0;
		font-size: calc(var(--text-lg) * var(--text-scale, 1));
		font-weight: var(--weight-semibold);
	}

	.status {
		margin: 0;
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		font-weight: var(--weight-medium);
		line-height: var(--leading-normal);
		color: var(--color-fg-base);
	}

	.body {
		margin: 0;
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		line-height: var(--leading-normal);
		color: var(--color-fg-muted);
	}
</style>
