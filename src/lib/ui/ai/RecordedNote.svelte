<!--
	@component
	An explanation recorded with a showcase case, shown as a finished live run shows its own: the
	plain sentence (two at most), one small line (what it is, and that it was recorded with the
	case), and "Basis" (what the sentence rests on: the stored explanation and the report are all it
	needs). No sign-in, no "explain again": nothing is asked of the server.
-->
<script lang="ts">
	import { i18n } from '../i18n/index.svelte.ts';
	import { SPACE } from '../sep.ts';
	import PlainNote from './PlainNote.svelte';
	import { recordedBrief } from './recorded.ts';
	import { evidenceOf } from '#lib/explain/evidence.ts';
	import { useReport } from '../report/context.svelte.ts';
	import type { Report } from '#lib/core/inspect.ts';

	// When it was recorded is said once, by the case page ("录制于 …"), not again here.
	let {
		explanation,
		report,
		reveal
	}: {
		explanation: unknown;
		report: Report | undefined;
		reveal: (id: string) => Promise<boolean>;
	} = $props();
	/** Only what is written in the page's language (never a sentence of another page). */
	const brief = $derived(recordedBrief(explanation, i18n.code));
	const ctx = useReport();
	/** The statements on this page, by id: what a Basis row may open (as the page labels its rows). */
	const cited = $derived.by(() => {
		if (ctx?.items.length) return new Set(ctx.items.map((i) => i.id));
		try {
			return new Set(report ? evidenceOf(report as never).map((i) => i.id) : []);
		} catch {
			return new Set<string>();
		}
	});
</script>

{#if brief}
	<div class="recorded" data-testid="ai-recorded">
		<PlainNote {brief} {report} {cited} {reveal}>
			{#snippet small()}<span data-testid="ai-recorded-tag"
					>{SPACE}·{SPACE}{i18n.t.ai.recorded}</span
				>{/snippet}
		</PlainNote>
	</div>
{/if}

<style>
	.recorded {
		display: grid;
		gap: var(--space-2);
		text-align: left;
	}
</style>
