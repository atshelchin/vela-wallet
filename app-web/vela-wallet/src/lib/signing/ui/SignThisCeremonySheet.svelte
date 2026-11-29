<script lang="ts">
	import BottomSheet from '#lib/wallet/ui/BottomSheet.svelte';
	import Button from '#lib/ui/Button.svelte';
	import { signThisCeremony } from '#lib/onboarding/core/signthis-ceremony.svelte.ts';
	import type { SignThisMessages } from '../messages';
	import { signThisDoor } from '../signthis-handoff.svelte';
	import SignThisDoorLine from './SignThisDoorLine.svelte';

	/**
	 * Spec 110 step 3: a key ceremony waiting for the person — creating a
	 * passkey, finding an account, confirming a key. "A request with no choice
	 * and nothing to warn of … has a sheet of the line and the button": one
	 * line that says what happens in SignThis, and the button that opens it
	 * in the press. While the page is checked the button is shut and says so;
	 * a check that failed stands in its place, with a way to check again.
	 * The ✕ cancels the ceremony: nothing is asked.
	 */
	interface Props {
		m: SignThisMessages;
		closeLabel: string;
	}

	let { m, closeLabel }: Props = $props();

	const waiting = $derived(signThisCeremony.current);
	const line = $derived(
		waiting === null
			? ''
			: waiting.line === 'create'
				? m.ceremonyCreate
				: waiting.line === 'sign_in'
					? m.ceremonySignIn
					: m.ceremonyConfirm
	);
</script>

{#snippet foot()}
	<div class="foot">
		{#if signThisDoor.phase === 'failed'}
			<SignThisDoorLine {m} onretry={() => waiting?.recheck()} />
		{:else}
			<Button
				variant="primary"
				shape="rounded"
				testid="signthis-ceremony-open"
				disabled={signThisDoor.phase !== 'ready'}
				onclick={() => waiting?.press()}>{m.ceremonyOpen}</Button
			>
			<SignThisDoorLine {m} onretry={() => waiting?.recheck()} />
		{/if}
	</div>
{/snippet}

{#if waiting !== null}
	<BottomSheet
		title={line}
		hideTitle
		variant="prompt"
		dismissible="explicit"
		{closeLabel}
		onclose={() => waiting?.cancel()}
		footer={foot}
	>
		<p class="line" data-testid="signthis-ceremony">{line}</p>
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
	.foot > :global(button) {
		width: 100%;
	}
</style>
