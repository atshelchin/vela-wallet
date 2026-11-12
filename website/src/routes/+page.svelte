<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import SiteHeader from '#lib/components/SiteHeader.svelte';
	import FlowDiagram from '#lib/components/FlowDiagram.svelte';
	import { ENVIRONMENT } from '#lib/config.ts';
	import { promptFor } from '#lib/docs/prompt.ts';
	import { DEMO_SITE, PRODUCTION_SITE, SANDBOX_SITE } from '#lib/docs/sites.ts';

	const PRODUCT = 'acme/app';
	const prompt = promptFor(PRODUCT);
	// The sentence around the product, so the product can be highlighted.
	const [before, after] = prompt.split(PRODUCT);

	// Who writes the code: a tab per answer, remembered between visits.
	const TABS = [
		{ id: 'agent', label: 'My coding agent' },
		{ id: 'self', label: 'I write it' }
	] as const;
	type Tab = (typeof TABS)[number]['id'];
	const STORAGE_KEY = 'sub3:home-tab';
	let tab = $state<Tab>('agent');
	const tabs: HTMLButtonElement[] = [];

	onMount(() => {
		try {
			const saved = localStorage.getItem(STORAGE_KEY);
			if (TABS.some((t) => t.id === saved)) tab = saved as Tab;
		} catch {
			// No storage (private mode, blocked): start on the first tab.
		}
	});

	function choose(id: Tab, focus = false) {
		tab = id;
		if (focus) tabs[TABS.findIndex((t) => t.id === id)]?.focus();
		try {
			localStorage.setItem(STORAGE_KEY, id);
		} catch {
			// Not remembered; the choice still applies on this page.
		}
	}

	function keydown(event: KeyboardEvent) {
		const at = TABS.findIndex((t) => t.id === tab);
		const next =
			event.key === 'ArrowRight'
				? (at + 1) % TABS.length
				: event.key === 'ArrowLeft'
					? (at - 1 + TABS.length) % TABS.length
					: event.key === 'Home'
						? 0
						: event.key === 'End'
							? TABS.length - 1
							: -1;
		if (next < 0) return;
		event.preventDefault();
		choose(TABS[next].id, true);
	}

	let copied = $state(false);
	let sentence = $state<HTMLElement>();
	let timer: ReturnType<typeof setTimeout> | undefined;

	async function copy() {
		try {
			await navigator.clipboard.writeText(prompt);
		} catch {
			// No clipboard access: select the sentence so it can be copied by hand.
			if (sentence) getSelection()?.selectAllChildren(sentence);
			return;
		}
		copied = true;
		clearTimeout(timer);
		timer = setTimeout(() => (copied = false), 1600);
	}
</script>

<svelte:head>
	<title>sub3 · Wallet sign-in and USDC payments for your web app</title>
	<meta
		name="description"
		content="Add wallet sign-in, memberships, lifetime purchases and credit packs in USDC to your web app in minutes. Payments land in your wallet; sub3 never holds funds."
	/>
</svelte:head>

<main class="page">
	<SiteHeader />

	<section class="hero">
		<h1>Wallet sign-in and payments for your web app, in minutes.</h1>
		<p class="lead">
			Memberships, lifetime purchases and credit packs in USDC, paid straight to you.
		</p>
		<div class="row">
			<a class="button primary large" href={resolve('/dashboard')}>Get started</a>
			<a class="button large" href={DEMO_SITE} rel="external" target="_blank">Try the live demo ↗</a
			>
		</div>
		<p class="demo-note small muted">
			The demo is a real app on sub3: sign in with your wallet, subscribe, buy credits. Free, with
			test USDC.
		</p>
	</section>

	<section class="how" aria-labelledby="how">
		<h2 id="how" class="eyebrow">How it works</h2>
		<FlowDiagram />
	</section>

	<section class="minutes" aria-labelledby="minutes">
		<h2 id="minutes" class="eyebrow">Live in minutes</h2>
		<ol class="timeline">
			<li>
				<span class="dot" aria-hidden="true">1</span>
				<div>
					<h3>Create your handle and product</h3>
					<p class="muted">
						You, in the dashboard, with your own wallet.
						<a href={resolve('/dashboard')}>Open the dashboard →</a>
					</p>
				</div>
			</li>
			<li>
				<span class="dot" aria-hidden="true">2</span>
				<div class="grow">
					<h3>Hand one sentence to your agent, or follow the guide</h3>
					<div class="switch" role="tablist" aria-label="Who writes the code">
						{#each TABS as t, i (t.id)}
							<button
								type="button"
								role="tab"
								id="tab-{t.id}"
								aria-selected={tab === t.id}
								aria-controls="panel-{t.id}"
								tabindex={tab === t.id ? 0 : -1}
								bind:this={tabs[i]}
								onclick={() => choose(t.id)}
								onkeydown={keydown}>{t.label}</button
							>
						{/each}
					</div>
					<div
						role="tabpanel"
						id="panel-agent"
						aria-labelledby="tab-agent"
						hidden={tab !== 'agent'}
					>
						<div class="prompt">
							<p class="sentence" bind:this={sentence}>
								{before}<span class="v">{PRODUCT}</span>{after}
							</p>
							<button class="copy" onclick={copy} aria-live="polite">
								{copied ? 'Copied' : 'Copy'}
							</button>
						</div>
						<p class="small muted hint">
							Use your product instead of <code>{PRODUCT}</code>. Your agent builds on the sandbox,
							then switches to production when it works.
						</p>
					</div>
					<div role="tabpanel" id="panel-self" aria-labelledby="tab-self" hidden={tab !== 'self'}>
						<p class="muted">
							Add sign-in, checkout buttons and one access check, with code from tested examples.
							<a href={resolve('/docs')}>Read the guide →</a>
						</p>
					</div>
				</div>
			</li>
			<li>
				<span class="dot" aria-hidden="true">3</span>
				<div>
					<h3>Get paid</h3>
					<p class="muted">USDC lands in your wallet in the same transaction.</p>
				</div>
			</li>
		</ol>
		<p class="small muted env">
			{#if ENVIRONMENT === 'production'}
				<a href={SANDBOX_SITE} rel="external">Try it on the sandbox first</a> with free test USDC, then
				go live here with the same handle and product.
			{:else if ENVIRONMENT === 'sandbox'}
				You're on the sandbox: test USDC from
				<a href="https://faucet.circle.com" rel="external">faucet.circle.com</a>. Go live on
				<a href={PRODUCTION_SITE} rel="external">sub3.dev</a> with the same handle and product.
			{:else}
				Local development: test USDC from
				<a href="https://faucet.circle.com" rel="external">faucet.circle.com</a>.
			{/if}
		</p>
	</section>

	<section class="facts" aria-label="Why sub3">
		<ul>
			<li><strong>No account or API key</strong></li>
			<li><strong>Never holds your funds</strong></li>
			<li><strong>1% + $0.05</strong> <span class="muted">per payment</span></li>
		</ul>
		<nav aria-label="Read more">
			<a href={resolve('/docs')}>Docs →</a>
			<a href={resolve('/spec')}>Specification →</a>
		</nav>
	</section>
</main>

<style>
	.hero {
		padding: 80px 0 64px;
		max-width: 760px;
	}
	.hero h1 {
		max-width: 15em;
	}
	.demo-note {
		margin: 14px 0 0;
	}
	.lead {
		font-size: 1.2rem;
		line-height: 1.55;
		color: var(--muted);
		margin: 18px 0 32px;
		max-width: 520px;
	}

	section > h2.eyebrow {
		font-size: 0.75rem;
		margin-bottom: 24px;
	}

	.how {
		padding: 40px 0 72px;
		border-top: 1px solid var(--line);
	}

	.minutes {
		padding: 40px 0 56px;
		border-top: 1px solid var(--line);
	}
	.timeline {
		list-style: none;
		margin: 0;
		padding: 0;
		max-width: 720px;
	}
	.timeline li {
		position: relative;
		display: flex;
		gap: 18px;
		padding-bottom: 32px;
	}
	.timeline li:last-child {
		padding-bottom: 0;
	}
	/* The rail between the numbers. */
	.timeline li:not(:last-child)::before {
		content: '';
		position: absolute;
		left: 13px;
		top: 32px;
		bottom: 4px;
		width: 1px;
		background: var(--line-strong);
	}
	.dot {
		flex: none;
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 50%;
		border: 1px solid var(--line-strong);
		background: var(--surface);
		font-size: 0.82rem;
		font-weight: 600;
	}
	.timeline h3 {
		font-size: 1.05rem;
		margin: 3px 0 6px;
	}
	.timeline p {
		margin: 0;
	}
	.timeline a {
		color: var(--text);
		white-space: nowrap;
	}
	.grow {
		flex: 1;
		min-width: 0;
	}

	/* The two-option switch: a small segmented control. */
	.switch {
		display: inline-flex;
		gap: 2px;
		padding: 3px;
		margin: 6px 0 14px;
		border: 1px solid var(--line);
		border-radius: 10px;
		background: var(--surface-2);
	}
	.switch button {
		height: 30px;
		padding: 0 12px;
		font-size: 0.85rem;
		border: 1px solid transparent;
		border-radius: 7px;
		background: transparent;
		color: var(--muted);
	}
	.switch button:hover {
		color: var(--text);
		background: transparent;
	}
	.switch button[aria-selected='true'] {
		background: var(--tab-on, var(--surface));
		border-color: var(--line);
		color: var(--text);
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.06);
	}
	/* In dark mode the surface is darker than the track, so the chosen tab is lifted instead. */
	:global(:root[data-theme='dark']) .switch {
		--tab-on: var(--line);
	}
	@media (prefers-color-scheme: dark) {
		:global(:root:not([data-theme='light'])) .switch {
			--tab-on: var(--line);
		}
	}

	.prompt {
		display: flex;
		align-items: flex-start;
		gap: 12px;
		padding: 12px 10px 12px 16px;
		border: 1px solid var(--line);
		border-radius: 12px;
		background: var(--surface);
	}
	.sentence {
		margin: 0;
		flex: 1;
		min-width: 0;
		font-family: var(--mono);
		font-size: 0.9rem;
		line-height: 1.65;
		overflow-wrap: anywhere;
	}
	.v {
		color: var(--accent);
	}
	.copy {
		flex: none;
		height: 30px;
		padding: 0 12px;
		min-width: 68px;
		font-size: 0.82rem;
	}
	.timeline .hint {
		margin-top: 10px;
	}
	.hint code {
		font-size: 0.92em;
		color: var(--text);
	}

	.env {
		margin: 40px 0 0;
		padding-left: 46px;
	}
	.env a {
		color: var(--text);
	}

	.facts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 16px 32px;
		padding: 28px 0 0;
		border-top: 1px solid var(--line);
	}
	.facts ul {
		display: flex;
		flex-wrap: wrap;
		gap: 10px 28px;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 0.93rem;
	}
	.facts li {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.facts li::before {
		content: '';
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--good);
		margin-right: 4px;
	}
	.facts strong {
		font-weight: 500;
	}
	.facts nav {
		display: flex;
		gap: 20px;
		font-size: 0.93rem;
	}
	.facts nav a {
		color: var(--text);
		text-decoration: none;
	}
	.facts nav a:hover {
		text-decoration: underline;
	}

	@media (max-width: 640px) {
		.hero {
			padding: 44px 0 44px;
		}
		.lead {
			font-size: 1.08rem;
		}
		.how {
			padding: 32px 0 48px;
		}
		.minutes {
			padding: 32px 0 44px;
		}
		.timeline li {
			gap: 14px;
		}
		.prompt {
			flex-direction: column;
			align-items: stretch;
			gap: 8px;
		}
		.copy {
			align-self: flex-end;
		}
		.env {
			padding-left: 0;
			margin-top: 32px;
		}
		.facts ul {
			flex-direction: column;
		}
	}
</style>
