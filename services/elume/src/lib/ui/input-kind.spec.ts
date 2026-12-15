import { describe, expect, it } from 'vitest';
import { inputKind, personalSign, textHex } from './input-kind.ts';

const ADDR = '0x3925697F7E76F0FA35CDb4CE31f7DCd1cA910173';

describe('inputKind (D3): what was pasted, when it is not a request', () => {
	it('a bare address, with or without 0x', () => {
		expect(inputKind(ADDR)).toEqual({ kind: 'address', address: ADDR });
		expect(inputKind(` ${ADDR.slice(2)}\n`)).toEqual({ kind: 'address', address: ADDR });
	});
	it('64 hex digits without 0x: shaped like a private key, never sent', () => {
		const hex = '4c0883a69102937d6231471b5dbb6204fe5129617082792ae468d01a3f362318';
		expect(inputKind(hex)).toEqual({ kind: 'key', hex });
	});
	it('a transaction hash with 0x, call data, JSON and links stay the core’s', () => {
		expect(inputKind(`0x${'ab'.repeat(32)}`)).toBeNull();
		expect(inputKind(`0x095ea7b3${'00'.repeat(64)}`)).toBeNull();
		expect(inputKind('{"method":"eth_sendTransaction"}')).toBeNull();
		expect(inputKind('https://etherscan.io/tx/0x1234')).toBeNull();
		expect(inputKind('   ')).toBeNull();
	});
	it('odd-length hex is cut short', () => {
		expect(inputKind('0x4c0883a69102937d62314')).toEqual({ kind: 'oddHex', digits: 21 });
	});
	it('a Sign-In with Ethereum message is read as personal_sign by the account it names', () => {
		const msg = `app.example.com wants you to sign in with your Ethereum account:\n${ADDR}\n\nSign in.\n\nURI: https://app.example.com\nVersion: 1\nChain ID: 1\nNonce: 1\nIssued At: 2026-11-16T10:00:00Z`;
		const k = inputKind(msg);
		expect(k?.kind).toBe('signIn');
		const req = JSON.parse((k as { request: string }).request);
		expect(req.method).toBe('personal_sign');
		expect(req.params[1]).toBe(ADDR);
		expect(req.params[0]).toBe(textHex(msg));
	});
	it('other text is offered as a message, with the addresses it names', () => {
		const k = inputKind(
			`Welcome to OpenSea!\n\nWallet address:\n${ADDR.toLowerCase()}\n\nNonce:\n8c1e`
		);
		expect(k).toEqual({ kind: 'text', text: expect.any(String), names: [ADDR.toLowerCase()] });
		expect(inputKind('钱包让我签名领空投，这个安全吗？')).toMatchObject({
			kind: 'text',
			names: []
		});
	});
	it('text as UTF-8 hex, as wallets pass it', () => {
		expect(textHex('hi')).toBe('0x6869');
		expect(textHex('é')).toBe('0xc3a9');
		expect(JSON.parse(personalSign('hi', ADDR)).params).toEqual(['0x6869', ADDR]);
	});
});
