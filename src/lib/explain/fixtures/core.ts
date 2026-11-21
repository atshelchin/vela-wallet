// Test helper: runs the real wasm core on a request with every network effect
// answered "Failed", so tests stay offline and deterministic. What the core
// makes of the failures (inconclusive rows, sections that say why nothing was
// read) is part of what the explanation layer has to carry through.
import {
	BincodeDeserializer,
	BincodeSerializer
} from '#lib/core/generated/inspect/bincode/index.ts';
import * as I from '#lib/core/generated/inspect/inspect.ts';
import { Shell, encodeWith, type Codec } from '#lib/core/shell.svelte.ts';
import { httpGet, rpc as liveRpc } from '#lib/core/effects.ts';
import { InspectCore, loadCore } from '#lib/core/wasm.ts';

const bincode = () => new BincodeSerializer();
const codec: Codec<I.Event, I.Effect, I.ViewModel> = {
	encodeEvent: encodeWith(bincode, I.serializeEvent),
	decodeRequests: (bytes) => I.Requests.deserialize(new BincodeDeserializer(bytes)).value,
	decodeView: (bytes) => I.ViewModel.deserialize(new BincodeDeserializer(bytes))
};
const http = encodeWith(bincode, I.serializeHttpResponse);
const rpc = encodeWith(bincode, I.serializeRpcResponse);
const compile = encodeWith(bincode, I.serializeCompileResponse);
const cached = encodeWith(bincode, (value: I.CachedResponse, serializer: BincodeSerializer) =>
	value.serialize(serializer)
);
/** No list file offline: every list reads "could not be loaded". */
const noList = () =>
	Promise.resolve(
		cached(new I.CachedResponse({ kind: 'Failed', reason: 'offline (test)' }, null, null))
	);

export interface OfflineSettings {
	chain?: string;
	appData?: string;
	/** Block number or transaction hash ("state just before"). */
	at?: string;
}

/** The view model after inspecting `request` with no network. */
export async function inspectOffline(
	request: string,
	settings: OfflineSettings = {}
): Promise<I.ViewModel> {
	await loadCore();
	const shell = new Shell(new InspectCore(), codec, {
		Http: () => Promise.resolve(http({ kind: 'Failed', reason: 'offline (test)' })),
		Cached: noList,
		Rpc: () => Promise.resolve(rpc({ kind: 'Failed', reason: 'offline (test)' })),
		Compile: () => Promise.resolve(compile({ kind: 'Unavailable', reason: 'offline (test)' }))
	});
	try {
		shell.dispatch(I.eventInputChanged(request));
		if (settings.chain) shell.dispatch(I.eventChainChanged(settings.chain));
		if (settings.appData) shell.dispatch(I.eventAppDataChanged(settings.appData));
		if (settings.at) shell.dispatch(I.eventAtBlockChanged(settings.at));
		shell.dispatch(I.eventInspect());
		await shell.settled();
		return shell.view;
	} finally {
		shell.dispose();
	}
}

/**
 * The same with real network reads (public RPCs, Sourcify, Blockscout, 4byte),
 * sources trusted from their channel as on the server. Not for unit tests:
 * for building realistic reports by hand.
 */
export async function inspectLive(
	request: string,
	settings: OfflineSettings = {}
): Promise<I.ViewModel> {
	await loadCore();
	const shell = new Shell(new InspectCore(), codec, {
		Http: ({ value }) => httpGet(value.url).then(http),
		Cached: noList,
		Rpc: ({ value }) => liveRpc(value).then(rpc),
		Compile: () => Promise.resolve(compile({ kind: 'Unavailable', reason: 'not compiled here' }))
	});
	try {
		shell.dispatch(I.eventInputChanged(request));
		shell.dispatch(I.eventCompileModeChanged({ kind: 'TrustChannel' }));
		if (settings.chain) shell.dispatch(I.eventChainChanged(settings.chain));
		if (settings.appData) shell.dispatch(I.eventAppDataChanged(settings.appData));
		if (settings.at) shell.dispatch(I.eventAtBlockChanged(settings.at));
		shell.dispatch(I.eventInspect());
		await shell.settled();
		return shell.view;
	} finally {
		shell.dispose();
	}
}

const plain = (_key: string, value: unknown) =>
	typeof value === 'bigint' ? value.toString() : value;

/** The same view's result as the HTTP API carries it: plain JSON. */
export const toJson = <T>(value: T): unknown => JSON.parse(JSON.stringify(value, plain));
