/**
 * The receive and token screens, about what was actually chosen (spec 028
 * Phase 9, T481–T484). Every assertion is "the model said which network /
 * which token", never a fixture's guess.
 */
import '#lib/i18n/wasm-init.server.ts';
import { describe, expect, it } from 'vitest';
import type { BalanceToken } from '#lib/core/generated/BalanceToken.ts';
import type { BalanceView } from '#lib/core/generated/BalanceView.ts';
import { resolveWalletFlowMessages, resolveWalletMessages } from '#lib/i18n/engine.server.ts';
import { spaceNetworksSync } from '#lib/services/networks.ts';
import { PaymentRequestCore } from '#lib/core/client.ts';
import type { PaymentRequestEvent } from '#lib/core/generated/PaymentRequestEvent.ts';
import type { PaymentRequestView } from '#lib/core/generated/PaymentRequestView.ts';
import { parseEIP681 } from '#lib/services/eip681.ts';
import { encodeQr, encodeShareQr } from '#lib/wallet/qr.ts';
import { preActivation, type ReceiveStanding } from '#lib/core/kernels.ts';
import type { ActivationBasis } from '#lib/core/generated/ActivationBasis.ts';
import { buildDesktopFlowState, buildFlowState } from './fixtures';
import {
	receiveAssetPicked,
	receiveNetworks,
	withLiveDesktopFlow,
	withLiveFlow,
	type FlowsLiveInputs
} from './live';

const m = resolveWalletMessages('en');
const fm = resolveWalletFlowMessages('en');
const identicon = (seed: string) => `<svg data-seed="${seed}"></svg>`;
const USD = { code: 'USD', rate: 1, committed: true, pending: null };
const identity = {
	name: 'My Wallet',
	address: '0x14fB1fB21751E29F7Ec48dC450017552E3D1eA5c',
	identiconSvg: '<svg/>'
};
const USDC_BNB: BalanceToken = {
	chain_id: 56,
	symbol: 'USDC',
	name: 'USD Coin',
	balance: '3.847256',
	decimals: 18,
	token_address: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d',
	price_usd: 1,
	spam: false
};
const BALANCE: BalanceView = {
	address: identity.address,
	display_total_usd: 3.85,
	balance_unknown: false,
	unpriced_only: false,
	balance_partial: false,
	unreachable: false,
	notice: null,
	hidden: false,
	refreshing: false,
	last_refreshed_at_ms: null,
	updated_at_ms: null,
	networks_read: true,
	unread_chain_ids: [],
	tokens: [USDC_BNB],
	unpriced_tokens: [],
	failed_chain_ids: [],
	rate_limited_chain_ids: [],
	unreachable_networks: [],
	fallback_chain_ids: [],
	fallback_status_key: '',
	unreachable_key: null,
	internal_chain_ids: [],
	internal_key: null,
	checking_key: null,
	live_key: null,
	empty_key: null,
	holdings_loading: false,
	cached_total_usd: null,
	switcher: { open: false, loading: false, balances: [], hidden: false }
};
const inputs: FlowsLiveInputs = {
	balance: BALANCE,
	currency: USD,
	m,
	emptyCopy: undefined,
	feed: null,
	identity,
	fm
};

describe('the receive list (T481)', () => {
	it('counts the networks it actually lists, and every row names its chain', () => {
		const live = withLiveFlow(buildFlowState('r1', fm, identicon), inputs);
		if (live.base.kind !== 'receive-list') throw new Error('r1 is the list');
		const rows = live.base.model.rows;
		expect(rows.length).toBe(spaceNetworksSync().length);
		expect(live.base.model.subtitle).toContain(String(rows.length));
		expect(rows.map((r) => r.chainId)).toEqual(receiveNetworks().map((n) => n.chainId));
		expect(rows[0]!.addressFull).toBe(identity.address);
	});
});

describe('the code screen (T482)', () => {
	it('is about the tapped network: its name in the title, its mark in the centre, its explorer', () => {
		const live = withLiveFlow(buildFlowState('r2', fm, identicon), {
			...inputs,
			receiveChainId: 56
		});
		if (live.sheet?.kind !== 'receive-qr') throw new Error('r2 shows the code');
		const qr = live.sheet.model;
		expect(qr.title).toContain('BNB Chain');
		expect(qr.centre.ticker).toBe('BNB');
		expect(qr.centre.badgeHidden).toBe(true);
		expect(qr.explorerUrl).toContain('bscscan.com/address/' + identity.address);
		expect(qr.account.lines.join('')).toBe(identity.address);
	});

	it('offers funding only on a live Arbitrum USDC receive code for the same wallet', () => {
		const usdc = {
			...USDC_BNB,
			chain_id: 42161,
			decimals: 6,
			token_address: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831'
		};
		const offered = (changes: Partial<FlowsLiveInputs>) => {
			const live = withLiveFlow(buildFlowState('r3', fm, identicon), {
				...inputs,
				selectedToken: usdc,
				...changes
			});
			if (live.sheet?.kind !== 'receive-qr') throw new Error('expected a receive code');
			return live.sheet.model.usdcFunding;
		};
		expect(offered({})?.notice).toContain('may earn fees');
		const zh = offered({ fm: resolveWalletFlowMessages('zh') });
		expect(zh?.notice).toContain('手续费');
		expect(zh?.notice).toContain('收款地址');
		expect(zh?.swap).toContain('兑换');
		expect(zh?.bridge).toContain('跨链');
		expect(offered({ fm: undefined })).toBeUndefined();
		expect(offered({ selectedToken: USDC_BNB })).toBeUndefined();
		expect(
			offered({ selectedToken: { ...usdc, token_address: identity.address } })
		).toBeUndefined();
		expect(offered({ selectedToken: { ...usdc, spam: true } })).toBeUndefined();
		expect(offered({ space: 'testnet' })).toBeUndefined();
		expect(offered({ balance: { ...BALANCE, address: null } })).toBeUndefined();
		expect(offered({ balance: { ...BALANCE, address: '0x1234' } })).toBeUndefined();
	});

	it('the asset variant is about the held token: symbol, chain, contract, its own mark', () => {
		const live = withLiveFlow(buildFlowState('r3', fm, identicon), {
			...inputs,
			selectedToken: USDC_BNB
		});
		if (live.sheet?.kind !== 'receive-qr') throw new Error('r3 shows the code');
		const qr = live.sheet.model;
		expect(qr.title).toContain('USDC');
		expect(qr.title).toContain('BNB Chain');
		expect(qr.contract?.copyValue).toBe(USDC_BNB.token_address);
		expect(qr.centre.ticker).toBe('USDC');
		expect(qr.centre.badgeHidden).toBe(false);
	});
});

/** A real `payment_request` core (the wasm `engine.server` already loaded), driven as the route drives it. */
function payCore(): { send(event: PaymentRequestEvent): PaymentRequestView; free(): void } {
	const core = new PaymentRequestCore();
	return {
		send: (event) =>
			(JSON.parse(core.dispatch(JSON.stringify(event))) as { view: PaymentRequestView }).view,
		free: () => core.free()
	};
}

describe('the include-network switch (spec 090)', () => {
	const start: PaymentRequestEvent = {
		type: 'start',
		account: identity.address,
		recipient: identity.address,
		base_url: 'https://wallet.getvela.app/pay'
	};

	it('is drawn off in the gallery, with no hint', () => {
		const drawn = buildFlowState('r2', fm, identicon);
		if (drawn.sheet?.kind !== 'receive-qr') throw new Error('r2 shows the code');
		expect(drawn.sheet.model.network).toEqual({ label: fm['receive.includeNetwork'], on: false });
	});

	it('draws what the core says: off = the bare address, on = the network URI on screen and in the saved card', () => {
		const core = payCore();
		try {
			core.send(start);
			const at = { ...inputs, receiveChainId: 100 };
			const off = core.send(receiveAssetPicked(at, false));
			const offQr = withLiveFlow(buildFlowState('r2', fm, identicon), { ...at, pay: off });
			if (offQr.sheet?.kind !== 'receive-qr') throw new Error('r2 shows the code');
			expect(offQr.sheet.model.network).toEqual({
				label: fm['receive.includeNetwork'],
				on: false,
				hint: undefined
			});
			expect(offQr.sheet.model.code).toEqual(encodeQr(identity.address));
			expect(offQr.sheet.model.share?.code).toEqual(encodeShareQr(identity.address));

			const on = core.send({ type: 'include_network_changed', include: true });
			const uri = `ethereum:${identity.address}@100`;
			expect(on.qr_value).toBe(uri);
			expect(on.copy_payload).toBe(identity.address);
			const onQr = withLiveFlow(buildFlowState('r2', fm, identicon), { ...at, pay: on });
			if (onQr.sheet?.kind !== 'receive-qr') throw new Error('r2 shows the code');
			expect(onQr.sheet.model.network).toEqual({
				label: fm['receive.includeNetwork'],
				on: true,
				hint: fm['receive.includeNetworkHint']
			});
			expect(onQr.sheet.model.code).toEqual(encodeQr(uri));
			expect(onQr.sheet.model.share?.code).toEqual(encodeShareQr(uri));

			// Vela's own scanner reads it back to the same address and chain.
			expect(parseEIP681(on.qr_value)).toMatchObject({
				recipient: identity.address,
				chainId: 100,
				isNative: true
			});
		} finally {
			core.free();
		}
	});

	it('a token code names only its network', () => {
		const core = payCore();
		try {
			core.send(start);
			const at = { ...inputs, selectedToken: USDC_BNB };
			core.send(receiveAssetPicked(at, true));
			const on = core.send({ type: 'include_network_changed', include: true });
			expect(on.qr_value).toBe(`ethereum:${identity.address}@56`);
			const qr = withLiveFlow(buildFlowState('r3', fm, identicon), { ...at, pay: on });
			if (qr.sheet?.kind !== 'receive-qr') throw new Error('r3 shows the code');
			expect(qr.sheet.model.code).toEqual(encodeQr(on.qr_value));
		} finally {
			core.free();
		}
	});

	it.each([false, true])(
		'ignores a previous wallet’s Arbitrum USDC code (network %s)',
		(include) => {
			const core = payCore();
			try {
				core.send(start);
				const selectedToken = {
					...USDC_BNB,
					chain_id: 42161,
					decimals: 6,
					token_address: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831'
				};
				core.send(receiveAssetPicked({ selectedToken }, true));
				const pay = core.send({ type: 'include_network_changed', include });
				const receive = (address: string) => {
					const live = withLiveFlow(buildFlowState('r3', fm, identicon), {
						...inputs,
						selectedToken,
						pay,
						identity: { ...identity, address },
						balance: { ...BALANCE, address }
					});
					if (live.sheet?.kind !== 'receive-qr') throw new Error('r3 shows the code');
					return live.sheet.model;
				};
				const ready = receive(identity.address);
				expect(ready.usdcFunding).toBeDefined();
				expect(ready.code).toEqual(encodeQr(pay.qr_value));

				const next = '0x2222222222222222222222222222222222222222';
				const switching = receive(next);
				expect(switching.usdcFunding).toBeUndefined();
				expect(switching.network).toBeUndefined();
				expect(switching.code).toEqual(encodeQr(next));
				expect(switching.share?.code).toEqual(encodeShareQr(next));
			} finally {
				core.free();
			}
		}
	);

	it('an answer about another network is not drawn: the bare address, no switch', () => {
		const core = payCore();
		try {
			core.send(start);
			core.send(receiveAssetPicked({ receiveChainId: 100 }, false));
			const on = core.send({ type: 'include_network_changed', include: true });
			const qr = withLiveFlow(buildFlowState('r2', fm, identicon), {
				...inputs,
				receiveChainId: 56,
				pay: on
			});
			if (qr.sheet?.kind !== 'receive-qr') throw new Error('r2 shows the code');
			expect(qr.sheet.model.code).toEqual(encodeQr(identity.address));
			expect(qr.sheet.model.network).toBeUndefined();
		} finally {
			core.free();
		}
	});
});

describe('the phone token screen (T483)', () => {
	it('is the held token, with its whole contract to copy and its explorer page', () => {
		const live = withLiveFlow(buildFlowState('t2', fm, identicon), {
			...inputs,
			selectedToken: USDC_BNB
		});
		if (live.sheet?.kind !== 'token-detail') throw new Error('t2 is the token sheet');
		const t = live.sheet.model;
		expect(t.symbol).toBe('USDC');
		expect(t.chain).toBe('BNB Chain');
		// The asset list's ladder (spec 078): 4 places from 1, half up — the
		// same digits the home row and Send's token card show for it.
		expect(t.balance).toBe('3.8473 USDC');
		const contract = t.facts.find((f) => f.copyValue !== undefined);
		expect(contract?.copyValue).toBe(USDC_BNB.token_address);
		expect(contract?.value).not.toBe(USDC_BNB.token_address);
		expect(t.explorerUrl).toContain('/token/' + USDC_BNB.token_address);
		expect(t.explorerUrl).toContain('?a=' + identity.address);
	});

	it('stays the drawn picture without a token to be about', () => {
		const drawn = buildFlowState('t2', fm, identicon);
		const live = withLiveFlow(drawn, inputs);
		expect(live.sheet).toEqual(drawn.sheet);
	});
});

describe('the desktop column title (T484)', () => {
	it('follows the live body: a live send form is titled for its token', () => {
		const drawn = buildDesktopFlowState('dsd2', fm, identicon);
		const send: NonNullable<FlowsLiveInputs['send']> = {
			send: {
				stage: 'enter_details',
				loading: false,
				locked: false,
				amount_locked: false,
				lock_error: null,
				resolving_lock: false,
				adding_network: false,
				add_network_msg: null,
				tokens: [],
				selected_token: {
					network: 'arbitrum',
					chain_id: 42161,
					symbol: 'ETH',
					balance: '0.225852',
					decimals: 18,
					token_address: null,
					price_usd: 2450,
					spam: false
				},
				recipient: '',
				request_chain_id: null,
				can_change_token: false,
				amount: '',
				amount_fiat_code: null,
				denom_toggle_shown: false,
				denom_toggle_enabled: false,
				denom_toggle_reason: null,
				confirm_amount_issue: null,
				token_amount: '',
				confirm_amount: '',
				split_mode: false,
				recipients: [],
				split_over_balance: false,
				picker_target: null,
				multi_select_mode: false,
				multi_selected_ids: [],
				multi_all_valuable_ids: [],
				multi_chain_id: null,
				multi_specs: [],
				recipient_identity: null,
				payees: [],
				recipient_risk: null,
				recipient_is_contract: false,
				amount_warning: null,
				fee: null,
				fee_coin: null,
				fee_issue: null,
				estimating_gas: false,
				can_continue: false,
				can_confirm: false,
				tx: 'idle',
				tx_error: null,
				receipt: null,
				show_scanner: false,
				show_batch_import: false,
				treasury_bootstrap: null,
				is_signing: false,
				multi_chain_id_locked: false
			} as unknown as NonNullable<FlowsLiveInputs['send']>['send'],
			fee: { options: [], fee: null } as unknown as NonNullable<FlowsLiveInputs['send']>['fee'],
			m: fm,
			currency: USD,
			identity,
			identicon,
			sweepPicking: false
		};
		const live = withLiveDesktopFlow(drawn, { ...inputs, send });
		expect(drawn.title).toContain('USDT');
		expect(live.title).toContain('ETH');
		expect(live.title).not.toContain('USDT');
	});
});

/**
 * §37 (review 1-7): an account the core holds the address of back — keys
 * only the key index vouched for, or a group the chain proved another
 * wallet's — gets Receive's words in place of the address, on every receive
 * screen: no row, no code, no copy, no share, no request, no watch.
 */
describe('§37: Receive with no address', () => {
	const unconfirmed = {
		receivable: false,
		identity: 'unconfirmed' as const,
		title_key: 'receive.unconfirmed.title',
		body_key: 'receive.unconfirmed.body',
		check_first: true
	};
	const refuted = {
		receivable: false,
		identity: 'refuted' as const,
		title_key: 'receive.refuted.title',
		body_key: 'receive.refuted.body',
		check_first: false
	};
	const held = (standing: ReceiveStanding, checking = false): FlowsLiveInputs => ({
		...inputs,
		pay: undefined,
		receiveWatch: { deposits: [] } as unknown as FlowsLiveInputs['receiveWatch'],
		receiveHeld: { standing, checking }
	});
	const noAddress = (model: unknown) => {
		const text = JSON.stringify(model);
		expect(text).not.toContain(identity.address);
		expect(text).not.toContain(identity.address.slice(2, 8));
	};

	it('the list: no row, no address — the core’s words and Check again', () => {
		const live = withLiveFlow(buildFlowState('r1', fm, identicon), held(unconfirmed));
		if (live.base.kind !== 'receive-list') throw new Error('r1 is the list');
		expect(live.base.model.rows).toEqual([]);
		expect(live.base.model.held).toEqual({
			title: fm['receive.unconfirmed.title'],
			body: fm['receive.unconfirmed.body'],
			checkAgain: fm['receive.unconfirmed.checkAgain']
		});
		noAddress(live.base.model);
	});

	it('the code: no QR, no lines, no share card, no request switch, no watch, no explorer', () => {
		for (const state of ['r2', 'r3'] as const) {
			const live = withLiveFlow(buildFlowState(state, fm, identicon), {
				...held(unconfirmed),
				selectedToken: USDC_BNB
			});
			if (live.sheet?.kind !== 'receive-qr') throw new Error(`${state} shows the code`);
			const model = live.sheet.model;
			expect(model.held?.title).toBe(fm['receive.unconfirmed.title']);
			expect(model.code).toBeUndefined();
			expect(model.share).toBeUndefined();
			expect(model.network).toBeUndefined();
			expect(model.watch).toBeUndefined();
			expect(model.explorerUrl).toBeUndefined();
			expect(model.account.lines).toEqual(['', '']);
			noAddress(model);
		}
	});

	it('while the chain is asked: "Checking on-chain…", and no Check again to press twice', () => {
		const live = withLiveFlow(buildFlowState('r1', fm, identicon), held(unconfirmed, true));
		if (live.base.kind !== 'receive-list') throw new Error('r1 is the list');
		expect(live.base.model.held?.checking).toBe(fm['receive.unconfirmed.checking']);
		expect(live.base.model.held?.checkAgain).toBeUndefined();
	});

	it('refuted: its own words, and nothing to check again', () => {
		const live = withLiveDesktopFlow(buildDesktopFlowState('dr1', fm, identicon), held(refuted));
		if (live.body.kind !== 'receive-list') throw new Error('dr1 is the list');
		expect(live.body.model.held).toEqual({
			title: fm['receive.refuted.title'],
			body: fm['receive.refuted.body']
		});
		noAddress(live.body.model);
	});

	it('the saved picture carries no address either', () => {
		const live = withLiveFlow(buildFlowState('r4', fm, identicon), held(unconfirmed));
		if (live.base.kind !== 'share-card') throw new Error('r4 is the card');
		expect(live.base.model.code).toBeUndefined();
		noAddress(live.base.model);
	});

	it('a receivable account is Receive as ever', () => {
		const live = withLiveFlow(
			buildFlowState('r1', fm, identicon),
			held({ ...unconfirmed, receivable: true, identity: 'confirmed', check_first: false })
		);
		if (live.base.kind !== 'receive-list') throw new Error('r1 is the list');
		expect(live.base.model.held).toBeUndefined();
		expect(live.base.model.rows[0]?.addressFull).toBe(identity.address);
	});
});

/**
 * Spec 111 B14: a wallet not known to be active on Ethereum ("not saved to
 * Ethereum" in the copy). Receive offers Ethereum only — the owner's words,
 * the storage line when the browser refused, no amounts — every other network
 * says it opens once saved, with no copy and no code; an unconfirmed
 * activation is said as such. Active (no scope): Receive as ever.
 */
describe('B14: Receive before the wallet is saved to Ethereum', () => {
	const scoped = (
		activation: 'not_active' | 'unknown',
		durable: boolean | null = null,
		basis: ActivationBasis | null = null
	): FlowsLiveInputs => {
		const pre = preActivation(activation, basis, durable);
		if (pre === null) throw new Error('the core said nothing for a wallet not active');
		return { ...inputs, pay: undefined, receiveScope: { pre } };
	};

	it('the list: Ethereum open, every other network closed until saved', () => {
		const live = withLiveFlow(buildFlowState('r1', fm, identicon), scoped('not_active'));
		if (live.base.kind !== 'receive-list') throw new Error('r1 is the list');
		const model = live.base.model;
		expect(model.notice).toEqual({
			title: fm['receive.beforeActivation.notActive'],
			lines: []
		});
		const ethereum = model.rows.filter((row) => row.chainId === 1);
		expect(ethereum).toHaveLength(1);
		expect(ethereum[0]?.addressFull).toBe(identity.address);
		expect(ethereum[0]?.locked).toBeUndefined();
		const others = model.rows.filter((row) => row.chainId !== 1);
		expect(others.length).toBeGreaterThan(0);
		for (const row of others) {
			expect(row.locked).toBe(fm['receive.beforeActivation.othersLocked']);
			expect(row.addressFull).toBeUndefined();
		}
	});

	it('the browser refused to keep this site’s data: its line', () => {
		const live = withLiveFlow(buildFlowState('r1', fm, identicon), scoped('not_active', false));
		if (live.base.kind !== 'receive-list') throw new Error('r1 is the list');
		expect(live.base.model.notice?.lines).toEqual([fm['activation.storageAtRisk']]);
	});

	it('unconfirmed: the gate’s "can’t confirm", then Ethereum only', () => {
		const live = withLiveFlow(buildFlowState('r1', fm, identicon), scoped('unknown'));
		if (live.base.kind !== 'receive-list') throw new Error('r1 is the list');
		expect(live.base.model.notice?.title).toBe(fm['activation.gate.unknownReason']);
		expect(live.base.model.notice?.lines).toEqual([fm['receive.beforeActivation.notActive']]);
		expect(live.base.model.rows.some((row) => row.locked !== undefined)).toBe(true);
	});

	it('the wallet’s own Save still confirming: said so, never "can’t confirm"; Ethereum only', () => {
		const live = withLiveFlow(
			buildFlowState('r1', fm, identicon),
			scoped('unknown', null, 'deployment_pending')
		);
		if (live.base.kind !== 'receive-list') throw new Error('r1 is the list');
		const model = live.base.model;
		expect(model.notice?.title).toBe(fm['activation.gate.deploymentPendingReason']);
		expect(model.notice?.title).not.toBe(fm['activation.gate.unknownReason']);
		expect(model.notice?.lines).toEqual([fm['receive.beforeActivation.notActive']]);
		const others = model.rows.filter((row) => row.chainId !== 1);
		expect(others.length).toBeGreaterThan(0);
		for (const row of others) expect(row.locked).toBe(fm['receive.beforeActivation.othersLocked']);
		expect(model.rows.find((row) => row.chainId === 1)?.locked).toBeUndefined();
		// Another network's code: the same words in its place, no code.
		const sheet = withLiveFlow(buildFlowState('r3', fm, identicon), {
			...scoped('unknown', null, 'deployment_pending'),
			selectedToken: USDC_BNB
		});
		if (sheet.sheet?.kind !== 'receive-qr') throw new Error('r3 shows the code');
		expect(sheet.sheet.model.held?.title).toBe(fm['activation.gate.deploymentPendingReason']);
		expect(sheet.sheet.model.code).toBeUndefined();
	});

	it('the Ethereum code: drawn, with the warning above it', () => {
		const live = withLiveFlow(buildFlowState('r2', fm, identicon), {
			...scoped('not_active'),
			receiveChainId: 1
		});
		if (live.sheet?.kind !== 'receive-qr') throw new Error('r2 shows the code');
		expect(live.sheet.model.code).toBeDefined();
		expect(live.sheet.model.held).toBeUndefined();
		expect(live.sheet.model.notice?.title).toBe(fm['receive.beforeActivation.notActive']);
	});

	it('another network’s code (a held token, a filter): no code — the words instead', () => {
		const live = withLiveFlow(buildFlowState('r3', fm, identicon), {
			...scoped('not_active'),
			selectedToken: USDC_BNB
		});
		if (live.sheet?.kind !== 'receive-qr') throw new Error('r3 shows the code');
		const model = live.sheet.model;
		expect(model.held?.title).toBe(fm['receive.beforeActivation.notActive']);
		expect(model.code).toBeUndefined();
		expect(model.share).toBeUndefined();
		expect(model.account.lines).toEqual(['', '']);
	});

	it('active: no scope, no notice, every network open', () => {
		expect(preActivation('active', null, false)).toBeNull();
		const live = withLiveFlow(buildFlowState('r1', fm, identicon), { ...inputs, pay: undefined });
		if (live.base.kind !== 'receive-list') throw new Error('r1 is the list');
		expect(live.base.model.notice).toBeUndefined();
		expect(live.base.model.rows.every((row) => row.locked === undefined)).toBe(true);
	});
});
