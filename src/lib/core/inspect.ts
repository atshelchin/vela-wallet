/**
 * Shell adapter for `elume_core::inspect`. Classification, the contract
 * checks, argument decoding, simulation, ERC-7730 rendering, ERC-8176 attestation
 * checks and the sorting of their results into facts, risks and inferences
 * all happen in the core; this file only moves bytes and performs the I/O
 * the core asks for (effects.ts, solc.ts).
 */
import { startRun } from './runs.ts';
import { BincodeDeserializer, BincodeSerializer } from './generated/inspect/bincode/index.ts';
import * as I from './generated/inspect/inspect.ts';
import { cachedGet, httpGet, rpc } from './effects.ts';
import { compile } from './solc.ts';
import { Shell, encodeWith, type Codec } from './shell.svelte.ts';
import { InspectCore, loadCore } from './wasm.ts';

export type {
	AbiStanding,
	AccountKind,
	AccountRole,
	AmountRole,
	AssetRole,
	Brief,
	BriefAccount,
	BriefCondition,
	BriefId,
	BriefLine,
	BriefSlot,
	BlockRef,
	RevertKind,
	SkipReason,
	StatePosition,
	ValidationReason,
	CodeIdentity,
	CountRole,
	NeverWhy,
	PartyKnown,
	PartyRole,
	ProtocolNote,
	ProtocolNoteId,
	TextRole,
	TimeRole,
	When,
	Basis,
	ArgRow,
	CallView,
	ChainOption,
	ChainView,
	ChangeRow,
	CompileMode,
	ControlKind,
	AccountCard,
	ContractCard,
	ContractSection,
	CreationRow,
	DisplayRow,
	DisplayView,
	ErrorView,
	Fact,
	NestedItem,
	NestedView,
	Finding,
	Gist,
	GistAmount,
	GistArg,
	GistAsset,
	ArgNote,
	DecodedError,
	GistFunction,
	GistBound,
	GistItem,
	GistKind,
	GistLeg,
	GistMember,
	GistOperation,
	GistOrder,
	GistParty,
	GistRole,
	GistSection,
	GistSource,
	GistStanding,
	GistThrough,
	GistUntil,
	GistVia,
	Grant,
	Claimant,
	ControlSlot,
	ControlWrite,
	ControlEvent,
	BalanceChange,
	Provenance,
	SafeVersion,
	SafeEvidence,
	AddressKind as ProfileAddressKind,
	GapReason,
	AttemptedMovement,
	EventBalanceDifference,
	NamesFrom,
	CreatorDifference,
	Provider,
	ChangeSign,
	Proceed,
	RunConfirmation,
	ControlEventKind,
	InnerCall,
	GiveItem,
	GoPlusKind,
	Payment,
	Broadcast,
	ChainIdentity,
	ChainNameSource,
	Declaration,
	DescriptorStanding,
	Inference,
	NamedBy,
	NativeCoin,
	RequestEnvelope,
	RunOutcome,
	FlowEdge,
	FlowEnd,
	FlowKind,
	Grade,
	HeadId,
	Layer,
	LayerCounts,
	LayerGroup,
	LayerLine,
	Layers,
	NotRunReason,
	Overview,
	OverviewId,
	OverviewLine,
	OverviewPoint,
	RowPart,
	StatementRef,
	Subject,
	Identity,
	IdentityKind,
	MovementRow,
	NotYetReason,
	Profile,
	ProfileStatus,
	ProxyCard,
	ReadableSection,
	Report,
	ResultView,
	SignatureSection,
	SimulationSection,
	SourceStanding,
	Standing,
	StorageRow,
	ViewModel as InspectView
} from './generated/inspect/inspect.ts';
export type { CoreTitle, CoreTitleKind } from './generated/titles/core-titles.ts';
export {
	BRIEF_TABLE,
	COUNT_MEANING,
	HEAD_TABLE,
	OVERVIEW_TABLE
} from './generated/titles/brief-table.ts';

export const InspectEvent = {
	inputChanged: I.eventInputChanged,
	chainChanged: I.eventChainChanged,
	rpcChanged: I.eventRpcChanged,
	compileModeChanged: I.eventCompileModeChanged,
	auditorsChanged: I.eventAuditorsChanged,
	appDataChanged: I.eventAppDataChanged,
	atBlockChanged: I.eventAtBlockChanged,
	/** A transaction entered by its hash: the state its re-run reads. */
	momentChanged: (moment: 'BeforeMined' | 'Now') => I.eventMomentChanged({ kind: moment }),
	/** The address lists and GoPlus, as JSON (`{ disabled, token_lists, goplus }`; empty: the defaults). */
	listsChanged: I.eventListsChanged,
	/** Each one starts a new run (counted: `inspectionRun`), even of the same request. */
	inspect: () => {
		startRun();
		return I.eventInspect();
	},
	clear: I.eventClear
};

export { inspectionRun } from './runs.ts';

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
const cachedOut = encodeWith(bincode, (value: I.CachedResponse, serializer: BincodeSerializer) =>
	value.serialize(serializer)
);

export async function createInspect(): Promise<InspectShell> {
	await loadCore();
	return new Shell(new InspectCore(), codec, {
		Http: ({ value }) => httpGet(value.url).then(http),
		Cached: ({ value }) =>
			cachedGet(value).then((a) =>
				cachedOut(new I.CachedResponse(a.response, a.fetched_at, a.stale_because))
			),
		Rpc: ({ value }) => rpc(value).then(rpcOut),
		Compile: ({ value }) => compile(value).then(compileOut)
	});
}
