/**
 * Çekirdek mesajları, dayanak (basis): her maddenin nasıl bilindiğini söyleyen kısa not. Not
 * üslubunda yazılır: geçmiş zaman edilgen ("istekten okundu", "burada hesaplandı") ya da ad öbeği
 * ("token sözleşmesinin kendi Approval olayı"). `TR` içine yayılır (`../tr.ts`). Bu dosyayı
 * yalnızca Türkçe yazarı düzenler (docs/locales.md).
 *
 * Bir yuvanın (slot) değerine hiçbir ek gelmez: eki Türkçe bir baş ad taşır ("{block} numaralı
 * blokta", "{chain} kimlikli zincirde", "{title} listesi") ya da değer bir etiketten sonra gelir
 * ("kaynak: {rpc}"). İç içe öbekler (`AtBlockN`, `ProfileRead*`, `CheckedIn*`, `Role*`) yalın
 * haldedir ve ana cümlede bir sonradan gelen sözcüğün ("itibarıyla", "okundu") ya da iki noktanın
 * önünde durur.
 */
import type { MsgKey, Template } from '../types.ts';

export const TR_BASIS = {
	BasisReadFromRequest: 'istekten okundu',
	BasisSimulatedOn: '{how}; {on} esas alınarak simüle edildi',
	BasisByContractEvent:
		'{on}; sözleşmenin yaydığı olaya (event) göre (sözleşmenin kendisi hakkındaki kendi beyanı)',
	BasisByApprovalEvent:
		'{on}; token sözleşmesinin kendi Approval olayına göre (verdiği bir izne dair kendi kaydı)',
	ReadOnChainAt: '{what}, {chain} kimlikli zincirde {at} itibarıyla okundu ({rpc})',
	AtBlockN: '{block} numaralı blok',
	AtLatestBlock: 'en son blok',
	TheRpc: 'RPC',
	ProfileReadCode: 'kodu',
	ProfileReadNonce: 'nonce değeri (eth_getTransactionCount)',
	ProfileReadBalance: 'bakiyesi (eth_getBalance)',
	ProfileReadCodeNonce: 'kodu ve nonce değeri',
	ProfileReadCreationTx: 'oluşturma işlemi (eth_getTransactionByHash)',
	ProfileReadTimes: 'oluşturma bloğunun ve bu bloğun zaman damgaları',
	BlockscoutAnswerFor: 'bu adres için Blockscout yanıtı ({url})',
	RpcTraceOfBlock: '{block} numaralı bloğun yürütme izi (trace; kaynak: {rpc})',
	BasisDecodedWithTheABIOfSourcesCompiled:
		'burada derlenip zincirdeki kodla eşleştirilen kaynak kodunun ABI’siyle çözümlendi',
	BasisDecodedWithThePublishedSignatureOfThe:
		'burada çalışan ve listede yer alan kodun yayımlanmış fonksiyon imzasıyla çözümlendi',
	BasisTheTokenSOwnTransferEventIn:
		'token sözleşmesinin kendi Transfer olayı, çalıştırmada harcayanın çağrı bağlamında; çağrılardan sonra okunan izin tutarı sınırsız ve değişmedi',
	BasisTheAllowanceWasNotReadAfterThe: 'izin tutarı çağrılardan sonra okunmadı',
	BasisDecodedWithTheABIASourceChannel:
		'bir kaynak kodu sağlayıcısının sunduğu ABI ile çözümlendi; burada yeniden üretilmedi',
	BasisTheABIASourceChannelServes: 'bir kaynak kodu sağlayıcısının sunduğu ABI',
	BasisAListSPublisher: 'bir listenin yayıncısı',
	BasisTheExplorerSNameForTheAddress:
		'blok gezgininin (Blockscout) bu adres için verdiği ad; burada kontrol edilmedi',
	BasisTheReRunComparedWithTheReceipt: 'yeniden çalıştırma, işlem makbuzuyla karşılaştırıldı',
	BasisTheReRunDoesNotReproduceThe: 'yeniden çalıştırma, makbuzdaki sonucu vermiyor',
	BasisTheGasIsNotCompared: 'gaz karşılaştırılmadı',
	BasisStillLooking: 'hâlâ aranıyor',
	BasisDecodedStrictlyHereWithTheReproducedABI:
		'burada, yeniden üretilen ABI ile katı biçimde çözümlendi',
	BasisEachCandidateDecodedStrictlyHere: 'her aday burada katı biçimde çözümlendi',
	BasisReadFromTheCalldataHere: 'burada çağrı verisinden (calldata) okundu',
	BasisReadHereFromTheDecodedArgumentsBy:
		'burada, çözümlenen argümanlardan yönlendirme şemasına göre okundu',
	BasisDecodedStrictlyHereFromTheRequestS: 'burada, isteğin baytlarından katı biçimde çözümlendi',
	BasisTheCodeSHashReadAtThe:
		'blokta okunan kodun hash’i kayıtlı olanla aynı; fonksiyon imzası Uniswap kaynağına ait',
	BasisTheOfficialERC7730Registry: 'resmî ERC-7730 kaydı',
	BasisCheckedHereTheRequestAgainstTheDescriptor:
		'burada istek, tanımlama dosyasıyla karşılaştırılarak kontrol edildi',
	BasisSignatureAndHashCheckedHereEASRevocation:
		'imza ve hash burada kontrol edildi; tasdikin EAS üzerinde geri alınıp alınmadığı, bir RPC’nin döndürdüğü yanıta göre okundu',
	BasisNoAuditorIsTrusted: 'güvenilen bir denetçi ayarlanmamış',
	BasisEachTrustedAuditorSAttestationCheckedHere:
		'ayarlardaki her denetçinin tasdiki burada kontrol edildi',
	BasisCrossCheckedHereAgainstAStrictDecoding:
		'burada, isteğin katı biçimde çözümlenmesiyle çapraz kontrol edildi',
	BasisTheTokenSOwnUNDERLYINGASSETADDRESS:
		'çağrılardan sonra token sözleşmesinin kendi UNDERLYING_ASSET_ADDRESS(), POOL() ve borrowAllowance() yanıtları',
	BasisNotModelledByThisSimulation: 'bu simülasyonda modellenmiyor',
	BasisTheAccountSAnswersToASafe:
		'hesabın Safe görüntüleme (view) fonksiyonlarına verdiği yanıtlar',
	BasisThisSimulationSOwnSetting: 'bu simülasyonun kendi ayarı',
	SimHowReceiptStyleGasUsedRefundsApplied: 'makbuzdaki gibi kullanılan gaz (gaz iadeleri düşüldü)',
	SimHowTheEntryPointSUserOperationEventAndUserOperationRevert:
		'çalıştırmada EntryPoint sözleşmesinin yaydığı UserOperationEvent ve UserOperationRevertReason olayları',
	SimHowHandleOpsOnTheEntryPointFromAStand:
		'EntryPoint sözleşmesindeki handleOps çağrısı; temsilî bir bundler gönderdi, kullanıcı işlemi imzalandığı hâliyle',
	SimHowThisCallSResultApproximatedTheAccount:
		'bu çağrının sonucu, yaklaşık olarak: hesabın doğrulaması çalıştırılmadı',
	SimHowThisCallSResult: 'bu çağrının sonucu',
	BasisNotConfirmedAgainstTheNetworkSOwn: 'ağın kendi kaynaklarıyla teyit edilmedi',
	SimHowTheFailingCallAndAtomicRequiredAsThe:
		'başarısız olan çağrı ve isteğin belirttiği hâliyle atomicRequired',
	SimHowTheAccountSBalance: 'hesabın bakiyesi',
	SimHowTheTokenSBalanceOfBeforeAndAfter:
		'öncesinde ve sonrasında balanceOf yanıtı (yanıtı token sözleşmesinin kendi kodu verir)',
	BasisTheTokenSOwnEvent: 'token sözleşmesinin kendi olayı (event)',
	SimHowTheAccountSBalanceAndBalanceOfFor:
		'hesabın bakiyesi ve çalıştırmadaki olaylarda adı geçen her token için balanceOf',
	SimHowTheTokenSBalanceOfAgainstItsEvents:
		'token sözleşmesinin balanceOf yanıtı, olaylarıyla karşılaştırılarak',
	BasisBalanceOfDoesNotAnswerASingleWord: 'balanceOf tek bir 32 baytlık değerle yanıt vermiyor',
	BasisTheTokenSAllowanceDoesNotAnswer:
		'çağrılardan sonra token sözleşmesinin allowance() fonksiyonu yanıt vermiyor ve çalıştırma harcama iznini kullandı',
	SimHowAllowanceReadAfterTheCalls: 'çağrılardan sonra okunan allowance()',
	BasisTheTokenSOwnApprovalEvent: 'token sözleşmesinin kendi Approval olayı',
	SimHowIsApprovedForAllReadAfterTheCalls: 'çağrılardan sonra okunan isApprovedForAll()',
	BasisTheTokenSOwnApprovalForAllEvent: 'token sözleşmesinin kendi ApprovalForAll olayı',
	SimHowPermit2SAllowanceReadAfterTheCalls: 'çağrılardan sonra okunan Permit2 allowance() değeri',
	BasisPermit2SOwnApprovalOrPermitEvent: 'Permit2 sözleşmesinin kendi Approval ya da Permit olayı',
	SimHowCREATEAtTheSenderSCurrentNonce:
		'RPC’nin bildirdiği hâliyle gönderenin şu anki nonce değeriyle CREATE; nonce değerini cüzdan belirler ve gönderenin bundan önce bloğa eklenen herhangi bir işlemi, sözleşmenin oluşturulacağı adresi değiştirir',
	BasisTheEngineSAddressDiffersFromCREATE2:
		'simülasyon motorunun verdiği adres CREATE2 tanımından farklı; adres burada oluşturan adres, salt ve init code hash’inden yeniden hesaplandı',
	SimHowThisCreationItsCREATE2AddressIsRecomputed:
		'bu sözleşme oluşturma işlemi; CREATE2 adresi burada oluşturan adres, salt ve init code hash’inden yeniden hesaplandı ve hiçbir nonce değerine bağlı değil',
	SimHowThisCreationAtTheSenderSNonce:
		'bu sözleşme oluşturma işlemi, bu simülasyonun kullandığı gönderen nonce değeriyle (sözleşme adresi maddesine bakın)',
	SimHowTheSafeSStorageAfterTheCall: 'çağrıdan sonra Safe depolaması (storage)',
	SimHowTheAccountSStorageAfterTheCall: 'çağrıdan sonra hesabın depolaması (storage)',
	SimHowTheAccountSStorageAfterTheCalls: 'çağrılardan sonra hesabın depolaması (storage)',
	SimHowTheAccountSOwnModuleInstalledModuleUninstalledEvent:
		'çalıştırmada hesabın kendi ModuleInstalled / ModuleUninstalled olayı',
	SimHowTheAccountSOwnOwnershipTransferredEventIn:
		'çalıştırmada hesabın kendi OwnershipTransferred olayı',
	SimHowTheSafeSStorageAfterTheCall2:
		'çağrıdan sonra Safe depolaması, Safe’in yayımladığı depolama düzeniyle okundu',
	SimHowTheSafeSOwnEventsInThe: 'çalıştırmada Safe’in kendi olayları',
	BasisTheGuardSlotCouldNotBeRead: 'guard depolama slotu okunamadı',
	SimHowExecTransactionSReturnValue: 'execTransaction dönüş değeri',
	SimHowExecTransactionSResult: 'execTransaction sonucu',
	SimHowTheAccountSCodeAndNonceAfter: 'çalıştırmadan sonra hesabın kodu ve nonce değeri',
	BasisTheRequestDoesNotSayWhetherIt:
		'istek, gönderileceğini mi yoksa yalnızca imzalanacağını mı belirtmiyor',
	BasisCREATESAddressFollowsFromTheSender:
		'CREATE adresi gönderen adresten ve onun nonce değerinden hesaplanır',
	BasisCREATESAddressFollowsFromTheSender2:
		'CREATE adresi, işlem bloğa eklendiğinde gönderenin nonce değerinden hesaplanır; aşağıdaki simülasyon onu şu anki nonce değeriyle gösteriyor',
	BasisRecoveredHereFromTheTupleSSignature:
		'burada, yetkilendirmenin (tuple) keccak(0x05 ‖ rlp([chain_id, address, nonce])) üzerindeki imzasından EIP-7702 tanımına göre çıkarıldı',
	BasisNotDeterminedFromTheRequest: 'istekten belirlenemedi',
	BasisEIP5792LeavesItToTheWallet: 'EIP-5792 bunu cüzdana ve hesaba bırakır',
	BasisComputedHereKeccak256X19EthereumSignedMessageN:
		'burada hesaplandı: keccak256("\\x19Ethereum Signed Message:\\n" ‖ length ‖ message), personal_sign tanımına göre',
	BasisReadHereFromTheMessageSText: 'burada mesajın metninden okundu',
	BasisReadFromTheMessageSOwnLines: 'mesajın kendi satırlarından, EIP-4361 düzenine göre okundu',
	BasisTheMessageSOwnFirstLine: 'mesajın kendi ilk satırı',
	BasisComputedHereKeccak2560x05RlpChainId:
		'burada hesaplandı: keccak256(0x05 ‖ rlp([chain_id, address, nonce])), EIP-7702 tanımına göre',
	BasisRecoveredHereFromTheTupleSSignature2:
		'burada, yetkilendirmenin (tuple) imzasından ve s değeri ters çevrilmiş ikizinden, keccak(0x05 ‖ rlp([chain_id, address, nonce])) üzerinde EIP-7702 tanımına göre çıkarıldı',
	BasisComputedHereKeccak256X19EthereumSignedMessageN2:
		'burada hesaplandı: keccak256("\\x19Ethereum Signed Message:\\n" ‖ length ‖ bytes), EIP-191 ve geth tanımına göre',
	BasisThe32BytesThemselvesAsTheRequest: '32 baytın kendisi, istekteki hâliyle',
	BasisTheCaseOfEachLetterComparedHere:
		'her harfin büyük ya da küçük yazılışı burada EIP-55 sağlama toplamıyla (checksum) karşılaştırıldı',
	BasisReadHereFromTheRequestSJSON: 'burada isteğin JSON metninden okundu',
	BasisWhetherTheWalletPrependsTheMessagePrefix:
		'cüzdanın mesaj önekini ekleyip eklemediği istekten belirlenemedi',
	BasisTheAddressIsOneElumeSOwn:
		'adres, Elume tablosunda bu zincirde bu adla listelenen adreslerden biri',
	BasisElumeSOwnDescriptionOfAListed:
		'listelenen bir sözleşme için Elume tarafından, yayımlanmış kaynak kodundan yazılan açıklama',
	BasisTheContractNameInTheSourcesA:
		'yerel derlemenin zincirdeki kodu yeniden ürettiği kaynak kodundaki sözleşme adı',
	BasisTheTokenSOwnSymbol: 'token sözleşmesinin kendi symbol() yanıtı',
	BasisNotAsked: 'sorgulanmadı',
	BasisNotAnsweredYet: 'henüz yanıt gelmedi',
	BasisTheRevertDataDecodedWithTheError:
		'başarısızlık (revert) verisi, yeniden üretilen kaynak kodunun ABI’sindeki hata tanımlarıyla çözümlendi',
	BasisTheRevertDataDecodedWithTheError2:
		'başarısızlık (revert) verisi, bir kaynak kodu sağlayıcısının sunduğu ABI’deki hata tanımlarıyla çözümlendi; burada yeniden üretilmedi',
	BasisTheABIASourceChannelServesNot:
		'bir kaynak kodu sağlayıcısının sunduğu ABI; burada yeniden üretilmedi',
	BasisTheABIOfTheCodeSReproduced: 'kodun yeniden üretilen ya da yayımlanmış kaynak kodunun ABI’si',
	BasisNoOutcomeFact: 'sonuç maddesi yok',
	ChainDirectoryAt: '{host} sunucusundaki zincir dizini',
	BasisStillRunning: 'hâlâ çalışıyor',
	BasisComputedHereFromTheRequestKeccak2560x1901:
		'burada istekten hesaplandı: keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message)), EIP-712 tanımına göre',
	BasisComputedHereHashStructMessage: 'burada hesaplandı: hashStruct(message)',
	BasisComparedHereWithTheRequestSOwn: 'burada isteğin kendi türleriyle karşılaştırıldı',
	BasisReadFromTheSignedMessage: 'imzalanan mesajdan okundu',
	BasisTheRequestSDomainTypeReadHere: 'isteğin domain türü, burada okundu',
	BasisTheRequestSDomainComparedHereWith:
		'isteğin domain alanı, burada standart (canonical) adresle karşılaştırıldı',
	BasisTheDomainNamesNone: 'domain bunu belirtmiyor',
	BasisNamedByTheDomainButNotPart: 'domain belirtiyor, ama imzalanan veriye dahil değil',
	BasisTheRequestSSpenderAndChainCompared:
		'isteğin harcayan adresi ve zinciri, burada Elume listesiyle karşılaştırıldı',
	BasisNotReducedToTheSummarySItems: 'özette madde olarak yer almıyor',
	BasisTheTokenSOwnSymbolAndDecimals:
		'token sözleşmesinin kendi symbol() ve decimals() yanıtları, zincirde okundu',
	BasisTheSafeSOwnVERSIONReadOn: 'Safe’in kendi VERSION() yanıtı, zincirde okundu',
	BasisTheCodeSKeccak256ComputedHereEquals:
		'kodun burada hesaplanan keccak256 değeri, safe-deployments listesinin bu sözleşme için yayımladığı hash’le aynı (her biri Ethereum ana ağındaki koduyla karşılaştırıldı, Kasım 2026)',
	BasisComputedHereFromTheSignedAmountsAnd:
		'burada, imzalanan tutar ve zamanlardan, Seaport _locateCurrentAmount fonksiyonunun yaptığı gibi, zincirde okunan blok zamanına göre hesaplandı',
	BasisTheSimulationDoesNotShowTheRequest: 'simülasyon isteğin etkilerini göstermiyor',
	BasisTheAppDataHasNotBeenRead: 'uygulama verisi (app data) henüz okunmadı',
	BasisElumeSTokenList: 'Elume token listesi',
	BasisTheTokenSOwnSymbolComparedHere:
		'token sözleşmesinin kendi symbol() yanıtı, burada Elume token listesiyle karşılaştırıldı',
	BasisDecodedWithTheABIOfTheCode:
		'kodun kendi yeniden üretilen ya da yayımlanmış kaynak kodunun ABI’siyle çözümlendi',
	BasisElumeSTablesOrTheReportS: 'Elume tabloları ya da raporun kartları',
	BasisComparedHereWithTheRequest: 'burada istekle karşılaştırıldı',
	BasisTheSignedAppDataIsZero: 'imzalanan appData sıfır',
	BasisKeccak256OfTheSuppliedTextComputedHere: 'verilen metnin keccak256 değeri, burada hesaplandı',
	BasisNoRequestWasMade: 'hiçbir istek gönderilmedi',
	BasisKeccak256OfTheReturnedBytesComputedHere:
		'dönen baytların keccak256 değeri, burada hesaplandı',
	BasisTheRequestMadeFromThisBrowserIt:
		'bu tarayıcıdan gönderilen istek: yalnızca imzalanan appData hash’ini gönderdi, başka hiçbir şey göndermedi (ne adres ne emir)',
	BasisNoVerifiedAppDataDocument: 'doğrulanmış bir app data belgesi yok',
	BasisReadFromTheVerifiedDocument: 'doğrulanmış belgeden okundu',
	BasisTheDocumentIsNotJSON: 'belge JSON değil',
	BasisTheAppSOwnNameForItself: 'uygulamanın belgede kendine verdiği ad',
	BasisReadFromTheVerifiedDocumentNotInterpreted:
		'doğrulanmış belgeden okundu; burada yorumlanmadı',
	BasisAnAnomalousEncoding: 'olağan dışı bir kodlama',
	BasisNotInCoWSHookFormat: 'CoW hook biçiminde değil',
	BasisReadFromTheVerifiedDocumentHowIt:
		'doğrulanmış belgeden okundu; nasıl ücretlendirileceğini CoW Protocol zincir dışı kuralları belirler',
	BasisCompiledHereAndComparedWithTheCode:
		'burada derlendi ve RPC’nin döndürdüğü kodla karşılaştırıldı',
	BasisNoRPCReturnedTheCode: 'hiçbir RPC kodu döndürmedi',
	BasisEachChannelSOwnAnswer: 'her kaynak kodu sağlayıcısının kendi yanıtı',
	BasisNotCheckedYet: 'henüz kontrol edilmedi',
	BasisTheBlockThePositionNamesAsThe:
		'işlem konumunun belirttiği blok, düğümün tanımladığı hâliyle; aşağıdaki her okuma onun hash’ine sabitlendi',
	BasisTheLatestBlockAsTheNodeIdentified:
		'düğümün tanımladığı hâliyle en son blok, yani simülasyonun çalıştığı blok; aşağıdaki her okuma onun hash’ine sabitlendi',
	BasisScannedHereInTheCodeTheRPC: 'burada, RPC’nin döndürdüğü kodda tarandı',
	BasisHashedHereFromTheReproducedABI: 'hash’i burada, yeniden üretilen ABI’den hesaplandı',
	BasisFromSourcesCompiledHereThatReproduceThe:
		'burada derlenip kodu yeniden üreten kaynak kodundan',
	BasisNoABIWasFound: 'ABI bulunamadı',
	BasisNoReport: 'rapor yok',
	BasisTheERC7730DescriptorSRendering: 'ERC-7730 tanımlama dosyasının gösterimi',
	BasisNoItemStatesWhatTheRequestDoes: 'hiçbir madde isteğin ne yaptığını belirtmiyor',
	BasisTheListsAsked: 'sorgulanan listeler',
	BasisTheCodeReadHasNoBasis: 'okunan kodun dayanağı yok',
	BasisReadFromTheMessageSOwnLines2:
		'mesajın kendi satırlarından EIP-4361 düzenine göre okundu ve bir RPC’nin döndürdüğü blok zamanıyla karşılaştırıldı',
	BasisTheSignerSNonceWasNotRead: 'imzalayanın nonce değeri okunmadı',
	BasisTheSignerOrItsNonceIsNot: 'imzalayan ya da onun nonce değeri bilinmiyor',
	BasisComputedHereFromTheOperationSFields:
		'burada, kullanıcı işleminin alanlarından, EntryPoint sözleşmesinin getUserOpHash tanımına göre hesaplandı',
	BasisTheTokenSOwnSymbolAndDecimals2: 'token sözleşmesinin kendi symbol() ve decimals() yanıtları',
	BasisSourcifyAndBlockscout: 'Sourcify ve Blockscout',
	BasisComputedHereFromTheRequestSOwn:
		'burada, isteğin kendi baytlarından ERC-8213 tanımına göre hesaplandı',
	BasisGoPlusSAddressSecurityAPIAClosed:
		'GoPlus adres güvenlik API’si (kapalı kaynaklı bir hizmet)',
	AnswerNotJson: 'yanıt JSON değil',
	SourcesNotCompiledBasis: 'kaynak kodu burada derlenemedi: {reason}',
	Capitalized: '{text^}',
	UnitsTokenAnswers:
		'token sözleşmesinin kendi symbol() ve decimals() yanıtları, zincirde RPC üzerinden okundu',
	NoAbiHasSelector: 'bu seçiciyle eşleşen bir fonksiyon hiçbir ABI’de yok',
	NotDecoded: 'çözümlenmedi',
	CalldataNoSelector: 'çağrı verisinde fonksiyon seçicisi (selector) yok',
	DescriptorAttestedRendering:
		'ERC-7730 tanımlama dosyası; güvendiğiniz bir denetçi tasdik etti (burada kontrol edildi)',
	AbiChannelServes: '{channel} tarafından sunulan ABI',
	DebtTokenConfirmedByPool:
		'çağrılardan sonra havuzun getReserveData() yanıtı, bu adresi rezervin borç token sözleşmesi olarak gösteriyor',
	OnStateAnd: '{on}; {what}',
	AllowanceFellByTransfer:
		'harcayanın çağrı bağlamında sahibin hesabından yapılan token Transfer olayı ve çağrılardan önce ve sonra okunan allowance() değerinin aktarılan miktar kadar düşmesi',
	Permit2AllowanceReadAfter: 'çağrılardan sonra okunan Permit2 allowance() değeri',
	TokenAllowanceReadAfter: 'çağrılardan sonra okunan token allowance() değeri',
	Permit2AllowanceNoAnswer:
		'Permit2 sözleşmesinin allowance() fonksiyonu çağrılardan sonra geçerli aralıkta üç 32 baytlık değer döndürmedi',
	TokenAllowanceNoAnswer:
		'token sözleşmesinin allowance() fonksiyonu çağrılardan sonra tek bir 32 baytlık değer döndürmedi',
	BasisChannel: '{channel}',
	CodeReadHashed:
		'kodu, {chain} kimlikli zincirde {block} numaralı blokta okundu ve hash’i burada hesaplandı',
	CodeReadAt: 'kodu, {chain} kimlikli zincirde {block} numaralı blokta okundu',
	RegistryUnreadable:
		'{why}. Kayıt okunamadığı için burada hiçbir şey bir tanımlama dosyasına göre gösterilmiyor.',
	ProviderFailed: '{who}: {why}',
	TemplateBasis: '{named}; ayrıca ERC-20 standardına göre {signature} fonksiyonunun anlamı',
	ListNamesAddressAs: 'bu adresi {symbol} olarak gösteren {title} listesi (yayıncı: {publisher})',
	ListNamesAddressAsS: 'bu adresi {symbol} olarak gösteren {title} listesi (yayıncı: {publisher})',
	ElumeListNamesAddressAs: 'bu adresi {symbol} olarak gösteren Elume token listesi ({issuer})',
	SimHowSafeStorageAnd: 'çağrıdan sonra Safe depolaması; {how}',
	NewImplementationFound:
		'yeni uygulama sözleşmesinin kodunun hash’i burada hesaplandı ve Safe’in yayımladığı sözleşme sürümleri arasında bulundu (safe-deployments; her biri ana ağda kontrol edildi)',
	NewImplementationCompared:
		'yeni uygulama sözleşmesinin kodu, Safe’in yayımladığı sözleşme sürümleriyle karşılaştırıldı',
	ImplementationNameReproduced:
		'uygulama sözleşmesinin adı, burada yeniden üretilen kaynak kodunda; proxy sözleşmesinin kendi kaynak kodu ona {proxy} adını veriyor',
	ImplementationNameChannel:
		'uygulama sözleşmesinin adı, bir kaynak kodu sağlayıcısının sunduğu kaynak kodunda; proxy sözleşmesinin kendi kaynak kodu ona {proxy} adını veriyor',
	SafeReadRunOn: '{what}; {on} esas alınarak çalıştırıldı',
	SafeReadOwnersThreshold: 'Safe getOwners ve getThreshold yanıtları',
	SafeReadOwners: 'Safe getOwners yanıtı',
	SafeReadNonce: 'Safe nonce() yanıtı',
	SafeReadVersion: 'Safe VERSION() yanıtı',
	SafeReadGuardSlot: 'Safe guard depolama slotu',
	SafeReadViewFunctions: 'Safe’in kendi görüntüleme (view) fonksiyonları',
	SimHowYourObservedChanges: 'hesabınızda gözlenen bakiye değişiklikleri',
	SimHowSendersObservedChanges: 'gönderenin hesabında gözlenen bakiye değişiklikleri',
	SimHowSafesObservedChanges: 'Safe hesabında gözlenen bakiye değişiklikleri',
	DomainHashTyped: 'burada hesaplandı: domain alanının hashStruct değeri (tür: {ty})',
	VerifyingContractSigned:
		'imzalanan domain alanındaki doğrulayan sözleşme (verifyingContract): {role}',
	RoleTokenChecksPermit: 'bu permit imzasını kontrol eden token sözleşmesi',
	RoleTokenChecksAuthorization: 'bu imzalı transferi kontrol eden token sözleşmesi',
	RoleTokenChecksCancellation: 'bu imzalı transfer iptalini kontrol eden token sözleşmesi',
	RoleContractChecksAuthorization: 'bu yetkilendirmeyi kontrol eden sözleşme',
	RoleSafeOwnersSignMessage: 'sahipleri bu mesajı imzalayan Safe',
	RoleSafeOwnersSign: 'sahipleri imzalayan Safe',
	FormatCheckedPublished:
		'türü tam olarak bu biçime ait; typehash, {source} tanımıyla aynı (Kasım 2026’da okundu; zincirdeki kodla karşılaştırılmadı)',
	FormatCheckedUniswapX:
		'türü tam olarak bu biçime ait: önce Permit2 sözleşmesinin sabit başlangıcı (Permit2 sözleşmesinin zincirdeki kodunda bulundu), ardından UniswapX {reactor} sözleşmesinin Permit2 sözleşmesine ilettiği witness türü; bu reactor sözleşmesinin gerçekleştirdiği emirlerde, takas yapanların tam olarak bu tür üzerinden attığı imzalardan imzalayan adresler çıkarıldı (ağ: {on}; Kasım 2026’da kontrol edildi)',
	FilledOnArbitrumOnly: 'Arbitrum (Ethereum ana ağında hiç emir gerçekleştirmedi)',
	FormatCheckedIn:
		'türü tam olarak bu biçime ait; bu typehash Ethereum ana ağında şurada bulundu: {place} (Kasım 2026’da kontrol edildi)',
	CheckedInEip2612: 'USDC, UNI ve AAVE sözleşmelerinin zincirdeki kodu',
	CheckedInDai: 'DAI sözleşmesinin zincirdeki kodu',
	CheckedInPermit2: 'Permit2 sözleşmesinin zincirdeki kodu',
	CheckedInPermit2Witness:
		'Permit2 sözleşmesinin zincirdeki kodu (türün sabit başlangıcı; witness türü harcayana ait)',
	CheckedInSafeTx: 'Safe 1.1.1, 1.3.0 ve 1.4.1 singleton sözleşmelerinin zincirdeki kodu',
	CheckedInSeaport: 'Seaport 1.1, 1.4, 1.5 ve 1.6 sözleşmelerinin zincirdeki kodu',
	CheckedInCow: 'CoW Protocol takas sözleşmesinin (settlement) zincirdeki kodu',
	CheckedInOneInch: '1inch AggregationRouterV6 sözleşmesinin zincirdeki kodu',
	CheckedInFiatToken: 'USDC FiatTokenV2_2 sözleşmesinin zincirdeki kodu',
	CheckedInSafeMessage:
		'Safe CompatibilityFallbackHandler 1.3.0 ve 1.4.1 sözleşmelerinin zincirdeki kodu',
	CheckedInComet: 'Compound III CometExt sözleşmesi',
	CheckedInMorpho: 'Morpho Blue sözleşmesi',
	CheckedInAave: 'Aave V3 borç token sözleşmeleri',
	ProbesRunOn:
		'istekten sonra çalıştırılan yoklamalar; {on} esas alındı, yetki devrinin yapıldığı ve yoklayan hesapta ETH bulunduğu varsayıldı',
	ChannelContractName:
		'{channel}: sunduğu kaynak kodundaki sözleşme adı; burada yeniden üretilmedi',
	WellKnownDeployment:
		'adres, Elume tablosundaki tanınmış sözleşmeler arasında bu zincirde bu adla listeleniyor; tablo, protokolün yayımladığı sözleşme adreslerine dayanıyor ({url})',
	GapNoExplorerForChain:
		'{chain} kimlikli zinciri kapsayan, Elume tarafından bilinen bir Blockscout sunucusu yok',
	GapSignersOwnAccount:
		'sorgulanmadı: imzalayanın kendi hesabı (yalnızca zincirdeki durumu okunur)',
	GapBlockscoutUnknownAddress: 'Blockscout bu adresi tanımıyor',
	GapBlockscoutNoName: 'Blockscout bu adrese bir ad vermiyor',
	GapIdentifiedByCodeHash:
		'sorgulanmadı: kod hash’inden {name} olarak tanındı (burada okunan kod, Elume kayıtlarında bu sözleşme için tutulan kodun aynısı)',
	GapSourcifyNotAnswered: 'Sourcify henüz yanıt vermedi',
	GapSourcifyNoRecord: 'Sourcify kayıtlarında bu adres için sözleşme oluşturma kaydı yok',
	GapBlockscoutNotAskedSigner: 'Blockscout sorgulanmadı (imzalayanın kendi hesabı)',
	GapBlockscoutNoCreation: 'Blockscout bir oluşturma işlemi göstermiyor',
	GapBlockscoutUnknown: 'Blockscout bu adresi tanımıyor',
	GapBoth: '{first}; {second}',
	GapGoPlusOff: 'GoPlus ayarlarda kapalı',
	GapBlockTimesNotRead: 'blok zamanları okunmadı',
	ChainReadOnState:
		'{chain} kimlikli zincirde okundu; durum: {on}. Her okuma bu hash’e sabitlendi; çağrılar revm içinde eth_call gibi çalıştırıldı; kanıtlanmadı',
	ChainReadAtBlock:
		'{chain} kimlikli zincirde {block} numaralı blokta ({hash}) okundu (kaynak: {rpc}); her okuma bu hash’e sabitlendi; çağrılar revm içinde eth_call gibi çalıştırıldı; kanıtlanmadı',
	BasisRpcAnswerAboutTx: '{hash} işlemi hakkındaki yanıt (kaynak: {rpc})',
	BasisRpcHeaderOfBlock: '{block} numaralı bloğun başlığı (header; kaynak: {rpc})',
	BasisRpcTraceOfBlock: '{block} numaralı bloğun yürütme izi (trace; kaynak: {rpc})',
	BasisTheRpcAsked: 'sorgulanan RPC'
} satisfies Partial<Record<MsgKey, Template>>;
