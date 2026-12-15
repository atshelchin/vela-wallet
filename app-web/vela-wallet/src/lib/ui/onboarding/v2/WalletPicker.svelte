<script lang="ts">
	/**
	 * Spec 111 D6: the passkey that signed founded several wallets made before
	 * spec 111 (the legacy registry on Gnosis lists them by its key). Which one
	 * to add is the person's to say: each wallet by the name its owner recorded
	 * and its short address (`LoginView.choosing_wallet`, the core's list —
	 * each address is the derivation of its members, never the registry's
	 * claim). One tap picks it; nothing is typed. Cancel ends the sign-in.
	 */
	import Button from '#lib/ui/Button.svelte';
	import type { WalletChoice } from '#lib/onboarding/generated/WalletChoice.ts';

	interface Props {
		strings: (key: string, params?: Record<string, string | number>) => string;
		wallets: WalletChoice[];
		onPick: (address: string) => void;
		onCancel: () => void;
	}

	let { strings, wallets, onPick, onCancel }: Props = $props();
</script>

<section class="pick" data-testid="signin-choose-wallet">
	<h2 class="title">{strings('onboarding.login.chooseWallet.title')}</h2>
	<p class="body">{strings('onboarding.login.chooseWallet.body')}</p>
	<ul class="wallets">
		{#each wallets as wallet (wallet.address)}
			<li>
				<button
					type="button"
					class="wallet"
					data-testid="signin-choose-wallet-row"
					onclick={() => onPick(wallet.address)}
				>
					<span class="name">{wallet.name}</span>
					<span class="address">{wallet.short_address}</span>
				</button>
			</li>
		{/each}
	</ul>
	<Button
		variant="secondary"
		shape="rounded"
		testid="signin-choose-wallet-cancel"
		onclick={onCancel}
	>
		{strings('common.cancel')}
	</Button>
</section>

<style>
	.pick {
		display: flex;
		flex-direction: column;
		gap: var(--space-lg);
	}

	.title,
	.body {
		margin: 0;
	}

	.title {
		color: var(--color-fg-base);
		font-size: calc(var(--text-xl) * var(--text-scale, 1));
		font-weight: var(--weight-bold);
	}

	.body {
		color: var(--color-fg-muted);
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		line-height: var(--leading-relaxed);
	}

	.wallets {
		display: flex;
		flex-direction: column;
		gap: var(--space-sm);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.wallet {
		display: flex;
		flex-direction: column;
		gap: var(--space-xs);
		width: 100%;
		padding: var(--space-lg);
		border: var(--border-hairline) solid var(--color-border-base);
		border-radius: var(--radius-lg);
		background: var(--color-bg-raised);
		color: var(--color-fg-base);
		text-align: start;
		cursor: pointer;
	}

	.wallet:hover {
		background: var(--color-bg-sunken);
	}

	.wallet:focus-visible {
		outline: var(--border-emphasis) solid var(--color-border-strong);
		outline-offset: var(--space-xs);
	}

	.name {
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		font-weight: var(--weight-semibold);
		overflow-wrap: anywhere;
	}

	.address {
		color: var(--color-fg-muted);
		font-family: var(--font-mono);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
	}
</style>
