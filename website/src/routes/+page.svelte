<script lang="ts">
	import { resolve } from '$app/paths';
	import SiteHeader from '#lib/components/SiteHeader.svelte';
	import { ENVIRONMENT, SITE } from '#lib/config.ts';
	import { promptFor } from '#lib/docs/prompt.ts';
	import { SANDBOX_SITE } from '#lib/docs/sites.ts';

	const PRODUCT = 'acme/app';
	const prompt = promptFor(PRODUCT, SITE);
	// The sentence around the product, so the product can be highlighted.
	const [before, after] = prompt.split(PRODUCT);

	let copied = $state(false);
	let sentence: HTMLElement;
	let timer: ReturnType<typeof setTimeout> | undefined;

	async function copy() {
		try {
			await navigator.clipboard.writeText(prompt);
		} catch {
			// No clipboard access: select the sentence so it can be copied by hand.
			getSelection()?.selectAllChildren(sentence);
			return;
		}
		copied = true;
		clearTimeout(timer);
		timer = setTimeout(() => (copied = false), 1600);
	}
</script>

<svelte:head>
	<title>sub3 · Get paid in USDC for what you build</title>
	<meta
		name="description"
		content="Wallet sign-in, memberships, lifetime purchases and credit packs in USDC for anything you build. Payments land in your wallet; sub3 never holds funds."
	/>
</svelte:head>

<main class="page">
	<SiteHeader />

	<section class="hero">
		<h1>Get paid for what you build.</h1>
		<p class="lead">
			Wallet sign-in, monthly or yearly memberships, lifetime purchases and credit packs in USDC.
			Your users pay from a phone wallet by QR code or from a browser wallet, and the money lands in
			your wallet in the same transaction.
		</p>
		<div class="row">
			<a class="button primary large" href={resolve('/dashboard')}>Get started</a>
			<a class="button large" href={resolve('/docs')}>Docs</a>
		</div>
		<p class="try small muted">
			{#if ENVIRONMENT === 'production'}
				Trying it out? The <a href={SANDBOX_SITE} rel="external">sandbox</a> runs on Arc Testnet with
				free test USDC.
			{:else}
				Test USDC is free from <a href="https://faucet.circle.com">faucet.circle.com</a>.
			{/if}
		</p>
	</section>

	<section class="prompt card raised" aria-labelledby="prompt-label">
		<div class="bar">
			<span id="prompt-label" class="eyebrow">For your coding agent</span>
			<button class="ghost copy" onclick={copy} aria-live="polite">
				{copied ? 'Copied' : 'Copy'}
			</button>
		</div>
		<p class="sentence" bind:this={sentence}>
			{before}<span class="v">{PRODUCT}</span>{after}
		</p>
		<p class="hint small faint">
			Use your own product instead of {PRODUCT}; the dashboard shows this sentence for each of
			yours.
		</p>
	</section>

	<section class="steps" aria-label="How it works">
		<div>
			<span class="num">1</span>
			<h3>Register your handle, then create a product</h3>
			<p class="muted">
				Claim @acme ($20 once) from your wallet, then create acme/app with tiers, lifetime items and
				credit packs. Both live on Arc, owned by your wallet.
			</p>
		</div>
		<div>
			<span class="num">2</span>
			<h3>Add sign-in and checkout</h3>
			<p class="muted">
				Give your agent the sentence above, or follow the guide. Your app opens sub3's hosted pages
				and asks one API what each user may use. Any language, any framework.
			</p>
		</div>
		<div>
			<span class="num">3</span>
			<h3>Get paid</h3>
			<p class="muted">
				Users scan a QR code with a phone wallet, or pay from a browser wallet. The payment is split
				on chain, and your share is in your wallet in the same transaction.
			</p>
		</div>
	</section>

	<section class="ways" aria-labelledby="ways">
		<h2 id="ways">Two ways in</h2>
		<div class="grid">
			<a class="card way" href={resolve('/docs')}>
				<span class="eyebrow">For developers</span>
				<strong>The step-by-step guide</strong>
				<span class="muted"
					>Sign-in, checkout buttons, access checks, credit packs and going live, with code from
					tested examples.</span
				>
				<span class="go">/docs →</span>
			</a>
			<a class="card way" href={resolve('/llms.txt')}>
				<span class="eyebrow">For coding agents</span>
				<strong>llms.txt</strong>
				<span class="muted"
					>The whole integration and API reference in one fetch. Complete, so your agent needs
					nothing else.</span
				>
				<span class="go">/llms.txt →</span>
			</a>
			<a class="card way" href={resolve('/spec')}>
				<span class="eyebrow">Specification</span>
				<strong>The frozen contract</strong>
				<span class="muted"
					>The contract, API and hosted pages that every integration relies on, and how they may
					change.</span
				>
				<span class="go">/spec →</span>
			</a>
		</div>
	</section>

	<section class="why">
		<div class="card">
			<h3>Nothing to sign up for</h3>
			<p class="muted">
				No account, no API key, no SDK. Your wallet is your login; the chain is your database.
			</p>
		</div>
		<div class="card">
			<h3>Your money, directly</h3>
			<p class="muted">
				sub3 never holds funds. Each payment is split on chain and sent to your wallet at once.
			</p>
		</div>
		<div class="card">
			<h3>1% + $0.05</h3>
			<p class="muted">
				Per payment, nothing else; a handle is $20 once. A year of a tier costs ten months. USDC on
				Arc.
			</p>
		</div>
	</section>
</main>

<style>
	.hero {
		padding: 72px 0 40px;
		max-width: 720px;
	}
	.lead {
		font-size: 1.2rem;
		line-height: 1.55;
		color: var(--muted);
		margin: 18px 0 32px;
		max-width: 600px;
	}
	.try {
		margin: 16px 0 0;
	}
	.try a {
		color: var(--text);
	}

	.prompt {
		padding: 0;
		overflow: hidden;
		max-width: 760px;
	}
	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		height: 48px;
		padding: 0 8px 0 18px;
		border-bottom: 1px solid var(--line);
	}
	.bar .eyebrow {
		font-size: 0.72rem;
	}
	.copy {
		height: 32px;
		padding: 0 12px;
		font-size: 0.85rem;
		min-width: 72px;
	}
	.sentence {
		margin: 0;
		padding: 18px 20px 6px;
		font-family: var(--mono);
		font-size: 0.95rem;
		line-height: 1.7;
		overflow-wrap: anywhere;
	}
	.v {
		color: var(--accent);
	}
	.hint {
		margin: 0;
		padding: 0 20px 16px;
	}

	.steps {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
		gap: 32px;
		margin: 80px 0 72px;
	}
	.num {
		display: inline-grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 8px;
		border: 1px solid var(--line-strong);
		font-size: 0.85em;
		font-weight: 600;
		margin-bottom: 14px;
	}

	.ways {
		margin-bottom: 72px;
	}
	.ways h2 {
		margin-bottom: 16px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
		gap: 12px;
	}
	.way {
		display: flex;
		flex-direction: column;
		gap: 6px;
		text-decoration: none;
		transition:
			border-color 0.15s,
			background 0.15s;
	}
	.way:hover {
		border-color: var(--line-strong);
		background: var(--surface-2);
	}
	.way strong {
		font-weight: 600;
		font-size: 1.05rem;
	}
	.way .muted {
		font-size: 0.93rem;
		line-height: 1.55;
	}
	.go {
		margin-top: auto;
		padding-top: 10px;
		font-family: var(--mono);
		font-size: 0.82rem;
		color: var(--muted);
	}
	.way:hover .go {
		color: var(--text);
	}

	.why {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
		gap: 12px;
	}
	.why p {
		margin: 0;
	}

	@media (max-width: 640px) {
		.hero {
			padding: 40px 0 32px;
		}
		.lead {
			font-size: 1.08rem;
		}
		.steps {
			margin: 56px 0;
			gap: 28px;
		}
		.ways {
			margin-bottom: 56px;
		}
	}
</style>
