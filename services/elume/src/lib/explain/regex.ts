/**
 * Text from a model, a contract or a request is matched as itself, never as a pattern: every
 * character that means something in a RegExp is escaped (`x[` would throw, `a|b` would match
 * "b"). Use it for anything interpolated into `new RegExp(…)` that is not a constant.
 */
export const literal = (text: string): string => text.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&');
