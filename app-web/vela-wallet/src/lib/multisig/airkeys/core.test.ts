/**
 * Spec 110 I4 on the web: the core's AirKeys exchange (wasm, for real)
 * through the web's wrappers — the accounts code, the request and its
 * digits, the answer taken or dropped with its reason, the accounts kept on
 * this device, the code read back through the RGBA path the camera uses, and
 * the hand-off between "Approve with AirKeys" and the machine's
 * `outside_sign` request. AirKeys' own §10 vectors (copied unchanged into the
 * core's tests) are the phone.
 */
import '#lib/i18n/wasm-init.server.ts';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
	airkeysConstants,
	ask,
	judge,
	keep,
	keptAccounts,
	keptFor,
	readAccounts,
	receiver,
	senderFor,
	type AirKeysPending,
	type LumenReading
} from './core';
import { airkeysSigning } from './signing.svelte';

const vectors = JSON.parse(
	readFileSync(
		new URL(
			'../../../../../../rust/crates/vela-core/tests/vectors/airkeys/evm-sign-vectors.json',
			import.meta.url
		),
		'utf8'
	)
) as { valid: { name: string; request: string; reply: string; digest: string; digits: string }[] };
const vector = (name: string) => vectors.valid.find((v) => v.name === name)!;

const OWNER = { index: 0, address: '0xF23521DE6e2B111B384c1308b3c59Acc7Bf5e158' };
const enc = (s: string) => new TextEncoder().encode(s);

class MemoryStorage implements Storage {
	#map = new Map<string, string>();
	get length() {
		return this.#map.size;
	}
	clear() {
		this.#map.clear();
	}
	getItem(k: string) {
		return this.#map.get(k) ?? null;
	}
	key(i: number) {
		return [...this.#map.keys()][i] ?? null;
	}
	removeItem(k: string) {
		this.#map.delete(k);
	}
	setItem(k: string, v: string) {
		this.#map.set(k, String(v));
	}
}

/** The vector's Safe transaction, as the multisig machines write a SafeTx. */
function safeTxOf(name: string) {
	const td = JSON.parse(vector(name).request).typedData;
	const q = (v: unknown) => String(v);
	const m = td.message;
	return {
		chainId: Number(td.domain.chainId),
		safe: td.domain.verifyingContract as string,
		tx: {
			to: m.to,
			value: q(m.value),
			data: m.data,
			operation: m.operation,
			safeTxGas: q(m.safeTxGas),
			baseGas: q(m.baseGas),
			gasPrice: q(m.gasPrice),
			gasToken: m.gasToken,
			refundReceiver: m.refundReceiver,
			nonce: q(m.nonce)
		}
	};
}

function pendingOf(name: string): AirKeysPending {
	const { chainId, safe, tx } = safeTxOf(name);
	const made = ask(OWNER, chainId, safe, tx);
	if (!('ok' in made)) throw new Error(JSON.stringify(made));
	return { ...made.ok, id: name };
}

beforeEach(() => {
	Object.defineProperty(globalThis, 'localStorage', {
		value: new MemoryStorage(),
		configurable: true
	});
});

describe('the AirKeys exchange through the web wrappers', () => {
	it('reads an accounts code: its EVM accounts only, strictly', () => {
		const code = JSON.stringify({
			airkeys: 1,
			type: 'accounts',
			accounts: [
				{ network: 'bitcoin', index: 0, address: 'bc1qvuapkt7kdu4vnrfttvzmszuj8cfdnedsch0hy3' },
				{ network: 'evm', index: 0, address: OWNER.address }
			]
		});
		expect(readAccounts(enc(code))).toEqual({ ok: [OWNER] });
		expect(readAccounts(enc(code.replace(OWNER.address, OWNER.address.toLowerCase())))).toEqual({
			error: 'not_accounts'
		});
		expect(readAccounts(enc(vector('safeTokenTransfer').reply))).toEqual({
			error: 'not_accounts'
		});
	});

	it("makes a request whose digest and digits are AirKeys' vectors'", () => {
		const { chainId, safe, tx } = safeTxOf('safeTokenTransfer');
		const made = ask(OWNER, chainId, safe, tx);
		expect('ok' in made).toBe(true);
		const p = (made as { ok: AirKeysPending }).ok;
		expect(p.safeTxHash).toBe(vector('safeTokenTransfer').digest);
		expect(p.digits).toBe('795ac3d2');
		expect(p.id).toMatch(/^[0-9a-f]{32}$/);
		expect(JSON.parse(p.request).from).toEqual(OWNER);
		// a new id at every press
		const again = ask(OWNER, chainId, safe, tx) as { ok: AirKeysPending };
		expect(again.ok.id).not.toBe(p.id);
		expect(ask({ index: 0, address: OWNER.address.toLowerCase() }, chainId, safe, tx)).toEqual({
			error: { kind: 'account' }
		});
	});

	it('takes the phone’s answer and drops anything else with its reason', () => {
		const p = pendingOf('safeTokenTransfer');
		expect(judge(p, enc(vector('safeTokenTransfer').reply))).toEqual({
			kind: 'approved',
			approval: {
				owner: OWNER.address,
				signature: JSON.parse(vector('safeTokenTransfer').reply).signature
			}
		});
		expect(judge(p, enc('not json'))).toEqual({ kind: 'dropped', why: 'not_an_answer' });
		expect(judge(p, enc(vector('safeMultiSend').reply))).toEqual({
			kind: 'dropped',
			why: 'other_request'
		});
		const wrong = JSON.parse(vector('safeMultiSend').reply);
		wrong.id = 'safeTokenTransfer';
		expect(judge(p, enc(JSON.stringify(wrong)))).toEqual({ kind: 'dropped', why: 'no_match' });
	});

	it('keeps the accounts a code named, by address', () => {
		expect(keptFor(OWNER.address)).toBeNull();
		keep([OWNER, { index: 3, address: '0x8617E340B3D01FA5F11F306F4090FD50E238070D' }]);
		expect(keptFor(OWNER.address.toLowerCase())).toEqual(OWNER);
		expect(keptAccounts()).toHaveLength(2);
		expect(localStorage.getItem(airkeysConstants().keptKey)).toContain(OWNER.address);
	});

	it('shows the request as a code the camera path reads back exactly', () => {
		const p = pendingOf('safeLongData');
		const sender = senderFor(p, 'fast');
		const rx = receiver();
		try {
			for (let n = 0; n < 40; n++) {
				const f = sender.frame(1170, 1900, 3, 0.055, 60)!;
				expect(f.fps).toBe(20);
				// drawn two pixels a cell, as a camera that sees only the code
				const k = 2;
				const [w, h] = [f.width * k, f.height * k];
				const cells = f.rgba;
				const rgba = new Uint8Array(w * h * 4);
				for (let y = 0; y < h; y++)
					for (let x = 0; x < w; x++) {
						const at = (((y / k) | 0) * f.width + ((x / k) | 0)) * 4;
						rgba.set(cells.subarray(at, at + 4), (y * w + x) * 4);
					}
				f.free();
				const reading = JSON.parse(rx.readRgba(rgba, w, h, n * 50)) as LumenReading;
				if (reading.file) {
					expect(reading.file).toBe(airkeysConstants().requestFile);
					expect(new TextDecoder().decode(rx.takeFile()!)).toBe(p.request);
					return;
				}
			}
			throw new Error('the code was not read back');
		} finally {
			sender.free();
			rx.free();
		}
	});
});

describe('"Approve with AirKeys" and the machine’s request', () => {
	const request = (over: Record<string, unknown> = {}) => ({
		chainId: 1,
		safe: '0x4F2083f5fBede34C2714aFfb3105539775f7FE64',
		tx: safeTxOf('safeTokenTransfer').tx,
		safeTxHash: vector('safeTokenTransfer').digest,
		owners: [OWNER.address],
		send: null,
		...over
	});
	afterEach(() => airkeysSigning.request?.settle({ kind: 'cancelled' }));

	it('answers only the request its press was for, and only for that member', async () => {
		keep([OWNER]);
		// no press: the outside wallet's sheet answers it, as before
		expect(airkeysSigning.claim(request())).toBeNull();
		airkeysSigning.expect(1, vector('safeTokenTransfer').digest.toUpperCase(), OWNER.address);
		// another proposal, a transaction to send: not this press's
		expect(airkeysSigning.claim(request({ safeTxHash: '0x' + '00'.repeat(32) }))).toBeNull();
		expect(airkeysSigning.claim(request({ send: { to: '0x00' } }))).toBeNull();
		const asked = airkeysSigning.claim(request());
		expect(asked).not.toBeNull();
		expect(airkeysSigning.request?.account).toEqual(OWNER);
		airkeysSigning.request!.settle({
			kind: 'approved',
			approval: { owner: OWNER.address, signature: '0x' }
		});
		expect(await asked).toEqual({
			kind: 'approved',
			approval: { owner: OWNER.address, signature: '0x' }
		});
		expect(airkeysSigning.request).toBeNull();
		// once claimed, the press is spent
		expect(airkeysSigning.claim(request())).toBeNull();
	});

	it('asks nobody when the machine does not name that member', async () => {
		keep([OWNER]);
		airkeysSigning.expect(1, vector('safeTokenTransfer').digest, OWNER.address);
		const asked = airkeysSigning.claim(request({ owners: ['0x' + '11'.repeat(20)] }));
		expect(await asked).toEqual({ kind: 'cancelled' });
		expect(airkeysSigning.request).toBeNull();
	});

	it('offers nothing for a member this device never learned', () => {
		expect(airkeysSigning.accountOf(OWNER.address)).toBeNull();
		airkeysSigning.learn([OWNER]);
		expect(airkeysSigning.accountOf(OWNER.address)).toEqual(OWNER);
	});
});
