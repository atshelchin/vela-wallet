<!--
	@component
	A code sample with a copy button.
-->
<script lang="ts">
	import CopyButton from './CopyButton.svelte';
	import { i18n } from './i18n/index.svelte.ts';

	let { code, title, lang = '' }: { code: string; title?: string; lang?: string } = $props();
</script>

<figure class="code">
	{#if title}<figcaption>
			<span>{title}</span>{#if lang}<span class="lang">{lang}</span>{/if}
		</figcaption>{/if}
	<div class="body">
		<pre><code>{code}</code></pre>
		<span class="copy"><CopyButton value={code} what={i18n.t.common.code} /></span>
	</div>
</figure>

<style>
	.code {
		margin: var(--space-3) 0 var(--space-4);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface);
		overflow: hidden;
	}
	figcaption {
		display: flex;
		justify-content: space-between;
		gap: var(--space-3);
		padding: 0.45rem 0.85rem;
		border-bottom: 1px solid var(--line);
		background: var(--surface-2);
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--ink-2);
	}
	.lang {
		color: var(--ink-3);
		font-family: var(--font-mono);
		font-weight: 500;
	}
	.body {
		position: relative;
	}
	pre {
		margin: 0;
		padding: 0.85rem 2.75rem 0.85rem 0.85rem;
		overflow-x: auto;
		font-size: var(--text-sm);
		line-height: 1.6;
		tab-size: 2;
	}
	.copy {
		position: absolute;
		top: 0.45rem;
		right: 0.45rem;
		border-radius: var(--radius-sm);
		background: var(--surface);
	}
</style>
