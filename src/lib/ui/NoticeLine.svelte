<!--
	@component
	A status line from the account module, in the interface's language.
-->
<script lang="ts">
	import { i18n } from './i18n/index.svelte.ts';
	import type { Notice } from '#lib/account/session.svelte.ts';

	let { notice }: { notice: Notice } = $props();
	const text = $derived(
		notice.key === 'sub3'
			? i18n.t.account.notice.sub3(notice.arg)
			: notice.key === 'audience'
				? i18n.t.account.notice.audience(notice.origin, notice.expected)
				: i18n.t.account.notice[notice.key]
	);
</script>

<p class="notice" role="status">{text}</p>

<style>
	.notice {
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius);
		background: var(--surface-2);
		font-size: var(--text-sm);
		color: var(--ink-2);
	}
</style>
