/**
 * The core's progress lines in English: the core's own words, so each line is itself (the table
 * a writer of another locale copies: every key, and the two shortened forms).
 */
import type { StepWords } from './steps.ts';

export const STEPS_EN = {
	lines: {},
	/** "Compiling X, as Y serves its sources, with solc V in the browser…", said shortly. */
	compiling: null,
	/** A value with its unit, "1 of the chain's native coin (18 decimals)". */
	nativeUnit: null
} satisfies StepWords;
