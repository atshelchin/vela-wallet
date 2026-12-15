/**
 * Le parole italiane degli insiemi chiusi del core (`MsgWord`), le attribuzioni delle citazioni
 * (`QuoteBy`), i separatori (`MsgSep`) e gli ordinali. Ogni parola è data nella forma che usano i
 * suoi modelli (docs/locales.md §4.3):
 *
 * - i nomi di rete sono nomi propri, citati dopo un nome italiano («sulla rete {network}», «le
 *   regole proprie della rete {network}»);
 * - Spender porta il suo articolo («l’indirizzo autorizzato», «il router 1inch», «Permit2»): i
 *   modelli lo mettono dopo «per»;
 * - Subject («il contratto di verifica», «Permit2») e Rendered («messaggio», «chiamata») hanno la
 *   forma `di` con la preposizione articolata giusta («del contratto di verifica», «della
 *   chiamata»); a inizio frase il modello usa `{who^}`;
 * - Field porta il suo articolo («il numero del blocco», «un saldo»): i modelli non accordano
 *   nulla con lui («troppo grande» è invariabile);
 * - Status* è detto di una transazione confermata, al passato prossimo e al femminile («è andata a
 *   buon fine», «è fallita»); Run*Word di una riesecuzione, al presente («va a buon fine»);
 * - Account* comincia con il suo determinante («il tuo account», «l’account del mittente», «il
 *   Safe»): i modelli lo usano come soggetto o dopo «per», mai dopo «di» o «a».
 */
import type { LocaleWords } from './words.ts';

const di = (base: string, diForm: string, gender = 'm') => ({
	base,
	gender,
	forms: { di: diForm }
});

export const WORDS_IT = {
	words: {
		SpenderTheSpender: 'l’indirizzo autorizzato',
		Spender1inchRouter: 'il router 1inch',
		SpenderNotCanonicalPermit2: 'il contratto di verifica (non all’indirizzo canonico di Permit2)',
		SignInUri: 'URI',
		SignInVersion: 'versione',
		SignInChainId: 'chain ID',
		SignInNonce: 'nonce',
		SignInIssuedAt: 'data di emissione',
		SignInExpirationTime: 'data di scadenza',
		SignInNotBefore: 'inizio di validità',
		SignInRequestId: 'ID della richiesta',
		NotSet: 'non impostato',
		FormatEip2612: 'Permit EIP-2612 (un’autorizzazione di spesa sul token)',
		FormatDai: 'Permit in stile DAI (un’autorizzazione di spesa sul token)',
		FormatPermit2Single: 'Autorizzazione Permit2 (PermitSingle)',
		FormatPermit2Batch: 'Autorizzazioni Permit2 (PermitBatch)',
		FormatPermit2Transfer: 'Trasferimento una tantum tramite Permit2 (PermitTransferFrom)',
		FormatPermit2BatchTransfer:
			'Trasferimenti una tantum tramite Permit2 (PermitBatchTransferFrom)',
		FormatPermit2Witness:
			'Trasferimento una tantum tramite Permit2 con dati witness (PermitWitnessTransferFrom)',
		FormatUniswapXExclusive: 'Ordine UniswapX (ExclusiveDutchOrder, firmato tramite Permit2)',
		FormatUniswapXV2: 'Ordine UniswapX (V2DutchOrder, firmato tramite Permit2)',
		FormatUniswapXV3: 'Ordine UniswapX (V3DutchOrder, firmato tramite Permit2)',
		FormatSafeTx: 'Transazione Safe (SafeTx, Safe 1.1.1 e versioni successive)',
		FormatSeaport: 'Ordine Seaport (OrderComponents)',
		FormatCow: 'Ordine CoW Protocol',
		FormatOneInch: 'Ordine limite 1inch (v4)',
		FormatTransferAuthorization: 'Trasferimento firmato (EIP-3009 TransferWithAuthorization)',
		FormatReceiveAuthorization:
			'Trasferimento firmato, eseguibile solo dal destinatario (EIP-3009 ReceiveWithAuthorization)',
		FormatCancelAuthorization:
			'Annullamento di un trasferimento firmato (EIP-3009 CancelAuthorization)',
		FormatSafeMessage:
			'Messaggio Safe (SafeMessage, ERC-1271 tramite il fallback handler del Safe)',
		FormatCometAuthorization: 'Autorizzazione di un manager su Compound III (Comet allowBySig)',
		FormatMorphoAuthorization: 'Autorizzazione su Morpho Blue (setAuthorizationWithSig)',
		FormatAaveDelegation: 'Delega di credito su Aave V3 (DelegationWithSig)',
		SubjectPermit2: di('Permit2', 'di Permit2'),
		SubjectVerifyingContract: di('il contratto di verifica', 'del contratto di verifica'),
		FieldBlockNumber: 'il numero del blocco',
		FieldBlockHash: 'l’hash del blocco',
		FieldParentHash: 'l’hash del blocco padre',
		FieldTimestamp: 'il timestamp del blocco',
		FieldGasLimit: 'il limite di gas del blocco',
		FieldMiner: 'il miner del blocco',
		FieldMixHash: 'il mixHash del blocco',
		FieldBaseFee: 'la commissione base',
		FieldDifficulty: 'la difficoltà del blocco',
		FieldExcessBlobGas: 'l’eccesso di blob gas',
		FieldBlobGasUsed: 'il blob gas usato',
		FieldL1BlockNumber: 'il numero del blocco L1',
		FieldBalance: 'un saldo',
		FieldNonce: 'un nonce',
		FieldStorageWord: 'una parola di storage',
		FieldTraceNonce: 'un nonce nella traccia',
		FieldTraceBalance: 'un saldo nella traccia',
		FieldTxIndex: 'l’indice della transazione',
		FieldTxBlockNumber: 'il numero del blocco della transazione',
		PanicAssert: 'un’asserzione non è stata soddisfatta',
		PanicOverflow: 'overflow o underflow aritmetico',
		PanicDivisionByZero: 'divisione o modulo per zero',
		PanicInvalidEnum: 'un valore di enum non valido',
		PanicCorruptStorage: 'un array di byte corrotto nello storage',
		PanicPopEmpty: 'pop su un array vuoto',
		PanicOutOfBounds: 'un indice di array fuori dai limiti',
		PanicTooMuchMemory: 'troppa memoria allocata',
		PanicUninitializedFunction: 'una chiamata a una funzione non inizializzata',
		PanicUnknown: 'un codice di panic sconosciuto',
		SafeGs010: 'gas insufficiente per la transazione Safe (il suo safeTxGas)',
		SafeGs011: 'il rimborso del gas non è stato pagato in ETH',
		SafeGs012: 'il rimborso del gas non è stato pagato nel token del gas',
		SafeGs013:
			'la chiamata è fallita e, con safeTxGas e gasPrice a 0, fallisce l’intera esecuzione',
		SafeGs020: 'le firme sono troppo corte per la soglia',
		SafeGs021: 'la firma di un proprietario che è un contratto non è valida',
		SafeGs025: 'manca l’approvazione di questo hash da parte di un proprietario',
		SafeGs026:
			'un firmatario non è un proprietario, oppure i firmatari non sono in ordine crescente',
		SafeGs001: 'il Safe non ha una soglia impostata',
		ProxyEip1167: 'Proxy minimo EIP-1167',
		ProxyEip7511: 'Proxy minimo EIP-7511',
		ProxyEip1967: 'Proxy EIP-1967',
		ProxyEip1822: 'Proxy EIP-1822 (UUPS)',
		ProxyZeppelinOs: 'Proxy ZeppelinOS',
		ProxyEip2535: 'Diamond EIP-2535',
		ProxySafe: 'Proxy Safe',
		ProxyEip897: 'Proxy EIP-897',
		ProxyCompoundUnitroller: 'Unitroller in stile Compound (comptrollerImplementation)',
		Message: di('messaggio', 'del messaggio'),
		Call: di('chiamata', 'della chiamata', 'f'),
		TemplateSend: 'Invia',
		TemplateSendFrom: 'Invia da',
		TemplateApprove: 'Autorizza',
		TemplateIncreaseAllowance: 'Aumenta l’autorizzazione',
		TemplateDecreaseAllowance: 'Riduce l’autorizzazione',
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
		GapL1DataFee: 'la commissione per i dati su L1, addebitata oltre al gas',
		GapOperatorFee: 'la commissione dell’operatore',
		GapArbitrumL1Gas:
			'il gas addebitato per i dati su L1, che rientra nel limite di gas (la simulazione dà all’esecuzione l’intero limite)',
		GapFeeRecipient: 'dove la rete invia le commissioni (Ethereum brucia la commissione base)',
		GapSystemTransactions: 'le transazioni di sistema della rete',
		GapNoRefunds: 'che la rete non rimborsa il gas (qui il gas indicato è più basso)',
		GapHalfLimitCharged: 'che la rete addebita almeno metà del limite di gas',
		GapGasLimitCharged: 'che la rete addebita l’intero limite di gas',
		GapPip88Gas:
			'i costi del gas PIP-88 di Polygon per lo storage e alcuni precompilati (qui il gas indicato è più basso; con un limite di gas stretto, sulla blockchain il gas potrebbe esaurirsi)',
		GapMonadGas:
			'i costi del gas propri di Monad per accessi a freddo, storage, memoria e precompilati (con un limite di gas stretto, sulla blockchain il gas potrebbe esaurirsi)',
		GapTempoGas:
			'il gas di Tempo per creare stato, 250.000 per ogni nuovo slot di storage o account (con un limite di gas stretto, sulla blockchain il gas potrebbe esaurirsi)',
		GapMantleTokenRatio:
			'la scalatura del gas secondo il rapporto del token di Mantle, prima di Arsia',
		GapKaiaComputationCost:
			'il limite al costo di calcolo di Kaia, che può fermare una transazione a cui resta ancora gas',
		GapFeeToken: 'le commissioni pagate in un token anziché nella moneta nativa',
		GapArcTransferLogs: 'il log Transfer che Arc scrive per ogni movimento di USDC nativi',
		GapSubsecondBlocks:
			'quale secondo riporta il blocco successivo: Base crea un blocco ogni 200 ms e assegna lo stesso secondo a cinque blocchi di fila, quindi la simulazione usa il secondo dell’ultimo blocco, mentre il blocco successivo potrebbe riportare quello dopo',
		GapMonadDelegatedLimits: 'ciò che Monad rifiuta a un account delegato con EIP-7702',
		UnconfirmedTxGasCap: 'il limite di gas per transazione',
		UnconfirmedCodeSize: 'i limiti di dimensione dei contratti',
		UnconfirmedPrecompileLimits: 'i limiti di input dei precompilati',
		UnconfirmedP256Price: 'il prezzo in gas di P256VERIFY',
		UnconfirmedCalldataFloor:
			'se si applica il costo minimo dei dati della chiamata (calldata) di EIP-7623',
		UnconfirmedGenesisRules: 'con quali regole di Ethereum è partita la rete',
		UnconfirmedRevmAmsterdam: 'se le regole Amsterdam di revm coprono tutte quelle della rete',
		AccountYours: 'il tuo account',
		AccountTheSenders: 'l’account del mittente',
		AccountTheSafe: 'il Safe',
		BuiltinArbitrumPrecompile: 'uno dei precompilati di Arbitrum (ArbSys e simili)',
		BuiltinArbitrumNodeInterface: 'il NodeInterface di Arbitrum, a cui risponde solo un nodo',
		BuiltinArbOs: 'l’account proprio di ArbOS',
		BuiltinStylusProgram: 'un programma Stylus (WebAssembly)',
		BuiltinBnbPrecompile: 'uno dei precompilati propri di BNB Chain',
		BuiltinCas20Token: 'un token CAS20 (i token nativi di BNB Chain, BEP-702)',
		BuiltinCas20System: 'la factory di CAS20 o uno dei suoi registri',
		BuiltinB20Token: 'un token B20 (i token nativi di Base)',
		BuiltinBaseSystem:
			'uno dei precompilati di sistema di Base (la factory e i registri B20, il contesto della transazione, il gestore dei nonce)',
		BuiltinCeloTransfer: 'il precompilato di trasferimento di Celo, usato dal token CELO',
		BuiltinAvalancheNativeAsset: 'uno dei precompilati per gli asset nativi di Avalanche',
		BuiltinAvalancheWarp: 'la messaggistica Avalanche Warp',
		BuiltinArcNativeCoin:
			'uno dei precompilati della moneta nativa di Arc (USDC come moneta del gas)',
		BuiltinTip20Token: 'un token TIP-20 (le stablecoin di Tempo)',
		BuiltinTempoSystem:
			'uno dei precompilati di sistema di Tempo (commissioni, scambio, registri, chiavi)',
		BuiltinMonadStaking: 'il precompilato di staking di Monad',
		BuiltinMonadReserve: 'il precompilato del saldo di riserva di Monad',
		BuiltinKaiaPrecompile: 'uno dei precompilati propri di Kaia',
		BuiltinKaiaLegacyPrecompile:
			'un indirizzo che è un precompilato proprio di Kaia per i contratti creati prima del suo fork Istanbul',
		StatusSucceeded: 'è andata a buon fine',
		StatusFailed: 'è fallita',
		RunSucceedsWord: 'va a buon fine',
		RunFailsWord: 'fallisce',
		TraceRefused: 'gli RPC interpellati non hanno fornito la traccia del blocco',
		TraceTooLarge: 'la traccia del blocco era troppo grande per essere scaricata',
		TraceInconsistent:
			'la traccia del blocco era in contraddizione con sé stessa, quindi non ne è stata usata nessuna parte',
		TraceOther: 'non è stato possibile usare la traccia del blocco',
		GasNetworkRules:
			'le regole del gas di questa rete non sono modellate qui, quindi le cifre non sono confrontabili',
		GasArbitrumNoL1: 'la ricevuta non indica quanta parte del gas è andata ai dati su L1',
		GasRunInconclusive: 'la riesecuzione non è arrivata alla fine',
		SpenderPermit2: 'Permit2',
		NetEthereumMainnet: 'Ethereum Mainnet',
		HookPre: 'pre',
		HookPost: 'post',
		SafeCheckOwners: 'getOwners',
		SafeCheckThreshold: 'getThreshold',
		SafeCheckNonce: 'nonce',
		SafeCheckHash: 'getTransactionHash',
		SignInStatement: 'dichiarazione',
		SignInResources: 'risorse'
	},
	/** Di chi sono le parole di una citazione (`QuoteBy`), come le dice il titolo della citazione. */
	quoteBy: {
		Node: 'il testo originale del nodo',
		Contract: 'il testo originale del contratto',
		Channel: 'il testo originale del canale di origine',
		Descriptor: 'il testo originale dell’autore del descrittore',
		List: 'il testo originale della lista di token',
		Provider: 'il testo originale del provider',
		Request: 'il testo della richiesta stessa',
		Tool: 'il testo originale dello strumento',
		Template: 'il modello ERC-20 di Elume',
		Transport: 'il testo originale della richiesta di rete'
	},
	/**
	 * Come si uniscono gli elenchi che non sono elenchi di nomi (proposizioni, frasi, etichette e
	 * valori); un elenco di nomi è unito da `Intl.ListFormat` («A, B e C», senza virgola prima di «e»).
	 */
	seps: {
		Comma: ', ',
		Semicolon: '; ',
		Dot: ' · ',
		And: ' e ',
		Colon: ': ',
		Space: ' '
	},
	/**
	 * Una posizione in un ordine: il solo numero. Il core la usa solo per una transazione; i modelli
	 * la scrivono dopo il nome, «transazione n. 168», così nessun articolo dipende dal numero
	 * («la 168ª» ma «l’8ª»).
	 */
	ordinal: (n: number, intl: string) =>
		new Intl.NumberFormat(intl, { useGrouping: 'always' }).format(n)
} satisfies LocaleWords;
