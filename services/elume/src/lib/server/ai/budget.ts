/**
 * A hard ceiling on what one explanation may spend, enforced before each model call: a call is
 * made only if its worst case (its whole prompt at the full input price, plus `maxTokens` at the
 * output price) fits in what is left, counting the calls in flight at their worst case too. So
 * the sum of what a run is charged can never pass the ceiling, retries included (every attempt
 * goes through the same gate: `budgeted`). The provider's reported cost settles each call; a
 * call it did not price settles at its estimate.
 *
 * The first sentence has a lane of its own: until it is done, the other calls (the source
 * reading, the supplement lines, the second sentence) may not use the part held for it, so the
 * sentence the page needs is never starved by the optional work beside it. A call the budget
 * cannot cover is not made (`BudgetExceeded`): the first sentence then stands alone, a missing
 * second sentence is acceptable, an unsupported one is not (the checks are unchanged).
 */
import type { ChatProvider, ChatRequest } from './provider.ts';

/**
 * Dollars per million tokens: the most a call to the model may be charged. Every call through
 * OpenRouter is sent with this as its `max_price` (provider.ts), so no endpoint dearer than this
 * answers it, and a call's worst case below is a true upper bound (round 11: routed by latency
 * alone, DeepSeek v4.1 Flash was answered at up to $0.38 / M input against the $0.15 here, so the
 * ceiling did not hold). Measured on OpenRouter's endpoints, 2026-11-26: Haiku 5.5 $0.10 / $0.50
 * at every endpoint, Sonnet 5.5 $2 / $10, DeepSeek v4.1 Flash $0.05 to $1.50 input by endpoint (ten
 * at $0.15 / $0.60 or less). A model with no entry is never called: `explain` refuses to run
 * (`unpricedModels`), the provider refuses the call, and `worstCaseUsd` throws.
 */
export const MODEL_PRICES: Record<string, { in: number; out: number }> = {
	'anthropic/claude-sonnet-5.5': { in: 2.5, out: 12.5 },
	'anthropic/claude-haiku-5.5': { in: 0.15, out: 0.8 },
	'deepseek/deepseek-v4.1-flash': { in: 0.15, out: 0.6 }
};

/** A model with no entry in `MODEL_PRICES`: its calls cannot be bounded, so none is made. */
export class UnpricedModel extends Error {
	constructor(readonly model: string) {
		super(`the model ${model} has no price in MODEL_PRICES (budget.ts): it is not called`);
		this.name = 'UnpricedModel';
	}
}

/** The model's price, or `UnpricedModel`. */
export function priceOf(model: string): { in: number; out: number } {
	const price = Object.hasOwn(MODEL_PRICES, model) ? MODEL_PRICES[model] : undefined;
	if (!price) throw new UnpricedModel(model);
	return price;
}

/** Of these models, the ones `MODEL_PRICES` does not know (each once). */
export const unpricedModels = (models: Iterable<string>): string[] =>
	[...new Set(models)].filter((m) => !Object.hasOwn(MODEL_PRICES, m));

/** The default ceiling per explanation run (dollars), and the part held for the first sentence. */
export const RUN_BUDGET_USD = 0.01;
export const FIRST_HOLD_USD = 0.0025;

/** Tokens a text is at most (deliberately high, as prompt.ts `estimateTokens`). */
const tokensOf = (text: string) => Math.ceil(new TextEncoder().encode(text).length / 3);

/** The worst case of one call (dollars); `UnpricedModel` for a model with no price. */
export function worstCaseUsd(
	request: Pick<ChatRequest, 'model' | 'messages' | 'maxTokens'>
): number {
	const price = priceOf(request.model);
	const prompt = request.messages.reduce((n, m) => n + tokensOf(String(m.content ?? '')) + 8, 0);
	return (prompt * price.in + request.maxTokens * price.out) / 1e6;
}

/** A call the run's budget cannot cover: not made. */
export class BudgetExceeded extends Error {
	constructor(
		readonly needUsd: number,
		readonly leftUsd: number
	) {
		super(`budget: needs $${needUsd.toFixed(5)}, $${leftUsd.toFixed(5)} left`);
	}
}

export type Lane = 'first' | 'other';

export class RunBudget {
	readonly limit: number;
	#spent = 0;
	#inFlight = 0;
	#held: number;
	/** Calls not made for want of budget (for the usage record). */
	refused = 0;

	constructor(limitUsd = RUN_BUDGET_USD, firstHoldUsd = FIRST_HOLD_USD) {
		this.limit = limitUsd;
		this.#held = Math.min(firstHoldUsd, limitUsd);
	}

	get spent(): number {
		return this.#spent;
	}

	/** What a call of `lane` may still use. */
	left(lane: Lane): number {
		return this.limit - this.#spent - this.#inFlight - (lane === 'first' ? 0 : this.#held);
	}

	/** Whether a call of this worst case fits now. */
	fits(usd: number, lane: Lane): boolean {
		return usd <= this.left(lane) + 1e-12;
	}

	/** Takes `usd` for a call about to be made, or throws `BudgetExceeded`. */
	take(usd: number, lane: Lane): void {
		if (!this.fits(usd, lane)) {
			this.refused++;
			throw new BudgetExceeded(usd, Math.max(0, this.left(lane)));
		}
		this.#inFlight += usd;
		// The first sentence's own calls spend its hold first.
		if (lane === 'first') this.#held = Math.max(0, this.#held - usd);
	}

	/** A call taken at `estimate` is done: it cost `actual` (its estimate when unpriced). */
	settle(estimate: number, actual: number | null): void {
		this.#inFlight = Math.max(0, this.#inFlight - estimate);
		this.#spent += actual ?? estimate;
	}

	/** The first sentence is done (kept or not): its hold goes back to the rest of the run. */
	releaseFirst(): void {
		this.#held = 0;
	}
}

/**
 * `provider` with every call through `budget` in `lane`: its worst case taken before the call
 * (or `BudgetExceeded`, and no call), its reported cost settled after, failed attempts included.
 */
export function budgeted(provider: ChatProvider, budget: RunBudget, lane: Lane): ChatProvider {
	return {
		name: provider.name,
		async chat(request) {
			const estimate = worstCaseUsd(request);
			budget.take(estimate, lane);
			try {
				const reply = await provider.chat(request);
				budget.settle(estimate, reply.meter.costUsd);
				return reply;
			} catch (error) {
				const cost = (error as { meter?: { costUsd?: number | null } }).meter?.costUsd;
				budget.settle(estimate, cost ?? estimate);
				throw error;
			}
		}
	};
}
