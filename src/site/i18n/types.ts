// The shape of a locale file: every key of the English text, each a string.

import type { strings } from "./en.ts";

export type Key = keyof typeof strings;
export type Strings = Record<Key, string>;
