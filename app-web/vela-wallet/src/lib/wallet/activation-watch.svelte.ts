/**
 * Spec 111 "Activate": what the home's card stands on, for the account on
 * screen — its activation on Ethereum and the activation's live quote.
 *
 * Two reads, neither of them a judgement: `eth_getCode` on chain 1, asked of
 * two independent providers (`readActivation`, the core's
 * `activationFromAnswers`), and the fee core's quote of the activation call
 * (`activationCall`: zero value to the account itself) — the SAME question
 * the send asks when it opens as the activation: initCode from every founding
 * key (the fee executor builds it from the stored key set), the coin left to
 * the machine (`autoFeeToken`, so an account holding only a stablecoin the
 * relay takes is priced in it) and the person's own speed (`tier`, the speed
 * the send prices at). The quote is a live session: it prices again once a
 * block, and the card follows its view, never a first answer frozen on
 * screen. Whether Activate is shown — some coin's balance covers its fee —
 * is the core's (`activateCard`). A wallet the device knows as active is not
 * read again (Active is permanent); `unknown` draws no card and is read again
 * on the next `follow`.
 */
import { activateCard, activationCall } from '#lib/core/kernels.ts';
import type { ActivateCard } from '#lib/core/generated/ActivateCard.ts';
import type { Activation } from '#lib/core/generated/Activation.ts';
import type { FeeTier } from '#lib/core/generated/FeeTier.ts';
import type { FeeView } from '#lib/core/generated/FeeView.ts';
import { FeeQuote } from '#lib/flows/core/fee-quote.svelte.ts';
import { ACTIVATION_CHAIN_ID, readActivation } from '#lib/services/activation.ts';

/** The reads, so a test can stand in for the chain. */
export interface ActivationReads {
	activation(address: string, known: boolean): Promise<Activation>;
	/** Price the activation of `address` (again). Resolves when the first quote settles. */
	quote(address: string, publicKeyHex: string | undefined, tier: FeeTier): Promise<void>;
	/** The quote's view as it stands now — reactive; `null` before one was asked. */
	feeView(): FeeView | null;
	dispose?(): void;
}

function liveReads(): ActivationReads {
	const quote = new FeeQuote();
	let asked = false;
	return {
		activation: (address, known) => readActivation(address, known),
		async quote(address, publicKeyHex, tier) {
			asked = true;
			const call = activationCall(address);
			await quote.requestQuote({
				chainId: ACTIVATION_CHAIN_ID,
				account: address,
				calls: [{ to: call.to, value: call.value_wei, data: call.data }],
				feeToken: null,
				autoFeeToken: true,
				publicKeyHex,
				tier
			});
		},
		feeView: () => (asked ? quote.view : null),
		dispose: () => quote.dispose()
	};
}

export class ActivationWatch {
	activation = $state<Activation | null>(null);
	address = $state('');
	/** The quote was asked for the account on screen. */
	#quoted = $state(false);
	#reads: ActivationReads | null;
	#seq = 0;

	constructor(reads?: ActivationReads) {
		this.#reads = reads ?? null;
	}

	/** The card the core says to draw, or `null` (active, unknown, not read yet). */
	get card(): ActivateCard | null {
		if (this.activation === null || this.address === '') return null;
		const view = this.#quoted ? (this.#reads?.feeView() ?? null) : null;
		return activateCard(this.activation, this.address, view);
	}

	/**
	 * Read again for `address`: its activation, then — only while it is not
	 * active — price the activation at `tier`. A newer `follow` wins; an
	 * older one's answers are dropped.
	 */
	async follow(
		address: string,
		publicKeyHex: string | undefined,
		known: boolean,
		tier: FeeTier = 'standard'
	): Promise<void> {
		const seq = ++this.#seq;
		if (address !== this.address) {
			this.address = address;
			this.activation = null;
			this.#quoted = false;
		}
		if (address === '') return;
		this.#reads ??= liveReads();
		const reads = this.#reads;
		const activation = await reads.activation(address, known);
		if (seq !== this.#seq) return;
		this.activation = activation;
		if (activation !== 'not_active') return;
		this.#quoted = true;
		await reads.quote(address, publicKeyHex, tier);
	}

	dispose(): void {
		this.#seq += 1;
		this.#reads?.dispose?.();
		this.#reads = null;
	}
}
