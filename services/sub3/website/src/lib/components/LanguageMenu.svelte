<script lang="ts">
	// The same page in every language sub3 speaks, each named in its own language (never a flag). Plain links, so that
	// crawlers find every translation too. Content pages link to their translated path (/ja/docs); the dashboard to
	// itself with ?lang=; a page that has no translations (the specification) to the home page in that language.
	import { page } from '$app/state';
	import { locale, LOCALES, NATIVE_NAME, t } from '#lib/i18n/index.ts';
	import { appHref, contentPathOf, localHref, type AppPath } from '#lib/i18n/links.ts';

	const current = $derived(locale());
	const hrefIn = $derived.by(() => {
		const id = page.route.id ?? '';
		const content = contentPathOf(id);
		if (content) return (l: (typeof LOCALES)[number]) => localHref(content, l);
		if (id === '/dashboard') return (l: (typeof LOCALES)[number]) => appHref(id as AppPath, l);
		return (l: (typeof LOCALES)[number]) => localHref('/', l);
	});
</script>

<details class="languages">
	<summary aria-label={t('common.languageLabel')}>
		<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
			<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.6" />
			<path
				d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"
				fill="none"
				stroke="currentColor"
				stroke-width="1.6"
			/>
		</svg>
		<span>{NATIVE_NAME[current]}</span>
	</summary>
	<ul>
		{#each LOCALES as l (l)}
			<li>
				<a
					href={hrefIn(l)}
					hreflang={l}
					lang={l}
					aria-current={l === current ? 'true' : undefined}
					data-sveltekit-reload>{NATIVE_NAME[l]}</a
				>
			</li>
		{/each}
	</ul>
</details>

<style>
	.languages {
		position: relative;
	}
	summary {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		cursor: pointer;
		list-style: none;
		color: var(--muted);
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary:hover,
	.languages[open] summary {
		color: var(--text);
	}
	ul {
		position: absolute;
		bottom: calc(100% + 8px);
		left: 0;
		z-index: 10;
		margin: 0;
		padding: 6px;
		list-style: none;
		min-width: 200px;
		max-height: 60vh;
		overflow-y: auto;
		background: var(--surface, #fff);
		border: 1px solid var(--line);
		border-radius: 10px;
		box-shadow: 0 8px 24px rgb(0 0 0 / 0.08);
	}
	a {
		display: block;
		padding: 6px 10px;
		border-radius: 6px;
		color: var(--text);
		text-decoration: none;
	}
	a:hover {
		background: var(--surface-2);
	}
	a[aria-current='true'] {
		font-weight: 600;
	}
</style>
