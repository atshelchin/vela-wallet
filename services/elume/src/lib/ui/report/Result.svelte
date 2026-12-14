<!--
	@component
	The result of one inspection, the one component every page embeds
	(/inspect, /embed, the showcase): a live shell view, or a recorded
	report (a showcase snapshot, `ViewModel.result` as JSON, or a report
	alone). Above it, the page's actions; the request as pasted sits in
	the reading's step ⑤ ("Raw data").

	  <Result view={inspect.view} />                 live
	  <Result view={snapshot} />                     recorded
-->
<script lang="ts" module>
	import type { InspectView, Report as CoreReport } from '#lib/core/inspect.ts';

	/** A recorded report in any of the shapes the app writes. */
	export type Recorded =
		| {
				version: number;
				request: string;
				report: unknown;
				input?: { chain?: string | null; at?: string | null; appData?: string | null };
		  }
		| { kind: 'Empty' | 'Failed' | 'Classified'; value?: unknown }
		| CoreReport;

	/** The view the report components read, from a live view or a recording. */
	export function asView(value: InspectView | Recorded, request = ''): InspectView {
		const v = value as Record<string, unknown>;
		const base = {
			input: request,
			chain: '',
			rpc: '',
			compile_mode: { kind: 'TrustChannel' },
			auditors: '',
			app_data: '',
			at_block: '',
			settings_error: null,
			can_inspect: false,
			stale: false
		};
		if ('result' in v && 'input' in v) return value as InspectView;
		if ('version' in v && 'report' in v) {
			const input = (v.input ?? {}) as {
				chain?: string | null;
				at?: string | null;
				appData?: string | null;
			};
			return {
				...base,
				input: (v.request as string) ?? request,
				chain: input.chain ?? '',
				at_block: input.at ?? '',
				app_data: input.appData ?? '',
				result: v.report
			} as unknown as InspectView;
		}
		if (v.kind === 'Empty' || v.kind === 'Failed' || v.kind === 'Classified') {
			return { ...base, result: value } as unknown as InspectView;
		}
		return { ...base, result: { kind: 'Classified', value } } as unknown as InspectView;
	}
</script>

<script lang="ts">
	import { tick, type Snippet } from 'svelte';
	import type { Explainer } from '../ai/explainer.svelte.ts';
	import Report, { type ReportOpen } from './Report.svelte';
	import type { ChainChoice, ChainOrigin } from './network.ts';
	import { provideIdPrefix } from './ids.ts';
	import { i18n } from '../i18n/index.svelte.ts';
	import { recordingOf } from '../ai/recorded.ts';

	let {
		view,
		request,
		actions,
		explainer,
		initial = null,
		embedded = false,
		onchain,
		onrequest,
		idPrefix = '',
		chainOrigin,
		at,
		onat,
		onmoment,
		onexample
	}: {
		view: InspectView | Recorded;
		/** The request as pasted, when the view does not carry it. */
		request?: string;
		/** The page's small actions, beside the switch (edit, copy link). */
		actions?: Snippet;
		explainer?: Explainer;
		initial?: ReportOpen | null;
		embedded?: boolean;
		/** Runs the request again on a chosen network (a live view only). */
		onchain?: (choice: ChainChoice) => void;
		/** Reads another request (call data wrapped into a transaction; a live view only). */
		onrequest?: (request: string) => void;
		/** Loads an example (from an input that is not a request). */
		onexample?: () => void;
		/** Where a network the request does not name came from (default: a recording's, or a link's). */
		chainOrigin?: ChainOrigin;
		/** The historical state (block or transaction) the shown result was read at (a live view only). */
		at?: string;
		/** Drops `at` and reads the request again on the latest state. */
		onat?: () => void;
		/** A transaction entered by its hash: runs it again at the other moment. */
		onmoment?: (moment: 'BeforeMined' | 'Now') => void;
		/** Prefixes every element id it renders (a page showing two results). */
		idPrefix?: string;
	} = $props();

	// svelte-ignore state_referenced_locally
	provideIdPrefix(idPrefix);
	const live = $derived(asView(view, request));
	/** A showcase snapshot's recorded explanation, in this language (else English). */
	const recordedNote = $derived(
		recordingOf(
			(view as { explanations?: Record<string, { explanation?: unknown; recordedAt?: string }> })
				.explanations,
			i18n.code
		)
	);
	/** A recording (not a live shell view). */
	const recorded = $derived(!('result' in (view as object) && 'input' in (view as object)));
	/** An input that is not a request: no edit/link/mode bar over its explanation. */
	const failed = $derived(live.result.kind === 'Failed');
	let report: ReturnType<typeof Report> | undefined = $state();

	/** An evidence id cited elsewhere: Pro, then its row. */
	export async function revealEvidence(id: string) {
		await tick();
		return report?.revealEvidence(id) ?? false;
	}
</script>

<div class="result" data-testid="result">
	<!-- Contract 6: one page, no modes. Only the edit/copy pair above it. -->
	{#if actions && !failed}
		<div class="top">{@render actions()}</div>
	{/if}
	<div class="body">
		<div class="reading">
			<Report
				bind:this={report}
				view={live}
				{explainer}
				{initial}
				{embedded}
				{onchain}
				{onrequest}
				chainOrigin={chainOrigin ?? (recorded ? 'recorded' : 'link')}
				{recordedNote}
				example={(view as { meta?: { constructed?: boolean } }).meta?.constructed === true}
				{at}
				{onat}
				{onmoment}
				{onexample}
			/>
		</div>
	</div>
</div>

<style>
	.result {
		display: grid;
		gap: var(--space-2);
		width: 100%;
		max-width: 40rem;
		margin: 0 auto;
		min-width: 0;
		/* The report lays itself out by the width it is given (Report.svelte). */
		container: result / inline-size;
	}
	/* A wide screen with the AI's block: room for it beside the card and the steps. */
	@media (min-width: 1100px) {
		.result:has(:global([data-testid='ai-block'])) {
			max-width: 68rem;
		}
	}
	.top {
		display: flex;
		justify-content: flex-end;
		align-items: center;
		gap: var(--space-2);
		min-height: 2rem;
	}
	.body {
		display: grid;
		gap: var(--space-4);
		min-width: 0;
	}
	.reading {
		min-width: 0;
	}
</style>
