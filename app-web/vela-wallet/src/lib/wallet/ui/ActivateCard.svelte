<script lang="ts">
	/**
	 * Spec 111 "Activate": the home's one card while the wallet is not active
	 * on Ethereum — its Ethereum address, the ETH the activation needs (its
	 * quoted fee), and Activate once the balance covers it.
	 *
	 * Every fact is the core's (`activate_card`): whether there is a card at
	 * all (none while the activation is unknown or the wallet is active), the
	 * fee and the balance it was handed, what is still missing, and whether the
	 * button is live. This draws them. Activate opens the ordinary send as the
	 * activation (`activate: true`): quoted, previewed, signed and submitted
	 * like any send, paid from the account's own ETH (D4).
	 */
	import AddressText from '#lib/ui/AddressText.svelte';
	import Button from '#lib/ui/Button.svelte';
	import { formatWeiToEth } from '#lib/services/format-eth.ts';
	import { UTILITY_ICONS } from '#lib/wallet/icons.ts';
	import Icon from '#lib/wallet/ui/Icon.svelte';
	import type { ActivateCard } from '#lib/core/generated/ActivateCard.ts';
	import type { WalletMessages } from '../messages';

	interface Props {
		card: ActivateCard;
		copy: WalletMessages['activation'];
		onactivate: () => void;
	}

	let { card, copy, onactivate }: Props = $props();

	const eth = (wei: string) => formatWeiToEth(BigInt(wei));
	const fee = $derived(
		card.fee_wei == null ? copy.feePending : copy.fee.replace('{{amount}}', eth(card.fee_wei))
	);
	const need = $derived(
		card.shortfall_wei == null ? null : copy.needEth.replace('{{amount}}', eth(card.shortfall_wei))
	);
</script>

<section class="activate" data-testid="activate-card" aria-labelledby="activate-title">
	<div class="head">
		<span class="glyph"><Icon icon={UTILITY_ICONS['circle-alert']} size="md" /></span>
		<div class="text">
			<h2 class="title" id="activate-title">{copy.title}</h2>
			<p class="body">{copy.body}</p>
		</div>
	</div>
	<div class="facts">
		<span class="label">{copy.addressLabel}</span>
		<span class="address" data-testid="activate-address"><AddressText text={card.address} /></span>
		<span class="fee" data-testid="activate-fee">{fee}</span>
		{#if need !== null}
			<span class="need" data-testid="activate-need">{need}</span>
		{/if}
	</div>
	<!-- Neutral, not the accent: this opens the send that signs (rule 4). -->
	<Button
		variant="primary"
		shape="rounded"
		disabled={!card.enabled}
		testid="activate-button"
		onclick={onactivate}
	>
		{copy.action}
	</Button>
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

	.body {
		margin: 0;
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		line-height: var(--leading-normal);
		color: var(--color-fg-muted);
	}

	.facts {
		display: flex;
		flex-direction: column;
		gap: var(--space-xs);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
	}

	.label {
		color: var(--color-fg-muted);
	}

	.address {
		font-family: var(--font-mono);
		overflow-wrap: anywhere;
	}

	.need {
		color: var(--color-fg-muted);
	}
</style>
