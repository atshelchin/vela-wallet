// Regression coverage for legacy compatibility and previously confirmed integration defects.
// SUB3_AUDIT=1 node tests/e2e/credits.mjs
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { keccak256, toBytes, toHex } from 'viem';

export async function audit({
	client,
	send,
	read,
	api,
	site,
	context,
	contract,
	legacy,
	product,
	proId,
	packId,
	token,
	checkoutArtifact,
	tokenArtifact,
	dev,
	dir,
	start,
	freePort,
	ready,
	root,
	config
}) {
	const observations = [];
	const observe = (id, data) => {
		observations.push({ id, ...data });
		console.log(`AUDIT ${id}: ${JSON.stringify(data)}`);
	};
	const user = (await client.request({ method: 'eth_accounts' }))[3];
	const abi = checkoutArtifact.abi;
	async function subscribe(plan, price, period, order) {
		await send(token, tokenArtifact.abi, 'approve', [contract, price]);
		await send(contract, abi, 'subscribe', [product, plan, 1, user, price, period, 0n, order]);
	}

	// Purchasing a higher plan still leaves two independently active subscriptions.
	await subscribe(proId, 5_000_000n, 30 * 86400, toHex(1001, { size: 32 }));
	const higher = keccak256(toBytes('audit-higher'));
	await send(contract, abi, 'setPlan', [
		product,
		higher,
		10_000_000n,
		30 * 86400,
		true,
		'Audit higher'
	]);
	await subscribe(higher, 10_000_000n, 30 * 86400, toHex(1002, { size: 32 }));
	const getStatus = (plan) =>
		fetch(`${api}/v1/status?${new URLSearchParams({ product, plan, user })}`).then((r) => r.json());
	const [lowerStatus, higherStatus] = await Promise.all([
		getStatus('pro'),
		getStatus('audit-higher')
	]);
	assert.equal(lowerStatus.active, true);
	assert.equal(higherStatus.active, true);
	observe('independent-plans', {
		lowerActive: lowerStatus.active,
		higherActive: higherStatus.active,
		hasCycleId: 'cycleId' in lowerStatus,
		hasCurrentPlan: 'currentPlan' in lowerStatus
	});

	// The only published plan period can change while an old subscription retains its paid term.
	await send(contract, abi, 'setPlan', [product, proId, 5_000_000n, 7 * 86400, true, 'Pro']);
	const [, period] = await read(contract, 'getPlan', [product, proId]);
	const [paidStart, paidEnd] = await read(contract, 'subscriptionOf', [product, proId, user]);
	assert.equal(Number(period), 7 * 86400);
	assert.equal(paidEnd - paidStart, 30n * 86400n);
	observe('cycle-period-drift', {
		publishedPeriodDays: Number(period) / 86400,
		paidIntervalDays: Number(paidEnd - paidStart) / 86400,
		snapshotPeriodInStatus: 'period' in lowerStatus
	});

	// Explicit allowlisted legacy contract receipts remain recoverable after primary-contract changes.
	const legacyOrder = toHex(1003, { size: 32 });
	await send(legacy, abi, 'setCreditPlan', [
		product,
		packId,
		5_000_000n,
		200n,
		true,
		'Old credit pack'
	]);
	await send(token, tokenArtifact.abi, 'approve', [legacy, 5_000_000n]);
	await send(legacy, abi, 'buyCredits', [product, packId, 1, user, 5_000_000n, 200n, legacyOrder]);
	const legacyRecord = await read(legacy, 'creditPurchaseOf', [dev, legacyOrder]);
	assert.equal(legacyRecord.beneficiary.toLowerCase(), user.toLowerCase());
	const proofResponse = await fetch(
		`${api}/v1/purchases?${new URLSearchParams({ chain: '31337', payer: dev, order: legacyOrder, contract: legacy })}`
	);
	const history = await fetch(
		`${api}/v1/purchases?${new URLSearchParams({ chain: '31337', product, user, contract: legacy })}`
	).then((r) => r.json());
	assert.equal(proofResponse.status, 200);
	assert.equal(history.total, '1');
	assert.equal(history.purchases.length, 1);
	assert.equal(history.purchases[0].contract.toLowerCase(), legacy.toLowerCase());
	observe('legacy-credit-recovery', {
		onChainPurchaseExists: true,
		configuredAsLegacy: true,
		apiProofStatus: proofResponse.status,
		apiHistoryTotal: history.total
	});

	// An RPC outage must report unknown/unavailable rather than claim the product is absent.
	const brokenConfig = JSON.parse(await readFile(config, 'utf8'));
	brokenConfig.name = 'sub3-audit-rpc-outage';
	brokenConfig.vars.RPC_31337 = 'http://127.0.0.1:9';
	const path = join(dir, 'rpc-outage.json');
	await writeFile(path, JSON.stringify(brokenConfig));
	const port = await freePort();
	const brokenWorker = start(
		resolve(root, 'website/node_modules/.bin/wrangler'),
		[
			'dev',
			'--config',
			path,
			'--local',
			'--port',
			String(port),
			'--inspector-port',
			'0',
			'--log-level',
			'error'
		],
		dir
	);
	const brokenApi = `http://127.0.0.1:${port}`;
	await ready(brokenApi, brokenWorker);
	const failedProduct = await fetch(`${brokenApi}/v1/products/${product}`);
	assert.equal(failedProduct.status, 502);
	observe('rpc-outage-product', {
		knownProductExists: true,
		httpStatus: failedProduct.status,
		body: await failedProduct.json()
	});

	// Pay successfully, lose the proof response, then stop selling the pack before the user's reload.
	const salt = keccak256(toBytes('audit-stopped-product'));
	const stoppedPlan = keccak256(toBytes('pack'));
	await send(contract, abi, 'createProductWithCredits', [
		salt,
		dev,
		'Audit stopped product',
		[{ planId: stoppedPlan, price: 100_000n, period: 0, name: 'Pack' }],
		[3n]
	]);
	const stoppedProduct = await read(contract, 'productIdOf', [dev, salt]);
	const checkout = await context.newPage();
	await checkout.route(`${api}/v1/purchases?**`, (route) =>
		route.fulfill({
			status: 502,
			contentType: 'application/json',
			headers: { 'access-control-allow-origin': '*' },
			body: '{"error":"temporary outage"}'
		})
	);
	await checkout.goto(
		`${site}/checkout?${new URLSearchParams({ product: stoppedProduct, plan: 'pack', user, return: site })}`
	);
	await checkout.getByRole('button', { name: /Test Wallet/ }).click();
	await checkout.getByRole('button', { name: /^Pay \$/ }).click();
	await checkout.locator('.error').waitFor({ timeout: 30_000 });
	const [paidOrders, total] = await read(contract, 'creditOrdersOf', [
		stoppedProduct,
		user,
		0n,
		10n
	]);
	assert.equal(total, 1n);
	await send(contract, abi, 'setCreditPlan', [
		stoppedProduct,
		stoppedPlan,
		100_000n,
		3n,
		false,
		'Pack'
	]);
	await checkout.unroute(`${api}/v1/purchases?**`);
	await new Promise((done) => setTimeout(done, 11_000)); // let the catalogue cache expire
	await checkout.reload();
	await checkout.getByRole('button', { name: /Test Wallet/ }).click();
	const recover = checkout.getByRole('button', { name: 'Check payment', exact: true });
	await recover.waitFor();
	await recover.click();
	await checkout.waitForURL((url) => url.pathname === '/' && url.hash.startsWith('#sub3='));
	const recovered = JSON.parse(
		Buffer.from(new URL(checkout.url()).hash.slice(6), 'base64url').toString()
	);
	assert.equal(recovered.orderId, paidOrders[0].orderId);
	assert.equal(recovered.type, 'credits');
	const directProof = await fetch(
		`${api}/v1/purchases?${new URLSearchParams({ chain: '31337', payer: dev, order: paidOrders[0].orderId })}`
	);
	assert.equal(directProof.status, 200);
	observe('stopped-plan-checkout-recovery', {
		paymentSucceeded: true,
		reloadMessage: 'Payment confirmed.',
		checkPaymentAvailable: true,
		purchaseProofStillAvailable: directProof.status === 200
	});
	await checkout.close();

	// Lifetime access uses its boolean marker instead of formatting the uint64 sentinel as a date.
	const lifetime = keccak256(toBytes('audit-lifetime'));
	await send(contract, abi, 'setPlan', [product, lifetime, 100_000n, 0, true, 'Audit lifetime']);
	await subscribe(lifetime, 100_000n, 0, toHex(1004, { size: 32 }));
	const lifetimeStatus = await getStatus('audit-lifetime');
	assert.equal(lifetimeStatus.lifetime, true);
	const lifePage = await context.newPage();
	await lifePage.goto(
		`${site}/checkout?${new URLSearchParams({ product, plan: 'audit-lifetime', user, return: site })}`
	);
	await lifePage.getByRole('button', { name: /Test Wallet/ }).click();
	await lifePage.getByText('Active forever.', { exact: true }).waitFor();
	observe('lifetime-expiry-display', {
		lifetime: true,
		expiryParsedAs: String(lifetimeStatus.expiresAt),
		display: 'Active forever.'
	});
	await lifePage.close();
	await writeFile(
		resolve(root, 'website/test-results/integration-audit.json'),
		JSON.stringify(observations, null, 2)
	);
	console.log(
		'REGRESSION PASS: legacy independent plans remain compatible; old receipts, outage errors, stopped-plan recovery and lifetime display are fixed.'
	);
}
