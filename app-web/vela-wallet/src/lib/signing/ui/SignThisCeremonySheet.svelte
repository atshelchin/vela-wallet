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
	 *
	 * Spec 110 D16, B48: on the first card of a create or a sign-in, when the
	 * SignThis extension is in this browser at a version the core accepts,
	 * one quiet line under the button opens it instead — for the rest of the
	 * flow. Not found: no line, nothing said. The extension refused because
	 * it signs for another domain: the card says so, and the button opens it
	 * again.
	 *
	 * Spec 114 (C4): on a sign-in card of a flow not decided yet, a second
	 * quiet line for an older passkey of `getvela.app` — it signs in the
	 * extension only. With no extension the wallet accepts, the card says so
	 * and nothing opens.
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
	const extensionLine = $derived(
		waiting?.useExtension !== undefined && signThisCeremony.extension !== null
	);
	const legacyLine = $derived(waiting?.useLegacy !== undefined);
</script>

{#snippet foot()}
	<div class="foot">
		{#if waiting?.refusal === 'wrong_rp'}
			<p class="refusal" role="alert" data-testid="signthis-ceremony-wrong-rp">{m.wrongRp}</p>
		{/if}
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
		{#if extensionLine}
			<button
				type="button"
				class="extension"
				data-testid="signthis-ceremony-extension"
				onclick={() => waiting?.useExtension?.()}>{m.offerUse}</button
			>
		{/if}
		{#if legacyLine}
			<button
				type="button"
				class="extension"
				data-testid="signthis-ceremony-legacy"
				onclick={() => waiting?.useLegacy?.()}>{m.ceremonyLegacy}</button
			>
		{/if}
		{#if signThisCeremony.legacyBlocked}
			<p class="refusal" role="alert" data-testid="signthis-ceremony-legacy-blocked">
				{m.legacyNeedsExtension}
			</p>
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
	.foot > :global(button.button) {
		width: 100%;
	}
	.refusal {
		margin: 0;
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		color: var(--color-fg-base);
		text-align: center;
	}
	/* The quiet line: never beside the button, never the button's weight. */
	.extension {
		align-self: center;
		appearance: none;
		border: none;
		background: none;
		padding: var(--space-xs) var(--space-sm);
		font: inherit;
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		font-weight: var(--weight-medium);
		color: var(--color-fg-muted);
		text-decoration: underline;
		cursor: pointer;
	}
</style>
