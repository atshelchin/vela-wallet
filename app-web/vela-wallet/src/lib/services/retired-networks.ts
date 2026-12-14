/**
 * The networks Vela stopped shipping (spec 111 D14) — WEB.
 *
 * The core decides (`retired_networks::retire`): once per device, a retired
 * network this browser shows use of — a balance above zero, activity, a
 * token added there, settings of the person's own, their word that it is
 * shown, or a network they added with that id — becomes a network they added
 * (with Vela's old stablecoins on it as tokens they added), and every other
 * retired network is dropped. This file reads the stores as they are, hands
 * them over, writes the lists the core answers, drops the cached rows that
 * name a dropped network, and stores the record last — so a settling cut
 * short runs again on the next start.
 */
import type { MtokCustomToken } from '#lib/core/generated/MtokCustomToken.ts';
import type { NetRetireInput } from '#lib/core/generated/NetRetireInput.ts';
import type { NetRetirement } from '#lib/core/generated/NetRetirement.ts';
import {
	decodeArray,
	decodeCustomNetwork,
	encodeCustomNetwork,
	encodeNetworkConfig
} from '#lib/settings/core/network-admin-executor.ts';
import { fromWireToken, toWireToken } from '#lib/wallet/core/manage-tokens-executor.ts';
import { getBundlerServiceURL } from './endpoints';
import { loadCustomTokens } from './records';
import { gatherNetworkUse, loadShownNetworks, SHOWN_NETWORKS_KEY } from './shown-networks';
import type { StoredNetworks } from './shown-networks';
import { getItem, setItem } from './storage';

/** The core's `retired_networks::KEY`. */
export const RETIRED_NETWORKS_KEY = 'vela.retiredNetworks';
const CUSTOM_NETWORKS_KEY = 'vela.customNetworks';
const NETWORK_CONFIG_KEY = 'vela.networkConfig';
const CUSTOM_TOKENS_KEY = 'vela.customTokens';
/** The holdings the home last showed (`holdings-cache.ts`). */
const HOLDINGS_KEY = 'vela.holdingsCache';

/** Drop every cached holding on a network that is no longer anyone's. */
async function dropCachedHoldings(dropped: ReadonlySet<number>): Promise<void> {
	if (dropped.size === 0) return;
	try {
		const raw = await getItem(HOLDINGS_KEY);
		if (!raw) return;
		const parsed = JSON.parse(raw) as Record<string, { tokens?: unknown }> | null;
		if (parsed === null || typeof parsed !== 'object') return;
		let changed = false;
		for (const entry of Object.values(parsed)) {
			if (!Array.isArray(entry?.tokens)) continue;
			const kept = (entry.tokens as Record<string, unknown>[]).filter(
				(t) => !(t !== null && typeof t === 'object' && dropped.has(Number(t.chain_id)))
			);
			if (kept.length !== entry.tokens.length) {
				entry.tokens = kept;
				changed = true;
			}
		}
		if (changed) await setItem(HOLDINGS_KEY, JSON.stringify(parsed));
	} catch {
		// A cache: the next read writes it again.
	}
}

/**
 * Settle this device once. Resolves `true` when the person's networks,
 * settings or tokens changed (the caller re-reads them), `false` when there
 * was nothing to do. Rejects when a store could not be read or written; the
 * record is then not stored, and the next start settles again.
 */
export async function settleRetiredNetworks(stored: StoredNetworks): Promise<boolean> {
	const record = await getItem(RETIRED_NETWORKS_KEY);
	if (record) return false;
	const [{ loadCore, retiredNetworksSettle }, evidence, shown, tokens, rawNetworks] =
		await Promise.all([
			import('#lib/core/client.ts'),
			gatherNetworkUse(stored),
			loadShownNetworks(),
			loadCustomTokens(),
			getItem(CUSTOM_NETWORKS_KEY)
		]);
	await loadCore();
	const input: NetRetireInput = {
		evidence,
		...(shown === null ? {} : { shown }),
		custom_networks: decodeArray(rawNetworks, decodeCustomNetwork),
		custom_tokens: tokens.map(toWireToken).filter((t): t is MtokCustomToken => t !== null),
		bundler_service_url: getBundlerServiceURL(),
		now_iso: new Date().toISOString()
	};
	const settled = JSON.parse(retiredNetworksSettle('', JSON.stringify(input))) as NetRetirement;
	if (!settled.write) return false;
	if (settled.custom_networks != null) {
		await setItem(
			CUSTOM_NETWORKS_KEY,
			JSON.stringify(settled.custom_networks.map(encodeCustomNetwork))
		);
	}
	if (settled.custom_tokens != null) {
		await setItem(CUSTOM_TOKENS_KEY, JSON.stringify(settled.custom_tokens.map(fromWireToken)));
	}
	if (settled.network_configs != null) {
		await setItem(
			NETWORK_CONFIG_KEY,
			JSON.stringify(settled.network_configs.map(encodeNetworkConfig))
		);
	}
	if (settled.shown != null) {
		await setItem(SHOWN_NETWORKS_KEY, JSON.stringify(settled.shown));
	}
	await dropCachedHoldings(new Set(settled.dropped_chain_ids));
	await setItem(RETIRED_NETWORKS_KEY, JSON.stringify(settled.record));
	return (
		settled.custom_networks != null ||
		settled.custom_tokens != null ||
		settled.network_configs != null
	);
}
