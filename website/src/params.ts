// URL parameter matchers. `locale`: the optional language prefix of the content pages, /ja/docs, /zh-tw/, … English
// has none (src/lib/i18n/locales.ts).
import { defineParams } from '@sveltejs/kit/params';
import { localeOfSegment } from './lib/i18n/locales.ts';

export const params = defineParams({
	locale: (segment) => (segment && localeOfSegment(segment) ? segment : undefined)
});
