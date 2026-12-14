<!--
	@component
	A network's logo beside its name: this site's copy for a built-in network
	or a recorded case, else from the data service by chain id once an
	inspection has run (logos.svelte.ts decides). Fixed size; nothing (the
	space kept) until it loads, and nothing if it fails. Decorative: the name
	beside it is the text.
-->
<script lang="ts">
	import { chainLogo, settled, useRecorded } from './logos.svelte.ts';

	let {
		chainId,
		size = 16,
		local = false
	}: {
		chainId: string;
		size?: number;
		/** Only this site's copy, never the service (search results: their IDs would tell what was typed). */
		local?: boolean;
	} = $props();
	const recorded = useRecorded();
	const src = $derived(chainLogo(chainId, local || recorded()));
	let failed: string | null = $state(null);
	let loaded: string | null = $state(null);
</script>

{#if src && failed !== src}<span
		class="logo"
		class:drawn={loaded === src}
		style:width="{size}px"
		style:height="{size}px"
		aria-hidden="true"
		><img
			{src}
			alt=""
			width={size}
			height={size}
			loading="lazy"
			decoding="async"
			referrerpolicy="no-referrer"
			{@attach settled(src, (ok) => (ok ? (loaded = src) : (failed = src)))}
		/></span
	>{/if}

<style>
	.logo {
		flex: none;
		display: inline-block;
		vertical-align: -0.2em;
		line-height: 0;
	}
	img {
		width: 100%;
		height: 100%;
		object-fit: contain;
		border-radius: 50%;
		opacity: 0;
	}
	.drawn img {
		opacity: 1;
	}
</style>
