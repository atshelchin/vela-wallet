/**
 * Shell adapter for `elume_core::inspect`. Classification, and the sorting of
 * its results into facts, risks and inferences, happen in the core; this file
 * only moves bytes. The app needs no I/O: its only effect is Render.
 */
import { BincodeDeserializer, BincodeSerializer } from './generated/inspect/bincode/index.ts';
import * as I from './generated/inspect/inspect.ts';
import { Shell, encodeWith, type Codec } from './shell.svelte.ts';
import { InspectCore, loadCore } from './wasm.ts';

export type {
	ErrorView,
	Fact,
	Finding,
	Report,
	ResultView,
	ViewModel as InspectView
} from './generated/inspect/inspect.ts';

export const InspectEvent = {
	inputChanged: I.eventInputChanged,
	inspect: I.eventInspect,
	clear: I.eventClear
};

export type InspectShell = Shell<I.Event, I.Effect, I.ViewModel>;

const codec: Codec<I.Event, I.Effect, I.ViewModel> = {
	encodeEvent: encodeWith(() => new BincodeSerializer(), I.serializeEvent),
	decodeRequests: (bytes) => I.Requests.deserialize(new BincodeDeserializer(bytes)).value,
	decodeView: (bytes) => I.ViewModel.deserialize(new BincodeDeserializer(bytes))
};

export async function createInspect(): Promise<InspectShell> {
	await loadCore();
	return new Shell(new InspectCore(), codec, {});
}
