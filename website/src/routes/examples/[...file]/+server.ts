import { sources } from '#lib/docs/examples.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params }) => {
	const key = params.file || 'README.md';
	if (!Object.hasOwn(sources, key)) return new Response('Example not found', { status: 404 });
	return new Response(sources[key], {
		headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' }
	});
};
