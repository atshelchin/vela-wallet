<!--
	@component
	A sentence from the report, exactly as the core wrote it. Hex values
	inside it (addresses, hashes, selectors) are set in monospace so they read
	as values; the text itself is untouched.
-->
<script lang="ts">
	let { text }: { text: string } = $props();
	const parts = $derived(text.split(/(0x[0-9a-fA-F]{6,})/g));
</script>

{#each parts as part, i (i)}{#if i % 2 === 1}<code class="hex">{part}</code
		>{:else}{part}{/if}{/each}

<style>
	.hex {
		font-size: 0.9em;
		overflow-wrap: anywhere;
		word-break: break-all;
		color: var(--ink);
	}
</style>
