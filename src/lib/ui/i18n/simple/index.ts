/** Simple mode's words for the interface language. */
import { simpleEn } from './en.ts';
import { simpleZh } from './zh.ts';
import type { SimpleMessages } from './types.ts';

export const SIMPLE: Record<string, SimpleMessages> = { en: simpleEn, zh: simpleZh };

export const simpleOf = (code: string): SimpleMessages => SIMPLE[code] ?? simpleEn;

export type { SimpleMessages } from './types.ts';
