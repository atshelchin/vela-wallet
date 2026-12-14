/**
 * The rules a locale's strings are held to by the gates (`src/lib/ui/msg/locale.spec.ts`), one
 * file per locale (`<code>.ts`, the locale writer's own), gathered in `index.ts`. Data only: no
 * strings of the page live here.
 */
export interface LocaleRules {
	/**
	 * Text that may not follow a cited slot directly (`{token}'yi`, `{token}를`, `{token}s`): a
	 * suffix, an ending or a particle that would attach to an inserted value. A template puts a
	 * noun of the language before the value instead ("{token} tokenini", "{token} 토큰을"). Null:
	 * the language attaches nothing to a word (zh, ja: their particles are invariant).
	 */
	suffixAfterSlot: RegExp | null;
	/**
	 * Text that may not come directly before a cited slot: an elided article (`l'{x}`, `dell'{x}`)
	 * assumes how the value is pronounced. Null: none.
	 */
	prefixBeforeSlot: RegExp | null;
	/**
	 * Sayings that state a verdict ("it is safe", "a scam", "do not sign", "nothing to worry
	 * about"). Elume states what was read and how it is known, never whether to sign: none of
	 * these is in the locale's own strings. Empty for a locale not written yet.
	 */
	verdicts: readonly RegExp[];
	/**
	 * Clauses that deny a verdict ("that is not a finding that the request is safe", "这并不表示
	 * …是安全的"): taken out of a text before the verdict words are looked for.
	 */
	disclaimers: readonly RegExp[];
}
