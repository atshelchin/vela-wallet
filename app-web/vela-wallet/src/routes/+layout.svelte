<script lang="ts">
	import '#lib/tokens/tokens.css';
	import '../app.css';
	import { onMount } from 'svelte';
	import LaunchAnimation from '#lib/launch/LaunchAnimation.svelte';
	import { markPlayed, shouldPlay, type Appearance } from '#lib/launch/constants.ts';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { beforeNavigate, goto } from '$app/navigation';
	import { updated } from '$app/state';
	import { version } from '$app/env';
	import { installChunkRecovery } from '#lib/services/chunk-recovery.ts';
	import { ensureCustomNetworks } from '#lib/services/networks.ts';
	import { invalidateAllPools } from '#lib/services/rpc-pool.ts';
	import ParallelSpaceBadge from '#lib/dev/ParallelSpaceBadge.svelte';
	import ReportToastHost from '#lib/settings/ui/ReportToastHost.svelte';
	import { parallelFlagSet } from '#lib/dev/parallel-flag.svelte.ts';
	import { agentSettings } from '#lib/agent/settings.svelte.ts';
	import type { AgentMessages } from '#lib/agent/messages.ts';
	import NetworkSpaceLayer from '#lib/network-space/NetworkSpaceLayer.svelte';
	import type { NetworkSpaceMessages } from '#lib/network-space/messages.ts';
	import { networkSpace } from '#lib/network-space/network-space.svelte.ts';
	import { whenCoreLoaded } from '#lib/core/client.ts';
	import { localeOfPath, textDirectionOf, toLocale } from '#lib/i18n/locales.ts';
	// The CJK face's stylesheet as a URL, not a bundled import: linked below on
	// the CJK locales only (perf-9).
	import { setPageLanguage } from '#lib/i18n/page-language.svelte.ts';
	import { installProductionWriteGuard } from '#lib/services/production-guard.ts';

	// §28: a test build (the dev server) never writes to production — in front of `fetch` before any request.
	installProductionWriteGuard();

	let { children } = $props();

	/**
	 * The offline line's words. The layout has no corpus of its own (it is the
	 * one route outside `[locale]`), so the sentence is the flow copy's
	 * `offline` string, resolved by the page data when a locale page is up and
	 * English otherwise. r4b-15: it says "offline" — the one place that does;
	 * the screens under it say what that means for them, not offline again.
	 */
	const offlineLabel = $derived(
		(page.data as { flow?: Record<string, string> } | undefined)?.flow?.[
			'onboarding.common.offline'
		] ?? "You're offline. Vela updates again once you're back online."
	);

	/** The locale this document is in — its route's, else its path's (`localeOfPath`). */
	const locale = $derived(page.params.locale ?? localeOfPath(page.url.pathname) ?? 'en');

	/**
	 * Said once, for the money formatter: which currency a bare "¥" names
	 * depends on the reader's language (the core's `fiat_symbol`), and a
	 * figure is formatted far from anything that knows the locale
	 * (`page-language.svelte.ts`). A pre-effect runs as it is created, so
	 * this is before any page below renders its first figure — and again
	 * whenever the locale in the path changes (`layout.svelte.test.ts`).
	 */
	$effect.pre(() => setPageLanguage(locale));

	/**
	 * `<html lang dir>` with it. The server stamps them into the first response
	 * only (`hooks.server.ts`); a language chosen later moves the page to its
	 * own [locale] without a reload, and the document went on saying the first
	 * one — a Chinese page read as English by screen readers and the browser's
	 * own translate offer.
	 */
	$effect(() => {
		const known = toLocale(locale);
		if (known === undefined) return;
		document.documentElement.lang = known;
		document.documentElement.dir = textDirectionOf(known);
	});

	const parallelHref = $derived(resolve('/[locale]/parallel', { locale }));

	// Spec 012. Client-only by construction: `launching` starts false, so the
	// prerendered HTML contains no overlay and the page is complete without it
	// — it can never be the LCP element, and a visitor without scripting sees
	// the normal page (spec Edge Cases).
	let launching = $state(false);
	let pageOpacity = $state(1);
	let appearance = $state<Appearance>('dark');

	/**
	 * Spec 038 (Part B): the browser's own word on connectivity. Offline is
	 * named on screen instead of surfacing as a dozen RPC endpoints banned on
	 * their cooldown schedule; a reconnect lifts the pools so the next read
	 * does not wait out a ban earned while the cable was unplugged.
	 */
	let offline = $state(false);

	/**
	 * A deploy while the wallet is open: the next lazy chunk would be a 404
	 * and the app broken until somebody thinks to reload. SvelteKit polls the
	 * version (`kit.version.pollInterval` in vite.config.ts); when it moved,
	 * the next navigation is a full document load rather than a client one.
	 */
	beforeNavigate(({ to, willUnload, shallow, type }) => {
		if (shallow && type === 'goto') return;
		if (updated.current && to?.url && !willUnload) location.href = to.url.href;
	});

	// --- The AI agent (spec 103) ----------------------------------------------
	//
	// Behind its switch and a dynamic import, like the console below: a wallet
	// that never turned it on never loads it. Turned on — here or in Settings
	// — the bridge dials and its layer (the bar, the requests to approve)
	// comes up over every page.
	let agent = $state<{
		bridge: (typeof import('#lib/agent/bridge.svelte.ts'))['agentBridge'];
		Layer: (typeof import('#lib/agent/AgentLayer.svelte'))['default'];
	} | null>(null);
	$effect(() => {
		if (!agentSettings.enabled || agent !== null) return;
		void Promise.all([
			import('#lib/agent/bridge.svelte.ts'),
			import('#lib/agent/AgentLayer.svelte')
		]).then(([bridge, layer]) => {
			bridge.agentBridge.sync();
			agent = { bridge: bridge.agentBridge, Layer: layer.default };
		});
	});
	const agentMessages = $derived((page.data as { agent?: AgentMessages } | undefined)?.agent);

	// The mainnet and testnet spaces (spec 105): the stored one, read through
	// the core once a screen has loaded it — never loaded for it, since this
	// runs on Welcome too (`budgets.e2e.ts`); its bar and its switch over
	// every `[locale]` page.
	const spaceMessages = $derived(
		(page.data as { space?: NetworkSpaceMessages } | undefined)?.space
	);
	onMount(() => {
		void networkSpace.boot();
	});

	/**
	 * The network ledger, read once the core is here (never the reason it is
	 * fetched — Welcome loads no wasm). Its load is where saved RPC provider
	 * keys become the per-network RPCs they were serving (`network_admin`'s
	 * `retire_provider_keys`, owner decision 2026-10-29): the pool no longer
	 * reads the keys, so this has to happen wherever the pool may run, not
	 * only once Settings is opened.
	 */
	onMount(() => {
		void whenCoreLoaded()
			.then(() => import('#lib/settings/core/network-admin.svelte.ts'))
			.then(({ networkAdmin }) => networkAdmin.boot())
			.catch(() => {});
	});

	/**
	 * Spec 111: what the retired address book and dApp browser kept on this
	 * device is deleted once the core — which names those keys — is here.
	 */
	onMount(() => {
		void whenCoreLoaded()
			.then(() => import('#lib/services/retired-storage.ts'))
			.then(({ purgeRetiredStorage }) => purgeRetiredStorage())
			.catch(() => {});
	});

	onMount(() => {
		// The custom-network snapshot, warmed once per document (spec 038 #E9)
		// so send, signing and the RPC pool see an added network on a fresh
		// load, not only after the wallet page or a Settings write.
		void ensureCustomNetworks();
		offline = typeof navigator !== 'undefined' && navigator.onLine === false;
		const wentOffline = () => (offline = true);
		const cameBack = () => {
			offline = false;
			// Bans and cooldowns earned while offline are not facts about the
			// endpoints; drop them so the first read after reconnect is live.
			invalidateAllPools();
		};
		window.addEventListener('offline', wentOffline);
		window.addEventListener('online', cameBack);
		// A lazy import that failed to fetch. A deploy that moved the hashes is
		// unrecoverable in place and the document is — but that is one reason
		// of three, and the commonest is a page being LEFT, whose cancelled
		// imports this used to answer with a reload of its own
		// (`chunk-recovery.ts`): the build is asked about, a tab recovers from a
		// given build once, and never under an open sheet.
		installChunkRecovery({
			version,
			moved: () => updated.check(),
			busy: () => document.querySelector('[role="dialog"], [data-testid="dapp-receipt"]') !== null,
			reload: () => location.reload()
		});

		// The AI agent bridge (spec 103): read its switch; the effect below loads it.
		agentSettings.boot();
		// The dev/e2e console (spec 025) is a DYNAMIC import behind its gate:
		// a static one would drag the core's JS glue into the first-paint
		// chunk of every page, Welcome included.
		try {
			if (import.meta.env.DEV || localStorage.getItem('vela.dev.console') === '1') {
				void import('#lib/services/dev-console.ts').then((m) => m.maybeInstallDevConsole());
			}
		} catch {
			// storage denied — no console, no harm
		}
		// The parallel space re-arms itself on EVERY boot, gate or no gate
		// (spec 026 US4): a reload inside it must stay inside it, and a wallet
		// wearing fixture keys must never boot unmarked. The fixture signer and
		// its key material stay behind this dynamic import, so a real visit
		// never loads them.
		if (parallelFlagSet()) {
			void import('#lib/dev/parallel-space.ts').then((m) => {
				void m.applyParallelSpaceOnBoot();
				m.installParallelConsole();
			});
		}
		// The inline script in app.html already made this decision before paint
		// and recorded it on <html>. Reading it back — rather than re-deciding —
		// is what guarantees the two cannot disagree and leave the page hidden
		// behind an animation that never starts.
		if (document.documentElement.dataset.launch !== 'playing') return;
		if (!shouldPlay()) return;
		markPlayed();
		// The effective appearance the rest of the page already resolves, not the
		// raw OS setting (FR-009): tokens.css keys off `data-theme` first and
		// `prefers-color-scheme` second, so read it the same way round.
		const pinned = document.documentElement.dataset.theme;
		appearance =
			pinned === 'light' || pinned === 'dark'
				? (pinned as Appearance)
				: matchMedia('(prefers-color-scheme: light)').matches
					? 'light'
					: 'dark';
		pageOpacity = 0;
		launching = true;
	});
</script>

<!--
	One continuous surface. The page content and the launch screen sit on this
	exact colour, which is what lets them cross-dissolve without a washed-out
	middle where both are half-transparent over the bare document (FR-012).
-->
<div class="surface">
	<div class="page" data-launch-page style:opacity={pageOpacity}>
		{#if spaceMessages !== undefined}
			<NetworkSpaceLayer messages={spaceMessages} />
		{/if}
		{#if offline}
			<p class="offline" role="status">{offlineLabel}</p>
		{/if}
		{@render children()}
	</div>

	<ParallelSpaceBadge onopen={() => goto(parallelHref)} />

	<!-- A bug report whose sheet was closed mid-send says how it ended here,
	     on whatever page the person went on to (078). -->
	<ReportToastHost />

	{#if agent !== null && agentMessages !== undefined}
		<agent.Layer
			messages={agentMessages}
			status={agent.bridge.status}
			onusehere={() => agent?.bridge.useHere()}
		/>
	{/if}

	{#if launching}
		<LaunchAnimation
			{appearance}
			onprogress={(value) => (pageOpacity = value)}
			onfinished={() => {
				pageOpacity = 1;
				launching = false;
				// Release the pre-paint hold, or the CSS rule keeps the page at
				// opacity 0 for the rest of the visit.
				delete document.documentElement.dataset.launch;
			}}
		/>
	{/if}
</div>

<style>
	.surface {
		min-height: 100dvh;
		background: oklch(from var(--color-bg-base) calc(l + 0.02) c h);
	}

	.page {
		/* Driven per-frame by the overlay's dissolve, so no CSS transition here —
		   two animations on one property would fight. */
		min-height: 100dvh;
	}
	.offline {
		margin: 0;
		padding: var(--space-sm) var(--layout-screenPaddingX);
		background: var(--color-warning-soft, var(--color-bg-sunken));
		color: var(--color-warning-base);
		font-size: var(--text-sm);
		text-align: center;
	}
</style>
