import { llmsFullTxt } from '#lib/content/machine-files.ts';

export const prerender = true;

/** `/llms-full.txt`: the English whitepaper and every specification text, whole, in one file. */
export function GET(): Response {
	return new Response(llmsFullTxt(), { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
