/**
 * Çekirdeğin her mesaj kimliği için Türkçe metin (core round 24): kripto cüzdanı kullanan bir
 * okur için, sade cümleler ve bu yerel ayarın sözlüğündeki terimlerle. Anlam, çekirdeğin İngilizce
 * şablonuyla aynıdır: ne okundu, ne kontrol edilmedi, kimin beyanı, ne belirlenemedi; daha güçlü
 * ya da daha zayıf değil. Yuvalar (slot) aynıdır (`msg.spec.ts` karşılaştırır). Alıntı yuvasının
 * tırnaklarını işleyici (renderer) ekler; şablon kendi tırnağını eklemez.
 *
 * Bir yuvanın değerine hiçbir ek gelmez (ünlü uyumu değerin okunuşuna bağlıdır ve bilinemez): eki
 * Türkçe bir baş ad taşır ("{spender} adresine", "{contract} sözleşmesindeki", "{network} ağında",
 * "{block} numaralı blokta", "{time} tarihine kadar") ya da değer bir etiketten sonra gelir
 * ("kaynak: {rpc}", "bitiş: {until}"). İç içe öbekler (`Rpc*`, `Covers*`, `Time*`,
 * `NetworkById`, `UpToAtUntil`, `MovesFrom*`) yalın haldedir; ana şablon gerektiğinde onları
 * kimliklerine göre seçer (`{until|TimeAt:…|other:…}`). Kapalı kümelerin sözcükleri (durum,
 * çalıştırma sonucu) adlarına göre seçilir: biçimleri istenmez.
 */
import type { Templates } from './types.ts';
import { TR_CONTRACTS } from './cat/contracts.tr.ts';
import { TR_SIMULATION } from './cat/simulation.tr.ts';
import { TR_REPORT } from './cat/report.tr.ts';
import { TR_BASIS } from './cat/basis.tr.ts';
import { TR_TITLES } from './cat/titles.tr.ts';
import { TR_ROWS } from './cat/rows.tr.ts';
import { TR_SIGNATURE } from './cat/signature.tr.ts';
import { TR_FIELDS } from './cat/fields.tr.ts';

const NO_EFFECTS =
	'Ne başarı ne başarısızlık gösterilebiliyor; bu yüzden etkiler de gösterilmiyor.';

/** "until {x}": a date is followed by "tarihine kadar"; "never", the end of a block, a far date by a label. */
const until = (x: string) =>
	`{${x}|TimeAt:{${x}} tarihine kadar|TimeLargestDate:{${x}} tarihine kadar|other:bitiş: {${x}}}`;

/** "usable until {x}" (a permit's deadline), by the same cases. */
const usableUntil = (x: string) =>
	`{${x}|TimeAt:{${x}} tarihine kadar kullanılabilir|TimeLargestDate:{${x}} tarihine kadar kullanılabilir|other:bitiş: {${x}}}`;

/** "on {network}": a network's name is followed by "ağında"; a bare chain ID ("zincir kimliği 8453") by "olan ağda". */
const onNetwork = (x: string) => `{${x}|NetworkById:{${x}} olan ağda|other:{${x}} ağında}`;
const ofNetwork = (x: string) => `{${x}|NetworkById:{${x}} olan ağdaki|other:{${x}} ağındaki}`;

/** "on chain it {status}" / "the re-run {status}": the closed words, by their names. */
const chainStatus = (x: string) =>
	`{${x}|StatusSucceeded:başarılı oldu|StatusFailed:başarısız oldu|other:{${x}}}`;
const runStatus = (x: string) =>
	`{${x}|RunSucceedsWord:başarılı oluyor|RunFailsWord:başarısız oluyor|other:{${x}}}`;

const SPENT_OR_REVOKED =
	'bu adres, izin harcanana ya da geri alınana kadar bu tokenları istediği zaman aktarabilir.';
const SELECTOR_NOTE =
	'Fonksiyon, 4 baytlık seçicisinden {signature} olarak tanındı; başka bir fonksiyon da aynı seçiciyi kullanabilir ve fonksiyonun ne yaptığını sözleşmesinin kodu belirler.';
const RERUN_NOTE =
	'Bir kez işe yarayan bir çağrı tekrarlandığında başarısız olabilir: zaten gerçekleşmiş bir emir, zaten kullanılmış bir imza ya da nonce, geçmiş bir son tarih ya da blok zamanı.';

export const TR = {
	...TR_CONTRACTS,
	...TR_SIMULATION,
	...TR_REPORT,
	...TR_SIGNATURE,
	...TR_ROWS,
	...TR_BASIS,
	...TR_TITLES,
	...TR_FIELDS,
	// --- İstek ---
	MethodNotStated: 'belirtilmemiş: isteğin bir JSON-RPC zarfı yok',
	EnvelopeReadAsBatch:
		'yok: wallet_sendCalls parametreleri (toplu çağrı, EIP-5792) olarak okundu, çünkü şu alanları içeriyor: {fields}',
	UnknownObjectFields:
		'Nesnede “method” yok; nesne ne bir işlem ({{"to", "data", "value", …}}), ne toplu çağrı (wallet_sendCalls: {{"calls", …}}), ne EIP-712 yapılandırılmış veri ({{"types", "primaryType", "domain", "message"}}), ne ERC-4337 kullanıcı işlemi ({{"sender", "nonce", "callData", …}}) ne de Safe’in dışa aktardığı biçimde bir Safe işlemi. Alanları: {fields}.',
	ChosenChainDiffers:
		'İstek {request} kimlikli zinciri belirtiyor; seçtiğiniz zincirin kimliği ise {chosen}. İstek, cüzdanın onu göndereceği {request} kimlikli zincirde okunur ve simüle edilir.',
	// --- Toplu çağrılar (EIP-5792) ---
	BatchNoCalls: 'Toplu çağrıda hiç çağrı yok: “calls” boş.',
	BatchCallsNotList: '“calls” alanının bir çağrı listesi olması gerekir.',
	BatchCallNotObject: 'Çağrı {call}, “to”, “data” ya da “value” alanları olan bir nesne değil.',
	BatchCallEmpty:
		'Çağrı {call} ne bir alıcı (“to”) ne de veri (“data”) içeriyor: gönderilecek bir şey yok.',
	BatchAtomicNotBool: '“atomicRequired” değerinin true ya da false olması gerekir.',
	BatchChainsDiffer:
		'Çağrılar farklı zincirler belirtiyor ({first} ve {second}); bir istek tek bir zincirde gönderilir.',
	BatchUnknownField:
		'Toplu çağrıdaki (wallet_sendCalls) gibi “calls” alanı var, ama toplu çağrıda olmayan “{field}” alanı da var.',
	BatchPreparedCalls:
		'“calls” ve “key” alanları var: bu, çağrıları daha sonra imzalanmak üzere hazırlayan ERC-7836 wallet_prepareCalls biçimi; Elume bunu henüz okumuyor.',
	BatchAtomic:
		'Cüzdan {n} çağrının hepsini birlikte çalıştırmak zorunda: ya hepsi yürürlüğe girer ya hiçbiri, aralarına başka bir işlem giremez.',
	BatchNotAtomic:
		'Cüzdan {n} çağrıyı tek tek gönderebilir: biri başarısız olursa, ondan öncekiler çoktan yürürlüğe girmiş olabilir.',
	BatchAtomicityNotStated: 'İstek, çağrıların birlikte çalışması gerekip gerekmediğini söylemiyor.',
	BatchExecutionUndetermined:
		'Cüzdanın toplu çağrıyı nasıl çalıştıracağı (hesabın kendi kodu üzerinden tek bir işlem olarak mı, yoksa birkaç işlem olarak mı) bu isteğe değil, cüzdana ve hesaba bağlı.',
	BatchVersionUnknown:
		'{version}: Elume tarafından bilinen bir sürüm değil (1.0, 2.0.0); alanları 2.0.0 sürümündeki gibi okunur',
	CapabilityPaymaster:
		'Ağ ücretini başka biri ödeyebilir: istek, cüzdandan {host} sunucusundaki paymaster hizmetini kullanmasını istiyor (ERC-7677). Kimin ve hangi koşullarla ödeyeceği cüzdan ile bu hizmet arasındadır; simüle edilmez.',
	CapabilityPaymasterNoHost:
		'Ağ ücretini başka biri ödeyebilir: istek, cüzdandan bir paymaster kullanmasını istiyor (ERC-7677). Kimin ve hangi koşullarla ödeyeceği cüzdan ile bu hizmet arasındadır; simüle edilmez.',
	CapabilityOptional:
		'İstek, {name} cüzdan özelliğini isteğe bağlı (optional) olarak belirtiyor: bu özelliği olmayan bir cüzdan onu yok sayabilir.',
	CapabilityRequired:
		'İstek {name} cüzdan özelliğini zorunlu tutuyor: bu özelliği desteklemeyen bir cüzdanın isteğin tamamını reddetmesi gerekir (EIP-5792). Özelliğin ne yaptığı burada modellenmiyor.',
	BatchRunInOrder: 'Çağrılar sırayla simüle edilir; her biri, öncekilerin değiştirdiklerini görür.',
	BatchRunAccountNoCode:
		'Toplu çağrı, hesabın sırayla gönderdiği {n} işlem olarak çalıştırılır; her çağrıda gönderen (msg.sender) hesabın kendisidir. Bunları birlikte çalıştırmak için cüzdanın önce bu hesabı yükseltmesi gerekir (EIP-7702); bu yükseltme bu istekte yok ve simüle edilmez.',
	BatchRunAccountDelegated:
		'Hesap, yetki devriyle {delegate} adresindeki kodu çalıştırıyor. Çağrılar doğrudan hesap tarafından gönderilmiş gibi çalıştırılır; cüzdanın çağrıları üzerinden geçireceği bu kod burada çalıştırılmaz ve burada gösterilmeyen kontroller ya da etkiler ekleyebilir.',
	BatchRunAccountContract:
		'Hesap bir sözleşme (akıllı hesap). Çağrılar, her birini hesap kendisi göndermiş gibi çalıştırılır; gerçekte onları hesabın kendi kodu çalıştırır ve bu kod burada gösterilmeyen kontroller, ücretler ya da etkiler ekleyebilir.',
	BatchRunAccountNotRead:
		'Her çağrı, hesabın kendisi göndermiş gibi sırayla çalıştırılır (msg.sender ve tx.origin hesaptır). Hesabın düz bir hesap mı, yetki devretmiş bir hesap mı yoksa bir sözleşme mi olduğu okunmadı: akıllı bir hesap ya da EIP-7702 kullanan bir cüzdan, toplu çağrıyı burada gösterilmeyen kontroller ya da etkiler ekleyebilen bir kod üzerinden çalıştırır.',
	BatchCapabilitiesNotRun: 'İstekte belirtilen cüzdan özellikleri ({names}) burada çalıştırılmaz.',
	RunStoppedInBuiltin: `Çalıştırma {address} adresinin içinde durdu; bu adresin bu ağdaki kodu, Elume tarafından çalıştırılmayan yerleşik bir fonksiyonun yerini tutuyor. ${NO_EFFECTS}`,
	RunStoppedInNamedBuiltin: `Çalıştırma {address} adresinin içinde durdu. Bu adres bu ağda şudur: {builtin}. Bu, Elume tarafından çalıştırılmayan yerleşik bir fonksiyon. ${NO_EFFECTS}`,
	RunStoppedAtReservedAddress: `Çalıştırma {address} adresini çağırdı; bu adreste kod yok ve bir Ethereum precompile adresi değil: bu ağda, Elume tarafından çalıştırılmayan yerleşik bir fonksiyon olabilir. ${NO_EFFECTS}`,
	RunUsedAbsentOpcode: `Çalıştırma, bu ağda bulunmayan {opcode} işlem kodunu yürüttü; Elume onu Ethereum ağındaki gibi çalıştırdı. ${NO_EFFECTS}`,
	RunReadUnknownValue: `Çalıştırma {opcode} işlem kodunu okudu; bu kodun bu ağdaki değerini Elume bilmiyor. ${NO_EFFECTS}`,
	RunOutcomeInconclusive: 'sonuç alınamadı: ne başarı ne başarısızlık',
	RunOutcomeNotRun: 'çalıştırılmadı: önceki bir çağrı başarılı olmadı',
	RunOutcomeSucceeds: 'başarılı oluyor',
	RunUsedOpcodeNotModelled: `Çalıştırma {opcode} işlem kodunu değer aktararak yürüttü; bu ağ bunu kendi yöntemiyle kontrol edip kaydeder ve Elume bunu modellemiyor. ${NO_EFFECTS}`,
	RunReadL1BlockHash: `Çalıştırma BLOCKHASH okudu; bu ağda BLOCKHASH, ArbOS tarafından tutulan Ethereum blok hash’leriyle yanıt verir ve Elume bunu modellemiyor. ${NO_EFFECTS}`,
	RunUsedMissingNativeCoin: `Çalıştırma yerel coin aktarıyor ya da okuyor, ama bu ağın yerel coin’i yok: ağ değer transferlerini reddeder ve her bakiyeyi 0 olarak okur. ${NO_EFFECTS}`,
	RunPrecompileInputTooLarge: `Çalıştırma {address} precompile adresine {length} bayt girdi verdi; bu, ağın orada kabul ettiğinden ({max} bayt) fazla: Elume çalıştırmasında başarısız olmayan çağrı zincirde başarısız olabilir. ${NO_EFFECTS}`,
	RunValueRefused: `Çalıştırma {address} adresine ya da bu adresten yerel USDC aktarıyor; bu ağ bunu reddeder (sıfır adresi ya da ağın kara listesindeki bir hesap). ${NO_EFFECTS}`,
	RunBelowReserve: `Çalıştırma, MON harcadıktan sonra {address} adresinde 10 MON tutarından az bırakıyor; Monad rezerv bakiyesi kuralı bunu başarısız kılabilir (revert). ${NO_EFFECTS}`,
	RunGasAboveUnconfirmedCap: `İstek {gas} gaz veriyor; bu, Elume tablosunun bu ağda tek bir işlem için varsaydığı {cap} gaz sınırının üzerinde. Bu sınır ağın kaynaklarıyla teyit edilmedi: ağın bu işlemi reddedip reddetmeyeceği bilinmiyor. ${NO_EFFECTS}`,
	NetworkRules:
		'{network} ağının bu bloktaki kendi kuralları, Elume tablosundaki hâliyle: {fork}; temeli Ethereum {spec} kuralları. Burada modellenmeyenler: {gaps}.',
	NetworkRulesComplete:
		'{network} ağının bu bloktaki kendi kuralları, Elume tablosundaki hâliyle: {fork}; temeli Ethereum {spec} kuralları. Tablonun Ethereum kurallarından farklı olarak listelediği hiçbir şey dışarıda bırakılmadı.',
	NetworkRulesReplayed:
		'{network} ağının bu bloktaki kendi kuralları, Elume tablosundaki hâliyle: {fork}; temeli Ethereum {spec} kuralları. Ağdan örneklenen {n} işlem yeniden çalıştırılıp ağın kendi yürütme izleriyle karşılaştırıldı (Kasım 2026); ücretler dışında her biri zincirdeki sonucu, yürütme gazını, log kayıtlarını ve durum değişikliklerini aynen verdi. Burada modellenmeyenler: {gaps}.',
	NetworkRulesBuiltinsReplayed:
		'{network} ağının bu bloktaki kendi kuralları, Elume tablosundaki hâliyle: {fork}; temeli Ethereum {spec} kuralları; ağın yerel coin yerleşik fonksiyonları burada çalıştırıldı. Ağın {n} işlemi (Kasım 2026’da örneklenen blokların tamamı) yeniden çalıştırılıp zincirin makbuzlarıyla karşılaştırıldı; ücretler dışında her biri zincirdeki sonucu, kullanılan gazı ve log kayıtlarını aynen verdi ve her hesabın blok sonundaki yerel bakiyesi eşleşti. Burada modellenmeyenler: {gaps}.',
	NetworkRulesBuiltinsUnreplayed:
		'{network} ağının bu bloktaki kendi kuralları, Elume tablosundaki hâliyle: {fork}; temeli Ethereum {spec} kuralları; ağın yerel coin yerleşik fonksiyonları burada bir kodla çalıştırıldı, ama bu kod bu ağın değil, yalnızca test ağının makbuzlarıyla karşılaştırılarak sınandı. Burada modellenmeyenler: {gaps}.',
	NetworkRulesUnknown:
		'Ethereum ağının şu anki kuralları ({fork}; temeli {spec}): Elume {chain} kimlikli zincirin kurallarını bilmiyor; bu yüzden kuralların farklı olduğu yerlerde (gaz maliyetleri, ücretler, yerleşik fonksiyonlar, blok değerlerinin ne döndürdüğü) gösterilen sonuç, o ağdaki sonuçla aynı olmayabilir.',
	NetworkRulesUnknownAtBlock:
		'Ethereum ağının şu anki kuralları ({fork}; temeli {spec}): Elume tablosunda {network} ağının kuralları yalnızca daha sonraki bir bloktan itibaren var; bu yüzden kuralların farklı olduğu yerlerde gösterilen sonuç, o ağda olan sonuçla aynı olmayabilir.',
	RulesUnconfirmed:
		'Şu konular {network} ağının kendi kaynaklarıyla teyit edilmedi; bu yüzden çalıştırma bunlarda zincirdekinden farklı olabilir: {items}.',
	// --- Başka cümlelerin içine giren parçalar ---
	InCode: '{ident}',
	// --- ERC-7730 gösterimi ---
	DescriptorInRegistry: '{path} (resmî kayıt deposunda)',
	DescriptorInRegistryViaImplementation:
		'{path} (resmî kayıt deposunda; proxy sözleşmesinin uygulama sözleşmesi için kayıtlı, sözleşme kontrolüne bakın)',
	DescriptorNoneFoundNoReason: 'bulunamadı',
	DescriptorNoneForAddress:
		'bulunamadı: {chain} kimlikli zincir ve {address} adresi için tanımlama dosyası yok',
	DescriptorNoneUnsupportedDomain:
		'aranmadı: tanımlama dosyaları yalnızca domain alanında chainId ve verifyingContract bulunan EIP-712 mesajları için aranır',
	RenderedWithErc20Template:
		'Kayıtta bu sözleşme için tanımlama dosyası yok, ama fonksiyon seçicisi bir ERC-20 seçicisi; bu yüzden argümanlar bir ERC-20 çağrısı olarak gösteriliyor. Seçici yalnızca 4 bayttır: bu sözleşmenin standart bir token gibi davrandığı teyit edilmedi.',
	TemplateSaysWithFields:
		'“{intent}”, aşağıdaki alanlarla: argümanlar, seçicinin adını verdiği ERC-20 fonksiyonu olarak çözümlendi. Çağrının gerçekte ne yaptığını sözleşmenin kodu belirler.',
	TemplateSays:
		'“{intent}”: argümanlar, seçicinin adını verdiği ERC-20 fonksiyonu olarak çözümlendi. Çağrının gerçekte ne yaptığını sözleşmenin kodu belirler.',
	DescriptorSaysWithFieldsAttested:
		'“{intent}”, aşağıdaki alanlarla. Bu, tanımlama dosyasının yazarının anlatımı; isteğin argümanlarıyla eşlendi, sözleşmenin kodundan türetilmedi; ancak güvendiğiniz bir denetçi tanımlama dosyasını tasdik etti.',
	DescriptorSaysAttested:
		'“{intent}”. Bu, tanımlama dosyasının yazarının anlatımı; isteğin argümanlarıyla eşlendi, sözleşmenin kodundan türetilmedi; ancak güvendiğiniz bir denetçi tanımlama dosyasını tasdik etti.',
	DescriptorSaysWithFields:
		'“{intent}”, aşağıdaki alanlarla. Bu, tanımlama dosyasının yazarının anlatımı; isteğin argümanlarıyla eşlendi ama sözleşmenin kodundan türetilmedi ve güvendiğiniz hiçbir denetçi onu tasdik etmedi.',
	DescriptorSays:
		'“{intent}”. Bu, tanımlama dosyasının yazarının anlatımı; isteğin argümanlarıyla eşlendi ama sözleşmenin kodundan türetilmedi ve güvendiğiniz hiçbir denetçi onu tasdik etmedi.',
	NamesShownForAddresses:
		'Token adları ve sembolleri tokenların kendi sözleşmelerinden, ENS adları ise ileri yönde kontrol edilen ters kayıtlardan gelir: bir sözleşme kendine istediği adı verebilir. Her adın yanında adres gösterilir.',
	DescriptorAttested:
		'{auditor} bu tanımlama dosyasını tasdik etti (UID {uid}): imzadan denetçinin adresi çıkıyor, imza burada gösterilen hâliyle tanımlama dosyasının hash’ini kapsıyor ve tasdik EAS üzerinde geri alınmış değil',
	NoTrustedAuditors:
		'Ayarlarınızda güvendiğiniz bir denetçi yok, bu yüzden bu tanımlama dosyasına kefil olan biri olup olmadığı kontrol edilmedi. Bu gösterim yalnızca bir önizleme: tasdikleri kontrol etmek için ayarlara bir denetçi adresi ekleyin.',
	DescriptorKeyDiffers:
		'Biçim anahtarı {key}, doğrulanmış ABI’deki fonksiyon ise {abi}: aynı seçici, başka türlerle; bu yüzden tanımlama dosyası bu baytları olmadıkları bir şey gibi gösteriyor.',
	RenderingMisreads:
		'{path}: tanımlama dosyası motoru bu değeri {shown} olarak okudu, katı bir çözümleme ise {strict} olarak okuyor.',
	UnshownArgumentsInMessage:
		'{paths} mesajda yer alıyor, ama tanımlama dosyası {n|one:bunu|other:bunları} ne gösteriyor ne de gizli olarak işaretliyor.',
	UnshownArgumentsInCall:
		'{paths} çağrıda yer alıyor, ama tanımlama dosyası {n|one:bunu|other:bunları} ne gösteriyor ne de gizli olarak işaretliyor; sözleşme kontrolündeki çözümlenmiş argümanlar hepsini gösterir.',
	CoverageButTrailing:
		'{whole} içindeki her argüman tanımlama dosyasında ya gösteriliyor ya da gizli olarak işaretli; ardından gelen {bytes} bayt ise hiçbir gösterimde yer almıyor',
	TrailingBytesNoRendering:
		'Çağrı verisinin {bytes} baytı, gösterimin okuduğu her argümandan sonra geliyor: adresteki kod bunları okuyabilir ve burada hiçbir şey ne içerdiklerini göstermiyor.',
	CoverageComplete:
		'{whole} içindeki her argüman tanımlama dosyasında ya gösteriliyor ya da gizli olarak işaretli',
	HiddenOnPurpose:
		'{paths}: tanımlama dosyasının yazarı bunları hiç gösterilmeyecek olarak işaretledi; yazarın beyanına göre gösterilmeye değmezler.',
	// --- Kartlar: kod, kaynak kodu, adlar, profiller ---
	CardHasCode: '{address}: kodu var',
	CardNoCode: '{address}: kod yok',
	HasCode: 'kodu var',
	NoCode: 'kod yok',
	SourcesReproduced: 'kaynak kodu burada yeniden üretildi',
	ChannelServesSources: '{channel} doğrulanmış kaynak kodu sunuyor',
	NoVerifiedSources: 'doğrulanmış kaynak kodu bulunamadı',
	SourcesNotCheckedNoCode: 'kaynak kodu kontrol edilmedi: adreste kod yok',
	SourcesNotCheckedUnreadable: 'kaynak kodu kontrol edilmedi: kod okunamadı',
	SourcesNotCheckedDelegated:
		'kaynak kodu kontrol edilmedi: {delegate} adresine yetki devretmiş bir hesap (kodu 0xef0100… yetki devri göstergesi); yetki devredilen adresin kaynak kodu kendi kartında',
	Name: '{name}',
	ProfileNotAskedNoExplorer: 'sorgulanmadı: Elume bu zincir için bir blok gezgini bilmiyor',
	ProfileAskedNoAnswerYet: 'sorgulandı ({url}), henüz yanıt yok',
	ProfileAnswered: 'yanıt verdi ({url})',
	ProfileAskedNoUsableAnswer: 'sorgulandı ({url}), kullanılabilir bir yanıt yok',
	ProfileAskedHttp: 'sorgulandı ({url}), kullanılabilir bir yanıt yok: HTTP {status}',
	// --- Listeler ---
	OnBlockList: 'bu adres {title} kara listesinde; listeyi {publisher} yayımlıyor (kaydı: {entry})',
	TokenListNamesTokenWithDecimals:
		'{title} listesi (yayıncı: {publisher}) bu adresi token olarak gösteriyor: {token} ({decimals} ondalık)',
	TokenListNamesTokenWithDecimalsS:
		'{title} listesi (yayıncı: {publisher}) bu adresi token olarak gösteriyor: {token} ({decimals} ondalık)',
	TokenListNamesToken:
		'{title} listesi (yayıncı: {publisher}) bu adresi token olarak gösteriyor: {token}',
	TokenListNamesTokenS:
		'{title} listesi (yayıncı: {publisher}) bu adresi token olarak gösteriyor: {token}',
	AllowListNames: '{title} listesi (yayıncı: {publisher}) bu adresi şöyle gösteriyor: {entry}',
	AllowListNamesS: '{title} listesi (yayıncı: {publisher}) bu adresi şöyle gösteriyor: {entry}',
	OnNoList: 'kontrol edilen listelerin hiçbirinde yok',
	ListNotLoaded: 'kontrol edilmedi: {title} listesi yüklenemedi ({why})',
	ListNotFetchedYet: 'henüz alınmadı',
	ListNotFetchedForChain: '{chain} kimlikli zincir için alınmadı',
	ListTooManyEntries: '{n} kayıttan fazla',
	ListFileHttp: '{file}: HTTP {status}',
	ListFileTooLarge: '{file}: boyut sınırını aşıyor',
	ListFileNotJson: '{file}: JSON değil',
	ListFileFailed: '{file}: {reason}',
	// --- Özetler (digest) ---
	DigestOf: '{digest} ({covers})',
	CoversCalldataTo: 'çağrı verisi ({to} adresine), {bytes} bayt',
	CoversCalldataCreation: 'çağrı verisi (sözleşme oluşturulması), {bytes} bayt',
	CoversCallTo: 'çağrı {n} ({to} adresine), {bytes} bayt',
	CoversCallCreation: 'çağrı {n} (sözleşme oluşturulması), {bytes} bayt',
	CoversTypedData: 'yapılandırılmış veri',
	CoversMessage: 'mesaj, {bytes} bayt',
	// --- Zamanlar ---
	TimeAt: '{time} ({unix})',
	TimeLargestDate:
		'{time} ({unix}, en büyük uint{bits} değeri: bu bir tarih, “hiçbir zaman” değil)',
	TimeNeverLargest: 'hiçbir zaman (en büyük uint{bits} değeri)',
	TimeNeverInPractice: '{time} ({unix}): pratikte hiçbir zaman',
	TimeBeyond9999: '{n}, 9999 yılından sonra: pratikte hiçbir zaman',
	// --- Bir çağrının seçicisine göre verdikleri ---
	RawUnitsUnlimitedInEffect: '{n} ham birim (fiilen sınırsız: 2^128 ham birim ya da daha fazla)',
	RawUnits: '{n} ham birim',
	ExpiresEndOfBlock: 'ayarlandığı bloğun sonu (expiration 0)',
	Permit2At: 'Permit2 ({address})',
	NotPermit2At:
		'{address} (Permit2 fonksiyonları var, ama Permit2 sözleşmesinin standart adresi değil)',
	DelegateScopeComet:
		'Compound III protokolünde (Comet; allow, CometExt uzantısında bulunur) bir yönetici (manager), hesabın temel varlığını ve teminatını çekebilir, transfer edebilir ve hesap adına borç alabilir (Comet hasPermission).',
	DelegateScopeMorpho:
		'Morpho Blue protokolünde yetkilendirilmiş bir adres, hesap adına varlık çekebilir, borç alabilir ve teminat çekebilir (Morpho _isSenderAuthorized).',
	DelegateScopeAave:
		'Aave V3 protokolünde vekil, imzalanan tutara kadar yetki verenin teminatına dayanarak borç alabilir (kredi yetkisi devri): borç yetki verene aittir.',
	DelegateScopeUnknown:
		'bir vekilin orada neler yapabileceği (borç alınması, varlık çekilmesi (redeem), pozisyonların aktarılması) sözleşmenin koduna bağlıdır.',
	SetsAllowance: `Gönderenin {contract} sözleşmesindeki tokenları için {spender} adresinin harcama iznini {amount} olarak ayarlar: ${SPENT_OR_REVOKED}`,
	RaisesAllowance: `Gönderenin {contract} sözleşmesindeki tokenları için {spender} adresinin harcama iznini {amount} artırır: ${SPENT_OR_REVOKED}`,
	ApprovesCollection:
		'{operator} adresinin, gönderenin {contract} sözleşmesinde şu an tuttuğu ve ileride tutacağı tüm tokenları, izin geri alınana kadar aktarmasına izin verir.',
	MakesOwner:
		'{owner} adresini {contract} sözleşmesinin sahibi yapar: sahibin orada neler yapabileceği (sözleşmeyi yükseltmek, parametrelerini ayarlamak, tuttuklarını aktarmak) sözleşmenin koduna bağlıdır.',
	PointsAtNewCode:
		'{contract} sözleşmesini {code} adresindeki yeni koda yönlendirir: bundan sonra {contract} sözleşmesinin ne yapacağını bu kod belirler.',
	MakesAdmin:
		'{admin} adresini {contract} sözleşmesinin yöneticisi (admin) yapar; yönetici sözleşmeyi yükseltebilir.',
	CreditDelegation:
		'{delegatee} adresinin, gönderenin teminatına dayanarak, bu borç token sözleşmesinin bağlı olduğu varlıktan en fazla {amount} borç almasına izin verir (Aave V3 kredi yetkisi devri; {contract} sözleşmesinde approveDelegation, Aave DebtTokenBase tanımına göre): borç gönderene aittir, borç alınan varlıklar vekile gider.',
	SubmitsDelegateSignature:
		'{owner} adresinin, {who} adresinin {contract} sözleşmesinde o hesap adına işlem yapmasına izin veren imzasını gönderir ({function}): {scope}',
	GrantsDelegate:
		'{who} adresinin {contract} sözleşmesinde gönderen adına işlem yapmasına izin verir ({function}): {scope}',
	GrantsRole:
		'{who} adresine {contract} sözleşmesinde {role} rolünü verir: rolün neye izin verdiği sözleşmenin koduna bağlıdır.',
	SendsRawUnits: '{contract} token sözleşmesinden {recipient} adresine {n} ham birim gönderir.',
	SetsAllowanceByPermit: `{owner} adresinin imzaladığı bir permit imzasıyla ({usable}), {senders|true:gönderenin|false:{owner} adresinin (gönderenin değil)} {contract} sözleşmesindeki tokenları için {spender} adresinin harcama iznini {amount} olarak ayarlar: ${SPENT_OR_REVOKED}`,
	SetsAllowanceByDaiPermit: `{owner} adresinin imzaladığı bir permit imzasıyla ({usable}; DAI tipi “allowed” permit, sınırsız), {senders|true:gönderenin|false:{owner} adresinin (gönderenin değil)} {contract} sözleşmesindeki tokenları için {spender} adresinin harcama iznini {amount} olarak ayarlar: ${SPENT_OR_REVOKED}`,
	UsableAnyTimeDai:
		'her an kullanılabilir: DAI permit imzasında expiry değeri 0 ise imzanın süresi hiç dolmaz',
	UsableUntil: usableUntil('time'),
	SelfPermit:
		'{contract} sözleşmesinin, gönderenin imzaladığı permit imzasını (selfPermit) {token} adresindeki token sözleşmesine göndermesini sağlar: gönderenin oradaki tokenları için {contract} sözleşmesinin harcama izni, harcanana ya da geri alınana kadar {amount} olur.',
	SelfPermitIfNecessary:
		'{contract} sözleşmesinin, gönderenin imzaladığı permit imzasını (selfPermit) {token} adresindeki token sözleşmesine göndermesini sağlar: gönderenin oradaki tokenları için {contract} sözleşmesinin harcama izni, harcanana ya da geri alınana kadar {amount} olur (IfNecessary: yalnızca harcama izni zaten bu tutarın altındaysa; aksi hâlde hiçbir şey gönderilmez ve izin olduğu gibi kalır).',
	Permit2Approves: `{spender} adresinin, {permit2} üzerinden, gönderenin {token} sözleşmesindeki tokenlarından en fazla {amount} aktarmasına izin verir (${until('until')}). Permit2, yalnızca gönderenin Permit2 sözleşmesine harcama izni verdiği tokenları aktarır.`,
	Permit2SubmitsPermit: `{owner} adresinin imzaladığı bir permit imzasını (${usableUntil('deadline')}) {permit2} sözleşmesine gönderir: {spender} adresi bundan sonra {senders|true:gönderenin|false:{owner} adresinin (gönderenin değil)} hesabından şunları aktarabilir: {allowances}. Permit2, yalnızca sahibinin Permit2 sözleşmesine harcama izni verdiği tokenları aktarır.`,
	UpToAtUntil: `{token} sözleşmesindeki tokenlardan en fazla {amount} (${until('until')})`,
	Permit2MovesUnderAllowances:
		'{permit2} sözleşmesinin şunları aktarmasını sağlar: {moves}. Bu, Permit2 sözleşmesinin çağıran için tuttuğu harcama izinleri kapsamında olur.',
	Permit2MovesBySignature:
		'{permit2} sözleşmesinin, tokenların sahibinin attığı bir imzayla şunları aktarmasını sağlar: {moves}.',
	MovesFromSender: '{token} sözleşmesindeki tokenlardan {amount}, gönderenden {to} adresine',
	MovesFrom: '{token} sözleşmesindeki tokenlardan {amount}, {from} adresinden {to} adresine',
	MovesAt: '{contract} sözleşmesinde {from} adresinden {to} adresine şunu aktarır: {what}.',
	AmountOfTokenId: '{n} adet, token kimliği {id}',
	TokenId: 'token kimliği {id}',
	RawUnitsOrTokenId: '{id} ham birim (ya da token kimliği {id})',
	BySelector: `{what} ${SELECTOR_NOTE}`,
	InCallsBySelector: `{path} içinde: {what} ${SELECTOR_NOTE}`,
	InnerCall: 'iç çağrı {n} ({signature})',
	// --- İsteğin biçimi ---
	AddressIfIncluded: '{address} (işlem bloğa eklenirse)',
	CreateAddressNoSender: 'bilinmiyor: istek bir gönderen belirtmiyor',
	CreateAddressNoNonce:
		'bilinmiyor: nonce değerine bağlı ve istek nonce değerini cüzdana bırakıyor',
	PlainTransferByShape:
		'Çağrı verisi yok, bu yüzden hiçbir fonksiyon belirtilmiyor. Alıcı bir sözleşmeyse onun receive ya da fallback kodu yine de çalışır; bu kontrol edilmedi.',
	CallsFunctionOn:
		'{to} adresinde {selector} fonksiyonunu çağırır. Aşağıdaki sözleşme kontrolü, mümkün olduğunda fonksiyonu tanımlar ve argümanlarını çözümler; ERC-7730 bölümü, varsa bir tanımlama dosyasının bunları nasıl anlattığını gösterir.',
	CallsFunctionOnRecipient:
		'Alıcıda {selector} fonksiyonunu çağırır. Aşağıdaki sözleşme kontrolü, mümkün olduğunda fonksiyonu tanımlar ve argümanlarını çözümler; ERC-7730 bölümü, varsa bir tanımlama dosyasının bunları nasıl anlattığını gösterir.',
	CallWithoutSelector:
		'Çağrı verisi 4 bayttan kısa, bu yüzden hiçbir fonksiyonu belirtmiyor; çağrıyı alıcının fallback kodu işler.',
	DeploymentInitCode:
		'Alıcı yok, bu yüzden çağrı verisi yeni bir sözleşme için init code olarak kullanılır. Bu sözleşmenin ne yaptığı incelenmedi.',
	// --- Özet ---
	NotReducedToItems:
		'Özette madde olarak yer almıyor: bununla ilgili bilinenler aşağıdaki tam raporda.',
	ItemsFromRequestData:
		'Simülasyon bunu göstermiyor; bu yüzden buradaki maddeler, çalıştırmanın gösterdikleri değil, isteğin verisinin belirttikleridir.',
	BackNotSplitPerItem:
		'Emir, emri verene ödenen tek bir kalem için {given} kalemi birlikte veriyor: geri gelen, verilenler arasında bölünmez; bu yüzden burada her kalemle değil, yukarıdaki emirde listelenir.',
	// --- İmzalar ---
	TokenHonoursPermitUnchecked:
		'Doğrulayan sözleşme (verifyingContract) adresindeki sözleşmenin EIP-2612 standardını belirtildiği gibi uygulayıp uygulamadığı kontrol edilmedi; bunu sözleşmenin kodu belirler.',
	// --- Bir çalıştırmanın kullandığı harcama izinleri ---
	OnlyLosesAssets:
		'Gözlenen durumda {account} yalnızca varlık çıkışı görüyor (gaz hariç). Bir ödeme ya da hediye böyle görünür; varlıkları imzalayanın kastetmediği bir yere gönderen bir istek de öyle görünür: nereye gittiklerine bakın.',
	AllowanceLeftNotDetermined:
		'{owner} adresi bu çalıştırmada {spender} adresine {token} sözleşmesindeki tokenlar için harcama izni verdi ve {spender} adresi sonra bu tokenları aktardı: izinden geriye ne kaldığı belirlenemedi, çünkü token sözleşmesinin allowance() fonksiyonu çağrılardan sonra yanıt vermiyor.',
	// --- Sözleşme kontrolleri ---
	SelectorNotInAbi:
		'{selector} seçicisi yukarıdaki ABI’de yok. Çağrı, bu kontrolün tanımlamadığı bir koda (özel bir proxy ya da fallback fonksiyonu) ulaşabilir.',
	NotAContract:
		'RPC, okunan blokta bu adreste kod döndürmedi: şu anda orada hiçbir fonksiyon çalışmıyor ve çağrı verisi yalnızca veri; yine de bu adreste daha sonra bir sözleşme oluşturulabilir. Başka bir şey aranmadı.',
	// --- Simülasyonun modellemedikleri ---
	SafeExecViaExecTransaction:
		'İmzalayan Safe execTransaction fonksiyonunu çağırıyormuş gibi çalıştırılır; böylece çağrıyı zincirdeki gibi Safe’in kendi kodu yapar (msg.sender Safe’tir; bir DELEGATECALL hedefin kodunu Safe’in kendi bağlamında çalıştırır). İmzalayan, işlemi kim yürütecekse onun yerine geçer: burada tx.origin ve execTransaction çağıranı imzalayandır; yürütücüleri kısıtlayan bir guard, başka bir yürütücü için farklı karar verebilir. Bu çalıştırma çağrıyla birlikte ETH göndermez: ETH gönderen bir yürütücü, Safe’in çağrı için tuttuğu tutara ekleme yapar.',
	ApprovalsAsApprovedHashes:
		'Sahiplerin onayları, Safe’in onaylanmış hash imzaları (v = 1) olarak verilir; gerçek işlem sahiplerin kendi imzalarını taşır. Safe kontrolleri ikisini de aynı şekilde ele alır; imza baytlarını inceleyen bir guard burada farklı baytlar görür.',
	SafeExecDirect:
		'Safe hedefi doğrudan çağırıyormuş gibi çalıştırılır: msg.sender, zincirdeki gibi Safe’tir; burada tx.origin, işlemi yürütecek kişi yerine Safe’tir. Çalıştırılmayanlar: sahiplerin imzaları ve eşik, nonce kontrolü, bir guard’ın çağrıdan önceki ve sonraki kontrolleri ve gaz iadesi (gasPrice). Safe’in kendi kodu da çalıştırılmaz; çağrı, Safe 1.3.0 ve 1.4.1 sürümlerinin yaptığı gibi yapılır (yayımlanmış kaynak kodları).',
	NewContractNotExamined:
		'Kodu yalnızca boyutuyla gösteriliyor: ne yaptığı ve yayımlanmış herhangi bir kaynak koduyla eşleşip eşleşmediği burada kontrol edilmedi.',
	UserOpExecutionContext:
		'Hesap, gerçek bir kullanıcı işleminde olduğu gibi EntryPoint tarafından çağrılıyor (msg.sender), ama burada tx.origin bundler değil EntryPoint ve callGasLimit uygulanmıyor.',
	RunThroughEntryPoint:
		'Bir bundler’ın göndereceği gibi gönderilir: handleOps, yalnızca bu kullanıcı işlemiyle ve ücret alıcısı (beneficiary) da kendisi olan temsilî bir bundler tarafından çağrılır. Böylece EntryPoint doğrulaması (imza, nonce, ön ödeme, paymaster), yürütme ve postOp zincirdeki gibi çalışır. Gaz burada taban ücret (base fee) olmadan fiyatlandırılır, bu yüzden ödenen ücretler farklıdır; aynı paketteki (bundle) diğer kullanıcı işlemleri çalıştırılmaz.',
	RefusedThenRunDirectly:
		'EntryPoint bu kullanıcı işlemini reddetti (bkz. Doğrulama): burada başarısız olan şey yalnızca bir bundler’ın sağlayabileceği bir şey değilse, olduğu gibi gönderildiğinde yürütülmez. Gösterilen, hesabın çağrısının validateUserOp, ön ödeme ya da paymaster olmadan doğrudan çalıştırılmasıdır: çağrı yürütülseydi ne yapacağı, bu kullanıcı işlemini göndermenin ne yaptığı değil.',
	FailingOperationStillIncluded:
		'Hesabın çağrısı başarısız olduğunda (revert) EntryPoint kullanıcı işlemini yine de bloğa ekler ve hesap (ya da paymaster) ücretlerini yine öder; yalnızca çağrının etkileri ortadan kalkar.',
	// --- Hash’i ya da bağlantısıyla girilen bir işlem ---
	RpcYours: 'kendi RPC’niz ({host})',
	RpcRelay: 'Elume ara sunucusu',
	RpcPublic: 'herkese açık RPC ({host})',
	NetworkById: 'zincir kimliği {id}',
	LinkTestnet:
		'{host}, {network} test ağının gezgini; Elume bu ağda çalışmıyor. Bu ağın işlemleri başka bir ağda aranmaz.',
	LinkUserOperation:
		'{host} bir ERC-4337 kullanıcı işlemine bağlantı veriyor: onun hash’i bir işlem hash’i değil ve Elume kullanıcı işlemlerini henüz aramıyor. Onu taşıyan paketi açıklamak için paketi zincire gönderen işlemin hash’ini yapıştırın.',
	LinkSafeTransaction:
		'{host} bir Safe işlemine bağlantı veriyor: hash’i zincirdeki bir işleme değil, Safe’e ait ve Elume bunları henüz aramıyor. İmza isteğinin kendisini ya da onu yürüten işlemin hash’ini yapıştırın.',
	LinkNetworkNotRun: '{host}, {chain} kimlikli zinciri belirtiyor; Elume bu ağda çalışmıyor.',
	LinkNotATransaction:
		'{host} Elume tarafından bilinen bir blok gezgini, ama bu sayfa bir işleme ait değil: tek bir işlemin bağlantısını (…/tx/0x…) ya da hash’ini yapıştırın.',
	LinkHostUnknown:
		'Bağlantının sitesi ({host}) Elume tarafından bilinen bir site değil: ağ bilgisi buradan alınmaz.',
	LinkNamesNoNetwork: 'Bağlantı ({host}) bir ağ belirtmiyor.',
	LinkUnknownNetwork:
		'Bağlantı ({host}) {name} ağını belirtiyor; Elume bu ağı bu adla tanımıyor: ağ bilgisi bağlantıdan alınmaz.',
	TxProbing:
		'{hash} işlemi, Elume ara sunucusunun hizmet verdiği {n} ağda aranıyor (şu ana kadar {answered} ağ yanıt verdi)…',
	TxFetching: `{hash} işlemi ${onNetwork('network')} aranıyor…`,
	TxNotFound: `{hash} hash’li bir işlem ${onNetwork('network')} yok: {rpc} böyle bir işlem olmadığı yanıtını verdi. İşlem başka bir ağda olabilir; bu düğüm onu henüz görmemiş olabilir; işlem ağdan düşürülmüş ya da yerini başka bir işlem almış olabilir (bu yalnızca mempool’a dair bir görüş; hiçbir düğüm bunu kesin bir kayıt olarak tutmaz) ya da bu bir işlem hash’i olmayabilir: bir kullanıcı işleminin, bir Safe işleminin, bir mesajın ya da bir bloğun hash’i olabilir.`,
	TxNotFoundMaybeUserOperation:
		'{host} işlem sayfalarında ERC-4337 kullanıcı işlemlerini de hash’leriyle gösteriyor: bu onlardan biri olabilir ve Elume kullanıcı işlemlerini henüz aramıyor.',
	TxIsBlockHash: `Bu, bir işlemin değil, ${ofNetwork('network')} {block} numaralı bloğun hash’i.`,
	TxNotOnRelay:
		'Elume ara sunucusu, hizmet verdiği {n} ağda ({networks}) bu hash’li bir işlem bulamadı. Aranacak ağı seçin: işlem orada, o ağın RPC’leri üzerinden sorgulanır.',
	TxRelayIncomplete:
		'Elume ara sunucusu, hizmet verdiği {n} ağın {answered} tanesi için yanıt verdi ve bunlarda bu hash’li bir işlem bulamadı; şu ağlar yanıt vermedi: {unanswered}. Aranacak ağı seçin.',
	TxOnSeveral:
		'Bu hash’li bir işlem {n} ağda var: {networks}. Aynı hash gerçekten birden fazla ağda olabilir (zincir kimliği olmadan imzalanıp başka ağda yeniden kullanılan bir işlem; anahtarsız bir sözleşme oluşturma işlemi): hangisinin açıklanacağını seçin.',
	TxLookupFailed: `{hash} işlemi ${onNetwork('network')} okunamadı: {why}`,
	TxNotRequestDeposit:
		'L1’den gelen bir yatırma işlemi (deposit, tür {kind}): bu zincirde kimse onu imzalamadı, bu yüzden açıklanacak bir istek yok. Yalnızca makbuzu gösteriliyor.',
	TxNotRequestSystem:
		'Zincirin kendi yaptığı bir işlem (tür {kind}): kimse onu imzalamadı, bu yüzden açıklanacak bir istek yok. Yalnızca makbuzu gösteriliyor.',
	TxNotRequestTempo:
		'Bir Tempo işlemi (tür 0x76: kendi ücret kuralları olan bir toplu çağrı); Elume bunu henüz yeniden oluşturmuyor: yalnızca makbuzu gösteriliyor.',
	TxNotRequestUnknown:
		'{kind} türünde bir işlem; Elume bunu yeniden oluşturmuyor: yalnızca makbuzu gösteriliyor.',
	TxNotRebuilt: 'İşlem, {rpc} tarafından döndürüldüğü hâliyle bir isteğe dönüştürülemiyor: {why}',
	MinedSucceeded:
		'Başarılı oldu: {block} numaralı blokta, {count} işlem içinde {position}. sırada, {time} tarihinde.',
	MinedFailed:
		'Başarısız oldu (revert): {block} numaralı blokta, {count} işlem içinde {position}. sırada, {time} tarihinde. Başarısız olan bir işlem, gönderenin nonce değeri ve bakiyesi (ücret) dışında hiçbir şeyi değiştirmez.',
	MinedReceiptUnread:
		'{block} numaralı blokta, {count} işlem içinde {position}. sırada, {time} tarihinde; makbuzu okunamadı, bu yüzden başarılı olup olmadığı bilinmiyor: {why}',
	MinedPending:
		'{rpc} yanıtına göre henüz bir blokta değil (en son blok: {head}). Şimdi gönderilecekmiş gibi açıklanıyor.',
	MinedFee: 'Ödenen ücret: {fee} ({gas} gaz, gaz başına {price}).',
	MinedFeeL1: 'Ödenen ücret: {fee} ({gas} gaz, gaz başına {price}; ayrıca L1 veri ücreti: {l1}).',
	MinedConfirmations: '{head} numaralı blok itibarıyla, işlemden sonra {n} blok geldi.',
	MinedFrom: '{rpc} yanıtına göre: işlem ve makbuzu.',
	MinedSenderIsCoinbase:
		'Bloğun başlığına göre gönderen {sender} aynı zamanda bu bloğun ücret alıcısı (coinbase).',
	MinedPre155:
		'Zincir kimliği olmadan imzalandı (EIP-155 öncesi): onu kabul eden her ağda geçerlidir; burada gösterilen, işlemin bulunduğu ağ.',
	MinedRebuilt:
		'Aşağıdaki istek, {hash} işleminden {rpc} yanıtına göre yeniden oluşturuldu: gönderen, alıcı, değer, veri, gaz limiti ve nonce; varsa erişim listesi, blob hash’leri ve yetkilendirmeleri.',
	MinedArbitrumGas:
		'Yeniden oluşturulan gaz limiti, işlemin {limit} değerinden, makbuza göre L1 verisine giden {l1} gaz düşülerek bulundu: yürütmenin elindeki gaz.',
	MinedBundle:
		'Bu işlem {n} kullanıcı işleminden oluşan bir paket (ERC-4337 handleOps): aşağıda açıklanan, bundler’ın çağrısıdır. Tek bir kullanıcı işlemini açıklamak için o işlemin kendi isteği gerekir; kullanıcı işlemlerinin hash ile aranması henüz desteklenmiyor.',
	MinedFeeNotIncluded:
		'Yeniden çalıştırmanın bakiyelerinde ücret yok: ödenen ücret, makbuzdaki ücrettir.',
	MinedFeeNotIncludedBlob:
		'Yeniden çalıştırmanın bakiyelerinde gaz ücreti yok (ödenen ücret makbuzdakidir), ama çalıştırmanın tahsil ettiği blob ücreti var.',
	MinedLaterNotChecked:
		'Geride bıraktığı olarak gösterilenler, işlemin bloğa eklenmeden hemen önceki duruma göre yeniden çalıştırılmasından geliyor; bunların bugün hâlâ yürürlükte olup olmadığı burada kontrol edilmedi.',
	MomentBeforeApplied:
		'Bu işlemden hemen önce yeniden çalıştırıldı: {parent} numaralı bloktan sonraki durum, {block} numaralı blokta bu işlemden önceki {n} işlem uygulanmış olarak (bloğun yürütme izi: {rpc}).',
	MomentBeforeFirst:
		'Bu işlemden hemen önce yeniden çalıştırıldı; işlem {block} numaralı bloğun ilk işlemi: {parent} numaralı bloktan sonraki durum, öncesinde uygulanacak bir şey yok.',
	MomentBeforeNotApplied:
		'Bu işlemden hemen önce değil, {block} numaralı bloğun başında yeniden çalıştırıldı: o blokta bundan önceki {n} işlemin değiştirdikleri uygulanmadı ({why}).',
	MomentBeforeUnread: 'Bu işlemden hemen önceki durum okunamadı: {why}',
	MomentNow:
		'En son durumda ({block} numaralı blok), aynı çağrı şimdi gönderiliyormuş gibi yeniden çalıştırıldı.',
	NowPreface: `Bu işlem zaten bloğa eklendi ({block} numaralı blok; zincirde ${chainStatus('status')}). Nonce değeri ({nonce}) zaten kullanıldı, bu yüzden olduğu gibi yeniden gönderilemez; bu çalıştırma nonce değerini yok sayar ve yalnızca çağrısını çalıştırır. ${RERUN_NOTE}`,
	NowPrefaceNext: `Bu işlem zaten bloğa eklendi ({block} numaralı blok; zincirde ${chainStatus('status')}). Nonce değeri ({nonce}) zaten kullanıldı (gönderenin sıradaki nonce değeri: {next}), bu yüzden olduğu gibi yeniden gönderilemez; bu çalıştırma nonce değerini yok sayar ve yalnızca çağrısını çalıştırır. ${RERUN_NOTE}`,
	NowAuthorizations:
		'Bu işlemin {n} yetkilendirmesi, artık kullanılmış nonce değerleri için imzalanmıştı: protokol bu tür yetkilendirmeleri atlar, bu yüzden bu çalıştırma, özgün işlemin aksine, onları uygulamaz.',
	MinedOriginal: `Makbuza göre özgün işlem zincirde ${chainStatus('status')}.`,
	RerunAgrees: `Yeniden çalıştırma, işlemin zincirde (makbuza göre) olduğu gibi ${runStatus('status')}.`,
	RerunNotReproduced: `Zincirde ${chainStatus('chain')}; buradaki yeniden çalıştırma ${runStatus('run')}: yeniden çalıştırma bu işlemin zincirdeki sonucunu vermiyor, bu yüzden çalıştırmada görülen varlık aktarımları gerçekte olanlar olarak gösterilmiyor.`,
	RerunGasSame: 'Gaz {gas}; makbuzdakiyle aynı.',
	RerunGasDiffers:
		'Gaz farklı: burada {run}, zincirde {chain}. Buradaki durum ya da kurallar zincirdekilerle tam aynı değil, bu yüzden yeniden çalıştırma birebir değil.',
	RerunGasNotCompared: 'Gaz makbuzdakiyle karşılaştırılmadı: {why}.',
	NetworkByIdListed: 'zincir kimliği {id}',
	ListNoEntriesForChain:
		'yüklendi, ama {chain} kimlikli zincir için kaydı yok: orada hiçbir şeyi denetlemiyor',
	DelegateScopeVenus:
		'Venus’ta onaylanmış bir temsilci, hesap adına borç alabilir; borç hesaba, para temsilciye gider (borrowBehalf); hesabın yatırdığı varlıkları da geri alıp temsilciye ödetebilir (redeemBehalf, redeemUnderlyingBehalf): teminatı alıp borcu hesaba bırakabilir (Venus’un piyasa kodu comptroller.approvedDelegates’i denetler).',
	GapRpcFailed: '{method}: {why}'
} satisfies Templates;
