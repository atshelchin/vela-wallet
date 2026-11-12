// The management CLI: `curl -O https://sub3.dev/sub3.mjs && npm install viem && node sub3.mjs help`.
import { cli } from '#lib/docs/cli.ts';

export const prerender = true;

export function GET() {
	return new Response(cli, {
		headers: {
			'Content-Type': 'text/javascript; charset=utf-8',
			'X-Content-Type-Options': 'nosniff'
		}
	});
}
