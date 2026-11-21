// GET /.well-known/sub3.json: names the sub3 merchant, so sub3's sign-in and
// checkout pages opened from this site show its logo (sub3 spec §4).
import { env } from 'cloudflare:workers';
import type { RequestHandler } from './$types';
import { json } from '#lib/server/api.ts';
import type { ElumeEnv } from '#lib/server/sub3.ts';

export const GET: RequestHandler = () => {
	const product = (env as ElumeEnv).SUB3_PRODUCT?.trim() ?? '';
	const merchant = /^[a-z0-9-]{3,32}\//.exec(product)?.[0].slice(0, -1);
	if (!merchant) return json({ error: 'no sub3 product is configured', code: 'not_found' }, 404);
	return json({ merchant, logo: '/logo.svg' }, 200, { 'cache-control': 'public, max-age=300' });
};
