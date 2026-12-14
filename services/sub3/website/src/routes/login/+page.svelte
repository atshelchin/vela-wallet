<script lang="ts">
	// sub3.dev/login?return=…[&merchant=acme][&key=ed25519:…[&use=…[&days=…]]]: signs the user in to the site that
	// opened it, with their wallet, and hands back a session token (INTERFACES.md §3.2). With `key`, the same signature
	// lets a key the site keeps in this browser act for the user there for KEY_LIFETIME; with `use` too, a key the site
	// calls by that label, which may be used outside the browser, for `days`. The page says so before the wallet asks. The site's logo is shown when its own /.well-known/sub3.json names
	// the merchant; otherwise only its origin.
	import { onMount } from 'svelte';
	import ConnectWallet from '#lib/components/ConnectWallet.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import SiteIdentity from '#lib/components/SiteIdentity.svelte';
	import PhoneStatus from '#lib/components/PhoneStatus.svelte';
	import { siteContext, type SiteContext } from '#lib/dapp/site.ts';
	import type { WalletLink } from '#lib/dapp/link.ts';
	import {
		authNonce,
		authVerify,
		siteDeclaration,
		network,
		type SiteDeclaration
	} from '#lib/api.ts';
	import { ensureChain } from '#lib/dapp/pay.ts';
	import { signInMessage, messageHex, keyRequest, later, type KeyRequest } from '#lib/siwe.ts';
	import { shortAddress } from '#lib/format.ts';
	import { friendly } from '#lib/errors.ts';
	import { t, rich, date } from '#lib/i18n/index.ts';

	let site: SiteContext | undefined = $state();
	let error = $state('');
	let step: 'connect' | 'signing' | 'done' = $state('connect');
	let address = $state('');
	let current: WalletLink | undefined = $state();
	let declaration: SiteDeclaration | undefined = $state();
	let request: KeyRequest | null = $state(null);
	let refused = $state(false);

	onMount(async () => {
		try {
			site = await siteContext();
		} catch (e) {
			error = friendly(e);
			return;
		}
		const asked = keyRequest(site.params);
		if (asked && 'refused' in asked) {
			// Nothing to sign: the site may only be sent back (Cancel).
			error = t(`login.${asked.refused}`);
			refused = true;
			return;
		}
		request = asked;
		const handle = site.params.get('merchant');
		if (handle) {
			// Any failure (unknown handle, no sub3.json, API down) just leaves the plain origin.
			declaration = await siteDeclaration(site.origin, handle).catch(() => undefined);
		}
	});

	async function linked(link: WalletLink) {
		if (!site) return;
		step = 'signing';
		error = '';
		current = link;
		try {
			address = link.accounts[0];
			await ensureChain(link, await network());
			const { nonce, issuedAt, domain, uri } = await authNonce();
			const chainId = Number(link.chain.split(':')[1]);
			const grant = request
				? {
						key: request.key,
						use: request.use,
						expiresAt: later(issuedAt, request.lifetime)
					}
				: undefined;
			const message = signInMessage(
				{ domain, uri },
				address,
				site.origin,
				chainId,
				nonce,
				issuedAt,
				grant
			);
			const signature = (await link.request('personal_sign', [
				messageHex(message),
				address
			])) as string;
			const session = await authVerify(message, signature);
			// Vela's window has done its part (Vela Connect: the site closes it).
			link.close?.();
			step = 'done';
			const result = {
				address: session.address,
				token: session.token,
				expiresAt: session.expiresAt,
				siwe: { message, signature },
				...(grant ? { keyExpiresAt: Date.parse(grant.expiresAt) / 1000 } : {}),
				...(grant?.use ? { keyUse: grant.use } : {})
			};
			setTimeout(() => site?.deliver(result), 900);
		} catch (e) {
			step = 'connect';
			error = friendly(e);
		}
	}
</script>

<svelte:head><title>{t('login.pageTitle')}</title></svelte:head>

<main class="narrow">
	<div class="brand"><Logo size={22} /></div>

	<div class="card raised stack">
		{#if site}
			<SiteIdentity
				origin={site.origin}
				merchant={site.params.get('merchant') ?? ''}
				site={declaration?.verified ? declaration : undefined}
			/>
			{#if request && step !== 'done'}
				{@const until = date(Math.floor(Date.now() / 1000) + request.lifetime)}
				<div class="grant">
					<strong>{t('login.keyTitle')}</strong>
					<p class="small">
						{#if request.use}
							<!-- The label is the site's own word, shown as it is. -->
							<!-- eslint-disable-next-line svelte/no-at-html-tags -- our own message; parameters are escaped (rich) -->
							{@html rich('login.keyUseDetail', {
								origin: site.origin,
								use: request.use,
								date: until
							})}
						{:else}
							{t('login.keyDetail', { origin: site.origin, date: until })}
						{/if}
					</p>
				</div>
			{/if}
			{#if refused}
				<!-- the error below says why -->
			{:else if step === 'connect'}
				<h2>{t('login.title')}</h2>
				<p class="muted small">{t('login.intro')}</p>
				<ConnectWallet origin={site.origin} purpose="sign in" onlinked={linked} />
			{:else if step === 'signing'}
				<h2>{t('login.signingTitle')}</h2>
				<p class="muted">{t('login.signingDetail', { address: shortAddress(address) })}</p>
				<div class="skeleton" style="height:4px"></div>
			{:else}
				<!-- One sentence; the site's origin goes in its own element where the message has {origin}. -->
				{@const [before, after] = t('login.returning').split('{origin}')}
				<h2 class="good">{t('login.doneTitle')}</h2>
				<p class="muted">{before}<span class="origin">{site.origin}</span>{after}</p>
			{/if}
		{:else if !error}
			<div class="skeleton" style="height:18px;width:50%"></div>
			<div class="skeleton" style="height:60px"></div>
		{/if}
		{#if error}<p class="error">{error}</p>{/if}
	</div>

	{#if site && step !== 'done'}
		<button class="ghost block cancel" onclick={() => site?.cancel('cancelled')}
			>{t('login.cancel')}</button
		>
	{/if}
	{#if site}<PhoneStatus link={current} origin={site.origin} onrelink={linked} />{/if}
	<p class="foot small faint">{t('login.foot')}</p>
</main>

<style>
	.brand {
		display: flex;
		justify-content: center;
		padding: 8px 0 20px;
	}
	h2 {
		margin-top: 16px;
	}
	.grant {
		border: 1px solid var(--warn, #c80);
		border-radius: 8px;
		padding: 10px 12px;
		margin-top: 12px;
	}
	.grant p {
		margin: 4px 0 0;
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
