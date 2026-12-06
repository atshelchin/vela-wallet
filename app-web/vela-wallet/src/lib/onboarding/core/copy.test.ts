/**
 * The key-method rows' words are the core's (087 F01, F02): `methodCopy` is the
 * web's mirror of `vela_core::app::method_words` for a browser — which cannot
 * tell what unlocks the device it runs on — and this pins the mirror to the
 * real core, method by method, in both choosers.
 */
import '#lib/i18n/wasm-init.server.ts';
import { describe, expect, it } from 'vitest';
import { keyMethodWords, venueWords } from '../../../../../../rust/pkg-web/vela_core.js';
import type { KeyMethod } from '#lib/onboarding/generated/KeyMethod.ts';
import { methodCopy, type KeyChooser } from './copy';

/** Spec 102: three places, and no fourth. */
const METHODS: KeyMethod[] = ['platform', 'hybrid', 'security_key'];
const CHOOSERS: KeyChooser[] = ['create', 'sign_in'];

type Words = { title_key: string; line_key: string | null; line_name: string | null };

function core(method: KeyMethod, chooser: KeyChooser): Words {
	const json = keyMethodWords(method, chooser, 'other');
	if (json === undefined || json === null) throw new Error(`the core does not know ${method}`);
	return JSON.parse(json) as Words;
}

describe('methodCopy', () => {
	it('is the core’s words for a browser, in every chooser', () => {
		for (const method of METHODS) {
			for (const chooser of CHOOSERS) {
				const words = core(method, chooser);
				expect(words.line_name, `${method} ${chooser}`).toBeNull();
				expect(methodCopy(method, chooser)).toEqual({
					title: words.title_key,
					body: words.line_key
				});
			}
		}
	});

	/**
	 * Spec 102: the Trusted Signer is not a place a key lives — the core has
	 * no words for it as one, in either chooser. The apps' entry "Use a trusted
	 * signing page" is the core's `venue_words("signing_page")` (D6, renamed
	 * from "own page"); the web's choosers do not offer it (P2b-W3), so no
	 * copy of it lives here.
	 */
	it('knows no fourth method; the apps’ trusted-page entry is the core’s D6 words', () => {
		for (const chooser of CHOOSERS) {
			expect(keyMethodWords('trusted_signer', chooser, 'other') ?? null, chooser).toBeNull();
		}
		const entry = JSON.parse(venueWords('signing_page') ?? 'null') as Words | null;
		expect(entry).toMatchObject({
			title_key: 'onboarding.create.signingPageTitle',
			line_key: 'onboarding.create.signingPageBody'
		});
		// The old name still reads (an older shell), as the same words.
		expect(JSON.parse(venueWords('own_page') ?? 'null')).toEqual(entry);
	});

	it('the sign-in sheet’s phone row scans; only the create picker creates (F02)', () => {
		expect(methodCopy('hybrid', 'sign_in').body).toBe('onboarding.create.methodHybridSignInBody');
		expect(methodCopy('hybrid', 'create').body).toBe('onboarding.create.methodHybridBody');
	});

	it('names a product only where the shell can tell which (F01)', () => {
		expect(JSON.parse(keyMethodWords('platform', 'sign_in', 'face_id') ?? 'null')).toEqual({
			title_key: 'onboarding.create.methodPlatformTitle',
			line_key: null,
			line_name: 'Face ID'
		});
		expect(keyMethodWords('carrier_pigeon', 'create', 'other')).toBeUndefined();
	});
});

/**
 * Spec 094 S2: a passkey ceremony the extension could not run because the
 * person limited its site access is said in the corpus's plain words and
 * points at the one-click grant — never Chrome's raw `SecurityError` text.
 */
describe('a ceremony Chrome refused for limited site access', () => {
	it('reads as the plain sentence on both prompts', async () => {
		const { promptCopy } = await import('./copy');
		const { SITE_ACCESS_WITHHELD } = await import('./passkey');
		const t = (key: string) => key;
		expect(
			promptCopy({ type: 'create_failed', detail: SITE_ACCESS_WITHHELD, phone_link: false }, t)
				.message
		).toBe('onboarding.common.siteAccessBody');
		expect(
			promptCopy({ type: 'sign_in_failed', detail: SITE_ACCESS_WITHHELD, phone_link: false }, t)
				.message
		).toBe('onboarding.common.siteAccessBody');
		// Anything else still carries the platform's own words, for the report.
		expect(
			promptCopy({ type: 'create_failed', detail: 'boom', phone_link: false }, t).message
		).toBe('boom');
	});
});

/**
 * Issue #446 — a ceremony that ran over the phone link and failed is said as
 * the link's failure, never "set up Face ID here": the core sets `phone_link`.
 */
describe('a failed phone ceremony', () => {
	it('reads as the dropped link on both prompts', async () => {
		const { promptCopy } = await import('./copy');
		const t = (key: string) => key;
		expect(promptCopy({ type: 'create_failed', detail: 'x', phone_link: true }, t).message).toBe(
			'onboarding.common.phoneLinkFailed'
		);
		expect(promptCopy({ type: 'sign_in_failed', detail: 'x', phone_link: true }, t).message).toBe(
			'onboarding.common.phoneLinkFailed'
		);
	});
});

/**
 * Round 10 (real-device S3): the platform's raw English ("[50152] RP ID cannot
 * be validated", a `DOMException.message`) inside a translated sheet. The
 * core names the sentence (`words_key`) from the error's facts; the detail
 * stays for the report. Without the key, the old sheet.
 */
describe('a passkey failure the core named', () => {
	it("draws the core's sentence, never the platform's words", async () => {
		const { promptCopy } = await import('./copy');
		const t = (key: string, params?: Record<string, string | number>) =>
			params ? `${key}:${JSON.stringify(params)}` : key;
		const words_key = 'onboarding.common.passkeyError.appNotAssociated';
		expect(
			promptCopy(
				{
					type: 'create_failed',
					detail: '[50152] RP ID cannot be validated.',
					phone_link: false,
					words_key
				},
				t
			).message
		).toBe(words_key);
		expect(
			promptCopy(
				{
					type: 'sign_in_failed',
					detail: '[50152] RP ID cannot be validated.',
					phone_link: false,
					words_key
				},
				t
			).message
		).toBe(words_key);
		// The phone link's own words still come first.
		expect(
			promptCopy({ type: 'sign_in_failed', detail: 'x', phone_link: true, words_key }, t).message
		).toBe('onboarding.common.phoneLinkFailed');
		// No key: the old sheet.
		expect(
			promptCopy({ type: 'sign_in_failed', detail: 'boom', phone_link: false }, t).message
		).toBe('onboarding.login.alertSignInFailedBody:{"message":"boom"}');
	});

	/**
	 * r22-8: a failure whose sentence the core names (`words_key`) is said in
	 * those catalog words — never the core's developer detail, and never
	 * biometric advice for a failure no biometric had any part in.
	 */
	it('r22-8: a failure the core names a sentence for is said in catalog words, with no biometric advice', async () => {
		const { promptCopy } = await import('./copy');
		const t = (key: string, params?: Record<string, string | number>) =>
			params ? `${key}:${JSON.stringify(params)}` : key;
		// §39: the core names the sentence (`SignInFailed.words_key`).
		const said = promptCopy(
			{
				type: 'sign_in_failed',
				detail: 'NotAllowedError: timed out',
				phone_link: false,
				words_key: 'onboarding.common.passkeyError.timedOut'
			},
			t
		);
		expect(said.title).toBe('onboarding.login.alertSignInFailedTitle');
		expect(said.message).toBe('onboarding.common.passkeyError.timedOut');
		expect(said.message).not.toContain('NotAllowedError');
		expect(said.message).not.toContain('alertSignInFailedBody');
	});

	it('every sentence the core can name ships in the flow catalog', async () => {
		const { FLOW_KEYS, PASSKEY_ERROR_KEYS } = await import('#lib/i18n/messages.ts');
		for (const key of [...PASSKEY_ERROR_KEYS, 'onboarding.common.phoneLinkFailed']) {
			expect(FLOW_KEYS).toContain(key);
		}
	});
});

/**
 * Issue #450 — a security key this device could not use is about the key;
 * the core sets `security_key`. A passkey route keeps the biometrics sheet.
 */
describe('a security key that cannot run', () => {
	it('is said as the key, on both prompts', async () => {
		const { promptCopy } = await import('./copy');
		const t = (key: string) => key;
		for (const type of ['not_supported_create', 'not_supported_login'] as const) {
			const copy = promptCopy({ type, security_key: true }, t);
			expect(copy.title).toBe('onboarding.common.keyUnavailableTitle');
			expect(copy.message).toBe('onboarding.common.keyUnavailableBody');
		}
		expect(promptCopy({ type: 'not_supported_login', security_key: false }, t).message).toBe(
			'onboarding.login.alertNotSupportedBody'
		);
	});
});

/**
 * Spec 111 (address-first sign-in): no node answered the read of the wallet's
 * keys — a free retry that reads again (no new passkey) and Cancel — or the
 * chain and the passkey refused it, in the words the core names. Every word
 * comes from the serialized flow copy, so each key must be one the login page
 * is handed (`FLOW_KEYS`), or the sheet would print a dotted key.
 */
describe('address-first sign-in prompts', () => {
	it('a chain nobody answered offers Try again and Cancel', async () => {
		const { promptCopy } = await import('./copy');
		const { FLOW_KEYS } = await import('#lib/i18n/messages.ts');
		const t = (key: string) => key;
		const copy = promptCopy({ type: 'chain_unreachable' }, t);
		expect(copy).toEqual({
			title: 'onboarding.login.chainUnreachableTitle',
			message: 'onboarding.login.chainUnreachableBody',
			confirm: { confirmLabel: 'common.tryAgain', cancelLabel: 'common.cancel' }
		});
		for (const key of [copy.title, copy.message, ...Object.values(copy.confirm!)]) {
			expect(FLOW_KEYS as readonly string[], key).toContain(key);
		}
	});

	it('the legacy registry unanswered by key also offers the address instead (D6)', async () => {
		const { promptCopy } = await import('./copy');
		const { FLOW_KEYS } = await import('#lib/i18n/messages.ts');
		const t = (key: string) => key;
		const copy = promptCopy({ type: 'chain_unreachable', address_instead: true }, t);
		expect(copy.confirm).toEqual({
			confirmLabel: 'common.tryAgain',
			cancelLabel: 'common.cancel'
		});
		expect(copy.alternative).toBe('onboarding.login.enterAddressInstead');
		expect(FLOW_KEYS as readonly string[]).toContain(copy.alternative);
		expect(promptCopy({ type: 'chain_unreachable' }, t).alternative).toBeUndefined();
	});

	it('the wallet picker and the registry’s reading line are handed to the page (D6)', async () => {
		const { FLOW_KEYS } = await import('#lib/i18n/messages.ts');
		for (const key of [
			'onboarding.login.chooseWallet.title',
			'onboarding.login.chooseWallet.body',
			'onboarding.login.statusReadingSetup'
		]) {
			expect(FLOW_KEYS as readonly string[], key).toContain(key);
		}
	});

	it('a refusal is said in the core’s title and body, a notice with no confirm', async () => {
		const { promptCopy } = await import('./copy');
		const t = (key: string) => `«${key}»`;
		const copy = promptCopy(
			{
				type: 'sign_in_refused',
				refusal: 'not_one_of_keys',
				title_key: 'onboarding.login.refused.notOneOfKeysTitle',
				body_key: 'onboarding.login.refused.notOneOfKeysBody'
			},
			t
		);
		expect(copy).toEqual({
			title: '«onboarding.login.refused.notOneOfKeysTitle»',
			message: '«onboarding.login.refused.notOneOfKeysBody»'
		});
	});

	it('a foreign owner is named under the reason, so the person sees what holds the wallet', async () => {
		const { promptCopy } = await import('./copy');
		const t = (key: string) => key;
		const owner = '0x1111111111111111111111111111111111111111';
		const copy = promptCopy(
			{
				type: 'sign_in_refused',
				refusal: 'foreign_owner',
				title_key: 'onboarding.login.refused.foreignOwnerTitle',
				body_key: 'onboarding.login.refused.foreignOwnerBody',
				owner
			},
			t
		);
		expect(copy.message).toBe(`onboarding.login.refused.foreignOwnerBody\n${owner}`);
		expect(copy.confirm).toBeUndefined();
	});

	it('every refusal key the core can name ships in the flow catalog', async () => {
		const { FLOW_KEYS, SIGN_IN_REFUSED_KEYS } = await import('#lib/i18n/messages.ts');
		const { readFileSync } = await import('node:fs');
		const source = readFileSync('../../rust/crates/vela-core/src/app/mod.rs', 'utf8');
		const named = [...new Set(source.match(/onboarding\.login\.refused\.[A-Za-z]+/g) ?? [])];
		expect(named.length).toBeGreaterThan(0);
		expect([...named].sort()).toEqual([...SIGN_IN_REFUSED_KEYS].sort());
		for (const key of SIGN_IN_REFUSED_KEYS) expect(FLOW_KEYS as readonly string[]).toContain(key);
	});
});
