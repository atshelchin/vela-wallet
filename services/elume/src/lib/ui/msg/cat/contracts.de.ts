/**
 * Die Meldungen des Kerns, Smart-Contract-Prüfung: Code, Quellcode, Kompilierung, Proxy, RPC.
 * Wird in `DE` (`../de.ts`) eingefügt. Diese Datei bearbeitet nur, wer die deutsche Fassung
 * schreibt (docs/locales.md).
 *
 * Ein RPC-Name (`{rpc}`) steht im Nominativ („Ihr RPC (…)“, „das RPC-Relay von Elume“), deshalb
 * nach einem Doppelpunkt („Quelle: {rpc}“) oder als Subjekt. Eine Quellcode-Quelle (`{channel}`:
 * Sourcify, Blockscout …) ist ein Name.
 */
import type { MsgKey, Template } from '../types.ts';

export const DE_CONTRACTS = {
	ValueNone: 'nicht vorhanden',
	ValueUnknown: 'unbekannt',
	ItemList: '{items}',
	RpcNameUser: 'Ihr RPC ({host})',
	RpcNamePrivate: 'das RPC-Relay von Elume',
	RpcNamePublic: 'öffentlicher RPC ({host})',
	RpcAttemptError: '{rpc}: Fehler {code}: {message}',
	RpcAttemptFailed: '{rpc}: {reason}',
	RpcNoneKnownForChain: 'für das Netzwerk {chain} ist kein RPC bekannt: Fügen Sie einen hinzu',
	LatestBlockReadDropped: 'das Lesen des letzten Blocks wurde verworfen',
	NoRpcAnswered: 'kein RPC hat geantwortet',
	RpcAnswerUnreadable: '{error}',
	PinTxNotInBlock: 'die Transaktion ist in keinem Block',
	PinTxInGenesis: 'die Transaktion ist im Genesis-Block',
	PinNoBlock: 'der Knoten hat keinen Block geliefert',
	RpcSaid: '{rpc}: {what}',
	GetCodeNotString: 'eth_getCode hat keinen String geliefert',
	RpcAttempts: '{attempts}',
	HttpStatus: 'HTTP {status}',
	TransportSaid: '{reason}',
	BytecodeRead: '{bytes} {bytes|one:Byte|other:Bytes} (Quelle: {rpc}; nicht bewiesen)',
	BytecodeNone: 'kein Code (Quelle: {rpc}; nicht bewiesen)',
	DelegationRunsCodeOf:
		'das Konto führt den Code von {delegate} aus: {bytes} {bytes|one:Byte|other:Bytes} (Quelle: {rpc}; nicht bewiesen)',
	CheckedThroughDelegate:
		'Quellcode und ABI unten sind die des Delegierungsziels. Das Konto kann seine Delegierung später ändern; dies beschreibt sie im jetzigen Zustand.',
	CodeNotReadByAnyRpc:
		'Kein RPC hat den Code geliefert ({attempts}), daher ließ sich nichts damit vergleichen. Fügen Sie einen RPC für diese Chain hinzu, um ihn zu prüfen.',
	LocalCompileExact:
		'solc {version} im Browser hat den Code on-chain reproduziert: exakte Übereinstimmung, einschließlich Metadaten',
	LocalCompilePartial:
		'solc {version} im Browser hat den Code on-chain reproduziert: Übereinstimmung bis auf die Metadaten',
	FilledLibraryAddresses: 'Bibliotheksadressen {addresses}',
	FilledImmutables: '{n} {n|one:unveränderlicher Wert|other:unveränderliche Werte} (immutable)',
	FilledMetadataSections:
		'{n} {n|one:Metadatenabschnitt|other:Metadatenabschnitte}, lokalisiert durch eine zweite Kompilierung (der Code bettet andere Smart Contracts ein)',
	PartialMatchSourcesMayDiffer:
		'Der Code ist derselbe, aber der Quellcode kann vom bereitgestellten in Teilen abweichen, die den Code nicht verändern: Kommentare, Namen, Dateiaufbau.',
	SourcesDoNotReproduce:
		'{channel} gibt an, dieser Quellcode sei verifiziert, aber solc {version} hat ihn im Browser zu anderem Code kompiliert ({reason}). Die ABI dieser Quelle ist nur eine Angabe.',
	SourcesDoNotReproduceNoChannel:
		'die Quelle gibt an, dieser Quellcode sei verifiziert, aber solc {version} hat ihn im Browser zu anderem Code kompiliert ({reason}). Die ABI der Quelle ist nur eine Angabe.',
	SourcesNotCompiled:
		'Der Quellcode ließ sich hier nicht kompilieren: {reason}. Die ABI von {channel} ist nur eine Angabe.',
	SourcesNotCompiledNoChannel:
		'Der Quellcode ließ sich hier nicht kompilieren: {reason}. Die ABI der Quelle ist nur eine Angabe.',
	NotCompiledTakenOnWord:
		'{reason}: Die Verifizierung durch {channel} ({claim}) und die ABI stützen sich allein auf die Angabe von {channel}; hier nicht reproduziert.',
	AbiFromLocalCompile: 'aus der lokalen Kompilierung ({n} {n|one:Funktion|other:Funktionen})',
	AbiAsChannelServes:
		'so, wie {channel} sie liefert, nicht reproduziert ({n} {n|one:Funktion|other:Funktionen})',
	AbiAsTheChannelServes:
		'so, wie die Quelle sie liefert, nicht reproduziert ({n} {n|one:Funktion|other:Funktionen})',
	CompileUnavailable: 'solc konnte im Browser nicht laufen: {reason}',
	CompileSecondFailed:
		'die zweite Kompilierung, die eingebettete Metadaten lokalisiert, ist fehlgeschlagen: {reason}',
	CompileNoSources: 'die Standard-JSON-Eingabe enthält keinen Quellcode',
	CompileInputNotObject: 'die Standard-JSON-Eingabe ist kein Objekt',
	CompileSettingsNotObject: 'die Standard-JSON-Einstellungen sind kein Objekt',
	CompileOutputNotJson: 'die Compiler-Ausgabe ist kein JSON',
	CompileOutputNotObject: 'die Compiler-Ausgabe ist kein Objekt',
	CompileReportedErrors: 'der Compiler hat Fehler gemeldet: {errors}',
	CompileOutputNoContracts: 'die Compiler-Ausgabe enthält keine Smart Contracts',
	CompileOutputNoContract: 'die Compiler-Ausgabe enthält keinen Smart Contract {name}',
	CompileNoDeployedBytecode:
		'für {name} enthält die Ausgabe keinen bereitgestellten Bytecode (deployedBytecode)',
	CompileNoBytecodeObject: 'für {name} gibt es kein Bytecode-Objekt',
	CompileReferenceListUnreadable: 'eine Referenzliste ist nicht lesbar',
	CompileSourcesNotInput: 'der Quellcode der Quelle ergibt keine Compiler-Eingabe',
	CompileEditedOtherMetadata: 'die bearbeitete Kompilierung hat andere Metadatenabschnitte',
	MismatchLength: 'der neu kompilierte Code hat {compiled} Bytes, der Code on-chain {on_chain}',
	MismatchBytes: 'der neu kompilierte Code weicht vom Code on-chain ab',
	MismatchBadOutput: 'die Compiler-Ausgabe ist nicht verwendbar: {reason}',
	BadOutputLibraryNot20: 'eine Bibliotheksreferenz ist nicht 20 Bytes lang',
	BadOutputOutsideCode: 'eine Referenz zeigt außerhalb des Codes',
	BadOutputTruncatedPlaceholder: 'ein abgeschnittener Platzhalter für eine Bibliothek',
	BadOutputNotHex: 'der Bytecode ist nicht hexadezimal',
	GetCodeNotHex: 'eth_getCode hat keine Hex-Bytes geliefert',
	NotAttemptedTrustChannel:
		'Elume ist so eingestellt, dass es der Verifizierung durch die Quelle vertraut, statt selbst zu kompilieren',
	NotAttemptedNotSolidity: 'Nur Solidity-Quellcode wird lokal kompiliert',
	NotAttemptedNotRelease: 'Der Compiler ist kein Release-Build von Solidity',
	NotAttemptedNoCode:
		'Der Code on-chain ließ sich nicht lesen, daher gibt es nichts, womit verglichen werden könnte',
	ProxyNoDelegatecall:
		'nein: Der Code enthält kein DELEGATECALL und führt daher nur seinen eigenen Code aus',
	ProxyUnrecognized:
		'Der Code kann Aufrufe delegieren, aber keines der Standard-Proxy-Layouts passt (EIP-1167, EIP-7511, EIP-1967, EIP-1967-Beacon, EIP-1822, ZeppelinOS, EIP-2535, Safe, EIP-897). So sieht ein eigener Proxy aus oder Code, der an Bibliotheken delegiert. Wohin seine delegierten Aufrufe führen, wird hier nicht verfolgt (eine Simulation zeigt die, die bei ihrer Ausführung entstehen).',
	ProxyNotRead: 'Ob das ein Proxy ist, ließ sich nicht feststellen: {reason}.',
	ProxyRunsCodeOf: '{kind}: führt den Code von {implementation} aus',
	ProxyKindBeacon: 'EIP-1967-Beacon-Proxy (Beacon {beacon})',
	ProxyDiamondFacet: 'EIP-2535-Diamond: Facet für {selector} ist {implementation}',
	ProxyDiamondFacetThisCall: 'EIP-2535-Diamond: Facet für diesen Aufruf ist {implementation}',
	ProxyEvidenceEmbedded: 'die Adresse ist im Code des Proxys eingebettet',
	ProxyEvidenceSlot: 'Speicherslot {name} ({value}…), Quelle: {rpc} (nicht bewiesen)',
	ProxyEvidenceBeacon: '{slot}, dann implementation() am Beacon {beacon}',
	ProxyEvidenceFacet: 'facetAddress({selector}) am Diamond, Quelle: {rpc} (nicht bewiesen)',
	ProxyEvidenceGetter:
		'die eigene Antwort des Smart Contracts auf {getter}, Quelle: {rpc} (nicht bewiesen)',
	ProxyBeaconNoImplementation: 'der Beacon {beacon} hat kein implementation() geliefert',
	ProxyCodeNotRead: 'der Code on-chain ließ sich nicht lesen',
	UpgradeableProxyAtBlock:
		'Der Proxy speichert die Adresse des Codes, der ausgeführt wird (seine Implementierung); wer den Proxy kontrolliert, kann ihn daher jederzeit auf anderen Code umstellen. Das Folgende beschreibt ihn so, wie er im gelesenen Block war.',
	UpgradeableProxyNow:
		'Der Proxy speichert die Adresse des Codes, der ausgeführt wird (seine Implementierung); wer den Proxy kontrolliert, kann ihn daher jederzeit auf anderen Code umstellen. Das Folgende beschreibt ihn so, wie er jetzt ist.',
	ProxyDetectionAgrees: 'stimmt überein ({kind})',
	NoVerifiedSourcesFound:
		'Keine Quelle, die geantwortet hat, hat Quellcode zu diesem Code; was er tut, lässt sich daher nicht nachlesen.',
	NoVerifiedSourcesSomeNotAsked:
		'Keine Quelle, die geantwortet hat, hat Quellcode zu diesem Code; was er tut, lässt sich daher nicht nachlesen. Nicht jede Quelle konnte abgefragt werden: {channels}.',
	ChannelNoAnswerBecause: '{channel} ({reason})',
	NoSourceChannelForChain: 'Keine Quelle für Quellcode deckt diese Chain ab.',
	NoChannelUsableAnswer:
		'Keine Quelle hat eine verwertbare Antwort gegeben: {channels}. Ob verifizierter Quellcode existiert, ist unbekannt.',
	ChannelRateLimited: 'Anfragelimit erreicht',
	ChannelAnswerUnreadable: 'eine Antwort, die sich nicht lesen lässt',
	ChannelInstanceRefused: 'die Instanz hat die Anfrage abgelehnt',
	ChannelNoAnswer: 'keine Antwort',
	CalledFunctionCandidates:
		'Aus der Datenbank für Funktionssignaturen von 4byte.sourcify.dev: {list}. Jede davon ergibt den Hash {selector} (hier geprüft), aber verschiedene Funktionen können einen Selektor teilen, und nichts verbindet diesen Smart Contract mit einer von ihnen.',
	SignatureSeenVerified: '{signature} (in verifizierten Smart Contracts gesehen)',
	FourByteKnowsNone: '4byte.sourcify.dev kennt für diesen Selektor keine Funktionssignatur',
	FourByteNotAsked: '4byte.sourcify.dev konnte nicht abgefragt werden: {reason}',
	FunctionNoVerifiedSources: 'kein verifizierter Quellcode',
	FunctionNoCodeAtAddress: 'an dieser Adresse gibt es keinen Smart-Contract-Code',
	ReadAtLatestNotPosition:
		'Der Block der angefragten Position ließ sich nicht lesen ({reason}), daher wurden Code, Slots und Aufrufe dieses Smart Contracts im letzten Block gelesen: Diese Werte können vom Zustand abweichen, auf dem die Simulation läuft.',
	NoCodeAtListedAddress:
		'Elumes Tabelle führt diese Adresse als {name}, aber auf dieser Chain liegt dort kein Code: Hier ist es nicht dieser Smart Contract, und die Adresse erhält keinen Protokollnamen.',
	CodeOnFile:
		'der Code hier ist der veröffentlichte Code von {name} (sein Hash, {hash}, ist der hinterlegte)',
	CodeNotTheOneOnFile:
		'Elumes Tabelle führt diese Adresse als {name}, aber der Code hier ergibt den Hash {hash}, nicht {expected}: Es ist nicht der Code, den Elume für diesen Smart Contract auf dieser Chain hinterlegt hat.',
	ImplementationHasNoCode:
		'Der Proxy zeigt auf die Adresse {implementation}, an der es keinen Code gibt: Aufrufe an den Proxy würden nichts bewirken oder fehlschlagen.',
	StepReadingCode: 'Code on-chain wird gelesen…',
	StepAskingChannel: 'Verifizierter Quellcode wird bei {channel} angefragt…',
	StepAskingChannelImplementation:
		'Verifizierter Quellcode für die Implementierung wird bei {channel} angefragt…',
	StepCompiling:
		'{contract} wird mit solc {version} im Browser kompiliert, mit dem Quellcode von {channel}…',
	StepCompilingImplementation:
		'{contract} wird für die Implementierung mit solc {version} im Browser kompiliert, mit dem Quellcode von {channel}…',
	StepResolvingProxy: 'Es wird geprüft, ob es ein Proxy ist…',
	StepReadingImplementation: 'Code der Implementierung wird gelesen…',
	StepLookingUpSignature: 'Selektor wird auf 4byte.sourcify.dev nachgeschlagen…'
} satisfies Partial<Record<MsgKey, Template>>;
