<!--
	@component
	Copies an exact value. Icon only, named for assistive tech; it adds no
	text to the row it sits in, and the confirmation is announced politely.
-->
<script lang="ts">
	import Icon from './Icon.svelte';
	import { copyText } from './announce.svelte.ts';
	import { i18n } from './i18n/index.svelte.ts';

	let { value, what, label }: { value: string; what?: string; label?: string } = $props();
	const name = $derived(what ?? i18n.t.common.value);

	let done = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	async function copy() {
		if (await copyText(value, name)) {
			done = true;
			clearTimeout(timer);
			timer = setTimeout(() => (done = false), 1400);
		}
	}
</script>

<button
	type="button"
	class="copy"
	class:done
	aria-label={label ?? i18n.t.common.copy(name)}
	title={label ?? i18n.t.common.copy(name)}
	onclick={copy}><Icon name={done ? 'paste' : 'copy'} size={14} /></button
>

<style>
	.copy {
		display: inline-grid;
		place-items: center;
		flex: none;
		width: 1.6rem;
		height: 1.6rem;
		padding: 0;
		border: 1px solid transparent;
		border-radius: var(--radius-sm);
		background: transparent;
		color: var(--ink-3);
		cursor: pointer;
		vertical-align: middle;
		transition:
			color var(--dur) var(--ease),
			background var(--dur) var(--ease);
	}
	.copy:hover {
		color: var(--ink);
		background: var(--surface-2);
	}
	.done {
		color: var(--accent);
	}
</style>
