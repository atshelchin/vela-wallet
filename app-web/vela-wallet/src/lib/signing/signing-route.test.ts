/**
 * Spec 111 B18 through the web's door: where each signature goes, answered
 * by the wasm this build ships (`signingRoute`, `ceremonyRoute`) — the web
 * confirms only in SignThis (D15: there is no other shell); an endpoint signs
 * only for the rpId that is its host name (SIGNTHIS-PROTOCOL-002 §4.1); a
 * legacy getvela.app key only in the extension (spec 114 C4); and a record
 * from before (venue: the
 * retired trusted page, or the retired extension's own confirm) reads as
 * SignThis.
 */
import '#lib/i18n/wasm-init.server.ts';
import { describe, expect, it } from 'vitest';
import {
	ceremonyRoute,
	signingPlan,
	signingRoute,
	signThisAccountAfterFlow,
	signThisEndpointAdd,
	signThisEndpointDefault
} from '#lib/core/kernels.ts';

const OFFICIAL = 'https://signthis.getvela.app';

function account(domain: string, venue: unknown) {
	return {
		id: '5afa0001',
		name: 'Spending',
		address: '0x3333333333333333333333333333333333333333',
		public_key_hex: '04' + 'a1'.repeat(64),
		created_at_iso: '2026-10-31T00:00:00.000Z',
		keys: [
			{
				credential_id: '5afa0001',
				public_key_hex: '04' + 'a1'.repeat(64),
				name: 'Spending',
				transports: 'hybrid,internal'
			}
		],
		signing_domain: domain,
		signing_venue: venue,
		sign_in_key: { credential_id: '5afa0001', method: 'platform', transports: 'internal' }
	};
}

const IN_VELA = { type: 'in_vela' };
const PAGE = { type: 'page', url: 'https://sign.getvela.app/' };
const OWN_PAGE = { type: 'page', url: 'https://sign.example.com/' };

function endpoints(...origins: string[]): string {
	let raw: string | null = null;
	for (const origin of origins) {
		const added = signThisEndpointAdd(raw, origin);
		if (!('ok' in added)) throw new Error(added.error);
		raw = added.ok;
	}
	return raw ?? '';
}

describe('the web confirms only in SignThis', () => {
	it('every signthis.getvela.app account, whatever it stored, and every kind of signature', () => {
		for (const venue of [IN_VELA, PAGE, { type: 'signthis', channel: 'web' }]) {
			for (const method of ['', 'eth_sendTransaction', 'personal_sign', 'eth_signTypedData_v4']) {
				expect(
					signingRoute(account('signthis.getvela.app', venue), method, 'getvela.app', null),
					`${JSON.stringify(venue)} ${method}`
				).toEqual({ type: 'signthis', channel: 'web', endpoint: OFFICIAL });
			}
		}
		// Spec 114 C4: a legacy getvela.app account, whatever it stored: the
		// extension, never a web page.
		for (const venue of [IN_VELA, PAGE, { type: 'signthis', channel: 'web' }]) {
			expect(signingRoute(account('getvela.app', venue), '', 'getvela.app', null)).toEqual({
				type: 'signthis',
				channel: 'extension'
			});
		}
		// A new account asked for its founding legacy keys (a network not updated since a move).
		expect(
			signingRoute(account('signthis.getvela.app', IN_VELA), '', 'getvela.app', null, 'getvela.app')
		).toEqual({ type: 'signthis', channel: 'extension' });
		// Nothing signs a bare digest.
		expect(signingRoute(account('getvela.app', IN_VELA), 'eth_sign', 'getvela.app', null)).toBe(
			null
		);
	});

	it('a custom-domain account: an endpoint on its host name, else refused with why', () => {
		const raw = endpoints('https://sign.example.com');
		expect(signingRoute(account('sign.example.com', OWN_PAGE), '', 'getvela.app', raw)).toEqual({
			type: 'signthis',
			channel: 'web',
			endpoint: 'https://sign.example.com'
		});
		// SIGNTHIS-PROTOCOL-002 §4.1: not for a parent domain.
		expect(signingRoute(account('example.com', OWN_PAGE), '', 'getvela.app', raw)).toEqual({
			type: 'blocked',
			block: { type: 'no_sign_this', domain: 'example.com' }
		});
		expect(signingRoute(account('other.org', OWN_PAGE), '', 'getvela.app', raw)).toEqual({
			type: 'blocked',
			block: { type: 'no_sign_this', domain: 'other.org' }
		});
	});

	it('the default endpoint when it can sign for the account, else the first that can', () => {
		const raw = signThisEndpointDefault(
			endpoints('https://example.com', 'https://example.com:8443'),
			'https://example.com:8443'
		);
		expect(signingRoute(account('example.com', IN_VELA), '', 'getvela.app', raw)).toEqual({
			type: 'signthis',
			channel: 'web',
			endpoint: 'https://example.com:8443'
		});
		expect(signingRoute(account('signthis.getvela.app', IN_VELA), '', 'getvela.app', raw)).toEqual({
			type: 'signthis',
			channel: 'web',
			endpoint: OFFICIAL
		});
	});
});

describe('a key ceremony', () => {
	it('runs in SignThis for a new key, and in the wallet on a development host', () => {
		expect(ceremonyRoute('getvela.app', null, 'web')).toEqual({
			type: 'signthis',
			channel: 'web',
			endpoint: OFFICIAL
		});
		expect(ceremonyRoute('getvela.app', null, 'extension')).toEqual({
			type: 'signthis',
			channel: 'extension'
		});
		expect(ceremonyRoute('localhost', null, 'web')).toEqual({ type: 'in_vela' });
		// Spec 114 C4: a legacy key's sign-in runs in the extension only.
		expect(ceremonyRoute('getvela.app', null, 'web', 'getvela.app')).toEqual({
			type: 'signthis',
			channel: 'extension'
		});
	});
});

describe('a record from before B18 (spec 111 B18 migration)', () => {
	it('a trusted-page venue reads as SignThis; in Vela stays as stored', () => {
		expect(signingPlan(account('signthis.getvela.app', PAGE))?.venue).toEqual({
			type: 'signthis',
			channel: 'web'
		});
		// A legacy record reads as the extension (spec 114 C4).
		expect(signingPlan(account('getvela.app', PAGE))?.venue).toEqual({
			type: 'signthis',
			channel: 'extension'
		});
		expect(signingPlan(account('sign.example.com', OWN_PAGE))?.venue).toEqual({
			type: 'signthis',
			channel: 'web'
		});
		expect(signingPlan(account('signthis.getvela.app', IN_VELA))?.venue).toEqual(IN_VELA);
	});

	it('a flow taken to the SignThis extension saves its venue (getvela.app only)', () => {
		expect(
			signThisAccountAfterFlow(account('getvela.app', IN_VELA), 'extension')?.signing_venue
		).toEqual({ type: 'signthis', channel: 'extension' });
		expect(
			signThisAccountAfterFlow(account('example.com', IN_VELA), 'extension')?.signing_venue
		).toEqual(IN_VELA);
	});
});
