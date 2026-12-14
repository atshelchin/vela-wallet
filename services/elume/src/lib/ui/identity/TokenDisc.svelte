<!--
	@component
	A token's disc: a colour from its address and the first letter of its
	symbol, computed here. Decorative: the symbol beside it is the text.
	When the data service lists this token on this chain (by its address,
	never its symbol), its logo is drawn over the disc once it has loaded; the
	disc stays when it is not listed, while it loads, and if it fails. On a
	recorded case the logo is this site's copy (logos.svelte.ts decides).
-->
<script lang="ts">
	import { discHue } from './hash.ts';
	import { markShown, settled, tokenListing, useChain, useRecorded } from './logos.svelte.ts';

	let {
		address,
		symbol,
		size = 20
	}: { address: string | null; symbol: string; size?: number } = $props();
	const chain = useChain();
	const recorded = useRecorded();
	const hue = $derived(address ? discHue(address) : 220);
	const initial = $derived((symbol.trim()[0] ?? '?').toUpperCase());
	const listing = $derived(address ? tokenListing(chain(), address, recorded()) : null);
	let failed: string | null = $state(null);
	let loaded: string | null = $state(null);
	const logo = $derived(listing && failed !== listing.logo ? listing.logo : null);
</script>

<span
	class="disc"
	class:native={!address}
	class:drawn={!!logo && loaded === logo}
	aria-hidden="true"
	style:--h={hue}
	style:width="{size}px"
	style:height="{size}px"
	style:font-size="{size * 0.5}px"
	>{initial}{#if logo}<img
			src={logo}
			alt=""
			width={size}
			height={size}
			loading="lazy"
			decoding="async"
			referrerpolicy="no-referrer"
			{@attach settled(logo, (ok) => {
				if (!ok) failed = logo;
				else {
					loaded = logo;
					if (address) markShown(chain(), address);
				}
			})}
		/>{/if}</span
>

<style>
	.disc {
		position: relative;
		flex: none;
		display: inline-grid;
		place-items: center;
		border-radius: 50%;
		background: oklch(0.62 0.13 calc(var(--h) * 1deg));
		color: #fff;
		font-weight: 700;
		line-height: 1;
		vertical-align: -0.2em;
		font-family: var(--font-sans, inherit);
		overflow: hidden;
	}
	.disc.native {
		background: var(--ink-2);
		color: var(--surface);
	}
	.disc.drawn {
		background: var(--surface);
		color: transparent;
	}
	img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: contain;
		opacity: 0;
	}
	.drawn img {
		opacity: 1;
	}
</style>
