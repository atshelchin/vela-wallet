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
 * on the next `follow` — except the wallet's own Save on its way
 * (`deployment_pending`): the card says it is confirming on Ethereum, with no
 * Save button, nothing is priced, and the watch reads again once a block
 * until the pool proves it (no card) or it lapses (Save again, said so).
 */
import { activateCard, activationCall } from '#lib/core/kernels.ts';
import type { ActivateCard } from '#lib/core/generated/ActivateCard.ts';
import type { Activation } from '#lib/core/generated/Activation.ts';
import type { ActivationReading } from '#lib/core/generated/ActivationReading.ts';
import type { FeeTier } from '#lib/core/generated/FeeTier.ts';
import type { FeeView } from '#lib/core/generated/FeeView.ts';
import { FeeQuote } from '#lib/flows/core/fee-quote.svelte.ts';
import { ACTIVATION_CHAIN_ID, readActivationReading } from '#lib/services/activation.ts';

/** While the wallet's own Save is confirming, read again this often: one Ethereum block. */
export const CONFIRMING_READ_MS = 12_000;

/** The reads, so a test can stand in for the chain. */
export interface ActivationReads {
	/** The core's ruling on the activation (`readActivationReading`). */
	reading(address: string, known: boolean): Promise<ActivationReading>;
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
		reading: (address, known) => readActivationReading(address, known),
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
	/** The core's last ruling for the account on screen; `null` before one. */
	reading = $state<ActivationReading | null>(null);
	address = $state('');
	/** The quote was asked for the account on screen. */
	#quoted = $state(false);
	#reads: ActivationReads | null;
	#seq = 0;
	#again: ReturnType<typeof setTimeout> | null = null;

	constructor(reads?: ActivationReads) {
		this.#reads = reads ?? null;
	}

	/** The activation the last read learned; `null` before one. */
	get activation(): Activation | null {
		return this.reading?.activation ?? null;
	}

	/**
	 * The card the core says to draw, or `null` (active, unknown, not read
	 * yet) — confirming while the wallet's own Save is on its way.
	 */
	get card(): ActivateCard | null {
		if (this.reading === null || this.address === '') return null;
		const view = this.#quoted ? (this.#reads?.feeView() ?? null) : null;
		return activateCard(this.reading, this.address, view);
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
		this.#stopAgain();
		if (address !== this.address) {
			this.address = address;
			this.reading = null;
			this.#quoted = false;
		}
		if (address === '') return;
		this.#reads ??= liveReads();
		const reads = this.#reads;
		const reading = await reads.reading(address, known);
		if (seq !== this.#seq) return;
		this.reading = reading;
		if (reading.basis === 'deployment_pending') {
			// The Save is on its way: read again a block later, until the pool
			// proves it or it lapses. A newer `follow` (or dispose) stops this.
			this.#again = setTimeout(() => {
				this.#again = null;
				if (seq === this.#seq) void this.follow(address, publicKeyHex, known, tier);
			}, CONFIRMING_READ_MS);
			return;
		}
		if (reading.activation !== 'not_active') return;
		this.#quoted = true;
		await reads.quote(address, publicKeyHex, tier);
	}

	#stopAgain(): void {
		if (this.#again !== null) clearTimeout(this.#again);
		this.#again = null;
	}

	dispose(): void {
		this.#seq += 1;
		this.#stopAgain();
		this.#reads?.dispose?.();
		this.#reads = null;
	}
}
