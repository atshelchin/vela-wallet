/**
 * Der deutsche Text jeder Meldungs-ID des Kerns (core round 24): für Leserinnen und Leser mit einer
 * Krypto-Wallet, in schlichten Sätzen und mit den Begriffen des Glossars. Die Bedeutung ist die der
 * englischen Vorlage des Kerns: was gelesen wurde, was nicht geprüft ist, wessen Angabe es ist, was
 * nicht ermittelt ist – nicht stärker und nicht schwächer. Die Slots sind dieselben (`msg.spec.ts`
 * vergleicht sie). Ein Zitat setzt der Renderer in Anführungszeichen; eine Vorlage setzt keine
 * eigenen um einen Slot, außer wo die englische es tut.
 *
 * Ein Wert wird nie gebeugt: Das deutsche Wort davor trägt den Fall („im Netzwerk {network}“, „an
 * die Adresse {address}“), und kein Artikel steht direkt vor einem Slot. Eingebettete Angaben
 * (`Rpc*`, `NetworkById`) stehen im Nominativ und deshalb als Subjekt oder nach einem Doppelpunkt.
 * Satzanfänge mit „Sie“/„Ihr“ für etwas anderes als die Leserin oder den Leser werden vermieden.
 */
import type { Templates } from './types.ts';
import { DE_CONTRACTS } from './cat/contracts.de.ts';
import { DE_SIMULATION } from './cat/simulation.de.ts';
import { DE_REPORT } from './cat/report.de.ts';
import { DE_BASIS } from './cat/basis.de.ts';
import { DE_TITLES } from './cat/titles.de.ts';
import { DE_ROWS } from './cat/rows.de.ts';
import { DE_SIGNATURE } from './cat/signature.de.ts';
import { DE_FIELDS } from './cat/fields.de.ts';

const NO_EFFECTS =
	'Weder ein Erfolg noch ein Fehlschlag lässt sich zeigen, daher werden auch keine Auswirkungen gezeigt.';

export const DE = {
	...DE_CONTRACTS,
	...DE_SIMULATION,
	...DE_REPORT,
	...DE_SIGNATURE,
	...DE_ROWS,
	...DE_BASIS,
	...DE_TITLES,
	...DE_FIELDS,
	// --- Die Anfrage ---
	MethodNotStated: 'nicht angegeben: Die Anfrage hat keine JSON-RPC-Hülle',
	EnvelopeReadAsBatch:
		'keine: gelesen als Parameter von wallet_sendCalls (ein Bündel von Aufrufen, EIP-5792), weil die Anfrage {fields} enthält',
	UnknownObjectFields:
		'Das Objekt hat kein Feld „method“ und ist weder eine Transaktion ({{"to", "data", "value", …}}) noch ein Bündel von Aufrufen (wallet_sendCalls: {{"calls", …}}), eine strukturierte EIP-712-Nachricht ({{"types", "primaryType", "domain", "message"}}), eine ERC-4337-UserOperation ({{"sender", "nonce", "callData", …}}) oder eine Safe-Transaktion, wie Safe sie exportiert. Seine Felder: {fields}.',
	ChosenChainDiffers:
		'Die Anfrage nennt die Chain {request}; Sie haben die Chain {chosen} gewählt. Gelesen und simuliert wird die Anfrage auf der Chain {request}, an die die Wallet sie senden würde.',
	// --- Bündel von Aufrufen (EIP-5792) ---
	BatchNoCalls: 'Das Bündel enthält keine Aufrufe: „calls“ ist leer.',
	BatchCallsNotList: '„calls“ muss eine Liste von Aufrufen sein.',
	BatchCallNotObject: 'Aufruf {call} ist kein Objekt mit „to“, „data“ oder „value“.',
	BatchCallEmpty:
		'Aufruf {call} hat weder einen Empfänger („to“) noch Daten („data“): Es gibt nichts zu senden.',
	BatchAtomicNotBool: '„atomicRequired“ muss true oder false sein.',
	BatchChainsDiffer:
		'Die Aufrufe nennen verschiedene Chains ({first} und {second}); eine Anfrage wird auf einer einzigen Chain gesendet.',
	BatchUnknownField:
		'Das Objekt hat „calls“ wie ein Bündel von Aufrufen (wallet_sendCalls), aber auch „{field}“, das ein Bündel nicht hat.',
	BatchPreparedCalls:
		'Das Objekt hat „calls“ und „key“: Das ist wallet_prepareCalls aus ERC-7836, das Aufrufe für eine spätere Signatur vorbereitet; Elume liest das noch nicht.',
	BatchAtomic:
		'{n|one:Die Wallet muss den Aufruf als Ganzes ausführen: Er wird ganz oder gar nicht wirksam, und dazwischen läuft nichts anderes.|other:Die Wallet muss alle {n} Aufrufe gemeinsam ausführen: Entweder werden alle wirksam oder keiner, und dazwischen läuft nichts anderes.}',
	BatchNotAtomic:
		'{n|one:Die Wallet darf den Aufruf einzeln senden.|other:Die Wallet darf alle {n} Aufrufe einzeln senden: Schlägt einer fehl, können die vorherigen bereits wirksam geworden sein.}',
	BatchAtomicityNotStated:
		'Die Anfrage sagt nicht, ob die Aufrufe gemeinsam ausgeführt werden müssen.',
	BatchExecutionUndetermined:
		'Wie die Wallet das Bündel ausführt (als eine Transaktion über den eigenen Code des Kontos oder als mehrere Transaktionen), entscheiden die Wallet und das Konto, nicht diese Anfrage.',
	BatchVersionUnknown:
		'{version}: keine Version, die Elume kennt (1.0, 2.0.0); die Felder werden wie in 2.0.0 gelesen',
	CapabilityPaymaster:
		'Die Gebühr kann jemand anderes zahlen: Die Anfrage bittet die Wallet, den Paymaster unter {host} zu nutzen (ERC-7677). Wer zahlt und zu welchen Bedingungen, ist Sache der Wallet und dieses Dienstes; das wird nicht simuliert.',
	CapabilityPaymasterNoHost:
		'Die Gebühr kann jemand anderes zahlen: Die Anfrage bittet die Wallet, einen Paymaster zu nutzen (ERC-7677). Wer zahlt und zu welchen Bedingungen, ist Sache der Wallet und dieses Dienstes; das wird nicht simuliert.',
	CapabilityOptional:
		'Die Anfrage fragt nach der Wallet-Funktion {name}, als optional markiert: Eine Wallet, die sie nicht hat, darf sie ignorieren.',
	CapabilityRequired:
		'Die Anfrage verlangt die Wallet-Funktion {name}: Eine Wallet, die sie nicht unterstützt, muss die gesamte Anfrage ablehnen (EIP-5792). Was die Funktion bewirkt, ist hier nicht modelliert.',
	BatchRunInOrder:
		'Die Aufrufe werden der Reihe nach simuliert; jeder sieht, was die vorherigen verändert haben.',
	BatchRunAccountNoCode:
		'Ausgeführt als {n} {n|one:Transaktion, die das Konto sendet|other:Transaktionen, die das Konto nacheinander sendet}; bei jedem Aufruf ist der Absender (msg.sender) das Konto. Um sie gemeinsam auszuführen, müsste eine Wallet dieses Konto zuerst umstellen (EIP-7702); diese Umstellung ist nicht Teil dieser Anfrage und wird nicht simuliert.',
	BatchRunAccountDelegated:
		'Das Konto führt per Delegierung den Code der Adresse {delegate} aus. Die Aufrufe werden so ausgeführt, als sende das Konto sie direkt; dieser Code, über den die Wallet sie ausführen würde, läuft nicht und kann Prüfungen oder Auswirkungen hinzufügen, die hier nicht gezeigt werden.',
	BatchRunAccountContract:
		'Das Konto ist ein Smart Contract (ein Smart-Konto). Die Aufrufe werden so ausgeführt, als sende es jeden selbst; tatsächlich führt sein eigener Code sie aus und kann Prüfungen, Gebühren oder Auswirkungen hinzufügen, die hier nicht gezeigt werden.',
	BatchRunAccountNotRead:
		'Jeder Aufruf wird der Reihe nach so ausgeführt, als sende das Konto ihn selbst (msg.sender und tx.origin sind das Konto). Ob das Konto ein gewöhnliches Konto, ein delegiertes Konto oder ein Smart Contract ist, wurde nicht gelesen: Ein Smart-Konto oder eine Wallet mit EIP-7702 führt ein Bündel über Code aus, der Prüfungen oder Auswirkungen hinzufügen kann, die hier nicht gezeigt werden.',
	BatchCapabilitiesNotRun:
		'Die Wallet-Funktionen, die die Anfrage verlangt ({names}), werden nicht ausgeführt.',
	RunStoppedInBuiltin: `Die Simulation hielt bei der Adresse {address} an, deren Code in diesem Netzwerk für eine integrierte Funktion steht, die Elume nicht ausführt. ${NO_EFFECTS}`,
	RunStoppedInNamedBuiltin: `Die Simulation hielt bei der Adresse {address} an; dort liegt in diesem Netzwerk {builtin}: eine integrierte Funktion, die Elume nicht ausführt. ${NO_EFFECTS}`,
	RunStoppedAtReservedAddress: `Die Simulation hat die Adresse {address} aufgerufen, die keinen Code hat und kein Ethereum-Precompile ist: In diesem Netzwerk kann dort eine integrierte Funktion liegen, die Elume nicht ausführt. ${NO_EFFECTS}`,
	RunUsedAbsentOpcode: `Die Simulation hat den Opcode {opcode} ausgeführt, den es in diesem Netzwerk nicht gibt; Elume hat ihn so ausgeführt wie Ethereum. ${NO_EFFECTS}`,
	RunReadUnknownValue: `Die Simulation hat den Wert von {opcode} gelesen, den Elume für dieses Netzwerk nicht kennt. ${NO_EFFECTS}`,
	RunOutcomeInconclusive: 'nicht eindeutig: weder Erfolg noch Fehlschlag',
	RunOutcomeNotRun: 'nicht ausgeführt: Ein früherer Aufruf war nicht erfolgreich',
	RunOutcomeSucceeds: 'erfolgreich',
	RunUsedOpcodeNotModelled: `Die Simulation hat den Opcode {opcode} mit einem Wert ausgeführt; dieses Netzwerk prüft und protokolliert das auf eigene Weise, und Elume modelliert das nicht. ${NO_EFFECTS}`,
	RunReadL1BlockHash: `Die Simulation hat BLOCKHASH gelesen; in diesem Netzwerk liefert es die Block-Hashes von Ethereum, so wie ArbOS sie führt, und Elume modelliert das nicht. ${NO_EFFECTS}`,
	RunUsedMissingNativeCoin: `Die Simulation bewegt oder liest die native Währung, die es in diesem Netzwerk nicht gibt: Das Netzwerk lehnt Wertübertragungen ab und liest jedes Guthaben als 0. ${NO_EFFECTS}`,
	RunPrecompileInputTooLarge: `Die Simulation hat dem Precompile {address} eine Eingabe von {length} Bytes übergeben, mehr als dieses Netzwerk dort annimmt ({max} Bytes): On-chain kann das fehlschlagen, wo die Simulation von Elume es nicht tut. ${NO_EFFECTS}`,
	RunValueRefused: `Die Simulation bewegt native USDC zur Adresse {address} oder von ihr weg, was dieses Netzwerk ablehnt (die Nulladresse oder ein Konto auf seiner Sperrliste). ${NO_EFFECTS}`,
	RunBelowReserve: `Die Simulation lässt der Adresse {address}, nachdem sie ihre MON ausgegeben hat, weniger als 10 MON übrig; nach der Reserveguthaben-Regel von Monad kann die Transaktion dadurch fehlschlagen (Revert). ${NO_EFFECTS}`,
	RunGasAboveUnconfirmedCap: `Die Anfrage gibt {gas} Gas an, mehr als das Limit von {cap}, das Elume für dieses Netzwerk je Transaktion annimmt; dieses Limit ist nicht anhand der Quellen des Netzwerks bestätigt: Ob das Netzwerk die Transaktion ablehnt, ist nicht bekannt. ${NO_EFFECTS}`,
	NetworkRules:
		'Die eigenen Regeln des Netzwerks {network} in diesem Block, wie Elumes Tabelle sie führt: {fork}, auf Grundlage der Ethereum-Regeln {spec}. Hier nicht modelliert: {gaps}.',
	NetworkRulesComplete:
		'Die eigenen Regeln des Netzwerks {network} in diesem Block, wie Elumes Tabelle sie führt: {fork}, auf Grundlage der Ethereum-Regeln {spec}. Nichts, was die Tabelle als abweichend aufführt, fehlt hier.',
	NetworkRulesReplayed:
		'Die eigenen Regeln des Netzwerks {network} in diesem Block, wie Elumes Tabelle sie führt: {fork}, auf Grundlage der Ethereum-Regeln {spec}. {n|one:Eine Stichprobentransaktion des Netzwerks, nachgespielt mit seinen eigenen Traces (November 2026), lieferte|other:{n} Stichprobentransaktionen des Netzwerks, nachgespielt mit seinen eigenen Traces (November 2026), lieferten jeweils} denselben Status, dasselbe Ausführungsgas, dieselben Logs und Zustandsänderungen wie die Chain, abgesehen von den Gebühren. Hier nicht modelliert: {gaps}.',
	NetworkRulesBuiltinsReplayed:
		'Die eigenen Regeln des Netzwerks {network} in diesem Block, wie Elumes Tabelle sie führt: {fork}, auf Grundlage der Ethereum-Regeln {spec}, wobei die integrierten Funktionen des Netzwerks für die native Währung hier ausgeführt werden. {n|one:Eine seiner Transaktionen (ganze Blöcke, Stichprobe aus dem November 2026), anhand der Belege der Chain nachgespielt, lieferte|other:{n} seiner Transaktionen (ganze Blöcke, Stichprobe aus dem November 2026), anhand der Belege der Chain nachgespielt, lieferten jeweils} denselben Status, dasselbe verbrauchte Gas und dieselben Logs wie die Chain, und das native Guthaben jedes Kontos am Ende seines Blocks stimmte überein, abgesehen von den Gebühren. Hier nicht modelliert: {gaps}.',
	NetworkRulesBuiltinsUnreplayed:
		'Die eigenen Regeln des Netzwerks {network} in diesem Block, wie Elumes Tabelle sie führt: {fork}, auf Grundlage der Ethereum-Regeln {spec}, wobei die integrierten Funktionen des Netzwerks für die native Währung hier von Code ausgeführt werden, der nur anhand der Belege des Testnetzes nachgespielt wurde, nicht anhand der Belege dieses Netzwerks. Hier nicht modelliert: {gaps}.',
	NetworkRulesUnknown:
		'Die aktuellen Regeln von Ethereum ({fork}, auf Grundlage von {spec}): Elume kennt die Regeln der Chain {chain} nicht; wo sie abweichen (Gaskosten, Gebühren, integrierte Funktionen, was Blockwerte liefern), entspricht das gezeigte Ergebnis womöglich nicht dem, was dieses Netzwerk tut.',
	NetworkRulesUnknownAtBlock:
		'Die aktuellen Regeln von Ethereum ({fork}, auf Grundlage von {spec}): Elumes Tabelle führt die Regeln des Netzwerks {network} erst ab einem späteren Block; wo sie abweichen, entspricht das gezeigte Ergebnis womöglich nicht dem, was dieses Netzwerk getan hat.',
	RulesUnconfirmed:
		'Nicht anhand der eigenen Quellen des Netzwerks {network} bestätigt; die Simulation kann daher von der Chain abweichen bei: {items}.',
	// --- Teile, die andere Sätze einbetten ---
	InCode: '{ident}',
	// --- Darstellung nach ERC-7730 ---
	DescriptorInRegistry: '{path} im offiziellen Register',
	DescriptorInRegistryViaImplementation:
		'{path} im offiziellen Register, an die Implementierung des Proxys gebunden (siehe die Smart-Contract-Prüfung)',
	DescriptorNoneFoundNoReason: 'keine gefunden',
	DescriptorNoneForAddress:
		'keine gefunden: keine Beschreibung für das Netzwerk {chain} und die Adresse {address}',
	DescriptorNoneUnsupportedDomain:
		'nicht abgefragt: Beschreibungen werden nur für EIP-712-Nachrichten abgefragt, deren Domain chainId und verifyingContract enthält',
	RenderedWithErc20Template:
		'Das Register hat keine Beschreibung für diesen Smart Contract, aber der Funktionsselektor gehört zu ERC-20, daher werden die Argumente als ERC-20-Aufruf gezeigt. Ein Selektor umfasst nur 4 Bytes: Ob sich dieser Smart Contract wie ein Standard-Token verhält, ist nicht bestätigt.',
	TemplateSaysWithFields:
		'„{intent}“, mit den Feldern unten: die Argumente, dekodiert als die ERC-20-Funktion, die der Selektor nennt. Was der Aufruf wirklich tut, entscheidet der Code des Smart Contracts.',
	TemplateSays:
		'„{intent}“: die Argumente, dekodiert als die ERC-20-Funktion, die der Selektor nennt. Was der Aufruf wirklich tut, entscheidet der Code des Smart Contracts.',
	DescriptorSaysWithFieldsAttested:
		'„{intent}“, mit den Feldern unten. Das ist die Angabe des Verfassers der Beschreibung, auf die Argumente der Anfrage abgebildet; sie ist nicht aus dem Code des Smart Contracts abgeleitet, allerdings hat ein Auditor, dem Sie vertrauen, die Beschreibung attestiert.',
	DescriptorSaysAttested:
		'„{intent}“. Das ist die Angabe des Verfassers der Beschreibung, auf die Argumente der Anfrage abgebildet; sie ist nicht aus dem Code des Smart Contracts abgeleitet, allerdings hat ein Auditor, dem Sie vertrauen, die Beschreibung attestiert.',
	DescriptorSaysWithFields:
		'„{intent}“, mit den Feldern unten. Das ist die Angabe des Verfassers der Beschreibung, auf die Argumente der Anfrage abgebildet; sie ist nicht aus dem Code des Smart Contracts abgeleitet, und kein Auditor, dem Sie vertrauen, hat sie attestiert.',
	DescriptorSays:
		'„{intent}“. Das ist die Angabe des Verfassers der Beschreibung, auf die Argumente der Anfrage abgebildet; sie ist nicht aus dem Code des Smart Contracts abgeleitet, und kein Auditor, dem Sie vertrauen, hat sie attestiert.',
	NamesShownForAddresses:
		'Namen und Symbole von Token stammen aus den eigenen Smart Contracts der Token, ENS-Namen aus Reverse-Einträgen, die in Vorwärtsrichtung geprüft wurden: Ein Smart Contract kann sich beliebig nennen. Neben jedem Namen steht die Adresse.',
	DescriptorAttested:
		'{auditor} hat diese Beschreibung attestiert (UID {uid}): Die Signatur führt auf den Auditor zurück, deckt den Hash der Beschreibung so ab, wie sie hier dargestellt wird, und ist auf EAS nicht widerrufen',
	NoTrustedAuditors:
		'In Ihren Einstellungen ist kein Auditor hinterlegt, daher wurde nicht geprüft, ob jemand für diese Beschreibung bürgt. Betrachten Sie die Darstellung als Vorschau: Fügen Sie die Adresse eines Auditors hinzu, um dessen Attestierungen zu prüfen.',
	DescriptorKeyDiffers:
		'Der Formatschlüssel der Beschreibung ist {key}, die Funktion der verifizierten ABI ist {abi}: derselbe Selektor mit anderen Typen. Die Beschreibung zeigt diese Bytes also als etwas, das sie nicht sind.',
	RenderingMisreads:
		'{path}: Die Engine der Beschreibung hat {shown} gelesen, eine strikte Dekodierung liest {strict}.',
	UnshownArgumentsInMessage:
		'{paths} {n|one:steht in der Nachricht, wird von der Beschreibung aber weder angezeigt noch als verborgen markiert|other:stehen in der Nachricht, werden von der Beschreibung aber weder angezeigt noch als verborgen markiert}.',
	UnshownArgumentsInCall:
		'{paths} {n|one:steht im Aufruf, wird von der Beschreibung aber weder angezeigt noch als verborgen markiert|other:stehen im Aufruf, werden von der Beschreibung aber weder angezeigt noch als verborgen markiert}; die dekodierten Argumente in der Smart-Contract-Prüfung zeigen jedes davon.',
	CoverageButTrailing:
		'jedes Argument {whole:gen} wird von der Beschreibung angezeigt oder als verborgen markiert; keine Darstellung zeigt die folgenden {bytes} {bytes|one:Byte|other:Bytes}',
	TrailingBytesNoRendering:
		'{bytes} {bytes|one:Byte der Aufrufdaten folgt|other:Bytes der Aufrufdaten folgen} auf alle Argumente, die die Darstellung liest: Der Code an der Adresse kann sie lesen, und nichts hier zeigt, was sie enthalten.',
	CoverageComplete:
		'jedes Argument {whole:gen} wird von der Beschreibung angezeigt oder als verborgen markiert',
	HiddenOnPurpose:
		'{paths}: vom Verfasser der Beschreibung als nie sichtbar markiert, weil er sie nicht für zeigenswert hielt.',
	// --- Karten: Code, Quellcode, Namen, Profile ---
	CardHasCode: '{address}: hat Code',
	CardNoCode: '{address}: kein Code',
	HasCode: 'hat Code',
	NoCode: 'kein Code',
	SourcesReproduced: 'Quellcode hier reproduziert',
	ChannelServesSources: '{channel} liefert verifizierten Quellcode',
	NoVerifiedSources: 'kein verifizierter Quellcode gefunden',
	SourcesNotCheckedNoCode: 'Quellcode nicht geprüft: kein Code an der Adresse',
	SourcesNotCheckedUnreadable: 'Quellcode nicht geprüft: Der Code ließ sich nicht lesen',
	SourcesNotCheckedDelegated:
		'Quellcode nicht geprüft: ein an die Adresse {delegate} delegiertes Konto (sein Code ist der Delegierungsmarker 0xef0100…): Der Quellcode des Delegierungsziels steht auf dessen eigener Karte',
	Name: '{name}',
	ProfileNotAskedNoExplorer: 'nicht abgefragt: Elume kennt für diese Chain keinen Explorer',
	ProfileAskedNoAnswerYet: 'abgefragt ({url}), noch keine Antwort',
	ProfileAnswered: 'beantwortet ({url})',
	ProfileAskedNoUsableAnswer: 'abgefragt ({url}), keine verwertbare Antwort',
	ProfileAskedHttp: 'abgefragt ({url}), keine verwertbare Antwort: HTTP {status}',
	// --- Listen ---
	OnBlockList:
		'diese Adresse steht auf der Liste {title}, einer von {publisher} veröffentlichten Sperrliste (Eintrag: {entry})',
	TokenListNamesTokenWithDecimals:
		'die Liste {title} von {publisher} führt diese Adresse als Token {token} ({decimals} {decimals|one:Dezimalstelle|other:Dezimalstellen})',
	TokenListNamesTokenWithDecimalsS:
		'die Liste {title} von {publisher} führt diese Adresse als Token {token} ({decimals} {decimals|one:Dezimalstelle|other:Dezimalstellen})',
	TokenListNamesToken: 'die Liste {title} von {publisher} führt diese Adresse als Token {token}',
	TokenListNamesTokenS: 'die Liste {title} von {publisher} führt diese Adresse als Token {token}',
	AllowListNames: 'die Liste {title} von {publisher} führt diese Adresse als {entry}',
	AllowListNamesS: 'die Liste {title} von {publisher} führt diese Adresse als {entry}',
	OnNoList: 'auf keiner Liste',
	ListNotLoaded: 'nicht geprüft: Die Liste {title} ließ sich nicht laden ({why})',
	ListNotFetchedYet: 'noch nicht abgerufen',
	ListNotFetchedForChain: 'für das Netzwerk {chain} nicht abgerufen',
	ListTooManyEntries: 'mehr als {n} Einträge',
	ListFileHttp: '{file}: HTTP {status}',
	ListFileTooLarge: '{file}: über der Größengrenze',
	ListFileNotJson: '{file}: kein JSON',
	ListFileFailed: '{file}: {reason}',
	// --- Digests ---
	DigestOf: '{digest} ({covers})',
	CoversCalldataTo: 'die Aufrufdaten (an {to}), {bytes} {bytes|one:Byte|other:Bytes}',
	CoversCalldataCreation:
		'die Aufrufdaten (Erstellung eines Smart Contracts), {bytes} {bytes|one:Byte|other:Bytes}',
	CoversCallTo: 'Aufruf {n} (an {to}), {bytes} {bytes|one:Byte|other:Bytes}',
	CoversCallCreation:
		'Aufruf {n} (Erstellung eines Smart Contracts), {bytes} {bytes|one:Byte|other:Bytes}',
	CoversTypedData: 'die strukturierten Daten',
	CoversMessage: 'die Nachricht, {bytes} {bytes|one:Byte|other:Bytes}',
	// --- Zeiten ---
	TimeAt: '{time} ({unix})',
	TimeLargestDate: '{time} ({unix}, das größte uint{bits}: ein Datum, nicht „nie“)',
	TimeNeverLargest: 'nie (das größte uint{bits})',
	TimeNeverInPractice: '{time} ({unix}): praktisch nie',
	TimeBeyond9999: '{n}, nach dem Jahr 9999: praktisch nie',
	// --- Was ein Aufruf nach seinem Selektor gewährt ---
	RawUnitsUnlimitedInEffect: '{n}, faktisch unbegrenzt (2^128 kleinste Einheiten oder mehr)',
	RawUnits: '{n} (in kleinsten Einheiten)',
	ExpiresEndOfBlock: 'das Ende des Blocks, in dem die Genehmigung gesetzt wird (expiration 0)',
	Permit2At: 'Permit2 ({address})',
	NotPermit2At:
		'{address} (mit den Funktionen von Permit2, aber nicht die kanonische Adresse von Permit2)',
	DelegateScopeComet:
		'in Compound III (Comet; allow liegt in der Erweiterung CometExt) darf ein Manager den Basiswert und das Collateral des Kontos abheben und übertragen sowie Kredit zulasten des Kontos aufnehmen (hasPermission von Comet).',
	DelegateScopeMorpho:
		'in Morpho Blue darf eine autorisierte Adresse für das Konto abheben, Kredit aufnehmen und Collateral abziehen (_isSenderAuthorized von Morpho).',
	DelegateScopeAave:
		'in Aave V3 darf der Delegierte zulasten der Kreditlinie des Delegierenden leihen, bis zu dem signierten Betrag (Kreditdelegierung): Die Schuld trägt der Delegierende.',
	DelegateScopeUnknown:
		'was ein Delegierter dort darf (leihen, einlösen, Positionen verschieben), entscheidet der Code dort.',
	SetsAllowance:
		'Setzt die Genehmigung für {spender} über die Token des Absenders beim Smart Contract {contract} auf {amount}: Danach kann {spender} diese Token jederzeit übertragen, bis die Genehmigung aufgebraucht oder widerrufen ist.',
	RaisesAllowance:
		'Erhöht die Genehmigung für {spender} über die Token des Absenders beim Smart Contract {contract} um {amount}: Danach kann {spender} diese Token jederzeit übertragen, bis die Genehmigung aufgebraucht oder widerrufen ist.',
	ApprovesCollection:
		'Erlaubt {operator}, jeden Token zu übertragen, den der Absender beim Smart Contract {contract} hält, jetzt und künftig, bis zum Widerruf.',
	MakesOwner:
		'Macht {owner} zum Inhaber von {contract}: Was der Inhaber dort darf (den Smart Contract per Upgrade ändern, seine Parameter setzen, bewegen, was er hält), entscheidet der Code des Smart Contracts.',
	PointsAtNewCode:
		'Stellt {contract} auf neuen Code um ({code}): Von da an bestimmt dieser Code, was {contract} tut.',
	MakesAdmin:
		'Macht {admin} zum Admin von {contract}; der Admin kann den Smart Contract per Upgrade ändern.',
	CreditDelegation:
		'Erlaubt {delegatee}, bis zu {amount} des Basiswerts dieses Schuldtokens zulasten der Kreditlinie des Absenders zu leihen (Kreditdelegierung in Aave V3, approveDelegation bei {contract}, wie DebtTokenBase von Aave es definiert): Die Schuld trägt der Absender, die geliehenen Vermögenswerte gehen an {delegatee}.',
	SubmitsDelegateSignature:
		'Reicht die Signatur von {owner} ein; damit darf {who} bei {contract} für dieses Konto handeln ({function}): {scope}',
	GrantsDelegate: 'Erlaubt {who}, bei {contract} für den Absender zu handeln ({function}): {scope}',
	GrantsRole:
		'Gibt {who} die Rolle {role} bei {contract}: Was die Rolle erlaubt, entscheidet der Code des Smart Contracts.',
	SendsRawUnits:
		'Sendet {n} {n|one:kleinste Einheit|other:kleinste Einheiten} des Tokens beim Smart Contract {contract} an {recipient}.',
	SetsAllowanceByPermit:
		'Setzt die Genehmigung für {spender} über {senders|true:die Token des Absenders|false:die Token von {owner} (nicht die des Absenders)} beim Smart Contract {contract} auf {amount}, mit einer Permit-Signatur von {owner} ({usable}): Danach kann {spender} diese Token jederzeit übertragen, bis die Genehmigung aufgebraucht oder widerrufen ist.',
	SetsAllowanceByDaiPermit:
		'Setzt die Genehmigung für {spender} über {senders|true:die Token des Absenders|false:die Token von {owner} (nicht die des Absenders)} beim Smart Contract {contract} auf {amount}, mit einer Permit-Signatur von {owner} ({usable}; das allowed-Permit von DAI, unbegrenzt): Danach kann {spender} diese Token jederzeit übertragen, bis die Genehmigung aufgebraucht oder widerrufen ist.',
	UsableAnyTimeDai:
		'jederzeit verwendbar: Bei DAI bedeutet eine Ablaufzeit von 0, dass die Signatur nie abläuft',
	UsableUntil: 'verwendbar bis {time}',
	SelfPermit:
		'Lässt {contract} die Permit-Signatur des Absenders (selfPermit) beim Token {token} einreichen: Die Genehmigung für {contract} über die Token des Absenders dort beträgt danach {amount}, bis sie aufgebraucht oder widerrufen wird.',
	SelfPermitIfNecessary:
		'Lässt {contract} die Permit-Signatur des Absenders (selfPermit) beim Token {token} einreichen: Die Genehmigung für {contract} über die Token des Absenders dort beträgt danach {amount}, bis sie aufgebraucht oder widerrufen wird (IfNecessary: nur, wenn die bestehende Genehmigung darunter liegt; sonst wird nichts eingereicht, und die Genehmigung bleibt, wie sie ist).',
	Permit2Approves:
		'Erlaubt {spender}, über {permit2} bis zu {amount} der Token des Absenders beim Token {token} zu übertragen{until|TimeNeverLargest:; Ablaufzeit: {until}|other:, bis zum {until}}. Permit2 überträgt einen Token nur, wenn der Absender Permit2 für diesen Token genehmigt hat.',
	Permit2SubmitsPermit:
		'Reicht eine von {owner} signierte Permit-Signatur ({deadline|TimeNeverLargest:Ablaufzeit: {deadline}|other:verwendbar bis zum {deadline}}) bei {permit2} ein: {spender} darf danach von {senders|true:den Token des Absenders|false:den Token von {owner} (nicht denen des Absenders)} Folgendes übertragen: {allowances}. Permit2 überträgt einen Token nur, wenn sein Inhaber Permit2 für diesen Token genehmigt hat.',
	UpToAtUntil:
		'bis zu {amount} beim Token {token}{until|TimeNeverLargest:; Ablaufzeit: {until}|other:, bis zum {until}}',
	Permit2MovesUnderAllowances:
		'Lässt {permit2} im Rahmen der Genehmigungen, die Permit2 für den Aufrufer hält, Folgendes übertragen: {moves}.',
	Permit2MovesBySignature:
		'Lässt {permit2} mit einer Signatur des Inhabers der Token Folgendes übertragen: {moves}.',
	MovesFromSender: '{amount} des Tokens {token} vom Absender an {to}',
	MovesFrom: '{amount} des Tokens {token} von {from} an {to}',
	MovesAt: 'Überträgt {what} von {from} an {to} beim Smart Contract {contract}.',
	AmountOfTokenId: '{n} von Token-ID {id}',
	TokenId: 'Token-ID {id}',
	RawUnitsOrTokenId: '{id} in kleinsten Einheiten (oder Token-ID {id})',
	BySelector:
		'{what} Die Funktion wird anhand ihres 4-Byte-Selektors als {signature} erkannt; eine andere Funktion könnte denselben Selektor haben, und was sie tut, entscheidet der Code ihres Smart Contracts.',
	InCallsBySelector:
		'In {path}: {what} Die Funktion wird anhand ihres 4-Byte-Selektors als {signature} erkannt; eine andere Funktion könnte denselben Selektor haben, und was sie tut, entscheidet der Code ihres Smart Contracts.',
	InnerCall: 'innerer Aufruf {n} ({signature})',
	// --- Form der Anfrage ---
	AddressIfIncluded: '{address} (falls die Transaktion aufgenommen wird)',
	CreateAddressNoSender: 'unbekannt: Die Anfrage nennt keinen Absender',
	CreateAddressNoNonce:
		'unbekannt: Die Adresse hängt von der Nonce ab, die die Anfrage der Wallet überlässt',
	PlainTransferByShape:
		'Es gibt keine Aufrufdaten, daher wird keine Funktion genannt. Ist der Empfänger ein Smart Contract, läuft trotzdem dessen receive- oder fallback-Code; das wurde nicht geprüft.',
	CallsFunctionOn:
		'Ruft die Funktion {selector} bei {to} auf. Die Smart-Contract-Prüfung unten erkennt die Funktion und dekodiert ihre Argumente, soweit möglich; der Abschnitt ERC-7730 zeigt, wie eine Beschreibung sie darstellt, sofern es eine gibt.',
	CallsFunctionOnRecipient:
		'Ruft die Funktion {selector} beim Empfänger auf. Die Smart-Contract-Prüfung unten erkennt die Funktion und dekodiert ihre Argumente, soweit möglich; der Abschnitt ERC-7730 zeigt, wie eine Beschreibung sie darstellt, sofern es eine gibt.',
	CallWithoutSelector:
		'Die Aufrufdaten sind kürzer als 4 Bytes und nennen daher keine Funktion; der fallback-Code des Empfängers würde sie erhalten.',
	DeploymentInitCode:
		'Es gibt keinen Empfänger, daher dienen die Aufrufdaten als Init-Code für einen neuen Smart Contract. Was dieser Smart Contract tut, wurde nicht untersucht.',
	// --- Die Zusammenfassung ---
	NotReducedToItems:
		'Das lässt sich nicht auf die Einträge der Zusammenfassung aufschlüsseln: Der vollständige Bericht unten sagt, was darüber bekannt ist.',
	ItemsFromRequestData:
		'Die Simulation zeigt es nicht; die Einträge hier sind also das, was die Daten der Anfrage nennen, nicht das, was ihre Ausführung zeigt.',
	BackNotSplitPerItem:
		'Die Order gibt {given} {given|one:Position|other:Positionen} zusammen für eine einzige an den Ersteller gezahlte Position her: Was zurückkommt, wird nicht auf das Gegebene aufgeteilt; es steht daher oben bei der Order, nicht hier bei jeder einzelnen Position.',
	// --- Signaturen ---
	TokenHonoursPermitUnchecked:
		'Ob der Smart Contract an der prüfenden Adresse EIP-2612 wie spezifiziert umsetzt, wird nicht geprüft; das entscheidet sein Code.',
	// --- Genehmigungen, die eine Simulation in Anspruch nimmt ---
	OnlyLosesAssets:
		'Im beobachteten Zustand verliert {account} nur Vermögenswerte (abgesehen vom Gas). So sieht eine Zahlung oder ein Geschenk aus – aber ebenso eine Anfrage, die die Vermögenswerte an ein Ziel schickt, das der Unterzeichner nicht beabsichtigt hat: Prüfen Sie, wohin sie gehen.',
	AllowanceLeftNotDetermined:
		'{owner} hat in dieser Simulation der Adresse {spender} eine Genehmigung für den Token {token} erteilt, und {spender} hat diese Token danach übertragen: Was von der Genehmigung übrig ist, ist nicht ermittelt, da allowance() des Tokens nach den Aufrufen nicht antwortet.',
	// --- Smart-Contract-Prüfungen ---
	SelectorNotInAbi:
		'Der Selektor {selector} steht nicht in der ABI oben. Der Aufruf kann Code erreichen, den diese Prüfung nicht erkannt hat (einen eigenen Proxy oder eine Fallback-Funktion).',
	NotAContract:
		'Der RPC hat an dieser Adresse im gelesenen Block keinen Code geliefert: Dort läuft derzeit keine Funktion, und die Aufrufdaten sind nur Daten; Code kann dort später noch bereitgestellt werden. Weiteres wurde nicht abgefragt.',
	// --- Was die Simulation nicht modelliert ---
	SafeExecViaExecTransaction:
		'Ausgeführt so, als rufe der Unterzeichner execTransaction des Safe auf, sodass der eigene Code des Safe den Aufruf wie on-chain ausführt (msg.sender ist der Safe; ein DELEGATECALL führt den Code des Ziels im eigenen Kontext des Safe aus). Der Unterzeichner steht für die Person, die die Transaktion ausführt: tx.origin und der Aufrufer von execTransaction sind hier der Unterzeichner, und ein Guard, der die Ausführenden beschränkt, kann bei jemand anderem anders entscheiden. Es wird kein ETH mitgesendet: Wer beim Ausführen ETH mitsendet, erhöht das, was der Safe für den Aufruf hält.',
	ApprovalsAsApprovedHashes:
		'Die Bestätigungen der Inhaber werden als Approved-Hash-Signaturen des Safe (v = 1) eingesetzt; die echte Transaktion trägt deren eigene Signaturen. Die Prüfungen des Safe behandeln beides gleich; ein Guard, der die Signatur-Bytes untersucht, sieht hier andere Bytes.',
	SafeExecDirect:
		'Ausgeführt so, als rufe der Safe das Ziel direkt auf: msg.sender ist der Safe, wie on-chain; tx.origin ist hier der Safe statt der Person, die die Transaktion ausführt. Nicht ausgeführt: die Signaturen der Inhaber und der Schwellenwert, die Prüfung der Nonce, die Prüfungen eines Guards vor und nach dem Aufruf sowie jede Gaserstattung (gasPrice). Auch der Code des Safe selbst läuft nicht; der Aufruf erfolgt so, wie Safe 1.3.0 und 1.4.1 ihn ausführen (nach ihrem veröffentlichten Quellcode).',
	NewContractNotExamined:
		'Der Code wird nur mit seiner Größe gezeigt: Was er tut und ob er zu veröffentlichtem Quellcode passt, wird hier nicht geprüft.',
	UserOpExecutionContext:
		'Das Konto wird vom EntryPoint aufgerufen (msg.sender, wie bei einer echten Operation), aber tx.origin ist hier der EntryPoint statt des Bundlers, und callGasLimit wird nicht angewendet.',
	RunThroughEntryPoint:
		'Gesendet so, wie ein Bundler es tut: handleOps mit dieser einen Operation, von einem Ersatz-Bundler, der zugleich ihr Begünstigter ist, sodass Validierung (Signatur, Nonce, Vorauszahlung, Paymaster), Ausführung und postOp des EntryPoint wie on-chain laufen. Das Gas wird hier ohne Basisgebühr berechnet, daher weichen die gezahlten Gebühren ab; andere Operationen eines Bundlers im selben Bundle werden nicht ausgeführt.',
	RefusedThenRunDirectly:
		'Der EntryPoint hat diese Operation abgelehnt (siehe Validierung): So wie sie ist, würde sie nicht ausgeführt, es sei denn, was hier fehlschlug, liefert nur ein Bundler. Gezeigt wird der Aufruf des Kontos, direkt ausgeführt, ohne validateUserOp, Vorauszahlung oder Paymaster: was der Aufruf täte, wenn er ausgeführt würde, nicht was das Senden dieser Operation bewirkt.',
	FailingOperationStillIncluded:
		'Schlägt der Aufruf des Kontos fehl, nimmt der EntryPoint die Operation trotzdem auf, und das Konto (oder sein Paymaster) zahlt trotzdem die Gebühren; nur die Auswirkungen des Aufrufs werden rückgängig gemacht.',
	// --- Eine Transaktion, eingegeben per Hash oder Link ---
	RpcYours: 'Ihr eigener RPC ({host})',
	RpcRelay: 'das Relay von Elume',
	RpcPublic: 'der öffentliche RPC {host}',
	NetworkById: 'mit der Chain-ID {id}',
	LinkTestnet:
		'{host} gehört zum Netzwerk {network}, einem Testnetz, das Elume nicht unterstützt. Seine Transaktionen werden in keinem anderen Netzwerk gesucht.',
	LinkUserOperation:
		'{host} verlinkt eine UserOperation nach ERC-4337: Deren Hash ist kein Transaktions-Hash, und Elume sucht UserOperations noch nicht. Um das Bundle zu erklären, das sie übertragen hat, fügen Sie den Hash dieser Transaktion ein.',
	LinkSafeTransaction:
		'{host} verlinkt eine Safe-Transaktion: Deren Hash ist ein eigener Hash von Safe, keine Transaktion on-chain, und Elume sucht solche Hashes noch nicht. Fügen Sie die Anfrage zum Signieren ein oder den Hash der Transaktion, die sie ausgeführt hat.',
	LinkNetworkNotRun: '{host} nennt die Chain {chain}, ein Netzwerk, das Elume nicht unterstützt.',
	LinkNotATransaction:
		'{host} ist ein Explorer, den Elume kennt, aber diese Seite gehört zu keiner Transaktion: Fügen Sie einen Link zu einer einzelnen Transaktion (…/tx/0x…) oder deren Hash ein.',
	LinkHostUnknown:
		'Die Website des Links, {host}, kennt Elume nicht: Das Netzwerk wird nicht daraus abgeleitet.',
	LinkNamesNoNetwork: 'Der Link ({host}) nennt kein Netzwerk.',
	LinkUnknownNetwork:
		'Der Link ({host}) nennt das Netzwerk {name}, das Elume unter diesem Namen nicht kennt: Das Netzwerk wird nicht daraus abgeleitet.',
	TxProbing:
		'Transaktion {hash} wird über das Relay von Elume in allen {n} Netzwerken gesucht, die es bedient (bisher {answered} geantwortet)…',
	TxFetching: 'Transaktion {hash} wird im Netzwerk {network} gesucht…',
	TxNotFound:
		'Keine Transaktion mit dem Hash {hash} im Netzwerk {network}: {rpc^} hat geantwortet, dass es dort keine gibt. Möglicherweise liegt die Transaktion in einem anderen Netzwerk, wurde von diesem Knoten noch nicht gesehen, verworfen oder ersetzt (die Sicht eines Mempools, die kein Knoten als Fakt festhält), oder es ist gar kein Transaktions-Hash, sondern der Hash einer UserOperation, einer Safe-Transaktion, einer Nachricht oder eines Blocks.',
	TxNotFoundMaybeUserOperation:
		'{host} zeigt auf seinen Transaktionsseiten auch UserOperations nach ERC-4337 anhand ihres Hashes: Dies könnte eine sein, und Elume sucht UserOperations noch nicht.',
	TxIsBlockHash:
		'Das ist der Hash des Blocks {block} im Netzwerk {network}, nicht der einer Transaktion.',
	TxNotOnRelay:
		'Das Relay von Elume hat in allen {n} Netzwerken, die es bedient ({networks}), keine Transaktion mit diesem Hash gefunden. Wählen Sie das Netzwerk für die Suche: Dort wird über die RPCs des Netzwerks angefragt.',
	TxRelayIncomplete:
		'Das Relay von Elume hat für {answered} von {n} Netzwerken, die es bedient, geantwortet und dort keine Transaktion mit diesem Hash gefunden; keine Antwort von: {unanswered}. Wählen Sie das Netzwerk für die Suche.',
	TxOnSeveral:
		'Eine Transaktion mit diesem Hash gibt es in {n} Netzwerken: {networks}. Derselbe Hash kann tatsächlich in mehreren vorkommen (eine ohne Chain-ID signierte, erneut eingespielte Transaktion; eine schlüssellose Bereitstellung): Wählen Sie, welche erklärt werden soll.',
	TxLookupFailed: 'Transaktion {hash} ließ sich im Netzwerk {network} nicht lesen: {why}',
	TxNotRequestDeposit:
		'Eine Einzahlung, die die Chain von L1 aus vorgenommen hat (Typ {kind}): Niemand hat sie auf dieser Chain signiert, daher gibt es keine Anfrage zu erklären. Gezeigt wird nur ihr Beleg.',
	TxNotRequestSystem:
		'Eine Transaktion, die die Chain selbst erzeugt hat (Typ {kind}): Niemand hat sie signiert, daher gibt es keine Anfrage zu erklären. Gezeigt wird nur ihr Beleg.',
	TxNotRequestTempo:
		'Eine Tempo-Transaktion (Typ 0x76: ein Bündel von Aufrufen mit eigenen Gebührenregeln), die Elume noch nicht rekonstruiert: Gezeigt wird nur ihr Beleg.',
	TxNotRequestUnknown:
		'Eine Transaktion vom Typ {kind}, die Elume nicht rekonstruiert: Gezeigt wird nur ihr Beleg.',
	TxNotRebuilt:
		'Die Transaktion, wie {rpc} sie geliefert hat, lässt sich nicht zu einer Anfrage rekonstruieren: {why}',
	MinedSucceeded:
		'Erfolgreich: in Block {block}, Transaktion {position} von {count}, Zeitpunkt: {time}.',
	MinedFailed:
		'Fehlgeschlagen (Revert): in Block {block}, Transaktion {position} von {count}, Zeitpunkt: {time}. Eine fehlgeschlagene Transaktion ändert nichts außer der Nonce und dem Guthaben des Absenders (die Gebühr).',
	MinedReceiptUnread:
		'In Block {block}, Transaktion {position} von {count}, Zeitpunkt: {time}; ihr Beleg ließ sich nicht lesen, daher ist nicht bekannt, ob sie erfolgreich war: {why}',
	MinedPending:
		'Noch in keinem Block – so hat {rpc} geantwortet (letzter Block dort: {head}). Die Transaktion wird erklärt, als würde sie jetzt gesendet.',
	MinedFee: 'Gezahlte Gebühr: {fee} ({gas} Gas zu je {price}).',
	MinedFeeL1: 'Gezahlte Gebühr: {fee} ({gas} Gas zu je {price} und eine L1-Datengebühr von {l1}).',
	MinedConfirmations: '{n} {n|one:Block|other:Blöcke} danach, Stand: Block {head}.',
	MinedFrom: 'Transaktion und Beleg, wie {rpc} sie geliefert hat.',
	MinedSenderIsCoinbase:
		'Der Absender {sender} ist laut Header des Blocks auch der Gebührenempfänger dieses Blocks (die Coinbase).',
	MinedPre155:
		'Ohne Chain-ID signiert (vor EIP-155): Die Transaktion ist in jedem Netzwerk gültig, das sie annimmt; dies ist das Netzwerk, in dem sie gefunden wurde.',
	MinedRebuilt:
		'Die Anfrage unten ist aus der Transaktion {hash} rekonstruiert, wie {rpc} sie geliefert hat: Absender, Empfänger, Wert, Daten, Gaslimit und Nonce sowie, soweit vorhanden, Zugriffsliste (accessList), Blob-Hashes und Autorisierungen.',
	MinedArbitrumGas:
		'Das rekonstruierte Gaslimit ist das Limit der Transaktion ({limit}) abzüglich {l1} Gas, die laut Beleg auf L1-Daten entfielen: also das, was der Ausführung zur Verfügung stand.',
	MinedBundle:
		'Diese Transaktion ist ein Bundle aus {n} {n|one:UserOperation|other:UserOperations} (ERC-4337 handleOps): Erklärt wird unten der Aufruf des Bundlers. Um eine einzelne Operation zu erklären, braucht es ihre eigene Anfrage; sie per Hash zu suchen, wird noch nicht unterstützt.',
	MinedFeeNotIncluded:
		'Die Guthaben der Wiederholung lassen die Gebühr außen vor: Die gezahlte Gebühr ist die aus dem Beleg.',
	MinedFeeNotIncludedBlob:
		'Die Guthaben der Wiederholung lassen die Gasgebühr außen vor (die gezahlte Gebühr ist die aus dem Beleg), enthalten aber die Blob-Gebühr, die die Simulation berechnet.',
	MinedLaterNotChecked:
		'Was die Transaktion hinterlassen hat, ist der Stand der Wiederholung unmittelbar vor ihrer Aufnahme in den Block; ob es heute noch gilt, wird hier nicht geprüft.',
	MomentBeforeApplied:
		'Wiederholt unmittelbar vor dieser Transaktion: Zustand nach Block {parent}, {n|one:einschließlich der vorherigen Transaktion|other:einschließlich {n} vorheriger Transaktionen} in Block {block}, aus dem Trace des Blocks; Quelle: {rpc}.',
	MomentBeforeFirst:
		'Wiederholt unmittelbar vor dieser Transaktion, der ersten in Block {block}: Zustand nach Block {parent}; davor ist nichts anzuwenden.',
	MomentBeforeNotApplied:
		'Wiederholt zu Beginn von Block {block}, nicht unmittelbar vor dieser Transaktion: Was {n|one:die vorherige Transaktion in diesem Block verändert hat|other:die vorherigen {n} Transaktionen in diesem Block verändert haben}, ist nicht berücksichtigt ({why}).',
	MomentBeforeUnread: 'Der Zustand unmittelbar vor dieser Transaktion ließ sich nicht lesen: {why}',
	MomentNow:
		'Wiederholt auf dem neuesten Zustand (Block {block}), als würde derselbe Aufruf jetzt gesendet.',
	NowPreface:
		'Diese Transaktion ist bereits in einem Block (Block {block}; on-chain: {status}). Die Nonce {nonce} der Transaktion ist verbraucht, daher kann sie nicht unverändert erneut gesendet werden; diese Simulation ignoriert die Nonce und führt nur den Aufruf aus. Ein Aufruf, der einmal funktioniert hat, kann bei Wiederholung fehlschlagen: eine bereits ausgeführte Order, eine bereits verwendete Signatur oder Nonce, eine verstrichene Frist oder Blockzeit.',
	NowPrefaceNext:
		'Diese Transaktion ist bereits in einem Block (Block {block}; on-chain: {status}). Die Nonce {nonce} der Transaktion ist verbraucht (die nächste des Absenders ist {next}), daher kann sie nicht unverändert erneut gesendet werden; diese Simulation ignoriert die Nonce und führt nur den Aufruf aus. Ein Aufruf, der einmal funktioniert hat, kann bei Wiederholung fehlschlagen: eine bereits ausgeführte Order, eine bereits verwendete Signatur oder Nonce, eine verstrichene Frist oder Blockzeit.',
	NowAuthorizations:
		'{n|one:Die Autorisierung der Transaktion wurde für eine Nonce signiert, die inzwischen verbraucht ist|other:Alle {n} Autorisierungen der Transaktion wurden für Nonces signiert, die inzwischen verbraucht sind}: Das Protokoll überspringt solche Autorisierungen, daher wendet die Simulation sie nicht so an wie das Original.',
	MinedOriginal: 'Ergebnis der ursprünglichen Transaktion on-chain: {status} (Beleg).',
	RerunAgrees: 'Die Wiederholung ist {status}, wie die Transaktion on-chain (Beleg).',
	RerunNotReproduced:
		'On-chain: {chain}; bei der Wiederholung hier: {run}. Die Wiederholung bildet diese Transaktion nicht nach, daher wird das, was dabei bewegt wurde, nicht als tatsächliches Geschehen gezeigt.',
	RerunGasSame: 'Gas: {gas}, genauso viel wie laut Beleg.',
	RerunGasDiffers:
		'Das Gas weicht ab: {run} hier, {chain} on-chain. Zustand oder Regeln hier entsprechen nicht genau denen der Chain, daher ist die Wiederholung nicht exakt.',
	RerunGasNotCompared: 'Das Gas wird nicht mit dem aus dem Beleg verglichen: {why}.',
	NetworkByIdListed: 'Chain-ID {id}',
	ListNoEntriesForChain: 'geladen, aber ohne Einträge für Chain {chain}: Dort prüft sie nichts',
	DelegateScopeVenus:
		'in Venus darf ein genehmigter Delegierter für das Konto Kredit aufnehmen, wobei die Schuld beim Konto liegt und die Mittel an den Delegierten gehen (borrowBehalf), und die vom Konto eingezahlten Werte einlösen, ausgezahlt an den Delegierten (redeemBehalf, redeemUnderlyingBehalf): Er kann das Collateral abziehen und dem Konto die Schuld lassen (der Markt-Code von Venus prüft comptroller.approvedDelegates).',
	GapRpcFailed: '{method}: {why}'
} satisfies Templates;
