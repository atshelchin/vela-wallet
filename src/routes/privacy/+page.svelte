<!--
	Where the data goes: what stays in the page, the lists settings (#lists:
	the address lists, your token list and GoPlus, kept by #lib/ui/lists.svelte.ts
	and applied to every inspection), every host an inspection (an
	explanation, sign-in) can contact with exactly what is sent (#lib/hosts.ts,
	the list `/api/v1/config` serves), and the models "Explain" uses, as the
	server's config names them. Nothing here is hard-coded beside those two.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import Icon from '#lib/ui/Icon.svelte';
	import Rich from '#lib/ui/Rich.svelte';
	import { friendlyModel } from '#lib/ui/ai/models.ts';
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import { account } from '#lib/account/session.svelte.ts';
	import { HOSTS } from '#lib/hosts.ts';
	import { LIST_IDS, lists } from '#lib/ui/lists.svelte.ts';

	/** Your token list as typed, and whether the last save of it was refused. */
	let draft = $state('');
	let refused = $state(false);
	/** Shown after a change, until the next one. */
	let saved = $state(false);
	/** The stored settings are read (before that the switches would show the defaults). */
	let ready = $state(false);

	onMount(() => {
		account.start();
		lists.start();
		draft = lists.value.token_lists[0] ?? '';
		ready = true;
	});

	const ownList = $derived(lists.value.token_lists[0] ?? '');
	function saveList(url: string) {
		refused = !lists.setTokenList(url);
		if (!refused) {
			draft = url.trim();
			saved = true;
		}
	}

	const t = $derived(i18n.t);
	const config = $derived(account.config);
	/** The list's own words are English: marked so in another language. */
	const en = $derived(i18n.foreign ? 'en' : undefined);
	/** "What for", without the "Sent: …" the list appends (it has its own column). */
	const useOf = (purpose: string) => purpose.replace(/\. Sent: [\s\S]*$/, '');
</script>

<svelte:head>
	<title>{t.privacy.metaTitle}</title>
	<meta name="description" content={t.privacy.description} />
</svelte:head>

<main id="main" class="container privacy">
	<header class="head">
		<h1>{t.privacy.title}</h1>
		<p class="lede"><Icon name="lock" size={16} /><span>{t.privacy.lede}</span></p>
	</header>

	<section aria-labelledby="stays">
		<h2 id="stays">{t.privacy.staysTitle}</h2>
		<ul>
			{#each t.privacy.stays as line (line)}<li><Rich text={line} /></li>{/each}
		</ul>
	</section>

	<section aria-labelledby="chain">
		<h2 id="chain">{t.privacy.rpcTitle}</h2>
		<p>{t.privacy.rpc}</p>
		<p>
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved, plus a query -->
			<a href={`${resolve('/inspect')}?settings=rpc`}>{t.privacy.ownRpc} →</a>
		</p>
	</section>

	<section id="lists" class="lists" aria-labelledby="lists-title">
		<h2 id="lists-title">{t.privacy.listsTitle}</h2>
		<p>{t.privacy.listsLede}</p>
		<ul class="switches">
			{#each LIST_IDS as id (id)}
				<li>
					<label class="switch">
						<input
							type="checkbox"
							role="switch"
							data-list={id}
							checked={lists.enabled(id)}
							disabled={!ready}
							onchange={(e) => {
								lists.setList(id, e.currentTarget.checked);
								saved = true;
							}}
						/>
						<span class="text">
							<span class="name">{t.privacy.list[id].name}</span>
							<span class="what">{t.privacy.list[id].what}</span>
						</span>
					</label>
				</li>
			{/each}
			<li>
				<label class="switch">
					<input
						type="checkbox"
						role="switch"
						data-list="goplus"
						checked={lists.value.goplus}
						disabled={!ready}
						onchange={(e) => {
							lists.setGoplus(e.currentTarget.checked);
							saved = true;
						}}
					/>
					<span class="text">
						<span class="name">{t.privacy.goplus.name}</span>
						<span class="what">{t.privacy.goplus.what}</span>
						<span class="sent">{t.privacy.goplus.sent}</span>
					</span>
				</label>
			</li>
		</ul>
		<form
			class="field own"
			onsubmit={(e) => {
				e.preventDefault();
				saveList(draft);
			}}
		>
			<label for="own-list">{t.privacy.tokenList.label}</label>
			<div class="row">
				<input
					id="own-list"
					class="input mono"
					type="url"
					inputmode="url"
					autocomplete="off"
					spellcheck="false"
					placeholder="https://"
					aria-describedby="own-list-hint"
					aria-invalid={refused}
					disabled={!ready}
					bind:value={draft}
					oninput={() => (refused = false)}
				/>
				<button class="btn" disabled={draft.trim() === ownList}>{t.privacy.tokenList.save}</button>
				{#if ownList}
					<button type="button" class="btn quiet" onclick={() => saveList('')}
						>{t.privacy.tokenList.remove}</button
					>
				{/if}
			</div>
			{#if refused}
				<p class="refused" role="alert">{t.privacy.tokenList.invalid}</p>
			{/if}
			<p id="own-list-hint" class="hint">{t.privacy.tokenList.hint}</p>
		</form>
		<p class="muted">{t.privacy.profiles}</p>
		<p class="saved" aria-live="polite">{saved ? t.privacy.saved : ''}</p>
	</section>

	<section aria-labelledby="hosts">
		<h2 id="hosts">{t.privacy.hostsTitle}</h2>
		<p class="muted"><Rich text={t.privacy.hosts} /></p>
		<table class="data hosts">
			<thead>
				<tr>
					<th>{t.privacy.cols.host}</th>
					<th>{t.privacy.cols.use}</th>
					<th>{t.privacy.cols.sends}</th>
					<th>{t.privacy.cols.when}</th>
				</tr>
			</thead>
			<tbody>
				{#each HOSTS as h, i (i)}
					<tr>
						<td data-label={t.privacy.cols.host}><code>{h.host}</code></td>
						<td data-label={t.privacy.cols.use} lang={en}>{useOf(h.purpose)}</td>
						<td data-label={t.privacy.cols.sends} lang={en}>{h.sends}</td>
						<td data-label={t.privacy.cols.when}
							><span lang={en}>{h.when}</span>
							<span class="side">· {t.privacy.side[h.side] ?? h.side}</span></td
						>
					</tr>
				{/each}
			</tbody>
		</table>
	</section>

	<section aria-labelledby="ai">
		<h2 id="ai">{t.privacy.aiTitle}</h2>
		{#if config?.ai?.enabled}
			<p title="{config.ai.writer} · {config.ai.verifier}">
				{t.privacy.ai(
					config.ai.provider,
					friendlyModel(config.ai.writer),
					friendlyModel(config.ai.verifier)
				)}
			</p>
		{:else if config}
			<p>{t.privacy.aiOff}</p>
		{:else if account.configError}
			<p>{t.privacy.aiUnknown}</p>
		{:else}
			<p><span class="skeleton" style:width="70%"></span></p>
		{/if}
		<p data-testid="ai-cache">{t.privacy.aiCache}</p>
	</section>

	<p class="csp muted">{t.privacy.csp}</p>
</main>

<style>
	.privacy {
		display: grid;
		gap: var(--space-6);
		max-width: 64rem;
		padding-top: var(--space-6);
		padding-bottom: var(--space-7);
	}
	.head {
		display: grid;
		gap: var(--space-3);
	}
	h1 {
		font-size: var(--text-2xl);
		font-weight: 700;
		letter-spacing: -0.025em;
	}
	.lede {
		display: flex;
		gap: 0.5rem;
		align-items: flex-start;
		max-width: var(--measure);
		color: var(--ink-2);
		font-size: var(--text-md);
	}
	.lede :global(.icon) {
		flex: none;
		margin-top: 0.3rem;
	}
	section {
		display: grid;
		gap: var(--space-3);
		min-width: 0;
	}
	section > p,
	ul {
		max-width: var(--measure);
	}
	h2 {
		font-size: var(--text-lg);
	}
	ul {
		display: grid;
		gap: var(--space-2);
		margin: 0;
		padding-left: 1.1rem;
		color: var(--ink-2);
	}
	.hosts code {
		font-size: var(--text-xs);
		overflow-wrap: anywhere;
	}
	.hosts th:first-child {
		width: 22%;
	}
	.hosts th:nth-child(4) {
		width: 24%;
	}
	.side {
		color: var(--ink-3);
	}
	.lists {
		scroll-margin-top: 5rem;
	}
	.switches {
		gap: 0;
		padding: 0;
		list-style: none;
		border-top: 1px solid var(--line);
	}
	.switches li {
		border-bottom: 1px solid var(--line);
	}
	.switch {
		display: flex;
		gap: var(--space-3);
		align-items: flex-start;
		padding: var(--space-3) 0;
		cursor: pointer;
	}
	.switch input {
		flex: none;
		appearance: none;
		position: relative;
		width: 2.25rem;
		height: 1.25rem;
		margin: 0.1rem 0 0;
		border: 1px solid var(--line-strong);
		border-radius: 999px;
		background: var(--surface-3);
		cursor: pointer;
		transition:
			background var(--dur) var(--ease),
			border-color var(--dur) var(--ease);
	}
	.switch input::after {
		content: '';
		position: absolute;
		top: 0.125rem;
		left: 0.125rem;
		width: 0.875rem;
		height: 0.875rem;
		border-radius: 50%;
		background: var(--surface);
		box-shadow: var(--shadow-sm);
		transition: transform var(--dur) var(--ease);
	}
	.switch input:checked {
		background: var(--accent);
		border-color: var(--accent);
	}
	.switch input:checked::after {
		transform: translateX(1rem);
	}
	.switch input:disabled {
		opacity: 0.6;
		cursor: default;
	}
	.switch input:focus-visible {
		box-shadow: var(--focus);
		border-radius: 999px;
	}
	.text {
		display: grid;
		gap: 0.15rem;
		min-width: 0;
	}
	.name {
		color: var(--ink);
		font-weight: 600;
	}
	.what {
		color: var(--ink-2);
		font-size: var(--text-sm);
	}
	.sent {
		color: var(--ink);
		font-size: var(--text-sm);
	}
	.own {
		max-width: var(--measure);
	}
	.own .row {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}
	.own .input {
		flex: 1 1 16rem;
		width: auto;
		min-width: 0;
		font-size: var(--text-sm);
	}
	.refused {
		color: var(--ink);
		font-weight: 560;
		font-size: var(--text-sm);
	}
	.saved {
		min-height: 1.4em;
		color: var(--ink-3);
		font-size: var(--text-sm);
	}
	.csp {
		max-width: var(--measure);
		font-size: var(--text-sm);
	}
	@media (max-width: 40rem) {
		.privacy {
			padding-top: var(--space-5);
			gap: var(--space-5);
		}
		h1 {
			font-size: var(--text-xl);
		}
		.lede {
			font-size: var(--text-base);
		}
	}
</style>
