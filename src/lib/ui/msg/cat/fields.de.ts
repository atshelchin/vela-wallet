/**
 * Die Meldungen des Kerns, Felder: Zustandspositionen, ABI-Herkunft, Listen, Argumente, Laufzeiten
 * einer Genehmigung. Wird in `DE` (`../de.ts`) eingefügt. Diese Datei bearbeitet nur, wer die
 * deutsche Fassung schreibt (docs/locales.md).
 *
 * Eine Zustandsposition (`StatePos*`) ist eine Angabe ohne Artikel („Zustand nach Block …“): Sie
 * steht nach „Grundlage:“ und für sich allein. Die Ordnungszahl ist die Zahl allein
 * („Transaktion Nr. {nth}“). „bis“ schließt den genannten Zeitpunkt ein, wie das englische „until“.
 */
import type { MsgKey, Template } from '../types.ts';

export const DE_FIELDS = {
	StatePosFirst:
		'unmittelbar vor der ersten Transaktion (Index 0) von Block {block}: Zustand nach Block {parent} ({hash})',
	StatePosApplied:
		'unmittelbar vor Transaktion Nr. {nth} (Index {index}) von Block {block}: Zustand nach Block {parent} ({hash}), {index|one:einschließlich der früheren Transaktion des Blocks|other:einschließlich {index} früherer Transaktionen des Blocks}',
	StatePosNotApplied:
		'Zustand nach Block {parent} ({hash}), ohne {index|one:die frühere Transaktion|other:{index} frühere Transaktionen} von Block {block} (Transaktion Nr. {nth}, Index {index})',
	StatePosRunIn: 'Zustand nach Block {parent} ({hash}), ausgeführt in Block {block}',
	StatePosAfter: 'Zustand nach Block {parent} ({hash})',
	AbiNamesReproduced:
		'Die Namen von Funktion und Parametern stammen aus der ABI des Quellcodes, der von {channel} abgerufen, hier kompiliert und mit dem Code on-chain abgeglichen wurde, nicht aus einer Clear-Signing-Beschreibung.',
	AbiNamesReproducedVia:
		'Die Namen von Funktion und Parametern stammen aus der ABI der Implementierung {implementation}, also aus dem Quellcode, der von {channel} abgerufen, hier kompiliert und mit dem Code on-chain abgeglichen wurde, nicht aus einer Clear-Signing-Beschreibung.',
	AbiNamesChannel:
		'Die Namen von Funktion und Parametern stammen aus der von {channel} gelieferten ABI, allein gestützt auf die Angabe von {channel} (hier nicht kompiliert), nicht aus einer Clear-Signing-Beschreibung.',
	AbiNamesChannelVia:
		'Die Namen von Funktion und Parametern stammen aus der ABI der Implementierung {implementation}, geliefert von {channel} und allein gestützt auf die Angabe von {channel} (hier nicht kompiliert), nicht aus einer Clear-Signing-Beschreibung.',
	AbiTypesFromDatabase:
		'Die Typen der Funktion stammen aus einem zum Selektor passenden Eintrag einer Datenbank für Funktionssignaturen (4byte): keine Parameternamen, und eine andere Funktion kann denselben Selektor haben.',
	AbiFromListedCode:
		'Die Funktion stammt aus der veröffentlichten Funktionssignatur eines Smart Contracts, den Elume führt und dessen Code hier mit dem hinterlegten Code übereinstimmt.',
	AbiNotDecodedBecause: 'Der Aufruf ist nicht dekodiert: {why}.',
	NotDecodedCheckRunning: 'die Smart-Contract-Prüfung läuft noch',
	NotDecodedNoChain: 'keine Chain, in der sich der Smart Contract nachschlagen ließe',
	NotCheckedNoChain: 'keine Chain zum Nachschlagen',
	SourcesNotCheckedBecause: 'Quellcode nicht geprüft: {why}',
	NotCheckedNoCode: 'kein Code an der Adresse',
	NotCheckedUnreadable: 'der Code ließ sich nicht lesen',
	NotCheckedDelegated:
		'ein an die Adresse {delegate} delegiertes Konto (sein Code ist der Delegierungsmarker 0xef0100…): Der Quellcode des Delegierungsziels steht auf dessen eigener Karte',
	NoDescriptorNoCode:
		'die Adresse hat im gelesenen Block keinen Code: Dort läuft keine Funktion, also liest keine Beschreibung den Aufruf',
	NoDescriptorNoneRegistered: 'für diesen Smart Contract ist keine Beschreibung registriert',
	ReportScope:
		'Dies ist eine Einordnung, keine Risikobewertung. Die Einordnung zeigt, welche Art von Signatur angefragt wird, was die Anfrage wörtlich enthält, woher Quellcode und ABI des aufgerufenen Codes stammen, welche Argumente der Aufruf nach dieser ABI hat, wie eine ERC-7730-Beschreibung die Anfrage darstellt, sofern das Register eine hat, und was die Ausführung auf dem aktuellen Zustand verändert, sofern sie sich simulieren lässt. Eine Simulation zeigt diesen Zustand in diesem Block, nicht die Chain, auf die die Anfrage treffen wird; eine leere Risikoliste heißt also nicht, dass von der Anfrage kein Risiko ausgeht.',
	ListLicenceNoneStated: 'keine angegeben',
	ListLicenceNotStated: 'nicht angegeben',
	ListNoteFileNoLicence: 'die Listendatei nennt keine Lizenz',
	ListNoteRepoNoLicence: 'das Repository nennt keine Lizenz',
	ListNoteOfacNightly: 'jede Nacht aus der Liste des US-Finanzministeriums erzeugt',
	ListNoteFrozenSince: 'die Adressdatei ist seit {month} eingefroren',
	ListNoteUserAdded: 'in Ihren Einstellungen hinzugefügt',
	ListNoneEnabled: 'keine Liste ist aktiviert',
	ListsNoneOfLoaded: 'auf keiner der geladenen Listen; nicht geprüft: {missing}',
	ListCouldNotLoad: 'die Liste {title} ließ sich nicht laden ({why})',
	BasisTheChannel: 'die Quelle',
	BasisCanonicalAddress:
		'die Adresse des prüfenden Smart Contracts der Domain, aus der Anfrage gelesen, ist die kanonische Adresse von {name} (Elumes Liste; dass der Smart Contract an dieser Adresse auf dieser Chain {name} ist, wird hier nicht geprüft)',
	BasisSafeTargetCode:
		'der Code des Ziels, on-chain gelesen, hier gehasht und unter den veröffentlichten Bereitstellungen von Safe gefunden (safe-deployments, jede gegen das Mainnet geprüft); die Operation des Aufrufs aus der signierten Nachricht gelesen',
	BasisPrecompileTable:
		'Elumes Tabelle der Regeln jedes Netzwerks (simulate/chains.rs): die Precompiles des neuesten dort eingetragenen Netzwerk-Upgrades, also die von Ethereum gemäß den Execution Specs für dieses Upgrade (0x01–0x0a, BLS12-381 nach EIP-2537 0x0b–0x11, P256VERIFY 0x100), ergänzt um die eigenen Änderungen des Netzwerks; in einem Netzwerk, das die Tabelle nicht führt, nur die ursprünglichen neun',
	GapSourcifyFailed: 'Sourcify: {why}',
	GapBlockscoutFailed: 'Blockscout: {why}',
	CoversAuthorization:
		'die Autorisierung, an die Adresse {delegate} zu delegieren, im Netzwerk {chain}, Nonce {nonce}',
	CoversUserOperation: 'die UserOperation, für ihren EntryPoint {entry_point} im Netzwerk {chain}',
	DigestGapNoCalldata:
		'der Aufruf enthält keine Aufrufdaten (eine reine Wertübertragung): ERC-8213 definiert einen Hash der Aufrufdaten (Calldata-Digest) nur für nicht leere Aufrufdaten',
	LabelFunction: '{function}',
	LabelEvent: '{event}',
	LabelSlot: '{slot}',
	LabelAsset: '{asset}',
	LabelAddress: '{address}',
	ArgLargestUint: 'das größte uint{bits}',
	ArgBytes: '{n} {n|one:Byte|other:Bytes}',
	ArgBytesMaybeCall:
		'{n} {n|one:Byte|other:Bytes}; am Anfang steht {selector}, möglicherweise ein Funktionsselektor: Das kann ein Aufruf sein, hier nicht dekodiert',
	ArgBytesReadBelow: '{n} {n|one:Byte|other:Bytes}; unten gelesen',
	SchemaRouterPlan: 'Plan des Universal Router: Die Befehle laufen der Reihe nach',
	ItemParts: '{parts}',
	ItemCallTo: 'Aufruf an {target}',
	ItemDelegatecallTo: 'Delegatecall an {target}',
	ItemStaticcallTo: 'Staticcall an {target}',
	ItemTheContractItself: 'der Smart Contract selbst',
	ItemValueWei: 'Wert {wei} wei',
	ItemNoCalldata: 'keine Aufrufdaten: eine reine Übertragung',
	ItemCalldataTooShort:
		'{n} {n|one:Byte|other:Bytes} Aufrufdaten, zu kurz, um eine Funktion zu nennen',
	ItemCallsSeeSection: 'ruft {selector} auf; siehe Abschnitt „{section} › Aufruf {n}“',
	ItemMayFail: 'darf fehlschlagen, ohne den Rest rückgängig zu machen',
	ItemInputDecoded: 'Eingabe nach dem Layout des Befehls dekodiert',
	ItemSubPlan:
		'ein Unterplan aus {n} {n|one:Befehl|other:Befehlen}, aufgeführt als {number}.n',
	ItemV4Actions: 'V4-Aktionen: {actions}',
	ItemPositionManagerCall:
		'Aufrufdaten, die der Router an seinen Positionsmanager sendet, Funktion {selector}',
	ItemPositionManagerData: 'Aufrufdaten, die der Router an seinen Positionsmanager sendet',
	ItemNotInterpreted: 'nicht ausgewertet',
	ItemDoesNotDecode: 'die Eingabe lässt sich nicht dekodieren',
	RowWarnAddressName: 'Name der Adresse konnte nicht aufgelöst werden',
	RowWarnToken: 'Token konnte nicht aufgelöst werden',
	RowWarnChain: 'Angaben zur Chain konnten nicht aufgelöst werden',
	RowWarnTimestamp: 'Zeitstempel konnte nicht gelesen werden',
	RowWarnNftCollection: 'Name der NFT-Sammlung konnte nicht aufgelöst werden',
	RowWarnBlockTimestamp: 'Zeitstempel des Blocks konnte nicht aufgelöst werden',
	UntilAllowanceSpentOrRevoked: 'bis die Genehmigung aufgebraucht oder widerrufen ist',
	UntilRevoked: 'bis zum Widerruf',
	UntilSpentOrRevoked: 'bis sie aufgebraucht oder widerrufen ist',
	UntilAllowanceDoesNotExpire: 'die Genehmigung selbst läuft nicht ab',
	UntilAnyTime: 'jederzeit',
	UntilNowAndLater: 'jetzt und künftig',
	UntilRevokedBy:
		'{whose|AccountYours:bis Sie sie widerrufen|AccountTheSenders:bis der Absender sie widerruft|other:bis der Safe sie widerruft}',
	ExplorerNotKnown: 'Elume kennt für diese Chain keinen Explorer',
	NotStated: 'nicht angegeben',
	ChainSkippedFormat:
		'das Format ist keines, das Elume auswertet, oder sein Digest ließ sich nicht berechnen',
	ChainSkippedNoSigner:
		'die Anfrage nennt ihren Unterzeichner nicht, um dessen Zustand es bei diesen Abfragen geht',
	ChainSkippedNoChain:
		'die Anfrage nennt keine Chain: Geben Sie oben eine Chain-ID ein und prüfen Sie erneut',
	CreateByTheTransaction: 'CREATE durch die Transaktion selbst, von {creator}',
	CreateBy: 'CREATE durch {creator}',
	Create2By: 'CREATE2 durch {creator}, Salt {salt}',
	CreationHow: '{scheme}; Init-Code {n} {n|one:Byte|other:Bytes}, keccak {hash}',
	CreationHowSends:
		'{scheme}; Init-Code {n} {n|one:Byte|other:Bytes}, keccak {hash}; sendet {wei} wei',
	TemplateIntentIs: '{intent}'
} satisfies Partial<Record<MsgKey, Template>>;
