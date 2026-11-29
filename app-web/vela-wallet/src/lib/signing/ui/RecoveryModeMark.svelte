<script lang="ts">
	import { fillTemplate } from '#lib/i18n/fill.ts';
	import type { SignThisMessages } from '../messages';
	import { openRecoveryMode, recoveryMode, signThisBack } from '../signthis-recovery.svelte';

	/**
	 * Spec 110 D14: the standing mark while Recovery mode is on — at the top
	 * of every screen that can sign, never gone while the mode is on. When
	 * SignThis is back, it says so: the mode can be turned off. A tap opens
	 * the setting.
	 */
	interface Props {
		m: SignThisMessages;
	}
	let { m }: Props = $props();
	const rpId = $derived(recoveryMode.rpId());
</script>

{#if rpId !== null}
	<button
		type="button"
		class="mark"
		class:back={signThisBack()}
		data-testid="recovery-mode-mark"
		onclick={openRecoveryMode}
	>
		{signThisBack() ? m.modeBack : fillTemplate(m.modeMark, { rpId })}
	</button>
{/if}

<style>
	.mark {
		position: fixed;
		top: 0;
		left: 50%;
		transform: translateX(-50%);
		z-index: 70;
		max-width: calc(100% - 2 * var(--space-lg));
		padding: var(--space-xs) var(--space-md);
		border: none;
		border-bottom-left-radius: var(--radius-lg);
		border-bottom-right-radius: var(--radius-lg);
		background: var(--color-fg-base);
		color: var(--color-fg-inverse);
		font-family: var(--font-ui);
		font-size: calc(var(--text-xs) * var(--text-scale, 1));
		font-weight: var(--weight-medium);
		text-align: center;
		cursor: pointer;
	}
	.mark.back {
		background: var(--color-bg-raised);
		color: var(--color-fg-base);
		border: var(--border-hairline) solid var(--color-border-base);
		border-top: none;
	}
</style>
