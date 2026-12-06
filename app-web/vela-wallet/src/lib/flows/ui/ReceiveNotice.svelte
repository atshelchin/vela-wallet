<script lang="ts">
	/**
	 * Spec 111 B14: Receive for a wallet not yet active on Ethereum. Above the
	 * list and the Ethereum code: only Ethereum for now, what clearing this
	 * browser would cost (one key / several), the ETH the activation needs,
	 * and — for several keys — that the browser has not agreed to keep this
	 * site's data. Calm, not alarming: the warning tone of the receive
	 * reminder, with every sentence the core chose.
	 */
	import { UTILITY_ICONS } from '#lib/wallet/icons.ts';
	import Icon from '#lib/wallet/ui/Icon.svelte';
	import type { ReceiveNoticeModel } from '../model';

	interface Props {
		notice: ReceiveNoticeModel;
	}

	let { notice }: Props = $props();
</script>

<section class="notice" data-testid="receive-before-activation">
	<p class="title">
		<Icon icon={UTILITY_ICONS['triangle-alert']} size="sm" />
		<span>{notice.title}</span>
	</p>
	{#each notice.lines as line, index (index)}
		<p class="line">{line}</p>
	{/each}
</section>

<style>
	.notice {
		display: flex;
		flex-direction: column;
		gap: var(--space-sm);
		padding: var(--space-lg);
		border-radius: var(--radius-xl);
		background: var(--color-warning-soft);
		border: var(--border-hairline) solid var(--color-warning-border);
	}

	p {
		margin: 0;
	}

	.title {
		display: flex;
		align-items: center;
		gap: var(--space-md);
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		font-weight: var(--weight-semibold);
		color: var(--color-warning-base);
	}

	.line {
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		line-height: var(--leading-normal);
		color: var(--color-fg-muted);
	}
</style>
