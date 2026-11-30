<script lang="ts">
	import type { ElumeBlockView, ElumeViewLine } from '#lib/elume/block.ts';

	/**
	 * Spec 110 I2: the explained block — Elume's words, drawn as Elume's (a
	 * quoted block under "Elume says", each line with Elume's own grade),
	 * never as the wallet's. It decides nothing and holds nothing: no button
	 * of the sheet waits for it, and what it says to watch is its own line.
	 * Folded (`#lib/elume/block.ts`): on the form at most one quiet line; on
	 * the waiting status the one-sentence summary open and the rest behind
	 * "More from Elume".
	 */
	interface Props {
		view: ElumeBlockView;
		/** The form's offer: sign in, in this press. */
		onexplain?: () => void;
	}

	let { view, onexplain }: Props = $props();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- every link here is Elume's own page, on another origin -->

{#snippet graded(line: ElumeViewLine, testid: string)}
	<li class="line" data-testid={testid} data-grade={line.grade}>
		<span class="text">{line.text}</span>
		<span class="grade" data-testid="elume-grade">{line.gradeLabel}</span>
	</li>
{/snippet}

{#if view.kind === 'offer'}
	<div class="offer" data-testid="elume-offer">
		<button
			type="button"
			class="explain"
			data-testid="elume-explain"
			disabled={view.busy}
			aria-busy={view.busy}
			onclick={() => onexplain?.()}
		>
			{view.action}
		</button>
		<p class="note">{view.note}</p>
		{#if view.failed}
			<p class="failed" role="status" data-testid="elume-failed">{view.failed}</p>
		{/if}
	</div>
{:else if view.kind === 'note'}
	<p class="quiet" role="status" data-testid="elume-note">{view.text}</p>
{:else if view.kind === 'waiting'}
	<p class="quiet" role="status" data-testid="elume-waiting">{view.text}</p>
{:else if view.kind === 'shown'}
	<section class="block" data-testid="elume-block" data-tone={view.tone} aria-label={view.says}>
		<p class="says">{view.says}</p>
		{#if view.warning}
			<p class="watch" data-testid="elume-watch">{view.warning}</p>
		{/if}
		<ul class="lines">
			{#if view.plain}{@render graded(view.plain, 'elume-plain')}{/if}
		</ul>
		{#if view.lines.length > 0}
			{#if view.plain}
				<details class="more">
					<summary data-testid="elume-more">{view.more}</summary>
					<ul class="lines">
						{#each view.lines as line, i (i)}{@render graded(line, 'elume-line')}{/each}
					</ul>
				</details>
			{:else}
				<ul class="lines">
					{#each view.lines as line, i (i)}{@render graded(line, 'elume-line')}{/each}
				</ul>
			{/if}
		{/if}
		<a
			class="read"
			href={view.read.url}
			target="_blank"
			rel="noopener noreferrer"
			data-testid="elume-read">{view.read.label}</a
		>
	</section>
{:else if view.kind === 'link'}
	<p class="quiet" data-testid="elume-link">
		{#if view.text}<span data-testid="elume-link-text">{view.text}</span>{/if}
		<a
			class="read"
			href={view.read.url}
			target="_blank"
			rel="noopener noreferrer"
			data-testid="elume-read">{view.read.label}</a
		>
	</p>
{/if}

<style>
	.offer {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-xs);
	}
	.explain {
		appearance: none;
		border: none;
		background: none;
		padding: var(--space-xs) var(--space-sm);
		font: inherit;
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		font-weight: var(--weight-medium);
		color: var(--color-fg-base);
		text-decoration: underline;
		cursor: pointer;
	}
	.explain:disabled {
		color: var(--color-fg-muted);
		text-decoration: none;
		cursor: default;
	}
	.note,
	.failed,
	.quiet {
		margin: 0;
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		color: var(--color-fg-muted);
		text-align: center;
	}
	.failed {
		color: var(--color-fg-base);
	}
	.quiet {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--space-xs) var(--space-sm);
	}

	/* Elume's words, quoted: never drawn as the wallet's. */
	.block {
		display: flex;
		flex-direction: column;
		gap: var(--space-sm);
		padding: var(--space-md) var(--space-lg);
		border-left: var(--border-emphasis) solid var(--color-border-strong);
		border-radius: var(--radius-md);
		background: var(--color-bg-sunken);
		text-align: start;
	}
	.block[data-tone='caution'] {
		border-left-color: var(--color-warning-border);
	}
	.says {
		margin: 0;
		font-size: calc(var(--text-xs) * var(--text-scale, 1));
		font-weight: var(--weight-semibold);
		color: var(--color-fg-muted);
	}
	.watch {
		margin: 0;
		padding: var(--space-xs) var(--space-sm);
		border-radius: var(--radius-sm);
		background: var(--color-warning-soft);
		color: var(--color-fg-base);
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
	}
	.lines {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: var(--space-sm);
	}
	.line {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: var(--space-sm);
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		color: var(--color-fg-base);
	}
	.text {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.grade {
		flex: none;
		padding: 0 var(--space-sm);
		border: var(--border-hairline) solid var(--color-border-base);
		border-radius: var(--radius-full);
		font-size: calc(var(--text-xs) * var(--text-scale, 1));
		color: var(--color-fg-muted);
		white-space: nowrap;
	}
	.more summary {
		cursor: pointer;
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		color: var(--color-fg-muted);
	}
	.more[open] summary {
		margin-bottom: var(--space-sm);
	}
	.read {
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		color: var(--color-fg-base);
		text-decoration: underline;
	}
	.block .read {
		align-self: flex-start;
	}
</style>
