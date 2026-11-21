// GET /api/v1/admin/ai-usage: what the AI layer cost (owner only: ELUME_ADMINS; unset → 404).
import { dev } from '$app/env';
import { env } from 'cloudflare:workers';
import type { RequestHandler } from './$types';
import { answer, preflight } from '#lib/server/api.ts';
import { handleAiUsage } from '#lib/server/handlers.ts';
import type { ElumeEnv } from '#lib/server/sub3.ts';

export const GET: RequestHandler = ({ request }) =>
	answer(() => handleAiUsage(request, env as ElumeEnv, { dev }));

export const OPTIONS: RequestHandler = () => preflight();
