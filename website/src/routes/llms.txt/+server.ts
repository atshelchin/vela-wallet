// The integration guide for coding agents, as plain Markdown (https://llmstxt.org).
import { guide } from '#lib/docs/guide.ts';

export const prerender = true;

export function GET() {
	return new Response(guide, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
