<!--
	@component
	An explanation recorded with a showcase case: shown as it was written,
	with when, and no sign-in (nothing is asked of the server).
-->
<script lang="ts">
	import { i18n } from '../i18n/index.svelte.ts';
	import { briefOf } from './brief.ts';
	import Addr from '../Addr.svelte';
	import { codeSpans } from './code.ts';
	import { overviewWordsOf } from '../result/words.ts';

	// When it was recorded is said once, by the case page ("录制于 …"), not again here.
	let { explanation }: { explanation: unknown } = $props();
	const brief = $derived(briefOf(explanation));
	/** Addresses in the text, as short addresses (the full one a tap away), as in a live explanation. */
	const pieces = (text: string) => text.split(/(0x[0-9a-fA-F]{40})(?![0-9a-fA-F])/);
</script>

{#if brief.sentences.length}
	<div class="recorded" data-testid="ai-recorded">
		{#each brief.sentences as s, i (i)}<p lang={s.fallback ? 'en' : undefined}>
				{#each pieces(s.text) as part, k (k)}{#if k % 2 === 1}<Addr
							value={part}
						/>{:else}{#each codeSpans(part) as c, j (j)}{#if c.code}<code lang="en">{c.text}</code
								>{:else}{c.text}{/if}{/each}{/if}{/each}{#if s.fallback && brief.locale !== 'en'}<span
						class="own"
						lang={i18n.locale.intl}>{overviewWordsOf(i18n.code).aiEnglish}</span
					>{/if}
			</p>{/each}
		<p class="tag">
			<span aria-hidden="true">{i18n.t.ai.tag}</span>{i18n.t.ai.recorded}
		</p>
	</div>
{/if}

<style>
	/* A sentence left in English: said so, quietly, after it. */
	.own {
		margin-left: 0.4em;
		padding: 0 0.3em;
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		color: var(--ink-3);
		font-size: var(--text-xs);
	}
	.recorded {
		display: grid;
		gap: 0.35rem;
		text-align: left;
	}
	/* Never larger than the deterministic sentence: the recorded words follow the reading. */
	p {
		color: var(--ink-2);
		font-size: var(--text-sm);
		line-height: 1.55;
	}
	.tag {
		display: flex;
		gap: 0.4rem;
		align-items: center;
		color: var(--ink-3);
		font-size: var(--text-xs);
	}
	.tag span {
		padding: 0 0.3rem;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-sm);
		font-weight: 600;
	}
</style>
