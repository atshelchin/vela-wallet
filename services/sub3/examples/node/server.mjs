// A small app that sells with sub3, on plain node:http (the routes are in app.mjs; the same calls fit Express,
// Next.js or SvelteKit). For Cloudflare Workers see ../cloudflare.
import { createServer } from 'node:http';
import { readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.mjs';
import { configuration } from './config.mjs';
import { openLedger } from './sqlite.mjs';

const FILES = {
	'/': ['index.html', 'text/html'],
	'/app.js': ['app.js', 'text/javascript'],
	'/sub3.js': ['sub3.js', 'text/javascript'],
	'/logo.svg': ['logo.svg', 'image/svg+xml'],
	// The page's languages (public/i18n.js)
	'/i18n.js': ['i18n.js', 'text/javascript'],
	...Object.fromEntries(
		readdirSync(new URL('./public/messages/', import.meta.url)).map((file) => [
			`/messages/${file}`,
			[`messages/${file}`, file.endsWith('.json') ? 'application/json' : 'text/javascript']
		])
	)
};

export function app(config) {
	const db = openLedger(config.database, `${config.environment} ${config.api} ${config.product}`);
	const route = createApp(config, db);

	const server = createServer(async (request, response) => {
		const url = new URL(request.url, config.origin);
		try {
			if (request.method === 'GET' && FILES[url.pathname]) {
				const [file, type] = FILES[url.pathname];
				response.writeHead(200, {
					'Content-Type': type,
					'Content-Security-Policy':
						"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'",
					// Popups need the opener: never 'same-origin' on pages that open sub3.
					'Cross-Origin-Opener-Policy': 'same-origin-allow-popups'
				});
				response.end(await readFile(new URL(`./public/${file}`, import.meta.url)));
				return;
			}
			let raw = '';
			for await (const chunk of request) {
				raw += chunk;
				if (raw.length > 16_384) throw problem(413, 'Request too large');
			}
			let body = {};
			try {
				body = raw ? JSON.parse(raw) : {};
			} catch {
				throw problem(400, 'Send JSON');
			}
			const result = await route({
				method: request.method,
				path: url.pathname,
				header: (name) => request.headers[name],
				body: body ?? {}
			});
			response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
			response.end(JSON.stringify(result));
		} catch (error) {
			if (!error.status) console.error(error);
			response.writeHead(error.status ?? 500, { 'Content-Type': 'application/json' });
			response.end(
				JSON.stringify({
					error: error.status ? error.message : 'Something went wrong',
					...error.details // e.g. a 402's purchase links (app.mjs)
				})
			);
		}
	});
	server.on('close', () => db.close());
	return { server, db };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const config = configuration();
	app(config).server.listen(config.port, () =>
		console.log(`${config.product} (${config.environment}) on ${config.origin}`)
	);
}
