/**
 * Die Meldungen des Kerns, Simulation: der deutsche Text jeder id. In `DE` (`../de.ts`)
 * eingefügt. „Die Simulation“ ist Elumes Testlauf; was on-chain geschah, heißt on-chain. Was
 * nicht ermittelt ist, heißt „nicht ermittelt“, nie „keine“. Ein Wert im Slot wird nie gebeugt,
 * vor einer Zahl steht kein Artikel („die insgesamt {n} Transaktionen“, „Transaktion Nr. {nth}“).
 * RPC-Namen sind männlich („Ihr RPC oder der von Elume“), damit Nominativ und
 * Akkusativ gleich lauten.
 */
import type { MsgKey, Template } from '../types.ts';

const NO_EFFECTS = 'Es wurde nichts simuliert, und es werden keine Auswirkungen angezeigt.';
const SAFE_FAILED =
	'Der Safe markiert die Transaktion als fehlgeschlagen (ExecutionFailure): Die Auswirkungen des Aufrufs werden rückgängig gemacht, aber die Nonce ist verbraucht, und eine etwaige Gaserstattung wird trotzdem gezahlt';
const AS_RETURNED = 'wie {rpc} ihn geliefert hat';
const DEPLOYMENT_CHECKS =
	'(sein erster Smart Contract; im Ethereum-Mainnet für die kanonischen EntryPoints geprüft, nicht in anderen Netzwerken); tx.origin ist daher dieser Smart Contract, und es gilt kein Verifizierungs-Gaslimit. Die eigenen Prüfungen des EntryPoint werden auf das Ergebnis angewendet (der Absender darf noch nicht existieren, und die Factory muss ihn erstellen und seine Adresse zurückgeben); eine Simulation, die eine davon verletzt, ist nicht eindeutig, aber kein Fehlschlag.';
const LIBRARY_ERROR_ABI = 'wie ihn die ABI';

export const DE_SIMULATION = {
	RunOutcomeReverts: 'schlägt fehl: {reason}',
	RunOutcomeHalts: 'bricht ab ({reason}) und verbraucht dabei das gesamte Gas',
	RunOutcomeRefused: 'vor der Ausführung abgelehnt: {reason}',
	RunOutcomeApproximated: '{outcome} (in der Näherung)',
	ThroughEntryPointSucceeds:
		'handleOps führt die Operation aus: Die Validierung besteht (die des Kontos und gegebenenfalls die eines Paymasters, mit den eigenen Signaturen der Operation), und der Aufruf des Kontos ist erfolgreich',
	ThroughEntryPointReverts:
		'handleOps führt die Operation aus: Die Validierung besteht, aber der Aufruf des Kontos schlägt fehl',
	ThroughEntryPointRevertsBecause:
		'handleOps führt die Operation aus: Die Validierung besteht, aber der Aufruf des Kontos schlägt fehl: {reason}',
	OperationCallFails:
		'Der EntryPoint validiert die Operation; sie wird also in einen Block aufgenommen und zahlt ihre Gebühren, aber der Aufruf des Kontos schlägt fehl: Dessen Auswirkungen werden rückgängig gemacht.',
	OperationCallFailsBecause:
		'Der EntryPoint validiert die Operation; sie wird also in einen Block aufgenommen und zahlt ihre Gebühren, aber der Aufruf des Kontos schlägt fehl ({reason}): Dessen Auswirkungen werden rückgängig gemacht.',
	ValidationFailsHere:
		'besteht hier nicht: {why}. Der Aufruf des Kontos unten läuft als Näherung ohne sie (eine Validierung kann hier scheitern, weil fehlt, was der Bundler bereitstellt: ein Paymaster, Guthaben, ein Aggregator)',
	CallArgs: '{signature}: {args}',
	ArgIs: '{name} = {value}',
	ArgArrayItems: '{n|=0:leer|one:{n} Eintrag|other:{n} Einträge}',
	SimBlockUnread: 'Block {block} konnte nicht gelesen werden: {why}',
	SimLatestBlockUnread: 'der letzte Block konnte nicht gelesen werden: {why}',
	SimTheBlockUnread: 'der Block konnte nicht gelesen werden: {why}',
	SimParentBlockUnread: 'der Vorgängerblock konnte nicht gelesen werden: {why}',
	SimNotRun: 'nicht ausgeführt',
	SimTooManyRounds:
		'nach {n|one:{n} Leserunde|other:{n} Leserunden} wurde noch mehr Zustand benötigt, die Simulation ist daher unvollständig; die Aufrufe berühren zu viel, um hier simuliert zu werden',
	SimTooManyReads:
		'mehr als {n} Zustandsabfragen nötig, die Simulation ist daher unvollständig; zu viel, um hier simuliert zu werden',
	RpcAnsweredNotJson: '{method} lieferte eine Antwort, die kein JSON ist',
	RpcAnsweredNull: '{method} lieferte null: Der Knoten hat diese Daten nicht',
	FieldNotHexQuantity: '{what^} ist keine Hex-Zahl',
	FieldTooLarge: '{what^} ist zu groß',
	FieldNotNBytes: '{what^} ist nicht {n} Bytes lang',
	SimCodeNotHex: 'der Code ist nicht hexadezimal',
	SimStorageWordTooLong: 'ein Speicherwort ist länger als 32 Bytes',
	SimBlockHashOutOfRange: 'Block {block} liegt außerhalb der 256 Blöcke, die BLOCKHASH lesen kann',
	SimAncestorNotChained: 'ein Vorgängerblock ist nicht mit dem festgelegten Block verkettet',
	TraceNotAddress: 'der Wert {key} im Trace ist keine Adresse',
	TraceNotHex: 'der Wert {v} im Trace ist nicht hexadezimal',
	TraceLongerThanWord: 'der Wert {v} im Trace ist länger als ein Wort',
	TraceNonceNotCount: 'eine Nonce im Trace ist keine Zahl',
	TraceCodeNotHex: 'Code im Trace ist nicht hexadezimal',
	TraceStorageNotString: 'ein Speicherwert im Trace ist kein String',
	TraceTxIndex: 'Transaktion {k}',
	TraceTxIndexHash: 'Transaktion {k} ({hash})',
	TraceTxNotTraced: 'der Knoten konnte für {tx} keinen Trace erstellen: {err}',
	TraceNotPrestateDiff: 'der Trace von {tx} ist kein Prestate-Diff',
	TraceInconsistentAccount:
		'der Trace ist nicht stimmig: In {tx} hat das Konto {key} zu Beginn einen anderen Stand, als die Transaktionen davor hinterlassen haben',
	TraceInconsistentSlot:
		'der Trace ist nicht stimmig: In {tx} hat {slot} von {key} zu Beginn einen anderen Wert, als die Transaktionen davor hinterlassen haben',
	TraceNodeDidNotTrace: 'der Knoten hat keinen Trace des Blocks erstellt ({why})',
	TraceNotList: 'der Trace des Blocks ist keine Liste',
	TraceIndexTooLarge: 'der Index ist zu groß',
	TraceTooShort:
		'der Trace des Blocks enthält {n|one:{n} Transaktion|other:{n} Transaktionen}, keine mit Index {index}',
	TraceOtherTxAtIndex:
		'der Trace des Blocks enthält bei Index {index} die Transaktion {hash}, nicht diese',
	PosTxOnOtherChain: 'die Transaktion {hash} liegt im Netzwerk {chain}, nicht im Netzwerk {asked}',
	PosTxUnread: 'die Transaktion {hash} konnte im Netzwerk {chain} nicht gelesen werden: {why}',
	PosTxBlockHashNot32: 'der Block-Hash der Transaktion ist nicht 32 Bytes lang',
	PosTxNotInBlockYet: 'die Transaktion {hash} ist noch in keinem Block',
	PosTxBlockUnread: 'der Block der Transaktion konnte nicht gelesen werden: {why}',
	PosTxBlockNotRead: 'der Block der Transaktion ist nicht der gelesene Block',
	PosTxBlockNumberMismatch:
		'die Blocknummer der Transaktion stimmt nicht mit der ihres Blocks überein',
	PositionJustBefore:
		'unmittelbar vor der Transaktion {tx}, Transaktion Nr. {nth} (Index {index}) von Block {block}: der Zustand nach Block {parent}, einschließlich der früheren Transaktionen des Blocks',
	PositionJustBeforeOnChain:
		'unmittelbar vor der Transaktion {tx}, Transaktion Nr. {nth} (Index {index}) von Block {block} im Netzwerk {chain}: der Zustand nach Block {parent}, einschließlich der früheren Transaktionen des Blocks',
	PositionBlockStart:
		'der Zustand nach Block {parent}, nicht unmittelbar vor der Transaktion {tx} (Transaktion Nr. {nth}, Index {index}, von Block {block}): {index|one:ohne die eine Transaktion, die in diesem Block davor liegt|other:ohne die insgesamt {index} Transaktionen, die in diesem Block davor liegen}',
	PositionBlockStartOnChain:
		'der Zustand nach Block {parent} im Netzwerk {chain}, nicht unmittelbar vor der Transaktion {tx} (Transaktion Nr. {nth}, Index {index}, von Block {block}): {index|one:ohne die eine Transaktion, die in diesem Block davor liegt|other:ohne die insgesamt {index} Transaktionen, die in diesem Block davor liegen}',
	StateReadAtPosition: `{heading}; der Zustand von Block {block} (Hash {hash}), ${AS_RETURNED} (nicht bewiesen); jede Abfrage ist an diesen Hash gebunden`,
	StateReadAtBlock: `Block {block} (Hash {hash}), ${AS_RETURNED} (nicht bewiesen); jede Abfrage ist an diesen Hash gebunden`,
	EarlierApplied:
		'was {n|one:die eine Transaktion davor geändert hat|other:die insgesamt {n} Transaktionen davor geändert haben} ({accounts|one:{accounts} Konto|other:{accounts} Konten}, {slots|one:{slots} Speicherslot|other:{slots} Speicherslots}), über diesen Zustand gelegt: aus dem eigenen Trace des Knotens für Block {block} (debug_traceBlockByHash, prestateTracer), wobei der Anfangszustand jeder Transaktion mit dem abgeglichen wurde, was die vorherigen hinterlassen haben; hier nicht ausgeführt',
	RoundsPlain:
		'nach {n|one:{n} Leserunde|other:{n} Leserunden} ({reads|one:{reads} Zustandseintrag|other:{reads} Zustandseinträge})',
	RoundsListed:
		'nach {n|one:{n} Leserunde|other:{n} Leserunden} ({reads|one:{reads} Zustandseintrag|other:{reads} Zustandseinträge}, davon {listed} zuerst gelesen, weil eine Zugriffsliste für die Aufrufe sie nannte (die Aufrufe gingen dafür nur an {by}, nie an einen öffentlichen RPC))',
	RoundsHinted:
		'nach {n|one:{n} Leserunde|other:{n} Leserunden} ({reads|one:{reads} Zustandseintrag|other:{reads} Zustandseinträge}, davon {hinted} vorab gelesen, weil die Anfrage sie nennt)',
	RoundsListedHinted:
		'nach {n|one:{n} Leserunde|other:{n} Leserunden} ({reads|one:{reads} Zustandseintrag|other:{reads} Zustandseinträge}, davon {listed} zuerst gelesen, weil eine Zugriffsliste für die Aufrufe sie nannte (die Aufrufe gingen dafür nur an {by}, nie an einen öffentlichen RPC), und {hinted} vorab gelesen, weil die Anfrage sie nennt)',
	YourRpcOrElumes: 'Ihr RPC oder der von Elume',
	RunInBlock: 'Block {run}, auf dem Zustand nach Block {state} ({time}), {rounds}',
	RunInBlockHeader:
		'Block {run}, mit eigenem Header (Zeit, Gaslimit, Gebührenempfänger), auf {state}, {rounds}',
	TimeSameSecond: 'Zeit angenommen: dieselbe Sekunde wie bei diesem Block',
	TimeSecondsAfter: 'Zeit angenommen: {n|one:{n} Sekunde|other:{n} Sekunden} nach diesem Block',
	StateEarlierApplied: 'dem Zustand einschließlich der früheren Transaktionen des Blocks',
	StateEarlierNotApplied:
		'dem Zustand nach Block {block}, ohne die früheren Transaktionen des Blocks',
	AnRpc: 'ein RPC',
	ChainNotRead: '{reason^}. Statt einer unvollständigen Antwort wird nichts angezeigt.',
	InconclusiveNoEffects:
		'{reason^}. Weder ein Erfolg noch ein Fehlschlag lässt sich zeigen, daher werden keine Auswirkungen angezeigt.',
	InconclusiveUserOpCallFails:
		'der Aufruf des Kontos schlägt in dieser Näherung fehl, aber seine Validierung (validateUserOp) wurde nicht ausgeführt, und ein Konto kann von Zustand abhängen, den seine Validierung setzt: Bei Stichproben von Mainnet-Operationen schlugen solche Konten hier fehl, obwohl ihre echten Operationen erfolgreich waren',
	InconclusiveFactoryCallFails:
		'der Aufruf der Factory schlägt in dieser Näherung fehl (ein echter EntryPoint würde die Operation ablehnen, AA13), aber er lief ohne das Verifizierungs-Gaslimit der Operation und vor jeder Validierung; das zeigt also nicht, dass die Operation fehlschlägt',
	FactoryReturnedNoAddress:
		'die Factory hat keine Adresse zurückgegeben, wo der EntryPoint den Absender {sender} erwartet (on-chain AA13 oder AA14, wenn sich die Factory dort genauso verhält)',
	FactoryReturnedOther:
		'die Factory hat {returned} zurückgegeben, nicht den Absender {sender}: Ein echter EntryPoint lehnt das ab (AA14), wenn sich die Factory dort genauso verhält',
	FactoryCreatedNone:
		'die Factory hat in dieser Simulation kein Konto an der Adresse des Absenders {sender} erstellt: Das Konto existiert möglicherweise schon (ein echter EntryPoint lehnt die Operation dann ab, AA10), oder die Factory stellt es auf andere Weise bereit',
	FactoryCreatedNoCode:
		'die Factory hat den Absender {sender} ohne Code erstellt: Ein echter EntryPoint lehnt das ab (AA15)',
	NonceNotCurrent:
		'die Nonce {n} der Anfrage ist nicht die aktuelle Nonce des Absenders (laut Knoten): Die Transaktion kann erst nach den anderen Transaktionen des Absenders laufen, oder nie, wenn die Nonce {n} schon verbraucht ist; sie wurde daher nicht auf dem Zustand ausgeführt, den sie antreffen wird',
	AtSenderCurrentNonce: '{address} (bei der aktuellen Nonce des Absenders)',
	CallDoesNotSucceed: 'Aufruf {n} ist nicht erfolgreich (siehe Fakten).',
	RequestDoesNotSucceed: 'Die Anfrage ist nicht erfolgreich (siehe Fakten).',
	BatchAtomicRevertsWhole:
		'das Bündel ist atomar und schlägt daher als Ganzes fehl: Keiner seiner Aufrufe wird wirksam',
	BatchTakenAsAtomic:
		'als atomar angenommen, daher wird nichts als wirksam angezeigt (die Anfrage gibt es nicht an)',
	BatchAtomicityNotStatedRun:
		'Die Anfrage gibt nicht an, ob das Bündel atomar sein muss. Nicht atomar ausgeführt, würden die Aufrufe vor dem fehlschlagenden wirksam, und die danach könnten trotzdem noch gesendet werden.',
	BatchNotAtomicCallsAfter:
		'Das Bündel ist nicht atomar: Die Aufrufe vor Aufruf {n} werden wirksam (angezeigt), und ob die Wallet die danach sendet, entscheidet die Wallet; sie werden nicht simuliert.',
	SafeExecutionRevertsWhole:
		'die Ausführung des Safe schlägt als Ganzes fehl (safeTxGas und gasPrice sind 0, so regeln es Safe 1.3.0 und 1.4.1: GS013; ältere Safes können abweichen): Es passiert nichts, und die Nonce bleibt unbenutzt',
	SafeMarksFailed: SAFE_FAILED.replace(/^Der/, 'der'),
	SimulationCannotPromise:
		'Bis die Anfrage in einen Block aufgenommen wird, kann sich die Chain ändern (Guthaben, Preise, Genehmigungen, andere Transaktionen davor); das Ergebnis kann daher abweichen, auch wenn jede Zahl oben für den simulierten Zustand exakt ist.',
	EventsAreTokensOwn:
		'Token-Events sind das, was die Smart Contracts der Token selbst auslösen, und balanceOf, symbol() und decimals() sind ebenfalls ihr eigener Code: Ein Smart Contract kann beliebige Events auslösen und beliebig antworten. Änderungen der nativen Währung stammen aus dem simulierten Zustand selbst.',
	BalancesUnchanged:
		'unverändert für {account:acc}: In dieser Simulation ändert sich weder das native Guthaben noch eines der gelesenen Token-Guthaben (jeweils für einen Token, den ein Event der Simulation nennt)',
	EventsDifferByRounding:
		'{token}: Die Events melden {reported} für {holder}, balanceOf ändert sich um {read} (eine Differenz von {diff}, {units} kleinste Einheiten): die Rundung eines Tokens, der Guthaben als Anteile führt.',
	EventsDisagreeWithBalance:
		'{token}: Die Events melden {reported} für {holder}, balanceOf ändert sich um {read}. So verhalten sich Token mit Transfergebühr und Rebasing-Token, ebenso ein Smart Contract, der Events auslöst, die nicht zu seinen tatsächlichen Guthabenänderungen passen. Die beobachteten Änderungen beruhen auf balanceOf.',
	BalanceOfUnanswered:
		'balanceOf des Tokens {token} für {holder} liefert kein einzelnes Wort zurück, daher lassen sich die Events dieses Tokens nicht mit seinem Zustand abgleichen; für ihn werden nur die Events angezeigt.',
	KnownByAllowanceRead: 'allowance() nach den Aufrufen gelesen',
	KnownByApprovalEventOnly: 'nur das Approval-Event: allowance() hat nicht geantwortet',
	KnownByOperatorRead: 'isApprovedForAll() nach den Aufrufen gelesen',
	KnownByOperatorEventOnly: 'nur das ApprovalForAll-Event',
	KnownByPermit2Read: 'allowance() von Permit2 nach den Aufrufen gelesen',
	KnownByPermit2EventOnly:
		'nur das Event von Permit2: allowance() von Permit2 hat nicht geantwortet',
	MayTransferNft: '{approved} darf Token #{id} von {token} übertragen (Approval-Event).',
	MoveAmount: '{amount}',
	MoveUnlimitedUint256: 'unbegrenzt (der größte Wert von uint256)',
	MoveUnlimitedUint160: 'unbegrenzt (der größte Wert von uint160)',
	MoveUnlimitedInEffect: '{amount}: faktisch unbegrenzt (2^128 kleinste Einheiten oder mehr)',
	MoveNftToken: 'Token #{id}',
	MoveMultiOf: '{n} von #{id}',
	MovePermit2Until:
		'{amount}{until|TimeNeverLargest:; Ablaufzeit: {until}|other:, bis zum {until}}',
	MoveAllGranted: 'alle Token: genehmigt',
	MoveAllRevoked: 'alle Token: widerrufen',
	MoveAssetSymbol: '{symbol}',
	MoveAssetTokensOf: 'Token von {token}',
	MoveAssetNftOf: 'NFT von {token}',
	RowObserved: '{account} {change} {token}',
	RowObservedNative: '{account} {change}',
	RowStorage: '{before} → {after}',
	RowControlEvent: '{event}, ausgelöst von {emitter}',
	RowControlEventBefore: '{event}, ausgelöst von {emitter}, vorher {before}',
	RowControlEventAfter: '{event}, ausgelöst von {emitter}, nachher {after}',
	RowControlEventBeforeAfter: '{event}, ausgelöst von {emitter}, vorher {before}, nachher {after}',
	RowMovement: '{asset} {from} → {to} {amount}',
	StateOfBlockReturned: `der Zustand von Block {block} ({hash}), ${AS_RETURNED}`,
	StateOfBlockAsReturned: `Zustand von Block {block} ({hash}), ${AS_RETURNED}`,
	StateJustBeforeFirst:
		'der Zustand unmittelbar vor der Transaktion {tx}, der ersten in Block {block}: {base}',
	StateJustBeforeApplied:
		'der Zustand unmittelbar vor der Transaktion {tx} in Block {block}: {base}, mit dem, was {n|one:die eine Transaktion davor geändert hat|other:die insgesamt {n} Transaktionen davor geändert haben}, aus dem Trace des Blocks vom Knoten',
	StateAtBlockStart:
		'der Zustand zu Beginn von Block {block}, nicht unmittelbar vor der Transaktion {tx}: {base}, {n|one:ohne die eine Transaktion davor|other:ohne die insgesamt {n} Transaktionen davor}',
	SafeHashDiffers:
		'Der Safe berechnet für diese Transaktion {computed}; signiert wird {signed}. Eine Signatur darüber autorisiert diese Transaktion bei diesem Safe nicht (Domain, Chain oder Version weichen ab).',
	SafeNonceUsed:
		'Der Safe steht bei Nonce {nonce}; die Nonce {tx_nonce} dieser Transaktion ist schon verbraucht, die Transaktion kann also nie ausgeführt werden.',
	SafeTooFewOwners:
		'Der Safe braucht {threshold|one:{threshold} Bestätigung|other:{threshold} Bestätigungen} und hat {owners} Inhaber.',
	OwnersThreshold:
		'{threshold|one:{threshold} von {owners} Inhabern muss bestätigen|other:{threshold} von {owners} Inhabern müssen bestätigen}: {list}',
	OwnersThresholdVersion:
		'{threshold|one:{threshold} von {owners} Inhabern muss bestätigen|other:{threshold} von {owners} Inhabern müssen bestätigen} (Safe {version}): {list}',
	ExecutorIsOwner:
		'{executor}, der Unterzeichner, stellvertretend für die ausführende Adresse; ein Inhaber, dessen eigene Bestätigung also durch das Senden der Transaktion zählt',
	ExecutorNotOwner:
		'{executor}, der Unterzeichner, stellvertretend für die ausführende Adresse; kein Inhaber dieses Safe',
	SignerNotAnOwner:
		'{executor} gehört nicht zu den Inhabern des Safe; eine Signatur von dieser Adresse zählt daher nicht für den Schwellenwert. Die Simulation unten nimmt stattdessen an, dass {n|one:{n} Inhaber bestätigt|other:{n} Inhaber bestätigen}.',
	NoOtherApprovalNeeded:
		'keine weitere Bestätigung nötig: Der Schwellenwert ist 1, und der Unterzeichner ist ein Inhaber',
	ApprovalsAssumed:
		'Die Simulation nimmt Bestätigungen genau dieser Transaktion durch {owners} an (ihres Hashes, des Signatur-Digests): Sie werden dafür in approvedHashes des Safe eingetragen, sonst wird am Safe nichts geändert (ein Safe, der eine Bestätigung beim Verwenden löscht, tut das auch hier; diese Schreibvorgänge erscheinen nicht als Änderungen). Ohne genügend Bestätigungen führt der Safe die Transaktion gar nicht aus. Welche Inhaber bestätigen, ändert nichts an der Wirkung der Transaktion, es sei denn, ein Guard prüft, wer die Inhaber sind.',
	SafeNonceNext:
		'{nonce}, die nächste Nonce des Safe: Die Transaktion kann jetzt ausgeführt werden',
	EarlierSafeTxsAssumed:
		'Der Safe steht bei Nonce {nonce}; die Nonce dieser Transaktion liegt {n} darüber, also {n|one:muss die eine davor eingereihte Transaktion|other:müssen die insgesamt {n} davor eingereihten Transaktionen} zuerst ausgeführt werden. Die Simulation setzt die Nonce des Safe auf die dieser Transaktion und nimmt sonst nichts an: Was jene Transaktionen ändern, wird nicht simuliert.',
	GuardNoneByVersion: 'keiner: Diese Safe-Version hat keine Guards',
	GuardRuns:
		'{guard}: Die Prüfungen dieses Guards vor und nach dem Aufruf laufen in dieser Simulation mit',
	GuardNoneSet: 'keiner gesetzt',
	GuardNotRead:
		'nicht gelesen (getStorageAt hat nicht geantwortet); ein etwaiger Guard läuft in dieser Simulation trotzdem mit',
	SafeExecutesCallFails: `${SAFE_FAILED} (unten angezeigt).`,
	SafeRevertMeaning: '{revert}: {meaning}',
	SafeRevertNotOwnError:
		'{revert} (kein eigener Fehler des Safe: Möglicherweise hat der Guard des Safe oder der Aufruf selbst abgelehnt)',
	SafeWouldNotExecute: `execTransaction schlägt fehl mit {why}. Es passiert nichts, und die Nonce bleibt unbenutzt; es werden keine Auswirkungen angezeigt.`,
	SafeExecutionFailsHere:
		'execTransaction schlägt fehl mit {why}, so wie hier ausgeführt: durch den Unterzeichner, ohne mitgesendetes ETH (execTransaction ist payable, und ETH, das eine ausführende Adresse mitsendet, steht dem Safe für den Aufruf zur Verfügung), auf diesem Zustand. Eine andere ausführende Adresse, mitgesendetes ETH, mehr Gas oder ein späterer Zustand können dazu führen, dass die Ausführung gelingt; nichts wird als tatsächlich geschehen angezeigt.',
	SafeRefusedNothingSimulated: `{why} ${NO_EFFECTS}`,
	NothingSimulated: ` ${NO_EFFECTS}`,
	RevocationAssumed:
		'Die Anfrage enthält keine signierte Autorisierung; die Simulation nimmt daher an, dass der Absender sie signiert, für dieses Netzwerk und mit der nächsten Nonce des Kontos: Eine Autorisierung an die Nulladresse hebt die Delegierung des Kontos auf, und das Konto führt danach keinen Code mehr aus. Mit einer falschen Nonce oder Chain bleibt die Delegierung, wie sie war.',
	SafeRefundAtZeroGasPrice:
		'Diese Transaktion legt einen Gaspreis fest; der Safe zahlt also eine Gaserstattung, und sein Code dafür läuft hier mit. GASPRICE liefert in dieser Simulation aber 0: Eine Erstattung in ETH (gezahlt zum niedrigeren Wert aus signiertem Gaspreis und dem der Transaktion) zahlt hier nichts und wird zu niedrig angezeigt; eine Erstattung in einem Gas-Token wird wie on-chain gezahlt.',
	DelegatecallEmulated:
		'Der Code des Ziels wird als der Safe ausgeführt (mit Adresse, Speicher und Guthaben des Safe), indem der Safe für diesen einen Aufruf mit diesem Code anstelle seines eigenen aufgerufen wird. Abweichungen von der echten Ausführung: Der Aufrufer, den der Code sieht, ist der Unterzeichner, stellvertretend für die ausführende Adresse; der eigene Code des Safe, aus dem Aufruf heraus gelesen (EXTCODESIZE, EXTCODECOPY der eigenen Adresse), ist hier der des Ziels und on-chain der des Safe-Proxys; und die Prüfungen, der Guard und die Erstattung des Safe rund um den Aufruf laufen nicht mit.',
	SafeRefundNotSimulated:
		'Diese Transaktion legt einen Gaspreis fest; ihre Ausführung lässt den Safe also auch eine Gaserstattung zahlen (Minimum und Empfänger stehen oben im Abschnitt zur Signatur); diese Zahlung gehört nicht zu den hier angezeigten Änderungen.',
	AccountDeploymentApproximated: `Die Factory wird mit ihren Daten von {caller} aufgerufen; diese Adresse gilt als SenderCreator des EntryPoint ${DEPLOYMENT_CHECKS}`,
	AccountDeploymentApproximatedUnnamed: `Die Factory wird mit ihren Daten von einem Smart Contract aufgerufen, der als SenderCreator des EntryPoint gilt ${DEPLOYMENT_CHECKS}`,
	ExecuteUserOpCalled:
		'Die callData beginnen mit executeUserOp; das Konto wird daher mit der ganzen Operation und ihrem Hash aufgerufen, hier so berechnet, wie der EntryPoint es tut; ihr Signaturfeld ist das der Anfrage (leer bei einer Operation, die noch signiert werden soll).',
	ValidationNotRun:
		'validateUserOp des Kontos (Signatur, Nonce) und seine Vorauszahlung an den EntryPoint laufen nicht mit, ebenso wenig ein Paymaster: Die Vorauszahlung ist eine Guthabenänderung, die nicht angezeigt wird, und eine Operation, die die Validierung nicht besteht, wird überhaupt nicht ausgeführt.',
	BalancesTruncated:
		'Mehr Token-Inhaber waren betroffen, als eine Simulation mit ihren {n} Abfragen per balanceOf erfasst; die übrigen werden nur über ihre Events angezeigt.',
	AddressPublishedOf: '{address} (die veröffentlichte Adresse von {name})',
	OwnersAdded: 'fügt {owners} hinzu',
	OwnersRemoved: 'entfernt {owners}',
	OwnersCountChanges: 'von {from} auf {to} Inhaber',
	ThresholdChanges: 'von {from} auf {to} erforderliche Bestätigungen',
	ModulesEnabled:
		'aktiviert {modules}: Ein Modul kann ohne Bestätigung der Inhaber jede Transaktion aus dem Safe ausführen',
	ModulesDisabled: 'deaktiviert {modules}',
	ModulesDuringRun:
		'aktiviert {modules} und deaktiviert {n|one:das Modul|other:die Module} vor dem Ende wieder (Events EnabledModule und DisabledModule des Safe): Während diese Transaktion läuft, {n|one:kann das Modul|other:können die Module} ohne Bestätigung der Inhaber für den Safe handeln; danach nicht mehr',
	GuardChanges:
		'von {from} auf {to}: Ein Guard prüft jede Transaktion, die die Inhaber ausführen, vor und nach ihrer Ausführung und kann sie ablehnen',
	FallbackHandlerChanges:
		'von {from} auf {to}: der Smart Contract, der Aufrufe beantwortet, die der Safe nicht selbst umsetzt (darunter Signaturprüfungen nach EIP-1271)',
	SingletonAtPublished: '{address} ({name}, an der veröffentlichten Adresse)',
	SafeImplementationToSingleton:
		'von {from} auf {to}: Laut Hash entspricht der Code dem von {name}. Ab dann führt der Safe diese Version des Codes von Safe aus; Inhaber, Schwellenwert und Module bleiben, wie der Speicher des Safe sie angibt.',
	SafeImplementationChanges:
		'Slot 0, in dem ein Safe-Proxy seine Implementierung ablegt, wechselt von {from} auf {to}: Ab dann führt der Safe den Code dieser Adresse aus, und dieser Code entscheidet darüber, wer den Safe kontrolliert und was er hält. {what}',
	NewCodeNotSingleton:
		'Der Code dieser Adresse entspricht dem von {name}, und das ist kein Safe-Singleton: Der Safe würde nicht mehr als Safe laufen.',
	NewCodeNone:
		'An dieser Adresse liegt kein Code: Der Safe würde ab dann nichts ausführen, und Aufrufe an ihn würden nichts bewirken.',
	NewCodeUnknown:
		'Der Code dieser Adresse ({bytes|one:{bytes} Byte|other:{bytes} Bytes}) ist keiner der veröffentlichten Singletons von Safe (safe-deployments, nach Code-Hash).',
	NewCodeUnread: 'Der Code dieser Adresse konnte nicht gelesen werden ({why}).',
	NewCodeNotRead: 'Der Code dieser Adresse wurde nicht gelesen.',
	SafeStateUnread:
		'Der Zustand des Safe konnte nicht gelesen werden, daher wurde sein eigenes execTransaction nicht ausgeführt: {reason}. Der Aufruf wird stattdessen emuliert (siehe unten): Die Prüfungen des Safe sind nicht Teil davon.',
	NotRunAsSafe:
		'{account} wird nicht als Safe ausgeführt: Die Adresse {check|SafeCheckOwners:gibt ihre Inhaber nicht so zurück, wie ein Safe es tut (getOwners)|SafeCheckThreshold:gibt keinen Schwellenwert so zurück, wie ein Safe es tut (getThreshold)|SafeCheckNonce:gibt keine Nonce so zurück, wie ein Safe es tut (nonce)|SafeCheckHash:berechnet keinen Transaktions-Hash so, wie ein Safe es tut (getTransactionHash)}. Der Aufruf wird stattdessen emuliert (siehe unten).',
	AccountNotASafe:
		'{account} {check|SafeCheckOwners:gibt die Inhaber nicht so zurück, wie ein Safe es tut (getOwners)|SafeCheckThreshold:gibt keinen Schwellenwert so zurück, wie ein Safe es tut (getThreshold)|SafeCheckNonce:gibt keine Nonce so zurück, wie ein Safe es tut (nonce)|SafeCheckHash:berechnet keinen Transaktions-Hash so, wie ein Safe es tut (getTransactionHash)}. Eine dafür signierte Safe-Transaktion wird nur ausgeführt, wenn die Adresse ein Safe ist oder wie einer funktioniert: Die Auswirkungen unten zeigen den Aufruf so emuliert, als hätte ein Safe ihn getätigt, nicht als tatsächlich Geschehenes.',
	SimulationIncomplete: '{reason^}. Statt eines unvollständigen Ergebnisses wird nichts angezeigt.',
	EarlierNotApplied:
		'nicht berücksichtigt: {n|one:die eine Transaktion davor in Block {block} fehlt|other:die insgesamt {n} Transaktionen davor in Block {block} fehlen} in diesem Zustand ({reason}); was dort geändert wurde, sieht diese Simulation nicht',
	HandleOpsRunIncomplete: 'die Simulation wurde nicht abgeschlossen ({why})',
	HandleOpsNoUserOperationEvent:
		'handleOps hat für die Operation kein UserOperationEvent ausgelöst',
	EntryPointRefuses: 'der EntryPoint lehnt die Operation ab: {reason}',
	EntryPointRefusesWithRevert: 'der EntryPoint lehnt die Operation ab: {reason} ({inner})',
	EntryPointRefusesBundlerNotAllowed:
		'der EntryPoint lehnt die Operation ab: {reason} (BundlerNotAllowed: Der Paymaster nimmt Operationen nur von Bundlern an, die er zulässt, und der Ersatz-Bundler hier gehört nicht dazu)',
	HandleOpsReverts: 'handleOps schlägt fehl ({reason})',
	HandleOpsDidNotComplete: 'handleOps wurde nicht abgeschlossen ({outcome})',
	HandleOpsDidNotRun: 'handleOps lief nicht',
	RevertDecodedChannel: `schlägt fehl: benutzerdefinierter Fehler {signature} ({selector}, ${LIBRARY_ERROR_ABI} definiert, die eine Quelle für {contract} liefert)`,
	RevertDecodedChannelArgs: `schlägt fehl: benutzerdefinierter Fehler {signature} ({selector}, ${LIBRARY_ERROR_ABI} definiert, die eine Quelle für {contract} liefert): {args}`,
	RevertDecodedReproduced: `schlägt fehl: benutzerdefinierter Fehler {signature} ({selector}, wie ihn die ABI des reproduzierten Quellcodes von {contract} definiert)`,
	RevertDecodedReproducedArgs: `schlägt fehl: benutzerdefinierter Fehler {signature} ({selector}, wie ihn die ABI des reproduzierten Quellcodes von {contract} definiert): {args}`,
	DecodedCustomError:
		'{signature}: ein benutzerdefinierter Fehler von {contract}, wie die ABI dieses Smart Contracts ihn definiert',
	DecodedCustomErrorArgs:
		'{signature} ({args}): ein benutzerdefinierter Fehler von {contract}, wie die ABI dieses Smart Contracts ihn definiert',
	RevertedIn: '{address}, in Aufruftiefe {depth} (1: der aufgerufene Smart Contract selbst)',
	RevertedInRunning:
		'{address}, mit dem Code von {code}, in Aufruftiefe {depth} (1: der aufgerufene Smart Contract selbst)',
	RevertNoReason: 'kein Grund angegeben',
	RevertErrorString: 'Error("{text}")',
	RevertErrorStringCut: 'Error("{text}…")',
	RevertPanic: 'Panic({code}): {what}',
	RevertKnownCustom:
		'benutzerdefinierter Fehler {error} ({selector}, von {whose}), {bytes|one:{bytes} Byte|other:{bytes} Bytes}',
	RevertCustom:
		'benutzerdefinierter Fehler {selector} ({bytes|one:{bytes} Byte|other:{bytes} Bytes})',
	RevertNotAnError:
		'{bytes|one:{bytes} Byte, das kein Fehler ist|other:{bytes} Bytes, die kein Fehler sind}',
	CreatedNoCode: 'erstellt, ohne Code',
	CreatedWithCode: 'erstellt: {bytes|one:{bytes} Byte|other:{bytes} Bytes} Code',
	CreatedThenDestroyed:
		'zerstört: erstellt und in derselben Transaktion durch das eigene SELFDESTRUCT wieder entfernt',
	CreatedThenUndone: 'rückgängig gemacht: erstellt, dann durch einen Aufrufer zurückgesetzt',
	NotCreatedReverts: 'nicht erstellt: Der Init-Code schlägt fehl',
	NotCreatedHalts: 'nicht erstellt: Der Init-Code bricht ab ({reason})',
	NotCreatedCollision: 'nicht erstellt: Die Adresse hat bereits Code oder eine Nonce (Kollision)',
	NotCreatedNeverRuns: 'nicht erstellt: Die Erstellung läuft nie an ({reason})',
	NotEveryCreationListed:
		'Die Aufrufe versuchen {n|one:{n} Erstellung|other:{n} Erstellungen}; aufgeführt sind die ersten {max}.',
	AccountCreatedWithImplementation:
		'das Konto wird in dieser Simulation erstellt und sein EIP-1967-Implementierungsslot auf {implementation} gesetzt (aus dem Nichts: seine erste Initialisierung, kein Wechsel der Kontrolle)',
	AccountImplementationChanges:
		'Der EIP-1967-Implementierungsslot des Kontos wechselt von {from} auf {to}: Ab dann führt das Konto den Code dieser Adresse aus, und dieser Code entscheidet darüber, wer das Konto kontrolliert und was es hält.',
	ModuleBecomesValidator:
		'{module} wird Validator (ERC-7579): Das Modul kann Operationen für das Konto autorisieren, so wie es der Schlüssel des Inhabers tut.',
	ModuleBecomesExecutor:
		'{module} wird Executor (ERC-7579): Das Modul kann das Konto beliebige Aufrufe tätigen lassen, ohne Zutun des Inhabers.',
	ModuleInstalledFallback:
		'{module}, ein Fallback-Handler (ERC-7579): Er beantwortet Aufrufe, die das Konto nicht selbst umsetzt',
	ModuleInstalledHook:
		'{module}, ein Hook (ERC-7579): Er läuft vor und nach den Aufrufen des Kontos und kann sie ablehnen',
	ModuleInstalledOther:
		'{module}, ein Modul (ERC-7579): Was es tun darf, hängt von seinem Typ ab, den ERC-7579 nicht definiert',
	ModuleRemovedValidator: '{module}, ein Validator (ERC-7579)',
	ModuleRemovedExecutor: '{module}, ein Executor (ERC-7579)',
	ModuleRemovedFallback: '{module}, ein Fallback-Handler (ERC-7579)',
	ModuleRemovedHook: '{module}, ein Hook (ERC-7579)',
	ModuleRemovedOther: '{module}, ein Modul (ERC-7579)',
	AccountOwnerChanges:
		'Das Konto meldet einen Inhaberwechsel von {from} auf {to} (OwnershipTransferred): Der neue Inhaber kontrolliert das Konto.',
	AuthorizationAppliedCleared:
		'angewendet: Die Delegierung von {who} wird aufgehoben (Nonce und Code dieses Kontos ließen das in diesem Block zu)',
	AuthorizationApplied:
		'angewendet: {who} führt ab dann den Code von {to} aus (Nonce und Code dieses Kontos ließen das in diesem Block zu)',
	AuthorizationNonceSender:
		'ihre Nonce ist {nonce}, und {who} (der Absender) hat in diesem Block die Nonce {n}, die durch die eigene Transaktion des Absenders auf {next} steigt, bevor Autorisierungen angewendet werden; angenommen wird daher nur die Nonce {next}',
	AuthorizationNonceOther: 'ihre Nonce ist {nonce}, und {who} hat in diesem Block die Nonce {n}',
	AuthorizationNonceUnread:
		'ihre Nonce ({nonce}) ist nicht die Nonce von {who} in diesem Block, oder {who} hat anderen Code als eine Delegierung (die Simulation zeigt keine angewendete Delegierung; die Nonce dieses Kontos wird hier nicht ausgelesen)',
	AuthorizationSkipped:
		'Die Autorisierung an {to}, signiert von {who}, wird in dieser Simulation vom Protokoll übersprungen: {why}. Das Konto wird dadurch nicht delegiert, und die Simulation zeigt es so.',
	MaySpend:
		'{spender} darf danach jederzeit {unlimited|true:{largest|true:einen unbegrenzten Betrag (den größten Wert von uint{bits})|false:einen faktisch unbegrenzten Betrag (bis zu {amount}: 2^128 kleinste Einheiten oder mehr)}|false:bis zu {amount}} aus {whose|AccountYours:Ihrem Bestand|AccountTheSenders:dem Bestand des Absenders|other:dem Bestand des Safe} an {token} ausgeben, bis {whose|AccountYours:Sie die Genehmigung widerrufen|AccountTheSenders:der Absender die Genehmigung widerruft|other:der Safe die Genehmigung widerruft} ({known}).',
	BecomesOperator:
		'{operator} wird Operator für jeden Token der Sammlung {token} im Bestand {whose|AccountYours:Ihres Kontos|AccountTheSenders:des Absenders|other:des Safe}, jetzt und künftig ({known}).',
	MayMoveThroughPermit2:
		'{spender} darf danach {unlimited|true:{largest|true:einen unbegrenzten Betrag (den größten Wert von uint{bits})|false:einen faktisch unbegrenzten Betrag (bis zu {amount}: 2^128 kleinste Einheiten oder mehr)}|false:bis zu {amount}} aus {whose|AccountYours:Ihrem Bestand|AccountTheSenders:dem Bestand des Absenders|other:dem Bestand des Safe} an {token} über Permit2 übertragen{until|TimeNeverLargest: (Ablaufzeit: {until}), bis|other:, bis zum {until} oder bis} {whose|AccountYours:Sie die Genehmigung widerrufen|AccountTheSenders:der Absender die Genehmigung widerruft|other:der Safe die Genehmigung widerruft} ({known}). Permit2 überträgt einen Token nur, wenn {whose|AccountYours:Ihr Konto|AccountTheSenders:das Konto des Absenders|other:der Safe} Permit2 für diesen Token genehmigt hat.',
	StorageSafeSingleton:
		'die Implementierung des Safe-Proxys (masterCopy), seine erste Speichervariable im veröffentlichten Quellcode',
	StorageSafeNonce: 'die Nonce des Safe (Safe 1.1.1 bis 1.4.1 halten sie in Slot 5)'
} satisfies Partial<Record<MsgKey, Template>>;
