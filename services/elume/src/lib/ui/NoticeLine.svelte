<!--
	@component
	A status line from the account module, in the interface's language. sub3's own reason, when it
	gave one, follows the sentence as a marked quote (`Quote`), never as the sentence itself.
-->
<script lang="ts">
	import { i18n } from './i18n/index.svelte.ts';
	import { SPACE } from './sep.ts';
	import Quote from './text/Quote.svelte';
	import type { Notice } from '#lib/account/session.svelte.ts';

	let { notice }: { notice: Notice } = $props();
	const text = $derived(
		notice.key === 'sub3'
			? i18n.t.account.notice.sub3
			: notice.key === 'audience'
				? i18n.t.account.notice.audience(notice.origin, notice.expected)
				: i18n.t.account.notice[notice.key]
	);
	/** sub3's own words, verbatim (none when it gave only blanks). */
	const said = $derived(notice.key === 'sub3' ? notice.arg.trim() || null : null);
</script>

<p class="notice" role="status" data-testid="notice">
	{text}{#if said}{SPACE}<Quote
			text={said}
			by={i18n.t.account.notice.sub3By}
			testid="notice-said"
		/>{/if}
</p>

<style>
	.notice {
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius);
		background: var(--surface-2);
		font-size: var(--text-sm);
		color: var(--ink-2);
	}
</style>
