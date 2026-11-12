<script lang="ts">
	// sub3.dev/dashboard: developers create products and plans on chain, change them, and see what they earn.
	// Everything shown is read from the contract; every change is a transaction from the developer's wallet.
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import type { Address, Hex } from 'viem';
	import ConnectWallet from '#lib/components/ConnectWallet.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import PlanEditor from '#lib/components/PlanEditor.svelte';
	import PhoneStatus from '#lib/components/PhoneStatus.svelte';
	import type { WalletLink } from '#lib/dapp/link.ts';
	import { send } from '#lib/dapp/pay.ts';
	import { liveChains, chainNumber, type ChainInfo } from '#lib/api.ts';
	import { API, LOCAL, ENVIRONMENT } from '#lib/config.ts';
	import { localWallet } from '#lib/dapp/local.ts';
	import { friendly } from '#lib/errors.ts';
	import {
		newPlan,
		draftKey,
		draftPlans,
		draftIssues,
		membershipDraft,
		type ProductDraft
	} from '#lib/product-form.ts';
	import {
		parseUsd,
		periodLabel,
		planIdOf,
		randomBytes32,
		shortAddress,
		usd
	} from '#lib/format.ts';
	import {
		createProductData,
		keyOf,
		loadPayments,
		loadProducts,
		planKey,
		promptFor,
		setPlanData,
		setProductData,
		PERIOD_CHOICES,
		type PaymentRow,
		type PlanOnChain,
		type ProductSummary
	} from '#lib/dashboard.ts';

	let editing: PlanOnChain | undefined = $state();
	let addingCredit = $state(false);

	let origin = $state('');
	let link: WalletLink | undefined = $state();
	let chains: ChainInfo[] = $state([]);
	let chainsLoading = $state(true);
	let chainsError = $state('');
	let products: ProductSummary[] = $state([]);
	let selected: ProductSummary | undefined = $state();
	let payments: PaymentRow[] = $state([]);
	let view: 'list' | 'new' | 'product' = $state('list');
	let busy = $state('');
	let error = $state('');
	let copied = $state('');

	// New product form
	let form = $state<ProductDraft>({
		name: '',
		payTo: '',
		plans: [{ ...newPlan(), name: 'Pro', price: '5.00' }],
		chains: []
	});
	let attempted = $state(false);
	let creationSalt: Hex | undefined = $state();
	let agentJson = $state('');
	let definitionCopied = $state(false);
	const issues = $derived(draftIssues(form, chains));
	const membershipMode = $derived(membershipDraft(form, chains));
	const recurringCount = $derived(form.plans.filter((p) => p.type === 'subscription').length);
	function addPlan() {
		const level = Math.min(
			4294967295,
			Math.max(
				0,
				...form.plans.filter((p) => p.type === 'subscription').map((p) => Number(p.tier) || 0)
			) + 1
		);
		form.plans.push(newPlan(level));
	}

	// The networks this deployment serves; the wallet can connect before they arrive.
	let chainsReady: Promise<ChainInfo[]> = Promise.resolve([]);

	onMount(() => {
		origin = location.origin;
		chainsReady = loadNetworks();
	});

	async function loadNetworks(): Promise<ChainInfo[]> {
		chainsLoading = true;
		chainsError = '';
		try {
			chains = await liveChains();
			form.chains = form.chains.filter((id) => chains.some((c) => c.chainId === id));
			if (!form.chains.length) form.chains = chains.map((c) => c.chainId);
			if (!chains.length)
				chainsError =
					'No payment network is available in this environment. A checkout contract must be configured before creating products.';
			return chains;
		} catch (e) {
			chains = [];
			form.chains = [];
			chainsError = `Could not load payment networks: ${e instanceof Error ? e.message : String(e)}`;
			return [];
		} finally {
			chainsLoading = false;
		}
	}

	async function retryNetworks() {
		chainsReady = loadNetworks();
		await chainsReady;
		if (me && chains.length) await refresh();
	}

	const me = $derived((link?.accounts[0] ?? '') as Address);

	$effect(() => {
		JSON.stringify(form);
		void me;
		agentJson = '';
		definitionCopied = false;
	});

	async function linked(l: WalletLink) {
		link = l;
		if (!form.payTo) form.payTo = l.accounts[0];
		form.chains = (await chainsReady).map((c) => c.chainId);
		await refresh();
	}

	async function useLocalWallet() {
		error = '';
		try {
			await linked(await localWallet());
		} catch (e) {
			error = friendly(e);
		}
	}

	function disconnect() {
		link = undefined;
		products = [];
		selected = undefined;
		view = 'list';
	}

	async function refresh() {
		if (!me) return;
		busy = 'Loading your products…';
		try {
			products = await loadProducts(me);
			if (selected) selected = products.find((p) => p.productId === selected!.productId);
		} catch (e) {
			error = (e as Error).message;
		} finally {
			busy = '';
		}
	}

	async function open(p: ProductSummary) {
		selected = p;
		view = 'product';
		payments = [];
		payments = await loadPayments(p).catch(() => []);
	}

	function chainOf(id: string): ChainInfo {
		return chains.find((c) => c.chainId === id)!;
	}

	/** Runs `step` on each chain in turn, reporting progress; stops at the first failure. */
	async function onEach(
		targets: ChainInfo[],
		label: string,
		step: (chain: ChainInfo) => Promise<unknown>
	) {
		error = '';
		let completed = true;
		try {
			for (const [i, chain] of targets.entries()) {
				busy =
					link?.kind === 'local'
						? `${label} on ${chain.name}…`
						: `${label} on ${chain.name} (${i + 1}/${targets.length}): confirm in your wallet…`;
				await step(chain);
			}
		} catch (e) {
			completed = false;
			error = friendly(e);
		} finally {
			busy = '';
		}
		await refresh();
		return completed;
	}

	async function exportDefinition() {
		attempted = true;
		if (issues.length) return;
		agentJson = JSON.stringify(
			{
				environment: ENVIRONMENT,
				api: API,
				chainId: chainNumber(form.chains[0]),
				creator: me,
				payout: form.payTo,
				salt: (creationSalt ??= randomBytes32()),
				name: form.name.trim(),
				mode: membershipMode ? 'membership' : 'independent',
				plans: form.plans.map((p) => ({
					key: draftKey(p),
					name: p.name.trim(),
					type: p.type,
					price: p.price.trim(),
					...(p.type === 'subscription'
						? { period: Number(p.period), level: Number(p.tier) }
						: p.type === 'credits'
							? { credits: p.credits }
							: {})
				}))
			},
			null,
			2
		);
		try {
			await navigator.clipboard.writeText(agentJson);
			definitionCopied = true;
		} catch {
			definitionCopied = false;
		}
	}

	async function create() {
		if (!link) return;
		error = '';
		attempted = true;
		if (chainsLoading) return void (error = 'Wait for payment networks to load.');
		if (chainsError) return void (error = chainsError);
		if (issues.length) return;
		const plans = draftPlans(form);
		const member = membershipMode;
		const salt = (creationSalt ??= randomBytes32());
		const data = createProductData(
			salt,
			form.payTo as Address,
			form.name.trim(),
			plans.map((p) => ({ ...p, price: p.price! })),
			member
		);
		const completed = await onEach(form.chains.map(chainOf), 'Creating the product', (chain) =>
			send(link!, chain, chain.contract!, data)
		);
		if (completed) {
			view = 'list';
			attempted = false;
			creationSalt = undefined;
			form = {
				name: '',
				payTo: me,
				plans: [{ ...newPlan(), name: 'Pro', price: '5.00' }],
				chains: [...form.chains]
			};
		}
	}

	async function enableOn(chain: ChainInfo) {
		if (!link || !selected) return;
		const source = selected.chains[0];
		const data = createProductData(
			source.salt,
			source.payTo,
			source.name,
			source.plans.map((p) => ({
				key: keyOf(p),
				name: p.name,
				price: p.price,
				period: p.period,
				credits: p.credits,
				tier: p.tier
			})),
			source.membership
		);
		if (source.plans.some((p) => p.credits > 0n) && !chain.creditPacks)
			return void (error = 'This network needs a credit-pack capable contract first.');
		await onEach([chain], 'Enabling the product', (c) => send(link!, c, c.contract!, data));
	}

	async function changePlan(
		planId: Hex,
		change: {
			name?: string;
			price?: bigint;
			period?: number;
			active?: boolean;
			credits?: bigint;
			tier?: number;
		}
	) {
		if (!link || !selected) return;
		const product = selected;
		const targets = product.chains.filter((cp) => cp.owner.toLowerCase() === me.toLowerCase());
		await onEach(
			targets.map((cp) => cp.chain),
			'Updating the plan',
			(chain) => {
				const plan = product.chains
					.find((cp) => cp.chain.chainId === chain.chainId)!
					.plans.find((p) => p.planId === planId)!;
				const data = setPlanData(product.productId, { ...plan, ...change });
				return send(link!, chain, chain.contract!, data);
			}
		);
	}

	function addCreditPack() {
		addingCredit = true;
		editing = {
			planId: planIdOf('credits'),
			name: 'Credits',
			price: 5_000_000n,
			period: 0,
			credits: 1000n,
			tier: 0,
			active: true,
			stats: { revenue: 0n, fees: 0n, payments: 0, subscribers: 0 }
		};
	}

	async function createCreditPack(change: {
		name: string;
		price: bigint;
		period: number;
		credits: bigint;
	}) {
		if (!link || !selected) return;
		const product = selected;
		const planId = planIdOf(planKey(change.name));
		if (product.chains.some((cp) => cp.plans.some((p) => p.planId === planId)))
			return void (error = 'That plan key already exists. Choose another name.');
		const targets = product.chains.filter((cp) => cp.owner.toLowerCase() === me.toLowerCase());
		if (!targets.length || targets.some((cp) => !cp.chain.creditPacks))
			return void (error =
				'Credit packs require a new contract deployment on each network you own.');
		await onEach(
			targets.map((cp) => cp.chain),
			'Creating the credit pack',
			(chain) =>
				send(
					link!,
					chain,
					chain.contract!,
					setPlanData(product.productId, { ...change, planId, active: true })
				)
		);
	}

	async function changePayee(payTo: string) {
		if (!link || !selected || !/^0x[0-9a-fA-F]{40}$/.test(payTo))
			return void (error = 'Enter an address.');
		const product = selected;
		await onEach(
			product.chains
				.filter((cp) => cp.owner.toLowerCase() === me.toLowerCase())
				.map((cp) => cp.chain),
			'Changing the payout address',
			(chain) =>
				send(
					link!,
					chain,
					chain.contract!,
					setProductData(product.productId, payTo as Address, product.name)
				)
		);
	}

	async function copy(text: string, what: string) {
		await navigator.clipboard.writeText(text);
		copied = what;
		setTimeout(() => (copied = ''), 1500);
	}

	function describePlan(p: { price: bigint; period: number; credits: bigint }): string {
		return p.credits > 0n
			? `$${usd(p.price)} / ${p.credits} credits (repeatable pack)`
			: `$${usd(p.price)} ${periodLabel(p.period)}`;
	}

	const missingChains = $derived(
		selected
			? chains.filter((c) => !selected!.chains.some((cp) => cp.chain.chainId === c.chainId))
			: []
	);
	const canEnable = $derived(
		!!selected && selected.chains[0]?.creator.toLowerCase() === me.toLowerCase()
	);
	let newPayee = $state('');
</script>

<svelte:head><title>Dashboard · sub3</title></svelte:head>

<main class="page stack">
	<header class="top">
		<a href={resolve('/')} class="home" aria-label="sub3 home"><Logo size={24} /></a>
		{#if link}
			<div class="row account">
				{#if link.kind === 'local'}<span class="pill">Local test wallet</span>{/if}
				<span class="pill mono">{shortAddress(me)}</span>
				{#if LOCAL && import.meta.env.DEV && link.kind !== 'local'}<button
						class="ghost small"
						onclick={useLocalWallet}
						disabled={!!busy}>Use local test wallet</button
					>{/if}
				<button class="ghost small" onclick={disconnect}>Disconnect</button>
			</div>
		{/if}
	</header>

	{#if chainsLoading}
		<p class="notice" role="status">Loading payment networks…</p>
	{:else if chainsError}
		<div class="card stack" role="alert">
			<p class="error">{chainsError}</p>
			<p class="small muted">API: {API}</p>
			<button onclick={retryNetworks}>Retry networks</button>
		</div>
	{/if}

	{#if !link}
		<div class="connect">
			<h1>Dashboard</h1>
			<p class="muted">
				Connect the wallet that owns your products, or the one to create them with.
			</p>
			<div class="card raised">
				{#if origin}<ConnectWallet {origin} purpose="manage your products" onlinked={linked} />{/if}
			</div>
		</div>
	{:else if view === 'list'}
		<div class="row between">
			<h2>Products</h2>
			<button class="primary" onclick={() => (view = 'new')}>New product</button>
		</div>
		{#if products.length === 0 && busy}
			<div class="grid">
				{#each [0, 1, 2] as i (i)}<div
						class="skeleton"
						style="height:118px;border-radius:14px"
					></div>{/each}
			</div>
		{:else if products.length === 0}
			<div class="card empty">
				<h3>No products yet</h3>
				<p class="muted">
					Create one to start getting paid: a name, a price, and the networks you want.
				</p>
				<button class="primary" onclick={() => (view = 'new')}>Create your first product</button>
			</div>
		{/if}
		<div class="grid">
			{#each products as p (p.productId)}
				<button class="card product" onclick={() => open(p)}>
					<strong>{p.name || 'Untitled'}</strong>
					<div class="row small">
						{#each p.chains as cp (cp.chain.chainId)}<span class="pill">{cp.chain.name}</span
							>{/each}
					</div>
					<div class="row small muted">
						<span>${usd(p.totals.revenue - p.totals.fees)} earned</span>
						<span>{p.totals.payments} payments</span>
						<span>{p.totals.subscribers} subscribers</span>
					</div>
				</button>
			{/each}
		</div>
	{:else if view === 'new'}
		<div class="creation-heading">
			<div>
				<h2>New product</h2>
				<p class="muted">Set up what you sell and where payments go.</p>
			</div>
			<a
				class="small"
				href={resolve('/examples/[...file]', { file: 'create-product.md' })}
				target="_blank"
				rel="noreferrer">Create with an agent ↗</a
			>
		</div>
		<div class="create-layout">
			<div class="creation-main stack">
				<section class="card stack" aria-labelledby="product-details-title">
					<h3 id="product-details-title">Product details</h3>
					<div>
						<label for="name">Product name</label><input
							id="name"
							bind:value={form.name}
							placeholder="My App"
							maxlength="64"
						/>
					</div>
					<div>
						<label for="payto">Payout address</label><input
							id="payto"
							class="mono"
							bind:value={form.payTo}
						/>
						<p class="small muted">
							Your connected wallet is filled in. Payments go here after the sub3 fee.
						</p>
					</div>
				</section>
				<section class="card stack" aria-labelledby="plans-title">
					<div>
						<h3 id="plans-title">Plans & credit packs</h3>
						<p class="small muted">
							Subscriptions unlock access for a period. Credit packs add usage credits.
						</p>
					</div>
					{#each form.plans as plan, i (i)}
						<div class="plan-row">
							<div class="row between plan-heading">
								<strong>{plan.name || `Plan ${i + 1}`}</strong>{#if form.plans.length > 1}<button
										class="remove-plan"
										onclick={() => form.plans.splice(i, 1)}
										aria-label="Remove plan">Remove</button
									>{/if}
							</div>
							<div class="plan-fields">
								<div>
									<label for={`plan-name-${i}`}>Plan name</label><input
										id={`plan-name-${i}`}
										bind:value={plan.name}
										placeholder="e.g. Basic or Pro"
										maxlength="64"
									/>
								</div>
								<div>
									<label for={`plan-price-${i}`}>Price (USDC)</label><input
										id={`plan-price-${i}`}
										aria-label="Price (USDC)"
										bind:value={plan.price}
										inputmode="decimal"
										placeholder="5.00"
									/>
								</div>
								<div>
									<label for={`plan-type-${i}`}>Plan type</label><select
										id={`plan-type-${i}`}
										bind:value={plan.type}
										><option value="subscription">Subscription</option><option value="credits"
											>Credit pack</option
										><option value="lifetime">Lifetime access</option></select
									>
								</div>
								{#if plan.type === 'subscription'}
									<div>
										<label for={`plan-period-${i}`}>Billing period</label><select
											id={`plan-period-${i}`}
											aria-label="Billing period"
											bind:value={plan.period}
											>{#each PERIOD_CHOICES.filter(([s]) => s > 0) as [seconds, label] (seconds)}<option
													value={seconds}>{label}</option
												>{/each}</select
										>
									</div>
									{#if membershipMode}<div class="tier-field">
											<label for={`plan-tier-${i}`}>Upgrade level</label>
											<div class="tier-control">
												<input
													id={`plan-tier-${i}`}
													aria-label="Upgrade level"
													type="number"
													min="1"
													max="4294967295"
													bind:value={plan.tier}
													aria-describedby={`plan-tier-help-${i}`}
												/>
												<p id={`plan-tier-help-${i}`} class="small muted">
													Higher levels can be upgraded to immediately. For example: Basic = 1, Pro
													= 2. Your app defines subscription allowances.
												</p>
											</div>
										</div>{/if}
								{:else if plan.type === 'credits'}
									<div class="credits-field">
										<label for={`plan-credits-${i}`}>Credits per pack</label><input
											id={`plan-credits-${i}`}
											bind:value={plan.credits}
											inputmode="numeric"
											placeholder="1000"
										/>
										<p class="small muted">
											Each purchase adds this many credits. Your app manages balances and spending.
										</p>
									</div>
								{:else}<p class="lifetime-note small muted">
										One payment for permanent access. Recurring memberships belong in a separate
										product.
									</p>{/if}
							</div>
							<details class="developer-settings">
								<summary>Developer settings</summary><label for={`plan-key-${i}`}>Plan key</label
								><input
									id={`plan-key-${i}`}
									bind:value={plan.key}
									placeholder={planKey(plan.name)}
									maxlength="64"
								/>
								<p class="small muted">
									Key in links and code: <code>{draftKey(plan)}</code>. Custom keys must be unique.
								</p>
							</details>
						</div>
					{/each}
					<button class="add-plan" onclick={addPlan} disabled={form.plans.length >= 32}
						>+ Add a plan</button
					>
				</section>
				<section class="card stack" aria-labelledby="network-title">
					<h3 id="network-title">Network</h3>
					{#each chains as c (c.chainId)}<label class="check"
							><input type="checkbox" value={c.chainId} bind:group={form.chains} />{c.name} · {c.symbol}</label
						>{/each}
					<p class="small muted">
						{#if LOCAL}Local development uses test funds on your computer. It is separate from Arc
							Testnet and mainnet.{:else}This environment uses its Arc network. Sandbox purchases
							stay separate from production.{/if}
					</p>
				</section>
			</div>
			<aside class="card creation-review stack" aria-label="Product preview">
				<div>
					<p class="eyebrow">PREVIEW</p>
					<h3>{form.name.trim() || 'Your product'}</h3>
				</div>
				{#each form.plans as plan, i (i)}<div class="preview-plan">
						<strong>{plan.name.trim() || `Plan ${i + 1}`}</strong><span
							>{parseUsd(plan.price) === null ? 'Set a price' : `$${plan.price}`}{plan.type ===
							'subscription'
								? ` / ${plan.period / 86400} days`
								: plan.type === 'credits'
									? ` · ${plan.credits || '0'} credits`
									: ' · lifetime'}</span
						>{#if membershipMode && plan.type === 'subscription'}<span class="small muted"
								>Upgrade level {plan.tier || '—'}</span
							>{/if}
					</div>{/each}
				{#if membershipMode && recurringCount > 1}<p class="small muted">
						Higher level = immediate upgrade. Same level = change after expiry. Price does not
						determine level.
					</p>{/if}
				<p class="small muted">
					Creating a product costs only the network fee. sub3 charges 1% + $0.05 when a customer
					pays.
				</p>
				{#if attempted && issues.length}<ul class="form-issues" role="alert">
						{#each issues as issue (issue)}<li>{issue}</li>{/each}
					</ul>{/if}
				{#if error}<p class="error" role="alert">{error}</p>{/if}
				<details class="agent-export">
					<summary>Create directly with an agent</summary>
					<p class="small muted">
						Copy this configuration and follow the direct contract guide. The same product ID is
						used.
					</p>
					<a
						class="small"
						href={resolve('/examples/[...file]', { file: 'create-product.md' })}
						target="_blank"
						rel="noreferrer">Open contract guide ↗</a
					><button onclick={exportDefinition} disabled={!!busy}
						>{definitionCopied ? 'JSON copied' : 'Copy JSON configuration'}</button
					>{#if agentJson}<textarea
							aria-label="Agent product configuration"
							readonly
							rows="7"
							value={agentJson}
							onfocus={(e) => e.currentTarget.select()}></textarea>{/if}
				</details>
				<button
					class="primary"
					onclick={create}
					disabled={!!busy || chainsLoading || !chains.length}
					>{busy.startsWith('Creating') ? 'Creating…' : 'Create product'}</button
				><button
					class="ghost"
					onclick={() => {
						view = 'list';
						attempted = false;
						error = '';
					}}
					disabled={!!busy}>Cancel</button
				>
			</aside>
		</div>
	{:else if selected}
		<button onclick={() => (view = 'list')}>← Products</button>
		<div class="card stack">
			<h2>{selected.name || 'Untitled'}</h2>
			<div class="small">
				<span class="muted">Product id</span>
				<code class="break">{selected.productId}</code>
				<button class="linklike" onclick={() => copy(selected!.productId, 'id')}
					>{copied === 'id' ? 'copied' : 'copy'}</button
				>
			</div>
			<div class="row stats">
				<div>
					<div class="big">${usd(selected.totals.revenue - selected.totals.fees)}</div>
					<div class="muted small">earned</div>
				</div>
				<div>
					<div class="big">${usd(selected.totals.revenue)}</div>
					<div class="muted small">paid by users</div>
				</div>
				<div>
					<div class="big">{selected.totals.payments}</div>
					<div class="muted small">payments</div>
				</div>
				<div>
					<div class="big">{selected.totals.subscribers}</div>
					<div class="muted small">subscribers</div>
				</div>
			</div>
		</div>

		<div class="card stack">
			<h3>Give this to your agent</h3>
			<pre class="prompt">{promptFor(selected, describePlan)}</pre>
			<button onclick={() => copy(promptFor(selected!, describePlan), 'prompt')}
				>{copied === 'prompt' ? 'Copied' : 'Copy prompt'}</button
			>
		</div>

		<div class="card stack">
			<h3>Plans</h3>
			<button
				onclick={addCreditPack}
				disabled={!!busy || selected.chains.some((cp) => !cp.chain.creditPacks)}
				>Add credit pack</button
			>
			<div class="table-wrap">
				<table>
					<thead
						><tr
							><th>Plan</th><th>Key</th><th>Price</th><th>Payments</th><th>On sale</th><th></th></tr
						></thead
					>
					<tbody>
						{#each selected.chains[0].plans as plan (plan.planId)}
							<tr>
								<td>{plan.name}</td>
								<td><code>{keyOf(plan)}</code></td>
								<td>{describePlan(plan)}</td>
								<td
									>{selected.chains.reduce(
										(n, cp) =>
											n + (cp.plans.find((p) => p.planId === plan.planId)?.stats.payments ?? 0),
										0
									)}</td
								>
								<td>{plan.active ? 'yes' : 'no'}</td>
								<td class="row">
									<button
										onclick={() => {
											addingCredit = false;
											editing = plan;
										}}
										disabled={!!busy}>Edit</button
									>
									<button
										onclick={() => changePlan(plan.planId, { active: !plan.active })}
										disabled={!!busy}>{plan.active ? 'Stop selling' : 'Sell'}</button
									>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<p class="small muted">Changes apply on every network where you own the product.</p>
		</div>

		<div class="card stack">
			<h3>Network</h3>
			{#each selected.chains as cp (cp.chain.chainId)}
				<div class="row between small">
					<span
						><strong>{cp.chain.name}</strong> · pays {shortAddress(cp.payTo)} · owner {shortAddress(
							cp.owner
						)}</span
					>
					<span class="muted"
						>${usd(cp.stats.revenue - cp.stats.fees)} · {cp.stats.payments} payments</span
					>
				</div>
			{/each}
			{#if missingChains.length}
				<div class="row">
					{#each missingChains as c (c.chainId)}
						<button onclick={() => enableOn(c)} disabled={!!busy || !canEnable}
							>Enable on {c.name}</button
						>
					{/each}
				</div>
				{#if !canEnable}<p class="small muted">
						Only the wallet that created the product can enable it on more networks.
					</p>{/if}
			{/if}
			<div class="row">
				<input class="mono grow" bind:value={newPayee} placeholder="New payout address 0x…" />
				<button onclick={() => changePayee(newPayee)} disabled={!!busy}
					>Change payout address</button
				>
			</div>
		</div>

		<div class="card stack">
			<h3>Latest payments</h3>
			{#if payments.length === 0}<p class="muted">None yet.</p>{/if}
			<div class="table-wrap">
				<table class="small">
					<thead
						><tr
							><th>When</th><th>Network</th><th>Plan</th><th>For</th><th>Paid</th><th>You got</th
							></tr
						></thead
					>
					<tbody>
						{#each payments as pay, i (i)}
							<tr>
								<td>{new Date(pay.paidAt * 1000).toLocaleString()}</td>
								<td>{pay.chain.name}</td>
								<td
									>{selected.chains[0].plans.find((p) => p.planId === pay.planId)?.name ?? '—'} ×{pay.periods}</td
								>
								<td class="mono">{shortAddress(pay.beneficiary)}</td>
								<td>${usd(pay.amount)}</td>
								<td>${usd(pay.amount - pay.fee)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	{/if}

	{#if editing && selected}
		<PlanEditor
			plan={editing}
			creating={addingCredit}
			networks={selected.chains
				.filter((cp) => cp.owner.toLowerCase() === me.toLowerCase())
				.map((cp) => cp.chain.name)}
			onclose={() => (editing = undefined)}
			onsave={(change) => {
				const planId = editing!.planId;
				editing = undefined;
				if (addingCredit) createCreditPack(change);
				else changePlan(planId, change);
			}}
		/>
	{/if}

	{#if origin}<PhoneStatus {link} {origin} onrelink={(l) => (link = l)} />{/if}

	{#if busy}<p class="notice">{busy}</p>{/if}
	{#if error && view !== 'new'}<p class="error">{error}</p>{/if}
</main>

<style>
	.between {
		justify-content: space-between;
	}
	.home {
		color: var(--text);
		display: inline-flex;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 72px;
	}
	.account {
		gap: 6px;
	}
	.connect {
		max-width: 460px;
		margin: 48px auto;
	}
	.connect h1 {
		font-size: 2rem;
	}
	.empty {
		text-align: center;
		padding: 40px 24px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
		gap: 12px;
	}
	.product {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 8px;
		text-align: left;
		background: var(--surface);
	}
	.creation-heading {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
	}
	.creation-heading p {
		margin: 4px 0 0;
	}
	.create-layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 280px;
		gap: 20px;
		align-items: start;
	}
	.creation-main {
		min-width: 0;
	}
	.creation-main h3,
	.creation-review h3 {
		margin: 0;
	}
	.plan-row {
		border: 1px solid var(--line);
		border-radius: 12px;
		padding: 16px;
		background: var(--surface);
	}
	.plan-heading strong {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.plan-heading {
		margin-bottom: 12px;
		min-height: 28px;
	}
	.remove-plan {
		width: auto;
		height: auto;
		min-height: 28px;
		padding: 2px 6px;
		border: 0;
		background: none;
		color: var(--muted);
		font-size: 0.8rem;
	}
	.plan-fields {
		display: grid;
		grid-template-columns: minmax(0, 1.2fr) repeat(2, minmax(0, 1fr));
		gap: 14px 12px;
	}
	.plan-fields > div {
		min-width: 0;
	}
	.plan-fields label {
		font-size: 0.8rem;
	}
	.tier-field {
		grid-column: span 2;
	}
	.tier-control {
		display: grid;
		grid-template-columns: 76px minmax(0, 1fr);
		gap: 10px;
		align-items: start;
	}
	.tier-control p {
		margin: 0;
		line-height: 1.5;
		font-size: 0.75rem;
	}
	.credits-field {
		grid-column: 1 / -1;
		max-width: 320px;
	}
	.credits-field p {
		margin: 6px 0 0;
	}
	.lifetime-note {
		grid-column: 1 / -1;
		margin: 0;
	}
	.developer-settings {
		margin-top: 14px;
		border-top: 1px solid var(--line);
		padding-top: 10px;
		font-size: 0.8rem;
		color: var(--muted);
	}
	.developer-settings summary {
		cursor: pointer;
	}
	.developer-settings label {
		margin-top: 10px;
	}
	.developer-settings p {
		margin: 6px 0 0;
	}
	.add-plan {
		width: 100%;
		border-style: dashed;
	}
	.creation-review {
		overflow-wrap: anywhere;
		position: sticky;
		top: 20px;
	}
	.eyebrow {
		color: var(--muted);
		font-size: 0.7rem;
		letter-spacing: 0.08em;
		margin: 0 0 6px;
	}
	.preview-plan {
		display: grid;
		gap: 4px;
		padding-bottom: 12px;
		border-bottom: 1px solid var(--line);
		font-size: 0.9rem;
		overflow-wrap: anywhere;
	}
	.agent-export {
		font-size: 0.8rem;
	}
	.agent-export summary {
		cursor: pointer;
	}
	.agent-export p {
		margin-top: 10px;
	}
	.agent-export button,
	.agent-export textarea {
		width: 100%;
		margin-top: 10px;
	}
	.agent-export textarea {
		font-size: 0.7rem;
	}
	.creation-review > button {
		width: 100%;
	}
	.creation-review > p {
		margin-bottom: 0;
	}
	.form-issues {
		color: var(--bad);
		padding-left: 18px;
		font-size: 0.8rem;
		line-height: 1.6;
	}
	@media (max-width: 900px) {
		.create-layout {
			grid-template-columns: minmax(0, 1fr);
		}
		.creation-review {
			overflow-wrap: anywhere;
			position: static;
		}
	}
	@media (max-width: 560px) {
		.plan-fields {
			grid-template-columns: minmax(0, 1fr);
		}
		.tier-field {
			grid-column: auto;
		}
		.creation-heading {
			align-items: flex-start;
			flex-direction: column;
		}
	}

	.check {
		display: flex;
		gap: 8px;
		align-items: center;
		color: var(--text);
		font-size: 1em;
	}
	.check input {
		width: auto;
	}
	.stats > div {
		flex: 1 1 120px;
	}
	.big {
		font-size: 1.5em;
		font-weight: 700;
	}
	.prompt {
		white-space: pre-wrap;
		background: var(--surface-2);
		padding: 12px;
		border-radius: 8px;
		font-family: var(--mono);
		font-size: 0.85em;
		margin: 0;
	}
	.break {
		word-break: break-all;
	}
	.grow {
		flex: 1;
	}
	.linklike {
		background: none;
		border: none;
		padding: 0 4px;
		color: var(--accent);
		text-decoration: underline;
		font-size: inherit;
	}
</style>
