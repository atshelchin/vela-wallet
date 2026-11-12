// Serves dist/ on 127.0.0.1 only: the page is for the person deploying, on their own machine.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = join(dirname(fileURLToPath(import.meta.url)), 'dist');
const port = Number(process.env.PORT || 4317);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

createServer(async (req, res) => {
	const path = normalize(new URL(req.url, 'http://x').pathname).replace(/^(\.\.[/\\])+/, '');
	const file = join(dist, path === '/' ? 'index.html' : path);
	if (!file.startsWith(dist)) return res.writeHead(403).end();
	try {
		const body = await readFile(file);
		res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
		res.end(body);
	} catch {
		res.writeHead(404).end('Not found');
	}
}).listen(port, '127.0.0.1', () => console.log(`sub3 deployer: http://127.0.0.1:${port}`));
