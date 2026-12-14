// The integration guide as this deployment serves it. Production and the sandbox serve integration.md exactly as
// written: one llms.txt that names both networks and takes agents from the sandbox to production. Only local
// development replaces the production URLs with the local site and API, so that it works offline.
import raw from './integration.md?raw';
import { API, SITE, ENVIRONMENT, LOCAL_ANVIL } from '../config';

const localNote = LOCAL_ANVIL
	? `> **Local development — Anvil (31337).** This copy of the guide is served by your local stack: the production
> URLs below are your local site and API, with mock USDC. Use \`SUB3_ENVIRONMENT=local\` where the guide says
> \`sandbox\`. Start the stack with \`cd website && npm run dev -- --anvil\`. Local purchases never grant Arc access
> or balances.

`
	: `> **Local development — Arc Testnet (5042002), local contract.** This copy of the guide is served by your local
> stack: the production URLs below are your local site and API, on a contract separate from the sandbox. Use
> \`SUB3_ENVIRONMENT=local\` where the guide says \`sandbox\`. Start the stack with \`cd website && npm run dev\`;
> test USDC: https://faucet.circle.com.

`;

/** Replace production URLs, hosts and chain IDs; insert the environment note before the first rule. Production's
 *  API paths (/v1/…, the JWKS) go to the local API, its other URLs to the local site; the sandbox's URLs
 *  (https://sub3.dev/sandbox…) stay, because they name the sandbox on purpose. */
export function localize(
	source: string,
	{ api, site, chainId, note }: { api: string; site: string; chainId: number; note: string }
): string {
	const text = source
		.replace(/https:\/\/sub3\.dev(?=\/v1\/|\/\.well-known\/jwks\.json)/g, api)
		.replace(/https:\/\/sub3\.dev(?!\/sandbox)/g, site)
		.replaceAll('`sub3.dev`', '`' + new URL(site).host + '`')
		.replaceAll('"chainId": 5042,', `"chainId": ${chainId},`);
	// The note goes in after the replacements: it points at production on purpose.
	return note ? text.replace(/\n---\n/, `\n${note}---\n`) : text;
}

/** The guide for one environment: the source itself on production and the sandbox, localized for local. */
export function serveGuide(
	source: string,
	environment: string,
	local: { api: string; site: string; chainId: number; note: string }
): string {
	return environment === 'local' ? localize(source, local) : source;
}

export const guide: string = serveGuide(raw, ENVIRONMENT, {
	api: API,
	site: SITE,
	chainId: LOCAL_ANVIL ? 31337 : 5042002,
	note: localNote
});
