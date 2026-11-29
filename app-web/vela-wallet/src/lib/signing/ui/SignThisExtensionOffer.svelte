<script lang="ts">
	import BottomSheet from '#lib/wallet/ui/BottomSheet.svelte';
	import Button from '#lib/ui/Button.svelte';
	import type { SignThisMessages } from '../messages';
	import { answerOffer, maybeOffer, signThisExtension } from '../signthis-offer.svelte';

	/**
	 * Spec 110 D13: SignThis's extension is in this browser, at a version the
	 * wallet accepts — asked once per account: sign with it, or keep the web
	 * page. The answer is remembered; Settings changes it later. Closing the
	 * sheet keeps the web page.
	 */
	interface Props {
		m: SignThisMessages;
		/** The account in front. */
		address: string | null;
		closeLabel: string;
	}

	let { m, address, closeLabel }: Props = $props();

	$effect(() => {
		void maybeOffer(address);
	});
</script>

{#snippet foot()}
	<div class="foot">
		<Button
			variant="primary"
			shape="rounded"
			testid="signthis-offer-use"
			onclick={() => void answerOffer(true)}>{m.offerUse}</Button
		>
		<Button
			variant="secondary"
			shape="rounded"
			testid="signthis-offer-keep"
			onclick={() => void answerOffer(false)}>{m.offerKeep}</Button
		>
	</div>
{/snippet}

{#if signThisExtension.offering !== null && signThisExtension.offering === address}
	<BottomSheet
		title={m.offer}
		hideTitle
		variant="prompt"
		dismissible="explicit"
		{closeLabel}
		onclose={() => void answerOffer(false)}
		footer={foot}
	>
		<p class="line" data-testid="signthis-offer">{m.offer}</p>
	</BottomSheet>
{/if}

<style>
	.line {
		margin: 0;
		padding-block: var(--space-lg);
		font-size: calc(var(--text-lg) * var(--text-scale, 1));
		font-weight: var(--weight-semibold);
		color: var(--color-fg-base);
	}
	.foot {
		display: flex;
		flex-direction: column;
		gap: var(--space-md);
		padding-top: var(--space-md);
	}
</style>
