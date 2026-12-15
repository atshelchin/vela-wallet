<script lang="ts">
	/**
	 * Spec 111 B14: adding a wallet that is not activated on Ethereum yet, on a
	 * device that never held it, from each of its passkeys.
	 *
	 * Ethereum holds no key set for it, so the core assembles the wallet from
	 * the passkeys the person uses, one by one (`LoginView.collecting_keys`):
	 * after each, it searches exactly for the set that makes the address
	 * entered, and saves the wallet the moment one does. Here: why, how many
	 * have been used (of at most seven), each one's name from its passkey, the
	 * three places the next one can be, and Stop — which the core answers with
	 * what it means (these passkeys don't make this address).
	 */
	import Button from '#lib/ui/Button.svelte';
	import AddMethodPicker from './AddMethodPicker.svelte';
	import type { KeyCollectionView } from '#lib/onboarding/generated/KeyCollectionView.ts';
	import type { KeyMethod } from '#lib/onboarding/generated/KeyMethod.ts';

	interface Props {
		strings: (key: string, params?: Record<string, string | number>) => string;
		collection: KeyCollectionView;
		/** A passkey prompt is up: the places stay drawn, but wait. */
		busy: boolean;
		onNext: (method: KeyMethod) => void;
		onStop: () => void;
	}

	let { strings, collection, busy, onNext, onStop }: Props = $props();
</script>

<section class="collect" data-testid="signin-collect">
	<h2 class="title">{strings('onboarding.login.collect.title')}</h2>
	<p class="body">{strings('onboarding.login.collect.body')}</p>
	<p class="count" data-testid="signin-collect-count">
		{strings('onboarding.login.collect.count', { used: collection.used, max: collection.max })}
	</p>
	<ol class="used">
		{#each collection.names as name, index (index)}
			<li>{name || strings('onboarding.login.collect.unnamed', { n: index + 1 })}</li>
		{/each}
	</ol>
	<p class="next">{strings('onboarding.login.collect.next')}</p>
	<AddMethodPicker open={true} chooser="sign_in" {strings} disabled={busy} onPick={onNext} />
	<Button
		variant="secondary"
		shape="rounded"
		testid="signin-collect-stop"
		disabled={busy}
		onclick={onStop}
	>
		{strings('onboarding.login.collect.stop')}
	</Button>
</section>

<style>
	.collect {
		display: flex;
		flex-direction: column;
		gap: var(--space-lg);
	}

	p,
	h2 {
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

	.count,
	.next {
		color: var(--color-fg-base);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		font-weight: var(--weight-semibold);
	}

	.used {
		margin: 0;
		padding-inline-start: var(--space-xl);
		color: var(--color-fg-muted);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
	}
</style>
