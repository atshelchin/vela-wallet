/** A glossary: each term, how it is written in text, and two lines about it. */
export interface Term {
	/** How it appears in the text, longest first. */
	forms: string[];
	/** Two lines at most: what it is, what it lets happen. */
	say: string;
}
export type Glossary = Record<string, Term>;
