// The integration guide as this deployment serves it: the production URLs in the source are replaced with this
// deployment's site and API, so that a testnet site teaches agents the testnet's addresses.
import raw from './integration.md?raw';
import { API, SITE } from '../config';
const PRODUCTION = SITE === 'https://sub3.dev';

const testnetNote = `> **Testnet.** This guide is served by a test deployment of sub3: payments use test stablecoins (free from
> https://faucet.circle.com). Use the production guide at https://sub3.dev/llms.txt for real payments.

`;

const localized = raw
	.replaceAll('https://api.sub3.dev', API)
	.replaceAll('https://sub3.dev', SITE)
	.replaceAll('`sub3.dev`', '`' + new URL(SITE).host + '`');

// The note goes in after the replacements: it points at production on purpose.
export const guide: string = PRODUCTION ? localized : localized.replace(/\n---\n/, `\n${testnetNote}---\n`);
