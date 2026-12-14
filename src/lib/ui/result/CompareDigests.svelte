<!--
	@component
	Step ⑤'s digests: the request's ERC-8213 Calldata Digest, or EIP-712's
	Digest, Domain Hash and Message Hash, or ERC-191's Digest, from
	`Report.digests` (computed by the core from the request's own bytes):
	each copyable, each with one line on what to compare it with on the
	wallet's or hardware wallet's screen. A digest the core could not compute
	says so, with its reason.
-->
<script lang="ts">
	import OriginalMark from '../OriginalMark.svelte';
	import type { Report } from '#lib/core/inspect.ts';
	import CopyButton from '../CopyButton.svelte';
	import { i18n } from '../i18n/index.svelte.ts';
	import { colon } from '#lib/locale/numbers.ts';
	import { compareDigestsOf } from '../details/model.ts';
	import { overviewWordsOf, gradeOf } from './words.ts';
	import { markOfBasis } from './marks.ts';
	import { partyWordsOf } from './party-words.ts';
	import { digestGapShown } from './answered.ts';

	let { report }: { report: Report } = $props();
	const pw = $derived(partyWordsOf(i18n.code));
	const ow = $derived(overviewWordsOf(i18n.code));
	const all = $derived(compareDigestsOf(report));
	/** A digest that does not apply (no calldata to digest) is not a gap: not shown. */
	const d = $derived({ ...all, gaps: all.gaps.filter((g) => digestGapShown(report, g)) });
	const calls = $derived(new Set(d.rows.map((r) => r.call).filter((c) => c != null)).size);
</script>

{#if d.rows.length || d.gaps.length}
	<div class="digests" data-testid="compare-digests">
		{#each d.rows as r, i (i)}
			{@const g = gradeOf(r.basis)}
			{@const m = markOfBasis(g, r.basis)}
			<div class="dg" data-term={r.term}>
				<p class="term">
					<span lang={i18n.locale.intl}>{pw.compare.term[r.term]}</span
					>{#if calls > 1 && r.call != null}<span class="call">{pw.compare.call(r.call + 1)}</span
						>{/if}<span class="g" data-grade={g} data-mark={m}>{ow.grade[m]}</span>
				</p>
				<p class="value">
					<code lang="en">{r.digest}</code><CopyButton value={r.digest} what={r.name} />
				</p>
				<p class="hint">{pw.compare.hint[r.term]}</p>
			</div>
		{/each}
		{#each d.gaps as gap, i (i)}
			<div class="dg" data-term={gap.term ?? 'other'}>
				<p class="term">
					<span lang={gap.term ? i18n.locale.intl : 'en'}
						>{gap.term ? pw.compare.term[gap.term] : gap.name}</span
					>
				</p>
				<p class="hint">
					{pw.compare.notComputed}{colon(i18n.tag)}<OriginalMark compact /><span lang="en"
						>{gap.why}</span
					>
				</p>
			</div>
		{/each}
	</div>
{/if}

<style>
	.digests {
		display: grid;
		gap: var(--space-3);
		margin: 0 0 var(--space-3);
		padding-top: var(--space-3);
		border-top: 1px solid var(--line);
		font-size: var(--text-sm);
	}
	.dg {
		display: grid;
		gap: 0.15rem;
		min-width: 0;
	}
	.dg p {
		margin: 0;
	}
	.term {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.2rem var(--space-2);
		color: var(--ink-3);
	}
	.call {
		color: var(--ink-3);
	}
	.value {
		display: flex;
		align-items: center;
		gap: var(--space-1, 0.25rem);
		min-width: 0;
	}
	code {
		min-width: 0;
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		overflow-wrap: anywhere;
	}
	.hint {
		color: var(--ink-2);
		font-size: var(--text-xs);
		line-height: 1.5;
	}
	.g {
		padding: 0 0.3rem;
		border: 1px solid var(--line-strong);
		border-radius: var(--radius-sm);
		color: var(--ink-3);
		font-size: var(--text-xs);
		white-space: nowrap;
	}
</style>
