import { expect, test } from 'vitest';
import type { AbiParameter } from 'viem';
import abi from '../../../interfaces/abi/Sub3Checkout.v2.json' with { type: 'json' };
import { STRUCT_FIELDS, USED_FUNCTIONS } from './contract';
import { CONTRACT_ERRORS } from './errors';

type Entry = { type: string; name?: string; inputs?: AbiParameter[]; outputs?: AbiParameter[] };
const entries = abi as Entry[];

function typeOf(p: AbiParameter): string {
	if (p.type.startsWith('tuple') && 'components' in p) {
		return `(${p.components.map(typeOf).join(',')})${p.type.slice('tuple'.length)}`;
	}
	return p.type;
}

const fn = (name: string) => entries.find((e) => e.type === 'function' && e.name === name);

test('every function the website calls exists in the v2 ABI with the expected parameters', () => {
	for (const [name, params] of Object.entries(USED_FUNCTIONS)) {
		const found = fn(name);
		expect(found, name).toBeDefined();
		expect((found!.inputs ?? []).map(typeOf).join(','), name).toBe(params);
	}
});

test('the struct fields the website reads and writes match the v2 ABI', () => {
	for (const [name, fields] of Object.entries(STRUCT_FIELDS)) {
		const found = fn(name)!;
		const struct =
			name === 'setItem'
				? found.inputs![1]
				: (found.outputs!.find((o) => o.type === 'tuple') ?? found.outputs![0]);
		expect('components' in struct && struct.components.map((c) => c.name), name).toEqual(fields);
	}
});

test('every custom error of the v2 ABI has a friendly message, and no message names a missing error', () => {
	const errors = entries.filter((e) => e.type === 'error').map((e) => e.name!);
	const deployOnly = new Set(['SafeERC20FailedOperation']);
	for (const name of errors)
		if (!deployOnly.has(name)) expect(CONTRACT_ERRORS, name).toHaveProperty(name);
	for (const name of Object.keys(CONTRACT_ERRORS))
		if (!name.startsWith('ERC20')) expect(errors, name).toContain(name);
});
