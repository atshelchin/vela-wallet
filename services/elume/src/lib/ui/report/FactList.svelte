<!--
	@component
	Facts as the core states them: label, value, and how the value is known.
	Each row is a <dt> followed by two <dd>s (value, then basis), so a value
	and its basis are always read together. Consecutive facts that rest on
	the same basis say it once, above them ("The next 6: read from the
	request"), instead of on every row.
-->
<script lang="ts">
	import Provenance from '#lib/components/Provenance.svelte';
	import Value from '../Value.svelte';
	import OriginalMark from '../OriginalMark.svelte';
	import { i18n } from '../i18n/index.svelte.ts';
	import { stepText } from '../i18n/steps.ts';
	import { localTime } from '../gist/render.ts';
	/** The core's time text ("2032-12-31 00:00:00 UTC (1988064000)"): its seconds, to show one local time. */
	const coreTime = (v: string) => {
		const m = /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d UTC \((\d{1,12})\)$/.exec(v.trim());
		return m ? Number(m[1]) : null;
	};
	import { useReport, type EvAt } from './context.svelte.ts';
	import type { Fact } from '#lib/core/inspect.ts';

	let { facts, at }: { facts: Fact[]; at?: EvAt } = $props();
	const report = useReport();
	/** A basis as a comparable key (its message's numbers may be 64-bit: bigint). */
	const keyOf = (b: unknown) =>
		JSON.stringify(b, (_, v) => (typeof v === 'bigint' ? v.toString() : v));
	/** Runs of facts on the same basis, in order. */
	const groups = $derived(
		facts.reduce<Fact[][]>((out, fact) => {
			const last = out[out.length - 1];
			if (last && keyOf(last[0].basis) === keyOf(fact.basis)) last.push(fact);
			else out.push([fact]);
			return out;
		}, [])
	);
</script>

<OriginalMark />
{#each groups as group, k (k)}
	{#if group.length > 1}
		<p class="group-basis">
			<span>{i18n.t.report.nextShare(group.length)}</span><Provenance basis={group[0].basis} />
		</p>
	{/if}
	<dl class="facts" lang="en">
		{#each group as fact, i (i)}
			<div class="row" data-ev={report?.id(at, fact.label, fact.value)}>
				<dt>{fact.label}</dt>
				<dd class="value">
					{#if coreTime(fact.value)}<span title={fact.value}
							>{localTime(coreTime(fact.value)!, i18n.locale.intl)}</span
						>{:else if stepText(fact.value, i18n.code)}<span>{stepText(fact.value, i18n.code)}</span
						><span class="orig" lang="en">{fact.value}</span>{:else}<Value
							value={fact.value}
							what={fact.label}
						/>{/if}
				</dd>
				{#if group.length === 1}<dd class="provenance"><Provenance basis={fact.basis} /></dd>{/if}
			</div>
		{/each}
	</dl>
{/each}

<style>
	.orig {
		display: block;
		color: var(--ink-3);
		font-size: var(--text-xs);
	}
	.group-basis {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem;
		margin-top: var(--space-2);
		color: var(--ink-3);
		font-size: var(--text-xs);
	}
	.facts {
		margin: 0;
		display: grid;
		container-type: inline-size;
	}
	.row {
		display: grid;
		grid-template-columns: minmax(7rem, 13rem) minmax(0, 1fr);
		column-gap: var(--space-5);
		row-gap: 0.2rem;
		padding: 0.5rem 0;
		border-top: 1px solid var(--line);
	}
	.row:first-child {
		border-top: 0;
		padding-top: 0.15rem;
	}
	dt {
		grid-row: span 2;
		font-size: var(--text-sm);
		font-weight: 560;
		color: var(--ink-2);
		overflow-wrap: anywhere;
		padding-top: 0.05rem;
	}
	dd {
		margin: 0;
		min-width: 0;
		grid-column: 2;
	}
	.value {
		color: var(--ink);
		overflow-wrap: anywhere;
		line-height: 1.5;
	}
	/* Wide enough: label, value and basis side by side, one line per fact where they fit. */
	@container (min-width: 40rem) {
		.row {
			grid-template-columns: minmax(6rem, 9.5rem) minmax(0, 1fr) minmax(8rem, 12.5rem);
			align-items: baseline;
		}
		dt {
			grid-row: auto;
		}
		.provenance {
			grid-column: 3;
		}
	}
	@container (max-width: 26rem) {
		.row {
			grid-template-columns: minmax(0, 1fr);
		}
		dt {
			grid-row: auto;
		}
		dd {
			grid-column: 1;
		}
	}
</style>
