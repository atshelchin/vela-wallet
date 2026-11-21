/**
 * Simple mode's glossary: a term is dotted-underlined where it appears in
 * Simple mode, and a tap opens two lines about it right there. `forms` are
 * the ways it is written in the text (longest first, matched whole-word,
 * case-insensitively); `say` describes what it is and what it lets happen,
 * never a judgement or advice.
 */
import type { Glossary } from './types.ts';

export const glossaryEn: Glossary = {
	allowance: {
		forms: ['allowance', 'allowing', 'approval'],
		say: 'Lets another address move a token of yours without asking you again. It lasts until it is used up, expires or you take it back.'
	},
	unlimited: {
		forms: ['any amount', 'no limit'],
		say: 'The allowance has no cap: whatever you hold of that token, now or later, can be moved.'
	},
	permit2: {
		forms: ['Permit2'],
		say: 'A contract Uniswap publishes to manage allowances in one place. Apps ask you to approve it once, then let others move tokens through it with a signature.'
	},
	signature: {
		forms: ['signature', 'signing'],
		say: 'Your key confirming a piece of content. A signature need not go on chain itself, but whoever holds it may use it to do what it says.'
	},
	contract: {
		forms: ['contract'],
		say: 'A program on the chain. What it does is decided by its code; its name is only what it calls itself.'
	},
	proxy: {
		forms: ['proxy'],
		say: 'A contract that runs another piece of code for each call. Whoever manages it can swap that code, so it may behave differently later.'
	},
	hook: {
		forms: ['hook'],
		say: 'An extra call attached to a CoW order, run automatically before or after the trade. What it does depends on the contract it calls.'
	},
	simulation: {
		forms: ['simulation', 'simulated'],
		say: "The request run first on a copy of the chain's current state, to see what happens. The chain may have changed by the time it is sent."
	},
	order: {
		forms: ['order'],
		say: 'A signed offer to trade: what you give and the least you get back. Someone else can fill it until its deadline.'
	},
	settlement: {
		forms: ['settlement'],
		say: 'The contract that carries out an order: it takes what you give and pays what you get back.'
	},
	reactor: {
		forms: ['reactor'],
		say: 'The contract UniswapX fills orders through. It works out the transfers from the order and checks your signature.'
	},
	safe: {
		forms: ['Safe'],
		say: 'A multi-signature wallet: the assets sit in a contract, and a set number of its owners must agree before they move.'
	},
	smartAccount: {
		forms: ['smart account'],
		say: "An account controlled by contract code. How it carries out an operation depends on the account's own code."
	},
	entryPoint: {
		forms: ['EntryPoint'],
		say: 'The shared entry contract for smart accounts. Bundlers hand it user operations; it checks each one, then runs it.'
	},
	delegatecall: {
		forms: ['DELEGATECALL'],
		say: "A special call that runs another contract's code as the caller itself, with the caller's permissions and assets."
	},
	eip7702: {
		forms: ['EIP-7702'],
		say: "An upgrade that lets an ordinary account run a contract's code. Once set, that code can control what the account holds."
	},
	nonce: {
		forms: ['nonce'],
		say: 'A one-time number on each signature or transaction. A used number cannot be used again, so the same signature cannot be replayed.'
	},
	deadline: {
		forms: ['deadline', 'end date'],
		say: 'The last time a signature or order can be used. After it, the chain refuses it.'
	},
	minimum: {
		forms: ['least it accepts', 'minimum'],
		say: 'The smallest amount you accept from a swap. If the price moves, the swap still goes through as long as you get at least this.'
	},
	quote: {
		forms: ['quote', 'quoted'],
		say: "The app's estimate of what the swap returns, written into the request. It is not a promise."
	},
	gas: {
		forms: ['gas', 'fees'],
		say: "What the network charges to run a transaction, paid in ETH (or the chain's own coin)."
	},
	source: {
		forms: ['source code', 'sources'],
		say: "A contract's code as people write it. Only when it is published and matches the code on chain can you read what the contract does."
	},
	descriptor: {
		forms: ['descriptor'],
		say: "A file (ERC-7730) describing how a wallet should show a contract call. It is its author's account, not derived from the code."
	},
	explorer: {
		forms: ['block explorer', 'explorer'],
		say: 'A website showing addresses, transactions and contracts on chain (Etherscan, Blockscout). What it says is its own account.'
	},
	block: {
		forms: ['block'],
		say: 'A batch of transactions on the chain, one every few seconds. A simulation reads the state at one block.'
	}
};
