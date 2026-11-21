// End to end: ERC-7730 rendering and ERC-8176 attestation checks, in the
// production build and a real browser. The registry is served from the
// committed reference fixtures (real descriptors from the official registry,
// and Cyfrin's real attestations), so these are deterministic.
import fs from 'node:fs';
import { expect, test, type Page, type Route } from '@playwright/test';
import { inspect, json, network, openSettings, paste, rpc, ZERO_WORD } from './e2e-helpers.ts';

const BUNDLE = JSON.parse(
	fs.readFileSync('rust/crates/elume-core/src/clear_signing/fixtures/reference_cases.json', 'utf8')
);
const REGISTRY_HOST = 'raw.githubusercontent.com';
const REGISTRY_PREFIX = '/ethereum/clear-signing-erc7730-registry/master/';

const WCT = '0xef4461891dfb3ac8572ccf7c794664a8dd927945';
const STAKE_HUB = '0x0000000000000000000000000000000000001010';
const CLAIM_REWARD = '0xb88a802f'; // claimReward()
const CYFRIN = '0x3846c3A30E62075Fa916216b35EF04B8F53931f6';
const EAS = '0xa1207f3bba224e2c9c3c6d5af63d0eb1582ce587';
const RECIPIENT = '0x3000000000000000000000000000000000000003';

const abiString = (s: string) => {
	const hex = Buffer.from(s).toString('hex').padEnd(64, '0');
	return `0x${(32).toString(16).padStart(64, '0')}${s.length.toString(16).padStart(64, '0')}${hex}`;
};
const uint = (n: bigint | number) => `0x${n.toString(16).padStart(64, '0')}`;

/** The official registry, from the fixtures; anything not in them is a 404. */
async function registry(route: Route, url: URL) {
	const path = url.pathname.startsWith(REGISTRY_PREFIX)
		? url.pathname.slice(REGISTRY_PREFIX.length)
		: '';
	if (path === 'index.calldata.json') return json(route, BUNDLE.index.calldata);
	if (path === 'index.eip712.json') return json(route, BUNDLE.index.eip712);
	const file = BUNDLE.files[path];
	return file ? json(route, file) : route.fulfill({ status: 404, body: '404: Not Found' });
}

/** Mainnet: no code anywhere (no proxies), WCT's metadata, EAS revokes nothing. */
const mainnet = rpc(
	() => '0x',
	(call) => {
		if (call.method === 'eth_getBlockByNumber') {
			return { number: '0x1', timestamp: '0x6a000000' } as unknown as string;
		}
		if (call.method !== 'eth_call') return undefined;
		const { to, data } = call.params[0] as { to: string; data: string };
		if (to === EAS) return ZERO_WORD;
		if (to !== WCT) return undefined;
		return (
			{ '0x06fdde03': abiString('WalletConnect'), '0x95d89b41': abiString('WCT') }[data] ??
			(data === '0x313ce567' ? uint(18) : undefined)
		);
	}
);

const directory = (route: Route, url: URL) => {
	const chain = Number(/eip155-(\d+)/.exec(url.pathname)?.[1]);
	return json(route, {
		chainId: chain,
		name: chain === 1 ? 'Ethereum Mainnet' : `Chain ${chain}`,
		nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
		rpc: chain === 1116 ? ['https://rpc.core.example'] : []
	});
};

async function online(page: Page) {
	await network(page, {
		[REGISTRY_HOST]: registry,
		'ethereum-data.getvela.app': directory,
		'ethereum-rpc.publicnode.com': mainnet,
		'rpc.core.example': rpc(() => '0x')
	});
}

const transfer = (to: string) => ({
	method: 'eth_sendTransaction',
	params: [
		{
			to,
			chainId: '0x1',
			data: `0xa9059cbb${RECIPIENT.slice(2).padStart(64, '0')}${(5n * 10n ** 18n).toString(16).padStart(64, '0')}`
		}
	]
});

/** Inspects `request` trusting `auditors` (filled once the page is hydrated). */
async function inspectTrusting(page: Page, auditors: string, request: unknown) {
	await paste(page, request);
	await openSettings(page);
	await page.getByLabel('ERC-8176 auditors you trust').fill(auditors);
	await page.getByRole('button', { name: 'Inspect', exact: true }).click();
}

const readable = (page: Page) => page.getByTestId('readable');
const part = (page: Page, name: 'facts' | 'risks' | 'inferences') =>
	readable(page).getByTestId(name);
const fact = (page: Page, label: string) =>
	part(page, 'facts').locator(`dt:text-is("${label}") + dd`);

test('a registry descriptor no trusted auditor attested is shown as a preview', async ({
	page
}) => {
	await online(page);
	await page.goto('/inspect');
	await inspect(page, transfer(WCT));

	const rendering = readable(page).getByTestId('rendering');
	await expect(rendering).toHaveAttribute('data-standing', 'Unattested');
	await expect(rendering.getByTestId('standing')).toHaveText(
		"Preview: descriptor's account, not attested by an auditor you trust"
	);
	await expect(rendering).toContainText('5 WCT');
	await expect(fact(page, 'ERC-7730 descriptor')).toHaveText(
		'registry/walletconnect/calldata-wct.json in the official registry'
	);
	await expect(part(page, 'risks')).toContainText('Descriptor not attested');
	// Cross-checked against a strict decoding of the same bytes.
	await expect(fact(page, 'Coverage')).toHaveText(
		'every argument of the call is shown or marked hidden by the descriptor'
	);
	await expect(part(page, 'inferences')).toContainText("This is the descriptor author's account");
	// The rendering is not a verdict.
	await expect(page.getByTestId('scope')).toContainText('not a safety check');
});

test('a trusted auditor’s attestation is verified and stated as a fact', async ({ page }) => {
	await online(page);
	await page.goto('/inspect');
	await inspectTrusting(page, CYFRIN, {
		method: 'eth_sendTransaction',
		params: [{ to: STAKE_HUB, data: CLAIM_REWARD, chainId: '0x45c' }]
	});

	const rendering = readable(page).getByTestId('rendering');
	await expect(rendering).toHaveAttribute('data-standing', 'Attested');
	await expect(rendering.getByTestId('intent')).toHaveText('Claim rewards');
	await expect(fact(page, 'Attestation (ERC-8176)')).toContainText(
		`${CYFRIN} attested this descriptor`
	);
});

test('an attestation of an earlier version of the descriptor is not believed', async ({ page }) => {
	await online(page);
	await page.goto('/inspect');
	await inspectTrusting(page, CYFRIN, transfer(WCT));

	await expect(readable(page).getByTestId('rendering')).toHaveAttribute(
		'data-standing',
		'Unattested'
	);
	await expect(part(page, 'risks')).toContainText('does not match the computed hash');
});

test('an unknown token’s transfer uses the ERC-20 template, as an inference', async ({ page }) => {
	await online(page);
	await page.goto('/inspect');
	await inspect(page, transfer('0x2000000000000000000000000000000000000002'));

	await expect(readable(page).getByTestId('rendering')).toHaveAttribute(
		'data-standing',
		'Template'
	);
	await expect(part(page, 'inferences')).toContainText("Rendered with elume's ERC-20 template");
});

test('an unreachable registry is said, not skipped', async ({ page }) => {
	await network(page, { 'ethereum-rpc.publicnode.com': mainnet });
	await page.goto('/inspect');
	await inspect(page, transfer(WCT));

	await expect(part(page, 'risks')).toContainText('The ERC-7730 registry could not be read');
	await expect(readable(page).getByTestId('rendering')).toHaveCount(0);
});

test('an auditor that is not an address blocks inspecting', async ({ page }) => {
	await online(page);
	await page.goto('/inspect');
	await paste(page, transfer(WCT));
	await openSettings(page);
	await page.getByLabel('ERC-8176 auditors you trust').fill('cyfrin');
	await expect(page.getByRole('alert')).toHaveText('"cyfrin" is not an auditor address');
});
