<script lang="ts">
	// Gets a WalletLink for `origin`: Vela (a passkey wallet in a window of its own, nothing to install), a phone over
	// WalletPair (QR code), or a wallet in this browser.
	import { onMount } from 'svelte';
	import Qr from './Qr.svelte';
	import { LOCAL_ANVIL, VELA_WALLET } from '../config';
	import { localWallet } from '../dapp/local';
	import OpenInWallet from './OpenInWallet.svelte';
	import { discoverProviders, type ProviderDetail } from '../eip6963';
	import {
		allowSite,
		allowedSites,
		browserLink,
		phoneSession,
		type PhoneSession,
		type WalletLink
	} from '../dapp/link';
	import { friendly } from '../errors';
	import { openVela, velaLink } from '../dapp/vela';
	import VelaMark from './VelaMark.svelte';
	import PhoneMark from './PhoneMark.svelte';
	import { t, type Key } from '#lib/i18n/index.ts';

	/** Where the Vela option opens (wallet.getvela.app): what tells it from Vela's extension, which is installed. */
	const VELA_HOST = new URL(VELA_WALLET).host;

	/** What the site wants the wallet for: each has its own question (wallet.consent*), a whole sentence. */
	type Purpose = 'pay' | 'sign in' | 'manage your merchant' | 'show your purchases';
	const CONSENT: Record<Purpose, Key> = {
		pay: 'wallet.consentPay',
		'show your purchases': 'wallet.consentAccount',
		'sign in': 'wallet.consentSignIn',
		'manage your merchant': 'wallet.consentManage'
	};

	let {
		origin,
		purpose,
		onlinked
	}: { origin: string; purpose: Purpose; onlinked: (link: WalletLink) => void } = $props();

	// Providers own transport state and must keep their original identity and `this`.
	let browserWallets: ProviderDetail[] = $state.raw([]);
	let mode: 'choose' | 'phone' | 'consent' = $state('choose');
	let session: PhoneSession | undefined = $state();
	let tick = $state(0); // re-reads the session's getters on change
	let error = $state('');
	let busy = $state(false);
	let discovered = $state(false);
	let mobile = $state(false);
	let currentUrl = $state('');

	onMount(async () => {
		currentUrl = location.href;
		mobile =
			/Android|iPhone|iPad|iPod|IEMobile/i.test(navigator.userAgent) ||
			(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
		await detectWallets();
	});

	async function detectWallets() {
		discovered = false;
		browserWallets = await discoverProviders();
		discovered = true;
	}

	function watch(s: PhoneSession) {
		session = s;
		s.addEventListener('change', () => tick++);
	}

	async function useLocal() {
		busy = true;
		error = '';
		try {
			onlinked(await localWallet());
		} catch (e) {
			error = friendly(e);
		} finally {
			busy = false;
		}
	}

	async function usePhone() {
		error = '';
		busy = true;
		try {
			watch(await phoneSession());
		} catch (e) {
			error = friendly(e);
			return;
		} finally {
			busy = false;
		}
		// A session that a phone approved before serves a new site only once this browser's user allows it
		// (WalletPair core §8): the phone shows only the first site of a session.
		if (session!.paired && !allowedSites().includes(origin)) {
			mode = 'consent';
			return;
		}
		await openPhone();
	}

	/** The phone wait in progress; one the person left ("Choose another wallet") is ignored when it ends. */
	let phoneAttempt = 0;

	async function openPhone() {
		mode = 'phone';
		busy = true;
		error = '';
		const attempt = ++phoneAttempt;
		try {
			const link = await session!.open(origin);
			if (attempt !== phoneAttempt) return;
			allowSite(origin);
			onlinked(link);
		} catch (e) {
			if (attempt === phoneAttempt) error = friendly(e);
		} finally {
			if (attempt === phoneAttempt) busy = false;
		}
	}

	/** Back to the list: the wait for the phone is left (it kept every option disabled before). */
	function chooseAnother() {
		phoneAttempt++;
		busy = false;
		error = '';
		mode = 'choose';
	}

	function pairAnother() {
		watch(session!.reset());
		void openPhone();
	}

	/** Vela opens in a window of its own: synchronously, in this click, or the browser blocks it. */
	function useVela() {
		error = '';
		const vela = openVela();
		if (!vela) {
			error = t('wallet.velaBlocked');
			return;
		}
		busy = true;
		velaLink(vela)
			.then(onlinked)
			.catch((e) => {
				vela.close();
				error = friendly(e);
			})
			.finally(() => (busy = false));
	}

	async function useBrowser(detail: ProviderDetail) {
		error = '';
		busy = true;
		try {
			onlinked(await browserLink(detail));
		} catch (e) {
			error = friendly(e);
		} finally {
			busy = false;
		}
	}

	const pairingUrl = $derived.by(() => {
		void tick;
		return session?.pairingUrl;
	});
	const transport = $derived.by(() => {
		void tick;
		return session?.transport;
	});
</script>

{#if !discovered}
	<p class="small muted" role="status">{t('wallet.lookingForWallet')}</p>
{:else if mode === 'choose' && mobile && browserWallets.length === 0}
	<div class="stack">
		<div class="options">
			<button class="option" onclick={useVela} disabled={busy}>
				<VelaMark />
				<span>
					<strong>Vela Wallet <em class="tag">{t('wallet.tagWeb')}</em></strong>
					<small>{t('wallet.velaDetail', { host: VELA_HOST })}</small>
				</span>
			</button>
		</div>
		<OpenInWallet url={currentUrl} onretry={detectWallets} />
		<button class="link small" onclick={usePhone} disabled={busy}
			>{t('wallet.useAnotherDevice')}</button
		>
	</div>
{:else if mode === 'choose'}
	<div class="options">
		{#if LOCAL_ANVIL && import.meta.env.DEV}<button
				class="option"
				onclick={useLocal}
				disabled={busy}
				><span
					><strong>{t('wallet.localWalletName')}</strong><small
						>{t('wallet.localWalletDetail')}</small
					></span
				></button
			>{/if}
		<!-- Installed wallets first: one click, no window. -->
		{#each browserWallets as wallet (wallet.info.uuid)}
			<button class="option" onclick={() => useBrowser(wallet)} disabled={busy}>
				{#if wallet.info.icon}<img src={wallet.info.icon} alt="" width="24" height="24" />{:else}
					<svg viewBox="0 0 24 24" aria-hidden="true"
						><rect
							x="2.5"
							y="4.5"
							width="19"
							height="15"
							rx="2.5"
							fill="none"
							stroke="currentColor"
							stroke-width="1.6"
						/><path d="M2.5 9h19" stroke="currentColor" stroke-width="1.6" /></svg
					>{/if}
				<span>
					<strong>{wallet.info.name} <em class="tag">{t('wallet.tagExtension')}</em></strong>
					<small>{t('wallet.browserWalletDetail')}</small>
				</span>
			</button>
		{/each}
		<button class="option" onclick={useVela} disabled={busy}>
			<VelaMark />
			<span>
				<strong>Vela Wallet <em class="tag">{t('wallet.tagWeb')}</em></strong>
				<small>{t('wallet.velaDetail', { host: VELA_HOST })}</small>
			</span>
		</button>
		<button class="option" onclick={usePhone} disabled={busy}>
			<PhoneMark />
			<span>
				<strong>{t('wallet.phoneWalletName')}</strong>
				<small>{t('wallet.phoneWalletDetail')}</small>
			</span>
		</button>
	</div>
{:else if mode === 'consent'}
	<!-- One sentence; the site's origin goes in its own element where the message has {origin}. -->
	{@const [before, after] = t(CONSENT[purpose]).split('{origin}')}
	<div class="stack">
		<p>
			{before}<span class="origin">{origin}</span>{after}
		</p>
		<div class="row">
			<button class="primary" onclick={openPhone}>{t('wallet.consentAllow')}</button>
			<button onclick={chooseAnother}>{t('wallet.consentBack')}</button>
		</div>
	</div>
{:else}
	<div class="phone stack">
		{#if pairingUrl}
			<strong>{t('wallet.scanTitle')}</strong>
			<Qr value={pairingUrl} size={232} />
			<p class="small muted">{t('wallet.scanThen')}</p>
			<OpenInWallet url={pairingUrl} compact />
		{:else}
			<div class="waiting">
				<span class="dot" class:on={transport === 'connected'}></span>
				<div>
					<strong
						>{transport === 'connected'
							? t('wallet.phoneCheckTitle')
							: t('wallet.phoneReopenTitle')}</strong
					>
					<p class="small muted">
						{transport === 'connected'
							? t('wallet.phoneCheckDetail')
							: t('wallet.phoneReopenDetail')}
					</p>
				</div>
			</div>
			{#if transport !== 'connected' && session}<Qr value={session.resumeUrl} size={168} />{/if}
			<button class="link small" onclick={pairAnother}>{t('wallet.useDifferentPhone')}</button>
		{/if}
		<button class="link small" onclick={chooseAnother}>{t('wallet.chooseAnother')}</button>
	</div>
{/if}

{#if error}<p class="error">{error}</p>{/if}

<style>
	.options {
		display: grid;
		gap: 8px;
	}
	.option {
		height: auto;
		justify-content: flex-start;
		text-align: left;
		padding: 14px 16px;
		gap: 14px;
		white-space: normal;
	}
	.option svg,
	.option img {
		width: 24px;
		height: 24px;
		flex: none;
		color: var(--muted);
		border-radius: 6px;
	}
	.tag {
		font-style: normal;
		font-size: 0.72rem;
		font-weight: 500;
		letter-spacing: 0.02em;
		padding: 1px 6px;
		margin-left: 4px;
		border-radius: 999px;
		border: 1px solid var(--line-strong);
		color: var(--muted);
		vertical-align: 2px;
	}
	.option span {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.option small {
		color: var(--muted);
		font-weight: 400;
	}
	.phone {
		text-align: center;
		justify-items: center;
	}
	.waiting {
		display: flex;
		gap: 12px;
		align-items: flex-start;
		text-align: left;
		padding: 16px;
		border-radius: 12px;
		background: var(--surface-2);
	}
	.waiting .dot {
		margin-top: 8px;
	}
	.waiting p {
		margin: 2px 0 0;
	}
	.link {
		height: auto;
		padding: 0;
		border: none;
		background: none;
		color: var(--muted);
		text-decoration: underline;
		text-underline-offset: 3px;
		font-weight: 400;
	}
	.link:hover {
		background: none;
		color: var(--text);
	}
</style>
