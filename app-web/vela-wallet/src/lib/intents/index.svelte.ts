/**
 * The app's one `intents` (spec 103), over the live residents: the person's
 * UI asks through it.
 */
import { networkSpace } from '#lib/network-space/network-space.svelte.ts';
import { intentCheck, loadCore } from '#lib/core/client.ts';
import type { IntentReason } from '#lib/core/generated/IntentReason.ts';
import { preferences } from '#lib/services/preferences.svelte.ts';
import { session } from '#lib/session/core/session.svelte.ts';
import { currency } from '#lib/settings/core/currency.svelte.ts';
import { feeTierPreference } from '#lib/settings/core/fee-tier.svelte.ts';
import { Intents } from './intents.svelte';
import { perform } from './perform';
import { balance } from '#lib/wallet/core/balance.svelte.ts';
import { feed } from '#lib/wallet/core/feed.svelte.ts';
import { networkAdmin } from '#lib/settings/core/network-admin.svelte.ts';
import type { World } from './world';

export type { IntentOutcome } from './intents.svelte';

/** The residents' views, now: what the intents read. */
export function world(): World {
	return {
		session: session.view,
		currency: currency.view,
		feeTier: feeTierPreference.view,
		preferences: {
			theme: preferences.theme,
			language: preferences.language,
			textScale: preferences.textScale,
			numberFormat: preferences.numberFormat,
			dateFormat: preferences.dateFormat,
			timeFormat: preferences.timeFormat
		},
		balance: balance.view,
		feed: feed.view,
		networks: networkAdmin.view.loaded ? networkAdmin.view : null,
		networkSpace: networkSpace.current
	};
}

export const intents = new Intents({
	ready: loadCore,
	check: (action) => JSON.parse(intentCheck(JSON.stringify(action))) as IntentReason | null,
	world,
	perform,
	now: () => Date.now(),
	// The sign-out sheet waits for the person's answer.
	sheetMs: 100_000,
	observeMs: 10_000,
	pollMs: 50
});
