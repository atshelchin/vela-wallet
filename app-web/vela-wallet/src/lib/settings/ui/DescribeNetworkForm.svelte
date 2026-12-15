<script lang="ts">
	/**
	 * Spec 111 B3 — a network Vela does not ship, described by the person.
	 *
	 * Nothing about a network is looked up any more: its chain ID, name, coin,
	 * RPC and explorer are what the person types here, and the core checks
	 * them (`chain_described`): the RPC must answer for that chain, and Vela's
	 * contracts must be there. Shared by Settings' wizard and the add-token
	 * sheet's network tab.
	 *
	 * The words are the core's (`network_describe_form()`), and so is what is
	 * wrong with a field (`network_describe_issues()`, keys under
	 * `settingsModals.addNetwork.describe.*`): a field says its error once it
	 * holds something, and every field says its own on a press of the button —
	 * which then sends nothing. The core's issues are advisory, and the RPC is
	 * the one field the wizard words itself: a missing or refused RPC goes to
	 * the check, whose stop asks for one in its own field and re-checks
	 * (`noRpcEndpoint`) — so the form neither says nor blocks on it.
	 */
	import Button from '#lib/ui/Button.svelte';
	import { networkDescribeIssues } from '#lib/core/kernels.ts';
	import type { NetworkDescribeField, NetworkDescribeIssue } from '#lib/core/network-describe.ts';
	import type { DescribeNetworkWords } from '../messages';
	import type { NetworkDescribed } from '../net-events';

	interface Props {
		words: DescribeNetworkWords;
		/** Absent: the gallery's pure picture. */
		ondescribe?: (network: NetworkDescribed) => void;
		/** Stands in for the core's rule in tests. */
		issuesOf?: typeof networkDescribeIssues;
	}

	let { words, ondescribe, issuesOf = networkDescribeIssues }: Props = $props();

	let chainId = $state('');
	let name = $state('');
	let symbol = $state('');
	let rpcUrl = $state('');
	let explorer = $state('');
	/** The button was pressed: every field says its error, empty ones too. */
	let pressed = $state(false);

	const id = $props.id();

	/**
	 * The core's issues for what is typed now — none when it cannot be asked —
	 * less the RPC's, which are the wizard's to say.
	 */
	const issues = $derived.by((): NetworkDescribeIssue[] => {
		try {
			return issuesOf({
				chainId,
				name,
				nativeSymbol: symbol,
				rpcUrl,
				explorerUrl: explorer
			}).filter((issue) => issue.field !== 'rpc_url');
		} catch {
			return [];
		}
	});

	const typed: Record<NetworkDescribeField, () => string> = {
		chain_id: () => chainId,
		name: () => name,
		native_symbol: () => symbol,
		rpc_url: () => rpcUrl,
		explorer_url: () => explorer
	};

	/** A field's error, in the person's language — once it is worth saying. */
	function errorOf(field: NetworkDescribeField): string | undefined {
		if (!pressed && typed[field]().trim() === '') return undefined;
		const issue = issues.find((candidate) => candidate.field === field);
		return issue === undefined ? undefined : (words.issues[issue.key] ?? issue.key);
	}

	function send() {
		pressed = true;
		if (issues.length > 0) return;
		ondescribe?.({
			chain_id: Number(chainId.trim()),
			name: name.trim(),
			native_symbol: symbol.trim(),
			rpc_url: rpcUrl.trim(),
			explorer_url: explorer.trim()
		});
	}
</script>

{#snippet field(
	key: NetworkDescribeField,
	label: string,
	input: { type: string; inputmode?: 'numeric' | 'url' | 'text'; caps?: boolean },
	value: string,
	set: (next: string) => void
)}
	{@const error = errorOf(key)}
	<label class="field">
		<span class="label">{label}</span>
		<input
			type={input.type}
			inputmode={input.inputmode}
			autocomplete="off"
			spellcheck="false"
			autocapitalize={input.caps ? 'characters' : undefined}
			class:invalid={error !== undefined}
			aria-invalid={error !== undefined}
			aria-describedby={error !== undefined ? `${id}-${key}` : undefined}
			data-field={key}
			{value}
			oninput={(event) => set(event.currentTarget.value)}
		/>
		{#if error !== undefined}
			<span class="error" id="{id}-{key}" data-testid="describe-error-{key}">{error}</span>
		{/if}
	</label>
{/snippet}

<form
	class="describe"
	data-testid="describe-network"
	novalidate
	onsubmit={(event) => {
		event.preventDefault();
		send();
	}}
>
	<div class="intro">
		<h3 class="title">{words.title}</h3>
		<p class="body">{words.body}</p>
	</div>
	{@render field(
		'chain_id',
		words.chainId,
		{ type: 'text', inputmode: 'numeric' },
		chainId,
		(next) => (chainId = next)
	)}
	{@render field('name', words.name, { type: 'text' }, name, (next) => (name = next))}
	{@render field(
		'native_symbol',
		words.symbol,
		{ type: 'text', caps: true },
		symbol,
		(next) => (symbol = next)
	)}
	{@render field(
		'rpc_url',
		words.rpcUrl,
		{ type: 'url', inputmode: 'url' },
		rpcUrl,
		(next) => (rpcUrl = next)
	)}
	{@render field(
		'explorer_url',
		words.explorer,
		{ type: 'url', inputmode: 'url' },
		explorer,
		(next) => (explorer = next)
	)}
	<Button variant="primary" shape="rounded" testid="describe-network-check" onclick={send}>
		{words.check}
	</Button>
</form>

<style>
	.describe {
		display: flex;
		flex-direction: column;
		gap: var(--space-lg);
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: var(--space-xs);
	}

	.label {
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		font-weight: var(--weight-semibold);
		color: var(--color-fg-subtle);
	}

	input {
		min-height: var(--size-control-md);
		padding-inline: var(--space-lg);
		border: none;
		border-radius: var(--radius-lg);
		background: var(--color-bg-raised);
		font-family: var(--font-ui);
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		color: var(--color-fg-base);
		outline: none;
	}

	input.invalid {
		outline: var(--border-hairline) solid var(--color-error-base);
	}

	.intro {
		display: flex;
		flex-direction: column;
		gap: var(--space-xs);
	}

	.title {
		margin: 0;
		font-size: calc(var(--text-base) * var(--text-scale, 1));
		font-weight: var(--weight-semibold);
		color: var(--color-fg-base);
	}

	.body {
		margin: 0;
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		line-height: var(--leading-normal);
		color: var(--color-fg-muted);
	}

	.error {
		font-size: calc(var(--text-sm) * var(--text-scale, 1));
		color: var(--color-error-base);
	}
</style>
