<script lang="ts">
	/**
	 * Where the app's notice appears: mounted once, in the root layout, so a
	 * notice raised on one page (a node of the person's that stopped
	 * answering) is still said on whatever page the person goes on to.
	 *
	 * The live region is always in the page, and the toast is put INTO it: a
	 * region inserted together with its words is not reliably read out.
	 *
	 * A toast leaves after {@link LINGER_MS} — held while the pointer or focus
	 * is in it.
	 */
	import { onDestroy } from 'svelte';
	import Toast from '#lib/ui/Toast.svelte';
	import { noticeToast } from './notice-toast.svelte';

	/** How long a toast stays, untouched. */
	const LINGER_MS = 8000;
	/** After the pointer or focus leaves it, a little longer to finish reading. */
	const AFTER_HOLD_MS = 4000;

	const current = $derived(noticeToast.current);
	const anchor = $derived(noticeToast.anchor);
	let timer: ReturnType<typeof setTimeout> | undefined;

	/** The anchor column's left edge and width, kept current as it moves. */
	let column = $state<{ left: number; width: number } | null>(null);
	/** The toast's own height (the region hugs it; 0 when there is none). */
	let regionHeight = $state(0);

	$effect(() => {
		const el = anchor;
		if (el === null) {
			column = null;
			return;
		}
		const measure = () => {
			const box = el.getBoundingClientRect();
			column = { left: box.left, width: box.width };
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(el);
		window.addEventListener('resize', measure);
		return () => {
			observer.disconnect();
			window.removeEventListener('resize', measure);
		};
	});

	// While a toast shows, the column's scroll area makes room for it at its
	// end — its height and a gap — so nothing is left stuck underneath it.
	$effect(() => {
		const el = anchor;
		if (el === null || current === null || regionHeight === 0) return;
		el.style.setProperty('--toast-room', `calc(${regionHeight}px + var(--space-xl))`);
		return () => el.style.removeProperty('--toast-room');
	});

	function schedule(ms: number): void {
		clearTimeout(timer);
		const shown = noticeToast.current;
		if (shown === null) return;
		timer = setTimeout(() => {
			if (noticeToast.current?.id === shown.id) noticeToast.dismiss();
		}, ms);
	}

	$effect(() => {
		// A new toast (its id) starts its own clock.
		void current?.id;
		schedule(LINGER_MS);
		return () => clearTimeout(timer);
	});

	onDestroy(() => clearTimeout(timer));
</script>

<div
	class="region"
	class:anchored={column !== null}
	style:left={column === null ? undefined : `${column.left}px`}
	style:width={column === null ? undefined : `${column.width}px`}
	aria-live="polite"
	bind:clientHeight={regionHeight}
>
	{#if current !== null}
		{#key current.id}
			<Toast
				tone={current.tone}
				title={current.title}
				action={current.action}
				closeLabel={current.closeLabel}
				onclose={() => noticeToast.dismiss()}
				onhold={(held) => (held ? clearTimeout(timer) : schedule(AFTER_HOLD_MS))}
			/>
		{/key}
	{/if}
</div>

<style>
	/* Above the phone's tab bar (and its safe area); near the bottom edge on a
	   desktop, where there is no bar. Centred — on the page's own column when
	   it names one (the desktop settings pane: never straddling the sidebar
	   and the nav), else on the window. The region itself takes no clicks —
	   only the toast in it does. */
	.region {
		position: fixed;
		inset-inline: 0;
		bottom: calc(var(--layout-tabBarHeight) + env(safe-area-inset-bottom, 0%) + var(--space-lg));
		z-index: 30;
		display: flex;
		justify-content: center;
		padding-inline: var(--space-lg);
		pointer-events: none;
	}

	/* Its width is the column's, padding included. */
	.region.anchored {
		box-sizing: border-box;
		inset-inline: auto;
	}

	@media (min-width: 1280px) {
		.region {
			bottom: var(--space-3xl);
		}
	}
</style>
