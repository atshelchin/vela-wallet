<!--
	@component
	A message with inline code: text between backticks is set as <code>.
	Lets a locale file carry `code` in a sentence without markup.
-->
<script lang="ts">
	let { text }: { text: string } = $props();
	const parts = $derived(text.split('`'));
</script>

{#each parts as part, i (i)}{#if i % 2 === 1}<code>{part}</code>{:else}{part}{/if}{/each}
