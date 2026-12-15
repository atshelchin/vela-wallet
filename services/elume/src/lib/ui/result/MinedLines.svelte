<!--
	@component
	Statements about a transaction entered by its hash (`minedOf`), each the core's message in the
	reader's language with its grade's word (none where the basis is inconclusive).
-->
<script lang="ts">
	import Msg from '../msg/Msg.svelte';
	import { i18n } from '../i18n/index.svelte.ts';
	import { overviewWordsOf } from './words.ts';
	import type { MinedLine } from './mined.ts';

	let { lines, testid }: { lines: MinedLine[]; testid: string } = $props();
	const ow = $derived(overviewWordsOf(i18n.code));
</script>

{#each lines as l, i (i)}<p class="line" data-testid={testid} data-role={l.role}>
		<span><Msg msg={l.msg} code={i18n.code} intl={i18n.locale.intl} /></span>{#if l.grade}<span
				class="grade"
				data-grade={l.grade}>{ow.grade[l.grade]}</span
			>{/if}
	</p>{/each}

<style>
	.line {
		margin: 0;
		line-height: 1.5;
		overflow-wrap: anywhere;
	}
	.grade {
		margin-inline-start: 0.5em;
		font-size: var(--text-xs);
		color: var(--ink-3);
		white-space: nowrap;
	}
</style>
