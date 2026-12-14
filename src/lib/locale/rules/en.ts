/**
 * English: a value takes an apostrophe s as any noun does (“USDT’s”), so nothing is held after a
 * slot. The verdicts are affirmative sayings; Elume's own disclaimers ("that is not a finding that
 * the request is safe") are taken out first.
 */
import type { LocaleRules } from './types.ts';

export const RULES_EN: LocaleRules = {
	suffixAfterSlot: null,
	prefixBeforeSlot: null,
	verdicts: [
		// "safe" in lower case: "Safe" is the wallet ("the account is Safe's").
		/\b(?:[Ii]s|[Aa]re|[Ll]ooks|[Ss]eems|[Aa]ppears) (?:completely |totally |perfectly )?(?:safe|legit(?:imate)?|trustworthy|harmless|a scam|malicious|dangerous)\b/,
		/\b(?:safe to sign|do not sign|don[’']t sign|never sign|you should (?:not )?sign|be careful|nothing to worry about|no risk(?:s)? at all)\b/i
	],
	disclaimers: [
		/\bnot a (?:finding|verdict) that [^.]*/gi,
		/\b(?:does|do) not mean [^.]*/gi,
		/\bnot a safety check\b/gi
	]
};
