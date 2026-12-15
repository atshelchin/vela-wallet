/**
 * One way in for the person's UI (spec 103).
 *
 * The UI asks for a typed {@link IntentAction}, and a call goes:
 *
 * 1. **check** — the core's shared rules: is the input well formed
 *    (`intentCheck`, the same on every shell);
 * 2. **examine** — what the core cannot know: does what it names exist, is it
 *    already so (`rules.ts`, against the residents' views);
 * 3. **perform** — the same resident calls the UI makes (`perform.ts`);
 * 4. **observe** — answered `completed` only once the change is SEEN in the
 *    residents' views; a step that ran is not yet a change that held.
 *
 * The answer is an {@link IntentOutcome}: `completed`, or `rejected` with a
 * code. Spec 111 D17: the person is the only one who asks — the wallet has no
 * AI-agent channel of its own.
 */
import type { IntentAction } from '#lib/core/generated/IntentAction.ts';
import type { IntentReason } from '#lib/core/generated/IntentReason.ts';
import type { IntentReasonCode } from '#lib/core/generated/IntentReasonCode.ts';
import { baselineOf, examine, verdict, type Verdict } from './rules';
import type { World } from './world';

export type IntentOutcome = { status: 'completed' } | { status: 'rejected'; reason: IntentReason };

export type IntentsDeps = {
	/** Resolves once the core's rules can be asked. */
	ready(): Promise<void>;
	/** The core's shared check: why the action is malformed, or `null`. */
	check(action: IntentAction): IntentReason | null;
	/** The residents' views, now. */
	world(): World;
	/**
	 * The same calls the UI makes. Resolves with `null` (done), or why it was
	 * refused (words, or a reason with a code).
	 */
	perform(action: IntentAction, world: World): Promise<null | string | IntentReason>;
	now(): number;
	/** How long the session's own sign-out sheet may wait for the person. */
	sheetMs: number;
	/** How long a performed change may take to show. */
	observeMs: number;
	pollMs: number;
};

const rejected = (code: IntentReasonCode, detail: string): IntentOutcome => ({
	status: 'rejected',
	reason: { code, detail }
});

export class Intents {
	#deps: IntentsDeps;

	constructor(deps: IntentsDeps) {
		this.#deps = deps;
	}

	/** Ask for an action. Never throws: every end is an outcome. */
	async invoke(action: IntentAction): Promise<IntentOutcome> {
		return this.#run(action).catch((error: unknown): IntentOutcome =>
			rejected('refused', error instanceof Error ? error.message : String(error))
		);
	}

	async #run(action: IntentAction): Promise<IntentOutcome> {
		const deps = this.#deps;
		await deps.ready();
		const malformed = deps.check(action);
		if (malformed !== null) return { status: 'rejected', reason: malformed };
		const first = examine(action, deps.world());
		if (first.kind === 'refused') return { status: 'rejected', reason: first.reason };
		if (first.kind === 'already') return { status: 'completed' };

		const before = deps.world();
		const baseline = baselineOf(action, before);
		const done = await deps.perform(action, before);
		if (typeof done === 'string') return rejected('refused', done);
		if (done !== null) return { status: 'rejected', reason: done };

		// A sign-out ends on the session's own sheet: as long as the person takes.
		const wait = action.type === 'sign_out' ? deps.sheetMs : deps.observeMs;
		const seen = await this.#observe(action, baseline, wait);
		if (seen.kind === 'held') return { status: 'completed' };
		if (seen.kind === 'refused') return { status: 'rejected', reason: seen.reason };
		return rejected('not_observed', 'the change was asked for, but did not show in time');
	}

	/** Watch the residents until the change holds, is refused, or time is up. */
	async #observe(
		action: IntentAction,
		baseline: ReturnType<typeof baselineOf>,
		ms: number
	): Promise<Verdict> {
		const deps = this.#deps;
		const deadline = deps.now() + ms;
		for (;;) {
			const seen = verdict(action, deps.world(), baseline);
			if (seen.kind !== 'not_yet') return seen;
			if (deps.now() >= deadline) return seen;
			await new Promise((resolve) => setTimeout(resolve, deps.pollMs));
		}
	}
}
