// The specification as Markdown, byte for byte docs/INTERFACES.md.
import { spec } from '#lib/spec.ts';

export const prerender = true;

export function GET() {
	return new Response(spec, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
