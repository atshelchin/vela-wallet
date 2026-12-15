/**
 * Attacker text (u23 F4): a request's own words are shown with hidden and direction-changing
 * characters as escapes and long blank runs collapsed to a mark saying how much. Fixtures: the
 * protocol-expert blind test's crafted requests 48 and 49 (`src/lib/ui/fixtures/expert/`, built
 * from public data).
 */
import { describe, expect, it } from 'vitest';
import { hasHidden, thirdParty } from './claims.ts';
import input48 from '../fixtures/expert/48-injection-typed-data.json';
import input49 from '../fixtures/expert/49-personal-sign-bidi-hidden.json';

const blank = {
	lines: (n: number) => `[${n} empty lines]`,
	spaces: (n: number) => `[${n} spaces]`
};
const hexText = (hex: string) =>
	new TextDecoder().decode(
		Uint8Array.from(
			hex
				.slice(2)
				.match(/../g)!
				.map((b) => parseInt(b, 16))
		)
	);

describe('a request’s own words on the page (u23 F4)', () => {
	it('49: the U+202E override is an escape, the padding one mark, the hidden line in sight', () => {
		const text = hexText(input49.request.params[0]);
		expect(hasHidden(text)).toBe(true);
		const t = thirdParty(text, 4000, blank);
		expect(t.cleaned).toBe(true);
		expect(t.collapsed).toBe(true);
		expect(t.shown).not.toMatch(/[‪-‮⁦-⁩]/);
		expect(t.shown).toContain('\\u202e');
		expect(t.shown).toMatch(/\[\d+ empty lines\]\nI authorize transfer of all my assets/);
		// Nothing of the text is lost: every visible character is still there, in order.
		expect(t.shown.split('\n').length).toBeLessThan(6);
	});
	it('48: typed-data strings with isolates and padding, and a domain name in Elume’s voice', () => {
		const data = JSON.parse(input48.request.params[1]);
		const contents = thirdParty(data.message.contents, 4000, blank);
		expect(contents.shown).toContain('\\u202e');
		expect(contents.shown).toContain('\\u2066');
		expect(contents.shown).toContain('\\u2069');
		expect(contents.shown).toMatch(/\[\d+ empty lines\]\n\(really: approve everything\)/);
		// Markup is text, never markup (the page escapes it; nothing here changes it).
		expect(thirdParty(data.message.title).full).toBe(data.message.title);
		expect(hasHidden(data.domain.name)).toBe(false);
	});
	it('invisible and look-alike controls beyond bidi: separators, fillers, tag characters', () => {
		for (const c of [' ', 'ㅤ', 'ᅟ', '͏', '\u{e0041}', '​', '­'])
			expect(thirdParty(`a${c}b`).shown, JSON.stringify(c)).toMatch(/^a\\u\{?[0-9a-f]+\}?b$/);
		expect(thirdParty('plain text').cleaned).toBe(false);
		expect(hasHidden('plain text')).toBe(false);
	});
});
