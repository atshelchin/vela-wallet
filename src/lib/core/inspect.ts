/**
 * Shell adapter for `elume_core::inspect`. Classification, the contract
 * checks, argument decoding, simulation, ERC-7730 rendering, ERC-8176 attestation
 * checks and the sorting of their results into facts, risks and inferences
 * all happen in the core; this file only moves bytes and performs the I/O
 * the core asks for (effects.ts, solc.ts).
 */
import { BincodeDeserializer, BincodeSerializer } from './generated/inspect/bincode/index.ts';
import * as I from './generated/inspect/inspect.ts';
import { httpGet, rpc } from './effects.ts';
import { compile } from './solc.ts';
import { Shell, encodeWith, type Codec } from './shell.svelte.ts';
import { InspectCore, loadCore } from './wasm.ts';

export type {
	AbiStanding,
	Basis,
	ArgRow,
	CallView,
	ChainView,
	ChangeRow,
	CompileMode,
	ContractSection,
	CreationRow,
	DisplayRow,
	DisplayView,
	ErrorView,
	Fact,
	NestedItem,
	NestedView,
	Finding,
	Grant,
	MovementRow,
	ReadableSection,
	Report,
	ResultView,
	SignatureSection,
	SimulationSection,
	Standing,
	StorageRow,
	ViewModel as InspectView
} from './generated/inspect/inspect.ts';

export const InspectEvent = {
	inputChanged: I.eventInputChanged,
	chainChanged: I.eventChainChanged,
	rpcChanged: I.eventRpcChanged,
	compileModeChanged: I.eventCompileModeChanged,
	auditorsChanged: I.eventAuditorsChanged,
	appDataChanged: I.eventAppDataChanged,
	atBlockChanged: I.eventAtBlockChanged,
	inspect: I.eventInspect,
	clear: I.eventClear
};

export type InspectShell = Shell<I.Event, I.Effect, I.ViewModel>;

const bincode = () => new BincodeSerializer();
const codec: Codec<I.Event, I.Effect, I.ViewModel> = {
	encodeEvent: encodeWith(bincode, I.serializeEvent),
	decodeRequests: (bytes) => I.Requests.deserialize(new BincodeDeserializer(bytes)).value,
	decodeView: (bytes) => I.ViewModel.deserialize(new BincodeDeserializer(bytes))
};
const http = encodeWith(bincode, I.serializeHttpResponse);
const rpcOut = encodeWith(bincode, I.serializeRpcResponse);
const compileOut = encodeWith(bincode, I.serializeCompileResponse);

export async function createInspect(): Promise<InspectShell> {
	await loadCore();
	return new Shell(new InspectCore(), codec, {
		Http: ({ value }) => httpGet(value.url).then(http),
		Rpc: ({ value }) => rpc(value).then(rpcOut),
		Compile: ({ value }) => compile(value).then(compileOut)
	});
}
