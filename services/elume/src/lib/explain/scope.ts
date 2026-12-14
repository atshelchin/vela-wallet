/** Items the rules treat specially. */
import type { EvidenceItem } from './types.ts';

export { SCOPE_EN } from './locales.ts';

/** The report's scope: a caveat of every report (generic.ts), shown by the UI's own footer. */
export const isScope = (item: EvidenceItem): boolean =>
	item.group === 'limit' && item.section === 'Request' && item.label === 'Scope';

/** Text written by whoever made the request (the message a personal_sign signs). */
export const isQuoted = (item: EvidenceItem): boolean =>
	item.section === 'Request' && item.label === 'Text';
