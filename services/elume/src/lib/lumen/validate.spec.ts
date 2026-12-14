import { describe, expect, it } from 'vitest';
import { displayName, MAX_REQUEST_BYTES, rawMember, readReceived } from './validate.ts';

const enc = (text: string) => new TextEncoder().encode(text);
const request = {
	method: 'eth_signTypedData_v4',
	params: ['0x1111111111111111111111111111111111111111', '{}']
};

describe('readReceived', () => {
	it('takes a signing request, keeping its exact text', () => {
		const text = JSON.stringify(request, null, 3);
		const r = readReceived(enc(text));
		expect(r).toEqual({ ok: true, value: { text, method: 'eth_signTypedData_v4' } });
	});

	it('takes the deep-link wrapper with its settings', () => {
		const r = readReceived(enc(JSON.stringify({ request, chain: 1, at: '0xabc' })));
		expect(r.ok).toBe(true);
		if (r.ok) {
			expect(r.value).toMatchObject({ method: 'eth_signTypedData_v4', chain: '1', at: '0xabc' });
			expect(JSON.parse(r.value.text)).toEqual(request);
		}
		const asText = readReceived(enc(JSON.stringify({ request: JSON.stringify(request) })));
		expect(asText.ok && asText.value.text).toBe(JSON.stringify(request));
	});

	it('refuses what is not a signing request, each with its reason', () => {
		const code = (bytes: Uint8Array) => {
			const r = readReceived(bytes);
			return r.ok ? 'ok' : r.problem.code;
		};
		expect(code(new Uint8Array())).toBe('empty');
		expect(code(enc('   \n'))).toBe('empty');
		expect(code(new Uint8Array([0xff, 0xfe, 0x00]))).toBe('not-text');
		expect(code(enc('{"method":"personal_sign","params":["0x00"]}\u0000'))).toBe('not-text');
		expect(code(enc('hello'))).toBe('not-json');
		expect(code(enc('[1,2]'))).toBe('not-request');
		expect(code(enc('{"params":[]}'))).toBe('not-request');
		expect(code(enc('{"method":"eth_getBalance","params":["0x0"]}'))).toBe('method');
		expect(code(enc('{"method":"personal_sign","params":[]}'))).toBe('params');
		expect(code(enc('{"method":"personal_sign"}'))).toBe('params');
		expect(code(enc('{"request":"not json"}'))).toBe('not-json');
		expect(code(enc('{"request":{"method":"eth_chainId","params":[]}}'))).toBe('method');
	});

	it('refuses more than 1 MiB without reading it', () => {
		const r = readReceived(new Uint8Array(MAX_REQUEST_BYTES + 1));
		expect(r).toEqual({ ok: false, problem: { code: 'too-large', bytes: MAX_REQUEST_BYTES + 1 } });
	});
});

describe('displayName', () => {
	it('is display text only: no controls, no direction overrides, bounded', () => {
		expect(displayName('../../etc/passwd')).toBe('../../etc/passwd');
		expect(displayName('a‮b\u0000c')).toBe('abc');
		expect(displayName('x'.repeat(200))).toHaveLength(80);
		expect(displayName(42)).toBe('');
	});
});

describe('the request passes through byte for byte', () => {
	it('never re-serialises: integers above 2^53 keep every digit', () => {
		const inner =
			'{"method":"eth_sendTransaction","params":[{"from":"0x1111111111111111111111111111111111111111","to":"0x2222222222222222222222222222222222222222","value":123456789012345678}]}';
		const direct = readReceived(enc(inner));
		expect(direct.ok && direct.value.text).toBe(inner);
		const wrapped = readReceived(enc(`{"chain": 12345678901234567890, "request": ${inner} }`));
		expect(wrapped.ok && wrapped.value.text).toBe(inner);
		expect(wrapped.ok && wrapped.value.chain).toBe('12345678901234567890');
	});

	it('a repeated key: the text passed on is the one that was checked', () => {
		const bad = '{"method":"eth_getBalance","params":["0x0"]}';
		const good = '{"method":"personal_sign","params":["0x00","0x1"]}';
		const r = readReceived(enc(`{"request": ${bad}, "request": ${good}}`));
		expect(r.ok && r.value.text).toBe(good);
	});

	it('finds members by their exact span', () => {
		expect(rawMember('{"a": [1, {"b": "}"}], "c" : 1.50e3 }', 'a')).toBe('[1, {"b": "}"}]');
		expect(rawMember('{"a": [1, {"b": "}"}], "c" : 1.50e3 }', 'c')).toBe('1.50e3');
		expect(rawMember('{"a": "x\\"y"}', 'a')).toBe('"x\\"y"');
		expect(rawMember('{}', 'a')).toBeNull();
		expect(rawMember('[1]', 'a')).toBeNull();
	});
});
