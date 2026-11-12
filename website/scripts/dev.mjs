// One isolated local stack. Public Arc deployments never run through this script.
import { spawn } from 'node:child_process';
import { randomBytes, createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { createPublicClient, createWalletClient, http, isAddress, parseEther } from 'viem';

const website = fileURLToPath(new URL('..', import.meta.url));
const root = fileURLToPath(new URL('../..', import.meta.url));
const local = join(root, '.local');
const rpc = 'http://127.0.0.1:8547';
const api = 'http://127.0.0.1:8789';
const site = 'http://localhost:5173';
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
function shutdown(code = 0) {
	if (stopping) return;
	stopping = true;
	for (const child of [...children].reverse()) if (child.exitCode === null) child.kill('SIGTERM');
	// Give Anvil time to persist its state before exiting.
	setTimeout(() => process.exit(code), 1500);
}
process.on('SIGINT', () => shutdown());
process.on('SIGTERM', () => shutdown());

try {
	await mkdir(local, { recursive: true });
	const client = createPublicClient({ transport: http(rpc) });
	if (process.argv[2] === '--fund') {
		const address = process.argv[3];
		if (!isAddress(address ?? '')) throw Error('Usage: npm run dev:fund -- 0xYourWalletAddress');
		const info = JSON.parse(await readFile(join(local, 'deployment.json'), 'utf8'));
		if ((await client.getChainId()) !== 31337)
			throw Error('Faucet only accepts the local Anvil chain');
		const setup = await fetch(api + '/v1/chains', { signal: AbortSignal.timeout(3000) }).then((r) =>
			r.json()
		);
		if (
			setup.environment !== 'local' ||
			setup.chains?.[0]?.contract?.toLowerCase() !== info.contract.toLowerCase()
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
		await Promise.all([free(8547), free(8789)]);
		await run('forge', ['build'], join(root, 'contracts'));
		await run('worker-build', ['--release'], join(root, 'server'));
		const anvil = start(
			'anvil',
			[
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
			info = JSON.parse(await readFile(join(local, 'deployment.json'), 'utf8'));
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
			const contract = await deploy(checkoutArtifact, [token, treasury, account]);
			let keys;
			try {
				keys = JSON.parse(await readFile(join(local, 'keys.json'), 'utf8'));
			} catch {
				keys = { auth: randomBytes(32).toString('hex'), seed: randomBytes(32).toString('hex') };
				await writeFile(join(local, 'keys.json'), JSON.stringify(keys), { mode: 0o600 });
			}
			info = { version, token, contract };
			await writeFile(join(local, 'deployment.json'), JSON.stringify(info, null, 2));
		}
		const keys = JSON.parse(await readFile(join(local, 'keys.json'), 'utf8'));
		const chain = {
			id: 31337,
			name: 'Local Anvil',
			symbol: 'mUSDC',
			token: info.token,
			contract: info.contract,
			creditPacks: true,
			memberships: true,
			purchaseConfirmations: 1,
			wallet: {
				chainId: '0x7a69',
				chainName: 'sub3 Local Anvil',
				nativeCurrency: { name: 'Local ETH', symbol: 'ETH', decimals: 18 },
				rpcUrls: [rpc]
			}
		};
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
						SITE_ORIGIN: site,
						RPC_31337: rpc,
						CHAINS: JSON.stringify([chain]),
						AUTH_SECRET: keys.auth,
						JWT_KEYS: JSON.stringify([{ kid: 'local', seed: keys.seed }])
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
				'8789',
				'--inspector-port',
				'0',
				'--log-level',
				'error'
			],
			local
		);
		await ready(api + '/v1/chains', worker);
		console.log(
			`\nsub3 local API: ${api}\nLocal RPC: ${rpc}\nContract: ${info.contract}\nTo fund your wallet: npm run dev:fund -- 0xYourWalletAddress\n`
		);
		if (process.argv[2] !== '--services') {
			start(
				join(website, 'node_modules/.bin/vite'),
				['dev', '--host', 'localhost', '--port', '5173', '--strictPort'],
				website,
				{ PUBLIC_SUB3_ENVIRONMENT: 'local', PUBLIC_SUB3_API: api, PUBLIC_SUB3_SITE: site }
			);
		}
	}
} catch (error) {
	console.error(error.message);
	shutdown(1);
}
