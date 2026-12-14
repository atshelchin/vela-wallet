<!--
	@component
	An address, short ("0x9Eb5F8…4e8881": the first and last six hex digits),
	in monospace that never wraps. Tapping copies the full value; the full
	value is its title and its accessible name.
-->
<script lang="ts">
	import { copyText } from './announce.svelte.ts';
	import { i18n } from './i18n/index.svelte.ts';
	import { shortAddress } from './gist/render.ts';

	/** `shown`: the short form to show instead (the card's, beside an AI sentence). */
	let { value, shown }: { value: string; shown?: string } = $props();
	let copied = $state(false);
	async function copy() {
		if (await copyText(value, i18n.t.common.address)) {
			copied = true;
			setTimeout(() => (copied = false), 1200);
		}
	}
</script>

<button
	type="button"
	class="addr"
	class:copied
	title={value}
	aria-label={i18n.t.ticket.copyAddress(value)}
	onclick={copy}>{shown ?? shortAddress(value)}</button
>

<style>
	.addr {
		display: inline;
		padding: 0 0.15em;
		margin: 0 -0.15em;
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		color: inherit;
		font-family: var(--font-mono);
		font-size: 0.92em;
		white-space: nowrap;
		cursor: copy;
		transition: background var(--dur) var(--ease);
	}
	.addr:hover {
		background: var(--surface-2);
	}
	.addr.copied {
		background: var(--accent-soft);
	}
</style>
