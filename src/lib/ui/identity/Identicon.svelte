<!--
	@component
	An address's icon: the Nimiq identicon (the owner's wallet's), framed round,
	its own background colour filling the circle. Loaded lazily; a plain circle
	of the same size holds its place, so nothing moves.

	Every identicon is a button, and every one enlarges the same way: a panel
	with the large icon, the whole address in groups of four, 复制地址 and 收起.
	It opens in the browser's top layer (a popover), placed beside the icon and
	kept inside the viewport (flipped above when there is no room below, shifted
	sideways at the edges), so no column, card or `overflow: hidden` can clip it.
	Escape, a tap elsewhere or 收起 closes it; focus returns to the icon.
	`enlarge={false}` only where the icon is itself a link (the header's account).
-->
<script lang="ts">
	import { tick } from 'svelte';
	import { cachedIdenticon, identiconBackground, identiconSvg } from './nimiq.ts';
	import { copyText } from '../announce.svelte.ts';
	import { i18n } from '../i18n/index.svelte.ts';

	let {
		address,
		size = 20,
		enlarge = true
	}: { address: string; size?: number; enlarge?: boolean } = $props();

	let svg: string | null = $state(null);
	let bg: string | null = $state(null);
	$effect(() => {
		const a = address;
		svg = cachedIdenticon(a);
		bg = identiconBackground(a);
		if (!svg)
			void identiconSvg(a).then((s) => {
				if (a !== address) return;
				svg = s;
				bg = identiconBackground(a);
			});
	});
	let open = $state(false);
	let button: HTMLButtonElement | undefined = $state();
	let panel: HTMLElement | undefined = $state();
	const grouped = (a: string) =>
		/^0x[0-9a-fA-F]{40}$/.test(a) ? `0x ${(a.slice(2).match(/.{4}/g) ?? []).join(' ')}` : a;
	const words = $derived(
		i18n.code === 'zh'
			? { open: '放大头像', copy: '复制地址', close: '收起' }
			: { open: 'Enlarge the icon', copy: 'Copy address', close: 'Close' }
	);

	/** Beside the icon, inside the viewport: below it, or above when there is no room. */
	function place() {
		if (!button || !panel) return;
		const m = 8;
		const r = button.getBoundingClientRect();
		const w = panel.offsetWidth;
		const h = panel.offsetHeight;
		const left = Math.min(Math.max(m, r.left + r.width / 2 - w / 2), innerWidth - w - m);
		const below = r.bottom + m;
		const top = below + h <= innerHeight - m ? below : Math.max(m, r.top - h - m);
		panel.style.left = `${left}px`;
		panel.style.top = `${top}px`;
	}
	async function toggle(e: Event) {
		e.preventDefault();
		e.stopPropagation();
		if (open) return close();
		open = true;
		await tick();
		if (!panel) return;
		// The top layer where the browser has it; a fixed panel otherwise (still placed in view).
		try {
			panel.showPopover?.();
		} catch {
			// Already shown, or no popover support: the fixed position holds.
		}
		place();
		panel.querySelector('button')?.focus({ preventScroll: true });
	}
	function close() {
		try {
			panel?.hidePopover?.();
		} catch {
			// Not shown as a popover.
		}
		open = false;
		button?.focus({ preventScroll: true });
	}
	$effect(() => {
		if (!open) return;
		const away = (e: PointerEvent) => {
			const t = e.target as Node;
			if (!panel?.contains(t) && !button?.contains(t)) close();
		};
		const esc = (e: KeyboardEvent) => {
			if (e.key === 'Escape') close();
		};
		const follow = () => place();
		addEventListener('pointerdown', away, true);
		addEventListener('keydown', esc);
		addEventListener('scroll', follow, true);
		addEventListener('resize', follow);
		return () => {
			removeEventListener('pointerdown', away, true);
			removeEventListener('keydown', esc);
			removeEventListener('scroll', follow, true);
			removeEventListener('resize', follow);
		};
	});
</script>

{#snippet face()}
	{#if svg}
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- the vendored library's own SVG, drawn from an address -->
		{@html svg}
	{:else}<span class="placeholder"></span>{/if}
{/snippet}

{#if enlarge}
	<button
		bind:this={button}
		type="button"
		class="identicon"
		data-identicon={address}
		style:width="{size}px"
		style:height="{size}px"
		style:background={bg}
		aria-label="{words.open} {address}"
		aria-expanded={open}
		aria-haspopup="dialog"
		onclick={toggle}>{@render face()}</button
	>
	{#if open}
		<span
			bind:this={panel}
			class="enlarged"
			popover="manual"
			role="dialog"
			aria-label={address}
			data-testid="identicon-enlarged"
		>
			<span class="big" style:background={bg}>{@render face()}</span>
			<code lang="en">{grouped(address)}</code>
			<span class="acts">
				<button type="button" onclick={() => copyText(address, words.copy)}>{words.copy}</button>
				<button type="button" onclick={close}>{words.close}</button>
			</span>
		</span>
	{/if}
{:else}
	<span
		class="identicon"
		data-identicon={address}
		style:width="{size}px"
		style:height="{size}px"
		style:background={bg}
		aria-hidden="true">{@render face()}</span
	>
{/if}

<style>
	.identicon {
		flex: none;
		display: inline-block;
		vertical-align: -0.2em;
		line-height: 0;
		border-radius: 50%;
		overflow: hidden;
	}
	button.identicon {
		padding: 0;
		border: 0;
		cursor: zoom-in;
	}
	button.identicon:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.identicon :global(svg),
	.big :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
	.placeholder {
		display: block;
		width: 100%;
		height: 100%;
		background: var(--surface-2);
	}
	/* In the top layer (or fixed): placed by `place()`, never clipped by a column. */
	.enlarged {
		position: fixed;
		inset: auto;
		margin: 0;
		z-index: 50;
		display: grid;
		justify-items: center;
		gap: var(--space-2);
		width: min(17rem, calc(100vw - 16px));
		padding: var(--space-3);
		border: 1px solid var(--line-strong);
		border-radius: var(--radius);
		background: var(--surface);
		color: var(--ink);
		box-shadow: var(--shadow);
		white-space: normal;
		font-size: var(--text-sm);
		line-height: 1.4;
		text-align: center;
	}
	.big {
		display: block;
		width: 7rem;
		height: 7rem;
		border-radius: 50%;
		overflow: hidden;
	}
	code {
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		overflow-wrap: anywhere;
	}
	.acts {
		display: flex;
		gap: var(--space-4);
	}
	.acts button {
		padding: 0.2rem 0;
		border: 0;
		background: none;
		color: var(--accent);
		font: inherit;
		cursor: pointer;
	}
</style>
