/**
 * Networks and services through the intents (spec 103): the same events
 * Settings' network pages send to the network ledger (`networkAdmin`), in the
 * order its controls send them. Whether a change held is read back from the
 * ledger's view (`rules.ts`).
 */
import type { IntentAction } from '#lib/core/generated/IntentAction.ts';
import type { IntentReason } from '#lib/core/generated/IntentReason.ts';
import { networkAdmin } from '#lib/settings/core/network-admin.svelte.ts';

/** How long the add wizard may take to check a chain. */
const CHECK_MS = 45_000;

async function ready(): Promise<void> {
	await networkAdmin.boot();
}

/** A network as the person describes it — never looked up (spec 111 B3). */
export interface NetworkDescription {
	chain_id: number;
	name: string;
	native_symbol: string;
	rpc_url: string;
	explorer_url?: string;
}

/**
 * Settings → Add network: check the described network — its RPC must answer
 * for the chain and the contracts must be there — and add it. One of Vela's
 * own networks out of the list is shown again as Vela ships it. Resolves with
 * why not, or `null`.
 *
 * A wizard already checked for this chain (the person's own, at its "Add
 * network") is not checked again: only the add is sent, as its button does.
 */
export async function addNetwork(network: NetworkDescription): Promise<IntentReason | null> {
	await ready();
	const chainId = network.chain_id;
	const rpcUrl = network.rpc_url.trim();
	const now = networkAdmin.view.wizard;
	const checked =
		now.phase === 'checked' &&
		now.can_add &&
		now.chain_info?.chain_id === chainId &&
		(rpcUrl === '' || now.custom_rpc.trim() === rpcUrl || now.chain_info.rpc_url === rpcUrl);
	if (!checked) {
		networkAdmin.dispatch({ type: 'wizard_reset' });
		networkAdmin.dispatch({
			type: 'chain_described',
			chain_id: chainId,
			name: network.name.trim(),
			native_symbol: network.native_symbol.trim(),
			rpc_url: rpcUrl,
			explorer_url: network.explorer_url?.trim() ?? ''
		});
	}
	const deadline = Date.now() + CHECK_MS;
	for (;;) {
		const wizard = networkAdmin.view.wizard;
		if (wizard.phase === 'error' && wizard.error)
			return { code: 'refused', detail: `add network: ${wizard.error.type}` };
		if (wizard.phase === 'checked') {
			if (wizard.can_add) break;
			const why = wizard.compat?.blocker ?? wizard.compat?.rpc_failure ?? 'not compatible';
			return { code: 'refused', detail: `add network: ${why}` };
		}
		if (Date.now() >= deadline)
			return { code: 'not_observed', detail: 'the network could not be checked in time' };
		await new Promise((done) => setTimeout(done, 100));
	}
	networkAdmin.dispatch({ type: 'add_confirmed', now_iso: new Date().toISOString() });
	return null;
}

/**
 * The network the wizard holds now, as the `add_network` intent describes it
 * — what its "Add network" button sends — or `null` when it holds none.
 */
export function wizardNetwork(): Omit<
	Extract<IntentAction, { type: 'add_network' }>,
	'type'
> | null {
	const wizard = networkAdmin.view.wizard;
	const info = wizard.chain_info;
	if (info === null) return null;
	const explorer = info.explorer_url.trim();
	return {
		chain_id: info.chain_id,
		name: info.name,
		native_symbol: info.native_symbol,
		rpc_url: wizard.custom_rpc.trim() || info.rpc_url,
		...(explorer === '' ? {} : { explorer_url: explorer })
	};
}

/**
 * The network's own row is what its delete names — a custom network, or a
 * Vela network shown on the person's word (`optional`), which the core takes
 * out of the lists and keeps everything stored for it.
 */
export async function removeNetwork(chainId: number): Promise<void> {
	await ready();
	const row = networkAdmin.view.networks.find(
		(entry) => entry.chain_id === chainId && (entry.is_custom || entry.optional)
	);
	networkAdmin.dispatch({ type: 'delete_confirmed', id: row?.id ?? `custom-${chainId}` });
}

export async function resetServiceEndpoints(): Promise<void> {
	await ready();
	networkAdmin.dispatch({ type: 'reset_endpoints_to_defaults' });
}
