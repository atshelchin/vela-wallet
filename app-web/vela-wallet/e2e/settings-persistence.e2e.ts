/**
 * Settings on the core, durably (spec 024 T040 — SC-001).
 *
 * Persistence is asserted the honest way: change something, `reload()`, and
 * read it back off the screen. Assertions speak the EN corpus.
 */
import { expect, test, type Page } from '@playwright/test';
import { en, seedSignedIn } from './live-helpers';
import { denyOffOrigin, readKv } from './stub-chain';

// The live wiring's phase-3/4 scope is the mobile layout (desktop
// interactivity is a recorded debt) — so the suites speak to it.
test.use({ viewport: { width: 390, height: 844 } });

test.beforeEach(async ({ page }) => {
	await seedSignedIn(page);
});

async function openSettings(page: Page): Promise<void> {
	await page.goto('/en/settings');
	// The account block renders once the session core has ruled.
	await expect(page.getByText('E2E Wallet').first()).toBeVisible();
}

/** The 高级 group ships collapsed; its rows need the disclosure open. */
async function openAdvanced(page: Page): Promise<void> {
	await page.getByText(en('settings.sections.advanced'), { exact: true }).click();
}

test('the display currency survives a reload (core-persisted, not staged)', async ({ page }) => {
	// Hermetic: nothing leaves the machine — every off-origin read is refused,
	// the Chainlink feed that gives EUR its rate among them (spec 111 B5). The
	// choice is the person's, kept whether or not a rate could be read.
	await denyOffOrigin(page);
	await openSettings(page);
	await page.getByText(en('settings.localization.currencyTitle'), { exact: true }).click();
	// The sheet lists codes; EUR is one of the canon rows.
	await page.getByText('EUR', { exact: true }).click();
	// The row now carries the committed code…
	await expect(page.getByText('EUR', { exact: true })).toBeVisible();
	// …and still does after the page forgets everything it did not persist —
	// asked once the choice has been written (the core writes behind it).
	await expect.poll(() => readKv(page, 'vela.displayCurrency')).toBe('EUR');
	await page.reload();
	await expect(page.getByText('E2E Wallet').first()).toBeVisible();
	await expect(page.getByText('EUR', { exact: true })).toBeVisible();
});

test('a service-endpoint override survives a reload', async ({ page }) => {
	await openSettings(page);
	await openAdvanced(page);
	await page.getByText(en('settings.advanced.endpointsTitle'), { exact: true }).click();
	// Spec 111 B18: the summary has no field; the relay's page has, behind Change.
	const relayRow = page.locator('[data-testid="service-row"][data-service="relay"]');
	await relayRow.click();
	await page.getByTestId('service-relay-change').click();

	// The relay — the chain-data field went with its service (spec 111).
	const field = page.getByRole('textbox', {
		name: en('settingsModals.endpoints.bundlerLabel')
	});
	await expect(field).toBeVisible();
	await field.fill('https://relay.example.test');
	await field.blur();
	await expect(page.getByTestId('service-relay-url')).toHaveText('https://relay.example.test');
	// An address of the person's own: Reset is offered.
	await expect(page.getByTestId('service-relay-reset')).toBeVisible();

	await page.reload();
	await expect(page.getByText('E2E Wallet').first()).toBeVisible();
	await openAdvanced(page);
	await page.getByText(en('settings.advanced.endpointsTitle'), { exact: true }).click();
	await expect(relayRow).toContainText('relay.example.test');
	await relayRow.click();
	await expect(page.getByTestId('service-relay-url')).toHaveText('https://relay.example.test');
});

test('an old Elume link opens Service endpoints, and an old build’s Elume credential is deleted (D11)', async ({
	page
}) => {
	// What an older build kept for Elume, written once before the first start.
	await page.addInitScript(() => {
		if (window.sessionStorage.getItem('e2e.elumeSeeded') !== null) return;
		window.sessionStorage.setItem('e2e.elumeSeeded', '1');
		window.localStorage.setItem('vela.elume.clients', '{"https://elume.dev":{}}');
		window.localStorage.setItem('vela.elume.installation', 'installation');
		window.localStorage.setItem('vela.elume.site', 'https://elume.example.test');
	});
	await page.goto('/en/settings?service=elume');
	// The summary, with the two services the wallet has.
	const rows = page.locator('[data-testid="service-row"]');
	await expect(rows).toHaveCount(2);
	expect(
		await rows.evaluateAll((all) => all.map((row) => row.getAttribute('data-service')))
	).toEqual(['relay', 'signing']);
	await expect(page).not.toHaveURL(/service=/);
	await expect
		.poll(() =>
			page.evaluate(() =>
				['vela.elume.clients', 'vela.elume.installation', 'vela.elume.site'].map((key) =>
					window.localStorage.getItem(key)
				)
			)
		)
		.toEqual([null, null, null]);
});

test('an old AI-agent link opens Service endpoints, and an old build’s agent settings are deleted (D17)', async ({
	page
}) => {
	// What an older build kept for its AI-agent connection, written once.
	await page.addInitScript(() => {
		if (window.sessionStorage.getItem('e2e.agentSeeded') !== null) return;
		window.sessionStorage.setItem('e2e.agentSeeded', '1');
		window.localStorage.setItem('vela.agent', '{"enabled":true,"url":"wss://bridge.example.test"}');
		window.localStorage.setItem('vela.agent.installation', 'installation');
		window.sessionStorage.setItem('vela.agent.link', '{"verifier":"x"}');
	});
	await page.goto('/en/settings?service=agent');
	const rows = page.locator('[data-testid="service-row"]');
	await expect(rows).toHaveCount(2);
	expect(
		await rows.evaluateAll((all) => all.map((row) => row.getAttribute('data-service')))
	).toEqual(['relay', 'signing']);
	await expect(page).not.toHaveURL(/service=/);
	await expect
		.poll(() =>
			page.evaluate(() => [
				window.localStorage.getItem('vela.agent'),
				window.localStorage.getItem('vela.agent.installation'),
				window.sessionStorage.getItem('vela.agent.link')
			])
		)
		.toEqual([null, null, null]);
});

test('the networks page renders the CORE registry, not the fixture list', async ({ page }) => {
	await openSettings(page);
	await openAdvanced(page);
	await page.getByText(en('settings.advanced.networksTitle'), { exact: true }).click();
	// The builtin registry's Ethereum row, worded from the corpus template.
	await expect(
		page.getByText(en('settingsModals.network.chainId').replace('{{chainId}}', '1'), {
			exact: true
		})
	).toBeVisible();
	// The fixture list's staged custom network must NOT appear: the fixture
	// canon has a custom row, and a custom row is the one with a remove
	// button; a fresh store has no customs. (Not by name: X Layer, the
	// fixture's custom, is a built-in network in the registry now.)
	await expect(
		page.getByRole('button', { name: en('settingsModals.network.removeTitle'), exact: true })
	).toHaveCount(0);
});

test('a fresh profile is sent back to Welcome (the guard holds)', async ({ page }) => {
	// No seeding beyond the intro: this profile has no wallet.
	await page.addInitScript(() => window.localStorage.clear());
	await page.addInitScript(() =>
		window.localStorage.setItem('vela.intro.seen', String(Date.now()))
	);
	await page.goto('/en/settings');
	await expect(page).toHaveURL('/en');
});

test('the live routes load the SAME fingerprinted core artifact as the rest of the app', async ({
	page
}) => {
	const wasmUrls = new Set<string>();
	page.on('request', (request) => {
		if (request.url().endsWith('.wasm')) wasmUrls.add(request.url());
	});
	await openSettings(page);
	await page.goto('/en/wallet');
	await expect(page.getByText('E2E Wallet').first()).toBeVisible();
	// One artifact, not a per-feature zoo — wiring more machines costs 0 bytes.
	expect([...wasmUrls].length).toBe(1);
	expect([...wasmUrls][0]).toMatch(/vela_core_bg\.[0-9a-f]+\.wasm$/);
});
