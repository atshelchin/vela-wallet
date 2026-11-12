// The integration guide as this deployment serves it: the production URLs in the source are replaced with this
// deployment's site and API, so that a testnet site teaches agents the testnet's addresses.
import raw from './integration.md?raw';
import { API, SITE, SANDBOX, LOCAL } from '../config';

const testnetNote = `> **Sandbox — Arc Testnet (5042002).** Payments use test USDC (free from
> https://faucet.circle.com). Test subscriptions and credits must never grant production access or balances.
> Use the production guide at https://sub3.dev/llms.txt for real payments on Arc Mainnet (5042).

`;

const localNote = `> **Local development — Anvil (31337).** This guide uses your local API and mock USDC.
> Start the stack with \`cd website && npm run dev\`. Local purchases never grant Arc access or balances.

`;

const localized = raw
	.replaceAll('https://api.sub3.dev', API)
	.replaceAll('https://sub3.dev', SITE)
	.replaceAll('`sub3.dev`', '`' + new URL(SITE).host + '`');

// Localize concrete API examples while keeping the production/sandbox isolation rules explicit.
const examples = SANDBOX
	? localized
			.replaceAll('chain=eip155:5042&', 'chain=eip155:5042002&')
			.replaceAll('"eip155:5042":', '"eip155:5042002":')
	: LOCAL
		? localized
				.replaceAll('chain=eip155:5042&', 'chain=eip155:31337&')
				.replaceAll('"eip155:5042":', '"eip155:31337":')
		: localized;

// The note goes in after the replacements: it points at production on purpose.
export const guide: string = SANDBOX
	? examples.replace(/\n---\n/, `\n${testnetNote}---\n`)
	: LOCAL
		? examples.replace(/\n---\n/, `\n${localNote}---\n`)
		: examples;
