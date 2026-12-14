<!--
	@component
	What a typed-data signature permits, in parts that never mix: what is
	signed (the digest, computed in the core, and the format), each permission
	it grants (its values, then what it lets someone do), the risks read from
	the message, and what cannot be told from the request. Every value says how
	it is known; which is which is decided in the core.
-->
<script lang="ts">
	import { colonOf, SEP } from '#lib/ui/sep.ts';
	import Provenance from '#lib/components/Provenance.svelte';
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import FactList from '#lib/ui/report/FactList.svelte';
	import FindingList from '#lib/ui/report/FindingList.svelte';
	import Panel from '#lib/ui/report/Panel.svelte';
	import Pending from '#lib/ui/report/Pending.svelte';
	import Text from '#lib/ui/Text.svelte';
	import Value from '#lib/ui/Value.svelte';
	import { useReport, type EvAt } from '#lib/ui/report/context.svelte.ts';
	import type { Fact, Finding, SignatureSection } from '#lib/core/inspect.ts';

	let { section }: { section: SignatureSection } = $props();
	const t = $derived(i18n.t);
	const report = useReport();

	const SIG: EvAt = { section: 'Signature' };
	const CHAIN: EvAt = { section: 'Read from the chain' };
	const APP: EvAt = { section: 'App data' };
	const hookLabel = (phase: string) =>
		`Hook ${phase === 'pre' ? 'before the trades' : phase === 'post' ? 'after the trades' : phase}`;

	const parts = $derived(
		t.signature.meta(
			section.grants.length,
			!!section.chain,
			!!section.app_data,
			section.unknowns.length > 0
		)
	);
</script>

{#snippet facts(items: Fact[], at: EvAt)}
	<FactList facts={items} {at} />
{/snippet}

{#snippet findings(
	title: string,
	items: Finding[],
	empty: string,
	testid: string,
	at: EvAt,
	tone: 'plain' | 'risk' | 'unknown' | 'effect' = 'plain'
)}
	<section class="group" data-testid={testid}>
		<h4 class="group-h">{title}</h4>
		{#if items.length === 0}
			<p class="none">{empty}</p>
		{:else}
			<FindingList {items} {at} {tone} />
		{/if}
	</section>
{/snippet}

<Panel id="signature" testid="signature" title={t.report.panel.signature}>
	{#snippet meta()}{#each parts as part, i (part)}{#if i > 0}<span aria-hidden="true">
					·
				</span>{/if}{part}{/each}{/snippet}

	<section class="group" data-testid="signed">
		<h4 class="group-h">{t.signature.signed}</h4>
		{#if section.facts.length === 0}
			<p class="none">{t.signature.notComputed}</p>
		{:else}
			{@render facts(section.facts, SIG)}
		{/if}
	</section>

	<section class="group" data-testid="grants">
		<h4 class="group-h">{t.signature.grants}</h4>
		{#if section.grants.length === 0}
			<p class="none">{t.signature.noneInterpreted}</p>
		{:else}
			{#each section.grants as grant, i (i)}
				{@const at = { section: `Signature: ${grant.title}` }}
				<section class="grant" data-testid="grant">
					<h5>{grant.title}</h5>
					{@render facts(grant.rows, at)}
					<p
						class="meaning"
						data-testid="meaning"
						data-ev={report?.id(at, grant.meaning.title, grant.meaning.detail)}
					>
						<strong>{grant.meaning.title}</strong><span class="sr-only">{SEP}</span>
						<span class="detail"><Text text={grant.meaning.detail} /></span>
						<Provenance basis={grant.meaning.basis} />
					</p>
				</section>
			{/each}
		{/if}
	</section>

	{@render findings(t.signature.risks, section.risks, t.signature.noRisks, 'risks', SIG, 'risk')}
	{#if section.chain}
		<section class="group" data-testid="chain">
			<h4 class="group-h">{t.signature.chain}</h4>
			{#if section.chain.skipped}
				<p class="none" data-testid="chain-skipped">{t.signature.notRead(section.chain.skipped)}</p>
			{:else if section.chain.status.kind === 'Pending'}
				<Pending step={section.chain.status.step} />
			{:else}
				{#if section.chain.facts.length > 0}
					{@render facts(section.chain.facts, CHAIN)}
				{/if}
				{@render findings(
					t.signature.chainFindings,
					section.chain.findings,
					t.signature.nothingStops,
					'chain-findings',
					CHAIN
				)}
			{/if}
		</section>
	{/if}

	{#if section.app_data}
		{@const app = section.app_data}
		<section class="group" data-testid="app-data">
			<h4 class="group-h">{t.signature.appData}</h4>
			{#if app.requests.length > 0}
				<h5>{t.signature.askedOutside}</h5>
				{@render facts(app.requests, { section: 'App data', prefix: 'Asked outside: ' })}
			{/if}
			{#if app.status.kind === 'Pending'}
				<Pending step={app.status.step} />
			{:else}
				{@render facts(app.facts, APP)}
				{#each app.hooks as hook, i (i)}
					{@const label = hookLabel(hook.phase)}
					<section
						class="grant"
						data-testid="hook"
						data-ev={report?.id(
							APP,
							label,
							`target ${hook.target}; gas limit ${hook.gas_limit}; call data ${hook.data}${hook.dapp_id ? `; from ${hook.dapp_id}` : ''}`
						)}
					>
						<h5>
							{hook.phase === 'pre' ? t.signature.before : t.signature.after}{colonOf(
								i18n.code
							)}<Value value={hook.target} what={t.common.hookTarget} />
						</h5>
						<p class="hook">
							{t.report.hookLine(hook.gas_limit)}
							<Value
								value={hook.data}
								what={t.common.callData}
							/>{#if hook.dapp_id}{t.report.hookFrom(hook.dapp_id)}{/if}
						</p>
						{#if hook.findings.length > 0}
							<FindingList
								items={hook.findings}
								at={{ section: 'App data', prefix: `${label}: ` }}
							/>
						{/if}
					</section>
				{/each}
				{#if app.risks.length > 0}
					{@render findings(t.signature.appRisks, app.risks, '', 'app-data-risks', APP, 'risk')}
				{/if}
				{#if app.undetermined.length > 0}
					{@render findings(
						t.signature.undetermined,
						app.undetermined,
						'',
						'app-data-undetermined',
						APP,
						'unknown'
					)}
				{/if}
			{/if}
		</section>
	{/if}

	{#if section.effects.length > 0}
		{@render findings(t.signature.effects, section.effects, '', 'effects', SIG, 'effect')}
	{/if}

	{@render findings(
		t.signature.unknowns,
		section.unknowns,
		t.signature.nothingListed,
		'unknowns',
		SIG,
		'unknown'
	)}
</Panel>

<style>
	.grant {
		margin: var(--space-3) 0 var(--space-4);
		padding: var(--space-4);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface-2);
	}
	h5 {
		margin: 0 0 var(--space-2);
		font-size: var(--text-base);
		font-weight: 620;
		overflow-wrap: anywhere;
	}
	.meaning {
		display: grid;
		gap: 0.3rem;
		margin-top: var(--space-3);
		padding-top: var(--space-3);
		border-top: 1px dashed var(--line-strong);
	}
	.meaning .detail {
		color: var(--ink-2);
		overflow-wrap: anywhere;
	}
	.hook {
		color: var(--ink-2);
		margin-bottom: var(--space-2);
		overflow-wrap: anywhere;
	}
</style>
