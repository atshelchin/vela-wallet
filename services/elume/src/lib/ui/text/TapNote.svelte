<!--
	@component
	A chip that explains itself on tap, not only on hover (D7, round u23): a button (reachable by
	keyboard), its note opened in place right after it, closed by a second tap, Escape, or a tap
	elsewhere. The note is also its `title` on hover, and its accessible description.
-->
<script lang="ts">
	let {
		label,
		note,
		cls = '',
		testid,
		tag
	}: {
		/** The chip's own words. */
		label: string;
		/** What it means (opened on tap). */
		note: string | undefined;
		cls?: string;
		testid?: string;
		/** `data-tag` for a party tag (its kind). */
		tag?: string;
	} = $props();
	let open = $state(false);
	let root: HTMLSpanElement | undefined = $state();
	$effect(() => {
		if (!open) return;
		const away = (e: PointerEvent) => {
			if (root && !root.contains(e.target as Node)) open = false;
		};
		document.addEventListener('pointerdown', away);
		return () => document.removeEventListener('pointerdown', away);
	});
</script>

{#if note}<span class="tap" bind:this={root}
		><button
			type="button"
			class="{cls} chip-tap"
			title={note}
			aria-expanded={open}
			data-testid={testid}
			data-tag={tag}
			onclick={() => (open = !open)}
			onkeydown={(e) => {
				if (e.key === 'Escape' && open) {
					e.stopPropagation();
					open = false;
				}
			}}>{label}</button
		>{#if open}<span class="tap-note" role="note" data-testid="tap-note">{note}</span>{/if}</span
	>{:else}<span class={cls} data-testid={testid} data-tag={tag}>{label}</span>{/if}

<style>
	.tap {
		display: contents;
	}
	.chip-tap {
		font: inherit;
		cursor: pointer;
	}
	.chip-tap:focus-visible {
		outline: none;
		box-shadow: var(--focus);
	}
	.tap-note {
		flex-basis: 100%;
		display: block;
		margin: 0.15rem 0 0.25rem;
		padding: 0.3rem 0.5rem;
		border-left: 2px solid var(--line-strong);
		background: var(--surface-2);
		color: var(--ink-2);
		font-size: var(--text-xs);
		font-weight: 400;
		line-height: 1.45;
		white-space: normal;
	}
</style>
