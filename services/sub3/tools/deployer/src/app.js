// The deployer page: one network at a time, every step read back from the chain before and after it runs.
import {
	createPublicClient,
	createWalletClient,
	custom,
	defineChain,
	encodeFunctionData,
	formatUnits,
	getAddress,
	http,
	isAddressEqual
} from 'viem';
import {
	CREATE2_FACTORY,
	ERC20_ABI,
	SAFE_ABI,
	approvalSignatures,
	compilerVersion,
	deployment,
	deploymentRecord,
	initializePlan,
	initializeTx,
	safeTxHash,
	verificationForm
} from './lib.mjs';

const data = await (await fetch('data.json', { cache: 'no-store' })).json();
const deploy = deployment({ bytecode: data.bytecode, treasury: data.treasury, saltLabel: data.saltLabel });
if (!isAddressEqual(deploy.address, data.address)) throw new Error('data.json does not match its bytecode');

// ?fork=http://127.0.0.1:8545 reads and simulates against a local fork (anvil --fork-url …) instead of the network:
// for rehearsing the whole sequence with a wallet pointed at the same fork.
const fork = new URLSearchParams(location.search).get('fork');

const state = {
	wallets: new Map(),
	wallet: null,
	account: null,
	chainId: null,
	net: data.networks.find((n) => n.id !== 5042) ?? data.networks[0], // the testnet first
	chain: null,
	busy: false,
	view: null
};

// ---- small DOM helpers

function h(tag, props = {}, ...children) {
	const node = document.createElement(tag);
	for (const [k, v] of Object.entries(props)) {
		if (v === undefined || v === null || v === false) continue;
		if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
		else if (k === 'class') node.className = v;
		else node.setAttribute(k, v === true ? '' : v);
	}
	node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
	return node;
}
const $ = (id) => document.getElementById(id);
const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const explorer = (path) => `${state.net.explorer}${path}`;
const addressLink = (a, label = a) => h('a', { href: explorer(`/address/${a}`), target: '_blank', rel: 'noreferrer' }, label);
const txLink = (t) => h('a', { href: explorer(`/tx/${t}`), target: '_blank', rel: 'noreferrer' }, short(t));
const code = (text) => h('code', {}, text);

function log(message, kind = '') {
	$('log').prepend(h('li', { class: kind }, h('time', {}, new Date().toLocaleTimeString()), ' ', ...[message].flat()));
}

// ---- networks and clients

function chainOf(net) {
	return defineChain({
		id: net.id,
		name: net.wallet.chainName,
		nativeCurrency: net.wallet.nativeCurrency,
		rpcUrls: { default: { http: fork ? [fork] : net.wallet.rpcUrls } },
		blockExplorers: { default: { name: 'Blockscout', url: net.explorer } }
	});
}
const clients = new Map();
function client(net = state.net) {
	if (!clients.has(net.id)) clients.set(net.id, createPublicClient({ chain: chainOf(net), transport: http() }));
	return clients.get(net.id);
}

// ---- wallets (EIP-6963)

window.addEventListener('eip6963:announceProvider', (event) => {
	const detail = event.detail;
	if (!detail?.info?.uuid || !detail.provider) return;
	state.wallets.set(detail.info.uuid, detail);
	renderWallet();
});
window.dispatchEvent(new Event('eip6963:requestProvider'));

async function connect(detail) {
	const provider = detail.provider;
	const accounts = await provider.request({ method: 'eth_requestAccounts' });
	state.wallet = detail;
	state.account = accounts[0] ? getAddress(accounts[0]) : null;
	state.chainId = Number(await provider.request({ method: 'eth_chainId' }));
	provider.on?.('accountsChanged', (list) => {
		state.account = list[0] ? getAddress(list[0]) : null;
		refresh();
	});
	provider.on?.('chainChanged', (id) => {
		state.chainId = Number(id);
		refresh();
	});
	log(`Connected ${detail.info.name}: ${state.account}`);
	await refresh();
}

async function ensureChain() {
	const provider = state.wallet.provider;
	if (state.chainId === state.net.id) return;
	const chainId = `0x${state.net.id.toString(16)}`;
	try {
		await provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId }] });
	} catch (error) {
		if (error?.code !== 4902 && error?.data?.originalError?.code !== 4902) throw error;
		await provider.request({ method: 'wallet_addEthereumChain', params: [state.net.wallet] });
		await provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId }] });
	}
	state.chainId = Number(await provider.request({ method: 'eth_chainId' }));
	if (state.chainId !== state.net.id) throw new Error(`The wallet is still on chain ${state.chainId}`);
}

/** Sends one transaction from the connected wallet after simulating it, and waits for it. */
async function send(label, { to, data: input }) {
	if (!state.wallet || !state.account) throw new Error('Connect a wallet first');
	await ensureChain();
	const pc = client();
	// A revert shows up here, before the wallet asks for a signature.
	await pc.call({ account: state.account, to, data: input });
	const gas = await pc.estimateGas({ account: state.account, to, data: input });
	const wallet = createWalletClient({ account: state.account, chain: chainOf(state.net), transport: custom(state.wallet.provider) });
	log(`${label}: confirm in your wallet (to ${short(to)}, about ${gas} gas)`);
	const hash = await wallet.sendTransaction({ to, data: input, gas: (gas * 12n) / 10n });
	log([`${label}: sent `, txLink(hash)]);
	const receipt = await pc.waitForTransactionReceipt({ hash, timeout: 180_000 });
	if (receipt.status !== 'success') throw new Error(`${label} reverted in ${hash}`);
	log([`${label}: confirmed in block ${receipt.blockNumber} `, txLink(hash)], 'ok');
	return receipt;
}

// ---- reading the chain

const saved = (id) => {
	try {
		return JSON.parse(localStorage.getItem(`sub3-deployer:${id}`) || '{}');
	} catch {
		return {};
	}
};
const save = (id, value) => {
	try {
		localStorage.setItem(`sub3-deployer:${id}`, JSON.stringify({ ...saved(id), ...value }));
	} catch {
		/* private mode: the record just lacks the transaction */
	}
};

async function read() {
	const net = state.net;
	const pc = client(net);
	const has = async (address) => ((await pc.getCode({ address })) ?? '0x') !== '0x';
	const v = { net };
	[v.factory, v.tokenDeployed, v.safeDeployed, v.deployed] = await Promise.all([
		has(CREATE2_FACTORY),
		has(net.token),
		has(data.safe.address),
		has(data.address)
	]);
	if (v.tokenDeployed) {
		[v.decimals, v.symbol] = await Promise.all([
			pc.readContract({ address: net.token, abi: ERC20_ABI, functionName: 'decimals' }),
			pc.readContract({ address: net.token, abi: ERC20_ABI, functionName: 'symbol' }).catch(() => '?')
		]);
	}
	if (v.safeDeployed) {
		const safe = { address: data.safe.address, abi: SAFE_ABI };
		[v.owners, v.threshold, v.nonce, v.version] = await Promise.all([
			pc.readContract({ ...safe, functionName: 'getOwners' }),
			pc.readContract({ ...safe, functionName: 'getThreshold' }).then(Number),
			pc.readContract({ ...safe, functionName: 'nonce' }),
			pc.readContract({ ...safe, functionName: 'VERSION' }).catch(() => '?')
		]);
		const expected = data.safe.owners.map((o) => o.toLowerCase()).sort().join();
		v.safeMatches = v.threshold === data.safe.threshold && v.owners.map((o) => o.toLowerCase()).sort().join() === expected;
	}
	if (v.deployed) {
		const checkout = { address: data.address, abi: data.abi };
		[v.token, v.treasury] = await Promise.all([
			pc.readContract({ ...checkout, functionName: 'token' }),
			pc.readContract({ ...checkout, functionName: 'treasury' })
		]);
		v.initialized = v.token !== '0x0000000000000000000000000000000000000000';
	}
	if (v.deployed && !v.initialized && v.safeDeployed) {
		v.safeTx = initializeTx(data.abi, data.address, net.token, v.nonce);
		v.safeTxHash = safeTxHash(data.safe.address, net.id, v.safeTx);
		const marks = await Promise.all(
			v.owners.map((o) =>
				pc.readContract({ address: data.safe.address, abi: SAFE_ABI, functionName: 'approvedHashes', args: [o, v.safeTxHash] })
			)
		);
		v.approved = v.owners.filter((_, i) => marks[i] !== 0n);
	}
	if (v.deployed) v.verified = await verifiedOnExplorer();
	if (state.account) v.balance = await pc.getBalance({ address: state.account });
	return v;
}

async function verifiedOnExplorer() {
	try {
		const r = await fetch(explorer(`/api/v2/smart-contracts/${data.address}`));
		if (!r.ok) return r.status === 404 ? false : undefined;
		return (await r.json()).is_verified === true;
	} catch {
		return undefined; // the explorer did not answer this page (offline, or a bot check in front of its API)
	}
}

async function refresh() {
	render();
	try {
		state.view = await read();
	} catch (error) {
		log(`Reading ${state.net.name}: ${error.shortMessage ?? error.message}`, 'error');
	}
	render();
}

// ---- actions

async function act(task) {
	if (state.busy) return;
	state.busy = true;
	render();
	try {
		await task();
	} catch (error) {
		log(error.shortMessage ?? error.message, 'error');
	} finally {
		state.busy = false;
		await refresh();
	}
}

const deploySafe = () =>
	act(async () => {
		// Replays the Safe's creation call: same factory, singleton, setup and salt nonce, so the same address.
		const call = { to: data.safe.factory, data: data.safe.createProxyWithNonce };
		const { data: out } = await client().call({ account: state.account, ...call });
		const created = getAddress(`0x${out.slice(-40)}`);
		if (!isAddressEqual(created, data.safe.address)) throw new Error(`The factory would create ${created}, not the treasury Safe`);
		await send('Create the treasury Safe', call);
	});

const deployCheckout = () =>
	act(async () => {
		const call = { to: CREATE2_FACTORY, data: deploy.data };
		const { data: out } = await client().call({ account: state.account, ...call });
		if (!out || !isAddressEqual(getAddress(out), data.address)) throw new Error(`The factory would deploy to ${out}, not ${data.address}`);
		const receipt = await send('Deploy Sub3Checkout', call);
		save(state.net.id, { deployTx: receipt.transactionHash, block: Number(receipt.blockNumber) });
	});

const initialize = (plan) =>
	act(async () => {
		const v = state.view;
		if (plan.kind === 'direct') {
			const input = encodeFunctionData({ abi: data.abi, functionName: 'initialize', args: [state.net.token] });
			await send('Initialize', { to: data.address, data: input });
		} else if (plan.kind === 'approve') {
			const input = encodeFunctionData({ abi: SAFE_ABI, functionName: 'approveHash', args: [v.safeTxHash] });
			await send('Approve initialize in the Safe', { to: data.safe.address, data: input });
		} else if (plan.kind === 'execute') {
			const t = v.safeTx;
			const input = encodeFunctionData({
				abi: SAFE_ABI,
				functionName: 'execTransaction',
				args: [t.to, t.value, t.data, t.operation, t.safeTxGas, t.baseGas, t.gasPrice, t.gasToken, t.refundReceiver, approvalSignatures(plan.signers)]
			});
			await send('Execute initialize through the Safe', { to: data.safe.address, data: input });
		}
	});

const verify = () =>
	act(async () => {
		const config = await fetch(explorer('/api/v2/smart-contracts/verification/config')).then((r) => {
			if (!r.ok) throw new Error(`The explorer's verification config answered ${r.status}`);
			return r.json();
		});
		const compiler = compilerVersion(config.solidity_compiler_versions, data.solc);
		const form = verificationForm({
			compiler,
			contractName: data.contractName,
			standardJson: data.standardJson,
			constructorArgs: deploy.constructorArgs
		});
		const r = await fetch(explorer(`/api/v2/smart-contracts/${data.address}/verification/via/standard-input`), {
			method: 'POST',
			body: form
		});
		const answer = await r.text();
		if (!r.ok) throw new Error(`Blockscout answered ${r.status}: ${answer.slice(0, 300)}`);
		log(`Blockscout: ${answer.slice(0, 200)} (compiler ${compiler})`);
		for (let i = 0; i < 45; i++) {
			await new Promise((done) => setTimeout(done, 4000));
			if (await verifiedOnExplorer()) {
				log(['Verified on Blockscout: ', addressLink(data.address, short(data.address))], 'ok');
				return;
			}
		}
		throw new Error('Not verified after 3 minutes. Open the contract on the explorer to see why, or verify by hand below.');
	});

// ---- rendering

function renderWallet() {
	const box = $('wallet');
	if (state.wallet && state.account) {
		const onNet = state.chainId === state.net.id;
		box.replaceChildren(
			h('div', { class: 'row' },
				state.wallet.info.icon ? h('img', { src: state.wallet.info.icon, alt: '', class: 'icon' }) : null,
				h('div', {},
					h('strong', {}, state.wallet.info.name), ' ', code(state.account),
					h('div', { class: 'muted' },
						onNet ? `On ${state.net.name}` : `Wallet is on chain ${state.chainId}; it is switched to ${state.net.name} before each transaction`,
						state.view?.balance !== undefined ? ` · balance ${formatUnits(state.view.balance, state.net.wallet.nativeCurrency.decimals)} ${state.net.wallet.nativeCurrency.symbol}` : ''
					)
				)
			)
		);
		return;
	}
	const wallets = [...state.wallets.values()];
	box.replaceChildren(
		wallets.length
			? h('div', { class: 'wallets' },
					wallets.map((w) =>
						h('button', { onclick: () => connect(w).catch((e) => log(e.shortMessage ?? e.message, 'error')) },
							w.info.icon ? h('img', { src: w.info.icon, alt: '', class: 'icon' }) : null,
							w.info.name
						)
					)
				)
			: h('p', { class: 'muted' }, 'No wallet announced itself (EIP-6963). Unlock your wallet extension and reload.')
	);
}

function renderNetworks() {
	$('networks').replaceChildren(
		...data.networks.map((n) =>
			h('button', {
				class: n.id === state.net.id ? 'tab selected' : 'tab',
				onclick: () => {
					state.net = n;
					state.view = null;
					refresh();
				}
			}, n.wallet.chainName, h('small', {}, ` ${n.id}${n.id === 5042 ? ' · real money' : ''}`))
		)
	);
	$('mainnet').hidden = state.net.id !== 5042;
}

function pill(status, text) {
	return h('span', { class: `pill ${status}` }, text);
}

function step(title, status, body, actions = []) {
	const labels = { done: 'Done', todo: 'To do', wait: 'Waiting', blocked: 'Blocked', unknown: 'Unknown' };
	return h('li', { class: `step ${status}` },
		h('div', { class: 'head' }, h('h3', {}, title), pill(status, labels[status])),
		h('div', { class: 'body' }, body),
		actions.length ? h('div', { class: 'actions' }, actions) : null
	);
}

const button = (label, onclick, { primary = true, enabled = true } = {}) =>
	h('button', { class: primary ? 'primary' : '', onclick, disabled: state.busy || !enabled }, label);

function renderSteps() {
	const v = state.view?.net === state.net ? state.view : null;
	const ol = $('steps');
	if (!v) {
		ol.replaceChildren(h('li', { class: 'muted' }, `Reading ${state.net.name}…`));
		return;
	}
	const connected = !!state.account;
	const steps = [];

	// 0. Chain prerequisites
	const prereq = v.factory && v.tokenDeployed && v.decimals >= 6 && v.decimals <= 18;
	steps.push(step('Chain prerequisites', prereq ? 'done' : 'blocked',
		h('ul', { class: 'checks' },
			h('li', {}, v.factory ? '✓' : '✗', ' CREATE2 factory ', addressLink(CREATE2_FACTORY, short(CREATE2_FACTORY))),
			h('li', {}, v.tokenDeployed ? '✓' : '✗', ' Stablecoin ', addressLink(state.net.token, short(state.net.token)),
				v.tokenDeployed ? ` · ${v.symbol}, ${v.decimals} decimals` : ' has no code')
		)
	));

	// 1. Treasury Safe
	steps.push(step('Treasury Safe', v.safeDeployed ? (v.safeMatches ? 'done' : 'blocked') : 'todo',
		v.safeDeployed
			? h('div', {},
					h('p', {}, addressLink(data.safe.address), ` · Safe ${v.version}, ${v.threshold} of ${v.owners.length} owners`),
					v.safeMatches ? null : h('p', { class: 'error' }, 'Its owners or threshold differ from deployments/treasury-safe.json. Do not deploy against it.')
				)
			: h('p', {}, 'Not on this chain yet. Any account can create it by replaying its creation call (deployments/treasury-safe.json): same factory, same setup, so the same address and owners.'),
		v.safeDeployed ? [] : [button('Create the Safe', deploySafe, { enabled: connected })]
	));

	// 2. Contract
	const record = saved(state.net.id);
	const canDeploy = prereq && v.safeDeployed && v.safeMatches;
	steps.push(step('Deploy Sub3Checkout', v.deployed ? 'done' : canDeploy ? 'todo' : 'blocked',
		h('div', {},
			h('p', {}, addressLink(data.address), v.deployed ? ` · treasury ${short(v.treasury)}` : ' · not deployed yet'),
			record.deployTx ? h('p', { class: 'muted' }, 'Deployed in ', txLink(record.deployTx), ` (block ${record.block})`) : null,
			v.deployed && !isAddressEqual(v.treasury, data.treasury) ? h('p', { class: 'error' }, 'This address holds a contract with another treasury.') : null,
			v.deployed ? null : h('p', { class: 'muted' }, `Sends the init code (${(deploy.initCode.length - 2) / 2} bytes) to the CREATE2 factory with salt "${data.saltLabel}". Gas is paid by the connected wallet; anyone can send it and the address stays the same.`)
		),
		v.deployed ? [] : [button('Deploy', deployCheckout, { enabled: connected && canDeploy })]
	));

	// 3. Initialize
	if (!v.deployed) {
		steps.push(step('Initialize through the Safe', 'blocked', h('p', { class: 'muted' }, 'After the contract is deployed.')));
	} else if (v.initialized) {
		const right = isAddressEqual(v.token, state.net.token);
		steps.push(step('Initialize through the Safe', right ? 'done' : 'blocked',
			h('p', { class: right ? '' : 'error' }, `Token set to ${v.token}${right ? '' : `, not ${state.net.token}`}.`)));
	} else {
		const plan = initializePlan({ account: state.account, safe: data.safe.address, owners: v.owners, threshold: v.threshold, approved: v.approved });
		const ownerRows = v.owners.map((o) =>
			h('li', {},
				v.approved.some((a) => isAddressEqual(a, o)) ? '✓ approved ' : '· pending ',
				addressLink(o, short(o)),
				state.account && isAddressEqual(o, state.account) ? h('strong', {}, ' (connected)') : ''
			)
		);
		const hint = {
			direct: 'The connected account is the Safe itself: it calls initialize directly.',
			approve: `Approve with this owner. ${v.threshold} approvals are needed; the owner who sends the last one executes in the same step.`,
			execute: `Enough owners agree (${plan.signers.map(short).join(', ')}). Execute to set the token.`,
			wait: connected
				? `Connect another owner of the Safe (${v.approved.length} of ${v.threshold} approved).`
				: 'Connect an owner of the Safe (or the Safe itself).'
		}[plan.kind];
		const label = { direct: 'Initialize', approve: 'Approve', execute: 'Execute', wait: 'Approve' }[plan.kind];
		steps.push(step('Initialize through the Safe', plan.kind === 'wait' ? 'wait' : 'todo',
			h('div', {},
				h('p', {}, `initialize(${state.net.token}) from the Safe, nonce ${v.nonce}.`),
				h('ul', { class: 'checks' }, ownerRows),
				h('p', { class: 'muted' }, hint),
				h('details', {}, h('summary', {}, 'For the Safe app or another tool'),
					h('dl', {},
						h('dt', {}, 'To'), h('dd', {}, code(data.address)),
						h('dt', {}, 'Value'), h('dd', {}, code('0')),
						h('dt', {}, 'Data'), h('dd', {}, code(v.safeTx.data)),
						h('dt', {}, 'Safe tx hash'), h('dd', {}, code(v.safeTxHash))
					)
				)
			),
			[button(label, () => initialize(plan), { enabled: plan.kind !== 'wait' })]
		));
	}

	// 4. Verify
	const verifyStatus = !v.deployed ? 'blocked' : v.verified === true ? 'done' : v.verified === false ? 'todo' : 'unknown';
	const standardUrl = URL.createObjectURL(new Blob([JSON.stringify(data.standardJson, null, 2)], { type: 'application/json' }));
	steps.push(step('Verify on Blockscout', verifyStatus,
		h('div', {},
			h('p', {},
				!v.deployed ? 'After the contract is deployed: ' : v.verified === true ? 'Source verified: ' : v.verified === false ? 'Not verified yet: ' : 'This page could not read the explorer (it may be behind a bot check): ',
				h('a', { href: explorer(`/address/${data.address}?tab=contract`), target: '_blank', rel: 'noreferrer' }, 'open on the explorer')
			),
			h('details', {}, h('summary', {}, 'Verify by hand'),
				h('dl', {},
					h('dt', {}, 'Page'), h('dd', {}, h('a', { href: explorer(`/address/${data.address}/contract-verification`), target: '_blank', rel: 'noreferrer' }, 'contract verification')),
					h('dt', {}, 'Method'), h('dd', {}, 'Solidity (Standard JSON input)'),
					h('dt', {}, 'Compiler'), h('dd', {}, code(`v${data.solc}`)),
					h('dt', {}, 'Contract name'), h('dd', {}, code(data.contractName)),
					h('dt', {}, 'Constructor args'), h('dd', {}, code(deploy.constructorArgs.slice(2))),
					h('dt', {}, 'Input'), h('dd', {}, h('a', { href: standardUrl, download: 'Sub3Checkout.standard-input.json' }, 'Sub3Checkout.standard-input.json'))
				)
			)
		),
		v.deployed && v.verified !== true ? [button('Verify', verify, { enabled: true })] : []
	));

	// 5. Record
	if (v.deployed) {
		const entry = deploymentRecord(state.net.record, {
			address: data.address,
			token: state.net.token,
			decimals: v.decimals,
			treasury: data.treasury,
			saltLabel: data.saltLabel,
			initialized: !!v.initialized,
			deployTx: record.deployTx,
			block: record.block
		});
		const text = JSON.stringify(entry, null, 2);
		steps.push(step(`Record deployments/${state.net.id}.json`, v.initialized ? 'todo' : 'wait',
			h('div', {},
				h('p', { class: 'muted' }, 'Commit this file; then server/wrangler.toml NETWORK.contract gets the same address (node scripts/check-interfaces.mjs checks they agree).'),
				h('pre', {}, text)
			),
			[button('Copy', () => navigator.clipboard.writeText(text).then(() => log('Copied the deployment record')), { primary: false })]
		));
	}

	ol.replaceChildren(...steps);
}

function render() {
	renderNetworks();
	renderWallet();
	renderSteps();
	$('refresh').disabled = state.busy;
}

// ---- static parts

$('build').replaceChildren(
	`Built ${new Date(data.builtAt).toLocaleString()} from commit ${data.commit} · solc ${data.solc}`,
	data.dirty ? h('strong', { class: 'error' }, ' · the contract has uncommitted changes: commit before a public deployment') : ''
);
$('summary').replaceChildren(
	h('dt', {}, 'Address'), h('dd', {}, code(data.address), h('span', { class: 'muted' }, ' on every chain')),
	h('dt', {}, 'Salt'), h('dd', {}, code(`keccak256("${data.saltLabel}")`)),
	h('dt', {}, 'Treasury'), h('dd', {}, code(data.treasury), h('span', { class: 'muted' }, ` · Safe, ${data.safe.threshold} of ${data.safe.owners.length}`)),
	h('dt', {}, 'Init code hash'), h('dd', {}, code(deploy.initCodeHash))
);
if (fork) $('build').append(h('strong', { class: 'error' }, ` · reading the fork at ${fork}, not the network`));
$('refresh').onclick = () => refresh();
await refresh();
