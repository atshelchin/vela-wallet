<script lang="ts">
	/**
	 * Spec 111 (D5): the wallet's address, asked on a device that has not
	 * opened this wallet before — the passkey signed, and no account here
	 * knows it (`LoginView.needs_address`). The address is the person's claim;
	 * Ethereum and the same signature are the proof (B11), so nothing here
	 * checks it beyond "something was typed": the core reads the chain and
	 * refuses with the reason (`SignInRefused`), or enters the wallet.
	 *
	 * While the chain is read (`reading_chain`) the button spins and the field
	 * holds still; Cancel ends the sign-in (`Cancel`).
	 */
	import Button from '#lib/ui/Button.svelte';
	import NameField from '#lib/ui/onboarding/NameField.svelte';

	interface Props {
		strings: (key: string, params?: Record<string, string | number>) => string;
		/** The core is reading the wallet's keys from the chain. */
		reading: boolean;
		onSubmit: (address: string) => void;
		onCancel: () => void;
	}

	let { strings, reading, onSubmit, onCancel }: Props = $props();

	const titleId = $props.id();
	let address = $state('');
	const typed = $derived(address.trim());

	function submit() {
		if (typed === '' || reading) return;
		onSubmit(typed);
	}
</script>

<!-- Enter in the one field submits it, as the button does. -->
<form
	class="address"
	data-testid="signin-address"
	onsubmit={(event) => {
		event.preventDefault();
		submit();
	}}
>
	<h2 class="title" id={titleId}>{strings('onboarding.login.addressTitle')}</h2>
	<p class="body">{strings('onboarding.login.addressBody')}</p>
	<NameField
		labelledby={titleId}
		placeholder={strings('onboarding.login.addressPlaceholder')}
		maxlength={64}
		oninput={(value) => (address = value)}
	/>
	<div class="actions">
		<Button
			variant="primary"
			shape="rounded"
			testid="signin-address-continue"
			loading={reading}
			disabled={typed === '' || reading}
			onclick={submit}
		>
			{strings('onboarding.login.addressContinue')}
		</Button>
		<Button variant="secondary" shape="rounded" onclick={onCancel}>
			{strings('common.cancel')}
		</Button>
	</div>
</form>

<style>
	.address {
		display: flex;
		flex-direction: column;
		gap: var(--space-lg);
	}

	.title {
		margin: 0;
		color: var(--color-fg-base);
		font-size: calc(var(--text-xl) * var(--text-scale, 1));
		font-weight: var(--weight-bold);
	}

	.body {
		margin: 0;
		color: var(--color-fg-muted);
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		line-height: var(--leading-relaxed);
	}

	.actions {
		display: flex;
		flex-direction: column;
		gap: var(--space-md);
	}
</style>
