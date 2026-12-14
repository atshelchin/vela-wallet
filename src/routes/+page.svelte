<!--
	Home: what it is, the way in, how it works, three examples. Nothing else:
	the cases are on /cases, the scanner on /scan, the details inside a case.
	The paste box uses /inspect's own words (one tool, one vocabulary).
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Icon from '#lib/ui/Icon.svelte';
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import { sc } from '#lib/ui/i18n/showcase/index.ts';
	import { encodeInspection, type Inspection } from '#lib/ui/deeplink.ts';
	import ScanButton from '#lib/ui/showcase/ScanButton.svelte';
	import Seo from '#lib/seo/Seo.svelte';
	import { organization, webApplication, website } from '#lib/seo/jsonld.ts';

	let text = $state('');
	const t = $derived(i18n.t);
	const l = $derived(sc.t.landing);

	/** The paste box keeps its text for this tab, so a trip to /scan and back loses nothing. */
	const PASTE = 'elume.paste';
	let restored = false;
	onMount(() => {
		try {
			text = sessionStorage.getItem(PASTE) ?? text;
		} catch {
			// Not kept.
		}
		restored = true;
	});
	$effect(() => {
		const value = text;
		if (!restored) return;
		try {
			if (value) sessionStorage.setItem(PASTE, value);
			else sessionStorage.removeItem(PASTE);
		} catch {
			// Not kept.
		}
	});

	function open(i: Inspection) {
		try {
			sessionStorage.removeItem('elume.view');
		} catch {
			// The default view anyway.
		}
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(`${i18n.href(resolve('/inspect'))}#${encodeInspection(i)}`);
	}

	function submit(e: SubmitEvent) {
		e.preventDefault();
		if (text.trim()) open({ request: text });
	}

	// Pasting a whole request goes straight to the reading.
	function paste(e: ClipboardEvent) {
		const pasted = e.clipboardData?.getData('text') ?? '';
		if (text.trim() !== '') return;
		try {
			const value = JSON.parse(pasted);
			if (value && typeof value === 'object' && typeof value.method === 'string') {
				e.preventDefault();
				open({ request: pasted });
			}
		} catch {
			// Not a whole request yet: let it land in the box.
		}
	}
</script>

<Seo
	title={t.landing.metaTitle}
	description={t.landing.description}
	jsonld={[
		organization(),
		website(i18n.tag, t.landing.description),
		webApplication(i18n.tag, { description: t.inspect.description, free: t.account.freeNote })
	]}
/>

<main id="main" class="container home" data-testid="home">
	<header class="what">
		<h1>{t.landing.title}</h1>
		<p class="lede">{l.what}</p>
	</header>

	<form class="paste" onsubmit={submit}>
		<label for="paste" class="sr-only">{t.form.request}</label>
		<textarea
			id="paste"
			class="textarea"
			rows="3"
			spellcheck="false"
			autocomplete="off"
			placeholder={t.form.request}
			bind:value={text}
			onpaste={paste}
			onkeydown={(e) => {
				if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && text.trim()) {
					e.preventDefault();
					open({ request: text });
				}
			}}></textarea>
		<div class="actions">
			<button class="btn primary large" disabled={!text.trim()}>{t.form.inspect}</button>
			<ScanButton />
		</div>
		<p class="privacy">
			<Icon name="lock" size={14} />
			<span>{l.privacy}</span>
			<span aria-hidden="true">·</span>
			<a href={i18n.href(resolve('/privacy'))}>{l.dataLink}</a>
		</p>
	</form>

	<section class="how" aria-label={l.howTitle}>
		<ol>
			{#each l.steps as step, i (i)}<li><span class="n">{i + 1}</span>{step}</li>{/each}
		</ol>
		<p class="principle">{l.principle}</p>
	</section>

	<section class="examples" aria-labelledby="ex-title">
		<h2 id="ex-title">{l.examplesTitle}</h2>
		<ul>
			{#each l.examples as [id, label] (id)}
				<li><a class="ex" href={i18n.href(resolve('/cases/[id]', { id }))}>{label}</a></li>
			{/each}
		</ul>
		<a class="all" href={i18n.href(resolve('/cases'))}
			>{l.allCases} <Icon name="arrow" size={14} /></a
		>
	</section>
</main>

<style>
	.home {
		display: grid;
		gap: var(--space-6);
		max-width: 44rem;
		padding-top: var(--space-7);
		padding-bottom: var(--space-8);
	}
	.what {
		display: grid;
		gap: var(--space-2);
	}
	h1 {
		font-size: var(--text-3xl);
		font-weight: 720;
		letter-spacing: -0.035em;
		line-height: 1.05;
	}
	.lede {
		font-size: var(--text-lg);
		color: var(--ink-2);
	}
	.paste {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-3);
		padding: var(--space-3);
		border: 1px solid var(--line);
		border-radius: calc(var(--radius-lg) + 0.25rem);
		background: var(--surface);
		box-shadow: var(--shadow);
	}
	.paste .textarea {
		border: 0;
		background: var(--surface-2);
		min-height: 4.5rem;
		/* As tall as its text or its placeholder (a long placeholder is never cut), up to a limit. */
		field-sizing: content;
		max-height: 12rem;
		font-size: var(--text-sm);
	}
	.paste .textarea:focus-visible {
		box-shadow: 0 0 0 2px var(--accent);
	}
	.actions {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: var(--space-2);
	}
	.privacy {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.35rem;
		font-size: var(--text-sm);
		color: var(--ink-3);
	}
	h2 {
		font-size: var(--text-md);
		font-weight: 650;
		margin-bottom: var(--space-3);
	}
	.how ol {
		display: grid;
		gap: var(--space-2);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.how li {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		color: var(--ink-2);
	}
	.n {
		display: grid;
		place-items: center;
		flex: none;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 999px;
		background: var(--ink);
		color: var(--ink-inverse);
		font-size: var(--text-sm);
		font-weight: 700;
	}
	.principle {
		margin-top: var(--space-3);
		font-size: var(--text-sm);
		color: var(--ink-3);
	}
	.examples ul {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.ex {
		display: inline-flex;
		align-items: center;
		min-height: 2.5rem;
		padding: 0 var(--space-4);
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--surface);
		color: var(--ink);
		font-weight: 600;
		text-decoration: none;
	}
	.ex:hover {
		border-color: var(--accent-line);
	}
	.all {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		margin-top: var(--space-3);
		font-size: var(--text-sm);
	}
	@media (max-width: 40rem) {
		.home {
			gap: var(--space-5);
			padding-top: var(--space-5);
		}
		h1 {
			font-size: 2rem;
		}
		.lede {
			font-size: var(--text-md);
		}
	}
</style>
