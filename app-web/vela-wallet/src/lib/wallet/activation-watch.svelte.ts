/**
 * Spec 111 "Activate": what the home's card stands on, for the account on
 * screen — its activation on Ethereum, the activation's quoted fee and the
 * account's ETH there.
 *
 * Three reads, none of them a judgement: `eth_getCode` on chain 1, asked of
 * two independent providers (`readActivation`, the core's
 * `activationFromAnswers`), the fee core's quote of the activation call
 * (`activationCall`: zero value to the account itself, priced as a send of it
 * would be — initCode included, D4), and
 * `eth_getBalance` on chain 1. What the card draws, and whether Activate is
 * live, is the core's (`activateCard`). A wallet the device knows as active is
 * not read again (Active is permanent); `unknown` draws no card and is read
 * again on the next `follow`.
 */
import { activateCard, activationCall } from '#lib/core/kernels.ts';
import type { ActivateCard } from '#lib/core/generated/ActivateCard.ts';
import type { Activation } from '#lib/core/generated/Activation.ts';
import { FeeQuote } from '#lib/flows/core/fee-quote.svelte.ts';
import { ACTIVATION_CHAIN_ID, readActivation } from '#lib/services/activation.ts';
import { rpcCall } from '#lib/services/rpc-adapter.ts';

/** The reads, so a test can stand in for the chain. */
export interface ActivationReads {
	activation(address: string, known: boolean): Promise<Activation>;
	/** The activation's quoted fee, decimal wei — `null` when it could not be quoted. */
	fee(address: string, publicKeyHex: string | undefined): Promise<string | null>;
	/** The account's ETH on Ethereum, decimal wei — `null` when no node answered. */
	balance(address: string): Promise<string | null>;
	dispose?(): void;
}

function liveReads(): ActivationReads {
	const quote = new FeeQuote();
	return {
		activation: (address, known) => readActivation(address, known),
		async fee(address, publicKeyHex) {
			const call = activationCall(address);
			const outcome = await quote.requestQuote({
				chainId: ACTIVATION_CHAIN_ID,
				account: address,
				calls: [{ to: call.to, value: call.value_wei, data: call.data }],
				feeToken: null,
				publicKeyHex
			});
			return outcome.kind === 'ok' ? outcome.estimate.total_wei : null;
		},
		async balance(address) {
			try {
				const response = await rpcCall('eth_getBalance', [address, 'latest'], ACTIVATION_CHAIN_ID);
				return typeof response.result === 'string' && !response.error
					? BigInt(response.result).toString()
					: null;
			} catch {
				return null;
			}
		},
		dispose: () => quote.dispose()
	};
}

export class ActivationWatch {
	activation = $state<Activation | null>(null);
	feeWei = $state<string | null>(null);
	balanceWei = $state<string | null>(null);
	address = $state('');
	#reads: ActivationReads | null;
	#seq = 0;

	constructor(reads?: ActivationReads) {
		this.#reads = reads ?? null;
	}

	/** The card the core says to draw, or `null` (active, unknown, not read yet). */
	get card(): ActivateCard | null {
		if (this.activation === null || this.address === '') return null;
		return activateCard(this.activation, this.address, this.feeWei, this.balanceWei);
	}

	/**
	 * Read again for `address`: its activation, then — only while it is not
	 * active — the fee and the balance. A newer `follow` wins; an older one's
	 * answers are dropped.
	 */
	async follow(address: string, publicKeyHex: string | undefined, known: boolean): Promise<void> {
		const seq = ++this.#seq;
		if (address !== this.address) {
			this.address = address;
			this.activation = null;
			this.feeWei = null;
			this.balanceWei = null;
		}
		if (address === '') return;
		this.#reads ??= liveReads();
		const reads = this.#reads;
		const activation = await reads.activation(address, known);
		if (seq !== this.#seq) return;
		this.activation = activation;
		if (activation !== 'not_active') return;
		const [fee, balance] = await Promise.all([
			reads.fee(address, publicKeyHex),
			reads.balance(address)
		]);
		if (seq !== this.#seq) return;
		this.feeWei = fee;
		this.balanceWei = balance;
	}

	dispose(): void {
		this.#seq += 1;
		this.#reads?.dispose?.();
		this.#reads = null;
	}
}
