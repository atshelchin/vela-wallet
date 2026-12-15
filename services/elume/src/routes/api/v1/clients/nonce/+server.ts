// POST /api/v1/clients/nonce: a nonce for a client's sign-in message (docs/api.md "Client credentials").
import { dev } from '$app/env';
import { env } from 'cloudflare:workers';
import type { RequestHandler } from './$types';
import { answer, onlyPost, preflight } from '#lib/server/api.ts';
import { handleClientNonce } from '#lib/server/clients.ts';
import type { ElumeEnv } from '#lib/server/sub3.ts';

export const POST: RequestHandler = ({ request }) =>
	answer(() => handleClientNonce(request, env as ElumeEnv, { dev }));

export const OPTIONS: RequestHandler = () => preflight();

/** GET, PUT, … : the documented error shape, 405. */
export const fallback: RequestHandler = () => onlyPost();
