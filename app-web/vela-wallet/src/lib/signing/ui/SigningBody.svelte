<script lang="ts">
	import AgentAdviceCard from './AgentAdviceCard.svelte';
	import BlockList from './BlockList.svelte';
	import FeeRow from './FeeRow.svelte';
	import HandoffCard from './HandoffCard.svelte';
	import SignerRow from './SignerRow.svelte';
	import SigningAction from './SigningAction.svelte';
	import TechDetails from './TechDetails.svelte';
	import type { SigningModel } from '../model';

	/**
	 * Everything below the dApp header, shared by the phone sheet and the
	 * desktop third column: blocks, then the fixed footer (technical details →
	 * fee → signer → confirm). The two shells differ in chrome, never in what
	 * they say about a transaction — that is the whole point of one renderer.
	 *
	 * PR 3 device round: the confirm is `SigningAction`, and a host with a foot
	 * outside its scroll draws it there itself (`pinned` — the phone sheet and
	 * the centred card), so the body can grow and scroll without moving it.
	 *
	 * Spec 102 (D4): an account that reviews and signs on a trusted page gets
	 * the hand-off card in place of the preview and the confirm. The fee row —
	 * its speed control and fee-coin picker — and the signing account stay
	 * above the card: the fee is chosen here before the page opens (D-18), and
	 * the card does not say it again.
	 */
	interface Props {
		model: SigningModel;
		onconfirm?: () => void;
		/** `leg`: the batch leg whose card was tapped; absent = the single approval. */
		onchip?: (id: string, leg?: number) => void;
		oncustom?: (text: string, leg?: number) => void;
		onfee?: () => void;
		onfeepick?: (id: string) => void;
		/** Spec 069: fold / unfold the speed control, and a one-shot pick. */
		onspeed?: () => void;
		onspeedpick?: (id: string) => void;
		/** Spec 079: the fee row's refresh control. */
		onfeerefresh?: () => void;
		/** Spec 081: the way out of a refused request. */
		onclose?: () => void;
		/** Spec 111: Try again on the activation gate's refusal. */
		onretry?: () => void;
		/** Spec 102 (D4): Open on the hand-off card — the apps' only; absent on the web. */
		onopenpage?: () => void;
		/** cs-10: the message has, or has not, been read to its end. */
		onmessageunread?: (unread: boolean) => void;
		/** dapp-15: "Check again" on the verdict's could-not-check line. */
		onrecheck?: () => void;
		/** Spec 110 step 3: "Try again" on the signing page's failed check. */
		onretrycheck?: () => void;
		/** Spec 110 D3: the person takes the recovery the core offers. */
		onrecovery?: () => void;
		/**
		 * The host draws the action (`SigningAction`) in its own pinned foot:
		 * nothing is drawn after the signing account here.
		 */
		pinned?: boolean;
	}

	let {
		model,
		pinned = false,
		onconfirm,
		onclose,
		onretry,
		onchip,
		oncustom,
		onfee,
		onfeepick,
		onspeed,
		onspeedpick,
		onfeerefresh,
		onopenpage,
		onmessageunread,
		onrecheck,
		onretrycheck,
		onrecovery
	}: Props = $props();

	// cs29 ships the disclosure open; anything after that is the person's call.
	let techOverride = $state<boolean | undefined>();
	const techOpen = $derived(techOverride ?? model.techOpen);
</script>

{#if model.handoff}
	<!-- Spec 102 (D4): reviewed on the trusted page — a hand-off, not a preview. -->
	<div class="footer handoff">
		<FeeRow
			fee={model.fee}
			ontoggle={onfee}
			onpick={onfeepick}
			{onspeed}
			{onspeedpick}
			onrefresh={onfeerefresh}
		/>
		<SignerRow
			label={model.signer.label}
			name={model.signer.name}
			identiconSvg={model.signer.identiconSvg}
			address={model.signer.address}
		/>
	</div>
	<HandoffCard handoff={model.handoff} onopen={onopenpage} />
{:else}
	<div class="blocks">
		<BlockList blocks={model.blocks} {onchip} {oncustom} {onmessageunread} {onrecheck} />
	</div>

	{#if model.advice}
		<!-- The AI agent's opinion: its own card, under Vela's lines, over the fee. -->
		<div class="advice">
			<AgentAdviceCard card={model.advice} />
		</div>
	{/if}

	<!-- The short sheet of a message keeps nothing under its line but the
	     button, which a pinned host draws in its own foot. -->
	{#if model.signthis === undefined || model.fee.kind !== 'hidden' || !pinned}
		<div class="footer">
			<!-- Spec 110 step 3: the short sheet keeps no technical details and no
		     signing-account row — the page reads the bytes and names the account. -->
			{#if model.signthis === undefined}
				<TechDetails
					tech={model.tech}
					open={techOpen}
					ontoggle={() => (techOverride = !techOpen)}
				/>
			{/if}
			{#if !model.dismissOnly && (model.signthis === undefined || model.fee.kind !== 'hidden')}
				<FeeRow
					fee={model.fee}
					ontoggle={onfee}
					onpick={onfeepick}
					{onspeed}
					{onspeedpick}
					onrefresh={onfeerefresh}
				/>
			{/if}
			{#if model.signthis === undefined}
				<SignerRow
					label={model.signer.label}
					name={model.signer.name}
					identiconSvg={model.signer.identiconSvg}
					address={model.signer.address}
				/>
			{/if}
			{#if !pinned}
				<SigningAction {model} {onconfirm} {onclose} {onretry} {onretrycheck} {onrecovery} />
			{/if}
		</div>
	{/if}
{/if}

<style>
	.blocks {
		display: flex;
		flex-direction: column;
		gap: var(--space-xl);
		padding-block: var(--space-xl);
	}

	.advice {
		padding-bottom: var(--space-xl);
	}

	.footer {
		display: flex;
		flex-direction: column;
		gap: var(--space-lg);
		padding-top: var(--space-md);
		border-top: var(--border-hairline) solid var(--color-border-base);
	}

	/* No preview above: the rows start where the blocks would have. */
	.footer.handoff {
		padding-top: var(--space-xl);
	}
</style>
