/**
 * What a good plain paragraph looks like, per request shape: one sentence (a second only for what
 * stays in force, a failure or an undetermined result), the point first (what you give or allow,
 * to whom), then only what adds. Written natively in each language, not translated. The writer
 * sees the two or three nearest shapes as examples; every fact of a real paragraph still comes
 * from its own card (the names and numbers here are placeholders).
 */
import { type ExplainKey } from '#lib/explain/lang.ts';
/**
 * One gold example: its sentence in every served language (keyed by \`ExplainKey\`: a language
 * served without its examples is a compile error), and the same in the third person.
 */
export type PlainGold = {
	shape: PlainShape;
	/** The facts the example rests on, as the writer would see them (abridged). */
	facts: string[];
	/** The same in the third person, for a reader who is not the one acting (`Report.perspective` Observer). */
	observer: Record<ExplainKey, string>;
} & Record<ExplainKey, string>;

export type PlainShape =
	| 'send'
	| 'send_nft'
	| 'approve'
	| 'approve_many'
	| 'permit'
	| 'deposit'
	| 'borrow'
	| 'swap'
	| 'call'
	| 'fails'
	| 'batch'
	| 'batch_pull'
	| 'batch_fails'
	| 'order'
	| 'order_many'
	| 'safe_send'
	| 'safe_revoke'
	| 'safe_control'
	| 'safe_code'
	| 'delegate'
	| 'eip7702'
	| 'sign_in';

export const PLAIN_GOLD: PlainGold[] = [
	{
		shape: 'send',
		facts: [
			'a transaction you send',
			'you give 0.067 ETH to 0xEdb3…a7B5',
			'(the run succeeds: nothing to add)'
		],
		zh: '你把 0.067 ETH 转给 0xEdb3…a7B5。',
		en: 'You send 0.067 ETH to 0xEdb3…a7B5.',
		'zh-TW': '你把 0.067 ETH 轉給 0xEdb3…a7B5。',
		observer: {
			zh: '发送方把 0.067 ETH 转给 0xEdb3…a7B5。',
			en: 'The sender sends 0.067 ETH to 0xEdb3…a7B5.',
			'zh-TW': '發送方把 0.067 ETH 轉給 0xEdb3…a7B5。'
		}
	},
	{
		shape: 'send_nft',
		facts: [
			'a transaction you send',
			'you give Azuki #123 to 0x8c79…b9A9',
			'(the run succeeds: nothing to add)'
		],
		zh: '你把 Azuki #123 转给 0x8c79…b9A9。',
		en: 'You send Azuki #123 to 0x8c79…b9A9.',
		'zh-TW': '你把 Azuki #123 轉給 0x8c79…b9A9。',
		observer: {
			zh: '发送方把 Azuki #123 转给 0x8c79…b9A9。',
			en: 'The sender sends Azuki #123 to 0x8c79…b9A9.',
			'zh-TW': '發送方把 Azuki #123 轉給 0x8c79…b9A9。'
		}
	},
	{
		shape: 'approve',
		facts: [
			'a transaction you send',
			'you allow Permit2 to move your USDT, unlimited',
			'(the run grants it: nothing to add)',
			'afterwards: it may move them until you revoke it'
		],
		zh: '你授权 Permit2 动用你的 USDT，数额不限；签完后一直有效，直到你收回。',
		en: 'You approve Permit2 to move your USDT with no limit; it stays in force until you revoke it.',
		'zh-TW': '你授權 Permit2 動用你的 USDT，額度無上限；簽署後會一直有效，直到你撤銷授權。',
		observer: {
			zh: '发送方授权 Permit2 动用其 USDT，数额不限，直到发送方收回。',
			en: 'The sender approves Permit2 to move its USDT with no limit, until the sender revokes it.',
			'zh-TW': '發送方授權 Permit2 動用其 USDT，額度無上限，直到發送方撤銷授權。'
		}
	},
	{
		shape: 'approve_many',
		facts: [
			'a transaction you send',
			'you allow 0x0000…e900 to move 10 of your tokens, unlimited',
			'afterwards: until you revoke each'
		],
		zh: '你一次授权 0x0000…e900 动用你的 10 种代币，数额不限，直到你收回。',
		en: 'You approve 0x0000…e900 to move 10 of your tokens with no limit, until you revoke them.',
		'zh-TW': '你一次授權 0x0000…e900 動用你的 10 種代幣，額度無上限，直到你撤銷授權。',
		observer: {
			zh: '发送方一次授权 0x0000…e900 动用其 10 种代币，数额不限，直到收回。',
			en: 'The sender approves 0x0000…e900 to move 10 of its tokens with no limit, until each is revoked.',
			'zh-TW': '發送方一次授權 0x0000…e900 動用其 10 種代幣，額度無上限，直到撤銷授權為止。'
		}
	},
	{
		shape: 'permit',
		facts: [
			'an off-chain signature: nothing is sent to the chain by signing',
			'you allow the Uniswap router to move up to 500 USDC',
			'the signature can be used until 1 Dec (a deadline for submitting it)'
		],
		zh: '你签的是一张授权，不上链：Uniswap 的路由合约可以转走你最多 500 USDC，签名在 12 月 1 日前可用。',
		en: 'You sign an allowance, not a transaction: the Uniswap router may take up to 500 USDC from you, and the signature can be used until 1 December.',
		'zh-TW':
			'你簽署的是一項授權，不會上鏈：Uniswap 的路由合約最多可以轉走你的 500 USDC，這個簽名在 12 月 1 日前可用。',
		observer: {
			zh: '签名者签的是一张授权，不上链：Uniswap 的路由合约可以转走其最多 500 USDC，签名在 12 月 1 日前可用。',
			en: 'The signer signs an allowance, not a transaction: the Uniswap router may take up to 500 USDC from the signer, and the signature can be used until 1 December.',
			'zh-TW':
				'簽署者簽署的是一項授權，不會上鏈：Uniswap 的路由合約最多可以轉走其 500 USDC，這個簽名在 12 月 1 日前可用。'
		}
	},
	{
		shape: 'deposit',
		facts: [
			'a transaction you send',
			'you give 1 ETH to Lido',
			'you get ≈0.9999 stETH from Lido',
			'(the run succeeds)'
		],
		zh: '你把 1 ETH 存入 Lido，换回 ≈0.9999 stETH。',
		en: 'You deposit 1 ETH with Lido and get ≈0.9999 stETH.',
		'zh-TW': '你把 1 ETH 存入 Lido，換回 ≈0.9999 stETH。',
		observer: {
			zh: '发送方把 1 ETH 存入 Lido，换回 ≈0.9999 stETH。',
			en: 'The sender deposits 1 ETH with Lido and gets ≈0.9999 stETH.',
			'zh-TW': '發送方把 1 ETH 存入 Lido，換回 ≈0.9999 stETH。'
		}
	},
	{
		shape: 'borrow',
		facts: [
			'a transaction you send',
			'the descriptor reads it as "Borrow 50 USDT"',
			'you get 50 USDT from 0x2387…086a',
			'in the simulation, you are given ≈50 variableDebtUSDT, a debt token: a debt of the asset at 0xdAC1…1ec7 owed to the pool 0x8787…4E2 (relation: debt)'
		],
		zh: '你从 Aave 借入 50 USDT，并记下 50 USDT 的债务（≈50 variableDebtUSDT）。',
		en: 'You borrow 50 USDT from Aave, and a debt of 50 USDT is recorded to you (≈50 variableDebtUSDT).',
		'zh-TW': '你從 Aave 借入 50 USDT，同時記下 50 USDT 的債務（≈50 variableDebtUSDT）。',
		observer: {
			zh: '发送方从 Aave 借入 50 USDT，并记下 50 USDT 的债务（≈50 variableDebtUSDT）。',
			en: 'The sender borrows 50 USDT from Aave, and a debt of 50 USDT is recorded to it (≈50 variableDebtUSDT).',
			'zh-TW': '發送方從 Aave 借入 50 USDT，同時記下 50 USDT 的債務（≈50 variableDebtUSDT）。'
		}
	},
	{
		shape: 'swap',
		facts: [
			'a transaction you send',
			'you give 1,000 USDC',
			'you get at least 0.31 WETH (the call’s minimum)',
			'in the simulation you get 0.3142 WETH'
		],
		zh: '你用 1,000 USDC 换 WETH，至少收到 0.31；模拟中收到 0.3142。',
		en: 'You swap 1,000 USDC for WETH, at least 0.31; the simulation gives 0.3142.',
		'zh-TW': '你用 1,000 USDC 換 WETH，至少收到 0.31；模擬中收到 0.3142。',
		observer: {
			zh: '发送方用 1,000 USDC 换 WETH，至少收到 0.31；模拟中收到 0.3142。',
			en: 'The sender swaps 1,000 USDC for WETH, at least 0.31; the simulation gives 0.3142.',
			'zh-TW': '發送方用 1,000 USDC 換 WETH，至少收到 0.31；模擬中收到 0.3142。'
		}
	},
	{
		shape: 'call',
		facts: ['a transaction you send', 'you call claim on MerkleDistributor', 'you get 120 ARB'],
		zh: '你调用 MerkleDistributor 的 claim，领到 120 ARB。',
		en: 'You call claim on MerkleDistributor and get 120 ARB.',
		'zh-TW': '你呼叫 MerkleDistributor 的 claim，領到 120 ARB。',
		observer: {
			zh: '发送方调用 MerkleDistributor 的 claim，领到 120 ARB。',
			en: 'The sender calls claim on MerkleDistributor and gets 120 ARB.',
			'zh-TW': '發送方呼叫 MerkleDistributor 的 claim，領到 120 ARB。'
		}
	},
	{
		shape: 'fails',
		facts: [
			'a transaction you send',
			'you call uniswapV3SwapTo on DexRouter',
			'the run fails: "Min return not reached"; it received 127.94 USDT, short of the 128.81 USDT minimum'
		],
		zh: '你想用 DexRouter 的 uniswapV3SwapTo 换 USDT，但模拟失败：只能收到 127.94 USDT，低于你要求的最少 128.81。',
		en: 'You try to swap for USDT through DexRouter, but the simulation fails: it would deliver 127.94 USDT, short of your 128.81 minimum.',
		'zh-TW':
			'你想透過 DexRouter 的 uniswapV3SwapTo 換 USDT，但依模擬，這筆交易會失敗，全部不會生效：只能收到 127.94 USDT，低於你要求的最少 128.81。',
		observer: {
			zh: '发送方想用 DexRouter 的 uniswapV3SwapTo 换 USDT，但模拟失败：只能收到 127.94 USDT，低于要求的最少 128.81。',
			en: 'The sender tries to swap for USDT through DexRouter, but the simulation fails: it would deliver 127.94 USDT, short of the 128.81 minimum.',
			'zh-TW':
				'發送方想透過 DexRouter 的 uniswapV3SwapTo 換 USDT，但依模擬，這筆交易會失敗，全部不會生效：只能收到 127.94 USDT，低於要求的最少 128.81。'
		}
	},
	{
		shape: 'fails',
		facts: [
			'a transaction you send',
			'you call claim on MerkleDistributor',
			'the run fails with NothingToClaim',
			'a verified reading of the source: claim raises NothingToClaim when what this account may claim has all been claimed'
		],
		zh: '你想从 MerkleDistributor 领取，但模拟失败：这个账户能领的已经领完（NothingToClaim）。',
		en: 'You try to claim from MerkleDistributor, but the simulation fails: everything this account may claim has been claimed (NothingToClaim).',
		'zh-TW':
			'你想從 MerkleDistributor 領取，但依模擬，這筆交易會失敗，全部不會生效：這個帳戶能領的已經領完（NothingToClaim）。',
		observer: {
			zh: '发送方想从 MerkleDistributor 领取，但模拟失败：这个账户能领的已经领完（NothingToClaim）。',
			en: 'The sender tries to claim from MerkleDistributor, but the simulation fails: everything this account may claim has been claimed (NothingToClaim).',
			'zh-TW':
				'發送方想從 MerkleDistributor 領取，但依模擬，這筆交易會失敗，全部不會生效：這個帳戶能領的已經領完（NothingToClaim）。'
		}
	},
	{
		shape: 'batch',
		facts: [
			'a batch of 2 calls you send, in this order',
			'call 1: you allow Disperse to move up to 0.5 USDC',
			'call 2: you call disperseToken on Disperse',
			'you give 0.5 USDC to Disperse',
			'0xd8dA…6045 receives 0.3 USDC, 0xde0B…7BAe receives 0.2 USDC'
		],
		zh: '你先授权 Disperse 动用最多 0.5 USDC，再调用它的 disperseToken：0.3 给 0xd8dA…6045，0.2 给 0xde0B…7BAe。',
		en: 'You approve Disperse for up to 0.5 USDC, then call its disperseToken: 0.3 to 0xd8dA…6045 and 0.2 to 0xde0B…7BAe.',
		'zh-TW':
			'你先授權 Disperse 最多動用 0.5 USDC，再呼叫它的 disperseToken：0.3 給 0xd8dA…6045，0.2 給 0xde0B…7BAe。',
		observer: {
			zh: '发送方先授权 Disperse 动用最多 0.5 USDC，再调用它的 disperseToken：0.3 给 0xd8dA…6045，0.2 给 0xde0B…7BAe。',
			en: 'The sender approves Disperse for up to 0.5 USDC, then calls its disperseToken: 0.3 to 0xd8dA…6045 and 0.2 to 0xde0B…7BAe.',
			'zh-TW':
				'發送方先授權 Disperse 最多動用 0.5 USDC，再呼叫它的 disperseToken：0.3 給 0xd8dA…6045，0.2 給 0xde0B…7BAe。'
		}
	},
	{
		shape: 'batch_pull',
		facts: [
			'a batch of 2 calls you send, in this order',
			'call 1: you allow Disperse to move up to 0.5 USDC',
			'call 2: you call disperseToken on Disperse',
			'0xd8dA…6045 receives 0.3 USDC, 0xde0B…7BAe receives 0.2 USDC',
			'(relation allowance_used) during call 2, Disperse takes 0.5 USDC from you, using the allowance granted in call 1',
			'(relation allowance_used_up) the allowance granted in this request is used up: nothing is left'
		],
		zh: '你付 0.5 USDC 给 Disperse 的 disperseToken：0.3 给 0xd8dA…6045，0.2 给 0xde0B…7BAe；刚授权的额度随即用完。',
		en: 'You pay 0.5 USDC through Disperse’s disperseToken: 0.3 to 0xd8dA…6045 and 0.2 to 0xde0B…7BAe; the allowance you grant is used up at once.',
		'zh-TW':
			'你透過 Disperse 的 disperseToken 付出 0.5 USDC：0.3 給 0xd8dA…6045，0.2 給 0xde0B…7BAe；剛授權的額度隨即用完。',
		observer: {
			zh: '发送方付 0.5 USDC 给 Disperse 的 disperseToken：0.3 给 0xd8dA…6045，0.2 给 0xde0B…7BAe；刚授权的额度随即用完。',
			en: 'The sender pays 0.5 USDC through Disperse’s disperseToken: 0.3 to 0xd8dA…6045 and 0.2 to 0xde0B…7BAe; the allowance it grants is used up at once.',
			'zh-TW':
				'發送方透過 Disperse 的 disperseToken 付出 0.5 USDC：0.3 給 0xd8dA…6045，0.2 給 0xde0B…7BAe；剛授權的額度隨即用完。'
		}
	},
	{
		shape: 'batch_pull',
		facts: [
			'a batch of 2 calls you send, in this order',
			'call 1: you allow Shop to move up to 10 USDC',
			'call 2: you call buy on Shop',
			'(relation allowance_used) during call 2, Shop takes 4 USDC from you, using the allowance granted in call 1',
			"(relation allowance_left) after the run, Shop's allowance over your USDC is 6",
			'(relation remains) afterwards: the party may move up to 6 USDC of yours'
		],
		zh: '你经 Shop 的 buy 付出 4 USDC；还留有 6 USDC 的授权，它之后仍可动用。',
		en: 'You pay 4 USDC through Shop’s buy; an allowance of 6 USDC stays in force, which it can still use later.',
		'zh-TW': '你透過 Shop 的 buy 付出 4 USDC；還留有 6 USDC 的授權額度，它之後仍可動用。',
		observer: {
			zh: '发送方经 Shop 的 buy 付出 4 USDC；还留有 6 USDC 的授权，它之后仍可动用。',
			en: 'The sender pays 4 USDC through Shop’s buy; an allowance of 6 USDC stays in force, which it can still use later.',
			'zh-TW': '發送方透過 Shop 的 buy 付出 4 USDC；還留有 6 USDC 的授權額度，它之後仍可動用。'
		}
	},
	{
		shape: 'batch_fails',
		facts: [
			'a batch of 2 calls you send, in this order',
			'call 1: you allow Disperse to move up to 0.5 USDC',
			'call 2: you call disperseToken on Disperse',
			'call 2 fails: "Blacklistable: account is blacklisted"; nothing takes effect'
		],
		zh: '你想授权 Disperse 动用 0.5 USDC 再调用它的 disperseToken，但第 2 个调用在模拟中失败（“Blacklistable: account is blacklisted”），整批都不生效。',
		en: 'You would approve Disperse for 0.5 USDC and call its disperseToken, but call 2 fails in the simulation (“Blacklistable: account is blacklisted”), so none of it takes effect.',
		'zh-TW':
			'你想授權 Disperse 動用 0.5 USDC 再呼叫它的 disperseToken，但第 2 個呼叫在模擬中失敗（「Blacklistable: account is blacklisted」），整批全部不會生效。',
		observer: {
			zh: '发送方想授权 Disperse 动用 0.5 USDC 再调用它的 disperseToken，但第 2 个调用在模拟中失败（“Blacklistable: account is blacklisted”），整批都不生效。',
			en: 'The sender would approve Disperse for 0.5 USDC and call its disperseToken, but call 2 fails in the simulation (“Blacklistable: account is blacklisted”), so none of it takes effect.',
			'zh-TW':
				'發送方想授權 Disperse 動用 0.5 USDC 再呼叫它的 disperseToken，但第 2 個呼叫在模擬中失敗（「Blacklistable: account is blacklisted」），整批全部不會生效。'
		}
	},
	{
		shape: 'order',
		facts: [
			'an off-chain signature: nothing is sent to the chain by signing',
			'an order: you give at most 2,000 USDT, you get at least 0.6 WETH',
			'whoever its terms allow can fill it'
		],
		zh: '你签了一张卖单，不上链：最多卖出 2,000 USDT，至少换回 0.6 WETH，条款允许的人都能成交。',
		en: 'You sign a sell order, not a transaction: at most 2,000 USDT for at least 0.6 WETH, fillable by whoever its terms allow.',
		'zh-TW':
			'你簽署一張賣單，不會上鏈：最多賣出 2,000 USDT，至少換回 0.6 WETH，條款允許的人都能成交。',
		observer: {
			zh: '签名者签了一张卖单，不上链：最多卖出 2,000 USDT，至少换回 0.6 WETH，条款允许的人都能成交。',
			en: 'The signer signs a sell order, not a transaction: at most 2,000 USDT for at least 0.6 WETH, fillable by whoever its terms allow.',
			'zh-TW':
				'簽署者簽署一張賣單，不會上鏈：最多賣出 2,000 USDT，至少換回 0.6 WETH，條款允許的人都能成交。'
		}
	},
	{
		shape: 'order_many',
		facts: [
			'an off-chain signature: nothing is sent to the chain by signing',
			'an order: you give 12 items from 3 collections, you get 0.01 ETH in all',
			'whoever its terms allow can fill it'
		],
		zh: '你签了一张卖单：用 3 个系列共 12 件 NFT 换 0.01 ETH，条款允许的人都能成交。',
		en: 'You sign a sell order: 12 items from 3 collections for 0.01 ETH in all, fillable by whoever its terms allow.',
		'zh-TW': '你簽署一張賣單：用 3 個系列共 12 件 NFT 換 0.01 ETH，條款允許的人都能成交。',
		observer: {
			zh: '签名者签了一张卖单：用 3 个系列共 12 件 NFT 换 0.01 ETH，条款允许的人都能成交。',
			en: 'The signer signs a sell order: 12 items from 3 collections for 0.01 ETH in all, fillable by whoever its terms allow.',
			'zh-TW': '簽署者簽署一張賣單：用 3 個系列共 12 件 NFT 換 0.01 ETH，條款允許的人都能成交。'
		}
	},
	{
		shape: 'safe_send',
		facts: [
			'a Safe transaction you sign; it takes effect once the Safe executes it',
			'the Safe 0xC67a…50AA sends 0.0002 ETH in all to 3 addresses'
		],
		zh: '你签名同意 Safe 0xC67a…50AA 向 3 个地址转出共 0.0002 ETH，Safe 执行后才生效。',
		en: 'You sign for the Safe 0xC67a…50AA to send 0.0002 ETH in all to 3 addresses, once the Safe executes it.',
		'zh-TW': '你簽署後，Safe 0xC67a…50AA 向 3 個地址轉出共 0.0002 ETH，Safe 執行後才會生效。',
		observer: {
			zh: '签名者同意 Safe 0xC67a…50AA 向 3 个地址转出共 0.0002 ETH，Safe 执行后才生效。',
			en: 'The signer signs for the Safe 0xC67a…50AA to send 0.0002 ETH in all to 3 addresses, once the Safe executes it.',
			'zh-TW': '簽署者簽署後，Safe 0xC67a…50AA 向 3 個地址轉出共 0.0002 ETH，Safe 執行後才會生效。'
		}
	},
	{
		shape: 'safe_revoke',
		facts: [
			'a Safe transaction you sign; it takes effect once the Safe executes it',
			'the Safe 0x64C0…2f34 revokes 0x8787…A4E2’s allowance over its LBTC'
		],
		zh: '你签名让 Safe 0x64C0…2f34 收回 0x8787…A4E2 动用其 LBTC 的授权，Safe 执行后它就不能再动用。',
		en: 'You sign for the Safe 0x64C0…2f34 to revoke 0x8787…A4E2’s allowance over its LBTC; once executed, it can no longer move it.',
		'zh-TW':
			'你簽署後，由 Safe 0x64C0…2f34 撤銷 0x8787…A4E2 動用其 LBTC 的授權，Safe 執行後它就不能再動用。',
		observer: {
			zh: '签名者签名让 Safe 0x64C0…2f34 收回 0x8787…A4E2 动用其 LBTC 的授权，Safe 执行后它就不能再动用。',
			en: 'The signer signs for the Safe 0x64C0…2f34 to revoke 0x8787…A4E2’s allowance over its LBTC; once executed, it can no longer move it.',
			'zh-TW':
				'簽署者簽署後，由 Safe 0x64C0…2f34 撤銷 0x8787…A4E2 動用其 LBTC 的授權，Safe 執行後它就不能再動用。'
		}
	},
	{
		shape: 'safe_control',
		facts: [
			'a Safe transaction you sign; it takes effect once the Safe executes it',
			'control changes (simulated): owner of 0x091d…30E4, the Safe 0x111C…2177 → 0x57ba…Fbf5'
		],
		zh: '你签名让 Safe 0x111C…2177 把 0x091d…30E4 的所有权交给 0x57ba…Fbf5，Safe 执行后生效。',
		en: 'You sign for the Safe 0x111C…2177 to hand ownership of 0x091d…30E4 to 0x57ba…Fbf5, once the Safe executes it.',
		'zh-TW':
			'你簽署後讓 Safe 0x111C…2177 把 0x091d…30E4 的擁有者換成 0x57ba…Fbf5，Safe 執行後生效。',
		observer: {
			zh: '签名者签名让 Safe 0x111C…2177 把 0x091d…30E4 的所有权交给 0x57ba…Fbf5，Safe 执行后生效。',
			en: 'The signer signs for the Safe 0x111C…2177 to hand ownership of 0x091d…30E4 to 0x57ba…Fbf5, once the Safe executes it.',
			'zh-TW':
				'簽署者簽署後讓 Safe 0x111C…2177 把 0x091d…30E4 的擁有者換成 0x57ba…Fbf5，Safe 執行後生效。'
		}
	},
	{
		shape: 'safe_code',
		facts: [
			'a Safe transaction you sign; it takes effect once the Safe executes it',
			'the Safe 0x1Db9…FCF4 runs the code at 0x9622…7242 as itself',
			'control_change: replaces the implementation of the Safe 0x1Db9…FCF4 (the code the Safe runs, which decides who controls it and what it holds): from then on it is the code at 0xbDd0…9516 (before: 0x34Cf…3F5F)'
		],
		zh: '你签名让 Safe 0x1Db9…FCF4 把自己的实现换成 0xbDd0…9516 的代码，Safe 执行后生效。',
		en: 'You sign for the Safe 0x1Db9…FCF4 to replace its implementation with the code at 0xbDd0…9516, once the Safe executes it.',
		'zh-TW':
			'你簽署後讓 Safe 0x1Db9…FCF4 把自己的實作合約換成 0xbDd0…9516 的程式碼，Safe 執行後生效。',
		observer: {
			zh: '签名者签名让 Safe 0x1Db9…FCF4 把自己的实现换成 0xbDd0…9516 的代码，Safe 执行后生效。',
			en: 'The signer signs for the Safe 0x1Db9…FCF4 to replace its implementation with the code at 0xbDd0…9516, once the Safe executes it.',
			'zh-TW':
				'簽署者簽署後讓 Safe 0x1Db9…FCF4 把自己的實作合約換成 0xbDd0…9516 的程式碼，Safe 執行後生效。'
		}
	},
	{
		shape: 'delegate',
		facts: [
			'a transaction you send',
			'you name 0x7fd8…202a as your delegate in Unitroller',
			'afterwards: it may act for you there'
		],
		zh: '你让 0x7fd8…202a 在 Unitroller 里代你的账户操作。',
		en: 'You make 0x7fd8…202a your delegate in Unitroller: it may act for your account there.',
		'zh-TW': '你讓 0x7fd8…202a 在 Unitroller 中代表你的帳戶操作。',
		observer: {
			zh: '发送方让 0x7fd8…202a 在 Unitroller 里代其账户操作。',
			en: 'The sender makes 0x7fd8…202a its delegate in Unitroller: it may act for the sender’s account there.',
			'zh-TW': '發送方讓 0x7fd8…202a 在 Unitroller 中代其帳戶操作。'
		}
	},
	{
		shape: 'eip7702',
		facts: [
			'an authorization you sign (EIP-7702)',
			'your account runs the code of 0x63c0…E32B',
			'afterwards: that code may run as your account'
		],
		zh: '你让 0x63c0…E32B 的代码接管这个账户：此后它能以你的账户执行调用，直到你换掉这项委托。',
		en: 'You let 0x63c0…E32B’s code run your account: from then on it can make calls as you, until you replace the delegation.',
		'zh-TW':
			'你讓 0x63c0…E32B 的程式碼接管這個帳戶：之後它能以你的帳戶執行呼叫，直到你換掉這項委託。',
		observer: {
			zh: '签名者让 0x63c0…E32B 的代码接管其账户：此后它能以该账户执行调用，直到换掉这项委托。',
			en: 'The signer lets 0x63c0…E32B’s code run its account: from then on it can make calls as that account, until the delegation is replaced.',
			'zh-TW':
				'簽署者讓 0x63c0…E32B 的程式碼接管其帳戶：之後它能以該帳戶執行呼叫，直到換掉這項委託。'
		}
	},
	{
		shape: 'sign_in',
		facts: ['a message you sign', 'you sign in to app.example.org'],
		zh: '你登录 app.example.org；签名本身不上链。',
		en: 'You sign in to app.example.org; it is only a signed message, nothing goes on chain.',
		'zh-TW': '你登入 app.example.org；光是簽署，鏈上不會有任何變動。',
		observer: {
			zh: '签名者登录 app.example.org；签名本身不上链。',
			en: 'The signer signs in to app.example.org; it is only a signed message, nothing goes on chain.',
			'zh-TW': '簽署者登入 app.example.org；光是簽署，鏈上不會有任何變動。'
		}
	}
];

/** The shapes nearest another, for examples when the request's own shape has none close enough. */
const NEAR: Record<PlainShape, PlainShape[]> = {
	send: ['send_nft', 'safe_send'],
	send_nft: ['send', 'safe_send'],
	approve: ['approve_many', 'permit'],
	approve_many: ['approve', 'permit'],
	permit: ['approve', 'order'],
	deposit: ['swap', 'borrow'],
	borrow: ['deposit', 'call'],
	swap: ['deposit', 'fails'],
	call: ['deposit', 'fails'],
	fails: ['swap', 'batch_fails'],
	batch: ['batch_pull', 'batch_fails'],
	batch_pull: ['batch', 'approve'],
	batch_fails: ['batch', 'fails'],
	order: ['order_many', 'permit'],
	order_many: ['order', 'permit'],
	safe_send: ['safe_revoke', 'send'],
	safe_revoke: ['safe_send', 'approve'],
	safe_control: ['safe_code', 'safe_send'],
	safe_code: ['safe_control', 'eip7702'],
	delegate: ['eip7702', 'approve'],
	eip7702: ['delegate', 'safe_code'],
	sign_in: ['permit', 'send']
};

/** The request's own shape first, then its two nearest. */
export const goldFor = (shape: PlainShape): PlainGold[] =>
	[shape, ...NEAR[shape]].flatMap((s) => PLAIN_GOLD.filter((g) => g.shape === s));
