<!--
	@component
	Text a third party wrote (a token's symbol or name, a descriptor's words, a revert reason, an
	ENS name): isolated from the text around it (`<bdi>`: a bidi override cannot reorder the
	card), invisible characters shown as escapes, and cut at a sane length with the whole of it a
	tap away (in place). The note on cleaned characters is quiet, beside it.
-->
<script lang="ts">
	import { thirdParty, THIRD_PARTY_MAX } from '../result/claims.ts';
	import { i18n } from '../i18n/index.svelte.ts';

	let {
		text,
		max = THIRD_PARTY_MAX,
		lang = 'en',
		cls = '',
		collapse = false
	}: {
		text: string;
		max?: number;
		lang?: string;
		cls?: string;
		/** Long runs of empty lines or spaces collapsed to a mark saying how much (a message's text). */
		collapse?: boolean;
	} = $props();
	const t = $derived(
		thirdParty(
			text,
			max,
			collapse ? { lines: i18n.t.common.blankLines, spaces: i18n.t.common.blankSpaces } : undefined
		)
	);
	let whole = $state(false);
</script>

<bdi class="third {cls}" {lang} title={t.cut ? t.full : undefined} data-testid="third-party"
	>{whole ? t.full : t.shown}</bdi
>{#if t.cut}<button
		type="button"
		class="whole"
		data-testid="third-whole"
		aria-expanded={whole}
		onclick={() => (whole = !whole)}>{whole ? i18n.t.common.less : i18n.t.common.whole}</button
	>{/if}{#if t.cleaned}<span class="cleaned" data-testid="third-cleaned"
		>{i18n.t.common.escapes}</span
	>{/if}

<style>
	/* A word wraps whole; only a word longer than the line breaks. */
	.third {
		unicode-bidi: isolate;
		overflow-wrap: break-word;
		word-break: normal;
	}
	.whole {
		margin-left: 0.25em;
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent);
		font: inherit;
		font-size: var(--text-xs);
		cursor: pointer;
	}
	.cleaned {
		margin-left: 0.3em;
		color: var(--ink-3);
		font-size: var(--text-xs);
	}
</style>
