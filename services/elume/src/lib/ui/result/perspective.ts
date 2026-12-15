/**
 * Whom the page's words address: the account about to sign a request (`signer`, a request
 * pasted before signing), or someone reading about a transaction already sent (`observer`, a
 * transaction entered by its hash or an explorer link). The core decides it
 * (`Report.perspective`); the shell reads it here, once, and every word table takes it as a
 * selector in its templates (`{@who|signer:…|observer:…}`, `bind.ts`): second person for the
 * signer, the sender in the third person for an observer. No sentence is patched after the fact.
 */
export type Perspective = 'signer' | 'observer';

const tagOf = (v: unknown): string =>
	typeof v === 'string' ? v : ((v as { kind?: string } | null | undefined)?.kind ?? '');

/** The report's perspective (a report without one, as older recordings are: the signer's). */
export function perspectiveOf(report: unknown): Perspective {
	const p = (report as { perspective?: unknown } | null | undefined)?.perspective;
	return tagOf(p) === 'Observer' ? 'observer' : 'signer';
}
