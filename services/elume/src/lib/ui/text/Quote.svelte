<!--
	@component
	A third party's words, verbatim (a node's error, a server's): in quotation marks unless the
	text already carries its own (`marked`), isolated (`Third`), whose words they are on hover.
	Shown after a sentence in the page's language, never in place of one.
-->
<script lang="ts">
	import Third from './Third.svelte';

	let {
		text,
		by,
		marked = false,
		testid = 'msg-quote'
	}: {
		text: string;
		/** Whose words, worded ("节点的原话", "the server’s own words"). */
		by: string;
		/** The text is already marked as quoted: no quotation marks added. */
		marked?: boolean;
		testid?: string;
	} = $props();
</script>

<span class="quote" title={by} data-testid={testid}
	>{#if marked}<Third {text} />{:else}“<Third {text} />”{/if}</span
>
