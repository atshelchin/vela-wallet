import { describe, expect, test } from 'vitest';
import { decodeFunctionData, type Hex } from 'viem';
import type { Access, Item } from './api';
import { sub3Abi } from './contract';
import { decide, hostMatches, parseUnits, paymentCall } from './checkout';
import { balanceUsd, itemIdOf, longerForNoMore, parseUsd, quote, usd } from './format';

const user = '0x1111111111111111111111111111111111111111';
const other = '0x2222222222222222222222222222222222222222';
const productId = `0x${'ab'.repeat(32)}` as Hex;
const orderId = `0x${'cd'.repeat(32)}` as Hex;

const tier = (key: string, level: number, price = '5000000'): Item => ({
	key,
	itemId: itemIdOf(key),
	kind: 'tier',
	name: key,
	active: true,
	level,
	price: '',
	priceUnits: price,
	credits: '0'
});
const basic = tier('basic', 1);
const pro = tier('pro', 2, '20000000');
const team = tier('team', 2, '30000000');
const forever: Item = { ...tier('forever', 0, '99000000'), kind: 'lifetime' };
const pack: Item = { ...tier('credits', 0, '1000000'), kind: 'pack', credits: '1000' };

function access(
	membership?: { tier: Item; active?: boolean; end?: number },
	lifetime: string[] = []
) {
	return {
		lifetime,
		membership: membership && {
			active: membership.active ?? true,
			tier: membership.tier.key,
			tierId: membership.tier.itemId.toUpperCase().replace('0X', '0x'),
			level: membership.tier.level,
			start: 1,
			end: membership.end ?? 2_000_000_000,
			generation: '1',
			revision: '4',
			cycle: null
		}
	} as unknown as Access;
}

describe('decide', () => {
	test('no or expired membership: purchase any tier', () => {
		expect(decide(pro, access(), user, user)).toEqual({ action: 'purchase' });
		expect(decide(pro, null, undefined, user)).toEqual({ action: 'purchase' });
		expect(decide(basic, access({ tier: pro, active: false }), user, user)).toEqual({
			action: 'purchase'
		});
	});
	test('same tier: renewal, by anyone', () => {
		expect(decide(basic, access({ tier: basic }), other, user)).toEqual({ action: 'renewal' });
	});
	test('strictly higher level by the beneficiary: upgrade', () => {
		expect(decide(pro, access({ tier: basic }), user, user)).toEqual({ action: 'upgrade' });
	});
	test('higher level paid by someone else, same level or lower: wait for the end', () => {
		expect(decide(pro, access({ tier: basic, end: 123 }), other, user)).toEqual({
			blocked: 'switch-later',
			until: 123,
			higher: true
		});
		expect(decide(team, access({ tier: pro, end: 9 }), user, user)).toEqual({
			blocked: 'switch-later',
			until: 9,
			higher: false
		});
		expect(decide(basic, access({ tier: pro, end: 9 }), user, user)).toMatchObject({
			blocked: 'switch-later'
		});
	});
	test('lifetime once; packs always; inactive items not at all', () => {
		expect(decide(forever, access(undefined, ['forever']), user, user)).toEqual({
			blocked: 'owned'
		});
		expect(decide(forever, access(), user, user)).toEqual({ action: 'purchase' });
		expect(decide(pack, access({ tier: pro }), user, user)).toEqual({ action: 'purchase' });
		expect(decide({ ...pack, active: false }, access(), user, user)).toEqual({
			blocked: 'inactive'
		});
	});
});

test('units: default, bounds, ignored for lifetime', () => {
	expect(parseUnits(null, 'tier')).toBeNull();
	expect(parseUnits('12', 'tier')).toBe(12);
	expect(parseUnits('7', 'lifetime')).toBe(1);
	expect(() => parseUnits('0', 'pack')).toThrow();
	expect(() => parseUnits('121', 'tier')).toThrow();
	expect(() => parseUnits('1.5', 'tier')).toThrow();
});

test('a year of a tier costs ten months; fourteen months cost twelve', () => {
	expect(quote('tier', 5_000_000n, 12, 6).total).toBe(50_000_000n);
	expect(quote('tier', 5_000_000n, 14, 6).total).toBe(60_000_000n);
	expect(quote('pack', 1_000_000n, 12, 6).total).toBe(12_000_000n);
	expect(quote('tier', 100_000_000n, 12, 6)).toEqual({
		total: 1_000_000_000n,
		fee: 10_050_000n,
		net: 989_950_000n
	});
});

test('payment calls carry the shown terms', () => {
	const sub = paymentCall({
		action: 'purchase',
		item: basic,
		productId,
		units: 12,
		beneficiary: user,
		orderId
	});
	expect(sub.total).toBe(50_000_000n);
	expect(decodeFunctionData({ abi: sub3Abi, data: sub.data })).toMatchObject({
		functionName: 'subscribe',
		args: [productId, basic.itemId, 12, user, 5_000_000n, orderId]
	});
	const up = paymentCall({
		action: 'upgrade',
		item: pro,
		productId,
		units: 1,
		beneficiary: user,
		orderId,
		revision: 4
	});
	expect(decodeFunctionData({ abi: sub3Abi, data: up.data })).toMatchObject({
		functionName: 'upgrade',
		args: [productId, pro.itemId, 1, 4, 20_000_000n, orderId]
	});
	const life = paymentCall({
		action: 'purchase',
		item: forever,
		productId,
		units: 5,
		beneficiary: user,
		orderId
	});
	expect(life.total).toBe(99_000_000n);
	expect(decodeFunctionData({ abi: sub3Abi, data: life.data }).functionName).toBe('buyLifetime');
	const packs = paymentCall({
		action: 'purchase',
		item: pack,
		productId,
		units: 3,
		beneficiary: user,
		orderId
	});
	expect(packs.total).toBe(3_000_000n);
	expect(decodeFunctionData({ abi: sub3Abi, data: packs.data })).toMatchObject({
		functionName: 'buyPack',
		args: [productId, pack.itemId, 3, user, 1_000_000n, 1000n, orderId]
	});
	expect(() =>
		paymentCall({ action: 'upgrade', item: pro, productId, units: 1, beneficiary: user, orderId })
	).toThrow();
});

test('merchant identity shows only on the verified domain or its subdomains', () => {
	expect(hostMatches('acme.com', 'acme.com')).toBe(true);
	expect(hostMatches('app.acme.com', 'acme.com')).toBe(true);
	expect(hostMatches('APP.Acme.com', 'acme.com')).toBe(true);
	expect(hostMatches('evilacme.com', 'acme.com')).toBe(false);
	expect(hostMatches('acme.com.evil.io', 'acme.com')).toBe(false);
	expect(hostMatches('acme.com', '')).toBe(false);
});

test('amounts follow the token’s decimals (6–18)', () => {
	expect(usd(5_000_000n, 6)).toBe('5.00');
	expect(usd(5n * 10n ** 18n + 10n ** 16n, 18)).toBe('5.01');
	expect(parseUsd('0.10', 18)).toBe(10n ** 17n);
	expect(parseUsd('0.0000001', 6)).toBeNull();
	// The flat fee scales too: $0.05 is 5e16 at 18 decimals.
	expect(quote('tier', 10n ** 19n, 1, 18)).toEqual({
		total: 10n ** 19n,
		fee: 10n ** 17n + 5n * 10n ** 16n,
		net: 10n ** 19n - 10n ** 17n - 5n * 10n ** 16n
	});
});

test('a balance is cut to cents, never rounded up', () => {
	expect(balanceUsd(14_388_595n, 6)).toBe('14.38');
	expect(balanceUsd(9_999n, 6)).toBe('0.00');
	expect(balanceUsd(14_388_595_000_000_000_000n, 18)).toBe('14.38');
	expect(balanceUsd(5_000_000n, 6)).toBe('5.00');
});

test('the full year is offered where fewer months cost as much or more', () => {
	// 12 months bill as 10: 10 months cost the same as 12, 11 cost more.
	expect(longerForNoMore(10, 120)).toBe(12);
	expect(longerForNoMore(11, 120)).toBe(12);
	expect(longerForNoMore(22, 120)).toBe(24);
	expect(longerForNoMore(23, 120)).toBe(24);
	expect(longerForNoMore(118, 120)).toBe(120);
	for (const months of [1, 6, 9, 12, 13, 21, 24, 120])
		expect(longerForNoMore(months, 120)).toBeNull();
	// Never more than the contract takes in one payment.
	expect(longerForNoMore(119, 119)).toBeNull();
	// The offer never costs more than what was asked for.
	for (let months = 1; months <= 120; months++) {
		const year = longerForNoMore(months, 120);
		if (year === null) continue;
		expect(quote('tier', 5_000_000n, year, 6).total).toBeLessThanOrEqual(
			quote('tier', 5_000_000n, months, 6).total
		);
	}
});
