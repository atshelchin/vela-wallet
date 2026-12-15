/**
 * The intents' way through (spec 103): the core's real check (the shipped
 * wasm), the shell's own rules, and residents played by a world the test
 * changes — as the machines would once a step reaches them.
 */
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { initSync, intentCheck } from '../../../../../rust/pkg-web/vela_core.js';
import { WASM_URL } from '../../../../../rust/pkg-web/vela_core_wasm_url.js';
import type { IntentAction } from '#lib/core/generated/IntentAction.ts';
import type { IntentReason } from '#lib/core/generated/IntentReason.ts';
import type { BalanceView } from '#lib/core/generated/BalanceView.ts';
import type { FeedView } from '#lib/core/generated/FeedView.ts';
import type { NetNetworkRow } from '#lib/core/generated/NetNetworkRow.ts';
import type { NetView } from '#lib/core/generated/NetView.ts';
import type { SessionView } from '#lib/session/generated/SessionView.ts';
import { Intents, type IntentOutcome } from './intents.svelte';
import type { World } from './world';

beforeAll(() => {
	initSync({ module: readFileSync(`../../assets/wasm${WASM_URL}`) });
});

const MINE = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';

/** One activity record, `r1`. */
const RECORDS = { transactions: [{ id: 'r1', user_op_hash: '' }] } as unknown as FeedView;

function session(): SessionView {
	return {
		loading: false,
		has_wallet: true,
		address: MINE,
		active_index: 0,
		accounts: [{ index: 0, account: { address: MINE, name: 'Main' } }],
		allowed_route: 'wallet',
		sign_out: null
	} as unknown as SessionView;
}

function world(): World {
	return {
		session: session(),
		currency: null,
		feeTier: null,
		preferences: {
			theme: 'system',
			language: 'auto',
			textScale: 'standard',
			numberFormat: 'auto',
			dateFormat: 'auto',
			timeFormat: 'auto'
		},
		networkSpace: 'mainnet',
		balance: null,
		feed: RECORDS,
		networks: null
	};
}

/** The residents, played: `apply` is what the owning machine does with a step. */
function harness(apply: (action: IntentAction, now: World) => string | null | void = () => {}) {
	let now = world();
	const performed: IntentAction[] = [];
	const intents = new Intents({
		ready: async () => {},
		check: (action) => JSON.parse(intentCheck(JSON.stringify(action))) as IntentReason | null,
		world: () => now,
		perform: async (action) => {
			performed.push(action);
			return apply(action, now) ?? null;
		},
		now: () => Date.now(),
		sheetMs: 300,
		observeMs: 300,
		pollMs: 5
	});
	return {
		intents,
		performed,
		get world() {
			return now;
		},
		set world(next: World) {
			now = next;
		}
	};
}

const code = (outcome: IntentOutcome) =>
	outcome.status === 'rejected' ? outcome.reason.code : 'completed';

const tick = (ms = 20) => new Promise((resolve) => setTimeout(resolve, ms));

/** An everyday step: the theme set to dark. */
const darkTheme: IntentAction = {
	type: 'set_preference',
	preference: { kind: 'theme', value: 'dark' }
};

/** `world` with the theme it says. */
function themed(now: World, theme: string): World {
	return { ...now, preferences: { ...now.preferences, theme } };
}

describe('one way in (spec 103)', () => {
	it('answers completed only once the change is seen', async () => {
		const h = harness();
		const pending = h.intents.invoke(darkTheme);
		await tick();
		expect(h.performed).toEqual([darkTheme]);
		let settled = false;
		void pending.then(() => (settled = true));
		await tick();
		expect(settled, 'performed, not yet seen').toBe(false);
		h.world = themed(h.world, 'dark');
		expect(code(await pending)).toBe('completed');
	});

	it('does not claim a change that never shows', async () => {
		const h = harness();
		expect(code(await h.intents.invoke(darkTheme))).toBe('not_observed');
	});

	it('passes on the owner’s refusal', async () => {
		const h = harness(() => 'storage is full');
		const outcome = await h.intents.invoke(darkTheme);
		expect(outcome).toEqual({
			status: 'rejected',
			reason: { code: 'refused', detail: 'storage is full' }
		});
	});

	it('does nothing for what already holds', async () => {
		const h = harness();
		const outcome = await h.intents.invoke({
			type: 'set_preference',
			preference: { kind: 'theme', value: 'system' }
		});
		expect(code(outcome)).toBe('completed');
		expect(h.performed).toEqual([]);
	});

	it('names what is not there', async () => {
		const h = harness();
		const outcome = await h.intents.invoke({ type: 'delete_activity', id: 'r9' });
		expect(code(outcome)).toBe('not_found');
		expect(h.performed).toEqual([]);
	});

	it('refuses malformed input with the core’s own words', async () => {
		const h = harness();
		const outcome = await h.intents.invoke({
			type: 'set_preference',
			preference: { kind: 'theme', value: 'purple' }
		});
		expect(code(outcome)).toBe('invalid_input');
		expect(h.performed).toEqual([]);
	});

	it('refuses an action this wallet no longer has (spec 111 D17)', async () => {
		const h = harness();
		const outcome = await h.intents.invoke({
			type: 'configure_agent',
			enabled: true
		} as unknown as IntentAction);
		expect(code(outcome)).toBe('invalid_input');
		expect(h.performed).toEqual([]);
	});

	it('leaves a sign-out to the session’s own sheet', async () => {
		const h = harness((_, now) => {
			h.world = {
				...now,
				session: { ...now.session!, sign_out: { unrecoverable_warning: true, account_count: 1 } }
			};
		});
		const pending = h.intents.invoke({ type: 'sign_out' });
		await tick();
		expect(h.performed).toEqual([{ type: 'sign_out' }]);
		// They keep the wallet: the sheet goes, the wallet stays.
		h.world = { ...h.world, session: { ...h.world.session!, sign_out: null } };
		expect(code(await pending)).toBe('denied');
	});
});

function net(
	chain_id: number,
	custom: boolean,
	rpc_url = `https://rpc.${chain_id}.example`
): NetNetworkRow {
	return {
		id: custom ? `custom-${chain_id}` : `net-${chain_id}`,
		chain_id,
		display_name: `Chain ${chain_id}`,
		native_symbol: 'ETH',
		is_custom: custom,
		optional: false,
		rpc_url,
		explorer_url: `https://scan.${chain_id}.example`,
		bundler_url: '',
		rpc_health: null,
		explorer_health: null,
		rpc_chain_mismatch: null,
		rpc_save_deferred: false,
		rpc_url_refused: false,
		explorer_url_refused: false,
		own_rpc: false,
		only_mine: false,
		is_testnet: false
	};
}

function networks(rows: NetNetworkRow[]): NetView {
	return {
		loaded: true,
		networks: rows,
		wizard: { phase: 'idle', error: null },
		endpoints: [],
		last_added_chain_id: null
	} as unknown as NetView;
}

describe('the rest of what the person can do (spec 103)', () => {
	it('turns the balance eye only when it is not already so', async () => {
		const h = harness((action, now) => {
			if (action.type === 'set_balance_privacy')
				h.world = { ...now, balance: { hidden: action.hidden } as BalanceView };
		});
		h.world = { ...h.world, balance: { hidden: true } as BalanceView };
		const hide: IntentAction = { type: 'set_balance_privacy', hidden: true };
		expect(code(await h.intents.invoke(hide))).toBe('completed');
		expect(h.performed).toEqual([]);
		const show: IntentAction = { type: 'set_balance_privacy', hidden: false };
		expect(code(await h.intents.invoke(show))).toBe('completed');
		expect(h.performed).toEqual([show]);
	});

	it('removes only a network the person added', async () => {
		const h = harness();
		h.world = { ...h.world, networks: networks([net(1, false), net(4242, true)]) };
		expect(code(await h.intents.invoke({ type: 'remove_network', chain_id: 1 }))).toBe('refused');
		expect(code(await h.intents.invoke({ type: 'remove_network', chain_id: 7 }))).toBe('not_found');
		expect(h.performed).toEqual([]);
	});

	it('has a network already there, and adds nothing', async () => {
		const h = harness();
		h.world = { ...h.world, networks: networks([net(8453, false)]) };
		const outcome = await h.intents.invoke({
			type: 'add_network',
			chain_id: 8453,
			name: 'Base',
			native_symbol: 'ETH',
			rpc_url: 'https://mainnet.base.org'
		});
		expect(code(outcome)).toBe('completed');
		expect(h.performed).toEqual([]);
	});

	it('deletes an activity record the wallet has', async () => {
		const h = harness((action, now) => {
			if (action.type === 'delete_activity')
				h.world = { ...now, feed: { transactions: [] } as unknown as FeedView };
		});
		expect(code(await h.intents.invoke({ type: 'delete_activity', id: 'r9' }))).toBe('not_found');
		expect(code(await h.intents.invoke({ type: 'delete_activity', id: 'r1' }))).toBe('completed');
	});
});

describe('deleting a batch’s row', () => {
	it('names the batch by its operation’s hash, and holds once every record is gone', async () => {
		const records = [
			{ id: 'a', user_op_hash: '0xBATCH' },
			{ id: 'b', user_op_hash: '0xBATCH' }
		];
		const h = harness((action, now) => {
			if (action.type === 'delete_activity')
				h.world = { ...now, feed: { transactions: [] } as unknown as FeedView };
		});
		h.world = { ...h.world, feed: { transactions: records } as unknown as FeedView };
		expect(code(await h.intents.invoke({ type: 'delete_activity', id: '0xbatch' }))).toBe(
			'completed'
		);
	});
});
