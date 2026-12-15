import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeFunctionData, encodeFunctionData, keccak256, toBytes } from 'viem';
import abi from '../../interfaces/abi/Sub3Checkout.v2.json' with { type: 'json' };
import {
	UsageError,
	apiFrom,
	checkAddress,
	checkHandle,
	checkKey,
	checkUrl,
	checkWellKnown,
	describeItem,
	formatPrice,
	itemIdOf,
	itemsFromOptions,
	main,
	merchantIdOf,
	minimumPrice,
	parseCommandLine,
	parseItem,
	parsePrice,
	parseProduct,
	productIdOf
} from './sub3.mjs';

test('ids are keccak256 of the readable keys, exactly as the contract derives them', () => {
	assert.equal(
		productIdOf('acme', 'app'),
		'0x712eb004e80711f3f7395a8b636676f321c71ef9e054a6915e1cbd02f885d182'
	);
	assert.equal(productIdOf('acme', 'app'), keccak256(toBytes('acme/app')));
	assert.equal(
		merchantIdOf('acme'),
		'0xe29dae06ef4c3e336b7538b6d4f52ca1ecec009b1df6fb501320e11b223aeeaf'
	);
	assert.equal(
		itemIdOf('pro'),
		'0x3b61c0fe064f998f32a3661de12f8ef66f69d3eed20df1d23c30fc57463ab9b2'
	);
});

test('handles and keys follow the contract rule', () => {
	for (const ok of ['acme', 'a1b', 'my-shop', 'x'.repeat(32), '123'])
		assert.equal(checkHandle(ok), ok);
	for (const bad of ['ab', 'x'.repeat(33), 'Acme', '-acme', 'acme-', 'ac_me', 'acmé', 'ac me', ''])
		assert.throws(() => checkHandle(bad), UsageError, bad);
	assert.equal(checkKey('a'), 'a');
	assert.throws(() => checkKey('-'), /start or end/);
	assert.deepEqual(parseProduct('acme/app'), { handle: 'acme', key: 'app' });
	for (const bad of ['acme', 'acme/', '/app', 'acme/app/x', 'ac/app', 'acme/App'])
		assert.throws(() => parseProduct(bad), UsageError, bad);
});

test('prices are dollars with at most 6 decimals and at least $0.10', () => {
	assert.equal(parsePrice('5'), 5_000_000n);
	assert.equal(parsePrice('4.99'), 4_990_000n);
	assert.equal(parsePrice('$0.10'), 100_000n);
	assert.equal(parsePrice('0.123456'), 123_456n);
	for (const bad of ['0.09', '0', '-1', '1.1234567', 'abc', '', '1,5', '1e3', '5 USDC'])
		assert.throws(() => parsePrice(bad), UsageError, bad);
	assert.throws(() => parsePrice('99999999999999999999999999'), /too large/);
	// Tokens have 6 to 18 decimals: the same dollars, other units.
	assert.equal(parsePrice('4.99', { decimals: 18 }), 4_990_000_000_000_000_000n);
	assert.equal(parsePrice('0.10', { decimals: 18 }), minimumPrice(18));
	assert.equal(parsePrice('0.000000000000000001', { decimals: 18, minimum: 1n }), 1n);
	assert.throws(() => parsePrice('0.09', { decimals: 18 }), /below the \$0\.10 minimum/);
	assert.throws(() => parsePrice('1.0000001', { decimals: 6 }), /at most 6 decimals/);
	assert.throws(() => parsePrice('5', { decimals: 6, minimum: 10_000_000n }), /\$10\.00 minimum/);
	assert.equal(formatPrice(4_990_000_000_000_000_000n, 18), '$4.99');
	assert.equal(formatPrice(4_990_000n), '$4.99');
	assert.equal(formatPrice('20000000'), '$20.00');
	assert.equal(formatPrice(123_456n), '$0.123456');
});

test('item specs: tier key:level:monthly, lifetime key:price, pack key:price:credits, optional name', () => {
	assert.deepEqual(parseItem('tier', 'pro:2:20:Pro: the works'), {
		kind: 1,
		level: 2,
		price: 20_000_000n,
		credits: 0n,
		active: true,
		key: 'pro',
		name: 'Pro: the works'
	});
	assert.deepEqual(parseItem('lifetime', 'forever:99'), {
		kind: 2,
		level: 0,
		price: 99_000_000n,
		credits: 0n,
		active: true,
		key: 'forever',
		name: 'forever'
	});
	const pack = parseItem('pack', 'credits:5:1000:1000 credits', {
		active: false
	});
	assert.equal(pack.credits, 1000n);
	assert.equal(pack.active, false);
	assert.match(describeItem(parseItem('tier', 'basic:1:5')), /\$5\.00\/month, \$50\.00\/year/);
	const wide = parseItem('pack', 'credits:4.99:10', { decimals: 18 });
	assert.equal(wide.price, 4_990_000_000_000_000_000n);
	assert.match(describeItem(wide, 18), /\$4\.99 per pack of 10 credits/);
	assert.throws(() => parseItem('tier', 'pro:0:20'), /level/);
	assert.throws(() => parseItem('tier', 'pro:20'), /key:level:monthlyPrice/);
	assert.throws(() => parseItem('pack', 'credits:5:0'), /credits/);
	assert.throws(() => parseItem('pack', 'credits:5:1.5'), /credits/);
	assert.throws(() => parseItem('plan', 'x:1'), /tier, lifetime or pack/);
	assert.throws(() => parseItem('lifetime', `x:1:${'n'.repeat(65)}`), /64 bytes/);
	assert.throws(() => itemsFromOptions({ tier: ['pro:2:20'], pack: ['pro:1:10'] }), /used twice/);
	assert.throws(
		() =>
			itemsFromOptions({
				pack: Array.from({ length: 33 }, (_, i) => `p${i}:1:1`)
			}),
		/at most 32/
	);
});

test('command lines: repeated items, --opt=value, unknown options are usage errors', () => {
	const { args, options } = parseCommandLine([
		'product',
		'create',
		'acme/app',
		'--name=Acme App',
		'--tier',
		'basic:1:5',
		'--tier',
		'pro:2:20',
		'--pack',
		'credits:5:1000',
		'--send'
	]);
	assert.deepEqual(args, ['product', 'create', 'acme/app']);
	assert.equal(options.name, 'Acme App');
	assert.deepEqual(options.tier, ['basic:1:5', 'pro:2:20']);
	assert.equal(options.send, true);
	assert.throws(() => parseCommandLine(['stats', '--bogus']), UsageError);
	assert.throws(() => parseCommandLine(['merchant', 'set', 'acme', '--url']), UsageError);
});

test('createProduct arguments encode with the published ABI', () => {
	const items = itemsFromOptions({
		tier: ['basic:1:5:Basic', 'pro:2:20:Pro'],
		lifetime: ['forever:99'],
		pack: ['credits:5:1000']
	});
	const data = encodeFunctionData({
		abi,
		functionName: 'createProduct',
		args: [merchantIdOf('acme'), 'app', 'Acme App', items]
	});
	const decoded = decodeFunctionData({ abi, data });
	assert.equal(decoded.args[1], 'app');
	assert.deepEqual(
		decoded.args[3].map((i) => [i.kind, i.key, i.level, i.price, i.credits]),
		[
			[1, 'basic', 1, 5_000_000n, 0n],
			[1, 'pro', 2, 20_000_000n, 0n],
			[2, 'forever', 0, 99_000_000n, 0n],
			[3, 'credits', 0, 5_000_000n, 1000n]
		]
	);
});

test('urls, addresses and environments', () => {
	assert.equal(checkUrl('https://acme.com'), 'https://acme.com');
	assert.throws(() => checkUrl('http://acme.com'), /https/);
	assert.throws(() => checkUrl('http://localhost:3300'), /https/);
	assert.equal(checkUrl('http://localhost:3300', true), 'http://localhost:3300'); // local development only
	assert.throws(() => checkUrl('http://acme.com', true), /https/);
	assert.throws(() => checkUrl('acme.com'), /not a URL/);
	assert.throws(() => checkUrl(`https://acme.com/${'x'.repeat(200)}`), /200 bytes/);
	assert.equal(checkAddress(`0x${'ab'.repeat(20)}`).toLowerCase(), `0x${'ab'.repeat(20)}`);
	assert.throws(() => checkAddress(`0x${'0'.repeat(40)}`), /non-zero/);
	assert.throws(() => checkAddress('0x1234'), UsageError);
	assert.equal(apiFrom({}), 'https://sub3.dev');
	assert.equal(apiFrom({ SUB3_ENVIRONMENT: 'sandbox' }), 'https://sub3.dev/sandbox');
	assert.equal(apiFrom({ SUB3_ENVIRONMENT: 'local' }), 'http://127.0.0.1:8317');
	assert.equal(apiFrom({ SUB3_API: 'http://localhost:9/' }), 'http://localhost:9');
	assert.throws(() => apiFrom({ SUB3_ENVIRONMENT: 'mainnet' }), UsageError);
});

// A fake web: path → [status, content type, body].
function site(files) {
	return async (url) => {
		const file = files[new URL(url).pathname];
		if (file instanceof Error) throw file;
		const [status, type, body] = file ?? [404, 'text/plain', 'not found'];
		return new Response(body, { status, headers: { 'content-type': type } });
	};
}
const goodFile = [200, 'application/json', JSON.stringify({ merchant: 'acme', logo: '/logo.png' })];

test('verify explains exactly what is wrong with /.well-known/sub3.json', async () => {
	const png = [200, 'image/png', new Uint8Array(1000)];
	let r = await checkWellKnown(
		'acme',
		'https://acme.com',
		site({ '/.well-known/sub3.json': goodFile, '/logo.png': png })
	);
	assert.deepEqual(r.problems, []);
	assert.equal(r.domain, 'acme.com');

	r = await checkWellKnown('acme', 'https://acme.com', site({}));
	assert.match(r.problems[0], /HTTP 404.*"merchant":"acme"/);

	r = await checkWellKnown('acme', 'http://acme.com', site({}));
	assert.match(r.problems[0], /https:\/\//);

	r = await checkWellKnown(
		'acme',
		'https://acme.com',
		site({
			'/.well-known/sub3.json': [200, 'application/json', '{"merchant":"other","logo":"logo.png"}']
		})
	);
	assert.equal(r.problems.length, 2);
	assert.match(r.problems[0], /"other"; it must be "acme"/);
	assert.match(r.problems[1], /starting with "\/"/);

	r = await checkWellKnown(
		'acme',
		'https://acme.com',
		site({
			'/.well-known/sub3.json': goodFile,
			'/logo.png': [200, 'image/gif', new Uint8Array(300 * 1024)]
		})
	);
	assert.match(r.problems[0], /image\/gif/);
	assert.match(r.problems[1], /300 KB; the limit is 256 KB/);

	r = await checkWellKnown(
		'acme',
		'https://acme.com',
		site({ '/.well-known/sub3.json': [200, 'text/html', '<html>'] })
	);
	assert.match(r.problems[0], /not valid JSON/);

	r = await checkWellKnown(
		'acme',
		'https://acme.com',
		site({ '/.well-known/sub3.json': new TypeError('fetch failed') })
	);
	assert.match(r.problems[0], /Could not fetch/);
});

test('main: verify reads the merchant URL from the API; bad input exits 2 before any request', async () => {
	const lines = [];
	const files = {
		'/v1/merchants/acme': [
			200,
			'application/json',
			JSON.stringify({
				handle: 'acme',
				url: 'https://acme.com',
				owner: '0x',
				verified: null
			})
		],
		'/.well-known/sub3.json': goodFile,
		'/logo.png': [200, 'image/svg+xml', '<svg/>']
	};
	const code = await main(['verify', 'acme'], {
		env: { SUB3_API: 'https://api.test' },
		fetch: site(files),
		log: (line) => lines.push(line)
	});
	assert.equal(code, 0, lines.join('\n'));
	assert.match(lines.join('\n'), /cached for 10 minutes/);

	let requests = 0;
	const counting = async () => {
		requests++;
		return new Response('{}');
	};
	const quiet = { env: {}, fetch: counting, log: () => {} };
	const error = console.error;
	console.error = () => {};
	try {
		assert.equal(await main(['product', 'create', 'acme/App', '--name', 'x'], quiet), 2);
		assert.equal(
			await main(['product', 'create', 'acme/app', '--name', 'x', '--tier', 'pro:1:0.05'], quiet),
			2
		);
		assert.equal(
			await main(
				['merchant', 'register', 'acme', '--url', 'http://acme.com', '--pay-to', '0x1'],
				quiet
			),
			2
		);
		assert.equal(await main(['merchant', 'frobnicate'], quiet), 2);
	} finally {
		console.error = error;
	}
	assert.equal(requests, 0);
	assert.equal(await main(['help'], quiet), 0);
});
