// /docs: the step-by-step guide, rendered from human.md (or its translation, human.<locale>.md) at build time, so no
// Markdown parser ships to the browser. Its code blocks' Copy buttons are written in the page's language.
import { humanIn } from '#lib/docs/human.ts';
import { loadMessages, type Message } from '#lib/i18n/index.ts';
import { localeEntries, localeOfSegment } from '#lib/i18n/locales.ts';
import type { EntryGenerator, PageServerLoad } from './$types';

export const prerender = true;
export const entries: EntryGenerator = localeEntries;

const text = (message: Message | undefined): string =>
	typeof message === 'string' ? message : (message?.other ?? '');

export const load: PageServerLoad = async ({ params }) => {
	const locale = localeOfSegment(params.lang) ?? 'en';
	const messages = await loadMessages(locale);
	return humanIn(locale, {
		copy: text(messages['docs.copy']),
		copyLabel: text(messages['docs.copyLabel'])
	});
};
