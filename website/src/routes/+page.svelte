<script lang="ts">
	import { resolve } from '$app/paths';
	import SiteHeader from '#lib/components/SiteHeader.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import { SITE } from '#lib/config.ts';
</script>

<svelte:head>
	<title>sub3 · Get paid in USDC for what you build</title>
	<meta
		name="description"
		content="Wallet sign-in and subscriptions for anything you build. One prompt to your coding agent; payments land in your wallet."
	/>
</svelte:head>

<main class="page">
	<SiteHeader />

	<section class="hero">
		<h1>Get paid for what you build.</h1>
		<p class="lead">
			Wallet sign-in and subscriptions in USDC. Paste one prompt into your coding agent; payments
			land straight in your wallet.
		</p>
		<div class="row">
			<a class="button primary large" href={resolve('/dashboard')}>Create a product</a>
			<a class="button large" href={resolve('/llms.txt')}>Read llms.txt</a>
		</div>
	</section>

	<section class="prompt card raised" aria-label="The prompt you give your agent">
		<div class="bar"><span></span><span></span><span></span><em>prompt for your agent</em></div>
		<pre><span class="k">Add sub3 wallet login and paid subscriptions to this project.</span>
Read and follow {SITE}/llms.txt.
Product: <span class="v">0x840e…8c04</span>
Plans: <span class="v">pro ($5.00 every month)</span></pre>
	</section>

	<section class="grid three">
		<div>
			<span class="num">1</span>
			<h3>Create a product</h3>
			<p class="muted">
				Name it and set your plans on Arc. It lives on chain, owned by your wallet.
			</p>
		</div>
		<div>
			<span class="num">2</span>
			<h3>Paste the prompt</h3>
			<p class="muted">
				Your agent adds sign-in, checkout and the paywall. Any language, any framework.
			</p>
		</div>
		<div>
			<span class="num">3</span>
			<h3>Get paid</h3>
			<p class="muted">
				Users scan a QR code with their wallet and pay. The money is yours in the same transaction.
			</p>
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
				Per payment, nothing else. USDC on Arc Mainnet for production; Arc Testnet for sandbox
				testing.
			</p>
		</div>
	</section>

	<footer class="row between small muted">
		<Logo size={16} />
		<span
			><a href={resolve('/llms.txt')}>llms.txt</a> ·
			<a href={resolve('/connect')}>Connect a phone</a></span
		>
	</footer>
</main>

<style>
	.hero {
		padding: 72px 0 48px;
		max-width: 720px;
	}
	.lead {
		font-size: 1.2rem;
		line-height: 1.55;
		color: var(--muted);
		margin: 18px 0 32px;
		max-width: 580px;
	}
	.prompt {
		padding: 0;
		overflow: hidden;
		max-width: 760px;
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 12px 16px;
		border-bottom: 1px solid var(--line);
	}
	.bar span {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--line-strong);
	}
	.bar em {
		margin-left: 8px;
		font-style: normal;
		font-size: 0.8em;
		color: var(--faint);
	}
	pre {
		margin: 0;
		padding: 18px 20px 20px;
		white-space: pre-wrap;
		line-height: 1.75;
		color: var(--muted);
	}
	.k {
		color: var(--text);
	}
	.v {
		color: var(--accent);
	}
	.grid.three {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
		gap: 32px;
		margin: 80px 0 64px;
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
	.why {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
		gap: 12px;
	}
	.why p {
		margin: 0;
	}
	footer {
		margin-top: 80px;
		padding-top: 24px;
		border-top: 1px solid var(--line);
		color: var(--muted);
	}
	footer a {
		color: var(--muted);
	}
</style>
