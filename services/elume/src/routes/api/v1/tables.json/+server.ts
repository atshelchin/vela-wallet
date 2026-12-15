// GET /api/v1/tables.json: the overview's, the layer headlines' and the brief's closed ids, slot roles, conditions, and their enums.
import type { RequestHandler } from './$types';
import { CORS, answer, json, preflight, sha256Hex } from '#lib/server/api.ts';
import { briefTableDocument } from '#lib/server/brief-table.ts';

const body = JSON.stringify(briefTableDocument());
const etag = sha256Hex(body).then((hash) => `"${hash.slice(0, 32)}"`);

export const GET: RequestHandler = ({ request }) =>
	answer(async () => {
		const tag = await etag;
		const headers = { 'cache-control': 'public, max-age=3600', etag: tag };
		if (request.headers.get('if-none-match') === tag) {
			return new Response(null, { status: 304, headers: { ...CORS, ...headers } });
		}
		return json(JSON.parse(body), 200, headers);
	});

export const OPTIONS: RequestHandler = () => preflight();
