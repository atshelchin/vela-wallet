// The client sign-in message (siwe.ts): one text per sign-in, read strictly.
import { describe, expect, it } from 'vitest';
import { SiweError, clientResources, formatSiwe, parseSiwe, siweHash } from './siwe.ts';
import { validatorCallData, ERC6492_VALIDATOR } from './signature-check.ts';
import { checksummed } from '#lib/airkeys/typed-data.ts';

const VALUES = {
	domain: 'elume.dev',
	address: checksummed('0x5afe5afe5afe5afe5afe5afe5afe5afe5afe0001'),
	app: 'Vela Wallet',
	uri: 'https://elume.dev',
	chainId: 5042002,
	nonce: '0123456789abcdef0123456789abcdef',
	issuedAt: '2026-11-30T12:00:00.000Z',
	expirationTime: null,
	notBefore: null,
	requestId: null,
	resources: clientResources('AAECAwQFBgcICQoLDA0ODw', 'Vela 钱包 · iPhone')
};

const text = formatSiwe(VALUES);
const rule = (t: string) => {
	try {
		parseSiwe(t);
	} catch (error) {
		if (error instanceof SiweError) return error.rule;
		throw error;
	}
	return null;
};

describe('the sign-in message', () => {
	it('is EIP-4361 text, read back to its values', () => {
		expect(text).toBe(
			[
				'elume.dev wants you to sign in with your Ethereum account:',
				VALUES.address,
				'',
				'Let this Vela Wallet use your Elume account.',
				'',
				'URI: https://elume.dev',
				'Version: 1',
				'Chain ID: 5042002',
				'Nonce: 0123456789abcdef0123456789abcdef',
				'Issued At: 2026-11-30T12:00:00.000Z',
				'Resources:',
				'- urn:elume:installation:AAECAwQFBgcICQoLDA0ODw',
				'- urn:elume:label:Vela%20%E9%92%B1%E5%8C%85%20%C2%B7%20iPhone'
			].join('\n')
		);
		expect(parseSiwe(text)).toMatchObject({
			...VALUES,
			statement: 'Let this Vela Wallet use your Elume account.'
		});
	});
	it('takes the optional lines in their order', () => {
		const m = formatSiwe({
			...VALUES,
			expirationTime: '2026-11-30T12:10:00Z',
			notBefore: '2026-11-30T12:00:00Z',
			requestId: 'abc'
		});
		expect(parseSiwe(m)).toMatchObject({
			expirationTime: '2026-11-30T12:10:00Z',
			requestId: 'abc'
		});
	});
	it('refuses anything else, naming the rule', () => {
		expect(rule(`${text}\n`)).toBe('resources');
		expect(rule(text.replace(/\n/g, '\r\n'))).toBe('format');
		expect(rule(`https://${text}`)).toBe('domain');
		expect(rule(text.replace(VALUES.address, VALUES.address.toLowerCase()))).toBe('checksum');
		expect(rule(text.replace('Let this Vela Wallet use', 'Allow'))).toBe('statement');
		expect(rule(text.replace('Version: 1', 'Version: 2'))).toBe('version');
		expect(rule(text.replace('Chain ID: 5042002', 'Chain ID: 05042002'))).toBe('chain_id');
		expect(rule(text.replace('Nonce: 0123', 'Nonce: 0-23'))).toBe('nonce');
		expect(rule(text.replace('2026-11-30T12:00:00.000Z', '2026-11-30 12:00'))).toBe('issued_at');
		expect(rule(text.replace('\nResources:', '\nChain: 1\nResources:'))).toBe('resources');
		expect(rule(text.replace('- urn:elume:label:', '- not a uri '))).toBe('resources');
	});
	it('is signed as a personal message (EIP-191)', () => {
		// Foundry: cast hash-message $'a\nb', cast hash-message Hello
		expect(siweHash('a\nb')).toBe(
			'0x2501af0621ba54325054a679e48c5b16d507d2b4d4dca5fa49b77c8e25e5c237'
		);
		expect(siweHash('Hello')).toBe(
			'0xaa744ba2ca576ec62ca0045eca00ad3917fdf7ffa34fbbae50828a5a69c1580e'
		);
	});
});

describe('the ERC-6492 validator call', () => {
	it('is the validator’s code, then abi.encode(address, bytes32, bytes)', () => {
		const data = validatorCallData(`0x${'ab'.repeat(20)}`, `0x${'cd'.repeat(32)}`, '0x0102');
		expect(data.startsWith(ERC6492_VALIDATOR)).toBe(true);
		const args = data.slice(ERC6492_VALIDATOR.length);
		expect(args).toBe(
			`${'0'.repeat(24)}${'ab'.repeat(20)}` +
				'cd'.repeat(32) +
				`${'0'.repeat(62)}60` +
				`${'0'.repeat(63)}2` +
				`0102${'0'.repeat(60)}`
		);
	});
});
