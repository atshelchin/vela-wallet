// End to end: a contract call through the whole source check, in the
// production build (workerd) and a real browser. Outside APIs are served from
// real recordings (Sourcify, Blockscout, 4byte, eth_getCode / storage on
// mainnet), so these are deterministic; they verify sources by trusting the
// channel, since compiling needs solc from the network. The tests that run
// solc in the browser against the real chain are opt-in (ELUME_E2E_NETWORK=1).
import { expect, test, type Locator, type Page } from '@playwright/test';
import { fixture, inspect, json, network, openSettings, paste, rpc, word } from './e2e-helpers.ts';

const ROUTER = '0x7a250d5630b4cf539739df2c5dacb4c659f2488d';
const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48';
const ZEPPELINOS = '0x7050c9e0f4ca769c69bd3a8ef740bc37934f8e2c036e5a723fd8ee048ed3f8c3';
const SWAP = `0x38ed1739${'00'.repeat(32)}`;
const call = (to: string, data: string, chainId?: string) => ({
	method: 'eth_sendTransaction',
	params: [{ to, data, ...(chainId ? { chainId } : {}) }]
});
const swapOn = (chainId?: string) => call(ROUTER, SWAP, chainId);

const PUBLIC_RPC = 'ethereum-rpc.publicnode.com';
const SOURCIFY = 'sourcify.dev';
const BLOCKSCOUT = 'eth.blockscout.com';
const FOUR_BYTE = 'api.4byte.sourcify.dev';

const routerCode = () => fixture('router_code.hex').trim();
const proxies = () => JSON.parse(fixture('proxies.json'));

const contract = (page: Page) => page.getByTestId('contract');
const section = (page: Page, part: 'facts' | 'risks' | 'inferences') =>
	contract(page).getByTestId(part);
/**
 * A fact's basis: on its own row, or (facts in a run on the same basis) on the
 * line above the run.
 */
const basisOf = (facts: Locator, label: string) =>
	facts
		.locator(`dt:text-is("${label}") + dd + dd`)
		.getByTestId('basis')
		.or(
			facts
				.locator(`dl:has(dt:text-is("${label}"))`)
				.locator('xpath=preceding-sibling::p[contains(@class,"group-basis")][1]')
				.getByTestId('basis')
		);

const fact = (page: Page, label: string) =>
	section(page, 'facts').locator(`dt:text-is("${label}") + dd`);

async function trustChannel(page: Page) {
	await openSettings(page);
	await page.getByLabel('Verify sources').selectOption('TrustChannel');
}

async function inspectTrusting(page: Page, request: unknown) {
	await paste(page, request);
	await trustChannel(page);
	await page.getByRole('button', { name: 'Inspect', exact: true }).click();
}

test('Sourcify sources, trusted: the ABI and function are the channel’s claim', async ({
	page
}) => {
	await network(page, {
		[PUBLIC_RPC]: rpc(() => routerCode()),
		[SOURCIFY]: (route) => json(route, fixture('sourcify_router.json'))
	});
	await page.goto('/inspect');
	await inspectTrusting(page, swapOn('0x1'));

	await expect(contract(page).getByRole('heading', { level: 3 })).toHaveText(
		`Called contract: ${ROUTER} on chain 1`
	);
	// elume's private RPC answers "not configured" here: the public one answered.
	await expect(fact(page, 'Bytecode')).toHaveText(
		'21943 bytes, as returned by public RPC (ethereum-rpc.publicnode.com) (not proven)'
	);
	// Its provenance: the RPC's word, not proven; the sources: Sourcify's claim.
	await expect(basisOf(section(page, 'facts'), 'Bytecode')).toHaveText(
		'RPC, not proven: public RPC (ethereum-rpc.publicnode.com)'
	);
	await expect(basisOf(section(page, 'facts'), 'Sources')).toHaveText('claim: Sourcify');
	await expect(fact(page, 'Source channels')).toHaveText(
		'Sourcify: says verified (match) · Blockscout: not asked'
	);
	await expect(fact(page, 'ABI')).toHaveText(
		'as Sourcify serves it, not reproduced (24 functions)'
	);
	await expect(fact(page, 'Proxy')).toHaveText(
		'no: the code has no DELEGATECALL, so it runs only its own code'
	);
	await expect(section(page, 'facts').locator('dt:text-is("Called function")')).toHaveCount(0);
	await expect(section(page, 'inferences')).toContainText('Not compiled locally');
	await expect(section(page, 'inferences')).toContainText("Sourcify's verification (match)");
	await expect(section(page, 'inferences')).toContainText("Called function, per Sourcify's ABI");
});

test('a ZeppelinOS proxy: the implementation is read, checked, and holds the function', async ({
	page
}) => {
	const usdc = proxies().usdc;
	await network(page, {
		[PUBLIC_RPC]: rpc(
			(address) => (address === ROUTER ? routerCode() : usdc.code),
			({ method, params }) =>
				method === 'eth_getStorageAt' && params[1] === ZEPPELINOS ? word(ROUTER) : undefined
		),
		// The proxy has no sources here; its implementation (the router, standing in) does.
		[SOURCIFY]: (route, url) =>
			url.pathname.includes(ROUTER)
				? json(route, fixture('sourcify_router.json'))
				: json(route, fixture('sourcify_404.json'), 404),
		[BLOCKSCOUT]: (route) => json(route, { message: 'Not found' }, 404)
	});
	await page.goto('/inspect');
	await inspectTrusting(page, call(USDC, SWAP, '0x1'));

	await expect(fact(page, 'Proxy')).toHaveText(`ZeppelinOS proxy: runs the code of ${ROUTER}`);
	await expect(fact(page, 'Proxy read from')).toContainText(
		'storage slot org.zeppelinos.proxy.implementation'
	);
	await expect(fact(page, 'Implementation · Source channels')).toHaveText(
		'Sourcify: says verified (match) · Blockscout: not asked'
	);
	await expect(section(page, 'risks')).toContainText('No verified sources');
	await expect(section(page, 'risks')).toContainText('Upgradeable proxy');
	await expect(section(page, 'inferences')).toContainText(
		"swapExactTokensForTokens(uint256,uint256,address[],address,uint256), from the implementation's ABI"
	);
});

test('no sources anywhere: a risk, and a database guess for the function', async ({ page }) => {
	await network(page, {
		[PUBLIC_RPC]: rpc(() => routerCode()),
		[SOURCIFY]: (route) => json(route, fixture('sourcify_404.json'), 404),
		[BLOCKSCOUT]: (route) => json(route, { message: 'Not found' }, 404),
		[FOUR_BYTE]: (route) => json(route, fixture('four_byte.json'))
	});
	await page.goto('/inspect');
	// Calldata whose bytes fit the database's signature (core round 21: a name whose arguments
	// cannot fit the calldata decodes nothing, said as "no database name fits").
	const w = (hex: string) => hex.padStart(64, '0');
	const fitting =
		'0x38ed1739' +
		[(1_000_000).toString(16), '5', 'a0', ROUTER.slice(2).toLowerCase(), 'ffffffff', '0']
			.map(w)
			.join('');
	await inspect(page, call(ROUTER, fitting, '0x1'));

	await expect(fact(page, 'Source channels')).toHaveText(
		'Sourcify: not verified · Blockscout: not verified'
	);
	await expect(section(page, 'risks')).toContainText('No verified sources');
	await expect(fact(page, 'ABI')).toHaveText('none');
	await expect(section(page, 'inferences')).toContainText(
		'Called function, probably swapExactTokensForTokens(uint256,uint256,address[],address,uint256)'
	);
	await expect(section(page, 'inferences')).toContainText('can share a selector');
});

test('elume’s private RPC is asked before the public one, and named', async ({ page }) => {
	await network(page, { '/api/rpc/1': rpc(() => '0x') });
	await page.goto('/inspect');
	await inspect(page, swapOn('0x1'));
	await expect(fact(page, 'Bytecode')).toHaveText(
		"none, as returned by Elume's RPC service (not proven)"
	);
	await expect(section(page, 'inferences')).toContainText('Not a contract');
});

test('arguments are decoded by name with the channel’s ABI, and dirty bytes are risks', async ({
	page
}) => {
	await network(page, {
		[PUBLIC_RPC]: rpc(() => routerCode()),
		[SOURCIFY]: (route) => json(route, fixture('sourcify_router.json'))
	});
	await page.goto('/inspect');
	const word = (hex: string) => hex.padStart(64, '0');
	const swap =
		'0x38ed1739' +
		[
			(1_000_000).toString(16),
			'5',
			'a0',
			'ff' + '22'.repeat(20), // a nonzero byte above `to`
			(1_700_000_000).toString(16),
			'2',
			'aa'.repeat(20),
			'bb'.repeat(20)
		]
			.map(word)
			.join('');
	await inspectTrusting(page, call(ROUTER, swap, '0x1'));

	const args = contract(page).getByTestId('arguments');
	await expect(args).toHaveAttribute('data-standing', 'Channel');
	await expect(args.getByTestId('function')).toHaveText(
		'swapExactTokensForTokens(uint256,uint256,address[],address,uint256)'
	);
	await expect(args.locator('tr', { hasText: 'amountIn' })).toContainText('1000000');
	await expect(args.locator('tr', { hasText: 'path' }).first()).toContainText('2 items');
	await expect(section(page, 'inferences')).toContainText("Arguments, per Sourcify's ABI");
	await expect(section(page, 'risks')).toContainText(
		'`to`: the 12 bytes above the address are not zero'
	);
});

test('a forwarded call gets a section of its own, decoded with its own ABI', async ({ page }) => {
	// The recorded router answer, its ABI extended with an account's
	// execute and a token's transfer, served for every address.
	const answer = JSON.parse(fixture('sourcify_router.json'));
	answer.abi.push(
		{
			type: 'function',
			name: 'execute',
			stateMutability: 'nonpayable',
			outputs: [],
			inputs: [
				{ name: 'dest', type: 'address' },
				{ name: 'value', type: 'uint256' },
				{ name: 'func', type: 'bytes' }
			]
		},
		{
			type: 'function',
			name: 'transfer',
			stateMutability: 'nonpayable',
			outputs: [{ name: '', type: 'bool' }],
			inputs: [
				{ name: 'to', type: 'address' },
				{ name: 'value', type: 'uint256' }
			]
		}
	);
	await network(page, {
		[PUBLIC_RPC]: rpc(() => routerCode()),
		[SOURCIFY]: (route) => json(route, answer)
	});
	await page.goto('/inspect');
	const word = (hex: string) => hex.padStart(64, '0');
	const transfer = '0xa9059cbb' + word('33'.repeat(20)) + word((5_000_000).toString(16));
	const execute =
		'0xb61d27f6' +
		[USDC.slice(2), '0', '60', (68).toString(16)].map(word).join('') +
		transfer.slice(2).padEnd(192, '0');
	await inspectTrusting(page, call(ROUTER, execute, '0x1'));

	const outer = contract(page).first();
	const nested = outer.getByTestId('nested');
	await expect(nested).toContainText('smart-account execute');
	await expect(nested.getByTestId('nested-item')).toContainText(
		'call to 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'
	);
	await expect(nested.getByTestId('nested-item')).toContainText('calls 0xa9059cbb');
	await expect(outer.getByTestId('inferences')).toContainText(
		'What the call forwards, by its signature'
	);

	const inner = page.getByRole('region', { name: `Called contract › call 1: ${USDC} on chain 1` });
	const args = inner.getByTestId('arguments');
	await expect(args.getByTestId('function')).toHaveText('transfer(address,uint256)');
	await expect(args.locator('tbody tr').nth(1)).toContainText('5000000');
});

test('public RPCs come from the chain directory: one that refuses is skipped', async ({ page }) => {
	await network(page, {
		'ethereum-data.getvela.app': (route) =>
			json(route, {
				chainId: 56,
				rpc: [
					'https://tracker.example',
					'https://refuses.example',
					'https://bsc-rpc.publicnode.com'
				],
				rpcTracking: { 'https://tracker.example': 'yes' }
			}),
		'refuses.example': (route) => route.abort('failed'),
		'bsc-rpc.publicnode.com': rpc(() => '0x')
	});
	await page.goto('/inspect');
	await inspect(page, swapOn('0x38'));
	await expect(fact(page, 'Bytecode')).toHaveText(
		'none, as returned by public RPC (bsc-rpc.publicnode.com) (not proven)'
	);
});

test('without a chain the check waits; with one it runs', async ({ page }) => {
	await network(page, { 'base-rpc.publicnode.com': rpc(() => '0x') });
	await page.goto('/inspect');
	await inspect(page, swapOn());
	await expect(contract(page)).toContainText('Not checked: the request names no chain.');

	// The network picker under the ticket: a choice runs it again on that chain.
	await page
		.getByTestId('network-picker')
		.getByRole('button', { name: 'Base', exact: true })
		.click();
	await expect(contract(page).getByRole('heading', { level: 3 })).toHaveText(
		`Called contract: ${ROUTER} on chain 8453`
	);
	await expect(fact(page, 'Bytecode')).toContainText('public RPC (base-rpc.publicnode.com)');
});

test('the user’s RPC is asked first and named', async ({ page }) => {
	await network(page, { 'rpc.example': rpc(() => '0x') });
	await page.goto('/inspect');
	await paste(page, swapOn('0x1'));
	await openSettings(page);
	await page
		.getByLabel("Your RPC for the request's chain (optional)")
		.fill('https://rpc.example/key');
	await page.getByRole('button', { name: 'Inspect', exact: true }).click();
	await expect(fact(page, 'Bytecode')).toHaveText(
		'none, as returned by your RPC (rpc.example) (not proven)'
	);
});

test('a bad RPC URL blocks inspecting', async ({ page }) => {
	await network(page);
	await page.goto('/inspect');
	await paste(page, swapOn('0x1'));
	await openSettings(page);
	await page.getByLabel("Your RPC for the request's chain (optional)").fill('ftp://rpc.example');
	await expect(page.getByRole('alert')).toHaveText(
		'The RPC must be an https:// URL (or http://localhost).'
	);
	await expect(page.getByRole('button', { name: 'Inspect', exact: true })).toBeDisabled();
});

// ---------------------------------------------------------------------------
// Against the real chain, compiling in the browser (opt-in)
// ---------------------------------------------------------------------------

test.describe('in the browser, against the real chain', () => {
	test.skip(!process.env.ELUME_E2E_NETWORK, 'needs the network: set ELUME_E2E_NETWORK=1');
	test.setTimeout(240_000);
	const slow = { timeout: 200_000 };

	test('a plain contract: Uniswap V2 router', async ({ page }) => {
		await page.goto('/inspect');
		await inspect(page, swapOn('0x1'));
		await expect(fact(page, 'Local compile')).toContainText('reproduced the code on chain', slow);
		await expect(fact(page, 'Called function')).toContainText('swapExactTokensForTokens(');
	});

	test('a ZeppelinOS proxy: USDC and its implementation', async ({ page }) => {
		await page.goto('/inspect');
		const transfer = `0xa9059cbb${'00'.repeat(64)}`;
		await inspect(page, call(USDC, transfer, '0x1'));
		await expect(fact(page, 'Called function')).toContainText(
			"transfer(address,uint256) (hashed here from the implementation's reproduced ABI)",
			slow
		);
		await expect(fact(page, 'Proxy')).toContainText('ZeppelinOS proxy');
		await expect(fact(page, 'Implementation · Local compile')).toContainText('reproduced');
	});

	test('a factory with an embedded contract: Uniswap V2 factory', async ({ page }) => {
		await page.goto('/inspect');
		const createPair = `0xc9c65396${'00'.repeat(64)}`;
		await inspect(page, call('0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f', createPair, '0x1'));
		await expect(fact(page, 'Filled in from the chain')).toContainText(
			'2 metadata sections, located by a second compile',
			slow
		);
		await expect(fact(page, 'Called function')).toContainText('createPair(address,address)');
	});

	test('a diamond: the LI.FI facet for the called selector', async ({ page }) => {
		await page.goto('/inspect');
		await inspect(page, call('0x1231deb6f5749ef6ce6943a275a1d3e7486f4eae', '0x52ef6b2c', '0x1'));
		await expect(fact(page, 'Called function')).toContainText('facetAddresses()', slow);
		await expect(fact(page, 'Proxy')).toContainText('EIP-2535 diamond');
	});
});
