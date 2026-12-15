/**
 * Network changes through the intents (spec 103): the network core's own
 * events, naming the row the person's delete names.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NetEvent } from '#lib/core/generated/NetEvent.ts';

const ledger = {
	events: [] as NetEvent[],
	/** What the gate decides for an RPC on blur. */
	gate: 'save' as 'save' | 'mismatch',
	saved: 'https://rpc.arc.example',
	draft: null as string | null,
	mismatch: false
};

vi.mock('#lib/settings/core/network-admin.svelte.ts', () => ({
	networkAdmin: {
		boot: async () => {},
		dispatch: (event: NetEvent) => {
			ledger.events.push(event);
			if (event.type === 'override_field_edited') {
				ledger.draft = event.value;
				ledger.mismatch = false; // the next keystroke clears the refusal
			}
			if (event.type === 'override_blurred' && ledger.draft !== null) {
				if (ledger.gate === 'mismatch') ledger.mismatch = true;
				else ledger.saved = ledger.draft;
			}
		},
		get view() {
			return {
				networks: [
					{
						chain_id: 5042002,
						rpc_url: ledger.draft ?? ledger.saved,
						explorer_url: 'https://scan.arc.example',
						rpc_chain_mismatch: ledger.mismatch ? {} : null,
						rpc_save_deferred: false
					},
					{ id: 'plume', chain_id: 98866, is_custom: false, optional: true },
					{ id: 'ethereum', chain_id: 1, is_custom: false, optional: false }
				]
			};
		}
	}
}));

const { removeNetwork } = await import('./networks');

beforeEach(() => {
	Object.assign(ledger, {
		events: [],
		gate: 'save',
		saved: 'https://rpc.arc.example',
		draft: null,
		mismatch: false
	});
});

describe('removing a network', () => {
	it('names the row of a Vela network shown on the person’s word', async () => {
		await removeNetwork(98866);
		expect(ledger.events).toEqual([{ type: 'delete_confirmed', id: 'plume' }]);
	});
});
