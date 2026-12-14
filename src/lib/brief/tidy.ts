/** A Chinese character or full-width punctuation. */
const WIDE = '[\\u3000-\\u303f\\u4e00-\\u9fff\\uff00-\\uffef]';
const GAP = new RegExp(`(${WIDE})[ \\u00a0]+(?=${WIDE})`, 'g');
/** Full-width punctuation carries its own space: none after it ("收回之后，0x8787…"). */
const AFTER_MARK = /([\u3000-\u303f\uff00-\uffef])[ \u00a0]+/g;

/**
 * Chinese text as Chinese writes it: no space between two Chinese words or
 * a full-width bracket and a word ("（UTC+8）之前", "动用你的 USDC").
 * Spaces beside Latin and numbers stay.
 */
export const tidyZh = (text: string) => text.replace(GAP, '$1').replace(AFTER_MARK, '$1');
