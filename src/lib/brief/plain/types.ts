/**
 * The plain-gloss catalogue: a core finding title (static, or a dynamic
 * pattern with `{}` as in CORE_TITLES) mapped to a short plain sentence and a
 * one-line "what this means". Describes what it is and what it lets happen;
 * never "safe", "dangerous" or "scam", never advice.
 */

/** Values a gloss may fill in: the pattern's own (`args`), and the item's it sits on. */
export interface PlainValues {
	/** What the dynamic title's `{}` stood for, in order. */
	args: string[];
	/** A swap's least return, as the call states it ("0.000001 USDC"). */
	min?: string;
	/** What the simulation returned ("182.9 USDC"). */
	got?: string;
	/** The least return's unit is assumed (the received token's). */
	assumed?: boolean;
	/** Which contract a contract's note is about, when it is the token's ("USDC 这个代币合约"). */
	subject?: string;
}
export type PlainText = string | ((v: PlainValues) => string);
export interface Gloss {
	say: PlainText;
	means: PlainText;
	/**
	 * The sentence said of a transaction already sent, where `say` speaks to the one about to sign
	 * ("your Safe" → "the sender’s Safe"); absent where `say` has no second person.
	 */
	observer?: PlainText;
	/** "What this means" said of a transaction already sent, where `means` speaks to the signer. */
	observerMeans?: PlainText;
}
export type Catalogue = Record<string, Gloss>;
