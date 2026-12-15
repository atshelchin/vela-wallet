/**
 * Live testnet helpers: a browser whose passkeys are Chrome's virtual
 * authenticator (credentials synced-style, so one key is enough), the steps
 * that create a Vela account the way a person does, and funding from a test
 * key held in the environment (expanded by the shell for `cast`, never on a
 * command line, never committed).
 */
import { execFileSync } from 'node:child_process';
import { expect, type BrowserContext, type Page } from '@playwright/test';

export const ARC_CHAIN = 5042002;
export const ARC_RPC = process.env.ARC_RPC ?? 'https://rpc.testnet.arc.network';
export const FUNDER = process.env.ARC_FUNDER ?? '';
const FUNDER_KEY = process.env.ARC_FUNDER_KEY ?? '';
export const live = FUNDER !== '' && FUNDER_KEY !== '';

export const SHOTS = 'e2e/live/.shots';

export async function shot(page: Page, name: string): Promise<void> {
	await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

/** A profile with virtual passkeys, and no intro or splash. */
export async function livePage(context: BrowserContext): Promise<Page> {
	await context.addInitScript(() => {
		localStorage.setItem('vela.intro.seen', String(Date.now()));
		localStorage.setItem('vela.launch.played', String(Date.now()));
	});
	const page = await context.newPage();
	const cdp = await context.newCDPSession(page);
	await cdp.send('WebAuthn.enable');
	await cdp.send('WebAuthn.addVirtualAuthenticator', {
		options: {
			protocol: 'ctap2',
			transport: 'internal',
			hasResidentKey: true,
			hasUserVerification: true,
			isUserVerified: true,
			automaticPresenceSimulation: true,
			defaultBackupEligibility: true,
			defaultBackupState: true
		}
	});
	return page;
}

/** Name it, agree, one passkey on this device, create, enter. Returns its address. */
export async function createAccount(page: Page, name: string): Promise<string> {
	await page.getByRole('textbox').first().fill(name);
	const boxes = page.getByRole('checkbox');
	for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check({ force: true });
	await page.getByRole('button', { name: 'Continue', exact: true }).click();
	await page.getByRole('button', { name: /^This device/ }).click();
	await page.getByRole('button', { name: 'Create Wallet', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Enter Wallet' })).toBeVisible({
		timeout: 120_000
	});
	const address = page.getByText(/^0x[0-9a-fA-F]{40}$/).first();
	const text = (await address.textContent())!.trim();
	await page.getByRole('button', { name: 'Enter Wallet' }).click();
	await page.waitForURL(/\/en\/wallet/);
	return text;
}

/** The testnet space (Arc Testnet lives there). */
export async function toTestnet(page: Page): Promise<void> {
	const badge = page.getByTestId('network-space').first();
	if ((await badge.textContent())?.includes('Testnet')) return;
	await badge.click();
	await page.getByRole('button', { name: 'Switch to the testnet space' }).click();
	await expect(page.getByTestId('network-space').first()).toContainText('Testnet');
}

function cast(...args: string[]): string {
	return execFileSync('cast', args, { encoding: 'utf8' }).trim();
}

/**
 * Send `usdc` of Arc's native USDC from the funder. The key is expanded by
 * the shell from the environment, so a failure prints `$ARC_FUNDER_KEY`,
 * never the key.
 */
export function fund(address: string, usdc: string): void {
	execFileSync(
		'sh',
		[
			'-c',
			'cast send "$1" --value "$2" --rpc-url "$3" --private-key "$ARC_FUNDER_KEY" >/dev/null',
			'sh',
			address,
			`${usdc}ether`,
			ARC_RPC
		],
		{ encoding: 'utf8', env: { ...process.env, ARC_FUNDER_KEY: FUNDER_KEY } }
	);
}

/** Native balance in wei. */
export function balanceOf(address: string): bigint {
	return BigInt(cast('balance', address, '--rpc-url', ARC_RPC));
}
