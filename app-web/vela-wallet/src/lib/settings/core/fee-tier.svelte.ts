/**
 * The ONE resident `fee_tier_pref` session — WEB (spec 068).
 *
 * App-resident for the same reason `currency.svelte.ts` is: every fee surface
 * reads it (the send form, the dApp signing sheet, the save-to-Ethereum
 * quote), and readers with their own copies of a preference come to
 * disagree about it.
 *
 * Spec 111 B17 (owner, 2026-12-07): there is no Settings row any more. The
 * speed a person picks at confirm is remembered here
 * (`SpeedControl.pick` → `choose`), under the same key as before
 * (`vela.feeTier`), so a choice made in the old Settings row carries over.
 * An agent's `set_preference fee_speed` writes the same preference.
 */

import { FeeTierPrefCore, loadCore } from '#lib/core/client.ts';
import { createJsonWasmShell } from '#lib/core/json-shell.ts';
import type { EffectLoop } from '#lib/core/effect-loop.ts';
import type { FeeTier } from '#lib/core/generated/FeeTier.ts';
import type { FeeTierPrefEvent } from '#lib/core/generated/FeeTierPrefEvent.ts';
import type { FeeTierPrefShellResult } from '#lib/core/generated/FeeTierPrefShellResult.ts';
import type { FeeTierPrefView } from '#lib/core/generated/FeeTierPrefView.ts';
import {
	executeFeeTierPrefOperation,
	feeTierPrefOperationFailure,
	type FeeTierPrefEffect
} from './fee-tier-executor';

/**
 * The machine's own initial view, mirrored until the core rules: the factory
 * default (`fee_tier_pref::FACTORY_DEFAULT`, `standard`), uncommitted — a
 * surface that renders before the read lands shows the default, not a guess.
 */
const INITIAL: FeeTierPrefView = {
	tier: 'standard',
	committed: false,
	offered: ['fast', 'standard', 'slow']
};

class FeeTierPreference {
	view = $state<FeeTierPrefView>(INITIAL);

	#loop: EffectLoop<FeeTierPrefEvent> | null = null;
	#booted: Promise<void> | null = null;

	/** Idempotent; a later surface's boot is a coalesced refresh, never a race. */
	boot(): Promise<void> {
		if (this.#booted) return this.#booted;
		this.#booted = (async () => {
			await loadCore();
			this.#loop = createJsonWasmShell<
				FeeTierPrefView,
				FeeTierPrefEvent,
				FeeTierPrefEffect,
				FeeTierPrefShellResult
			>(new FeeTierPrefCore(), {
				onView: (view) => {
					this.view = view;
				},
				execute: executeFeeTierPrefOperation,
				toFailure: feeTierPrefOperationFailure,
				onError: (error) => console.error('[fee-tier-pref] core fault:', error)
			});
			this.#loop.start({ type: 'refresh' });
		})();
		return this.#booted;
	}

	/** The person picked a speed at confirm (or an agent set it). The core persists and commits. */
	choose(tier: FeeTier): void {
		this.#loop?.dispatch({ type: 'user_chose', tier });
	}

	refresh(): void {
		this.#loop?.dispatch({ type: 'refresh' });
	}
}

/** Browser-only: `boot()` loads wasm — callers guard on mount. */
export const feeTierPreference = new FeeTierPreference();
