/**
 * Spec 102 R7 through the web's door: the shared vectors
 * (`rust/crates/vela-core/tests/vectors/signing-route/routes.json`, also
 * read by vela-core's own test) answered by the wasm this build ships
 * (`signingRoute`).
 */
import '#lib/i18n/wasm-init.server.ts';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { multisigApprovalRoute, signingRoute } from '#lib/core/kernels.ts';

interface Vectors {
	accounts: Record<string, unknown>;
	cases: { account: string; method: string; route: unknown }[];
}

const VECTORS = JSON.parse(
	readFileSync(
		fileURLToPath(
			new URL(
				'../../../../../rust/crates/vela-core/tests/vectors/signing-route/routes.json',
				import.meta.url
			)
		),
		'utf8'
	)
) as Vectors;

describe('where each signature goes (R7)', () => {
	it('answers every shared vector as the core does', () => {
		expect(VECTORS.cases.length).toBeGreaterThanOrEqual(50);
		for (const c of VECTORS.cases) {
			expect(signingRoute(VECTORS.accounts[c.account], c.method), JSON.stringify(c)).toEqual(
				c.route
			);
		}
	});

	it('a member’s approval follows the same rule', () => {
		const account = VECTORS.accounts.in_vela;
		expect(signingRoute(account, 'personal_sign')).toEqual({ type: 'in_vela' });
		expect(multisigApprovalRoute(account)).toEqual({ type: 'in_vela' });
	});
});
