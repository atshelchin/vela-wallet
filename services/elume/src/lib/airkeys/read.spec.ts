/** Reading an AirKeys `evm-sign` request strictly (read.ts): both payloads, and every invalid kind. */
import { describe, expect, it } from 'vitest';
import {
	airKeysFragment,
	airKeysInFragment,
	checksummed,
	isAirKeysBytes,
	isAirKeysText,
	MAX_AIRKEYS_BYTES,
	readAirKeys,
	type Invalid
} from './read.ts';
import { bytesOf, FROM, HELLO, MAIL, request, SAFE_ETH, SAFE_USDC } from './fixtures.ts';
import { isSignThisBytes } from '#lib/signthis/read.ts';

const read = (r: unknown) =>
	readAirKeys(typeof r === 'string' ? new TextEncoder().encode(r) : bytesOf(r));

describe('a valid request', () => {
	it('typed data: a Safe transaction, its digest and digits, the Safe and the chain', () => {
		const r = read(request({ typedData: SAFE_USDC.typedData }));
		expect(r.stopped).toBe(null);
		expect(r.kind).toBe('typed');
		expect(r.digest).toBe(SAFE_USDC.digest);
		expect(r.digits).toBe(SAFE_USDC.digest.slice(2, 10));
		expect(r.digits).toMatch(/^[0-9a-f]{8}$/);
		expect(r.from).toEqual(FROM);
		expect(r.id).toBe('c0ffee01');
		expect(r.primaryType).toBe('SafeTx');
		expect(r.domain).toEqual({
			name: null,
			chainId: '8453',
			verifyingContract: '0x9eb5f8fa3fc0bd2b3c9c8be79e5e0fb3e74e8881'
		});
		expect(r.network).toBe('Base');
		expect(r.safeTx).toEqual({
			safe: '0x9eb5f8fa3fc0bd2b3c9c8be79e5e0fb3e74e8881',
			chainId: '8453',
			to: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',
			value: '0',
			operation: 0,
			nonce: '12',
			dataBytes: 68
		});
	});

	it('typed data that is not a SafeTx: no Safe facts', () => {
		const r = read(request({ typedData: MAIL.typedData }));
		expect(r.digest).toBe(MAIL.digest);
		expect(r.digits).toBe('be609aee');
		expect(r.safeTx).toBe(null);
		expect(r.domain?.name).toBe('Ether Mail');
		expect(r.network).toBe('Ethereum');
	});

	it('a primary type named SafeTx with other fields is not taken for a Safe transaction', () => {
		const types = {
			...SAFE_ETH.typedData.types,
			SafeTx: SAFE_ETH.typedData.types.SafeTx.slice(0, 9)
		};
		const { nonce: _n, ...message } = SAFE_ETH.typedData.message;
		void _n;
		const r = read(request({ typedData: { ...SAFE_ETH.typedData, types, message } }));
		expect(r.stopped).toBe(null);
		expect(r.safeTx).toBe(null);
	});

	it('a message: its digest, and its text when printable', () => {
		const r = read(request({ message: HELLO.message }));
		expect(r.kind).toBe('message');
		expect(r.digest).toBe(HELLO.digest);
		expect(r.digits).toBe('6daa1d15');
		expect(r.messageText).toBe('Hello from AirKeys');
		const bin = read(request({ message: '0x00ff1901' }));
		expect(bin.stopped).toBe(null);
		expect(bin.messageText).toBe(null);
	});

	it('the key order and spacing of the JSON do not matter', () => {
		const text = JSON.stringify(request({ typedData: SAFE_ETH.typedData }), null, 3);
		expect(read(text).digest).toBe(SAFE_ETH.digest);
	});
});

describe('an invalid request: said, with its reason', () => {
	const t = { typedData: SAFE_ETH.typedData };
	const cases: [string, unknown, Invalid, string | null][] = [
		['another version', request(t, { airkeys: 2 }), 'version', '2'],
		['another type', request(t, { type: 'sign' }), 'type', 'sign'],
		['an unknown field', request(t, { network: 'evm' }), 'unknown_field', 'network'],
		['no id', request(t, { id: undefined }), 'missing_field', 'id'],
		['no from', request(t, { from: undefined }), 'missing_field', 'from'],
		['a bad id', request(t, { id: 'has space' }), 'bad_id', null],
		['an id too long', request(t, { id: 'a'.repeat(65) }), 'bad_id', null],
		['from not an object', request(t, { from: FROM.address }), 'bad_from', null],
		[
			'from with an extra field',
			request(t, { from: { ...FROM, path: 'm/0' } }),
			'unknown_field',
			'from.path'
		],
		[
			'from without index',
			request(t, { from: { address: FROM.address } }),
			'missing_field',
			'from.index'
		],
		['from without address', request(t, { from: { index: 0 } }), 'missing_field', 'from.address'],
		['a negative index', request(t, { from: { ...FROM, index: -1 } }), 'bad_index', null],
		['an index too large', request(t, { from: { ...FROM, index: 2 ** 31 } }), 'bad_index', null],
		['an index as a string', request(t, { from: { ...FROM, index: '0' } }), 'bad_index', null],
		['a short address', request(t, { from: { ...FROM, address: '0x1234' } }), 'bad_address', null],
		[
			'an address without its checksum',
			request(t, { from: { ...FROM, address: FROM.address.toLowerCase() } }),
			'bad_checksum',
			FROM.address.toLowerCase()
		],
		['both payloads', request(t, { message: HELLO.message }), 'both_payloads', null],
		['no payload', request({ message: HELLO.message }, { message: undefined }), 'no_payload', null],
		['an uppercase message', request({ message: '0xABCD' }), 'bad_message', null],
		['a message without 0x', request({ message: 'abcd' }), 'bad_message', null],
		['a message of odd length', request({ message: '0xabc' }), 'bad_message', null],
		[
			'a message that is not a string',
			request({ message: '' }, { message: 12 }),
			'bad_message',
			null
		],
		[
			'typed data with an extra struct key',
			request({
				typedData: { ...SAFE_ETH.typedData, message: { ...SAFE_ETH.typedData.message, x: 1 } }
			}),
			'bad_typed_data',
			'struct_keys (SafeTx.x)'
		],
		[
			'typed data with a number JSON cannot hold',
			request({
				typedData: {
					...SAFE_ETH.typedData,
					message: { ...SAFE_ETH.typedData.message, nonce: 2 ** 53 }
				}
			}),
			'bad_number',
			'9007199254740992'
		],
		['a message of no bytes', request({ message: '0x' }), 'bad_message', null],
		['a field set to null', request(t, { id: null }), 'null_field', 'id'],
		['typed data not an object', request({ typedData: '{}' }), 'bad_typed_data', 'bad_typed_data']
	];
	for (const [name, r, reason, detail] of cases)
		it(name, () => {
			const got = read(r);
			expect(got.stopped).toEqual({ reason, detail });
			expect(got.digest).toBe(null);
			expect(got.digits).toBe(null);
		});

	it('over 1 MiB', () => {
		const big = request({ message: `0x${'00'.repeat(MAX_AIRKEYS_BYTES / 2)}` });
		expect(isAirKeysBytes(bytesOf(big))).toBe(true);
		expect(read(big).stopped?.reason).toBe('too_large');
	});

	it('what JSON.parse takes but the phone’s reader refuses', () => {
		const text = JSON.stringify(request({ typedData: SAFE_ETH.typedData }));
		const nonce = '"nonce":7';
		expect(text).toContain(nonce);
		const as = (t: string) => read(t).stopped;
		expect(as(text.replace(nonce, '"nonce":7,"nonce":8'))).toEqual({
			reason: 'member_twice',
			detail: 'nonce'
		});
		expect(as(text.replace(nonce, '"nonce":7e0'))).toEqual({ reason: 'bad_number', detail: '7e0' });
		expect(as(text.replace(nonce, '"nonce":7.0'))).toEqual({ reason: 'bad_number', detail: '7.0' });
		expect(as(text.replace('"operation":0', '"operation":-0'))).toEqual({
			reason: 'bad_number',
			detail: '-0'
		});
		expect(as(text.replace('"data":"0x"', '"data":"0x","x":"\\ud800"'))?.reason).toBe(
			'lone_surrogate'
		);
		// A key written with an escape is the same key.
		expect(as(text.replace(nonce, '"nonce":7,"\\u006eonce":8'))?.reason).toBe('member_twice');
	});

	it('never throws, whatever the bytes', () => {
		for (const text of ['', 'null', '[]', '{"airkeys":1,"type":"evm-sign"}', 'ÿ', '{"a":'])
			expect(() => read(text)).not.toThrow();
		expect(read('{"airkeys":1,"type":"evm-sign"}').stopped?.reason).toBe('missing_field');
	});
});

describe('recognised by content', () => {
	it('an object with an airkeys member and a string type', () => {
		expect(isAirKeysText(JSON.stringify(request({ message: '0x' })))).toBe(true);
		expect(isAirKeysText('{"airkeys":7,"type":"accounts"}')).toBe(true);
		expect(isAirKeysText('{"method":"personal_sign","params":["0x00","0x00"]}')).toBe(false);
		expect(isAirKeysText('{"request":{"method":"personal_sign"}}')).toBe(false);
		expect(isAirKeysText('{"airkeys":1}')).toBe(false);
		expect(isAirKeysText('not json')).toBe(false);
	});

	it('a SignThis request is not an AirKeys one, nor the other way round', () => {
		const ak = bytesOf(request({ typedData: SAFE_ETH.typedData }));
		expect(isSignThisBytes(ak)).toBe(false);
		const st = bytesOf({ v: 1, method: 'get', params: { challenge: {}, expect: '0x' } });
		expect(isAirKeysBytes(st)).toBe(false);
	});

	it('a link fragment carries the exact bytes', () => {
		const bytes = bytesOf(request({ typedData: SAFE_ETH.typedData }));
		const back = airKeysInFragment(`#${airKeysFragment(bytes)}`);
		expect(back && Buffer.from(back).equals(Buffer.from(bytes))).toBe(true);
		// Elume's own `#r=` (a `{request}` wrapper) is not one.
		const own = Buffer.from('{"request":{"method":"personal_sign","params":[]}}').toString(
			'base64url'
		);
		expect(airKeysInFragment(`#r=${own}`)).toBe(null);
	});
});

describe('EIP-55', () => {
	it('gives the checksummed form', () => {
		expect(checksummed(FROM.address.toLowerCase())).toBe(FROM.address);
		expect(checksummed('0x5afe3855358e112b5647b952709e6165e1c1eeee')).toBe(
			'0x5aFE3855358E112B5647B952709E6165e1c1eEEe'
		);
	});
});
