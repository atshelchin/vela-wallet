<!--
	@component
	How a value is known, shown next to it in words (never by colour alone):
	verified here, an RPC's answer, a third party's claim, a simulation's
	result, an inference, or inconclusive. The basis is decided in the core.

	The element's text is always "tag: detail", exactly; the icon adds none.
-->
<script lang="ts">
	import { colonOf, SEP } from '#lib/ui/sep.ts';
	import Icon from '#lib/ui/Icon.svelte';
	import { BASIS } from '#lib/ui/basis.ts';
	import { i18n } from '#lib/ui/i18n/index.svelte.ts';
	import MsgView from '#lib/ui/msg/Msg.svelte';
	import { msgText } from '#lib/ui/msg/render.ts';
	import type { Msg } from '#lib/ui/msg/types.ts';
	import type { Basis } from '#lib/core/inspect.ts';

	let {
		basis,
		compact = false,
		tagOnly = false
	}: {
		basis: Basis;
		compact?: boolean;
		/** Only the tag (a summary line); the full statement shows the detail. */
		tagOnly?: boolean;
	} = $props();

	// The detail as the core wrote it, and its message where it has one (core round 26: the basis
	// is worded in the reader's language; the English text only where no message is sent).
	const raw = $derived.by((): { detail: string; msg: Msg | null } => {
		const m = (x: unknown) => (x ?? null) as Msg | null;
		switch (basis.kind) {
			case 'Verified':
				return { detail: basis.how, msg: m(basis.how_msg) };
			case 'Rpc':
				return { detail: basis.rpc, msg: m(basis.rpc_msg) };
			case 'Claim':
				return { detail: basis.source, msg: m(basis.source_msg) };
			case 'Simulated':
				return { detail: basis.on, msg: m(basis.on_msg) };
			case 'Inference':
				return { detail: '', msg: null };
			case 'Inconclusive':
				return { detail: basis.reason, msg: m(basis.reason_msg) };
		}
	});
	const intl = $derived(i18n.locale.intl);
	const shown = $derived({
		tag: i18n.t.basis.tag[basis.kind],
		detail: raw.msg ? msgText(raw.msg, i18n.code, intl) : raw.detail,
		msg: raw.msg
	});
</script>

<span
	class="basis"
	class:compact
	data-basis={basis.kind}
	data-testid="basis"
	title={(compact || tagOnly) && shown.detail
		? `${shown.tag}${colonOf(i18n.code)}${shown.detail}`
		: undefined}
	><span class="tag"><Icon name={BASIS[basis.kind].icon} size={12} />{shown.tag}</span
	>{#if shown.detail && !tagOnly}<span class="detail" lang={shown.msg ? intl : 'en'}
			><span class="sr-only">{SEP}</span>{#if shown.msg}<MsgView
					msg={shown.msg}
					code={i18n.code}
					{intl}
				/>{:else}{shown.detail}{/if}</span
		>{/if}</span
>

<style>
	.basis {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.2rem 0.45rem;
		font-size: var(--text-xs);
		line-height: 1.45;
		color: var(--ink-3);
		max-width: 100%;
	}
	.tag {
		--c: var(--basis-inference);
		--bg: var(--basis-inference-bg);
		--ln: var(--basis-inference-line);
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0.05rem 0.45rem 0.05rem 0.35rem;
		border: 1px solid var(--ln);
		border-radius: 999px;
		background: var(--bg);
		color: var(--c);
		font-weight: 600;
		letter-spacing: 0.01em;
		white-space: nowrap;
	}
	[data-basis='Verified'] .tag {
		--c: var(--basis-verified);
		--bg: var(--basis-verified-bg);
		--ln: var(--basis-verified-line);
	}
	[data-basis='Rpc'] .tag {
		--c: var(--basis-rpc);
		--bg: var(--basis-rpc-bg);
		--ln: var(--basis-rpc-line);
	}
	[data-basis='Claim'] .tag {
		--c: var(--basis-claim);
		--bg: var(--basis-claim-bg);
		--ln: var(--basis-claim-line);
	}
	[data-basis='Simulated'] .tag {
		--c: var(--basis-simulated);
		--bg: var(--basis-simulated-bg);
		--ln: var(--basis-simulated-line);
	}
	[data-basis='Inference'] .tag {
		border-style: dashed;
	}
	[data-basis='Inconclusive'] .tag {
		--c: var(--basis-inconclusive);
		--bg: var(--basis-inconclusive-bg);
		--ln: var(--basis-inconclusive-line);
		border-style: dotted;
		border-width: 1.5px;
	}
	.detail {
		overflow-wrap: anywhere;
	}
	.compact {
		font-size: 0.7rem;
	}
</style>
