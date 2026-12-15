import { llmsTxt } from '#lib/content/machine-files.ts';

export const prerender = true;

/** `/llms.txt` (llmstxt.org): the whitepaper and the specifications, one line each. */
export function GET(): Response {
	return new Response(llmsTxt(), { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
