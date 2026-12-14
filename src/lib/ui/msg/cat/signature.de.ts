/**
 * Die Meldungen des Kerns, Signaturen: der deutsche Text jeder id. In `DE` (`../de.ts`)
 * eingefügt. Was nicht gelesen wurde, heißt „hier nicht gelesen“ oder „nicht ermittelt“, nie
 * „keine“. Ein Wert im Slot wird nie gebeugt: „des Tokens {token}“, „an der Adresse {address}“,
 * „gehört der Adresse {owner}“.
 */
import type { MsgKey, Template } from '../types.ts';

export const DE_SIGNATURE = {
	SigTheTypedDataCouldNotBeRead: 'Das ist kein gültiges JSON.',
	SigWhoSignsIt:
		'Die Anfrage nennt keinen Unterzeichner. Ob der Unterzeichner derjenige ist, dem die Token oder die Order gehören, und ob Erlöse an ihn gehen, ist hier nicht ermittelt.',
	SigNoPracticalDeadline:
		'Die Signatur kann jederzeit eingereicht werden, bis ihre Nonce verbraucht ist.',
	SigWhichTokenThisIs:
		'Name, Symbol und Dezimalstellen des Tokens werden hier nicht gelesen; Beträge stehen in kleinsten Einheiten.',
	SigWhetherTheNonceIsCurrent:
		'Die Signatur ist nur verwendbar, solange die Nonce des Inhabers beim Token der signierten entspricht; das wird hier nicht gelesen.',
	SigWhoTheSpenderIs:
		'Ob die berechtigte Adresse ein bekannter Smart Contract oder das Konto einer Person ist, wird hier nicht geprüft.',
	SigNoPracticalDeadline2:
		'Die Autorisierung kann jederzeit eingereicht werden, bis sie verwendet oder annulliert ist.',
	SigWhetherTheTokenHonoursThis:
		'Ob der Smart Contract an der prüfenden Adresse EIP-3009 so umsetzt, wie es spezifiziert ist, entscheidet sein Code.',
	SigDataMayBeAHash:
		'Die innere Nachricht ist 32 Bytes lang: Die Nachricht kann der Hash von irgendetwas sein (einer Transaktion, einer anderen Nachricht), was die Anfrage nicht zeigt.',
	SigWhatTheInnerMessageIs:
		'Die Bytes der inneren Nachricht stehen oben; ihre Bedeutung legt der Anfragende fest, sie wird hier nicht gedeutet.',
	SigNoDeadline:
		'Ablauf 0: Die Signatur kann jederzeit eingereicht werden, bis ihre Nonce verbraucht ist.',
	SigWhichTokenThisIs2: 'Name und Symbol des Tokens werden hier nicht gelesen.',
	SigWhetherTheNonceIsCurrent2: 'Die Nonce des Inhabers beim Token wird hier nicht gelesen.',
	SigWhetherPermit2MayMoveTheseTokens:
		'Permit2 kann einen Token nur übertragen, wenn der Unterzeichner Permit2 für diesen Token genehmigt hat (eine ERC-20-Genehmigung); das wird hier nicht gelesen.',
	SigWhetherTheNoncesAreCurrent:
		'Jede signierte Nonce muss der aktuellen Nonce von Permit2 für diesen Inhaber, diesen Token und diese berechtigte Adresse entsprechen; hier nicht gelesen.',
	SigWhichTokensTheseAre:
		'Namen, Symbole und Dezimalstellen werden hier nicht gelesen; Beträge stehen in kleinsten Einheiten.',
	SigWhetherPermit2MayMoveTheseTokens2:
		'Permit2 kann einen Token nur übertragen, wenn der Unterzeichner Permit2 für diesen Token genehmigt hat; hier nicht gelesen.',
	SigWhetherTheNonceIsUnused:
		'Die Nonces von Permit2 sind einmal verwendbar, in beliebiger Reihenfolge; ob diese hier schon verbraucht ist, wird nicht gelesen.',
	SigNothingGuaranteedInReturn:
		'Jeder Ausgabebetrag an den Unterzeichner hat ein Minimum von 0: Eine Ausführung kann also auch ergeben, dass der Unterzeichner nichts erhält.',
	SigWhetherPermit2MayMoveTheseTokens3:
		'Permit2 kann einen Token nur übertragen, wenn die tauschende Adresse Permit2 für diesen Token genehmigt hat; hier nicht gelesen.',
	SigWhoOwnsTheSafe:
		'Ob der Unterzeichner ein Inhaber des Safe ist und wie hoch der Schwellenwert des Safe ist, wird hier nicht gelesen.',
	SigWhetherTheNonceIsCurrent3:
		'Die aktuelle Nonce des Safe wird hier nicht gelesen; eine künftige Nonce bleibt später verwendbar.',
	SigWhatTheDelegatecallDoesBeyondOneRun:
		'Per DELEGATECALL ausgeführter Code handelt als der Safe selbst. Die Simulation führt ihn einmal aus, auf dem Zustand eines Blocks; was dieser Code in anderen Zuständen tut und was seine Änderungen später bewirken, ist nicht bekannt.',
	SigNothingComesBackToTheOfferer:
		'Keine Position der Gegenleistung wird an den Ersteller der Order gezahlt: Wer die Order ausführt, erhält die angebotenen Positionen, und jede Zahlung geht an andere.',
	SigWhatTheItemsAreWorth:
		'Preise sind hier nicht bekannt: Vergleichen Sie, was die Order hergibt, mit dem, was an den Ersteller der Order zurückfließt.',
	SigWhichTokenIdsACriteriaItemCovers:
		'Eine Kriterien-Position passt zu jeder ID unter einer Merkle-Root (bei Root 0 zu jeder ID überhaupt); welche IDs das sind, ist hier nicht ermittelt.',
	SigWhetherTheCounterIsCurrent:
		'Der Zähler des Erstellers der Order bei Seaport wird hier nicht gelesen; wird er erhöht, ist die Order annulliert.',
	SigWhetherTheItemsCanMove:
		'Seaport (oder der Conduit) braucht für jeden angebotenen Token eine Genehmigung des Erstellers der Order; hier nicht gelesen.',
	SigWhatTheAppDataSays:
		'Die App-Daten sind der Hash eines Dokuments, das off-chain liegt; es kann Hooks enthalten, die rund um die Abwicklung laufen, und eine Partnergebühr. Was darin steht, wird nur aus einem Dokument gelesen, dessen hier berechneter Hash dem signierten entspricht (siehe den Abschnitt zu den App-Daten).',
	SigWhetherTheTokensCanMove:
		'Für die Abwicklung braucht es eine Genehmigung des Inhabers für den Verkaufs-Token (an den Vault-Relayer von CoW Protocol); hier nicht gelesen.',
	SigTheOrderNeverExpires: 'Die MakerTraits der Order legen kein Ablaufdatum fest.',
	SigWhatTheOrderSExtensionOrInteractionsDo:
		'Die Order enthält eine Erweiterung oder Interaktionsaufrufe (in ihrem Salt festgeschrieben); was sie tun, wird hier nicht gedeutet.',
	SigWhetherTheTokensCanMove2:
		'Der Router braucht eine Genehmigung des Erstellers der Order für dessen angebotenen Token; hier nicht gelesen.',
	UnlimitedPermit2Allowance:
		'{spender} könnte den gesamten Bestand des Tokens {token} übertragen, den der Unterzeichner hält, bis die Genehmigung abläuft.',
	AllowanceLastsUntil:
		'{until|TimeNeverLargest:Die Genehmigung für den Token {token} läuft nicht ab. Ablaufzeit: {until}.|other:Die Genehmigung für den Token {token} gilt bis zum {until}.}',
	SpenderCouldTakeAllOwners:
		'{spender} könnte alle Token des Inhabers übertragen, jetzt und künftig.',
	SpenderCouldTakeAllHolders:
		'{spender} könnte alle Token des Inhabers übertragen, jetzt und künftig.',
	DelegatecallRunsAsSafe:
		'Der Code an der Adresse {to} würde als der Safe selbst laufen, mit voller Kontrolle über den Speicher und die Vermögenswerte des Safe.',
	DelegatecallReadsAsTokenCall:
		'Die Daten rufen {name} auf, was wie ein gewöhnlicher Token-Aufruf aussieht. Mit DELEGATECALL läuft aber der eigene Code der Adresse {to}, und zwar als der Safe: Was dieser Code unter dem Funktionsnamen {name} auch tut, er kann den Speicher des Safe umschreiben (seine Inhaber, seine Implementierung) oder seine Vermögenswerte übertragen.',
	ChangesTheSafeItself:
		'Die Transaktion ruft die eigene Funktion {name} des Safe auf: Dieser Aufruf ändert, wer den Safe kontrolliert oder was für ihn handeln darf.',
	OneOwnerAlone:
		'Der Aufruf setzt den Schwellenwert des Safe auf 1: Danach kann jeder einzelne Inhaber allein jede Transaktion des Safe ausführen.',
	OneOwnerAloneAdded:
		'Der Aufruf setzt den Schwellenwert des Safe auf 1: Danach kann jeder einzelne Inhaber allein jede Transaktion des Safe ausführen, auch der hinzugefügte ({added}).',
	TokenSymbolDecimals: '{symbol}, {decimals} Dezimalstellen',
	TokenSymbolNoDecimals: '{symbol} (keine Dezimalstellen gemeldet)',
	TokenNoSymbolDecimals: 'kein Symbol gemeldet, {decimals} Dezimalstellen',
	TokenAnswersNeither:
		'antwortet weder auf symbol() noch auf decimals(): möglicherweise kein Token',
	AddressNamed: '{address} ({name})',
	FormatIs: '{format}',
	AmountUnlimited: 'unbegrenzt',
	RawUnitsParen: '{n} (kleinste Einheiten)',
	AmountAtBlock: '{amount} in Block {block}',
	SignedIsWholeBalance:
		'der signierte Betrag entspricht dem gesamten Guthaben des Zahlers in diesem Token in Block {block}',
	BalanceUndetermined: 'nicht ermittelt: Der Token beantwortet balanceOf nicht',
	AuthorizationStateUnused:
		'in Block {block} unbenutzt: authorizationState ist false, der Token würde die Autorisierung also genau einmal annehmen',
	AuthorizationStateUsed:
		'authorizationState ist in Block {block} true: Diese Nonce wurde verwendet oder annulliert, der Token nimmt diese Signatur also nicht mehr an.',
	AuthorizationStateUnanswered:
		'Der Smart Contract beantwortet authorizationState(authorizer, nonce) nicht: Ob diese Autorisierung verwendet wurde, ist nicht ermittelt, und möglicherweise setzt der Smart Contract EIP-3009 nicht um.',
	TokenNonceCurrent: 'aktuell: {nonce} ist die nächste Nonce, die der Token erwartet',
	TokenNonceUsed:
		'Der Token erwartet die Nonce {nonce}; die Nonce {signed} dieser Signatur wurde bereits verwendet, die Signatur kann also nicht mehr eingereicht werden.',
	TokenNonceLater:
		'Der Token erwartet die Nonce {nonce}; diese Signatur (Nonce {signed}) wird erst verwendbar, wenn die früheren verbraucht sind.',
	TokenNonceUnanswered:
		'Der Smart Contract beantwortet nonces(owner) nicht: Möglicherweise setzt er diese Permit-Signatur nicht um.',
	DomainMatches:
		'stimmt mit dem Ergebnis von {getter} des Smart Contracts überein: Die Domain in der Anfrage ist die, die dieser Smart Contract prüft (ob sie an eine Chain gebunden ist, legt die Domain selbst fest, siehe oben)',
	DomainDiffers:
		'Der Wert von {getter} des Smart Contracts ist {theirs}, nicht der aus der Anfrage berechnete Wert {computed}: Eine Signatur über diese Anfrage wäre dort nicht gültig (Name, Version, Chain oder Smart Contract weichen ab).',
	DomainUnanswered: 'Der Smart Contract beantwortet {getter} nicht.',
	Permit2NotApproved:
		'Der Unterzeichner hat Permit2 für {token} nicht genehmigt: Bis eine Genehmigung für Permit2 bei diesem Token gesendet wird, kann die Signatur den Token nicht übertragen.',
	NonceCurrent: 'aktuell: {nonce}',
	NonceUnused: 'unbenutzt',
	Permit2NonceUsed:
		'{who^} erwartet für diesen Token und diese berechtigte Adresse die Nonce {nonce}; die signierte Nonce {signed} kann nicht mehr verwendet werden.',
	Permit2NonceLater:
		'{who^} erwartet die Nonce {nonce}; die signierte Nonce {signed} ist noch nicht verwendbar.',
	Permit2NonceMarkedUsed:
		'{who^} hat die Nonce dieser Signatur als verbraucht markiert: Diese Nonce kann nicht mehr verwendet werden.',
	SignerNotSafeOwner:
		'{signer} gehört nicht zu den Inhabern des Safe: Der Safe zählt diese Signatur nicht.',
	NoGetOwners: 'Der prüfende Smart Contract beantwortet getOwners() nicht.',
	SafeThresholdNeeded: '{n|one:{n} Signatur erforderlich|other:{n} Signaturen erforderlich}',
	SafeNonceCurrent: 'aktuell: {nonce}, die nächste auszuführende Transaktion',
	SafeNonceAlreadyUsed:
		'Die Nonce des Safe ist {nonce}: Eine Transaktion mit Nonce {signed} wurde bereits ausgeführt, diese hier kann also nicht mehr ausgeführt werden.',
	SafeNonceLater:
		'Die Nonce des Safe ist {nonce}: Diese Transaktion (Nonce {signed}) kann erst nach den vorherigen ausgeführt werden.',
	NftNotOfferers:
		'{collection} #{id} gehört der Adresse {owner}, nicht dem Ersteller der Order: Solange das so ist, kann die Order nicht ausgeführt werden.',
	OperatorMayMoveItems:
		'{operator} darf die Positionen des Erstellers der Order aus dieser Sammlung übertragen',
	OperatorNotApproved:
		'Der Ersteller der Order hat {operator} für {collection} nicht genehmigt: Bis er das tut, können die angebotenen Positionen nicht übertragen werden; die Order kann so, wie sie ist, nicht ausgeführt werden.',
	OperatorUnanswered:
		'{collection} beantwortet isApprovedForAll nicht: Ob die Positionen übertragen werden können, ist nicht bekannt.',
	SeaportCancelled:
		'Der Zähler des Erstellers der Order ist {counter}, nicht der signierte Wert {signed}: Seaport nimmt diese Order nicht mehr an.',
	NoGetCounter: 'Der prüfende Smart Contract beantwortet getCounter() nicht.',
	PartyNoCode: '{address}: kein Code in Block {block}',
	PartyNoCodeSigner: '{address}: kein Code in Block {block} (der Unterzeichner)',
	PartyDelegated: '{address}: ein Konto, das an {delegate} delegiert ist (EIP-7702)',
	PartyContract:
		'{address}: ein Smart Contract ({bytes|one:{bytes} Byte Code|other:{bytes} Bytes Code})',
	CodeIsPublishedHere:
		'{name}: Der Code entspricht dem der veröffentlichten Bereitstellung {kind} ({address}), und dies ist genau diese Adresse',
	CodeIsPublishedElsewhere:
		'{name}: Der Code entspricht dem der veröffentlichten Bereitstellung {kind} ({address}), hier erneut bereitgestellt',
	DeadlineInDays:
		'etwa {days|one:{days} Tag|other:{days} Tage} ab dem Zeitpunkt von Block {block} ({time}), on-chain gelesen',
	DeadlineUnderADay:
		'weniger als ein Tag ab dem Zeitpunkt von Block {block} ({time}), on-chain gelesen',
	WhatIsSignedUndetermined:
		'Nicht ermittelt: Der Export gibt nicht an, welcher Safe in welchem Netzwerk gemeint ist (fehlend: {fields}), und der Hash, den die Inhaber signieren, wird über beides berechnet.',
	FieldsNotSigned:
		'{n|one:Das Feld {fields} ist in keinem Typ deklariert und gehört daher nicht zu dem, was signiert wird, auch wenn eine Seite es anzeigen könnte.|other:Die Felder {fields} sind in keinem Typ deklariert und gehören daher nicht zu dem, was signiert wird, auch wenn eine Seite sie anzeigen könnte.}',
	FormatNotRecognized:
		'Was diese Signatur erlaubt, entscheidet der Code an der Adresse {contract}: Die Felder der Nachricht stehen oben, was sie bedeuten, wird hier aber nicht gedeutet.',
	FormatNotRecognizedNoContract:
		'Was diese Signatur erlaubt, entscheidet der Code des Smart Contracts, der sie prüft: Die Felder der Nachricht stehen oben, was sie bedeuten, wird hier aber nicht gedeutet.',
	DomainNoChainId:
		'Die Domain hat keine chainId: Dieselbe Signatur ist also in jedem Netzwerk gültig, in dem der prüfende Smart Contract diese Domain akzeptiert.',
	DomainChainNotSigned:
		'Die Domain nennt eine Chain, ihr Typ enthält aber keine chainId, also wird sie nicht signiert: Dieselbe Signatur ist in jedem Netzwerk gültig, in dem der prüfende Smart Contract diese Domain akzeptiert.',
	OrderBuysPaidElsewhere:
		'Was die Order kauft, wird an {receiver} ausgezahlt, nicht an den Unterzeichner.',
	OrderReceivesPaidElsewhere:
		'Was die Order erhält, wird an {receiver} ausgezahlt, nicht an den Unterzeichner.',
	LibraryMultiSendCallOnly:
		'Der Code des Ziels ist {name} (sein Hash ist der, den safe-deployments veröffentlicht): eine Bibliothek, die Safe zum Aufruf per DELEGATECALL veröffentlicht. Diese Bibliothek führt die Aufrufe des Bündels nacheinander aus, jeden vom Safe aus, und lehnt das ganze Bündel ab, wenn einer davon ein DELEGATECALL ist. Die Bibliothek läuft als der Safe; was sie tut, tut also der Safe selbst.',
	LibraryMultiSend:
		'Der Code des Ziels ist {name} (sein Hash ist der, den safe-deployments veröffentlicht): eine Bibliothek, die Safe zum Aufruf per DELEGATECALL veröffentlicht. Diese Bibliothek führt die Aufrufe des Bündels nacheinander aus, jeden vom Safe aus. Die Bibliothek läuft als der Safe; was sie tut, tut also der Safe selbst.',
	LibrarySignMessageLib:
		'Der Code des Ziels ist {name} (sein Hash ist der, den safe-deployments veröffentlicht): eine Bibliothek, die Safe zum Aufruf per DELEGATECALL veröffentlicht. Diese Bibliothek markiert im Speicher des Safe eine Nachricht als vom Safe signiert (für Prüfungen nach EIP-1271). Die Bibliothek läuft als der Safe; was sie tut, tut also der Safe selbst.',
	LibraryCreateCall:
		'Der Code des Ziels ist {name} (sein Hash ist der, den safe-deployments veröffentlicht): eine Bibliothek, die Safe zum Aufruf per DELEGATECALL veröffentlicht. Diese Bibliothek stellt einen Smart Contract bereit, mit dem Safe als bereitstellender Adresse. Die Bibliothek läuft als der Safe; was sie tut, tut also der Safe selbst.',
	LibrarySafeMigration:
		'Der Code des Ziels ist {name} (sein Hash ist der, den safe-deployments veröffentlicht): eine Bibliothek, die Safe zum Aufruf per DELEGATECALL veröffentlicht. Diese Bibliothek stellt den Safe auf einen anderen veröffentlichten Safe-Singleton um und kann seinen Fallback-Handler setzen. Die Bibliothek läuft als der Safe; was sie tut, tut also der Safe selbst.',
	LibrarySafeToL2Migration:
		'Der Code des Ziels ist {name} (sein Hash ist der, den safe-deployments veröffentlicht): eine Bibliothek, die Safe zum Aufruf per DELEGATECALL veröffentlicht. Diese Bibliothek stellt den Safe auf die L2-Version seines Singletons um. Die Bibliothek läuft als der Safe; was sie tut, tut also der Safe selbst.',
	LibraryWithBatch:
		'{library} Das Bündel enthält {n|one:{n} Aufruf|other:{n} Aufrufe}, {n|one:kein DELEGATECALL|other:keiner davon ein DELEGATECALL}; die Simulation zeigt, was {n|one:er bewirkt|other:sie bewirken}.',
	UnlimitedPermit2Expired:
		'Die Signatur erteilt eine Genehmigung in unbegrenzter Höhe für den Token {token}, aber diese Genehmigung ist bereits abgelaufen (Ablauf: {at}, vor dem gelesenen Block): Niemand kann damit etwas übertragen.',
	GrantHolds: '{meaning} Das trifft zu, sofern {rests}.',
	GrantMeansPermit:
		'Wer diese Signatur hat, kann sie beim Token einreichen. Damit wird die Genehmigung für {spender} über die Token von {owner} auf {unlimited|true:einen unbegrenzten Betrag|false:{amount} (kleinste Einheiten)} gesetzt (eine bestehende Genehmigung wird ersetzt), und die berechtigte Adresse kann danach jederzeit bis zu diesem Betrag übertragen: Die Genehmigung selbst läuft nicht ab, die Frist begrenzt nur, bis wann die Signatur eingereicht werden kann.',
	GrantMeansTransferAuth:
		'{receive|true:Nur die Adresse {to} (der Zahlungsempfänger, als Aufrufer von receiveWithAuthorization) kann diese Signatur beim Token einreichen|false:Wer diese Signatur hat, kann sie beim Token einreichen}; der Token überträgt dann einmalig {unlimited|true:einen unbegrenzten Betrag|false:{amount} (kleinste Einheiten)} von {from} an {to}, und die Nonce ist danach verbraucht. Eingereicht werden kann sie nur nach dem Zeitpunkt „Verwendbar nach“ und vor dem Zeitpunkt „Verwendbar vor“.',
	GrantMeansSafeMessage:
		'Sobald so viele Inhaber des Safe {safe|GrantNotNamed:(Adresse nicht angegeben)|other:an der Adresse {safe}} dies signiert haben, wie sein Schwellenwert verlangt, beantwortet der Safe isValidSignature (ERC-1271) für die innere Nachricht so, als hätte der Safe sie signiert: Jeder Smart Contract, der die Signatur des Safe für diese Nachricht akzeptiert, handelt dann danach. Was die innere Nachricht bedeutet, sagt sie selbst nicht.',
	GrantMeansAuthority:
		'Wer diese Signatur hat, kann sie {at|GrantNotNamed:bei einem nicht angegebenen Smart Contract|other:beim Smart Contract {at}} einreichen ({function}); damit darf die Adresse {who} dort für {signer|true:den Unterzeichner|false:{owner}} handeln: {scope}',
	GrantMeansAuthorityRevoked:
		'Wer diese Signatur hat, kann sie {at|GrantNotNamed:bei einem nicht angegebenen Smart Contract|other:beim Smart Contract {at}} einreichen ({function}); damit verliert die Adresse {who} das Recht, dort für {signer|true:den Unterzeichner|false:{owner}} zu handeln.',
	ScopeComet:
		'In Compound III (Comet; allowBySig liegt in der Erweiterung CometExt) darf ein Manager das Basis-Asset und das Kollateral des Kontos abheben und übertragen sowie zulasten des Kontos Kredit aufnehmen (hasPermission von Comet).',
	ScopeMorpho:
		'In Morpho Blue darf eine autorisierte Adresse für das Konto abheben, Kredit aufnehmen und Kollateral abheben (_isSenderAuthorized von Morpho).',
	ScopeAave:
		'In Aave V3 darf der Empfänger der Delegierung auf Rechnung des Delegierenden Kredit aufnehmen, bis zur Höhe des signierten Betrags (Kreditdelegierung): Die Schuld trägt der Delegierende.',
	GrantMeansCancelAuth:
		'Wer diese Signatur hat, kann sie beim Token einreichen; der Token markiert dann die Autorisierung von {authorizer} mit dieser Nonce als verwendet: Sie kann nicht mehr eingereicht werden.',
	GrantMeansDaiAllowed:
		'Wer diese Signatur hat, kann sie beim Token einreichen. Damit wird die Genehmigung für {spender} über die Token von {holder} auf das größte uint256 gesetzt (unbegrenzt), und die berechtigte Adresse kann sie jederzeit nutzen.',
	GrantMeansDaiRevoked:
		'Wer diese Signatur hat, kann sie einreichen und damit die Genehmigung für {spender} über die Token von {holder} auf 0 setzen.',
	GrantMeansPermit2Allowance:
		'Wer diese Signatur hat, kann sie bis zur Frist der Signatur bei Permit2 einreichen. Permit2 erlaubt {spender} dann, bis zu {unlimited|true:einem unbegrenzten Betrag|false:{amount} (kleinste Einheiten)} des Tokens {token} vom Unterzeichner über Permit2 zu übertragen, bis die Genehmigung abläuft; jede Übertragung verringert sie{largest|true:, außer dass eine unbegrenzte Genehmigung nie verringert wird|false:}.',
	GrantMeansPermit2Transfer:
		'Nur {spender} kann diese Signatur verwenden, einmal und bis zur Frist, um bis zu {unlimited|true:einem unbegrenzten Betrag|false:{amount} (kleinste Einheiten)} des Tokens {token} vom Unterzeichner an eine selbst gewählte Adresse zu übertragen: Der Empfänger ist nicht Teil dessen, was signiert wird.',
	GrantMeansUniswapXRejected:
		'Der Reactor lehnt diese Order so, wie sie signiert ist, ab: {reasons^}. Der Reactor kann diese Signatur nicht verwenden, also wird mit ihr nichts übertragen.',
	GrantMeansUniswapX:
		'Bis zur Frist der Order kann ein Ausführender sie einmal vom Reactor ausführen lassen: Der Reactor nimmt über Permit2 bis zu {unlimited|true:einem unbegrenzten Betrag|false:{amount} (kleinste Einheiten)} des Tokens {token} von {swapper} und gibt sie dem Ausführenden, der in derselben Transaktion Folgendes zahlen muss: {pays}; bleibt eine Auszahlung dahinter zurück, schlägt die gesamte Ausführung fehl. Innerhalb dieser Grenzen hängen die Beträge vom Zeitpunkt der Ausführung ab{cosigner|true: und vom Mitunterzeichner|false:}.',
	UniswapXPays:
		'{unlimited|true:einen unbegrenzten Betrag|false:mindestens {amount} (kleinste Einheiten)} des Tokens {token} an {to}',
	UniswapXPaysNothing: 'nichts (die Order hat keine Auszahlungen)',
	UxRejectInputAbove:
		'der Startbetrag des Einsatzes liegt über seinem Endbetrag (IncorrectAmounts)',
	UxRejectOutputBelow:
		'bei einer Auszahlung liegt der Startbetrag unter dem Endbetrag (IncorrectAmounts)',
	UxRejectBothDecay:
		'sowohl der Einsatz als auch eine Auszahlung verändern sich im Zeitverlauf (InputAndOutputDecay)',
	UxRejectEndBeforeStart:
		'die Veränderung der Beträge endet, bevor sie beginnt (OrderEndTimeBeforeStartTime)',
	UxRejectDeadlineBeforeEnd:
		'die Frist der Order liegt vor dem Ende der Veränderung der Beträge (DeadlineBeforeEndTime)',
	UxRejectCurve: 'eine Abklingkurve hat mehr als 16 Punkte (InvalidDecayCurve)',
	UxRejectReactor:
		'die Order nennt die Adresse {reactor} als ihren Reactor, nicht die berechtigte Adresse (InvalidReactor)',
	UxRejectToken:
		'die signierte Übertragung betrifft den Token {signed}, nicht den Einsatz-Token der Order, {input}',
	UxRejectAmount:
		'die signierte Übertragung lautet auf bis zu {signed} (kleinste Einheiten), nicht auf den größten Einsatz der Order, {input}',
	UxRejectNonce: 'die signierte Nonce ist nicht die der Order',
	UxRejectDeadline: 'die signierte Frist ist nicht die der Order',
	UxRejectedNotFillable:
		'{reasons^}. Was die Order zeigt, ist nicht das, was ausgeführt werden kann: Der Reactor bildet die Übertragung aus der Order und prüft sie, daher kann diese Signatur dafür nicht verwendet werden.',
	GrantMeansSafeTx:
		'Diese Signatur ist die Bestätigung genau dieser Transaktion (dieser Nonce) durch einen Inhaber. Sobald genug Inhaber sie bestätigt haben (der Schwellenwert des Safe), kann jeder sie ausführen, und der Safe richtet {delegate|true:einen DELEGATECALL|false:einen Aufruf} an {to}{data|true: mit den Daten oben|false:}{paid|true: und zahlt danach an {receiver} eine Gas-Erstattung: {refund}|false:}.',
	GrantMeansSeaportRestricted:
		'{offerer|true:Der Ersteller der Order|false:Die Zone selbst} oder eine Adresse, der die Zone {zone} zustimmt, darf die Order ausführen, solange sie gültig ist (eine eingeschränkte Order, wie Seaport FULL_RESTRICTED und PARTIAL_RESTRICTED festlegt), und erhält alle angebotenen Positionen vom Ersteller der Order, sofern jede Position der Gegenleistung in derselben Ausführung an ihren Empfänger gezahlt wird.',
	GrantMeansSeaportOpen:
		'Wer die Order ausführt, solange sie gültig ist (jede Adresse: Der Order-Typ schränkt das nicht ein), erhält alle angebotenen Positionen vom Ersteller der Order, sofern jede Position der Gegenleistung in derselben Ausführung an ihren Empfänger gezahlt wird.',
	GrantMeansCowSell:
		'Solver können diese Order abwickeln, bis sie abläuft: Verkauft werden bis zu {sell_amount} (kleinste Einheiten) des Tokens {sell} (zuzüglich einer Gebühr von bis zu {fee}) für mindestens {buy_amount} (kleinste Einheiten) des Tokens {buy}, ausgezahlt an {owner|true:den Inhaber der Order|false:{to}}.',
	GrantMeansCowBuy:
		'Solver können diese Order abwickeln, bis sie abläuft: Gekauft werden genau {buy_amount} (kleinste Einheiten) des Tokens {buy}, ausgezahlt an {owner|true:den Inhaber der Order|false:{to}}, für höchstens {sell_amount} (kleinste Einheiten) des Tokens {sell} (zuzüglich einer Gebühr von bis zu {fee}).',
	GrantMeansCowKindUnknown:
		'Die Art der Order ist {kind}, weder sell noch buy: Der Abwicklungs-Smart-Contract lehnt sie ab.',
	GrantMeansOneInchExtension:
		'Wer die Order ausführen darf (siehe oben), kann bis zu ihrem Ablauf den Vermögenswert des Erstellers der Order gegen den des Ausführenden eintauschen; die Order hat eine Erweiterung, die die Beträge ändern kann, daher ist der signierte Kurs keine Grenze (siehe unten).',
	GrantMeansOneInch:
		'Wer die Order ausführen darf (siehe oben), kann bis zu ihrem Ablauf den Vermögenswert des Erstellers der Order gegen den des Ausführenden eintauschen, zum signierten Kurs; Teilausführungen nehmen einen anteiligen Teil, sofern die Order sie nicht verbietet.',
	RestsEip2612: 'der Token EIP-2612 so umsetzt, wie die EIP es festlegt',
	RestsEip3009: 'der Token EIP-3009 so umsetzt, wie die EIP es festlegt',
	RestsSafeFallbackHandler:
		'der Fallback-Handler des Safe der CompatibilityFallbackHandler von Safe in der von Safe veröffentlichten Form ist',
	RestsPublishedSource: 'der Smart Contract dies so umsetzt wie sein veröffentlichter Quellcode',
	RestsDaiPermit:
		'der Token das Permit von DAI umsetzt (allowed: das größte uint256, sonst 0; expiry 0: läuft nie ab)',
	RestsPermit2Allowance:
		'der prüfende Smart Contract Permit2 in der veröffentlichten Form ist (AllowanceTransfer)',
	RestsPermit2Signature:
		'der prüfende Smart Contract Permit2 in der veröffentlichten Form ist (SignatureTransfer)',
	RestsNotPermit2:
		'sich der prüfende Smart Contract so verhält wie Permit2, was hier nicht der Fall ist (siehe die Risiken)',
	RestsUniswapX:
		'die berechtigte Adresse der Reactor {reactor} von UniswapX in der veröffentlichten Form ist, und zwar an der Adresse, die UniswapX für die Chain-ID {chain} angibt (Liste von Elume; ob der Code dort dieser Reactor ist, wird hier nicht geprüft){canonical|true:|false:, und sich der prüfende Smart Contract so verhält wie Permit2, was hier nicht der Fall ist (siehe die Risiken)}',
	RestsSafeVersion:
		'der Safe an der prüfenden Adresse ein Safe 1.1.1 oder neuer in der veröffentlichten Form ist',
	RestsSeaport: 'der prüfende Smart Contract Seaport in der veröffentlichten Form ist',
	RestsNotSeaport:
		'sich der prüfende Smart Contract so verhält wie Seaport, was hier nicht der Fall ist (siehe die Risiken)',
	RestsCow:
		'der prüfende Smart Contract der Abwicklungs-Smart-Contract von CoW Protocol in der veröffentlichten Form ist (GPv2Order)',
	RestsNotCow:
		'sich der prüfende Smart Contract so verhält wie der Abwicklungs-Smart-Contract von CoW Protocol, was hier nicht der Fall ist (siehe die Risiken)',
	RestsOneInch:
		'der prüfende Smart Contract der Router von 1inch ist und die Maker-Traits der Order so aufgebaut sind, wie es die veröffentlichte MakerTraitsLib des Protokolls beschreibt (aus dem Quellcode gelesen, nicht mit dem bereitgestellten Code abgeglichen)',
	RestsNotOneInch:
		'sich der prüfende Smart Contract so verhält wie der Router von 1inch, was hier nicht der Fall ist (siehe die Risiken)',
	OrderPaysTheOfferer:
		'Die Order gibt {n|one:einen Posten|other:{n} Posten} her und zahlt dem Ersteller dafür laut Signatur {back}. Preise sind hier nicht bekannt: Vergleichen Sie den Wert der Posten mit diesem Betrag.',
	SigDeadlineFarOff:
		'Die Frist der Signatur ist {time}: Bis dahin kann sie jederzeit eingereicht werden, solange ihre Nonce nicht verbraucht ist.',
	CancelPermitNonce:
		'Bis sie eingereicht ist, kann diese Signatur bis zu ihrer Frist verwendet werden. Die Freigabe auf 0 zu setzen widerruft sie nicht: Die Permit-Nonce des Inhabers bleibt dabei, wie sie ist, und die Signatur kann danach weiterhin eingereicht werden. Nur das Verbrauchen dieser Nonce widerruft sie: ein anderes Permit des Inhabers für dieselbe Nonce einreichen (EIP-2612 und DAI definieren keine Funktion, die ein Permit widerruft).',
	CancelPermit2Allowance:
		'Bis sie eingereicht ist, kann diese Signatur bis zu ihrer Frist verwendet werden. Die Permit2-Freigabe zu entziehen (approve auf 0 oder lockdown) widerruft sie nicht: Beides ändert die Nonce nicht, für die sie signiert ist, und reicht man sie danach ein, wird die Freigabe erneut gesetzt. {function} von Permit2, vom Konto des Unterzeichners gesendet, widerruft sie, indem es diese Nonce weitersetzt.',
	CancelPermit2Unordered:
		'Bis sie verwendet ist, kann diese Signatur bis zu ihrer Frist genutzt werden, gleich welche Freigabe entzogen wird. {function} von Permit2, vom Konto des Unterzeichners gesendet, widerruft sie, indem es ihre Nonce als verbraucht markiert.',
	SafeModuleActsAlone:
		'Der Aufruf aktiviert {module} als Modul des Safe: Ab dann kann diese Adresse ohne die Signatur eines Inhabers jede Transaktion des Safe ausführen (execTransactionFromModule) und alles bewegen, was er hält, bis das Modul deaktiviert wird.',
	UxEveryOutputToOthers:
		'Jeder Output zahlt an eine andere Adresse, keiner an den Unterzeichner: {outputs}.',
	UxOutputTo: 'mindestens {amount} des Tokens {token} an {to}',
	FormatNotContractDetail:
		'Die Nachricht hat das Format von {what}, doch ihre Domain nennt {at}, nicht den kanonischen Vertrag von {what}. Was diese Signatur dort bewirkt, entscheidet allein der Code an {at}.',
	RecipientNotSigned:
		'Der Spender ({spender}) bestimmt, wohin die Token gehen, wenn er die Signatur verwendet.',
	WitnessSigned: 'Typ {kind}, in der Nachricht oben gezeigt',
	WitnessNotInterpreted:
		'Der Witness ({kind}) wird zusammen mit der Übertragung signiert; wozu er verpflichtet (eine Order, ihre Outputs, ihre Empfänger), entscheidet der Code des Spenders, und er wird hier nicht ausgelegt.'
} satisfies Partial<Record<MsgKey, Template>>;
