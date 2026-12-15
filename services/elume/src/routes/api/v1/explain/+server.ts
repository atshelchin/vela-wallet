// POST /api/v1/explain: a report from the browser, explained by the AI layer (docs/api.md).
import { dev } from '$app/env';
import { env, waitUntil } from 'cloudflare:workers';
import type { RequestHandler } from './$types';
import { answer, onlyPost, preflight } from '#lib/server/api.ts';
import { handleExplain } from '#lib/server/handlers.ts';
import type { ElumeEnv } from '#lib/server/sub3.ts';

export const POST: RequestHandler = ({ request }) =>
	answer(() => handleExplain(request, env as ElumeEnv, { dev, waitUntil }));

export const OPTIONS: RequestHandler = () => preflight();

/** GET, PUT, … : the documented error shape, 405 (u23 F18). */
export const fallback: RequestHandler = () => onlyPost();
