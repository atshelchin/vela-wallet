/**
 * The digest the AirKeys phone signs, computed with the vendored SignThis core (typed-data.ts):
 * EIP-712's own "Mail" example, Safe transactions cross-checked with Safe's own hash formula
 * written out here (Safe.sol `getTransactionHash`, by hand), and digests pinned from an
 * independent implementation (fixtures.ts).
 */
import { describe, expect, it } from 'vitest';
import { keccak256 } from '#lib/vendor/signthis/core/keccak256.ts';
import { RecipeError } from '#lib/vendor/signthis/core/errors.ts';
import { HELLO, MAIL, SAFE_ETH, SAFE_THRESHOLD, SAFE_USDC } from './fixtures.ts';
import { personalDigest, SAFE_TX_TYPE, typedDataDigest } from './typed-data.ts';

const hex = (b: Uint8Array) => `0x${Buffer.from(b).toString('hex')}`;
const bytes = (h: string) => new Uint8Array(Buffer.from(h.slice(2), 'hex'));
const word = (n: bigint) => n.toString(16).padStart(64, '0');
const addressWord = (a: string) => a.slice(2).toLowerCase().padStart(64, '0');

/** Safe.sol (v1.3.0+) constants, as the contract writes them. */
const DOMAIN_SEPARATOR_TYPEHASH =
	'0x47e79534a245952e8b16893a336b85a3d9ea9fa8c573f3d803afb92a79469218';
const SAFE_TX_TYPEHASH = '0xbb8310d486368db6bd6f849402fdd73ad53d316b5a4b2644ad6efe0f941286d8';

/** Safe's getTransactionHash, written out: keccak256(0x19 0x01 ‖ domainSeparator ‖ safeTxStructHash). */
function safeTxHash(chainId: bigint, safe: string, m: Record<string, string | number>): string {
	const n = (v: string | number) => BigInt(v);
	const domainSeparator = keccak256(
		bytes(`0x${DOMAIN_SEPARATOR_TYPEHASH.slice(2)}${word(chainId)}${addressWord(safe)}`)
	);
	const struct = keccak256(
		bytes(
			'0x' +
				SAFE_TX_TYPEHASH.slice(2) +
				addressWord(m.to as string) +
				word(n(m.value)) +
				hex(keccak256(bytes(m.data as string))).slice(2) +
				word(n(m.operation)) +
				word(n(m.safeTxGas)) +
				word(n(m.baseGas)) +
				word(n(m.gasPrice)) +
				addressWord(m.gasToken as string) +
				addressWord(m.refundReceiver as string) +
				word(n(m.nonce))
		)
	);
	return hex(keccak256(new Uint8Array([0x19, 0x01, ...domainSeparator, ...struct])));
}

const reason = (f: () => unknown) => {
	try {
		f();
	} catch (e) {
		if (e instanceof RecipeError) return e.reason;
		throw e;
	}
	return null;
};

describe('the EIP-712 digest (eth_signTypedData_v4)', () => {
	it('EIP-712’s Mail example gives the specification’s digest', () => {
		expect(typedDataDigest(MAIL.typedData).digest).toBe(
			'0xbe609aee343fb3c4b28e1df9e632fca64fcfaede20f02e86244efddf30957bd2'
		);
		// The specification's intermediate values, too.
		const d = typedDataDigest(MAIL.typedData);
		expect(d.domainSeparator).toBe(
			'0xf2cee375fa42b42143804025fc449deafd50cc031ca257e0b194a650a912090f'
		);
		expect(d.messageHash).toBe(
			'0xc52c0ee5d84264471806290a3f2c4cecfc5490626bf912d01f240d7a274b371e'
		);
	});

	it('the Safe constants are the keccak of their type strings', () => {
		expect(
			hex(
				keccak256(
					new TextEncoder().encode('EIP712Domain(uint256 chainId,address verifyingContract)')
				)
			)
		).toBe(DOMAIN_SEPARATOR_TYPEHASH);
		expect(hex(keccak256(new TextEncoder().encode(SAFE_TX_TYPE)))).toBe(SAFE_TX_TYPEHASH);
	});

	for (const [name, c] of [
		['1 ETH on Ethereum', SAFE_ETH],
		['25 USDC on Base', SAFE_USDC],
		['the engine’s changeThreshold fixture', SAFE_THRESHOLD]
	] as const) {
		it(`a SafeTx (${name}): Safe’s own formula, and an independent implementation`, () => {
			const td = c.typedData;
			const got = typedDataDigest(td).digest;
			expect(got).toBe(
				safeTxHash(
					BigInt(td.domain.chainId),
					td.domain.verifyingContract,
					td.message as Record<string, string | number>
				)
			);
			expect(got).toBe(c.digest);
		});
	}

	it('reads integers as the phone does: JSON integer, decimal string or 0x hex', () => {
		const m = SAFE_ETH.typedData.message;
		const as = (over: object) =>
			typedDataDigest({ ...SAFE_ETH.typedData, message: { ...m, ...over } }).digest;
		expect(as({ value: '0xde0b6b3a7640000', nonce: '7' })).toBe(SAFE_ETH.digest);
		expect(as({ nonce: '0x7', operation: '0' })).toBe(SAFE_ETH.digest);
		// Addresses in lower case, or with their checksum.
		expect(as({ to: m.to.toLowerCase() })).toBe(SAFE_ETH.digest);
	});

	it('refuses what the phone refuses', () => {
		const td = SAFE_ETH.typedData;
		const m = td.message;
		const types = td.types;
		const cases: [unknown, string][] = [
			[{ ...td, extra: 1 }, 'unknown_field'],
			[{ ...td, message: { ...m, value: 2 ** 60 } }, 'bad_number'],
			[{ ...td, message: { ...m, value: '1.5' } }, 'bad_number'],
			[{ ...td, message: { ...m, value: '07' } }, 'bad_number'],
			[{ ...td, message: { ...m, value: '+7' } }, 'bad_number'],
			[{ ...td, message: { ...m, value: '0x' } }, 'bad_number'],
			[{ ...td, message: { ...m, value: `0x${'0'.repeat(65)}` } }, 'bad_number'],
			[{ ...td, message: { ...m, value: '-1' } }, 'bad_decimal'],
			[{ ...td, message: { ...m, data: '0xabc' } }, 'bad_hex'],
			[{ ...td, message: { ...m, to: '0x1234' } }, 'bad_address'],
			[{ ...td, message: { ...m, to: m.to.toUpperCase().replace('0X', '0x') } }, 'bad_checksum'],
			[{ ...td, message: { ...m, operation: 256 } }, 'out_of_range'],
			[{ ...td, message: { ...m, operation: true } }, 'type_mismatch'],
			[{ ...td, message: { ...m, extra: 1 } }, 'struct_keys'],
			[{ ...td, domain: { ...td.domain, name: 'x' } }, 'struct_keys'],
			[
				{ ...td, types: { ...types, EIP712Domain: [...types.EIP712Domain].reverse() } },
				'bad_domain_field'
			],
			[
				{ ...td, types: { ...types, EIP712Domain: [{ name: 'chainId', type: 'uint64' }] } },
				'bad_domain_type'
			],
			[
				{ ...td, types: { ...types, EIP712Domain: [{ name: 'foo', type: 'uint256' }] } },
				'bad_domain_field'
			],
			[{ ...td, types: { SafeTx: types.SafeTx } }, 'missing_field'],
			[{ ...td, types: { ...types, Unused: [{ name: 'x', type: 'uint256' }] } }, 'unused_type'],
			[{ ...td, types: { ...types, uint7: [{ name: 'x', type: 'uint256' }] } }, 'bad_struct_name'],
			[{ ...td, primaryType: 'EIP712Domain' }, 'primary_domain'],
			[{ ...td, primaryType: 'Nope' }, 'unknown_primary_type'],
			[{ ...td, message: { ...m, gasToken: { op: 'keccak256', data: '0x' } } }, 'bad_address']
		];
		for (const [input, want] of cases)
			expect(
				reason(() => typedDataDigest(input)),
				want
			).toBe(want);
	});

	it('refuses a type that contains itself, and one nested more than 16 deep', () => {
		const node = {
			types: {
				EIP712Domain: [],
				Node: [
					{ name: 'v', type: 'uint256' },
					{ name: 'kids', type: 'Node[]' }
				]
			},
			primaryType: 'Node',
			domain: {},
			message: { v: 1, kids: [] }
		};
		expect(reason(() => typedDataDigest(node))).toBe('recursive_type');
		const deep = (dims: number) => ({
			types: { EIP712Domain: [], Deep: [{ name: 'x', type: `uint8${'[]'.repeat(dims)}` }] },
			primaryType: 'Deep',
			domain: {},
			message: { x: [] }
		});
		// The struct counts one, each dimension one: 15 dimensions are 16 deep.
		expect(typedDataDigest(deep(15)).digest).toMatch(/^0x[0-9a-f]{64}$/);
		expect(reason(() => typedDataDigest(deep(16)))).toBe('too_deep');
	});
});

describe('the EIP-191 digest (personal_sign)', () => {
	it('gives what eth_account and cast hash-message give', () => {
		expect(personalDigest(bytes(HELLO.message))).toBe(HELLO.digest);
		expect(personalDigest(new Uint8Array())).toBe(
			'0x5f35dce98ba4fba25530a026ed80b2cecdaa31091ba4958b99b52ea1d068adad'
		);
	});
});
