<!--
	Receive a signing request from another screen over Lumen Code
	(lumencode.link): explain the camera first, then scan; show what arrived
	as raw text, and inspect it only when asked. Frames and content stay in
	this page (src/lib/lumen/scanner.svelte.ts).
-->
<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { beforeNavigate, goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Icon from '#lib/ui/Icon.svelte';
	import { encodeInspection } from '#lib/ui/deeplink.ts';
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import { sc } from '#lib/ui/i18n/showcase/index.ts';
	import { localeOfPath } from '#lib/locale/url.ts';
	import Seo from '#lib/seo/Seo.svelte';
	import RawRequest from '#lib/ui/showcase/RawRequest.svelte';
	import { SCAN_FROM } from '#lib/ui/showcase/ScanButton.svelte';
	import { LumenScan } from '#lib/lumen/scanner.svelte.ts';
	import { percentOf } from '#lib/lumen/receiver.ts';
	import type { ReceivedProblem } from '#lib/lumen/validate.ts';
	import { signThisFragment } from '#lib/signthis/read.ts';
	import { airKeysFragment } from '#lib/airkeys/read.ts';

	const scan = new LumenScan();
	onDestroy(() => scan.stop());
	// The camera is let go as soon as the page is left or hidden (a prompt still open included).
	beforeNavigate(() => scan.leave());
	/** Where Scan was pressed, for "Back" (this tab only; a path on this site). */
	let back = $state<string | null>(null);
	onMount(() => {
		const hide = () => {
			if (document.visibilityState === 'hidden') scan.leave();
		};
		const gone = () => scan.leave();
		document.addEventListener('visibilitychange', hide);
		addEventListener('pagehide', gone);
		try {
			const from = sessionStorage.getItem(SCAN_FROM);
			if (
				from &&
				from.startsWith('/') &&
				!from.startsWith('//') &&
				!localeOfPath(from.split(/[?#]/)[0]).rest.startsWith('/scan')
			) {
				back = from;
			}
		} catch {
			// No way back offered.
		}
		return () => {
			document.removeEventListener('visibilitychange', hide);
			removeEventListener('pagehide', gone);
		};
	});
	const s = $derived(sc.t.scan);
	let video: HTMLVideoElement | undefined = $state();
	let file: HTMLInputElement | undefined = $state();
	const active = $derived(scan.phase === 'starting' || scan.phase === 'scanning');
	const percent = $derived(percentOf(scan.progress));

	function problemText(p: ReceivedProblem): string {
		switch (p.code) {
			case 'too-large':
				return s.problem['too-large'](p.bytes);
			case 'method':
				return s.problem.method(p.method);
			default:
				return s.problem[p.code];
		}
	}

	function onFile(e: Event) {
		const f = (e.currentTarget as HTMLInputElement).files?.[0];
		if (f && video) void scan.startFile(video, f);
	}

	function inspect() {
		const r = scan.request;
		if (!r) return;
		// A SignThis request goes as the signing page's own link would: its bytes, unchanged.
		if (r.signthis) {
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			return void goto(`${i18n.href(resolve('/inspect'))}#${signThisFragment(r.signthis)}`);
		}
		// So does an AirKeys request: /inspect reads it and shows the digits the phone shows.
		if (r.airkeys) {
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			return void goto(`${i18n.href(resolve('/inspect'))}#${airKeysFragment(r.airkeys)}`);
		}
		const fragment = encodeInspection({
			request: r.text,
			chain: r.chain,
			at: r.at,
			appData: r.appData
		});
		// resolve() gives the path; the fragment carries the request (never sent to a server).
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(`${i18n.href(resolve('/inspect'))}#${fragment}`);
	}
</script>

<Seo title={s.metaTitle} description={s.description} />

<main id="main" class="container page" data-testid="scan-page" data-phase={scan.phase}>
	<header class="head">
		{#if back}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
			<a class="back" href={back} data-testid="scan-back"><Icon name="back" size={14} />{s.back}</a>
		{/if}
		<h1>{s.title}</h1>
		<p class="lede">{s.lede}</p>
	</header>

	<div class="layout">
		<section class="stage-col" aria-live="polite">
			<div class="stage" class:on={active} hidden={!active}>
				<video bind:this={video} playsinline muted autoplay></video>
				<div class="aim" aria-hidden="true"></div>
			</div>

			{#if scan.phase === 'intro' || scan.phase === 'denied' || scan.phase === 'no-camera' || scan.phase === 'unsupported' || scan.phase === 'failed'}
				<div class="intro">
					{#if scan.phase !== 'intro'}
						<p class="err" role="alert">
							{scan.phase === 'denied'
								? s.denied
								: scan.phase === 'no-camera'
									? s.noCamera
									: scan.phase === 'unsupported'
										? s.unsupported
										: s.failedCamera(scan.error)}
						</p>
					{/if}
					<div class="buttons">
						<button
							type="button"
							class="btn primary large"
							onclick={() => video && scan.startCamera(video)}>{s.start}</button
						>
						<button type="button" class="btn large" onclick={() => file?.click()}
							>{s.fromFile}</button
						>
						<input
							bind:this={file}
							type="file"
							accept="video/*"
							hidden
							onchange={onFile}
							data-testid="scan-file"
						/>
					</div>
				</div>
			{/if}

			{#if active}
				<div class="progress" data-testid="scan-progress">
					<p class="status">
						{scan.phase === 'starting' ? s.starting : scan.progress.seen ? s.seen : s.notSeen}
					</p>
					<div
						class="bar"
						role="progressbar"
						aria-valuemin={0}
						aria-valuemax={100}
						aria-valuenow={percent ?? undefined}
						aria-label={s.title}
					>
						<span style:width="{percent ?? 0}%"></span>
					</div>
					<p class="counts">
						{s.progress(scan.progress.received, scan.progress.needed)}{#if percent !== null}
							· {s.percent(percent)}{/if}
					</p>
					{#if scan.restarted}<p class="hint">{s.restarted}</p>{/if}
					<p class="hint">{s.aim}</p>
					<p class="hint mono">{s.stats(scan.frames, scan.ms)}</p>
					<button type="button" class="btn small" onclick={() => scan.again()}>{s.stop}</button>
				</div>
			{/if}

			{#if scan.phase === 'received' && scan.request}
				<div class="received" data-testid="scan-received">
					<h2>{s.receivedTitle}</h2>
					<p class="lede-sm">{s.receivedLede}</p>
					<p class="meta mono">
						{s.receivedMeta(
							scan.request.method,
							new TextEncoder().encode(scan.request.text).length,
							scan.name
						)}
					</p>
					{#if scan.request.chain || scan.request.at}
						<p class="meta">{s.settings(scan.request.chain, scan.request.at)}</p>
					{/if}
					<RawRequest request={scan.request.text} heading={false} maxHeight="22rem" />
					<div class="buttons">
						<button type="button" class="btn primary large" onclick={inspect}
							>{s.inspect} <Icon name="arrow" /></button
						>
						<button type="button" class="btn large" onclick={() => scan.again()}>{s.again}</button>
					</div>
				</div>
			{/if}

			{#if scan.phase === 'refused' && scan.problem}
				<div class="received" data-testid="scan-refused">
					<h2>{s.refusedTitle}</h2>
					<p class="err" role="alert">{problemText(scan.problem)}</p>
					<button type="button" class="btn" onclick={() => scan.again()}>{s.again}</button>
				</div>
			{/if}
		</section>

		<details class="help" data-testid="scan-help">
			<summary>{s.helpTitle}</summary>
			<ol>
				{#each s.help as line, i (line)}
					<li>
						{#if i === 1}{line.split(s.sendLink)[0]}<a
								href="https://lumencode.link/send"
								rel="noreferrer noopener external"
								target="_blank">{s.sendLink}</a
							>{line.split(s.sendLink)[1]}{:else}{line}{/if}
					</li>
				{/each}
			</ol>
			<p class="hint">{s.fromFileHint}</p>
		</details>
	</div>
</main>

<style>
	.page {
		padding-top: var(--space-6);
		padding-bottom: var(--space-8);
	}
	.head {
		display: grid;
		gap: var(--space-3);
		max-width: var(--measure);
		margin-bottom: var(--space-5);
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		width: fit-content;
		font-size: var(--text-sm);
		color: var(--ink-3);
		text-decoration: none;
	}
	h1 {
		font-size: var(--text-2xl);
		font-weight: 700;
		letter-spacing: -0.025em;
	}
	h2 {
		font-size: var(--text-md);
		font-weight: 650;
	}
	.lede {
		color: var(--ink-2);
		font-size: var(--text-md);
	}
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		max-width: 40rem;
		gap: var(--space-6);
		align-items: start;
	}
	.stage-col {
		display: grid;
		gap: var(--space-4);
		min-width: 0;
	}
	.stage {
		position: relative;
		overflow: hidden;
		border-radius: var(--radius-lg);
		background: #000;
		aspect-ratio: 4 / 3;
	}
	.stage[hidden] {
		display: none;
	}
	video {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.aim {
		position: absolute;
		inset: 12%;
		border: 2px solid rgb(255 255 255 / 0.7);
		border-radius: var(--radius-lg);
		box-shadow: 0 0 0 100vmax rgb(0 0 0 / 0.25);
		pointer-events: none;
	}
	.intro,
	.received,
	.progress {
		display: grid;
		gap: var(--space-3);
		padding: var(--space-5);
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--surface);
	}
	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}
	.status {
		font-weight: 600;
	}
	.bar {
		height: 0.5rem;
		border-radius: 999px;
		background: var(--surface-3);
		overflow: hidden;
	}
	.bar span {
		display: block;
		height: 100%;
		background: var(--accent);
		transition: width 200ms linear;
	}
	.counts {
		font-size: var(--text-sm);
		color: var(--ink-2);
	}
	.progress .btn {
		justify-self: start;
	}
	.err {
		color: var(--ink);
		font-weight: 560;
	}
	.lede-sm {
		color: var(--ink-2);
	}
	.meta {
		font-size: var(--text-sm);
		color: var(--ink-3);
		overflow-wrap: anywhere;
	}
	.help {
		display: grid;
		gap: var(--space-3);
		color: var(--ink-2);
	}
	.help summary {
		cursor: pointer;
		width: fit-content;
		font-weight: 600;
	}
	.help a {
		white-space: nowrap;
	}
	.help ol {
		display: grid;
		gap: var(--space-2);
		margin: 0;
		padding-left: 1.2rem;
		color: var(--ink-2);
	}
	@media (max-width: 56rem) {
		.layout {
			grid-template-columns: minmax(0, 1fr);
		}
		.help {
			border-left: 0;
			border-top: 1px solid var(--line);
			padding: var(--space-5) 0 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.bar span {
			transition: none;
		}
	}
</style>
