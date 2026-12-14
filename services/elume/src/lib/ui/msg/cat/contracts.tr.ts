/**
 * Çekirdek mesajları, sözleşme kontrolü: kodun okunması, kaynak kodunun yerel derlemesi, proxy
 * tespiti, kaynak kodu sağlayıcıları ve imza veritabanı. `TR` içine yayılır (`../tr.ts`). Bu dosyayı
 * yalnızca Türkçe yazarı düzenler (docs/locales.md).
 *
 * Bir yuvanın değerine hiçbir ek gelmez: "{implementation} adresindeki kod", "{name} sözleşmesi",
 * "{selector} seçicisi". RPC adı (`RpcName*`, yalın ad öbeği) bir etiketin ardından gelir:
 * "(kaynak: {rpc}; kanıtlanmadı)".
 */
import type { MsgKey, Template } from '../types.ts';

export const TR_CONTRACTS = {
	ValueNone: 'yok',
	ValueUnknown: 'bilinmiyor',
	ItemList: '{items}',
	RpcNameUser: 'kendi RPC’niz ({host})',
	RpcNamePrivate: 'Elume RPC hizmeti',
	RpcNamePublic: 'herkese açık RPC ({host})',
	RpcAttemptError: '{rpc}: hata {code}: {message}',
	RpcAttemptFailed: '{rpc}: {reason}',
	RpcNoneKnownForChain: '{chain} kimlikli zincir için bilinen bir RPC yok: bir tane ekleyin',
	LatestBlockReadDropped: 'en son blok okuması atıldı',
	NoRpcAnswered: 'hiçbir RPC yanıt vermedi',
	RpcAnswerUnreadable: '{error}',
	PinTxNotInBlock: 'işlem bir blokta değil',
	PinTxInGenesis: 'işlem başlangıç (genesis) bloğunda',
	PinNoBlock: 'düğüm bir blok döndürmedi',
	RpcSaid: '{rpc}: {what}',
	GetCodeNotString: 'eth_getCode bir metin (string) döndürmedi',
	RpcAttempts: '{attempts}',
	HttpStatus: 'HTTP {status}',
	TransportSaid: '{reason}',
	BytecodeRead: '{bytes} bayt (kaynak: {rpc}; kanıtlanmadı)',
	BytecodeNone: 'yok (kaynak: {rpc}; kanıtlanmadı)',
	DelegationRunsCodeOf:
		'hesap {delegate} adresinin kodunu çalıştırır: {bytes} bayt (kaynak: {rpc}; kanıtlanmadı)',
	CheckedThroughDelegate:
		'Aşağıdaki kaynak kodu ve ABI, yetki devredilen adrese ait. Hesap yetki devrini daha sonra değiştirebilir; bu açıklama şu anki durumu anlatır.',
	CodeNotReadByAnyRpc:
		'Hiçbir RPC kodu döndürmedi ({attempts}), bu yüzden kodla hiçbir şey karşılaştırılamadı. Kontrol için bu zincire bir RPC ekleyin.',
	LocalCompileExact:
		'tarayıcıdaki solc {version}, zincirdeki kodu yeniden üretti: metadata dahil birebir eşleşme',
	LocalCompilePartial:
		'tarayıcıdaki solc {version}, zincirdeki kodu yeniden üretti: metadata dışında eşleşme',
	FilledLibraryAddresses: 'kütüphane adresleri: {addresses}',
	FilledImmutables: '{n} immutable değer',
	FilledMetadataSections:
		'{n} metadata bölümü, ikinci bir derlemeyle bulundu (kod başka sözleşmeleri gömüyor)',
	PartialMatchSourcesMayDiffer:
		'Derlenen kod aynı, ama bu kaynak kodu, zincirdeki sözleşmenin oluşturulduğu kaynak kodundan, derlenen kodu etkilemeyen kısımlarda farklı olabilir: yorumlar, adlar, dosya düzeni.',
	SourcesDoNotReproduce:
		'{channel} bu kaynak kodunun doğrulandığını söylüyor, ama tarayıcıdaki solc {version} onu farklı bir koda derledi ({reason}). ABI’si yalnızca bir beyan.',
	SourcesDoNotReproduceNoChannel:
		'kaynak kodu sağlayıcısı bu kaynak kodunun doğrulandığını söylüyor, ama tarayıcıdaki solc {version} onu farklı bir koda derledi ({reason}). ABI’si yalnızca bir beyan.',
	SourcesNotCompiled:
		'Kaynak kodu burada derlenemedi: {reason}. {channel} tarafından sunulan ABI yalnızca bir beyan.',
	SourcesNotCompiledNoChannel:
		'Kaynak kodu burada derlenemedi: {reason}. Sağlayıcının sunduğu ABI yalnızca bir beyan.',
	NotCompiledTakenOnWord:
		'{reason}: {channel} doğrulaması ({claim}) ve ABI’si sağlayıcının beyanına dayanılarak alındı; burada yeniden üretilmedi.',
	AbiFromLocalCompile: 'yerel derlemeden ({n} fonksiyon)',
	AbiAsChannelServes: '{channel} tarafından sunulduğu hâliyle; yeniden üretilmedi ({n} fonksiyon)',
	AbiAsTheChannelServes: 'sağlayıcının sunduğu hâliyle; yeniden üretilmedi ({n} fonksiyon)',
	CompileUnavailable: 'solc tarayıcıda çalışamadı: {reason}',
	CompileSecondFailed: 'gömülü metadata bölümlerini bulan ikinci derleme başarısız oldu: {reason}',
	CompileNoSources: 'standart JSON girdisinde kaynak kodu yok',
	CompileInputNotObject: 'standart JSON girdisi bir nesne değil',
	CompileSettingsNotObject: 'standart JSON ayarları bir nesne değil',
	CompileOutputNotJson: 'derleyici çıktısı JSON değil',
	CompileOutputNotObject: 'derleyici çıktısı bir nesne değil',
	CompileReportedErrors: 'derleyici hata bildirdi: {errors}',
	CompileOutputNoContracts: 'derleyici çıktısında sözleşme yok',
	CompileOutputNoContract: 'derleyici çıktısında {name} sözleşmesi yok',
	CompileNoDeployedBytecode:
		'çıktıda {name} için zincire yüklenecek bytecode (deployedBytecode) yok',
	CompileNoBytecodeObject: '{name} için bytecode nesnesi yok',
	CompileReferenceListUnreadable: 'bir referans listesi okunamıyor',
	CompileSourcesNotInput: 'sağlayıcının kaynak kodu bir derleyici girdisi oluşturmuyor',
	CompileEditedOtherMetadata: 'düzenlenmiş derlemenin metadata bölümleri farklı',
	MismatchLength: 'yeniden derlenen kod {compiled} bayt, zincirdeki kod {on_chain} bayt',
	MismatchBytes: 'yeniden derlenen kod, zincirdeki koddan farklı',
	MismatchBadOutput: 'derleyici çıktısı kullanılamıyor: {reason}',
	BadOutputLibraryNot20: 'bir kütüphane referansı 20 bayt değil',
	BadOutputOutsideCode: 'bir referans kodun dışını gösteriyor',
	BadOutputTruncatedPlaceholder: 'kesik bir kütüphane yer tutucusu',
	BadOutputNotHex: 'bytecode onaltılık (hex) değil',
	GetCodeNotHex: 'eth_getCode onaltılık (hex) bayt döndürmedi',
	NotAttemptedTrustChannel:
		'Elume, derlemek yerine sağlayıcının doğrulamasına güvenecek şekilde ayarlanmış',
	NotAttemptedNotSolidity: 'Yalnızca Solidity kaynak kodu yerelde derlenir',
	NotAttemptedNotRelease: 'Derleyici bir Solidity sürüm (release) derlemesi değil',
	NotAttemptedNoCode: 'Zincirdeki kod okunamadı, bu yüzden karşılaştırılacak bir şey yok',
	ProxyNoDelegatecall: 'hayır: kodda DELEGATECALL yok, bu yüzden yalnızca kendi kodunu çalıştırır',
	ProxyUnrecognized:
		'Kod, çağrıları başka bir koda devredebiliyor (delegatecall), ama standart proxy düzenlerinden hiçbiri eşleşmedi (EIP-1167, EIP-7511, EIP-1967, EIP-1967 beacon, EIP-1822, ZeppelinOS, EIP-2535, Safe, EIP-897). Özel bir proxy ya da kütüphanelere çağrı devreden bir kod böyle görünür. Devredilen çağrıların nereye gittiği burada izlenmedi (simülasyon, çalıştırmanın yaptığı çağrıları gösterir).',
	ProxyNotRead: 'Bunun bir proxy olup olmadığı okunamadı: {reason}.',
	ProxyRunsCodeOf: '{kind}: {implementation} adresindeki kodu çalıştırır',
	ProxyKindBeacon: 'EIP-1967 beacon proxy (beacon: {beacon})',
	ProxyDiamondFacet: 'EIP-2535 diamond; {selector} seçicisinin facet adresi: {implementation}',
	ProxyDiamondFacetThisCall: 'EIP-2535 diamond; bu çağrının facet adresi: {implementation}',
	ProxyEvidenceEmbedded: 'adres, proxy sözleşmesinin koduna gömülü',
	ProxyEvidenceSlot: '{name} depolama slotu ({value}…; kaynak: {rpc}; kanıtlanmadı)',
	ProxyEvidenceBeacon: '{slot}, ardından {beacon} beacon sözleşmesinde implementation()',
	ProxyEvidenceFacet:
		'diamond sözleşmesinde facetAddress({selector}) (kaynak: {rpc}; kanıtlanmadı)',
	ProxyEvidenceGetter: 'sözleşmenin kendi {getter} yanıtı (kaynak: {rpc}; kanıtlanmadı)',
	ProxyBeaconNoImplementation: '{beacon} beacon sözleşmesi implementation() döndürmedi',
	ProxyCodeNotRead: 'zincirdeki kod okunamadı',
	UpgradeableProxyAtBlock:
		'Proxy sözleşmesi, çalışan kodun adresini (uygulama sözleşmesi, implementation) saklar; bu yüzden proxy sözleşmesini kontrol eden, onu istediği zaman başka bir koda yönlendirebilir. Aşağıdakiler onu okunan bloktaki hâliyle anlatır.',
	UpgradeableProxyNow:
		'Proxy sözleşmesi, çalışan kodun adresini (uygulama sözleşmesi, implementation) saklar; bu yüzden proxy sözleşmesini kontrol eden, onu istediği zaman başka bir koda yönlendirebilir. Aşağıdakiler onu şu anki hâliyle anlatır.',
	ProxyDetectionAgrees: 'aynı sonuç ({kind})',
	NoVerifiedSourcesFound:
		'Yanıt veren sağlayıcıların hiçbirinde bu kodun kaynak kodu yok, bu yüzden ne yaptığı okunamıyor.',
	NoVerifiedSourcesSomeNotAsked:
		'Yanıt veren sağlayıcıların hiçbirinde bu kodun kaynak kodu yok, bu yüzden ne yaptığı okunamıyor. Şu sağlayıcılar sorgulanamadı: {channels}.',
	ChannelNoAnswerBecause: '{channel} ({reason})',
	NoSourceChannelForChain: 'Bu zinciri kapsayan bir kaynak kodu sağlayıcısı yok.',
	NoChannelUsableAnswer:
		'Hiçbir sağlayıcı kullanılabilir bir yanıt vermedi: {channels}. Doğrulanmış kaynak kodunun olup olmadığı bilinmiyor.',
	ChannelRateLimited: 'istek sınırına takıldı',
	ChannelAnswerUnreadable: 'okunamayan bir yanıt',
	ChannelInstanceRefused: 'sunucu isteği reddetti',
	ChannelNoAnswer: 'yanıt yok',
	CalledFunctionCandidates:
		'4byte.sourcify.dev imza veritabanından: {list}. Her birinin hash’i {selector} seçicisini veriyor (burada kontrol edildi), ama farklı fonksiyonlar aynı seçiciyi paylaşabilir ve bu sözleşmeyi bunlardan herhangi birine bağlayan bir şey yok.',
	SignatureSeenVerified: '{signature} (doğrulanmış sözleşmelerde görüldü)',
	FourByteKnowsNone: '4byte.sourcify.dev bu seçici için bir imza bilmiyor',
	FourByteNotAsked: '4byte.sourcify.dev sorgulanamadı: {reason}',
	FunctionNoVerifiedSources: 'doğrulanmış kaynak kodu bulunamadı',
	FunctionNoCodeAtAddress: 'bu adreste sözleşme kodu yok',
	ReadAtLatestNotPosition:
		'İstenen konumun bloğu okunamadı ({reason}), bu yüzden bu sözleşmenin kodu, slotları ve çağrıları en son blokta okundu: simülasyonun çalıştığı durumdan farklı olabilirler.',
	NoCodeAtListedAddress:
		'Elume tablosu bu adresi {name} olarak listeliyor, ama bu zincirde bu adreste kod yok: o sözleşme burada bulunmuyor, bu yüzden adrese bir protokol adı verilmiyor.',
	CodeOnFile: 'buradaki kod, yayımlanmış {name} kodu (hash’i, {hash}, kayıtlı olanla aynı)',
	CodeNotTheOneOnFile:
		'Elume tablosu bu adresi {name} olarak listeliyor, ama buradaki kodun hash’i {hash}; {expected} değil. Bu, Elume kayıtlarında bu zincirdeki o sözleşme için tutulan kod değil.',
	ImplementationHasNoCode:
		'Proxy sözleşmesi {implementation} adresini gösteriyor, ama orada kod yok: proxy sözleşmesine yapılan çağrılar ya hiçbir şey yapmaz ya da başarısız olur (revert).',
	StepReadingCode: 'Zincirdeki kod okunuyor…',
	StepAskingChannel: 'Doğrulanmış kaynak kodu için {channel} sorgulanıyor…',
	StepAskingChannelImplementation:
		'Uygulama sözleşmesinin doğrulanmış kaynak kodu için {channel} sorgulanıyor…',
	StepCompiling:
		'{contract} derleniyor: kaynak kodu {channel} tarafından sunulduğu hâliyle, tarayıcıdaki solc {version} ile…',
	StepCompilingImplementation:
		'Uygulama sözleşmesi için {contract} derleniyor: kaynak kodu {channel} tarafından sunulduğu hâliyle, tarayıcıdaki solc {version} ile…',
	StepResolvingProxy: 'Proxy olup olmadığı kontrol ediliyor…',
	StepReadingImplementation: 'Uygulama sözleşmesinin kodu okunuyor…',
	StepLookingUpSignature: 'Seçici 4byte.sourcify.dev üzerinde aranıyor…'
} satisfies Partial<Record<MsgKey, Template>>;
