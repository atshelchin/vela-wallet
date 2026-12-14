/**
 * Turkish words of the core's closed sets (`MsgWord`), quote attributions (`QuoteBy`), separators
 * (`MsgSep`) and the ordinal. Every word is a plain noun phrase in the nominative (no forms): a
 * Turkish suffix depends on the last sound of what it follows, so no template ever puts one after
 * a word. A template puts a Turkish head noun, a postposition that never harmonises (için, ile,
 * gibi, olarak), a colon or a bracket after it, or uses the word as a subject. Where each family
 * lands:
 *
 * - Spender*, Subject*: "harcayan", "1inch yönlendirici sözleşmesi", "Doğrulayan sözleşme", "Permit2"
 *   ("{spender} için", "{who}, … bekliyor"); never "{who} sözleşmesi" ("sözleşme sözleşmesi").
 * - Account*: "hesabınız", "gönderenin hesabı", "Safe" ("{account} için", "{account} yalnızca …").
 * - SignIn*, Field*, Message / Call: nouns ("{what} … değil", "{field}: …").
 * - Format*, Proxy*, Panic*, Builtin*, Gap*, Unconfirmed*: noun phrases after a colon, in a list or
 *   as a label's value.
 * - SafeGs*, Trace*, Gas*: short clauses ending in a verb, read whole after a colon or in brackets.
 * - Status* / Run*Word: "başarılı" / "başarısız" (adjectives: a template writes "sonuç: {status}",
 *   never "{status} oldu").
 * - Net*: each network by its own (Latin) name ("{network} ağında"); NetEthereumMainnet is
 *   "Ethereum ana ağı" and already has its head noun ("… üzerinde", "ağ: {on}").
 * - Template*: the ERC-20 template's intent as a short label (shown in quotation marks).
 * - Hook*: "takas öncesi" / "takas sonrası", before "hook".
 *
 * Ordinal: the number and a period ("168."): a template writes "{nth} işlem", never a suffix.
 */
import type { LocaleWords } from './words.ts';

export const WORDS_TR = {
	/** The core's closed sets of words (`MsgWord`). */
	words: {
		SpenderTheSpender: 'harcayan',
		Spender1inchRouter: '1inch yönlendirici sözleşmesi',
		SpenderNotCanonicalPermit2: 'doğrulayan sözleşme (Permit2 için standart adres değil)',
		SignInUri: 'URI',
		SignInVersion: 'sürüm',
		SignInChainId: 'zincir kimliği',
		SignInNonce: 'nonce',
		SignInIssuedAt: 'düzenlenme zamanı',
		SignInExpirationTime: 'son geçerlilik zamanı',
		SignInNotBefore: 'geçerlilik başlangıcı (not before)',
		SignInRequestId: 'istek kimliği',
		NotSet: 'ayarlanmadı',
		FormatEip2612: 'EIP-2612 permit imzası (token harcama izni)',
		FormatDai: 'DAI tarzı permit imzası (token harcama izni)',
		FormatPermit2Single: 'Permit2 harcama izni (PermitSingle)',
		FormatPermit2Batch: 'Permit2 harcama izinleri (PermitBatch)',
		FormatPermit2Transfer: 'Permit2 tek seferlik transfer (PermitTransferFrom)',
		FormatPermit2BatchTransfer: 'Permit2 tek seferlik transferler (PermitBatchTransferFrom)',
		FormatPermit2Witness:
			'witness verisi içeren Permit2 tek seferlik transfer (PermitWitnessTransferFrom)',
		FormatUniswapXExclusive: 'UniswapX emri (ExclusiveDutchOrder, Permit2 üzerinden imzalanır)',
		FormatUniswapXV2: 'UniswapX emri (V2DutchOrder, Permit2 üzerinden imzalanır)',
		FormatUniswapXV3: 'UniswapX emri (V3DutchOrder, Permit2 üzerinden imzalanır)',
		FormatSafeTx: 'Safe işlemi (SafeTx, Safe 1.1.1 ve sonrası)',
		FormatSeaport: 'Seaport emri (OrderComponents)',
		FormatCow: 'CoW Protocol emri',
		FormatOneInch: '1inch limit emri (v4)',
		FormatTransferAuthorization: 'İmzalı transfer (EIP-3009 TransferWithAuthorization)',
		FormatReceiveAuthorization:
			'Alıcısının gerçekleştirdiği imzalı transfer (EIP-3009 ReceiveWithAuthorization)',
		FormatCancelAuthorization: 'İmzalı transferin iptali (EIP-3009 CancelAuthorization)',
		FormatSafeMessage:
			'Safe mesajı (SafeMessage, Safe’in fallback handler sözleşmesi üzerinden ERC-1271)',
		FormatCometAuthorization: 'Compound III yönetici yetkilendirmesi (Comet allowBySig)',
		FormatMorphoAuthorization: 'Morpho Blue yetkilendirmesi (setAuthorizationWithSig)',
		FormatAaveDelegation: 'Aave V3 kredi yetkisi devri (DelegationWithSig)',
		SubjectPermit2: 'Permit2',
		SubjectVerifyingContract: 'Doğrulayan sözleşme',
		FieldBlockNumber: 'blok numarası',
		FieldBlockHash: 'blok hash’i',
		FieldParentHash: 'üst blok hash’i (parent hash)',
		FieldTimestamp: 'blok zaman damgası',
		FieldGasLimit: 'blok gaz limiti',
		FieldMiner: 'bloğun miner alanı',
		FieldMixHash: 'bloğun mixHash değeri',
		FieldBaseFee: 'taban ücret (base fee)',
		FieldDifficulty: 'bloğun zorluk değeri (difficulty)',
		FieldExcessBlobGas: 'fazla blob gazı (excessBlobGas)',
		FieldBlobGasUsed: 'kullanılan blob gazı (blobGasUsed)',
		FieldL1BlockNumber: 'L1 blok numarası',
		FieldBalance: 'bir bakiye',
		FieldNonce: 'bir nonce değeri',
		FieldStorageWord: 'bir depolama değeri (word)',
		FieldTraceNonce: 'yürütme izindeki bir nonce değeri',
		FieldTraceBalance: 'yürütme izindeki bir bakiye',
		FieldTxIndex: 'işlemin sıra numarası',
		FieldTxBlockNumber: 'işlemin blok numarası',
		PanicAssert: 'başarısız bir assert',
		PanicOverflow: 'aritmetik taşma (overflow ya da underflow)',
		PanicDivisionByZero: 'sıfıra bölme ya da sıfıra göre mod alma hatası',
		PanicInvalidEnum: 'geçersiz bir enum değeri',
		PanicCorruptStorage: 'bozuk bir depolama bayt dizisi',
		PanicPopEmpty: 'boş bir dizide pop işlemi',
		PanicOutOfBounds: 'sınırların dışında bir dizi indeksi',
		PanicTooMuchMemory: 'aşırı bellek ayrılması',
		PanicUninitializedFunction: 'başlatılmamış bir fonksiyona çağrı',
		PanicUnknown: 'bilinmeyen bir panic kodu',
		SafeGs010: 'Safe işlemi için yeterli gaz yok (safeTxGas)',
		SafeGs011: 'gaz iadesi ETH olarak ödenemedi',
		SafeGs012: 'gaz iadesi gaz tokenıyla ödenemedi',
		SafeGs013:
			'çağrı başarısız oldu ve safeTxGas ile gasPrice 0 olduğu için yürütmenin tamamı başarısız oluyor (revert)',
		SafeGs020: 'imzalar, gerekli onay sayısı (eşik) için fazla kısa',
		SafeGs021: 'sözleşme olan bir sahibin imzası geçerli değil',
		SafeGs025: 'bir sahibin bu hash için onayı eksik',
		SafeGs026: 'imzalayanlardan biri sahip değil ya da imzalayanlar artan sırada değil',
		SafeGs001: 'Safe için gerekli onay sayısı (eşik) ayarlanmadı',
		ProxyEip1167: 'EIP-1167 minimal proxy',
		ProxyEip7511: 'EIP-7511 minimal proxy',
		ProxyEip1967: 'EIP-1967 proxy',
		ProxyEip1822: 'EIP-1822 (UUPS) proxy',
		ProxyZeppelinOs: 'ZeppelinOS proxy',
		ProxyEip2535: 'EIP-2535 diamond',
		ProxySafe: 'Safe proxy',
		ProxyEip897: 'EIP-897 proxy',
		ProxyCompoundUnitroller: 'Compound tarzı Unitroller (comptrollerImplementation)',
		Message: 'mesaj',
		Call: 'çağrı',
		TemplateSend: 'Gönderim',
		TemplateSendFrom: 'Başka bir adresten gönderim',
		TemplateApprove: 'Harcama izni',
		TemplateIncreaseAllowance: 'Harcama izninin artırılması',
		TemplateDecreaseAllowance: 'Harcama izninin azaltılması',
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
		GapL1DataFee: 'gaza ek olarak alınan L1 veri ücreti',
		GapOperatorFee: 'operatör ücreti (operator fee)',
		GapArbitrumL1Gas:
			'L1 verisi için alınan ve gaz limitinden düşülen gaz (bu çalıştırmada limitin tamamı yürütmeye veriliyor)',
		GapFeeRecipient: 'ağın ücretleri nereye gönderdiği (Ethereum taban ücreti yakar)',
		GapSystemTransactions: 'ağın kendi sistem işlemleri',
		GapNoRefunds: 'ağın gaz iadesi yapmaması (buradaki gaz değeri daha düşük)',
		GapHalfLimitCharged: 'ağın, gaz limitinin en az yarısını ücretlendirmesi',
		GapGasLimitCharged: 'ağın gaz limitinin tamamını ücretlendirmesi',
		GapPip88Gas:
			'Polygon PIP-88 kapsamında depolama ve bazı precompile’lar için gaz maliyetleri (buradaki gaz değeri daha düşük; dar bir gaz limiti zincirde yetmeyebilir)',
		GapMonadGas:
			'soğuk erişim, depolama, bellek ve precompile’lar için Monad gaz maliyetleri (dar bir gaz limiti zincirde yetmeyebilir)',
		GapTempoGas:
			'durum oluşturmak için Tempo gazı: her yeni depolama slotu ya da hesap için 250.000 (dar bir gaz limiti zincirde yetmeyebilir)',
		GapMantleTokenRatio:
			'Arsia öncesinde Mantle ağının gazı token oranına (token ratio) göre ölçeklemesi',
		GapKaiaComputationCost: 'gazı kalmış bir işlemi de durdurabilen Kaia hesaplama maliyeti limiti',
		GapFeeToken: 'yerel coin yerine bir tokenla ödenen ücretler',
		GapArcTransferLogs: 'yerel USDC her hareket ettiğinde Arc ağının yazdığı Transfer log kaydı',
		GapSubsecondBlocks:
			'bir sonraki bloğa hangi saniyenin damgalandığı: Base her 200 milisaniyede bir blok üretir ve beş bloğu aynı saniyeyle damgalar; bu yüzden çalıştırma son bloğun saniyesini kullanır, bir sonraki blok ise bir saniye sonrası olabilir',
		GapMonadDelegatedLimits:
			'Monad ağının EIP-7702 ile yetki devredilmiş bir hesaba izin vermediği işlemler',
		UnconfirmedTxGasCap: 'işlem başına gaz limiti',
		UnconfirmedCodeSize: 'sözleşme boyutu limitleri',
		UnconfirmedPrecompileLimits: 'precompile girdi limitleri',
		UnconfirmedP256Price: 'P256VERIFY gaz fiyatı',
		UnconfirmedCalldataFloor: 'EIP-7623 calldata alt sınırının uygulanıp uygulanmadığı',
		UnconfirmedGenesisRules: 'ağın hangi Ethereum kurallarıyla başladığı',
		UnconfirmedRevmAmsterdam:
			'revm Amsterdam kurallarının ağın tüm kurallarını kapsayıp kapsamadığı',
		AccountYours: 'hesabınız',
		AccountTheSenders: 'gönderenin hesabı',
		AccountTheSafe: 'Safe',
		BuiltinArbitrumPrecompile: 'Arbitrum precompile’larından biri (ArbSys ve benzerleri)',
		BuiltinArbitrumNodeInterface: 'yalnızca bir düğümün yanıtladığı Arbitrum NodeInterface',
		BuiltinArbOs: 'ArbOS sisteminin kendi hesabı',
		BuiltinStylusProgram: 'bir Stylus programı (WebAssembly)',
		BuiltinBnbPrecompile: 'BNB Chain ağının kendi precompile’larından biri',
		BuiltinCas20Token: 'CAS20 standardında bir token (BNB Chain ağının yerel tokenları, BEP-702)',
		BuiltinCas20System: 'CAS20 factory sözleşmesi ya da kayıt sözleşmelerinden biri',
		BuiltinB20Token: 'B20 standardında bir token (Base ağının yerel tokenları)',
		BuiltinBaseSystem:
			'Base sistem precompile’larından biri (B20 factory ve kayıt sözleşmeleri, işlem bağlamı, nonce yöneticisi)',
		BuiltinCeloTransfer: 'CELO tokenının kullandığı Celo transfer precompile’ı',
		BuiltinAvalancheNativeAsset: 'Avalanche yerel varlık precompile’larından biri',
		BuiltinAvalancheWarp: 'Avalanche Warp mesajlaşması',
		BuiltinArcNativeCoin: 'Arc yerel coin precompile’larından biri (gaz için USDC kullanılır)',
		BuiltinTip20Token: 'TIP-20 standardında bir token (Tempo ağının stablecoin’leri)',
		BuiltinTempoSystem:
			'Tempo sistem precompile’larından biri (ücretler, takas, kayıtlar, anahtarlar)',
		BuiltinMonadStaking: 'Monad staking precompile’ı',
		BuiltinMonadReserve: 'Monad rezerv bakiye precompile’ı',
		BuiltinKaiaPrecompile: 'Kaia ağının kendi precompile’larından biri',
		BuiltinKaiaLegacyPrecompile:
			'İstanbul çatallanması (fork) öncesinde oluşturulan sözleşmeler için Kaia ağının kendi precompile’ı olan bir adres',
		StatusSucceeded: 'başarılı',
		StatusFailed: 'başarısız',
		RunSucceedsWord: 'başarılı',
		RunFailsWord: 'başarısız',
		TraceRefused: 'sorgulanan RPC’ler bloğun yürütme izini sunmadı',
		TraceTooLarge: 'bloğun yürütme izi alınamayacak kadar büyüktü',
		TraceInconsistent:
			'bloğun yürütme izi kendi içinde tutarsızdı, bu yüzden hiçbir kısmı kullanılmadı',
		TraceOther: 'bloğun yürütme izi kullanılamadı',
		GasNetworkRules:
			'bu ağın gaz kuralları burada modellenmiyor, bu yüzden değerler karşılaştırılabilir değil',
		GasArbitrumNoL1: 'makbuz, gazın ne kadarının L1 verisine gittiğini söylemiyor',
		GasRunInconclusive: 'yeniden çalıştırmadan sonuç alınamadı',
		SpenderPermit2: 'Permit2',
		NetEthereumMainnet: 'Ethereum ana ağı',
		HookPre: 'takas öncesi',
		HookPost: 'takas sonrası',
		SafeCheckOwners: 'getOwners',
		SafeCheckThreshold: 'getThreshold',
		SafeCheckNonce: 'nonce',
		SafeCheckHash: 'getTransactionHash',
		SignInStatement: 'açıklama',
		SignInResources: 'kaynaklar'
	},
	/** Whose words a quote is (`QuoteBy`), as a quote's title says it. */
	quoteBy: {
		Node: 'düğümün yanıtı',
		Contract: 'sözleşmenin ifadesi',
		Channel: 'kaynak kodu sağlayıcısının ifadesi',
		Descriptor: 'tanımlama dosyası yayıncısının ifadesi',
		List: 'token listesinin ifadesi',
		Provider: 'hizmet sağlayıcının ifadesi',
		Request: 'isteğin kendi metni',
		Tool: 'aracın çıktısı',
		Template: 'Elume ERC-20 şablonu',
		Transport: 'ağ isteğinin kendi yanıtı'
	},
	/**
	 * How a list is joined where it is not a list of nouns (`MsgSep`: clauses, sentences, labels
	 * and values); a list of nouns (`AndBare`) is joined by `Intl.ListFormat`. `And` joins clauses
	 * or noun phrases that each stand whole (Permit2's moves, "… adresine"): "; " reads between two
	 * of them where "ve" would join only the last two.
	 */
	seps: {
		Comma: ', ',
		Semicolon: '; ',
		Dot: ' · ',
		And: '; ',
		Colon: ': ',
		Space: ' '
	},
	/** A position in an order: "168." (a template writes "{nth} işlem"). */
	ordinal: (n: number, intl: string) => `${n.toLocaleString(intl)}.`
} satisfies LocaleWords;
