import { sources } from '#lib/docs/examples.ts';
import type { EntryGenerator, RequestHandler } from './$types';

// Every example is a file known at build time: the site is fully static, served as assets.
export const prerender = true;
export const entries: EntryGenerator = () => Object.keys(sources).map((file) => ({ file }));

export const GET: RequestHandler = ({ params }) => {
	const key = params.file || 'README.md';
	if (!Object.hasOwn(sources, key)) return new Response('Example not found', { status: 404 });
	return new Response(sources[key], {
		headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' }
	});
};
