/**
 * An AI line's code names, as the model writes them (`minReturn`): each backticked span a
 * code span, without its backticks. Nothing else is read (no markdown); a backtick with no
 * closing one stays text. The pieces are text, rendered as text (never HTML).
 */
export interface Piece {
	text: string;
	code: boolean;
}

export function codeSpans(text: string): Piece[] {
	const out: Piece[] = [];
	let rest = text;
	for (;;) {
		const open = rest.indexOf('`');
		const close = open < 0 ? -1 : rest.indexOf('`', open + 1);
		if (open < 0 || close < 0 || close === open + 1) {
			if (rest) out.push({ text: rest, code: false });
			return out;
		}
		if (open > 0) out.push({ text: rest.slice(0, open), code: false });
		out.push({ text: rest.slice(open + 1, close), code: true });
		rest = rest.slice(close + 1);
	}
}
