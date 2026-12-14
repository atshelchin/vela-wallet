/**
 * An abbreviated address or hash ("0xFb79…7804", "0x00008…90000", widened "0xC67aAD…0E50AA",
 * marked "0x9Eb5F…8881≠") is one unit: a line may break before or after it, never inside it
 * (a browser breaks after "…" otherwise). A full 42-character address is not abbreviated and
 * keeps its own rule (it may break when it alone is wider than its column).
 */
export const SHORT = /0x[0-9a-fA-F]+…[0-9a-fA-F]+≠?/g;

/** A text in pieces: its abbreviated addresses (`short`) and the words between them. */
export function unbrokenParts(text: string): { text: string; short: boolean }[] {
	const out: { text: string; short: boolean }[] = [];
	let at = 0;
	for (const m of text.matchAll(SHORT)) {
		if (m.index > at) out.push({ text: text.slice(at, m.index), short: false });
		out.push({ text: m[0], short: true });
		at = m.index + m[0].length;
	}
	if (at < text.length) out.push({ text: text.slice(at), short: false });
	return out;
}

/**
 * Chinese: words with no spaces between them, and no browser that keeps them whole (Japanese has
 * `word-break: auto-phrase`, app.css; Korean keeps its spaced words whole, `keep-all`).
 */
const PHRASED: Record<string, string> = { zh: 'zh-Hans', 'zh-TW': 'zh-Hant', 'zh-HK': 'zh-Hant' };
const segmenters = new Map<string, Intl.Segmenter>();
/** Han, kana: a break between two of them is a break inside a word unless the segmenter says not. */
const CJK = /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}ー]/u;
/** A segment a line may not start with (closing punctuation, a small kana, a long-vowel mark)… */
const NO_START =
	/^[\s、。，．,.：:；;！!？?\uff09)\u300d\u300f\u3011\u3015\u3009\u300b\u201d\u2019・ー々ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ]/u;
/** …or end with (an opening bracket or quote). */
const NO_END = /[\uff08(\u300c\u300e\u3010\u3014\u3008\u300a\u201c\u2018]$/u;

const cjkLength = (s: string) => [...s].filter((c) => CJK.test(c)).length;
/** How many Han or kana end the text, unbroken by anything else. */
const cjkTail = (s: string) => {
	const cs = [...s];
	let n = 0;
	while (n < cs.length && CJK.test(cs[cs.length - 1 - n])) n++;
	return n;
};

/**
 * A Chinese text in the pieces a line may break between: its words (u24: a heading
 * broke inside 兑换 and 无上限, since a browser may break between any two Han characters). The
 * pieces are shown with a break opportunity (`<wbr>`) between them and `word-break: keep-all`,
 * so a line breaks only between words; a word wider than its column still breaks (overflow-wrap).
 * Other languages (Japanese included): the text as one piece (their spaces are the breaks). Joined, the pieces are the
 * text unchanged.
 */
/** Whether `phrases` applies to this text: Chinese with Han or kana in it (its pieces keep-all). */
export const phrased = (text: string, code: string): boolean =>
	!!PHRASED[code] && CJK.test(text) && typeof Intl.Segmenter === 'function';

export function phrases(text: string, code: string): string[] {
	const lang = PHRASED[code];
	if (!lang || !phrased(text, code)) return [text];
	let seg = segmenters.get(lang);
	if (!seg) segmenters.set(lang, (seg = new Intl.Segmenter(lang, { granularity: 'word' })));
	const out: string[] = [];
	// The word before the seam as the segmenter gave it (a piece may hold several).
	let prev = '';
	for (const { segment } of seg.segment(text)) {
		const last = out.length ? out[out.length - 1] : null;
		// A new piece only where a break is allowed and needed: between two words that hold Han or
		// kana at the seam (elsewhere a space or the script change already lets a line break), and
		// neither of them one character (a dictionary misses 无上限, 无限额: "无|上限", "无限|额"),
		// unless the run is already long (a column must still be able to break it).
		if (
			last !== null &&
			(NO_START.test(segment) ||
				NO_END.test(last) ||
				!CJK.test(last.slice(-1)) ||
				!CJK.test(segment[0]) ||
				((cjkLength(prev) < 2 || cjkLength(segment) < 2) && cjkTail(last) < 8))
		)
			out[out.length - 1] = last + segment;
		else out.push(segment);
		prev = segment;
	}
	return out;
}
