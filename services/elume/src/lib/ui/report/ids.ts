/**
 * A prefix for every element id a result renders, so a page can show the
 * same result twice (the landing page's two modes) without duplicate ids.
 * Set once by Result.svelte (`idPrefix`); read by the parts that set ids.
 */
import { getContext, setContext } from 'svelte';

const KEY = Symbol('elume.idPrefix');

export const provideIdPrefix = (prefix: string) => setContext(KEY, prefix);
export const idPrefix = (): string => getContext<string | undefined>(KEY) ?? '';
