// Copy this file into React, Vue, Svelte or plain JS. Importing it does not touch window (safe for SSR).
export function openSub3(path, { site, redirect = false, returnTo } = {}) {
	const origin = new URL(site).origin;
	const url = new URL(path, origin);
	if (url.origin !== origin || !path.startsWith('/'))
		throw new Error('Use a path on the configured sub3 site');
	if (redirect) {
		const back = new URL(returnTo ?? location.origin + location.pathname + location.search);
		if (back.origin !== location.origin) throw new Error('Return to this application');
		url.searchParams.set('return', back.href);
		location.assign(url.href);
		return new Promise(() => {});
	}
	return new Promise((resolve, reject) => {
		const win = window.open(url.href, 'sub3', 'popup,width=440,height=800');
		if (!win) {
			reject(new Error('Popup blocked. Select “Use redirects” and retry.'));
			return;
		}
		const timer = setInterval(() => {
			if (win.closed) {
				done();
				reject(new Error('Checkout closed. Refresh your balance to recover paid orders.'));
			}
		}, 500);
		function done() {
			clearInterval(timer);
			window.removeEventListener('message', receive);
		}
		function receive(event) {
			if (event.origin !== origin || event.source !== win) return;
			if (event.data?.type === 'sub3:ready') win.postMessage({ type: 'sub3:hello' }, origin);
			if (event.data?.type === 'sub3:result') {
				done();
				resolve(event.data.result);
			}
			if (event.data?.type === 'sub3:cancel') {
				done();
				reject(new Error('Cancelled'));
			}
		}
		window.addEventListener('message', receive);
	});
}

export function readSub3Result() {
	const hash = new URLSearchParams(location.hash.slice(1));
	if (!hash.has('sub3') && !hash.has('sub3_error')) return null;
	history.replaceState(null, '', location.pathname + location.search);
	if (hash.has('sub3_error')) throw new Error(hash.get('sub3_error') || 'Cancelled');
	const value = hash.get('sub3').replace(/-/g, '+').replace(/_/g, '/');
	return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(value), (c) => c.charCodeAt(0))));
}
