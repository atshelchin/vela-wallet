<!--
	@component
	A text whose abbreviated addresses never break across lines (`unbrokenParts`): each one a
	unit that wraps whole; the words around it wrap as usual. In Chinese a line breaks only between
	words (`phrases`, u24). The text itself is unchanged.
-->
<script lang="ts">
	import { i18n } from '../i18n/index.svelte.ts';
	import { phrased, phrases, unbrokenParts } from './unbroken.ts';

	let { text }: { text: string } = $props();
	const parts = $derived(
		unbrokenParts(text).map((p) => ({
			...p,
			cjk: !p.short && phrased(p.text, i18n.code),
			words: p.short ? [p.text] : phrases(p.text, i18n.code)
		}))
	);
</script>

{#each parts as p, i (i)}{#if p.short}<span class="short">{p.text}</span>{:else if p.cjk}<span
			class="phr"
			>{#each p.words as w, k (k)}{#if k}<wbr />{/if}{w}{/each}</span
		>{:else}{p.text}{/if}{/each}

<style>
	.short {
		white-space: nowrap;
		overflow-wrap: normal;
	}
	/* Between the words only (the <wbr>s); a word wider than the column still breaks. */
	.phr {
		word-break: keep-all;
		overflow-wrap: break-word;
	}
</style>
