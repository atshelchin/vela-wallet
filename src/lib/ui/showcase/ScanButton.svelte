<!--
	@component
	"Scan": opens /scan, which receives a request from another screen over
	Lumen Code. Meant to sit beside a paste box. It notes where it was
	pressed (this tab only), so /scan can offer the way back; `hint` adds
	the one plain line that says what scanning is.
-->
<script lang="ts" module>
	/** Where Scan was pressed: /scan's "Back" goes there. */
	export const SCAN_FROM = 'elume.scan.from';
</script>

<script lang="ts">
	import { resolve } from '$app/paths';
	import { i18n } from '../i18n/index.svelte.ts';
	import { sc } from '../i18n/showcase/index.ts';

	let { size = 'large', hint = false }: { size?: 'small' | 'large'; hint?: boolean } = $props();

	function remember() {
		try {
			sessionStorage.setItem(SCAN_FROM, location.pathname + location.search + location.hash);
		} catch {
			// No way back offered; the browser's back still works.
		}
	}
</script>

<span class="wrap" class:with-hint={hint}>
	<a
		class="btn {size} scan"
		href={i18n.href(resolve('/scan'))}
		title={sc.t.landing.scanHint}
		data-testid="scan-button"
		onclick={remember}
	>
		<svg
			width="16"
			height="16"
			viewBox="0 0 16 16"
			fill="none"
			stroke="currentColor"
			stroke-width="1.4"
			stroke-linecap="round"
			aria-hidden="true"
			><path
				d="M1.8 5V3a1.2 1.2 0 0 1 1.2-1.2h2M11 1.8h2A1.2 1.2 0 0 1 14.2 3v2M14.2 11v2a1.2 1.2 0 0 1-1.2 1.2h-2M5 14.2H3A1.2 1.2 0 0 1 1.8 13v-2M4.5 8h7"
			/></svg
		>
		{sc.t.landing.scan}
	</a>
	{#if hint}<span class="hint-line">{sc.t.landing.scanHint}</span>{/if}
</span>

<style>
	.wrap {
		display: inline-flex;
	}
	.with-hint {
		display: inline-grid;
		gap: 0.2rem;
		justify-items: start;
	}
	.scan svg {
		flex: none;
	}
	.hint-line {
		font-size: var(--text-xs);
		color: var(--ink-3);
		line-height: 1.4;
		max-width: 22rem;
	}
</style>
