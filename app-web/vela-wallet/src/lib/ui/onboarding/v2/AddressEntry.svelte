<script lang="ts">
	/**
	 * Spec 111 (D5, B13): the wallet's address, asked on a device that has not
	 * opened this wallet before. Two places draw it:
	 *
	 * - **Add a wallet**, the explicit door: the address FIRST, then
	 *   where the passkey is; the core reads Ethereum (`reading_chain`) before
	 *   the passkey is asked, so a refusal costs no prompt.
	 * - **The fallback**: a passkey used at Sign in matched no
	 *   wallet here (`LoginView.needs_address`) — the same path, reusing that
	 *   signature.
	 *
	 * The address is the person's claim; Ethereum and the signature are the
	 * proof (B11), so nothing here checks it beyond "something was typed": the
	 * core reads the chain and refuses with the reason (`SignInRefused`), or
	 * enters the wallet.
	 *
	 * While the chain is read (`reading_chain`) the button spins, the field
	 * holds still and the line under it says what is happening; Cancel ends
	 * this step.
	 */
	import Button from '#lib/ui/Button.svelte';
	import NameField from '#lib/ui/onboarding/NameField.svelte';

	interface Props {
		strings: (key: string, params?: Record<string, string | number>) => string;
		/** The core is reading the wallet's keys from the chain. */
		reading: boolean;
		/**
		 * The read is the legacy registry's on Gnosis (`reading_registry`), not
		 * Ethereum's: the line says "Reading the wallet setup…".
		 */
		readingRegistry?: boolean;
		/**
		 * Which door asks: `add` (Add a wallet — the address first, the passkey
		 * after) or `fallback` (a passkey already signed and matched no wallet
		 * here). Only the sentence under the title differs.
		 */
		door?: 'add' | 'fallback';
		/** What the field starts with (the address already typed, on Back). */
		initial?: string;
		/** The secondary button's words: Cancel, or Back to the other door. */
		cancelLabel?: string;
		onSubmit: (address: string) => void;
		onCancel: () => void;
	}

	let {
		strings,
		reading,
		readingRegistry = false,
		door = 'fallback',
		initial = '',
		cancelLabel,
		onSubmit,
		onCancel
	}: Props = $props();

	const titleId = $props.id();
	// The field's starting value, once (the address already typed, on Back).
	// svelte-ignore state_referenced_locally
	let address = $state(initial);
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
	<p class="body">
		{strings(door === 'add' ? 'onboarding.login.addAddressBody' : 'onboarding.login.addressBody')}
	</p>
	<NameField
		labelledby={titleId}
		placeholder={strings('onboarding.login.addressPlaceholder')}
		maxlength={64}
		value={address}
		oninput={(value) => (address = value)}
	/>
	{#if reading}
		<p class="reading" role="status" data-testid="signin-address-reading">
			{strings(
				readingRegistry
					? 'onboarding.login.statusReadingSetup'
					: 'onboarding.login.statusReadingChain'
			)}
		</p>
	{/if}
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
		<Button variant="secondary" shape="rounded" testid="signin-address-cancel" onclick={onCancel}>
			{cancelLabel ?? strings('common.cancel')}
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

	.reading {
		margin: 0;
		color: var(--color-fg-muted);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
	}

	.actions {
		display: flex;
		flex-direction: column;
		gap: var(--space-md);
	}
</style>
