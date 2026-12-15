<script lang="ts">
	// The phone's connection, for pages that talk to a phone wallet: a status pill, and when a request waits for a
	// phone that is not there, a way back. Reopening sub3.dev/connect on the phone resumes the session; pairing another
	// phone replaces it, and `onrelink` hands the page the new link (requests to the old one fail and can be retried).
	import Qr from './Qr.svelte';
	import type { PhoneSession, WalletLink } from '../dapp/link';
	import { friendly } from '../errors';
	import { t } from '#lib/i18n/index.ts';

	let {
		link,
		origin,
		onrelink
	}: { link: WalletLink | undefined; origin: string; onrelink: (link: WalletLink) => void } =
		$props();

	let tick = $state(0);
	let open = $state(false);
	let dismissedAt = $state(0);
	let pairing: PhoneSession | undefined = $state();
	let error = $state('');
	let stuckSince = 0;
	let watched: PhoneSession | undefined;

	const session = $derived(link?.phone);

	$effect(() => {
		const s = session;
		if (!s || s === watched) return;
		watched = s;
		s.addEventListener('change', () => tick++);
	});

	// Re-evaluated every second, so that a short blip does not pop the panel up.
	$effect(() => {
		const timer = setInterval(() => tick++, 1000);
		return () => clearInterval(timer);
	});

	const phone = $derived.by(() => {
		void tick;
		return { transport: session?.transport ?? 'offline', waiting: session?.waiting ?? 0 };
	});
	const connected = $derived(phone.transport === 'connected');

	$effect(() => {
		void tick;
		const stuck = !!session && !connected && phone.waiting > 0;
		if (!stuck) {
			stuckSince = 0;
			return;
		}
		stuckSince ||= Date.now();
		if (!open && Date.now() - stuckSince > 1500 && Date.now() - dismissedAt > 15_000) open = true;
	});

	$effect(() => {
		if (connected && !pairing) open = false;
	});

	async function pairAnother() {
		if (!session) return;
		error = '';
		pairing = session.reset();
		pairing.addEventListener('change', () => tick++);
		try {
			const next = await pairing.open(origin);
			pairing = undefined;
			open = false;
			onrelink(next);
		} catch (e) {
			error = friendly(e);
		}
	}

	const newPairingUrl = $derived.by(() => {
		void tick;
		return pairing?.pairingUrl;
	});
</script>

{#if session}
	<button class="pill status" class:ok={connected} onclick={() => (open = !connected || !open)}>
		<span class="dot" class:on={connected}></span>
		{connected ? t('wallet.statusConnected') : t('wallet.statusOffline')}
	</button>
{/if}

{#if open && session}
	<div
		class="backdrop"
		role="presentation"
		onclick={() => ((open = false), (dismissedAt = Date.now()))}
	></div>
	<div
		class="panel card raised stack"
		role="dialog"
		aria-modal="true"
		aria-labelledby="phone-title"
	>
		{#if pairing}
			<h3 id="phone-title">{t('wallet.pairTitle')}</h3>
			{#if newPairingUrl}
				<Qr value={newPairingUrl} size={208} />
				<p class="small muted center">
					{t('wallet.pairScan')}
				</p>
			{:else}
				<p class="muted">{t('wallet.pairConfirm')}</p>
			{/if}
		{:else}
			<!-- One sentence; the address goes in its own element where the message has {url}. -->
			{@const [before, after] = t('wallet.offlineScan').split('{url}')}
			<h3 id="phone-title">{t('wallet.offlineTitle')}</h3>
			<p class="small muted">
				{phone.waiting > 0 ? t('wallet.offlineWaiting') : t('wallet.offlineIdle')}
			</p>
			<Qr value={session.resumeUrl} size={184} />
			<p class="small muted center">
				{before}<span class="mono">{session.resumeUrl.replace(/^https?:\/\//, '')}</span>{after}
			</p>
			<div class="row between">
				<button class="ghost small" onclick={pairAnother}>{t('wallet.offlinePairAnother')}</button>
				<button class="small" onclick={() => ((open = false), (dismissedAt = Date.now()))}
					>{t('wallet.offlineClose')}</button
				>
			</div>
		{/if}
		{#if error}<p class="error">{error}</p>{/if}
	</div>
{/if}

<style>
	.status {
		position: fixed;
		right: 16px;
		bottom: 16px;
		z-index: 20;
		height: 32px;
		cursor: pointer;
		box-shadow: var(--shadow);
		background: var(--surface);
		color: var(--text);
	}
	.backdrop {
		position: fixed;
		inset: 0;
		background: rgb(10 10 12 / 0.45);
		backdrop-filter: blur(3px);
		z-index: 30;
	}
	.panel {
		position: fixed;
		z-index: 31;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%);
		width: min(380px, calc(100vw - 32px));
	}
	.panel h3 {
		margin: 0;
	}
	.center {
		text-align: center;
	}
</style>
