/**
 * Words kept for assistive tech and for the text of a row, between parts
 * laid out apart (a title and its detail, a tag and its basis). In a
 * variable so the compiler keeps their spaces.
 */
import { rowOfKey, type LangKey } from '#lib/locale/registry.ts';

export const SEP = ': ';
export const SPACE = ' ';
/** Between a label and its value, the locale's way (registry): "标签：值", "label: value". */
export const colonOf = (code: LangKey) => rowOfKey(code).colon;
/** A parenthetical after a word, the locale's way (registry): "词（说明）", "word (note)". */
export const asideOf = (code: LangKey, text: string) =>
	rowOfKey(code).aside === 'fullwidth' ? `（${text}）` : ` (${text})`;
