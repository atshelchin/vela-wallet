<!--
	The report alone, for an iframe. It runs in the visitor's browser, like
	/inspect, and needs no account. The request comes from the URL fragment
	(#r=…, never sent to a server) or from the parent page:

	  iframe.contentWindow.postMessage({ type: 'elume:inspect', request, chain?, at?, appData?, lang?, view? }, origin)

	There is one rendering (Contract 6: no Simple/Pro); a `mode` parameter is
	ignored. It shows the overview by default; `view=details` in the
	query, the fragment or the message opens the details under it, and
	`view=full` (or `view=evidence`) the details with everything expanded.

	Only messages from the embedding window (event.source === window.parent)
	are read, and the first one fixes the parent's origin: later messages from
	any other origin are ignored. It posts { type: 'elume:ready' } once
	listening (no data, to any origin), and, only to that fixed origin,
	{ type: 'elume:report', report, complete } when a run has finished (the
	core's result as plain JSON) and { type: 'elume:resize', height }. A
	request given only in the fragment is shown, but no report is posted.
-->
<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import Icon from '#lib/ui/Icon.svelte';
	import Wordmark from '#lib/ui/Wordmark.svelte';
	import Result from '#lib/ui/report/Result.svelte';
	import type { ReportOpen } from '#lib/ui/report/Report.svelte';
	import Rich from '#lib/ui/Rich.svelte';
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import { localeOfTag } from '#lib/ui/i18n/locales.ts';
	import { matchTag } from '#lib/locale/negotiate.ts';
	import { gather } from '#lib/ui/report/gather.ts';
	import {
		decodeFragment,
		inspectionOf,
		linkTo,
		withWalletChain,
		type Inspection
	} from '#lib/ui/deeplink.ts';
	import { reportJson } from '#lib/account/api.ts';
	import { createInspect, InspectEvent } from '#lib/core/inspect.ts';
	import { allowLogos } from '#lib/ui/identity/logos.svelte.ts';
	import { applyLists } from '#lib/ui/lists.svelte.ts';

	const inspect = await createInspect();
	// The lists settings (/privacy#lists), before any inspection.
	onDestroy(applyLists(inspect));
	onDestroy(() => inspect.dispose());
	const view = $derived(inspect.view);
	const t = $derived(i18n.t);
	/** `lang` from a message or the fragment, if it names a locale (not kept for later visits). */
	const useLang = (lang: unknown) => {
		// Any tag the registry knows ("zh", "zh-CN", "en-GB"), if that locale is served.
		const tag = typeof lang === 'string' ? matchTag(lang) : null;
		const hit = tag ? localeOfTag(tag) : undefined;
		if (hit) i18n.apply(hit.code);
	};

	/** The ticket, unless `view=full` asks for the report. */
	let open = $state<ReportOpen>('ticket');
	const useView = (value: unknown) => {
		if (value === 'full' || value === 'evidence') open = 'full';
		else if (value === 'details') open = 'details';
	};

	let current: Inspection | null = $state(null);
	let run = $state(0);
	let posted = 0;
	/** The parent's origin, fixed by its first message; replies go only there. */
	let parentOrigin: string | null = null;

	function load(i: Inspection) {
		current = i;
		// The embedding page's chain is the wallet's: typed data in an envelope carries it as its `chainId`.
		inspect.dispatch(InspectEvent.inputChanged(withWalletChain(i.request, i.chain)));
		inspect.dispatch(InspectEvent.chainChanged(i.chain ?? ''));
		inspect.dispatch(InspectEvent.atBlockChanged(i.at ?? ''));
		inspect.dispatch(InspectEvent.appDataChanged(i.appData ?? ''));
		if (inspect.view.can_inspect) {
			run += 1;
			allowLogos();
			inspect.dispatch(InspectEvent.inspect());
		}
	}

	const post = (message: unknown) => {
		if (window.parent !== window && parentOrigin) window.parent.postMessage(message, parentOrigin);
	};

	const finished = $derived(
		view.result.kind === 'Failed' ||
			(view.result.kind === 'Classified' && gather(view.result.value).pending.length === 0)
	);
	$effect(() => {
		if (run > 0 && run !== posted && finished) {
			posted = run;
			post({ type: 'elume:report', report: reportJson(view.result), complete: true });
		}
	});

	let root: HTMLElement | undefined = $state();
	onMount(() => {
		const theme = page.url.searchParams.get('theme');
		if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;

		const receive = (event: MessageEvent) => {
			if (window.parent === window || event.source !== window.parent) return;
			if (!event.origin || event.origin === 'null') return;
			if (parentOrigin && event.origin !== parentOrigin) return;
			const data = event.data as { type?: unknown } | null;
			if (!data || data.type !== 'elume:inspect') return;
			const i = inspectionOf(data);
			if (!i) return;
			parentOrigin = event.origin;
			useLang((data as { lang?: unknown }).lang);
			useView((data as { view?: unknown }).view);
			load(i);
		};
		addEventListener('message', receive);
		useView(page.url.searchParams.get('view'));
		const fromHash = () => {
			const hash = new URLSearchParams(location.hash.slice(1));
			useLang(hash.get('lang'));
			useView(hash.get('view'));
			const i = decodeFragment(location.hash);
			if (i) load(i);
		};
		fromHash();
		addEventListener('hashchange', fromHash);
		// Says only that it is listening: safe to any origin.
		if (window.parent !== window) window.parent.postMessage({ type: 'elume:ready' }, '*');

		const observer = new ResizeObserver(() => {
			if (root) post({ type: 'elume:resize', height: Math.ceil(root.scrollHeight) });
		});
		if (root) observer.observe(root);
		return () => {
			removeEventListener('message', receive);
			removeEventListener('hashchange', fromHash);
			observer.disconnect();
		};
	});
</script>

<svelte:head>
	<title>{t.embed.metaTitle}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="embed" bind:this={root}>
	<header class="bar">
		<Wordmark size={18} />
		{#if current}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- an absolute URL to /inspect, with the fragment -->
			<a class="open" href={linkTo(i18n.href('/inspect'), current)} target="_blank" rel="noopener"
				>{t.embed.open} <Icon name="external" size={13} /></a
			>
		{/if}
	</header>
	<main id="main">
		{#if view.result.kind === 'Empty'}
			<div class="waiting">
				<p><strong>{t.embed.waiting}</strong></p>
				<p class="muted"><Rich text={t.embed.waitingHint} /></p>
			</div>
		{:else}
			{#key open}<Result {view} embedded initial={open} />{/key}
		{/if}
	</main>
	<footer class="foot">{t.embed.foot}</footer>
</div>

<style>
	.embed {
		display: grid;
		gap: var(--space-5);
		max-width: 52rem;
		margin: 0 auto;
		padding: var(--space-4) var(--space-4) var(--space-5);
	}
	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding-bottom: var(--space-3);
		border-bottom: 1px solid var(--line);
	}
	.open {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		font-size: var(--text-sm);
	}
	.waiting {
		display: grid;
		gap: var(--space-2);
		padding: var(--space-6) var(--space-5);
		border: 1px dashed var(--line-strong);
		border-radius: var(--radius-lg);
		text-align: center;
	}
	.foot {
		padding-top: var(--space-3);
		border-top: 1px solid var(--line);
		font-size: var(--text-xs);
		color: var(--ink-3);
	}
</style>
