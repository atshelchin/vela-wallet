// The local development stack: the API on 8317 and the site on 5317.
//
//   npm run dev                 Arc Testnet, with the local-development contract in deployments/local.json (its own
//                               contract and EOA treasury, separate from the sandbox). Use a real wallet with test
//                               USDC (https://faucet.circle.com). The RPC is ARC_TESTNET_RPC_URL from the
//                               environment or contracts/.env, else the public endpoint.
//   npm run dev -- --anvil      An isolated Anvil chain on 8547 with a mock USDC, a freshly deployed contract and the
//                               demo merchant; for automated end-to-end tests and offline work. Never touches a
//                               public chain.
//   npm run dev -- --anvil --fork <rpc-url>
//                               The same, on a local fork of a real chain (its chain id kept): the chain's own contracts
//                               are there — a smart-account wallet's factory, EntryPoint and passkey verifiers — so a
//                               wallet such as Vela, pointed at the fork and a local bundler, pays sub3 locally. Writes
//                               only to the fork.
//   --services                  API (and Anvil) only, no Vite.  npm run dev:fund -- 0x…  funds a wallet on Anvil.
import { spawn } from 'node:child_process';
import { randomBytes, createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import {
	createPublicClient,
	createWalletClient,
	http,
	isAddress,
	keccak256,
	parseEther,
	toBytes
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

const FORK = (() => {
	const at = process.argv.indexOf('--fork');
	return at === -1 ? undefined : process.argv[at + 1];
})();
if (FORK !== undefined && !/^https?:\/\//.test(FORK))
	throw Error('Usage: --anvil --fork <rpc-url>');
const ANVIL = process.argv.includes('--anvil') || FORK !== undefined;
/** A fork keeps its own deployment record, so switching between the two never redeploys the other. */
const DEPLOYMENT = FORK ? 'deployment-fork.json' : 'deployment.json';
const SERVICES = process.argv.includes('--services');
const website = fileURLToPath(new URL('..', import.meta.url));
const root = fileURLToPath(new URL('../..', import.meta.url));
const local = join(root, '.local');
const rpc = 'http://127.0.0.1:8547';
const api = 'http://127.0.0.1:8317';
const site = 'http://localhost:5317';
const children = [];
let stopping = false;

function start(command, args, cwd, extraEnv = {}) {
	const child = spawn(command, args, {
		cwd,
		stdio: 'inherit',
		env: { ...process.env, WRANGLER_SEND_METRICS: 'false', ...extraEnv }
	});
	children.push(child);
	child.on('error', (error) => {
		console.error(error.message);
		shutdown(1);
	});
	child.on('exit', (code) => {
		if (!stopping && code !== 0) shutdown(code ?? 1);
	});
	return child;
}
async function run(command, args, cwd) {
	const child = start(command, args, cwd);
	const [code] = await once(child, 'exit');
	if (code !== 0) throw Error(`${command} failed (${code})`);
}
async function free(port) {
	const socket = createServer();
	try {
		socket.listen(port, '127.0.0.1');
		await once(socket, 'listening');
	} catch {
		throw Error(
			`Local port ${port} is occupied. Stop that service before starting sub3; no existing process will be replaced.`
		);
	} finally {
		socket.close();
	}
}
async function ready(url, child, jsonRpc = false) {
	for (let i = 0; i < 300; i++) {
		if (child.exitCode !== null) throw Error(`Local service exited before ready: ${url}`);
		if (
			await fetch(url, {
				signal: AbortSignal.timeout(1000),
				...(jsonRpc
					? {
							method: 'POST',
							headers: { 'content-type': 'application/json' },
							body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] })
						}
					: {})
			})
				.then((r) => r.ok)
				.catch(() => false)
		)
			return;
		await new Promise((resolve) => setTimeout(resolve, 100));
	}
	throw Error(`Local service did not become ready: ${url}`);
}
/** The demo merchant and product of a fresh local deployment: one item of each kind. */
const DEMO = {
	handle: 'demo',
	key: 'app',
	name: 'Demo App',
	items: [
		{
			kind: 1,
			level: 1,
			price: 5_000_000n,
			credits: 0n,
			active: true,
			key: 'basic',
			name: 'Basic'
		},
		{ kind: 1, level: 2, price: 20_000_000n, credits: 0n, active: true, key: 'pro', name: 'Pro' },
		{
			kind: 2,
			level: 0,
			price: 99_000_000n,
			credits: 0n,
			active: true,
			key: 'forever',
			name: 'Forever'
		},
		{
			kind: 3,
			level: 0,
			price: 5_000_000n,
			credits: 1000n,
			active: true,
			key: 'credits',
			name: '1,000 credits'
		}
	]
};

/** Registers @demo (paying the $20 fee with freshly minted mock USDC) and creates demo/app. */
async function seed({ wallet, client, account, token, contract, tokenAbi, abi }) {
	const write = async (address, contractAbi, functionName, args) => {
		const hash = await wallet.writeContract({
			address,
			abi: contractAbi,
			functionName,
			args,
			chain: null
		});
		const receipt = await client.waitForTransactionReceipt({ hash });
		if (receipt.status !== 'success') throw Error(`${functionName} failed`);
	};
	await write(token, tokenAbi, 'mint', [account, 1_000_000_000n]);
	await write(token, tokenAbi, 'approve', [contract, 100_000_000n]);
	await write(contract, abi, 'registerMerchant', [DEMO.handle, '', account]);
	await write(contract, abi, 'createProduct', [
		keccak256(toBytes(DEMO.handle)),
		DEMO.key,
		DEMO.name,
		DEMO.items
	]);
}

function shutdown(code = 0) {
	if (stopping) return;
	stopping = true;
	for (const child of [...children].reverse()) if (child.exitCode === null) child.kill('SIGTERM');
	// Give Anvil time to persist its state before exiting.
	setTimeout(() => process.exit(code), 1500);
}
process.on('SIGINT', () => shutdown());
process.on('SIGTERM', () => shutdown());

async function anvilStack(client) {
	const anvil = start(
		'anvil',
		FORK
			? // The P-256 precompile (passkey signatures) exists from Osaka. A fork starts fresh each time.
				[
					'--host',
					'127.0.0.1',
					'--port',
					'8547',
					'--fork-url',
					FORK,
					'--hardfork',
					'osaka',
					'--silent'
				]
			: [
					'--host',
					'127.0.0.1',
					'--port',
					'8547',
					'--chain-id',
					'31337',
					'--silent',
					'--state',
					join(local, 'anvil.json'),
					'--state-interval',
					'1'
				],
		root,
		{ RUST_LOG: 'warn' }
	);
	await ready(rpc, anvil, true);
	const chainId = await client.getChainId();
	const [account, treasury] = await client.request({ method: 'eth_accounts' });
	const wallet = createWalletClient({ account, transport: http(rpc) });
	const artifact = async (name) =>
		JSON.parse(await readFile(join(root, `contracts/out/${name}.sol/${name}.json`), 'utf8'));
	const tokenArtifact = await artifact('MockStablecoin');
	const checkoutArtifact = await artifact('Sub3Checkout');
	const version = createHash('sha256')
		.update(tokenArtifact.bytecode.object + checkoutArtifact.bytecode.object)
		.digest('hex');
	let info;
	try {
		info = JSON.parse(await readFile(join(local, DEPLOYMENT), 'utf8'));
	} catch {
		/* first run */
	}
	if (!info || info.version !== version || !(await client.getCode({ address: info.contract }))) {
		async function deploy(artifact, args) {
			const hash = await wallet.deployContract({
				abi: artifact.abi,
				bytecode: artifact.bytecode.object,
				args,
				chain: null
			});
			return (await client.waitForTransactionReceipt({ hash })).contractAddress;
		}
		const token = await deploy(tokenArtifact, [6]);
		// INTERFACES.md §1.1: constructor(treasury); the treasury (here Anvil account #1) then sets the token once.
		const contract = await deploy(checkoutArtifact, [treasury]);
		const asTreasury = createWalletClient({ account: treasury, transport: http(rpc) });
		await client.waitForTransactionReceipt({
			hash: await asTreasury.writeContract({
				address: contract,
				abi: checkoutArtifact.abi,
				functionName: 'initialize',
				args: [token],
				chain: null
			})
		});
		await seed({
			wallet,
			client,
			account,
			token,
			contract,
			tokenAbi: tokenArtifact.abi,
			abi: checkoutArtifact.abi
		});
		info = {
			version,
			chainId,
			token,
			contract,
			merchant: DEMO.handle,
			product: `${DEMO.handle}/${DEMO.key}`
		};
		await writeFile(join(local, DEPLOYMENT), JSON.stringify(info, null, 2));
	}
	const network = {
		id: chainId,
		name: FORK ? `Local fork (chain ${chainId})` : 'Local Anvil',
		symbol: 'mUSDC',
		token: info.token,
		decimals: 6,
		contract: info.contract,
		explorer: '',
		confirmations: 1,
		wallet: {
			chainId: `0x${chainId.toString(16)}`,
			chainName: FORK ? `sub3 Local fork (chain ${chainId})` : 'sub3 Local Anvil',
			nativeCurrency: { name: 'Local ETH', symbol: 'ETH', decimals: 18 },
			rpcUrls: [rpc]
		}
	};
	return { network, rpcUrl: rpc, contract: info.contract, product: info.product };
}

/** Arc Testnet with the local-development contract (deployments/local.json); the network parameters are the
 *  sandbox's (server/wrangler.toml SANDBOX_NETWORK) with this contract. */
async function testnetStack() {
	const deployment = JSON.parse(await readFile(join(root, 'deployments/local.json'), 'utf8'));
	if (!deployment.address) throw Error('deployments/local.json has no contract address');
	const toml = await readFile(join(root, 'server/wrangler.toml'), 'utf8');
	const sandbox = /^SANDBOX_NETWORK\s*=\s*'''([\s\S]*?)'''/m.exec(toml);
	if (!sandbox) throw Error('No sandbox NETWORK in server/wrangler.toml');
	const network = {
		...JSON.parse(sandbox[1]),
		contract: deployment.address,
		// The router of this contract (x402 purchases) and the account factories its relayer calls, if any. The
		// networks they can also be paid on (`sources`, `cctp`) are the sandbox's: a portal serves any router.
		router: deployment.router ?? '',
		factories: deployment.factories ?? [],
		token: deployment.token,
		decimals: deployment.decimals
	};
	let rpcUrl = process.env.ARC_TESTNET_RPC_URL;
	if (!rpcUrl) {
		try {
			const env = await readFile(join(root, 'contracts/.env'), 'utf8');
			rpcUrl = /^ARC_TESTNET_RPC_URL=(.+)$/m
				.exec(env)?.[1]
				?.trim()
				.replace(/^["']|["']$/g, '');
		} catch {
			/* no contracts/.env */
		}
	}
	rpcUrl ||= network.wallet.rpcUrls[0];
	const client = createPublicClient({ transport: http(rpcUrl) });
	if ((await client.getChainId()) !== network.id)
		throw Error(`The Arc Testnet RPC endpoint is not chain ${network.id}`); // never print it: it may hold a key
	if (!(await client.getCode({ address: deployment.address })))
		throw Error(`No contract at ${deployment.address} on ${network.name}`);
	return { network, rpcUrl, contract: deployment.address, product: undefined };
}

try {
	await mkdir(local, { recursive: true });
	const client = createPublicClient({ transport: http(rpc) });
	if (process.argv[2] === '--fund') {
		const address = process.argv[3];
		if (!isAddress(address ?? '')) throw Error('Usage: npm run dev:fund -- 0xYourWalletAddress');
		const info = JSON.parse(await readFile(join(local, DEPLOYMENT), 'utf8'));
		if ((await client.getChainId()) !== (info.chainId ?? 31337))
			throw Error('Faucet only accepts the local Anvil chain (pass --fork <rpc-url> for a fork)');
		const setup = await fetch(api + '/v1/network', { signal: AbortSignal.timeout(3000) }).then(
			(r) => r.json()
		);
		if (
			setup.environment !== 'local' ||
			setup.contract?.toLowerCase() !== info.contract.toLowerCase()
		) {
			throw Error('Start this project’s local API before using its faucet');
		}
		const [account] = await client.request({ method: 'eth_accounts' });
		const wallet = createWalletClient({ account, transport: http(rpc) });
		const token = JSON.parse(
			await readFile(join(root, 'contracts/out/MockStablecoin.sol/MockStablecoin.json'), 'utf8')
		);
		await client.request({
			method: 'anvil_setBalance',
			params: [address, `0x${parseEther('100').toString(16)}`]
		});
		const hash = await wallet.writeContract({
			address: info.token,
			abi: token.abi,
			functionName: 'mint',
			args: [address, 10_000_000_000n],
			chain: null
		});
		await client.waitForTransactionReceipt({ hash });
		console.log(`Funded ${address} with local gas and 10,000 mock USDC.`);
	} else {
		await Promise.all(ANVIL ? [free(8547), free(8317)] : [free(8317)]);
		if (ANVIL) await run('forge', ['build'], join(root, 'contracts'));
		await run('worker-build', ['--release'], join(root, 'server'));
		let keys;
		try {
			keys = JSON.parse(await readFile(join(local, 'keys.json'), 'utf8'));
		} catch {
			keys = { auth: randomBytes(32).toString('hex'), seed: randomBytes(32).toString('hex') };
			await writeFile(join(local, 'keys.json'), JSON.stringify(keys), { mode: 0o600 });
		}
		// The relayer of x402 purchases (/v1/x402/…): a key of this checkout only, which pays their gas.
		if (!keys.relayer) {
			keys.relayer = randomBytes(32).toString('hex');
			await writeFile(join(local, 'keys.json'), JSON.stringify(keys), { mode: 0o600 });
		}
		const relayer = privateKeyToAccount(`0x${keys.relayer}`).address;
		const { network, rpcUrl, contract, product } = ANVIL
			? await anvilStack(client)
			: await testnetStack();
		const config = join(local, 'wrangler.json');
		// Match the repository's pinned runtime; a newer date may exceed the installed workerd version.
		const workerSource = await readFile(join(root, 'server/wrangler.toml'), 'utf8');
		const compatibilityDate = /^compatibility_date\s*=\s*"([^"]+)"/m.exec(workerSource)?.[1];
		if (!compatibilityDate) throw Error('Missing compatibility_date in server/wrangler.toml');
		await writeFile(
			config,
			JSON.stringify(
				{
					name: 'sub3-api-local',
					main: join(root, 'server/build/worker/shim.mjs'),
					compatibility_date: compatibilityDate,
					durable_objects: { bindings: [{ name: 'ROOMS', class_name: 'Room' }] },
					migrations: [{ tag: 'v1', new_sqlite_classes: ['Room'] }],
					vars: {
						SUB3_ENVIRONMENT: 'local',
						SITE: site,
						[`RPC_${network.id}`]: rpcUrl,
						NETWORK: JSON.stringify(network),
						AUTH_SECRET: keys.auth,
						JWT_KEYS: JSON.stringify([{ kid: 'local', seed: keys.seed }]),
						RELAYER_KEY: keys.relayer
					}
				},
				null,
				2
			),
			{ mode: 0o600 }
		);
		const worker = start(
			join(website, 'node_modules/.bin/wrangler'),
			[
				'dev',
				'--config',
				config,
				'--local',
				'--ip',
				'127.0.0.1',
				'--port',
				'8317',
				'--inspector-port',
				'0',
				'--log-level',
				'error'
			],
			local
		);
		await ready(api + '/v1/network', worker);
		console.log(
			[
				'',
				`sub3 local API: ${api} (${network.name}, chain ${network.id})`,
				`Contract: ${contract}`,
				product
					? `Demo product: ${product} — ${site}/checkout?product=${product}&item=pro`
					: `Register a merchant at ${site}/dashboard (test USDC: https://faucet.circle.com).`,
				ANVIL ? 'To fund your wallet: npm run dev:fund -- 0xYourWalletAddress' : '',
				network.router
					? `x402 purchases: ${api}/v1/x402/{handle}/{product}/{item}?user=0x… (router ${network.router}). Their relayer ${relayer} pays the gas: keep a little test USDC on it.`
					: '',
				network.router && network.sources?.length
					? `They can also be paid on ${network.sources.map((s) => s.name).join(', ')}: the relayer needs gas there too.`
					: '',
				''
			].join('\n')
		);
		if (!SERVICES) {
			start(
				join(website, 'node_modules/.bin/vite'),
				['dev', '--host', 'localhost', '--port', '5317', '--strictPort'],
				website,
				{
					PUBLIC_SUB3_ENVIRONMENT: 'local',
					PUBLIC_SUB3_API: api,
					PUBLIC_SUB3_SITE: site,
					PUBLIC_SUB3_LOCAL_CHAIN: ANVIL ? 'anvil' : 'arc-testnet'
				}
			);
		}
	}
} catch (error) {
	console.error(error.message);
	shutdown(1);
}
