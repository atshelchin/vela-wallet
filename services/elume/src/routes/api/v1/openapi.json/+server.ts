// GET /api/v1/openapi.json: the API, machine-readable.
import type { RequestHandler } from './$types';
import { answer, json, preflight } from '#lib/server/api.ts';
import { openapi } from '#lib/server/openapi.ts';

export const GET: RequestHandler = ({ url }) =>
	answer(async () => json(openapi(url.origin), 200, { 'cache-control': 'public, max-age=300' }));

export const OPTIONS: RequestHandler = () => preflight();
