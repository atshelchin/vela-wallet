/**
 * Spec 111 B18 through the web's door: where each signature goes, answered
 * by the wasm this build ships (`signingRoute`, `ceremonyRoute`) — the web
 * confirms only in SignThis; the extension honours the account's choice; an
 * endpoint signs only for an rpId its host is under; and a record from before
 * (venue: the retired trusted page) reads as SignThis.
 */
import '#lib/i18n/wasm-init.server.ts';
import { describe, expect, it } from 'vitest';
import {
	ceremonyRoute,
	signingPlan,
	signingRoute,
	signThisAccountAfterFlow,
	signThisEndpointAdd,
	signThisEndpointDefault,
	venueAllowed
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
	it('every getvela.app account, whatever it stored, and every kind of signature', () => {
		for (const venue of [IN_VELA, PAGE, { type: 'signthis', channel: 'web' }]) {
			for (const method of ['', 'eth_sendTransaction', 'personal_sign', 'eth_signTypedData_v4']) {
				expect(
					signingRoute(account('getvela.app', venue), method, 'web', 'getvela.app', null),
					`${JSON.stringify(venue)} ${method}`
				).toEqual({ type: 'signthis', channel: 'web', endpoint: OFFICIAL });
			}
		}
		// Nothing signs a bare digest.
		expect(
			signingRoute(account('getvela.app', IN_VELA), 'eth_sign', 'web', 'getvela.app', null)
		).toBe(null);
		expect(venueAllowed('getvela.app', { type: 'in_vela' }, 'web')).toBe(false);
	});

	it('a custom-domain account: an endpoint its domain is under, else refused with why', () => {
		const raw = endpoints('https://sign.example.com');
		expect(signingRoute(account('example.com', OWN_PAGE), '', 'web', 'getvela.app', raw)).toEqual({
			type: 'signthis',
			channel: 'web',
			endpoint: 'https://sign.example.com'
		});
		expect(signingRoute(account('other.org', OWN_PAGE), '', 'web', 'getvela.app', raw)).toEqual({
			type: 'blocked',
			block: { type: 'no_sign_this', domain: 'other.org' }
		});
	});

	it('the default endpoint when it can sign for the account, else the first that can', () => {
		const raw = signThisEndpointDefault(
			endpoints('https://a.example.com', 'https://b.example.com'),
			'https://b.example.com'
		);
		expect(signingRoute(account('example.com', IN_VELA), '', 'web', 'getvela.app', raw)).toEqual({
			type: 'signthis',
			channel: 'web',
			endpoint: 'https://b.example.com'
		});
		expect(signingRoute(account('getvela.app', IN_VELA), '', 'web', 'getvela.app', raw)).toEqual({
			type: 'signthis',
			channel: 'web',
			endpoint: OFFICIAL
		});
	});
});

describe('the extension honours the account’s choice', () => {
	it('its own confirm names the account’s domain; SignThis as on the web', () => {
		expect(
			signingRoute(account('getvela.app', IN_VELA), '', 'extension', 'getvela.app', null)
		).toEqual({ type: 'in_vela', rp_id: 'getvela.app' });
		expect(
			signingRoute(account('example.com', IN_VELA), '', 'extension', 'getvela.app', null)
		).toEqual({ type: 'in_vela', rp_id: 'example.com' });
		expect(
			signingRoute(
				account('getvela.app', { type: 'signthis', channel: 'web' }),
				'',
				'extension',
				'getvela.app',
				null
			)
		).toEqual({ type: 'signthis', channel: 'web', endpoint: OFFICIAL });
		expect(venueAllowed('example.com', { type: 'in_vela' }, 'extension')).toBe(true);
	});

	it('its ceremonies under the person’s own domain run in the extension', () => {
		expect(ceremonyRoute('extension', 'getvela.app', null, 'example.com', 'web')).toEqual({
			type: 'in_vela',
			rp_id: 'example.com'
		});
		expect(ceremonyRoute('extension', 'getvela.app', null, null, 'web')).toEqual({
			type: 'signthis',
			channel: 'web',
			endpoint: OFFICIAL
		});
		// The web never takes an own domain.
		expect(ceremonyRoute('web', 'getvela.app', null, 'example.com', 'web')).toEqual({
			type: 'signthis',
			channel: 'web',
			endpoint: OFFICIAL
		});
		expect(ceremonyRoute('web', 'localhost', null, null, 'web')).toEqual({ type: 'in_vela' });
	});
});

describe('a record from before B18 (spec 111 B18 migration)', () => {
	it('a trusted-page venue reads as SignThis; in Vela stays as stored', () => {
		expect(signingPlan(account('getvela.app', PAGE))?.venue).toEqual({
			type: 'signthis',
			channel: 'web'
		});
		expect(signingPlan(account('sign.example.com', OWN_PAGE))?.venue).toEqual({
			type: 'signthis',
			channel: 'web'
		});
		expect(signingPlan(account('getvela.app', IN_VELA))?.venue).toEqual(IN_VELA);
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
