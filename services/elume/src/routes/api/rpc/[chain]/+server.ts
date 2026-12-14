// elume's private RPC service: Alchemy, with the key kept here (the
// `alchemy_key` secret). Checks, origin rule and per-IP call limits are in
// #lib/server/rpc-proxy.ts; the allow-list and the network table are shared
// with the server engine (#lib/server/alchemy.ts).
import { dev } from '$app/env';
import { env } from 'cloudflare:workers';
import type { RequestHandler } from './$types';
import { handleRpc, type RpcProxyEnv } from '#lib/server/rpc-proxy.ts';

export const POST: RequestHandler = ({ params, request }) =>
	handleRpc(request, params.chain, env as RpcProxyEnv, { dev });
