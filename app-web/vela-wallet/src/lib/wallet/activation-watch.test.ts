/**
 * Spec 111 "Activate": what the home's card stands on — the activation read,
 * then (only while not active) the fee and the balance — and the core's card
 * over them. A wallet the device knows as active is not read; a newer follow
 * wins over an older one.
 */
import '#lib/i18n/wasm-init.server.ts';
import { describe, expect, it, vi } from 'vitest';
import type { Activation } from '#lib/core/generated/Activation.ts';
import { ActivationWatch, type ActivationReads } from './activation-watch.svelte';

const ADDRESS = '0x88cCA0EeDbF2C4426110bbFc998F048689266894';
const WEI = (eth: number) => (BigInt(Math.round(eth * 1e6)) * 10n ** 12n).toString();

function reads(activation: Activation, fee: string | null, balance: string | null) {
	return {
		activation: vi.fn(async (_address: string, known: boolean) =>
			known ? ('active' as const) : activation
		),
		fee: vi.fn(async () => fee),
		balance: vi.fn(async () => balance)
	} satisfies ActivationReads;
}

describe('ActivationWatch', () => {
	it('not active, covered: a live card with the quoted fee', async () => {
		const r = reads('not_active', WEI(0.002), WEI(0.01));
		const watch = new ActivationWatch(r);
		await watch.follow(ADDRESS, '04ab', false);
		expect(watch.card).toMatchObject({ address: ADDRESS, chain_id: 1, enabled: true });
		expect(watch.card?.fee_wei).toBe(WEI(0.002));
		expect(r.fee).toHaveBeenCalledWith(ADDRESS, '04ab');
	});

	it('not active, short: a card that says so, Activate shut', async () => {
		const watch = new ActivationWatch(reads('not_active', WEI(0.002), '0'));
		await watch.follow(ADDRESS, undefined, false);
		expect(watch.card).toMatchObject({ enabled: false });
		expect(watch.card?.shortfall_wei).toBe(WEI(0.002));
	});

	it('the fee could not be quoted: a card with the fee pending, Activate shut', async () => {
		const watch = new ActivationWatch(reads('not_active', null, WEI(1)));
		await watch.follow(ADDRESS, undefined, false);
		expect(watch.card).toMatchObject({ enabled: false, fee_wei: null });
	});

	it('active: no card, and neither the fee nor the balance is read', async () => {
		const r = reads('active', WEI(0.002), WEI(1));
		const watch = new ActivationWatch(r);
		await watch.follow(ADDRESS, undefined, false);
		expect(watch.card).toBeNull();
		expect(r.fee).not.toHaveBeenCalled();
		expect(r.balance).not.toHaveBeenCalled();
	});

	it('unknown (Ethereum did not answer): no card — never drawn as either', async () => {
		const watch = new ActivationWatch(reads('unknown', WEI(0.002), WEI(1)));
		await watch.follow(ADDRESS, undefined, false);
		expect(watch.activation).toBe('unknown');
		expect(watch.card).toBeNull();
	});

	it('known as active on this device: answered without a read of the chain', async () => {
		const r = reads('not_active', WEI(0.002), WEI(1));
		const watch = new ActivationWatch(r);
		await watch.follow(ADDRESS, undefined, true);
		expect(r.activation).toHaveBeenCalledWith(ADDRESS, true);
		expect(watch.card).toBeNull();
	});
});
