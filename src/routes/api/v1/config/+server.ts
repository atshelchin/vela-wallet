// GET /api/v1/config: public; how this deployment bills, where to sign in, prices.
import { dev } from '$app/env';
import { env } from 'cloudflare:workers';
import type { RequestHandler } from './$types';
import { answer, json, preflight } from '#lib/server/api.ts';
import { configWithPrices } from '#lib/server/handlers.ts';
import type { ElumeEnv } from '#lib/server/sub3.ts';

export const GET: RequestHandler = ({ request }) =>
	answer(async () => json(await configWithPrices(request, env as ElumeEnv, { dev })));

export const OPTIONS: RequestHandler = () => preflight();
