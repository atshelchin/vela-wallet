// The docs' API examples and error table, from the server's own OpenAPI
// document: one source of truth. Rendered per request, so every sample names
// the origin the page was served from (a prerender has no real origin).
import { openapi } from '#lib/server/openapi.ts';
import { docsExamples } from './from-openapi.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => ({
	origin: url.origin,
	api: docsExamples(openapi(url.origin) as unknown as Parameters<typeof docsExamples>[0])
});
