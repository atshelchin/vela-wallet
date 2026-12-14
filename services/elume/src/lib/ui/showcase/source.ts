/**
 * A recording's `source` line (written by the recorder, in English, in a few fixed forms) in
 * the reader's words: the repository's paths become "Elume's test corpus", and the forms the
 * recorder writes are said in the locale's own sentence. A line in no known form is returned
 * as it is (shown marked as the original English).
 */
export interface SourceWords {
	/** A file of the core's test corpus ("incidents/bybit-2025"), and the entry in it, if any. */
	corpus: (name: string, entry: string | null) => string;
	/** The interface's own examples; `note` is the recorder's ("constructed", "adversarial U1"). */
	examples: (note: string | null) => string;
	/** A mined transaction, rebuilt as the request its sender's wallet sent. */
	mined: (hash: string, block: number) => string;
	/** A Universal Router transaction's PERMIT2_PERMIT command, rebuilt as the typed data signed. */
	permit2: (hash: string, block: number) => string;
	/** "…; filled in 0x… (block N), per <file>": where the order was filled. */
	filled: (hash: string, block: number, file: string) => string;
	/** Joins a source and its "filled in" part. */
	join: (a: string, b: string) => string;
}

const CORPUS =
	/^rust\/crates\/elume-core\/src\/inspect\/fixtures\/([\w/.-]+?)(?:\.json)?(?: \(([\w-]+)\))?$/;
const EXAMPLES = /^src\/lib\/ui\/examples(?: \(([^)]+)\))?$/;
const MINED =
	/^mined transaction (0x[0-9a-f]{64}) \(block (\d+)\), rebuilt as the eth_sendTransaction its sender's wallet sent$/;
const PERMIT2 =
	/^the PERMIT2_PERMIT command of Universal Router transaction (0x[0-9a-f]{64}) \(block (\d+)\), rebuilt as the typed data its owner signed; the signature it carries is not re-verified here$/;
const FILLED = /^filled in (0x[0-9a-f]{64}) \(block (\d+)\), per ([\w/.-]+)$/;

function one(part: string, w: SourceWords): string | null {
	let m = CORPUS.exec(part);
	if (m) return w.corpus(m[1], m[2] ?? null);
	m = EXAMPLES.exec(part);
	if (m) return w.examples(m[1] ?? null);
	m = MINED.exec(part);
	if (m) return w.mined(m[1], Number(m[2]));
	m = PERMIT2.exec(part);
	if (m) return w.permit2(m[1], Number(m[2]));
	m = FILLED.exec(part);
	if (m) return w.filled(m[1], Number(m[2]), m[3]);
	return null;
}

/** The source line in `w`'s words; as it is when any part of it is in no known form. */
export function sourceText(source: string, w: SourceWords): string {
	const whole = one(source.trim(), w);
	if (whole !== null) return whole;
	const parts = source.trim().split('; ');
	const said = parts.map((p) => one(p, w));
	if (said.some((s) => s === null)) return source;
	return (said as string[]).reduce((a, b) => w.join(a, b));
}
