<script lang="ts">
	import Button from '#lib/ui/Button.svelte';
	import type { SignThisMessages } from '../messages';
	import { doorFailureText } from '../short-sheet';
	import { signThisDoor } from '../signthis-handoff.svelte';

	/**
	 * Spec 110 step 3: the signing page's check, beside a press that opens it
	 * — said while it runs, and when it failed, what failed and the way to
	 * check again (a page that failed it is never opened). Nothing once the
	 * page is ready, but the one line saying the chosen extension could not
	 * be used, when that is why the web page opens instead.
	 */
	interface Props {
		m: SignThisMessages;
		onretry: () => void;
	}

	let { m, onretry }: Props = $props();
</script>

{#if signThisDoor.phase === 'failed'}
	<div class="door" role="alert" data-testid="signthis-door-failed">
		<p>{doorFailureText(signThisDoor.failure, m)}</p>
		<Button variant="secondary" shape="rounded" testid="signthis-door-retry" onclick={onretry}>
			{m.retry}
		</Button>
	</div>
{:else if signThisDoor.phase === 'checking'}
	<p class="line" role="status">{m.checking}</p>
{:else if signThisDoor.notice !== null}
	<p class="line" role="status" data-testid="signthis-door-notice">
		{signThisDoor.notice === 'extension_gone' ? m.extensionGone : m.extensionNotAccepted}
	</p>
{/if}

<style>
	.door {
		display: flex;
		flex-direction: column;
		gap: var(--space-md);
	}
	.door p,
	.line {
		margin: 0;
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		color: var(--color-fg-muted);
		text-align: center;
	}
	.door p {
		color: var(--color-fg-base);
	}
</style>
