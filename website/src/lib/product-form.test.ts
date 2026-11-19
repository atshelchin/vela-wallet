import { expect, test } from 'vitest';
import {
	draftKey,
	handleIssue,
	itemInput,
	itemIssues,
	newItem,
	payToIssue,
	productIssues,
	urlIssue,
	type ProductDraft
} from './product-form';
import { isValidKey } from './format';

const form = (): ProductDraft => ({
	key: '',
	name: 'My app',
	items: [
		{ ...newItem('tier', 1), name: 'Basic', price: '5' },
		{ ...newItem('tier', 2), name: 'Pro', price: '20' },
		{ ...newItem('lifetime'), name: 'Forever', price: '99' },
		{ ...newItem('pack'), name: 'Credits', price: '1', credits: '1000' }
	]
});

test('the three kinds build the contract fields they need and nothing else', () => {
	const draft = form();
	expect(productIssues(draft, 6)).toEqual([]);
	expect(
		draft.items.map((d) => itemInput(d, 6)).map((i) => [i.kind, i.level, i.price, i.credits, i.key])
	).toEqual([
		[1, 1, 5_000_000n, 0n, 'basic'],
		[1, 2, 20_000_000n, 0n, 'pro'],
		[2, 0, 99_000_000n, 0n, 'forever'],
		[3, 0, 1_000_000n, 1000n, 'credits']
	]);
});

test('keys follow the contract rule', () => {
	expect(isValidKey('pro')).toBe(true);
	expect(isValidKey('pro-2')).toBe(true);
	expect(isValidKey('-pro')).toBe(false);
	expect(isValidKey('pro-')).toBe(false);
	expect(isValidKey('Pro')).toBe(false);
	expect(isValidKey('pro_plan')).toBe(false);
	expect(isValidKey('a'.repeat(33))).toBe(false);
	expect(handleIssue('ab')).not.toBeNull();
	expect(handleIssue('acme')).toBeNull();
	expect(handleIssue('a'.repeat(32))).toBeNull();
});

test('names that make no key need a custom one; duplicates are rejected', () => {
	const draft = form();
	draft.items[0].name = '入门';
	expect(draftKey(draft.items[0])).toBe('');
	expect(productIssues(draft, 6).some((e) => e.includes('key must be'))).toBe(true);
	draft.items[0].key = 'pro';
	expect(productIssues(draft, 6)).toContain('Item keys must be unique within the product.');
	draft.items[0].key = 'basic';
	expect(productIssues(draft, 6)).toEqual([]);
});

test('invalid prices, levels and credits are caught before the wallet', () => {
	expect(itemIssues({ ...newItem('tier'), name: 'X', price: '0.05' }, 6)[0]).toMatch(
		/at least \$0.10/
	);
	expect(itemIssues({ ...newItem('tier'), name: 'X', price: '1', level: '0' }, 6)[0]).toMatch(
		/level/
	);
	expect(itemIssues({ ...newItem('pack'), name: 'X', price: '1', credits: '-1' }, 6)[0]).toMatch(
		/credits/
	);
});

test('merchant websites must be https to be verifiable', () => {
	expect(urlIssue('')).toBeNull();
	expect(urlIssue('https://acme.com')).toBeNull();
	expect(urlIssue('http://acme.com')).toMatch(/https/);
	expect(urlIssue('http://localhost:3300')).toMatch(/https/);
	expect(urlIssue('http://localhost:3300', true)).toBeNull();
	expect(urlIssue('http://acme.com', true)).toMatch(/https/);
	expect(urlIssue('acme.com')).toMatch(/full website/);
});

test('prices are parsed in the token’s units', () => {
	const draft = { ...newItem('tier'), name: 'Pro', price: '5' };
	expect(itemInput(draft, 18).price).toBe(5n * 10n ** 18n);
	expect(itemIssues({ ...draft, price: '0.05' }, 18)[0]).toMatch(/at least \$0.10/);
});

test('a payout address is a wallet, never one of sub3’s contracts or the stablecoin', () => {
	const contract = '0x5F7c7E293F3EaDBc730EF62Cf9B6ee11f2d60dF7';
	const token = '0x3600000000000000000000000000000000000000';
	const wallet = '0x1111111111111111111111111111111111111111';
	expect(payToIssue(wallet)).toBeNull();
	expect(payToIssue(wallet, [contract, token, null, undefined])).toBeNull();
	expect(payToIssue('0x0000000000000000000000000000000000000000')).toMatch(/valid payout/);
	expect(payToIssue('acme')).toMatch(/valid payout/);
	// Sub3Checkout would accept these, and nothing paid to them could ever be taken out.
	expect(payToIssue(contract, [contract, token])).toMatch(/would be lost/);
	expect(payToIssue(contract.toLowerCase(), [contract, token])).toMatch(/would be lost/);
	expect(payToIssue(token, [contract, token])).toMatch(/would be lost/);
});
