<script lang="ts">
	import { onDestroy, onMount, tick, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { Explainer } from '#lib/ui/ai/explainer.svelte.ts';
	import Icon from '#lib/ui/Icon.svelte';
	import InspectForm from '#lib/ui/InspectForm.svelte';
	import Result from '#lib/ui/report/Result.svelte';
	import type { ChainChoice, ChainOrigin } from '#lib/ui/report/network.ts';
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import { copyText } from '#lib/ui/announce.svelte.ts';
	import {
		decodeFragment,
		encodeInspection,
		linkTo,
		withWalletChain,
		type Inspection
	} from '#lib/ui/deeplink.ts';
	import { EXAMPLES, type Example } from '#lib/ui/examples/index.ts';
	import { account, consumeResume } from '#lib/account/session.svelte.ts';
	import { createInspect, InspectEvent } from '#lib/core/inspect.ts';
	import { allowLogos } from '#lib/ui/identity/logos.svelte.ts';
	import { applyLists } from '#lib/ui/lists.svelte.ts';

	const inspect = await createInspect();
	// The lists settings (/privacy#lists), before any inspection.
	onDestroy(applyLists(inspect));
	onDestroy(() => inspect.dispose());

	const view = $derived(inspect.view);
	/** What the shown report was produced from (for "Copy link" and the AI panel). */
	let last: Inspection | null = $state(null);
	let run = $state(0);
	const t = $derived(i18n.t);
	/** The request editor, out of sight while the ticket owns the screen. */
	let editing = $state(false);
	/** `?view=full` / `#full` (and the tests' saved view): everything open, the editor beside it. */
	let everything = $state(false);
	// An input that is not a request keeps the form open beside its explanation.
	const focused = $derived(view.result.kind === 'Classified' && !editing && !everything);
	const explainer = new Explainer(() => ({ view, run, inspection: last }));

	/** A result the visitor asked for here (not one opened from a link): Back returns to the form. */
	let asked = $state(false);
	/** Whether the history entry for the shown result was pushed by this page. */
	let pushed = false;
	const resultState = () => !!(page.state as { result?: boolean }).result;
	/** A shallow history entry for the result; Back leaves it for the form. */
	async function pushResult() {
		pushed = true;
		// After this flush: the report has written its `#details` by then.
		await tick();
		const want = `${location.search}${location.hash}`;
		await goto(resolve('/inspect'), { state: { result: true }, shallow: true });
		// The URL keeps its own query and hash (SvelteKit's URL does not track the report's).
		if (want && `${location.search}${location.hash}` !== want)
			history.replaceState(history.state, '', `${location.pathname}${want}`);
	}
	$effect(() => {
		if (view.result.kind !== 'Classified' || editing || !asked) return;
		untrack(() => {
			if (!resultState() && !pushed) void pushResult();
		});
	});
	// A new result (after editing the request, too) opens at its headline, not where the form was.
	let scrolledRun = 0;
	$effect(() => {
		if (view.result.kind !== 'Classified' || editing || run === scrolledRun) return;
		const now = run;
		untrack(async () => {
			scrolledRun = now;
			await tick();
			const top = document.querySelector('[data-testid=result]')?.getBoundingClientRect().top;
			if (top !== undefined && (top < 0 || top > innerHeight * 0.6))
				document
					.querySelector('[data-testid=result]')
					?.scrollIntoView({ block: 'start', behavior: 'instant' });
		});
	});
	$effect(() => {
		const inResult = resultState();
		untrack(() => {
			if (!inResult && pushed) {
				// Back: the form, with what was pasted still in it.
				pushed = false;
				asked = false;
				editing = true;
			} else if (inResult && editing) {
				// Forward again: the result.
				pushed = true;
				editing = false;
			}
		});
	});

	function submit(byHand = true) {
		if (!view.can_inspect) return;
		if (byHand) asked = true;
		// The request edited after a link (or an example) set it: what the link set goes with it.
		if (linked && view.input !== linked.request) leaveLink(linked);
		last = {
			request: view.input,
			chain: view.chain || undefined,
			at: view.at_block || undefined,
			appData: view.app_data || undefined
		};
		keepInUrl(last);
		run += 1;
		editing = false;
		allowLogos();
		inspect.dispatch(InspectEvent.inspect());
	}

	/** What the last link (or example) set, as the core holds it; null once the request is edited. */
	let linked: { request: string; chain: string; at: string } | null = null;
	/** `wallet`: from a link (`#r=`), whose chain is the wallet's (never an example's). */
	function load(i: Inspection, wallet = false) {
		chainOrigin = 'link';
		// A link's chain is the wallet's: typed data in an envelope carries it as its `chainId`.
		inspect.dispatch(
			InspectEvent.inputChanged(wallet ? withWalletChain(i.request, i.chain) : i.request)
		);
		inspect.dispatch(InspectEvent.chainChanged(i.chain ?? ''));
		inspect.dispatch(InspectEvent.atBlockChanged(i.at ?? ''));
		inspect.dispatch(InspectEvent.appDataChanged(i.appData ?? ''));
		linked = { request: view.input, chain: view.chain, at: view.at_block };
		submit(false);
	}

	/**
	 * Another request than the link's: the network the link set is no longer
	 * said to be the link's (the request's own chain ID wins; naming none, the
	 * picker asks), and the link's historical state goes. A network chosen in
	 * the picker, or a block typed in the form's own field, stays.
	 */
	function leaveLink(l: { chain: string; at: string }) {
		linked = null;
		if (chainOrigin === 'link') {
			if (view.chain === l.chain) inspect.dispatch(InspectEvent.chainChanged(''));
			chainOrigin = 'request';
		}
		if (l.at && view.at_block === l.at) inspect.dispatch(InspectEvent.atBlockChanged(''));
	}

	/**
	 * A URL that carries a request (`#r=`, a link opened here) carries the one
	 * shown: replaced in place, the rest of the fragment kept. A request pasted
	 * here is never put into the URL.
	 */
	function keepInUrl(i: Inspection) {
		const parts = location.hash.slice(1).split('&').filter(Boolean);
		const at = parts.findIndex((p) => p.startsWith('r='));
		if (at < 0 || same(decodeFragment(location.hash), i)) return;
		parts[at] = encodeInspection(i);
		history.replaceState(
			history.state,
			'',
			`${location.pathname}${location.search}#${parts.join('&')}`
		);
	}
	const same = (a: Inspection | null, b: Inspection | null) =>
		!!a &&
		!!b &&
		a.request === b.request &&
		(a.chain ?? '') === (b.chain ?? '') &&
		(a.at ?? '') === (b.at ?? '') &&
		(a.appData ?? '') === (b.appData ?? '');

	/** The historical state the shown result was read at, dropped: read again on the latest. */
	function clearAt() {
		inspect.dispatch(InspectEvent.atBlockChanged(''));
		if (linked) linked.at = '';
		submit();
	}

	/** A network chosen for a request that names none: set it, run again. */
	/** Where the network set here came from: a link or an example, or a choice in the picker. */
	let chainOrigin: ChainOrigin = $state('link');
	function onchain(choice: ChainChoice) {
		chainOrigin = 'chosen';
		inspect.dispatch(InspectEvent.chainChanged(choice.chain));
		if (choice.rpc !== undefined) inspect.dispatch(InspectEvent.rpcChanged(choice.rpc));
		submit();
	}

	/** Call data wrapped into a transaction (from the error state): read that. */
	function onrequest(request: string) {
		inspect.dispatch(InspectEvent.inputChanged(request));
		// The same request, wrapped: what a link set for it still holds.
		if (linked) linked.request = view.input;
		submit();
	}

	function example(e: Example) {
		load(e);
		asked = true;
		history.replaceState(history.state, '', location.pathname);
	}

	function fromFragment() {
		const i = decodeFragment(location.hash);
		// Back/Forward between this page's own entries: the request shown already.
		if (i && !same(i, last)) load(i, true);
	}

	onMount(() => {
		account.start();
		const url = new URL(location.href);
		const hash = new URLSearchParams(url.hash.slice(1));
		const asked = url.searchParams.get('view') ?? hash.get('view');
		let saved: string | null = null;
		try {
			saved = sessionStorage.getItem('elume.view');
		} catch {
			// Nothing saved.
		}
		// The legacy full layout: only where the legacy view is built in (e2e build, dev server).
		everything =
			(__ELUME_LEGACY_VIEW__ || import.meta.env.DEV) &&
			(asked === 'full' || asked === 'evidence' || hash.has('full') || saved === 'full');
		// Back from sub3's hosted sign-in or checkout: the session module reads
		// the result; the request that was on screen comes back from here.
		const resumed = consumeResume();
		if (resumed) load(resumed);
		else if (decodeFragment(location.hash)) fromFragment();
		else {
			// A reload mid-inspection keeps what was pasted (this tab only).
			let draft: string | null = null;
			try {
				draft = sessionStorage.getItem(DRAFT);
			} catch {
				// Nothing kept.
			}
			if (draft) inspect.dispatch(InspectEvent.inputChanged(draft));
		}
		addEventListener('hashchange', fromFragment);
		return () => removeEventListener('hashchange', fromFragment);
	});

	/** The request being pasted, kept for this tab so a reload does not lose it. */
	const DRAFT = 'elume.draft';
	$effect(() => {
		const input = view.input;
		try {
			if (input) sessionStorage.setItem(DRAFT, input);
			else sessionStorage.removeItem(DRAFT);
		} catch {
			// Not kept.
		}
	});

	let copied = $state(false);
	async function copyLink() {
		if (!last) return;
		if (await copyText(linkTo('/inspect', last), t.common.link)) {
			copied = true;
			setTimeout(() => (copied = false), 1600);
		}
	}

	async function edit() {
		editing = true;
		await tick();
		const field = document.getElementById('request');
		field?.scrollIntoView({ block: 'center' });
		field?.focus({ preventScroll: true });
	}
</script>

<svelte:head>
	<title>{t.inspect.metaTitle}</title>
	<meta name="description" content={t.inspect.description} />
</svelte:head>

<main id="main" class="container inspect" class:focused class:blank={view.result.kind === 'Empty'}>
	<header class="page-head" class:sr-only={view.result.kind !== 'Empty'}>
		<h1>{t.inspect.title}</h1>
	</header>

	<div class="cols" class:has-result={view.result.kind !== 'Empty'}>
		{#if !focused}
			<div class="input-col">
				<InspectForm {inspect} {view} onsubmit={() => submit()} />
			</div>
		{/if}

		{#if view.result.kind !== 'Empty'}
			<div class="report-col">
				<!-- Each request opens on its ticket. -->
				{#key run}
					<Result
						{view}
						{explainer}
						{onchain}
						{onrequest}
						{chainOrigin}
						at={last?.at}
						onat={clearAt}
						onexample={() => example(EXAMPLES[0])}
					>
						{#snippet actions()}
							<button type="button" class="text-btn" onclick={edit}>{t.ticket.editRequest}</button>
							{#if last}
								<button
									type="button"
									class="icon-btn"
									title={copied ? t.report.linkCopied : t.report.copyLink}
									onclick={copyLink}
									><Icon name={copied ? 'check' : 'link'} size={15} /><span class="sr-only"
										>{copied ? t.report.linkCopied : t.report.copyLink}</span
									></button
								>
							{/if}
						{/snippet}
					</Result>
				{/key}
			</div>
		{/if}
	</div>
</main>

<style>
	.inspect {
		padding-top: var(--space-6);
		padding-bottom: var(--space-8);
	}
	.page-head {
		display: grid;
		gap: var(--space-3);
		max-width: var(--measure);
		margin-bottom: var(--space-6);
	}
	h1 {
		font-size: var(--text-2xl);
		font-weight: 700;
		letter-spacing: -0.025em;
	}
	.cols {
		display: grid;
		grid-template-columns: minmax(20rem, 25rem) minmax(0, 1fr);
		gap: var(--space-7);
		align-items: start;
	}
	.input-col {
		min-width: 0;
		position: sticky;
		top: 5rem;
		max-height: calc(100vh - 6rem);
		overflow: auto;
		padding: 0.25rem 0.25rem var(--space-4);
		margin: -0.25rem;
		scrollbar-width: thin;
	}
	.report-col {
		min-width: 0;
	}
	/* The result owns the screen: one centred column (wider with the raw request beside it). */
	.focused .cols {
		grid-template-columns: minmax(0, 1fr);
		max-width: 76rem;
		margin: 0 auto;
	}
	.report-col :global(.text-btn) {
		padding: 0.2rem 0.1rem;
		border: 0;
		background: none;
		color: var(--ink-2);
		font: inherit;
		font-size: var(--text-sm);
		cursor: pointer;
	}
	.report-col :global(.text-btn:hover) {
		color: var(--accent);
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	.report-col :global(.icon-btn) {
		display: inline-grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border: 0;
		border-radius: 50%;
		background: none;
		color: var(--ink-3);
		cursor: pointer;
	}
	.report-col :global(.icon-btn:hover) {
		background: var(--surface-2);
		color: var(--ink);
	}
	/* Nothing inspected yet: one action, one column, the whole page on one screen. */
	.blank {
		max-width: 42rem;
		padding-bottom: var(--space-5);
	}
	.blank .page-head {
		margin-bottom: var(--space-4);
	}
	.blank .cols {
		grid-template-columns: minmax(0, 1fr);
	}
	.blank .input-col {
		position: static;
		max-height: none;
		overflow: visible;
		/* The box takes what the screen has left, within reason. */
		--request-height: clamp(7.5rem, calc(100svh - 33rem), 22rem);
	}
	@media (max-width: 64rem) {
		.cols {
			grid-template-columns: minmax(0, 1fr);
			gap: var(--space-6);
		}
		.input-col {
			position: static;
			max-height: none;
			overflow: visible;
		}
		/* With a report on a narrow screen, the report comes first. */
		.has-result .report-col {
			order: -1;
		}
	}
	@media (max-width: 40rem) {
		.inspect {
			padding-top: var(--space-5);
		}
		h1 {
			font-size: var(--text-xl);
		}
	}
</style>
