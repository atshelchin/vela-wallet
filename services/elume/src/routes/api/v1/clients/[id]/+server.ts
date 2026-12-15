// DELETE /api/v1/clients/{client_id}: removes a client credential: any of the address's own, with
// its sub3 session; only itself, with the client's own token (docs/api.md "Client credentials").
import { dev } from '$app/env';
import { env } from 'cloudflare:workers';
import type { RequestHandler } from './$types';
import { CORS, answer, problemResponse } from '#lib/server/api.ts';
import { handleClientRemove } from '#lib/server/clients.ts';
import { Problem } from '#lib/server/problem.ts';
import type { ElumeEnv } from '#lib/server/sub3.ts';

export const DELETE: RequestHandler = ({ request, params }) =>
	answer(() => handleClientRemove(request, env as ElumeEnv, { dev }, params.id));

/** The preflight of a cross-origin DELETE (a wallet's "Disconnect"). */
export const OPTIONS: RequestHandler = () =>
	new Response(null, {
		status: 204,
		headers: { ...CORS, 'access-control-allow-methods': 'DELETE, OPTIONS' }
	});

/** GET, POST, … : the documented error shape, 405. */
export const fallback: RequestHandler = () =>
	problemResponse(
		new Problem(
			405,
			'invalid_request',
			'This endpoint takes DELETE (and OPTIONS) only',
			{},
			{
				allow: 'DELETE, OPTIONS'
			}
		)
	);
