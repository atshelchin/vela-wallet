/**
 * How long the shell waits for one answer, by what the core is asking for.
 * A transport setting, not a decision: a late answer is a `Failed` the core
 * reads ("not answered"), never a value.
 *
 * Address profiles (an explorer's account of who created an address) only add
 * a card to a report that is otherwise complete, so they get a short wait: a
 * slow explorer must not hold up the report. Every read a profile makes does:
 * the explorer's address record and its pages, Sourcify's deployment record,
 * GoPlus's address security. A source fetch keeps the long wait.
 */
export const DEFAULT_TIMEOUT = 20_000;
const PROFILE_TIMEOUT = 5_000;
/** An explorer's address record and its pages (ERC-20 holdings, first transactions). */
const PROFILE = /\/api\/v2\/addresses\/0x[0-9a-fA-F]{40}(\/(tokens|transactions|counters))?$/;
/** GoPlus's address security, an enrichment of the same kind: the same short wait. */
const GOPLUS = /^https:\/\/api\.gopluslabs\.io\/api\/v1\/address_security\//;
/** Sourcify's deployment record of an address (a profile's creation), not a source fetch. */
const DEPLOYMENT =
	/^https:\/\/sourcify\.dev\/server\/v2\/contract\/\d+\/0x[0-9a-fA-F]{40}\?fields=deployment$/;

export const timeoutFor = (url: string): number =>
	PROFILE.test(url.split('?')[0]) || GOPLUS.test(url) || DEPLOYMENT.test(url)
		? PROFILE_TIMEOUT
		: DEFAULT_TIMEOUT;
