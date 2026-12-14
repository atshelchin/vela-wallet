<script lang="ts">
	import { renderSVG } from 'uqr';

	let { value, size = 240 }: { value: string; size?: number } = $props();
	// A QR code as inline SVG: no script, so it fits a strict content security policy.
	const svg = $derived(
		renderSVG(value, { border: 2, whiteColor: '#ffffff', blackColor: '#000000' })
	);
</script>

<div class="qr" data-value={value} style:width="{size}px" style:height="{size}px">
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html svg}
</div>

<style>
	.qr {
		background: #fff;
		border-radius: 12px;
		padding: 8px;
		margin: 0 auto;
	}
	.qr :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
</style>
