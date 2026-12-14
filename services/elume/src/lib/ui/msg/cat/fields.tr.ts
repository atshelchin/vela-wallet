/**
 * Çekirdek mesajları, alanlar: durum konumu, ABI'nin kaynağı, liste notları, özet (digest)
 * kapsamı, argüman ve çağrı kalemleri, ERC-7730 uyarıları, geçerlilik süresi ve sözleşme
 * oluşturma. `TR` içine yayılır (`../tr.ts`). Bu dosyayı yalnızca Türkçe yazarı düzenler
 * (docs/locales.md).
 *
 * Bir yuvanın değerine hiçbir ek gelmez: "{block} numaralı blok", "{target} adresine", "{month}
 * tarihinden beri". `Covers*` öbekleri `DigestOf` içinde ayraç arasına girer; `ItemTheContractItself`
 * bir hedef olduğunda ana şablon onu kimliğine göre seçer.
 */
import type { MsgKey, Template } from '../types.ts';

export const TR_FIELDS = {
	StatePosFirst:
		'{block} numaralı bloğun ilk işleminden (sıra 0) hemen önce: {parent} numaralı bloktan sonraki durum ({hash})',
	StatePosApplied:
		'{block} numaralı bloğun {nth} işleminden (sıra {index}) hemen önce: {parent} numaralı bloktan sonraki durum ({hash}), bloğun önceki {index} işlemi uygulanmış olarak',
	StatePosNotApplied:
		'{parent} numaralı bloktan sonraki durum ({hash}); {block} numaralı bloğun önceki {index} işlemi uygulanmadan ({nth} işlem, sıra {index})',
	StatePosRunIn:
		'{parent} numaralı bloktan sonraki durum ({hash}); {block} numaralı blokta çalıştırıldı',
	StatePosAfter: '{parent} numaralı bloktan sonraki durum ({hash})',
	AbiNamesReproduced:
		'Fonksiyon ve parametre adları, {channel} sağlayıcısından alınıp burada derlenen ve zincirdeki kodla eşleştirilen kaynak kodunun ABI’sinden geliyor; bir Clear Signing tanımlama dosyasından değil.',
	AbiNamesReproducedVia:
		'Fonksiyon ve parametre adları, {channel} sağlayıcısından alınıp burada derlenen ve zincirdeki kodla eşleştirilen kaynak kodunun ABI’sinden geliyor (uygulama sözleşmesinin ABI’si: {implementation}); bir Clear Signing tanımlama dosyasından değil.',
	AbiNamesChannel:
		'Fonksiyon ve parametre adları, {channel} tarafından sunulan ABI’den geliyor ve {channel} beyanına dayanılarak alındı (burada derlenmedi); bir Clear Signing tanımlama dosyasından değil.',
	AbiNamesChannelVia:
		'Fonksiyon ve parametre adları, {channel} tarafından sunulan ABI’den geliyor (uygulama sözleşmesinin ABI’si: {implementation}) ve {channel} beyanına dayanılarak alındı (burada derlenmedi); bir Clear Signing tanımlama dosyasından değil.',
	AbiTypesFromDatabase:
		'Fonksiyonun türleri, seçiciyle eşleşen bir imza veritabanından (4byte) geliyor: parametre adı yok ve başka bir fonksiyon aynı seçiciyi paylaşabilir.',
	AbiFromListedCode:
		'Fonksiyon, Elume listesindeki bir sözleşmenin yayımlanmış imzasından geliyor; bu sözleşmenin buradaki kodu, onun için kayıtlı kodla eşleşiyor.',
	AbiNotDecodedBecause: 'Çağrı çözümlenmedi: {why}.',
	NotDecodedCheckRunning: 'sözleşme kontrolü hâlâ çalışıyor',
	NotDecodedNoChain: 'sözleşmenin aranacağı bir zincir yok',
	NotCheckedNoChain: 'aranacak bir zincir yok',
	SourcesNotCheckedBecause: 'kaynak kodu kontrol edilmedi: {why}',
	NotCheckedNoCode: 'adreste kod yok',
	NotCheckedUnreadable: 'kod okunamadı',
	NotCheckedDelegated:
		'{delegate} adresine yetki devretmiş bir hesap (kodu 0xef0100… yetki devri göstergesi): yetki devredilen adresin kaynak kodu kendi kartında',
	NoDescriptorNoCode:
		'okunan blokta adreste kod yok: orada hiçbir fonksiyon çalışmaz, bu yüzden çağrıyı hiçbir tanımlama dosyası okumaz',
	NoDescriptorNoneRegistered: 'bu sözleşme için kayıtlı bir tanımlama dosyası yok',
	ReportScope:
		'Bu bir sınıflandırmadır, güvenlik denetimi değildir. Rapor şunları belirler: istenen imzanın türü; isteğin harfiyen neler içerdiği; çağrılan kodun kaynak kodunun ve ABI’sinin nereden geldiği; bu ABI’ye göre çağrının argümanları; kayıtta bir ERC-7730 tanımlama dosyası varsa onun isteği nasıl anlattığı ve simülasyon yapılabildiyse isteği şu anki durumda çalıştırmanın neyi değiştirdiği. Simülasyon o bloktaki durumu gösterir, isteğin karşılaşacağı zinciri değil; bu yüzden risk listesinin boş olması isteğin güvenli olduğu anlamına gelmez.',
	ListLicenceNoneStated: 'hiçbir lisans belirtilmemiş',
	ListLicenceNotStated: 'belirtilmemiş',
	ListNoteFileNoLicence: 'liste dosyası bir lisans belirtmiyor',
	ListNoteRepoNoLicence: 'depo (repository) bir lisans belirtmiyor',
	ListNoteOfacNightly: 'her gece ABD Hazine Bakanlığı listesinden oluşturulur',
	ListNoteFrozenSince: 'adres dosyası {month} tarihinden beri dondurulmuş',
	ListNoteUserAdded: 'ayarlarınızda eklendi',
	ListNoneEnabled: 'etkin bir liste yok',
	ListsNoneOfLoaded: 'yüklenen listelerin hiçbirinde yok; kontrol edilmedi: {missing}',
	ListCouldNotLoad: '{title} listesi yüklenemedi ({why})',
	BasisTheChannel: 'kaynak kodu sağlayıcısı',
	BasisCanonicalAddress:
		'istekten okunan domain alanındaki doğrulayan sözleşme (verifyingContract), {name} için standart adres (Elume listesi; bu zincirde bu adresteki sözleşmenin {name} olduğu burada kontrol edilmedi)',
	BasisSafeTargetCode:
		'hedefin kodu zincirde okundu, hash’i burada hesaplandı ve Safe’in yayımladığı sözleşme sürümleri arasında bulundu (safe-deployments; her biri ana ağda kontrol edildi); çağrının işlem türü (operation) imzalanan mesajdan okundu',
	BasisPrecompileTable:
		'her ağın kurallarını tutan Elume tablosu (simulate/chains.rs): orada ağın en son çatallanmasının (fork) precompile sözleşmeleri; Ethereum precompile sözleşmeleri, yürütme spesifikasyonlarından o çatallanmadaki hâliyle (0x01–0x0a, EIP-2537 BLS12-381 0x0b–0x11, P256VERIFY 0x100), ağın kendi değişiklikleriyle; tabloda olmayan bir ağda yalnızca ilk dokuz precompile',
	GapSourcifyFailed: 'Sourcify: {why}',
	GapBlockscoutFailed: 'Blockscout: {why}',
	CoversAuthorization:
		'{chain} kimlikli zincirde {delegate} adresine yetki devri için yetkilendirme, nonce {nonce}',
	CoversUserOperation: 'kullanıcı işlemi; EntryPoint: {entry_point}, zincir kimliği: {chain}',
	DigestGapNoCalldata:
		'çağrıda çağrı verisi (calldata) yok (düz bir değer transferi): ERC-8213 Calldata Digest yalnızca boş olmayan çağrı verisi için tanımlanır',
	LabelFunction: '{function}',
	LabelEvent: '{event}',
	LabelSlot: '{slot}',
	LabelAsset: '{asset}',
	LabelAddress: '{address}',
	ArgLargestUint: 'en büyük uint{bits}',
	ArgBytes: '{n} bayt',
	ArgBytesMaybeCall:
		'{n} bayt; {selector} ile başlıyor ve bu bir fonksiyon seçicisi olabilir: bu bir çağrı olabilir, burada çözümlenmedi',
	ArgBytesReadBelow: '{n} bayt; aşağıda okunuyor',
	SchemaRouterPlan: 'Universal Router planı: komutlar sırayla çalışır',
	ItemParts: '{parts}',
	ItemCallTo:
		'{target|ItemTheContractItself:sözleşmenin kendisine çağrı|other:{target} adresine çağrı}',
	ItemDelegatecallTo:
		'{target|ItemTheContractItself:sözleşmenin kendisine delegatecall|other:{target} adresine delegatecall}',
	ItemStaticcallTo:
		'{target|ItemTheContractItself:sözleşmenin kendisine staticcall|other:{target} adresine staticcall}',
	ItemTheContractItself: 'sözleşmenin kendisi',
	ItemValueWei: 'değer: {wei} wei',
	ItemNoCalldata: 'çağrı verisi yok: düz bir transfer',
	ItemCalldataTooShort: '{n} bayt çağrı verisi; bir fonksiyonu belirtmek için çok kısa',
	ItemCallsSeeSection: '{selector} fonksiyonunu çağırır; “{section} › çağrı {n}” bölümüne bakın',
	ItemMayFail: 'başarısız olabilir; bu, geri kalanını başarısız kılmaz',
	ItemInputDecoded: 'girdi, komutun düzenine göre çözümlendi',
	ItemSubPlan: '{n} komutluk bir alt plan, {number}.n olarak listelendi',
	ItemV4Actions: 'V4 eylemleri: {actions}',
	ItemPositionManagerCall:
		'yönlendiricinin (router) pozisyon yöneticisine gönderdiği çağrı verisi, fonksiyon {selector}',
	ItemPositionManagerData: 'yönlendiricinin (router) pozisyon yöneticisine gönderdiği çağrı verisi',
	ItemNotInterpreted: 'yorumlanmadı',
	ItemDoesNotDecode: 'girdi çözümlenemiyor',
	RowWarnAddressName: 'Adres adı çözümlenemedi',
	RowWarnToken: 'Token çözümlenemedi',
	RowWarnChain: 'Zincir bilgisi çözümlenemedi',
	RowWarnTimestamp: 'Zaman damgası değeri ayrıştırılamadı',
	RowWarnNftCollection: 'NFT koleksiyon adı çözümlenemedi',
	RowWarnBlockTimestamp: 'Blok zaman damgası çözümlenemedi',
	UntilAllowanceSpentOrRevoked: 'izin harcanana ya da geri alınana kadar',
	UntilRevoked: 'geri alınana kadar',
	UntilSpentOrRevoked: 'harcanana ya da geri alınana kadar',
	UntilAllowanceDoesNotExpire: 'iznin kendisinin süresi dolmaz',
	UntilAnyTime: 'herhangi bir zamanda',
	UntilNowAndLater: 'şimdi ve ileride',
	UntilRevokedBy:
		'{whose|AccountYours:siz geri alana kadar|AccountTheSenders:gönderen geri alana kadar|other:Safe geri alana kadar}',
	ExplorerNotKnown: 'Elume bu zincir için bir blok gezgini bilmiyor',
	NotStated: 'belirtilmemiş',
	ChainSkippedFormat:
		'biçim, Elume tarafından yorumlanan biçimlerden biri değil ya da özeti (digest) hesaplanamadı',
	ChainSkippedNoSigner: 'istek imzalayanı belirtmiyor; bu okumalar onun durumuyla ilgili',
	ChainSkippedNoChain:
		'istek bir zincir belirtmiyor: yukarıya bir zincir kimliği girin ve yeniden inceleyin',
	CreateByTheTransaction: 'işlemin kendisinin yaptığı CREATE; oluşturan: {creator}',
	CreateBy: '{creator} adresinin yaptığı CREATE',
	Create2By: '{creator} adresinin yaptığı CREATE2, salt {salt}',
	CreationHow: '{scheme}; init code {n} bayt, keccak {hash}',
	CreationHowSends: '{scheme}; init code {n} bayt, keccak {hash}; {wei} wei gönderir',
	TemplateIntentIs: '{intent}'
} satisfies Partial<Record<MsgKey, Template>>;
