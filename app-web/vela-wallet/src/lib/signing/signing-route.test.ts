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
import {
	ceremonyRouteWebFlow,
	multisigApprovalRoute,
	signingRoute,
	signThisAccountAfterFlow,
	type SignThisChannel
} from '#lib/core/kernels.ts';

interface Vectors {
	accounts: Record<string, unknown>;
	cases: { account: string; method: string; route: unknown }[];
	ceremony_flow: {
		page: string | null;
		rp_id: string;
		recovery: string | null;
		any_rp: boolean;
		channel: SignThisChannel;
		route: unknown;
	}[];
	after_flow: { account: string; channel: SignThisChannel; venue: unknown }[];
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

describe('a flow the person took to the extension (spec 110 D16, B48)', () => {
	it('routes its ceremonies as the core does', () => {
		expect(VECTORS.ceremony_flow.length).toBeGreaterThanOrEqual(15);
		for (const c of VECTORS.ceremony_flow) {
			expect(
				ceremonyRouteWebFlow(c.page, c.rp_id, c.recovery, c.any_rp, c.channel),
				JSON.stringify(c)
			).toEqual(c.route);
		}
	});

	it('saves its account with the venue the core gives', () => {
		expect(VECTORS.after_flow.length).toBeGreaterThanOrEqual(10);
		for (const c of VECTORS.after_flow) {
			const saved = signThisAccountAfterFlow(
				VECTORS.accounts[c.account] as { signing_venue: unknown },
				c.channel
			);
			expect(saved?.signing_venue, JSON.stringify(c)).toEqual(c.venue);
		}
	});
});
