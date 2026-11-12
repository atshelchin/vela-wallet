<script lang="ts">
	// sub3.dev/login: signs the user in to the site that opened it, with their wallet, and hands back a session token.
	import { onMount } from 'svelte';
	import ConnectWallet from '#lib/components/ConnectWallet.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import PhoneStatus from '#lib/components/PhoneStatus.svelte';
	import { siteContext, type SiteContext } from '#lib/dapp/site.ts';
	import type { WalletLink } from '#lib/dapp/link.ts';
	import { authNonce, authVerify, chains } from '#lib/api.ts';
	import { ensureChain } from '#lib/dapp/pay.ts';
	import { signInMessage, messageHex } from '#lib/siwe.ts';
	import { shortAddress } from '#lib/format.ts';
	import { friendly } from '#lib/errors.ts';

	let site: SiteContext | undefined = $state();
	let error = $state('');
	let step: 'connect' | 'signing' | 'done' = $state('connect');
	let address = $state('');
	let current: WalletLink | undefined = $state();

	onMount(async () => {
		try {
			site = await siteContext();
		} catch (e) {
			error = friendly(e);
		}
	});

	async function linked(link: WalletLink) {
		if (!site) return;
		step = 'signing';
		error = '';
		current = link;
		try {
			address = link.accounts[0];
			const network = (await chains())[0];
			if (!network) throw new Error('This environment has no sign-in network configured.');
			await ensureChain(link, network);
			const { nonce, issuedAt, domain, uri } = await authNonce();
			const chainId = Number(link.chain.split(':')[1]);
			const message = signInMessage(
				{ domain, uri },
				address,
				site.origin,
				chainId,
				nonce,
				issuedAt
			);
			const signature = (await link.request('personal_sign', [
				messageHex(message),
				address
			])) as string;
			const session = await authVerify(message, signature);
			step = 'done';
			const result = {
				address: session.address,
				token: session.token,
				expiresAt: session.expiresAt,
				siwe: { message, signature }
			};
			setTimeout(() => site?.deliver(result), 900);
		} catch (e) {
			step = 'connect';
			error = friendly(e);
		}
	}
</script>

<svelte:head><title>Sign in · sub3</title></svelte:head>

<main class="narrow">
	<div class="brand"><Logo size={22} /></div>

	<div class="card raised stack">
		{#if site}
			<div class="pill site"><span class="dot on"></span>{site.origin}</div>
			{#if step === 'connect'}
				<h2>Sign in with your wallet</h2>
				<p class="muted small">No transaction and no cost: you only sign a message.</p>
				<ConnectWallet origin={site.origin} purpose="sign in" onlinked={linked} />
			{:else if step === 'signing'}
				<h2>Sign the message</h2>
				<p class="muted">Confirm in your wallet ({shortAddress(address)}).</p>
				<div class="skeleton" style="height:4px"></div>
			{:else}
				<h2 class="good">Signed in</h2>
				<p class="muted">Returning to <span class="origin">{site.origin}</span>…</p>
			{/if}
		{:else if !error}
			<div class="skeleton" style="height:18px;width:50%"></div>
			<div class="skeleton" style="height:60px"></div>
		{/if}
		{#if error}<p class="error">{error}</p>{/if}
	</div>

	{#if site && step !== 'done'}
		<button class="ghost block cancel" onclick={() => site?.cancel('cancelled')}>Cancel</button>
	{/if}
	{#if site}<PhoneStatus link={current} origin={site.origin} onrelink={linked} />{/if}
	<p class="foot small faint">Your keys stay in your wallet. sub3 only sees your address.</p>
</main>

<style>
	.brand {
		display: flex;
		justify-content: center;
		padding: 8px 0 20px;
	}
	.site {
		max-width: 100%;
		font-family: var(--mono);
	}
	h2 {
		margin-top: 16px;
	}
	.cancel {
		margin-top: 8px;
		color: var(--muted);
	}
	.foot {
		text-align: center;
		margin-top: 20px;
	}
</style>
