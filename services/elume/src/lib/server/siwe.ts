/**
 * The sign-in message of a client credential (docs/api.md "Client credentials"): an EIP-4361
 * message, read strictly. One text per sign-in: every line in the order EIP-4361 gives them, no
 * line Elume does not expect, no scheme before the domain, no blank line but the two the format
 * has, `\n` between lines and nothing after the last. What each value must be (this deployment's
 * domain and URI, the chain sub3 bills on, a nonce Elume issued) is checked by the caller
 * (clients.ts); this reads the text and says which rule it breaks.
 *
 * Pure; no network, no storage.
 */
import { checksummed, personalDigest } from '#lib/airkeys/typed-data.ts';

/** The statement every client's message carries: `{app}` is the client's own name, a claim. */
export const STATEMENT = /^Let this (.+) use your Elume account\.$/;
/** An app's name in the statement: letters, digits, spaces and `.-_'&+`, 1–40 characters. */
export const APP_NAME = /^[\p{L}\p{N}][\p{L}\p{N} .\-_'&+]{0,39}$/u;

/** The two resources, in this order: the installation, then the label (its UTF-8, percent-encoded). */
export const INSTALLATION_RESOURCE = 'urn:elume:installation:';
export const LABEL_RESOURCE = 'urn:elume:label:';

/** Which rule a message breaks (`rule` in the 400). */
export type SiweRule =
	| 'format'
	| 'domain'
	| 'address'
	| 'checksum'
	| 'statement'
	| 'uri'
	| 'version'
	| 'chain_id'
	| 'nonce'
	| 'issued_at'
	| 'expiration_time'
	| 'not_before'
	| 'request_id'
	| 'resources';

export class SiweError extends Error {
	readonly rule: SiweRule;
	constructor(rule: SiweRule, message: string) {
		super(message);
		this.name = 'SiweError';
		this.rule = rule;
	}
}

export interface Siwe {
	domain: string;
	/** As written: EIP-55 checksummed. */
	address: string;
	statement: string;
	/** The app named in the statement. */
	app: string;
	uri: string;
	version: '1';
	chainId: number;
	nonce: string;
	issuedAt: string;
	expirationTime: string | null;
	notBefore: string | null;
	requestId: string | null;
	resources: string[];
}

/** RFC 3339 date-time (EIP-4361 `issued-at`, `expiration-time`, `not-before`). */
const DATE_TIME =
	/^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])T(?:[01]\d|2[0-3]):[0-5]\d:(?:[0-5]\d|60)(?:\.\d{1,9})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
/** EIP-4361 `nonce`: at least 8 alphanumeric characters (Elume's are 32 hex digits). */
const NONCE = /^[A-Za-z0-9]{8,128}$/;
/** A host, optionally with its port (EIP-4361 `domain` is an RFC 3986 authority without userinfo). */
const DOMAIN =
	/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*(?::\d{1,5})?$/;
/** EIP-4361 `request-id`: pchar*; kept simple and strict here. */
const REQUEST_ID = /^[A-Za-z0-9._~!$&'()*+,;=:@%-]{1,128}$/;
/** A resource: an RFC 3986 URI, here printable ASCII with a scheme and no space. */
const URI = /^[a-z][a-z0-9+.-]*:[\x21-\x7e]+$/;

export function isDateTime(text: string): boolean {
	return DATE_TIME.test(text) && Number.isFinite(Date.parse(text));
}

/** Reads a message as EIP-4361 writes it. Throws SiweError naming the first rule broken. */
export function parseSiwe(text: string): Siwe {
	const lines = text.split('\n');
	let i = 0;
	const next = () => lines[i++];
	const fail = (rule: SiweRule, message: string): never => {
		throw new SiweError(rule, message);
	};
	if (text.includes('\r')) fail('format', 'Lines are separated by \\n alone');

	const header = /^(.+) wants you to sign in with your Ethereum account:$/.exec(next() ?? '');
	if (!header)
		fail('format', 'The first line is "<domain> wants you to sign in with your Ethereum account:"');
	const domain = header![1];
	if (domain.includes('://')) fail('domain', 'The domain is written without a scheme');
	if (!DOMAIN.test(domain)) fail('domain', 'The domain is not a host name');

	const address = next() ?? '';
	if (!/^0x[0-9a-fA-F]{40}$/.test(address)) fail('address', 'The second line is the address');
	if (checksummed(address) !== address) fail('checksum', 'The address is not EIP-55 checksummed');

	if (next() !== '') fail('format', 'A blank line follows the address');
	const statement = next() ?? '';
	const app = STATEMENT.exec(statement)?.[1];
	if (app === undefined)
		fail('statement', 'The statement is "Let this <app> use your Elume account."');
	if (!APP_NAME.test(app!))
		fail(
			'statement',
			"The app's name is 1–40 letters, digits, spaces and . - _ ' & +, starting with a letter or digit"
		);
	if (next() !== '') fail('format', 'A blank line follows the statement');

	const field = (name: string, rule: SiweRule): string => {
		const line = next();
		const prefix = `${name}: `;
		if (line === undefined || !line.startsWith(prefix))
			fail(rule, `Expected the line "${name}: …"`);
		return line!.slice(prefix.length);
	};
	const optional = (name: string): string | null => {
		const line = lines[i];
		if (line === undefined || !line.startsWith(`${name}: `)) return null;
		i++;
		return line.slice(name.length + 2);
	};

	const uri = field('URI', 'uri');
	const version = field('Version', 'version');
	if (version !== '1') fail('version', 'Version is 1');
	const chain = field('Chain ID', 'chain_id');
	if (!/^[1-9]\d{0,15}$/.test(chain) || !Number.isSafeInteger(Number(chain)))
		fail('chain_id', 'The chain ID is a decimal integer');
	const nonce = field('Nonce', 'nonce');
	if (!NONCE.test(nonce)) fail('nonce', 'The nonce is 8 or more letters and digits');
	const issuedAt = field('Issued At', 'issued_at');
	if (!isDateTime(issuedAt)) fail('issued_at', 'Issued At is an RFC 3339 date-time');
	const expirationTime = optional('Expiration Time');
	if (expirationTime !== null && !isDateTime(expirationTime))
		fail('expiration_time', 'Expiration Time is an RFC 3339 date-time');
	const notBefore = optional('Not Before');
	if (notBefore !== null && !isDateTime(notBefore))
		fail('not_before', 'Not Before is an RFC 3339 date-time');
	const requestId = optional('Request ID');
	if (requestId !== null && !REQUEST_ID.test(requestId))
		fail('request_id', 'The request ID is a URI path segment');

	if (lines[i] !== 'Resources:') fail('resources', 'The message ends with its resources');
	i++;
	const resources: string[] = [];
	while (i < lines.length) {
		const line = lines[i++];
		if (!line.startsWith('- ')) fail('resources', 'Each resource is a line "- <URI>"');
		const resource = line.slice(2);
		if (!URI.test(resource)) fail('resources', 'A resource is a URI');
		resources.push(resource);
	}
	if (resources.length === 0) fail('resources', 'The message names its resources');

	return {
		domain,
		address,
		statement,
		app: app!,
		uri,
		version: '1',
		chainId: Number(chain),
		nonce,
		issuedAt,
		expirationTime,
		notBefore,
		requestId,
		resources
	};
}

/** The message text for these values, exactly as parseSiwe reads it (clients and tests build it). */
export function formatSiwe(m: Omit<Siwe, 'statement' | 'version'> & { version?: '1' }): string {
	const lines = [
		`${m.domain} wants you to sign in with your Ethereum account:`,
		m.address,
		'',
		`Let this ${m.app} use your Elume account.`,
		'',
		`URI: ${m.uri}`,
		`Version: ${m.version ?? '1'}`,
		`Chain ID: ${m.chainId}`,
		`Nonce: ${m.nonce}`,
		`Issued At: ${m.issuedAt}`,
		...(m.expirationTime ? [`Expiration Time: ${m.expirationTime}`] : []),
		...(m.notBefore ? [`Not Before: ${m.notBefore}`] : []),
		...(m.requestId ? [`Request ID: ${m.requestId}`] : []),
		'Resources:',
		...m.resources.map((r) => `- ${r}`)
	];
	return lines.join('\n');
}

/** The resources of a client's message, in their order. */
export function clientResources(installation: string, label: string): string[] {
	return [
		`${INSTALLATION_RESOURCE}${installation}`,
		`${LABEL_RESOURCE}${encodeURIComponent(label)}`
	];
}

/** The EIP-191 (personal_sign) hash of the message's UTF-8 bytes: what the account signs. */
export function siweHash(text: string): string {
	return personalDigest(new TextEncoder().encode(text));
}
