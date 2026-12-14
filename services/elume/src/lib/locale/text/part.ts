/**
 * A rendered message, in parts: the locale's own words as text, and each kind of inserted value
 * apart (an address as a chip, an identifier as code, a third party's words quoted), so the page
 * can show each the way it is shown everywhere and the typography pass knows what it may touch.
 */
export type Part =
	| { kind: 'text'; text: string }
	/** An address: `text` short, `address` whole. */
	| { kind: 'address'; text: string; address: string }
	/** A technical identifier, hex, a selector, a signature: as code; `full` when `text` is cut. */
	| { kind: 'code'; text: string; full: string }
	/** A proper name (a protocol's, a channel's, a compiler's): the same in every language. */
	| { kind: 'name'; text: string }
	/** An amount: `text` as shown, `full` exact. */
	| { kind: 'amount'; text: string; full: string }
	/**
	 * A third party's words, verbatim: shown quoted, isolated; `by` who wrote them (worded);
	 * `marked` when the template already puts it in quotation marks.
	 */
	| { kind: 'quote'; text: string; by: string; marked?: boolean }
	/**
	 * Technical detail said in plain words (`text`) with the raw words folded (`full`, opened on
	 * request): what nodes answered, never the visible sentence (D8, round u23).
	 */
	| { kind: 'folded'; text: string; full: string };
