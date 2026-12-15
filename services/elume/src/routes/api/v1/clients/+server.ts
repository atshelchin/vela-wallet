// GET /api/v1/clients: the signed-in address's client credentials; POST: sign a client in
// (an EIP-4361 signature for a client token). docs/api.md "Client credentials".
import { dev } from '$app/env';
import { env } from 'cloudflare:workers';
import type { RequestHandler } from './$types';
import { answer, preflight, problemResponse } from '#lib/server/api.ts';
import { handleClientExchange, handleClientsList } from '#lib/server/clients.ts';
import { Problem } from '#lib/server/problem.ts';
import type { ElumeEnv } from '#lib/server/sub3.ts';

export const GET: RequestHandler = ({ request }) =>
	answer(() => handleClientsList(request, env as ElumeEnv, { dev }));

export const POST: RequestHandler = ({ request }) =>
	answer(() => handleClientExchange(request, env as ElumeEnv, { dev }));

export const OPTIONS: RequestHandler = () => preflight();

/** PUT, DELETE, … : the documented error shape, 405. */
export const fallback: RequestHandler = () =>
	problemResponse(
		new Problem(
			405,
			'invalid_request',
			'This endpoint takes GET and POST (and OPTIONS) only',
			{},
			{
				allow: 'GET, POST, OPTIONS'
			}
		)
	);
