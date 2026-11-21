// End to end: what a typed-data signature permits, computed in the browser's
// wasm core from the request alone (every network request is blocked).
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { inspect, network } from './e2e-helpers.ts';

const fixtures = 'rust/crates/elume-core/src/inspect/fixtures/signatures';
const request = (name: string) => JSON.parse(readFileSync(`${fixtures}/${name}.json`, 'utf8'));
const digests = JSON.parse(readFileSync(`${fixtures}/digests.json`, 'utf8'));

test('a Permit2 allowance: the digest signed, what it permits, what is unknown', async ({
	page
}) => {
	await network(page);
	await page.goto('/inspect');
	await inspect(page, request('permit2_single'));

	const sig = page.getByTestId('signature');
	const signed = sig.getByTestId('signed');
	// The digest is ethers', computed here independently.
	await expect(signed).toContainText(digests['permit2_single.json']);
	await expect(signed).toContainText('Permit2 allowance (PermitSingle)');
	// A fact's basis sits on its row, or above a run of facts on the same basis.
	const basis = (label: string) =>
		signed
			.locator(`dt:text-is("${label}") + dd + dd`)
			.or(
				signed
					.locator(`dl:has(dt:text-is("${label}"))`)
					.locator('xpath=preceding-sibling::p[contains(@class,"group-basis")][1]')
			);
	await expect(basis('Signing digest')).toContainText('verified');
	await expect(basis('Checked by')).toContainText('claim');

	const grant = sig.getByTestId('grant').first();
	await expect(grant).toContainText('unlimited (the largest uint160)');
	await expect(grant).toContainText('at the end of the block it is set in (expiration 0)');
	await expect(grant.getByTestId('meaning')).toContainText('inference');

	await expect(sig.getByTestId('risks')).toContainText('Unlimited Permit2 allowance');
	await expect(sig.getByTestId('unknowns')).toContainText('Whether Permit2 may move these tokens');
	await expect(sig.getByTestId('unknowns')).toContainText('inconclusive');
});

test('a Seaport order that returns nothing to the offerer is flagged', async ({ page }) => {
	await network(page);
	await page.goto('/inspect');
	await inspect(page, request('seaport_nothing_back'));
	const sig = page.getByTestId('signature');
	await expect(sig.getByTestId('risks')).toContainText('Nothing comes back to the offerer');
	await expect(sig.getByTestId('grant')).toContainText('Gives 1');
});

test('typed data whose digest is ambiguous says so, and interprets nothing', async ({ page }) => {
	await network(page);
	await page.goto('/inspect');
	await inspect(page, request('missing_field'));
	const sig = page.getByTestId('signature');
	await expect(sig.getByTestId('risks')).toContainText(
		'What is signed cannot be computed unambiguously'
	);
	await expect(sig.getByTestId('grants')).toContainText('None interpreted');
});
