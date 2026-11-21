<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import CopyButton from '#lib/ui/CopyButton.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import SandboxBadge from '#lib/ui/SandboxBadge.svelte';
	import NoticeLine from '#lib/ui/NoticeLine.svelte';
	import Rich from '#lib/ui/Rich.svelte';
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import { account } from '#lib/account/session.svelte.ts';
	import type { Usage } from '#lib/account/types.ts';

	onMount(() => {
		account.start();
		void account.loadConfig().then(() => {
			if (account.signedIn || account.config?.billing === 'off')
				void account.refresh({ fresh: true });
		});
	});

	const t = $derived(i18n.t);
	const config = $derived(account.config);
	const a = $derived(account.account);
	const unavailable = $derived(
		!!account.configError || (config !== null && config.billing !== 'off' && !config.sub3)
	);
	const price = (p: string | number) => (String(p).startsWith('$') ? String(p) : `$${p}`);
	const pct = (u: Usage) => (u.limit > 0 ? Math.min(100, Math.round((u.used / u.limit) * 100)) : 0);
	/** Signed out (billing on): the sign-in button and one line; the rest comes after sign-in. */
	const out = $derived(!!config && !unavailable && config.billing !== 'off' && !account.signedIn);
</script>

<svelte:head>
	<title>{t.account.metaTitle}</title>
</svelte:head>

<main id="main" class="container account">
	<header class="head">
		<div class="title">
			<h1>{t.account.title}</h1>
			{#if config?.billing === 'sandbox'}<SandboxBadge />{/if}
		</div>
		{#if !out}<p class="lede">{t.account.lede}</p>{/if}
	</header>

	<div class="grid" class:out>
		<section class="card main" aria-labelledby="who">
			{#if !config && !account.configError}
				<h2 id="who" class="sr-only">{t.account.yours}</h2>
				<div class="lines" aria-hidden="true">
					<span class="skeleton" style:width="50%"></span><span class="skeleton" style:width="70%"
					></span>
				</div>
			{:else if unavailable}
				<h2 id="who">{t.account.unavailableTitle}</h2>
				<p class="muted">
					{t.account.unavailable} <a href={resolve('/inspect')}>{t.account.inspectLink}</a>
				</p>
			{:else if config?.billing === 'off'}
				<h2 id="who">{t.account.offTitle}</h2>
				<p class="muted">
					{t.account.off}{#if a}
						<code>{a.address}</code>{/if}
				</p>
			{:else if !account.signedIn}
				<h2 id="who" class="sr-only">{t.account.signInTitle}</h2>
				<div class="row">
					<button
						type="button"
						class="btn primary large"
						title={t.account.signInText}
						onclick={() => account.signIn()}
					>
						<Icon name="user" />{t.account.signIn}
					</button>
				</div>
				<p class="muted">{t.account.freeNote}</p>
			{:else}
				<h2 id="who">{t.account.signedIn}</h2>
				<p class="address">
					{#if account.address}
						<code>{account.address}</code>
						<CopyButton value={account.address} what={t.common.address} />
					{:else}
						<span class="muted">{t.account.confirming}</span>
					{/if}
				</p>
				<p class="muted small">{t.account.validUntil(account.session?.expiresAt ?? 0)}</p>
				<div class="row">
					<button type="button" class="btn small" onclick={() => account.refresh({ fresh: true })}
						>{t.account.refresh}</button
					>
					<button type="button" class="btn small quiet" onclick={() => account.signOut()}
						>{t.account.signOut}</button
					>
				</div>
			{/if}
			{#if account.notice}<NoticeLine notice={account.notice} />{/if}
			{#if account.accountError}<p class="notice" lang="en">{account.accountError}</p>{/if}
		</section>

		{#if a && (account.signedIn || config?.billing === 'off')}
			<section class="card" aria-labelledby="plan">
				<h2 id="plan">{t.account.plan}</h2>
				{#if a.membership}
					<p>
						<strong class="tier">{a.membership.tier}</strong>
						·
						{a.membership.active
							? t.account.activeUntil(a.membership.end)
							: t.account.ended(a.membership.end)}
					</p>
				{:else}
					<p class="muted">{t.account.noPlan}</p>
				{/if}
				{#if a.allowance}
					<dl class="usage">
						{#each [[t.account.explanations, a.allowance.explain], [t.account.inspections, a.allowance.inspect]] as const as [label, u] (label)}
							<div>
								<dt>{label}</dt>
								<dd>
									<span class="num">{t.account.usage(u.used, u.limit)}</span>
									<span class="meter" aria-hidden="true"><span style:width="{pct(u)}%"></span></span
									>
								</dd>
							</div>
						{/each}
					</dl>
				{/if}
				<p class="credits"><span class="num big">{a.credits}</span> {t.account.credits}</p>
				{#if config}
					<p class="muted small">
						{t.account.prices(
							config.prices.explain,
							config.prices.inspect,
							config.prices.inspectExplain
						)}
					</p>
				{/if}
				{#if a.pending}<p class="notice">{t.account.pending}</p>{/if}
			</section>

			{#if a.purchase.subscribe.length + a.purchase.packs.length > 0}
				<section class="card wide" aria-labelledby="buy">
					<div class="buy-head">
						<h2 id="buy">{t.account.buyTitle}</h2>
						{#if config?.billing === 'sandbox'}<SandboxBadge />{/if}
					</div>
					<p class="muted small">{t.account.buyText(config?.billing === 'sandbox')}</p>
					<ul class="offers">
						{#each a.purchase.subscribe as plan (plan.url)}
							<li>
								<div>
									<p class="eyebrow">{t.account.planEyebrow}</p>
									<h3>{plan.title}</h3>
									<p class="price">
										{price(plan.price)} <span class="muted">{t.account.perMonth}</span>
									</p>
								</div>
								<button type="button" class="btn primary" onclick={() => account.checkout(plan.url)}
									>{a.membership?.active && a.membership.tier === plan.item
										? t.account.renew
										: t.account.subscribe}</button
								>
							</li>
						{/each}
						{#each a.purchase.packs as pack (pack.url)}
							<li>
								<div>
									<p class="eyebrow">{t.account.packEyebrow}</p>
									<h3>{pack.title}</h3>
									<p class="price">
										{price(pack.price)}
										{#if !String(pack.title).includes(String(pack.credits))}<span class="muted"
												>{t.account.packCredits(String(pack.credits))}</span
											>{/if}
									</p>
								</div>
								<button type="button" class="btn" onclick={() => account.checkout(pack.url)}
									>{t.account.buy}</button
								>
							</li>
						{/each}
					</ul>
				</section>
			{/if}
		{/if}

		{#if !out}<section class="card wide free" aria-labelledby="free">
				<h2 id="free">{t.account.freeTitle}</h2>
				<ul>
					{#each t.account.free as line (line)}<li><Rich text={line} /></li>{/each}
					<li><a href={resolve('/docs')}>{t.account.docsLink}</a></li>
				</ul>
			</section>{/if}
	</div>
</main>

<style>
	.account {
		padding-top: var(--space-6);
		padding-bottom: var(--space-8);
		max-width: 64rem;
	}
	.head {
		display: grid;
		gap: var(--space-3);
		margin-bottom: var(--space-6);
	}
	.title {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-3);
	}
	h1 {
		font-size: var(--text-2xl);
		font-weight: 700;
		letter-spacing: -0.025em;
	}
	.lede {
		max-width: var(--measure);
		color: var(--ink-2);
		font-size: var(--text-md);
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--space-4);
	}
	.card {
		display: grid;
		gap: var(--space-3);
		align-content: start;
		padding: var(--space-5);
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--surface);
	}
	.wide {
		grid-column: 1 / -1;
	}
	/* Signed out: the button and its one line, nothing beside them. */
	.out {
		grid-template-columns: minmax(0, 28rem);
	}
	.out .card {
		padding: 0;
		border: 0;
		background: none;
	}
	h2 {
		font-size: var(--text-lg);
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
		margin-top: var(--space-2);
	}
	.address {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		overflow-wrap: anywhere;
	}
	.small {
		font-size: var(--text-sm);
	}
	.notice {
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius);
		background: var(--surface-2);
		font-size: var(--text-sm);
		color: var(--ink-2);
	}
	.tier {
		text-transform: capitalize;
	}
	.usage {
		display: grid;
		gap: var(--space-3);
		margin: 0;
	}
	.usage dt {
		font-size: var(--text-sm);
		color: var(--ink-3);
	}
	.usage dd {
		margin: 0.2rem 0 0;
		display: grid;
		gap: 0.3rem;
	}
	.meter {
		display: block;
		height: 6px;
		border-radius: 999px;
		background: var(--surface-3);
		overflow: hidden;
	}
	.meter span {
		display: block;
		height: 100%;
		background: var(--accent);
	}
	.num {
		font-variant-numeric: tabular-nums;
		font-weight: 600;
	}
	.big {
		font-size: var(--text-2xl);
		letter-spacing: -0.02em;
	}
	.credits {
		display: flex;
		align-items: baseline;
		gap: 0.4rem;
		color: var(--ink-2);
	}
	.buy-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
	}
	.offers {
		list-style: none;
		margin: var(--space-2) 0 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
		gap: var(--space-3);
	}
	.offers li {
		display: grid;
		gap: var(--space-4);
		align-content: space-between;
		padding: var(--space-4);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--bg);
	}
	.offers h3 {
		font-size: var(--text-md);
		margin: 0.2rem 0;
	}
	.price {
		font-weight: 650;
		font-size: var(--text-lg);
	}
	.offers .btn {
		justify-self: start;
	}
	.free ul {
		margin: 0;
		padding-left: 1.1rem;
		display: grid;
		gap: var(--space-2);
		color: var(--ink-2);
	}
	.lines {
		display: grid;
		gap: 0.55rem;
	}
	@media (max-width: 48rem) {
		.grid {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
