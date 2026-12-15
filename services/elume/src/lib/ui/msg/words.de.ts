/**
 * Deutsche Wörter der geschlossenen Wortmengen des Kerns (`MsgWord`), Zitatzuschreibungen
 * (`QuoteBy`) und Trennzeichen (`MsgSep`).
 *
 * Jedes Wort steht im Nominativ, so wie es an seiner Stelle im Satz gebraucht wird (nach einem
 * Doppelpunkt, als Subjekt, in Klammern). Nur vier Familien werden gebeugt, weil ihre Vorlagen
 * einen Fall verlangen; sie tragen Genus und Formen (docs/locales.md §4.3):
 *
 * - `Spender*` (berechtigte Adresse): `acc`, `dat` („für {spender:acc}“);
 * - `Subject*` (wer die Nonce führt): `nom` (klein), `acc`, `dat` („Nonce bei {spender:dat}“);
 * - `Message`, `Call`: `gen` („jedes Argument {whole:gen}“);
 * - `Account*`: `acc`, `dat` („unverändert für {account:acc}“).
 *
 * Netzwerknamen sind Namen und werden nie gebeugt: „im Netzwerk {network}“. `Status*` und
 * `Run*Word` sind Ergebniswörter, die nach einem Doppelpunkt oder nach „ist“/„war“ stehen
 * („on-chain: fehlgeschlagen“). Die Ordnungszahl ist die Zahl allein; die Vorlagen schreiben
 * „Transaktion Nr. {nth}“, damit kein Artikel an der Zahl hängt.
 */
import type { LocaleWords } from './words.ts';

export const WORDS_DE = {
	words: {
		SpenderTheSpender: {
			base: 'die berechtigte Adresse',
			gender: 'f',
			forms: { acc: 'die berechtigte Adresse', dat: 'der berechtigten Adresse' }
		},
		Spender1inchRouter: {
			base: 'der 1inch-Router',
			gender: 'm',
			forms: { acc: 'den 1inch-Router', dat: 'dem 1inch-Router' }
		},
		SpenderNotCanonicalPermit2: {
			base: 'der prüfende Smart Contract (nicht die kanonische Adresse von Permit2)',
			gender: 'm',
			forms: {
				acc: 'den prüfenden Smart Contract (nicht die kanonische Adresse von Permit2)',
				dat: 'dem prüfenden Smart Contract (nicht die kanonische Adresse von Permit2)'
			}
		},
		SignInUri: 'URI',
		SignInVersion: 'Version',
		SignInChainId: 'Chain-ID',
		SignInNonce: 'Nonce',
		SignInIssuedAt: 'Ausstellungszeit',
		SignInExpirationTime: 'Ablaufzeit',
		SignInNotBefore: 'Gültig ab',
		SignInRequestId: 'Anfrage-ID',
		NotSet: 'nicht festgelegt',
		FormatEip2612: 'EIP-2612-Permit (eine Token-Genehmigung)',
		FormatDai: 'Permit im DAI-Stil (eine Token-Genehmigung)',
		FormatPermit2Single: 'Permit2-Genehmigung (PermitSingle)',
		FormatPermit2Batch: 'Permit2-Genehmigungen (PermitBatch)',
		FormatPermit2Transfer: 'Einmalige Übertragung über Permit2 (PermitTransferFrom)',
		FormatPermit2BatchTransfer: 'Einmalige Übertragungen über Permit2 (PermitBatchTransferFrom)',
		FormatPermit2Witness:
			'Einmalige Übertragung über Permit2 mit Witness (PermitWitnessTransferFrom)',
		FormatUniswapXExclusive: 'UniswapX-Order (ExclusiveDutchOrder, über Permit2 signiert)',
		FormatUniswapXV2: 'UniswapX-Order (V2DutchOrder, über Permit2 signiert)',
		FormatUniswapXV3: 'UniswapX-Order (V3DutchOrder, über Permit2 signiert)',
		FormatSafeTx: 'Safe-Transaktion (SafeTx, Safe 1.1.1 und neuer)',
		FormatSeaport: 'Seaport-Order (OrderComponents)',
		FormatCow: 'Order bei CoW Protocol',
		FormatOneInch: '1inch-Limit-Order (v4)',
		FormatTransferAuthorization: 'Signierte Übertragung (EIP-3009 TransferWithAuthorization)',
		FormatReceiveAuthorization:
			'Signierte Übertragung an den Zahlungsempfänger (EIP-3009 ReceiveWithAuthorization)',
		FormatCancelAuthorization:
			'Annullierung einer signierten Übertragung (EIP-3009 CancelAuthorization)',
		FormatSafeMessage: 'Safe-Nachricht (SafeMessage, ERC-1271 über den Fallback-Handler des Safe)',
		FormatCometAuthorization: 'Manager-Autorisierung für Compound III (Comet allowBySig)',
		FormatMorphoAuthorization: 'Autorisierung für Morpho Blue (setAuthorizationWithSig)',
		FormatAaveDelegation: 'Kreditdelegierung in Aave V3 (DelegationWithSig)',
		SubjectPermit2: { base: 'Permit2', indeclinable: true },
		SubjectVerifyingContract: {
			base: 'Der prüfende Smart Contract',
			gender: 'm',
			forms: {
				nom: 'der prüfende Smart Contract',
				acc: 'den prüfenden Smart Contract',
				dat: 'dem prüfenden Smart Contract'
			}
		},
		FieldBlockNumber: 'die Blocknummer',
		FieldBlockHash: 'der Block-Hash',
		FieldParentHash: 'der Hash des Vorgängerblocks',
		FieldTimestamp: 'der Zeitstempel des Blocks',
		FieldGasLimit: 'das Gaslimit des Blocks',
		FieldMiner: 'der Gebührenempfänger des Blocks (miner)',
		FieldMixHash: 'der mixHash des Blocks',
		FieldBaseFee: 'die Basisgebühr',
		FieldDifficulty: 'die Schwierigkeit des Blocks (difficulty)',
		FieldExcessBlobGas: 'das überschüssige Blob-Gas (excessBlobGas)',
		FieldBlobGasUsed: 'das verbrauchte Blob-Gas',
		FieldL1BlockNumber: 'die L1-Blocknummer',
		FieldBalance: 'ein Kontostand',
		FieldNonce: 'eine Nonce',
		FieldStorageWord: 'ein Speicherwort',
		FieldTraceNonce: 'eine Nonce im Trace',
		FieldTraceBalance: 'ein Kontostand im Trace',
		FieldTxIndex: 'der Index der Transaktion',
		FieldTxBlockNumber: 'die Blocknummer der Transaktion',
		PanicAssert: 'eine Assertion ist fehlgeschlagen',
		PanicOverflow: 'arithmetischer Überlauf oder Unterlauf',
		PanicDivisionByZero: 'Division oder Modulo durch null',
		PanicInvalidEnum: 'ein ungültiger Enum-Wert',
		PanicCorruptStorage: 'ein beschädigtes Byte-Array im Speicher',
		PanicPopEmpty: 'pop auf einem leeren Array',
		PanicOutOfBounds: 'ein Array-Index außerhalb des gültigen Bereichs',
		PanicTooMuchMemory: 'zu viel Arbeitsspeicher angefordert',
		PanicUninitializedFunction: 'Aufruf einer nicht initialisierten Funktion',
		PanicUnknown: 'ein unbekannter Panic-Code',
		SafeGs010: 'zu wenig Gas für die Safe-Transaktion (ihr safeTxGas)',
		SafeGs011: 'die Gaserstattung konnte nicht in ETH gezahlt werden',
		SafeGs012: 'die Gaserstattung konnte nicht im Gas-Token gezahlt werden',
		SafeGs013:
			'der Aufruf ist fehlgeschlagen, und bei safeTxGas und gasPrice 0 schlägt die gesamte Ausführung fehl',
		SafeGs020: 'die Signaturen sind für den Schwellenwert zu kurz',
		SafeGs021: 'die Signatur eines Inhabers, der ein Smart Contract ist, ist ungültig',
		SafeGs025: 'die Bestätigung dieses Hashes durch einen Inhaber fehlt',
		SafeGs026:
			'ein Unterzeichner ist kein Inhaber, oder die Unterzeichner sind nicht aufsteigend sortiert',
		SafeGs001: 'für den Safe ist kein Schwellenwert festgelegt',
		ProxyEip1167: 'EIP-1167-Minimal-Proxy',
		ProxyEip7511: 'EIP-7511-Minimal-Proxy',
		ProxyEip1967: 'EIP-1967-Proxy',
		ProxyEip1822: 'EIP-1822-Proxy (UUPS)',
		ProxyZeppelinOs: 'ZeppelinOS-Proxy',
		ProxyEip2535: 'EIP-2535-Diamond',
		ProxySafe: 'Safe-Proxy',
		ProxyEip897: 'EIP-897-Proxy',
		ProxyCompoundUnitroller: 'Unitroller im Compound-Stil (comptrollerImplementation)',
		Message: { base: 'Nachricht', gender: 'f', forms: { gen: 'der Nachricht' } },
		Call: { base: 'Aufruf', gender: 'm', forms: { gen: 'des Aufrufs' } },
		TemplateSend: 'Senden',
		TemplateSendFrom: 'Senden von',
		TemplateApprove: 'Genehmigen',
		TemplateIncreaseAllowance: 'Genehmigung erhöhen',
		TemplateDecreaseAllowance: 'Genehmigung verringern',
		NetEthereum: 'Ethereum',
		NetSepolia: 'Sepolia',
		NetHoodi: 'Hoodi',
		NetBnbChain: 'BNB Chain',
		NetPolygon: 'Polygon',
		NetAvalanche: 'Avalanche C-Chain',
		NetGnosis: 'Gnosis',
		NetArbitrumOne: 'Arbitrum One',
		NetArbitrumNova: 'Arbitrum Nova',
		NetRobinhood: 'Robinhood Chain',
		NetOptimism: 'OP Mainnet',
		NetBase: 'Base',
		NetWorldChain: 'World Chain',
		NetUnichain: 'Unichain',
		NetInk: 'Ink',
		NetSoneium: 'Soneium',
		NetMantle: 'Mantle',
		NetCelo: 'Celo',
		NetXLayer: 'X Layer',
		NetArc: 'Arc',
		NetArcTestnet: 'Arc Testnet',
		NetTempo: 'Tempo',
		NetTempoModerato: 'Tempo Moderato',
		NetMonad: 'Monad',
		NetKaia: 'Kaia',
		NetKaiaKairos: 'Kaia Kairos',
		GapL1DataFee: 'die L1-Datengebühr, die zusätzlich zum Gas anfällt',
		GapOperatorFee: 'die Operator-Gebühr',
		GapArbitrumL1Gas:
			'das Gas für L1-Daten, das auf das Gaslimit angerechnet wird (die Simulation gibt der Ausführung das ganze Limit)',
		GapFeeRecipient: 'wohin das Netzwerk die Gebühren leitet (Ethereum verbrennt die Basisgebühr)',
		GapSystemTransactions: 'die eigenen Systemtransaktionen des Netzwerks',
		GapNoRefunds:
			'dass das Netzwerk keine Gaserstattungen gewährt (der Gaswert hier fällt deshalb niedriger aus)',
		GapHalfLimitCharged: 'dass das Netzwerk mindestens die Hälfte des Gaslimits berechnet',
		GapGasLimitCharged: 'dass das Netzwerk das ganze Gaslimit berechnet',
		GapPip88Gas:
			'die Gaskosten von Polygon nach PIP-88 für Speicher und einige Precompiles (der Gaswert hier fällt deshalb niedriger aus; bei knappem Gaslimit kann on-chain das Gas ausgehen)',
		GapMonadGas:
			'die eigenen Gaskosten von Monad für kalte Zugriffe, Speicher, Arbeitsspeicher und Precompiles (bei knappem Gaslimit kann on-chain das Gas ausgehen)',
		GapTempoGas:
			'das Gas, das Tempo für neu angelegten Zustand berechnet: 250.000 je neuem Speicherslot oder Konto (bei knappem Gaslimit kann on-chain das Gas ausgehen)',
		GapMantleTokenRatio: 'die Skalierung des Gases mit dem Token-Verhältnis von Mantle, vor Arsia',
		GapKaiaComputationCost:
			'das Rechenkostenlimit von Kaia, das eine Transaktion stoppen kann, die noch Gas übrig hat',
		GapFeeToken: 'Gebühren, die in einem Token statt in der nativen Währung gezahlt werden',
		GapArcTransferLogs: 'das Transfer-Event, das Arc für jede Bewegung von nativem USDC schreibt',
		GapSubsecondBlocks:
			'mit welcher Sekunde der nächste Block gestempelt wird: Base erzeugt alle 200 ms einen Block und stempelt fünf davon mit derselben Sekunde; die Simulation nimmt daher die Sekunde des letzten Blocks, und der nächste Block kann eine Sekunde später liegen',
		GapMonadDelegatedLimits: 'was Monad einem per EIP-7702 delegierten Konto verweigert',
		UnconfirmedTxGasCap: 'das Gaslimit pro Transaktion',
		UnconfirmedCodeSize: 'die Größenlimits für Smart Contracts',
		UnconfirmedPrecompileLimits: 'die Eingabelimits der Precompiles',
		UnconfirmedP256Price: 'der Gaspreis von P256VERIFY',
		UnconfirmedCalldataFloor: 'ob die Untergrenze für Aufrufdaten nach EIP-7623 gilt',
		UnconfirmedGenesisRules: 'mit welchen Ethereum-Regeln das Netzwerk gestartet ist',
		UnconfirmedRevmAmsterdam: 'ob die Amsterdam-Regeln von revm alle Regeln des Netzwerks abdecken',
		AccountYours: {
			base: 'Ihr Konto',
			gender: 'n',
			forms: { acc: 'Ihr Konto', dat: 'Ihrem Konto' }
		},
		AccountTheSenders: {
			base: 'das Konto des Absenders',
			gender: 'n',
			forms: { acc: 'das Konto des Absenders', dat: 'dem Konto des Absenders' }
		},
		AccountTheSafe: {
			base: 'der Safe',
			gender: 'm',
			forms: { acc: 'den Safe', dat: 'dem Safe' }
		},
		BuiltinArbitrumPrecompile: 'einer der Precompiles von Arbitrum (ArbSys und verwandte)',
		BuiltinArbitrumNodeInterface: 'das NodeInterface von Arbitrum, das nur ein Knoten beantwortet',
		BuiltinArbOs: 'das eigene Konto von ArbOS',
		BuiltinStylusProgram: 'ein Stylus-Programm (WebAssembly)',
		BuiltinBnbPrecompile: 'einer der eigenen Precompiles von BNB Chain',
		BuiltinCas20Token: 'ein CAS20-Token (die nativen Token von BNB Chain, BEP-702)',
		BuiltinCas20System: 'die Factory von CAS20 oder eines ihrer Register',
		BuiltinB20Token: 'ein B20-Token (die nativen Token von Base)',
		BuiltinBaseSystem:
			'einer der System-Precompiles von Base (die B20-Factory und ihre Register, Transaktionskontext, Nonce-Manager)',
		BuiltinCeloTransfer: 'der Transfer-Precompile von Celo, den der CELO-Token nutzt',
		BuiltinAvalancheNativeAsset: 'einer der Native-Asset-Precompiles von Avalanche',
		BuiltinAvalancheWarp: 'Avalanche Warp Messaging',
		BuiltinArcNativeCoin:
			'einer der Precompiles von Arc für die native Währung (USDC als Währung für das Gas)',
		BuiltinTip20Token: 'ein TIP-20-Token (die Stablecoins von Tempo)',
		BuiltinTempoSystem:
			'einer der System-Precompiles von Tempo (Gebühren, Börse, Register, Schlüssel)',
		BuiltinMonadStaking: 'der Staking-Precompile von Monad',
		BuiltinMonadReserve: 'der Precompile von Monad für das Reserveguthaben',
		BuiltinKaiaPrecompile: 'einer der eigenen Precompiles von Kaia',
		BuiltinKaiaLegacyPrecompile:
			'eine Adresse, die für Smart Contracts aus der Zeit vor dem Istanbul-Fork von Kaia ein eigener Precompile von Kaia ist',
		StatusSucceeded: 'erfolgreich',
		StatusFailed: 'fehlgeschlagen',
		RunSucceedsWord: 'erfolgreich',
		RunFailsWord: 'fehlgeschlagen',
		TraceRefused: 'die angefragten RPCs haben den Trace des Blocks nicht geliefert',
		TraceTooLarge: 'der Trace des Blocks war zu groß zum Abrufen',
		TraceInconsistent:
			'der Trace des Blocks war in sich widersprüchlich, deshalb wurde nichts davon verwendet',
		TraceOther: 'der Trace des Blocks war nicht verwendbar',
		GasNetworkRules:
			'die Gasregeln dieses Netzwerks sind hier nicht modelliert, daher sind die Werte nicht vergleichbar',
		GasArbitrumNoL1: 'der Beleg gibt nicht an, wie viel des Gases auf L1-Daten entfiel',
		GasRunInconclusive: 'die Wiederholung ist zu keinem Ende gekommen',
		SpenderPermit2: { base: 'Permit2', indeclinable: true },
		NetEthereumMainnet: 'Ethereum-Mainnet',
		HookPre: { base: 'Pre', forms: { hook: 'Pre-Hook' } },
		HookPost: { base: 'Post', forms: { hook: 'Post-Hook' } },
		SafeCheckOwners: 'getOwners',
		SafeCheckThreshold: 'getThreshold',
		SafeCheckNonce: 'nonce',
		SafeCheckHash: 'getTransactionHash',
		SignInStatement: 'Erklärung',
		SignInResources: 'Ressourcen'
	},
	/** Wessen Wortlaut ein Zitat ist (`QuoteBy`), so wie es der Titel des Zitats sagt. */
	quoteBy: {
		Node: 'Wortlaut des Knotens',
		Contract: 'Wortlaut des Smart Contracts',
		Channel: 'Wortlaut der Quelle des Quellcodes',
		Descriptor: 'Wortlaut des Herausgebers der Beschreibung',
		List: 'Wortlaut der Token-Liste',
		Provider: 'Wortlaut des Anbieters',
		Request: 'eigener Text der Anfrage',
		Tool: 'Wortlaut des Tools',
		Template: 'ERC-20-Vorlage von Elume',
		Transport: 'Wortlaut der Netzwerkanfrage'
	},
	/**
	 * Wie eine Liste verbunden wird, die keine Liste von Nomen ist (Sätze, Angaben, Bezeichnung und
	 * Wert); eine Liste von Nomen verbindet `Intl.ListFormat` („A, B und C“).
	 */
	seps: {
		Comma: ', ',
		Semicolon: '; ',
		Dot: ' · ',
		And: ', und ',
		Colon: ': ',
		Space: ' '
	},
	/** Eine Position in einer Reihenfolge: die Zahl allein („Transaktion Nr. 168“). */
	ordinal: (n: number, intl: string) => n.toLocaleString(intl)
} satisfies LocaleWords;
