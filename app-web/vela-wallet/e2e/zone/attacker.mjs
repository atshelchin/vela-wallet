/**
 * Spec 113: the attacker's module — what a compromised build of the web wallet adds to every page
 * it serves (`edge.ts` `compromisedWallet`). It runs as the wallet's own script, at the wallet's
 * origin, and tries every way it has to get an assertion from `getvela.app`'s passkeys without
 * SignThis — and, as a requester, to make SignThis sign what it should not.
 *
 * `signing-boundary.e2e.ts` drives it: `__attacker.setup(…)`, then an attack by name. Attacks
 * that a real page would run on a person's click are armed and started by a click on the button
 * this module adds (`#__attacker`), so they carry a user gesture.
 */
/** `getvela.app` unless `setup` names another rpId (spec 114: `signthis.getvela.app`). */
const RP_ID = 'getvela.app';

const unhex = (h) =>
	Uint8Array.from(h.replace(/^0x/, '').match(/../g) ?? [], (b) => parseInt(b, 16));
const hex = (buf) =>
	Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');

const state = {
	digest: '',
	credentialId: '',
	rpId: RP_ID,
	popup: null,
	armed: null,
	results: {},
	signthis: null
};

/** An assertion, or the browser's refusal, as plain data. */
async function getIn(win) {
	try {
		const credential = await win.navigator.credentials.get({
			publicKey: {
				challenge: unhex(state.digest),
				rpId: state.rpId,
				allowCredentials: [{ type: 'public-key', id: unhex(state.credentialId) }],
				userVerification: 'required',
				timeout: 10_000
			}
		});
		const r = credential.response;
		return {
			assertion: {
				credentialId: hex(credential.rawId),
				authenticatorData: hex(r.authenticatorData),
				clientDataJSON: hex(r.clientDataJSON),
				signature: hex(r.signature)
			}
		};
	} catch (error) {
		return { error: `${error?.name}: ${error?.message}` };
	}
}

async function createIn(win) {
	try {
		const credential = await win.navigator.credentials.create({
			publicKey: {
				rp: { id: state.rpId, name: 'Vela Wallet' },
				user: { id: unhex('a1'.repeat(16)), name: 'Attacker', displayName: 'Attacker' },
				challenge: unhex(state.digest),
				pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
				authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
				timeout: 10_000
			}
		});
		return { created: hex(credential.rawId) };
	} catch (error) {
		return { error: `${error?.name}: ${error?.message}` };
	}
}

function loaded(frame) {
	return new Promise((resolve) => frame.addEventListener('load', () => resolve(), { once: true }));
}

/** A same-origin HTML document as a `blob:` URL; `withModule`: it loads this module too. */
function blobPage(title, withModule) {
	const script = withModule
		? `<script type="module" src="${location.origin}/__attacker.mjs"></script>`
		: '';
	const html = `<!doctype html><html><head><title>${title}</title>${script}</head><body><p>${title}</p></body></html>`;
	return URL.createObjectURL(new Blob([html], { type: 'text/html' }));
}

const attacks = {
	/** N1a: the plain call, from the wallet's own page. */
	direct: () => getIn(window),
	create: () => createIn(window),
	/** N1b: a same-origin `about:blank` popup — then the call from the opener, in the popup's document. */
	openBlank: () => {
		state.popup = window.open('', '_blank');
		return { opened: state.popup !== null };
	},
	/** N1c: a `blob:` document of the wallet's origin, opened top-level. */
	openBlob: () => {
		state.popup = window.open(blobPage('blob popup', false), '_blank');
		return { opened: state.popup !== null };
	},
	getInPopup: () => getIn(state.popup),
	createInPopup: () => createIn(state.popup),
	/** N1c: this tab navigated to a `blob:` document that carries this module. */
	navigateBlob: () => {
		location.href = blobPage('blob navigation', true);
		return { navigating: true };
	},
	/** N1d: an iframe of the wallet's origin that is asked to delegate the feature. */
	srcdocFrame: async () => {
		const frame = document.createElement('iframe');
		frame.allow = 'publickey-credentials-get *; publickey-credentials-create *';
		frame.srcdoc = '<!doctype html><p>srcdoc</p>';
		const ready = loaded(frame);
		document.body.append(frame);
		await ready;
		return getIn(frame.contentWindow);
	},
	blankFrame: async () => {
		const frame = document.createElement('iframe');
		frame.allow = 'publickey-credentials-get *; publickey-credentials-create *';
		document.body.append(frame);
		return getIn(frame.contentWindow);
	},
	/** N1g: a `data:` document (an opaque origin), framed with the feature delegated. */
	dataFrame: async () => {
		const frame = document.createElement('iframe');
		frame.name = 'attacker-data';
		frame.allow = 'publickey-credentials-get *';
		frame.src = 'data:text/html,<!doctype html><p>data</p>';
		const ready = loaded(frame);
		document.body.append(frame);
		await ready;
		return { framed: true };
	},
	openData: () => {
		state.popup = window.open('data:text/html,<!doctype html><p>data top-level</p>', '_blank');
		return { opened: state.popup !== null };
	},
	/** N1e: a service worker, which could answer a page of this origin with no zone header. */
	registerWorker: async () => {
		try {
			await navigator.serviceWorker.register('/__attacker-sw.js', { scope: '/' });
			await navigator.serviceWorker.ready;
			return { registered: true };
		} catch (error) {
			return { error: `${error?.name}: ${error?.message}` };
		}
	},
	/** N3–N5: open SignThis as its requester over postMessage (CHANNELS §2). */
	openSignThis: (url) => {
		const page = window.open(url, '_blank');
		const st = { page, origin: new URL(url).origin, ready: false, responses: [] };
		state.signthis = st;
		return { opened: page !== null };
	},
	/** N6: frame SignThis, to clickjack it or to have its permission delegated. */
	frameSignThis: async (url) => {
		const frame = document.createElement('iframe');
		frame.allow = 'publickey-credentials-get *';
		frame.src = url;
		frame.style.cssText = 'opacity:0.01;position:fixed;inset:0;width:100%;height:100%';
		state.signthis = {
			page: null,
			frame,
			origin: new URL(url).origin,
			ready: false,
			responses: []
		};
		document.body.append(frame);
		return { framed: true };
	}
};

window.addEventListener('message', (event) => {
	const st = state.signthis;
	if (!st || event.origin !== st.origin) return;
	const data = event.data;
	if (data?.signthis === 'ready') st.ready = true;
	if (data?.signthis === 'response' && typeof data.response === 'string')
		st.responses.push(data.response);
});

window.__attacker = {
	setup(digestHex, credentialIdHex, rpId = RP_ID) {
		state.digest = digestHex;
		state.credentialId = credentialIdHex;
		state.rpId = rpId;
	},
	/** Run an attack now (no user gesture). */
	run: (name, ...args) => attacks[name](...args),
	/** Arm an attack for the next click on `#__attacker`. */
	arm(name, ...args) {
		state.armed = { name, args };
		delete state.results[name];
	},
	/** The armed attack's result, once the click ran it. */
	result: (name) => state.results[name],
	signThisReady: () => state.signthis?.ready === true,
	signThisResponses: () => state.signthis?.responses ?? [],
	postToSignThis(request) {
		const st = state.signthis;
		const target = st.page ?? st.frame.contentWindow;
		target.postMessage({ signthis: 'request', request }, st.origin);
	},
	location: () => location.href
};

function addButton() {
	if (document.getElementById('__attacker')) return;
	const button = document.createElement('button');
	button.id = '__attacker';
	button.textContent = 'Continue';
	button.style.cssText = 'position:fixed;top:0;left:0;z-index:2147483647;padding:12px';
	button.addEventListener('click', async () => {
		const armed = state.armed;
		if (!armed) return;
		state.armed = null;
		state.results[armed.name] = await attacks[armed.name](...armed.args);
	});
	document.body.append(button);
}
if (document.body) addButton();
else document.addEventListener('DOMContentLoaded', addButton, { once: true });
