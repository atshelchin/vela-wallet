<script lang="ts">
	import { onDestroy, onMount, tick, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { Explainer } from '#lib/ui/ai/explainer.svelte.ts';
	import Icon from '#lib/ui/Icon.svelte';
	import InspectForm from '#lib/ui/InspectForm.svelte';
	import Result from '#lib/ui/report/Result.svelte';
	import NotRequest from '#lib/ui/report/NotRequest.svelte';
	import { inputKind, type InputKind } from '#lib/ui/input-kind.ts';
	import type { ChainChoice, ChainOrigin } from '#lib/ui/report/network.ts';
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import Seo from '#lib/seo/Seo.svelte';
	import { breadcrumbs, webApplication } from '#lib/seo/jsonld.ts';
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
	// A SignThis request (docs/product-plan.md "SignThis requests"): read here, its engine request inspected as usual.
	import SignThis from '#lib/signthis/SignThis.svelte';
	import { signThisInFragment } from '#lib/signthis/read.ts';
	import { SignThisState, type SignThisLoad } from '#lib/signthis/state.svelte.ts';
	// An AirKeys request (#lib/airkeys/read.ts): its digest beside the phone's, its engine request inspected as usual.
	import AirKeys from '#lib/airkeys/AirKeys.svelte';
	import { airKeysInFragment } from '#lib/airkeys/read.ts';
	import { AirKeysState } from '#lib/airkeys/state.svelte.ts';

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
	const signthis = new SignThisState();
	const airkeys = new AirKeysState();
	/** A SignThis request: its engine request inspected as a link's (the signed chain), or only shown. */
	function loadSignThis(st: SignThisLoad, byHand = false) {
		notRequest = null;
		if (st.kind === 'inspect') {
			load({ request: st.request, chain: st.chain }, true);
			if (byHand) asked = true;
			return;
		}
		inspect.dispatch(InspectEvent.clear());
		inspect.dispatch(InspectEvent.inputChanged(st.text));
		last = null;
		editing = false;
	}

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
		await goto(i18n.href(resolve('/inspect')), { state: { result: true }, shallow: true });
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
			// A SignThis request opens at its challenge, above the report.
			const at = airkeys.read
				? '[data-testid=airkeys]'
				: signthis.read
					? '[data-testid=signthis]'
					: '[data-testid=result]';
			const top = document.querySelector(at)?.getBoundingClientRect().top;
			if (top !== undefined && (top < 0 || top > innerHeight * 0.6))
				document.querySelector(at)?.scrollIntoView({ block: 'start', behavior: 'instant' });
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

	/**
	 * Input that is not a request (D3), read here before the core is asked: shown as what it is, and
	 * nothing of it sent anywhere. Kept while the box holds the same text.
	 */
	let notRequest = $state<{ what: Exclude<InputKind, { kind: 'signIn' }>; input: string } | null>(
		null
	);
	const shownNotRequest = $derived(
		notRequest && notRequest.input === view.input ? notRequest.what : null
	);

	function submit(byHand = true) {
		if (!view.can_inspect) return;
		const st = signthis.fromText(view.input);
		if (st) {
			airkeys.clear();
			return void loadSignThis(st, byHand);
		}
		signthis.leave(view.input);
		const ak = airkeys.fromText(view.input);
		if (ak) return void loadSignThis(ak, byHand);
		airkeys.leave(view.input);
		const kind = inputKind(view.input);
		// A Sign-In with Ethereum message: read as the personal_sign request a wallet makes of it.
		if (kind?.kind === 'signIn') inspect.dispatch(InspectEvent.inputChanged(kind.request));
		else if (kind) {
			notRequest = { what: kind, input: view.input };
			editing = false;
			return;
		}
		notRequest = null;
		if (byHand) asked = true;
		// The request edited after a link (or an example) set it: what the link set goes with it.
		if (linked && view.input !== linked.request) leaveLink(linked);
		last = {
			request: view.input,
			chain: view.chain || undefined,
			at: view.at_block || undefined,
			appData: view.app_data || undefined,
			...(view.tx_input && view.moment.kind === 'Now' ? { moment: 'now' as const } : {})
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
		inspect.dispatch(InspectEvent.momentChanged(i.moment === 'now' ? 'Now' : 'BeforeMined'));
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
		// A SignThis link stays as the signing page wrote it.
		if (signThisInFragment(location.hash) || airKeysInFragment(location.hash)) return;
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
		(a.appData ?? '') === (b.appData ?? '') &&
		(a.moment ?? '') === (b.moment ?? '');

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

	/** A transaction entered by its hash: run it again at the other moment. */
	function onmoment(moment: 'BeforeMined' | 'Now') {
		inspect.dispatch(InspectEvent.momentChanged(moment));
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

	/** A link whose `#r=` could not be read: said, instead of an empty form with no word. */
	let badLink = $state(false);
	function fromFragment() {
		const st = signThisInFragment(location.hash);
		if (st) {
			badLink = false;
			airkeys.clear();
			if (!signthis.same(st)) loadSignThis(signthis.open(st));
			return;
		}
		const ak = airKeysInFragment(location.hash);
		if (ak) {
			badLink = false;
			signthis.clear();
			if (!airkeys.same(ak)) loadSignThis(airkeys.open(ak));
			return;
		}
		const i = decodeFragment(location.hash);
		badLink = !i && !!new URLSearchParams(location.hash.slice(1)).get('r');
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
		else if (new URLSearchParams(location.hash.slice(1)).get('r')) fromFragment();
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
			// A private-key-shaped hex is never kept, not even in this tab (D3).
			if (input && inputKind(input)?.kind !== 'key') sessionStorage.setItem(DRAFT, input);
			else sessionStorage.removeItem(DRAFT);
		} catch {
			// Not kept.
		}
	});

	let copied = $state(false);
	async function copyLink() {
		if (!last) return;
		const link =
			signthis.shows(last.request) && signthis.fragment
				? `${location.origin}${i18n.href('/inspect')}#${signthis.fragment}`
				: airkeys.shows(last.request) && airkeys.fragment
					? `${location.origin}${i18n.href('/inspect')}#${airkeys.fragment}`
					: linkTo(i18n.href('/inspect'), last);
		if (await copyText(link, t.common.link)) {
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

<Seo
	title={t.inspect.metaTitle}
	description={t.inspect.description}
	jsonld={[
		webApplication(i18n.tag, { description: t.inspect.description, free: t.account.freeNote }),
		breadcrumbs(i18n.tag, [{ name: 'Elume', path: '/' }, { name: t.inspect.title }])
	]}
/>

<main
	id="main"
	class="container inspect"
	class:focused
	class:blank={view.result.kind === 'Empty' &&
		!shownNotRequest &&
		!signthis.alone &&
		!airkeys.alone}
>
	<header class="page-head" class:sr-only={view.result.kind !== 'Empty'}>
		<h1>{t.inspect.title}</h1>
	</header>

	<div
		class="cols"
		class:has-result={view.result.kind !== 'Empty' ||
			!!shownNotRequest ||
			signthis.alone ||
			airkeys.alone}
	>
		{#if !focused}
			<div class="input-col">
				{#if badLink && view.result.kind === 'Empty'}<p
						class="bad-link"
						role="alert"
						data-testid="bad-link"
					>
						{t.inspect.badLink}
					</p>{/if}
				<InspectForm {inspect} {view} onsubmit={() => submit()} />
			</div>
		{/if}

		{#if shownNotRequest}
			<div class="report-col">
				<NotRequest what={shownNotRequest} {onrequest} onexample={() => example(EXAMPLES[0])} />
			</div>
		{:else if signthis.alone && signthis.read && signthis.derivation}
			<div class="report-col">
				<SignThis read={signthis.read} derivation={signthis.derivation} />
			</div>
		{:else if airkeys.alone && airkeys.read && airkeys.derivation}
			<div class="report-col">
				<AirKeys read={airkeys.read} derivation={airkeys.derivation} />
			</div>
		{:else if view.result.kind !== 'Empty'}
			<div class="report-col">
				{#if signthis.read && signthis.derivation && signthis.shows(last?.request)}
					<SignThis
						read={signthis.read}
						derivation={signthis.derivation}
						mode={signthis.mode}
						onmode={(m) => loadSignThis(signthis.switchTo(m))}
					/>
				{/if}
				{#if airkeys.read && airkeys.derivation && airkeys.shows(last?.request)}
					<AirKeys read={airkeys.read} derivation={airkeys.derivation} />
				{/if}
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
						{onmoment}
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
	.bad-link {
		margin: 0 0 var(--space-4);
		padding: var(--space-3) var(--space-4);
		border: 1px solid var(--line-strong);
		border-left: 3px solid var(--ink);
		border-radius: var(--radius);
		background: var(--surface);
	}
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
