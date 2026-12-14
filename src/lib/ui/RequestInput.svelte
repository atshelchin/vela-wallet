<!--
	@component
	The one action, the same words wherever it appears (/inspect, the home
	page): paste what the wallet asks you to sign, then Inspect, or Scan it
	from another screen. ⌘/Ctrl+Enter in the box inspects too. Clear appears
	only when there is something to clear (and an `onclear` to do it).

	Not a form of its own (it may sit inside one): Inspect calls `onsubmit`.
	The box's height follows `--request-height` when the parent sets it.
-->
<script lang="ts">
	import { i18n } from './i18n/index.svelte.ts';
	import ScanButton from './showcase/ScanButton.svelte';

	let {
		value = $bindable(''),
		oninput,
		onsubmit,
		onclear,
		onpaste,
		disabled,
		id = 'request',
		label,
		placeholder,
		rows = 8
	}: {
		/** What is in the box (bindable, or set it from `oninput`). */
		value?: string;
		/** Every change of the text. */
		oninput?: (value: string) => void;
		/** Inspect: the button, or ⌘/Ctrl+Enter in the box. */
		onsubmit: () => void;
		/** Clear: shown only with something in the box. */
		onclear?: () => void;
		onpaste?: (event: ClipboardEvent) => void;
		/** Whether Inspect is off; by default, while the box is empty. */
		disabled?: boolean;
		id?: string;
		/** The box's accessible name (default: the interface's word for the request). */
		label?: string;
		/** Default: "Paste what your wallet asks you to sign". */
		placeholder?: string;
		rows?: number;
	} = $props();

	const t = $derived(i18n.t);
	const off = $derived(disabled ?? !value.trim());
</script>

<div class="request-input">
	<textarea
		{id}
		class="textarea box"
		{rows}
		spellcheck="false"
		autocomplete="off"
		aria-label={label ?? t.form.request}
		placeholder={placeholder ?? t.form.placeholder}
		{value}
		oninput={(e) => {
			value = e.currentTarget.value;
			oninput?.(value);
		}}
		{onpaste}
		onkeydown={(e) => {
			if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !off) {
				e.preventDefault();
				onsubmit();
			}
		}}></textarea>
	<div class="actions">
		<button type="button" class="btn primary large" disabled={off} onclick={() => onsubmit()}
			>{t.form.inspect}</button
		>
		<ScanButton />
		{#if onclear && value.trim()}
			<button type="button" class="btn large quiet" onclick={() => onclear()}>{t.form.clear}</button
			>
		{/if}
	</div>
</div>

<style>
	.request-input {
		display: grid;
		gap: var(--space-3);
		min-width: 0;
	}
	.box {
		height: var(--request-height, auto);
		min-height: 7.5rem;
		background: var(--surface);
		box-shadow: var(--shadow-sm);
		font-size: var(--text-base);
		resize: vertical;
	}
	.actions {
		display: flex;
		/* Three buttons in a long language ("Проверить · Сканировать · Очистить") take two lines on
		   a phone rather than running off it. */
		flex-wrap: wrap;
		gap: var(--space-2);
		min-width: 0;
	}
	.actions .primary {
		flex: 1;
	}
</style>
