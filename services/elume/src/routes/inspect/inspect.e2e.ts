// End to end: the production build (workerd), the real wasm core, a browser.
// What the core decides is unit-tested in Rust; these tests prove a pasted
// request reaches the classifier and every part of its answer reaches the page.
import { expect, test, type Page } from '@playwright/test';
import { inspect, network, requestBox } from './e2e-helpers.ts';

const ALICE = '0x1111111111111111111111111111111111111111';
const HASH = '0x8c3b3b1d1c7e0e6f8a5b2d4e6f8a0b2c4d6e8f0a1b3c5d7e9f0a2b4c6d8e0f1a';

const hex = (text: string) =>
	'0x' + [...new TextEncoder().encode(text)].map((b) => b.toString(16).padStart(2, '0')).join('');

const report = (page: Page) => page.getByTestId('report');
const facts = (page: Page) => page.getByTestId('request').getByTestId('facts');
const risks = (page: Page) => page.getByTestId('request').getByTestId('risks');
const inferences = (page: Page) => page.getByTestId('request').getByTestId('inferences');

async function expectScope(page: Page) {
	await expect(page.getByTestId('scope')).toContainText(
		'This is a classification, not a safety check.'
	);
}

/** A fact row: the <dd> right after the <dt> with this label. */
const fact = (page: Page, label: string) => facts(page).locator(`dt:text-is("${label}") + dd`);

test.beforeEach(async ({ page }) => {
	// No real network: contract calls start checks, which find nothing here.
	await network(page);
	await page.goto('/inspect');
});

test('starts empty, with nothing to inspect', async ({ page }) => {
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Inspect a signature request');
	await expect(page.getByRole('button', { name: 'Inspect', exact: true })).toBeDisabled();
	await expect(report(page)).toHaveCount(0);
});

test('a token transfer: facts, the transfer as an effect (not a risk), a hedged inference', async ({
	page
}) => {
	await inspect(page, {
		method: 'eth_sendTransaction',
		params: [
			{
				from: ALICE,
				to: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
				data: '0xa9059cbb000000000000000000000000222222222222222222222222222222222222222200000000000000000000000000000000000000000000000000000000000f4240',
				maxFeePerGas: '0x2540be400',
				chainId: '0x1'
			}
		]
	});
	await expect(page.getByRole('heading', { name: 'Classification: Transaction' })).toBeVisible();
	await expectScope(page);
	await expect(fact(page, 'Method')).toHaveText('eth_sendTransaction');
	await expect(fact(page, 'To')).toHaveText('0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48');
	await expect(fact(page, 'Function selector')).toHaveText('0xa9059cbb');
	await expect(fact(page, 'Chain ID')).toHaveText('1');
	// What the call does, by its selector: an effect (not a risk), an
	// inference that says so.
	await expect(risks(page)).toContainText(
		'None found at this stage. That is not a finding that the request is safe.'
	);
	const effects = page.getByTestId('request').getByTestId('effects');
	await expect(effects).toContainText('Sends tokens');
	await expect(effects).toContainText('to 0x2222222222222222222222222222222222222222');
	await expect(effects).toContainText('identified by its 4-byte selector');
	await expect(inferences(page)).toContainText('contract call');
	await expect(inferences(page)).toContainText('decodes its arguments where it can');
});

test('typed data without a chain ID is a potential risk', async ({ page }) => {
	await inspect(page, {
		method: 'eth_signTypedData_v4',
		params: [
			ALICE,
			JSON.stringify({
				types: {
					EIP712Domain: [{ name: 'name', type: 'string' }],
					Permit: [{ name: 'owner', type: 'address' }]
				},
				primaryType: 'Permit',
				domain: { name: 'USD Coin' },
				message: { owner: ALICE }
			})
		]
	});
	await expect(
		page.getByRole('heading', { name: 'Classification: Typed data (EIP-712)' })
	).toBeVisible();
	await expect(fact(page, 'Primary type')).toHaveText('Permit');
	await expect(fact(page, 'Domain chain ID')).toHaveText('not set');
	await expect(risks(page)).toContainText('Domain has no chain ID');
});

test('an EIP-712 PackedUserOperation is routed as a user operation', async ({ page }) => {
	await inspect(page, {
		method: 'eth_signTypedData_v4',
		params: [
			ALICE,
			{
				types: {
					EIP712Domain: [{ name: 'name', type: 'string' }],
					PackedUserOperation: [{ name: 'sender', type: 'address' }]
				},
				primaryType: 'PackedUserOperation',
				domain: {
					name: 'ERC4337',
					version: '1',
					chainId: 10,
					verifyingContract: '0x4337084D9E255Ff0702461CF8895CE9E3b5Ff108'
				},
				message: {
					sender: '0x3333333333333333333333333333333333333333',
					nonce: '0',
					initCode: '0x',
					callData: '0xb61d27f6',
					paymasterAndData: '0x'
				}
			}
		]
	});
	await expect(
		page.getByRole('heading', { name: 'Classification: ERC-4337 user operation' })
	).toBeVisible();
	await expect(fact(page, 'Sender (smart account)')).toHaveText(
		'0x3333333333333333333333333333333333333333'
	);
	await expect(inferences(page)).toContainText('Treated as a user operation, not plain typed data');
	await expect(inferences(page)).toContainText('EntryPoint v0.8');
});

test('a sign-in message, with params in the wrong order', async ({ page }) => {
	const siwe = `app.example.com wants you to sign in with your Ethereum account:\n${ALICE}\n\nURI: https://app.example.com\nVersion: 1\nChain ID: 1\nNonce: 32891756\nIssued At: 2026-11-16T10:00:00Z`;
	await inspect(page, { method: 'personal_sign', params: [ALICE, hex(siwe)] });
	await expect(
		page.getByRole('heading', { name: 'Classification: Message (personal_sign)' })
	).toBeVisible();
	await expect(fact(page, 'Content')).toHaveText('UTF-8 text');
	await expect(fact(page, 'Text')).toContainText('wants you to sign in');
	await expect(risks(page)).toContainText('Parameters in non-standard order');
	await expect(inferences(page)).toContainText('Looks like Sign-In with Ethereum');
	await expect(inferences(page)).toContainText('has not been checked against the site');
});

test('eth_sign of a hash is blind', async ({ page }) => {
	await inspect(page, { method: 'eth_sign', params: [ALICE, HASH] });
	await expect(
		page.getByRole('heading', { name: 'Classification: Raw signature (eth_sign)' })
	).toBeVisible();
	await expect(risks(page)).toContainText('Blind signature');
	await expect(risks(page)).toContainText('Data may be a hash');
});

test('a wallet_sendCalls batch lists each call', async ({ page }) => {
	await inspect(page, {
		method: 'wallet_sendCalls',
		params: [
			{
				version: '2.0.0',
				chainId: '0x2105',
				atomicRequired: true,
				calls: [
					{ to: ALICE, data: '0x095ea7b3' },
					{ to: ALICE, value: '0x1' }
				]
			}
		]
	});
	await expect(
		page.getByRole('heading', { name: 'Classification: Batch of calls (EIP-5792)' })
	).toBeVisible();
	await expect(fact(page, 'Calls')).toHaveText('2');
	await expect(inferences(page)).toContainText('Call 1: contract call');
	await expect(inferences(page)).toContainText('Call 2: plain transfer, by shape');
});

for (const [name, request, title, detail] of [
	['invalid JSON', '{"method": ', 'Not valid JSON', 'Paste one JSON-RPC request'],
	[
		'a non-signing method',
		{ method: 'eth_call', params: [] },
		'Not a signature request',
		'"eth_call"'
	],
	[
		'malformed params',
		{ method: 'wallet_sendCalls', params: [{ calls: [] }] },
		'This batch of calls cannot be read',
		'“calls” is empty'
	]
] as const) {
	test(`${name} is an explicit error`, async ({ page }) => {
		await inspect(page, request);
		// Said in the interface's words, keyed on the core's title; Pro keeps the core's own words.
		const alert = page.getByRole('alert');
		await expect(alert).toHaveAttribute('data-title', title);
		await expect(alert.getByRole('heading')).toBeVisible();
		await expect(alert).toContainText(detail);
		await expect(report(page)).toHaveCount(0);
	});
}

test('editing marks the result stale; Clear resets', async ({ page }) => {
	await inspect(page, { method: 'eth_sign', params: [ALICE, HASH] });
	await expect(report(page)).toBeVisible();

	await requestBox(page).fill('{}');
	await expect(
		page.getByText('The request or the settings changed after this result was produced.')
	).toBeVisible();
	await expect(report(page)).toBeVisible();

	await page.getByRole('button', { name: 'Clear' }).click();
	await expect(requestBox(page)).toHaveValue('');
	await expect(report(page)).toHaveCount(0);
	await expect(page.getByText('The request or the settings changed')).toHaveCount(0);
});

test('a classification never reads as a safety verdict', async ({ page }) => {
	for (const request of [
		{ method: 'personal_sign', params: [hex('hello'), ALICE] },
		{ method: 'eth_sendTransaction', params: [{ to: ALICE, value: '0x1' }] }
	]) {
		await inspect(page, request);
		await expectScope(page);
		const text = (await report(page).innerText()).toLowerCase();
		for (const verdict of ['safe to sign', 'looks safe', 'no risk', 'trusted', 'legitimate']) {
			expect(text).not.toContain(verdict);
		}
	}
});
