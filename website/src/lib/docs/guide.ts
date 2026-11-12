// The integration guide as this deployment serves it: the production URLs in the source are replaced with this
// deployment's site and API, so that a sandbox or local site teaches agents its own addresses.
import raw from './integration.md?raw';
import { API, SITE, SANDBOX, LOCAL, LOCAL_ANVIL } from '../config';

const testnetNote = `> **Sandbox — Arc Testnet (5042002).** Payments use test USDC (free from
> https://faucet.circle.com). Sandbox sessions, memberships and credits must never grant production access or
> balances. For real payments on Arc Mainnet (5042), use https://sub3.dev/llms.txt.

`;

const localNote = LOCAL_ANVIL
	? `> **Local development — Anvil (31337).** This guide uses your local API and mock USDC.
> Start the stack with \`cd website && npm run dev -- --anvil\`. Local purchases never grant Arc access or balances.

`
	: `> **Local development — Arc Testnet (5042002), local contract.** This guide uses your local API and a contract
> separate from the sandbox. Start the stack with \`cd website && npm run dev\`; test USDC: https://faucet.circle.com.

`;

/** Replace production URLs, hosts and chain IDs; insert the environment note before the first rule. */
export function localize(
	source: string,
	{ api, site, chainId, note }: { api: string; site: string; chainId: number; note: string }
): string {
	const text = source
		.replaceAll('https://api.sub3.dev', api)
		.replaceAll('https://sub3.dev', site)
		.replaceAll('`sub3.dev`', '`' + new URL(site).host + '`')
		.replaceAll('"chainId": 5042,', `"chainId": ${chainId},`);
	// The note goes in after the replacements: it points at production on purpose.
	return note ? text.replace(/\n---\n/, `\n${note}---\n`) : text;
}

export const guide: string = localize(raw, {
	api: API,
	site: SITE,
	chainId: LOCAL_ANVIL ? 31337 : SANDBOX || LOCAL ? 5042002 : 5042,
	note: SANDBOX ? testnetNote : LOCAL ? localNote : ''
});
