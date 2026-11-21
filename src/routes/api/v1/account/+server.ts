// GET /api/v1/account: the signed-in caller's plan, usage, credits and buy links (docs/api.md).
import { dev } from '$app/env';
import { env } from 'cloudflare:workers';
import type { RequestHandler } from './$types';
import { answer, preflight } from '#lib/server/api.ts';
import { handleAccount } from '#lib/server/handlers.ts';
import type { ElumeEnv } from '#lib/server/sub3.ts';

export const GET: RequestHandler = ({ request }) =>
	answer(() => handleAccount(request, env as ElumeEnv, { dev }));

export const OPTIONS: RequestHandler = () => preflight();
