// GET /llms.txt: how an agent uses elume, in one fetch.
import { dev } from '$app/env';
import { env } from 'cloudflare:workers';
import type { RequestHandler } from './$types';
import { CORS } from '#lib/server/api.ts';
import { configOf } from '#lib/server/handlers.ts';
import { llmsTxt } from '#lib/server/llms.ts';
import { llmsLinks } from '#lib/seo/llms-links.ts';
import type { ElumeEnv } from '#lib/server/sub3.ts';

export const GET: RequestHandler = ({ request, url }) =>
	new Response(
		llmsTxt(url.origin, configOf(request, env as ElumeEnv, { dev }), llmsLinks(url.origin)),
		{
			headers: {
				'content-type': 'text/plain; charset=utf-8',
				'cache-control': 'public, max-age=300',
				...CORS
			}
		}
	);
