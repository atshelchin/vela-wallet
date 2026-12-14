/**
 * Çekirdek mesajları, rapor: isteğin zarfı ve alanları, imza notları, kullanıcı işlemi ve EIP-7702
 * yetkilendirmeleri. `TR` içine yayılır (`../tr.ts`). Bu dosyayı yalnızca Türkçe yazarı düzenler
 * (docs/locales.md).
 *
 * Bir yuvanın değerine hiçbir ek gelmez: alan listesi iki noktadan sonra gelir ("şu alanları
 * içeriyor: {fields}"), adres "{address} adresine", zincir "{id} kimlikli zincirde". Sayıdan sonra
 * ad tekil kalır ("{n} bayt").
 */
import type { MsgKey, Template } from '../types.ts';

export const TR_REPORT = {
	EnvelopeReadAsTransaction: 'yok: işlem olarak okundu, çünkü şu alanları içeriyor: {fields}',
	EnvelopeReadAsTypedData:
		'yok: EIP-712 yapılandırılmış veri olarak okundu, çünkü şu alanları içeriyor: {fields}',
	EnvelopeReadAsUserOperation:
		'yok: ERC-4337 kullanıcı işlemi olarak okundu, çünkü şu alanları içeriyor: {fields}',
	EnvelopeReadAsSafeExport:
		'yok: Safe işlemi olarak (Safe arayüzünün dışa aktardığı biçimde) okundu, çünkü şu alanları içeriyor: {fields}',
	EnvelopeReadAsAuthorization:
		'yok: EIP-7702 yetkilendirmesi olarak okundu, çünkü şu alanları içeriyor: {fields}',
	EnvelopeReadAsAuthorizationList:
		'yok: tek kayıtlı bir EIP-7702 yetkilendirme listesi olarak okundu, çünkü şu alanları içeriyor: {fields}',
	RequestValue: '{text}',
	AsIdent: '{ident}',
	ValueNotSet: 'ayarlanmamış',
	ByteCount: '{n} bayt',
	ByteCountSelector: '{bytes} (seçici {selector})',
	BroadcastNotStated:
		'belirtilmemiş: tek başına bir işlem nesnesi, gönderileceğini mi yoksa yalnızca imzalanacağını mı söylemez',
	BroadcastYes: 'evet: imzalanır ve ağa gönderilir',
	BroadcastNo: 'hayır: yalnızca imzalanır; imzayı alan herkes onu daha sonra gönderebilir',
	ToNoRecipient: 'yok (alıcı alanı yok)',
	NativeAmountEth: '{amount} ETH',
	NativeAmountCoin: 'yerel coin cinsinden {amount} (18 ondalık)',
	TxTypeNotStated: 'Tür yok ve türe özgü alan yok: cüzdan karar verir.',
	TxTypeFromGasPrice: '“type” alanından ya da “gasPrice” alanından alındı.',
	TxTypeFromAccessList: '“type” alanından ya da “accessList” alanından alındı.',
	TxTypeFromFeeFields: '“type” alanından ya da EIP-1559 ücret alanlarından alındı.',
	TxTypeFromBlobFields: '“type” alanından ya da blob alanlarından alındı.',
	TxTypeFromAuthorizationList: '“type” alanından ya da yetkilendirme listesinden alındı.',
	CallSummary: 'hedef {to} · değer {value} · çağrı verisi {calldata}',
	TypedDataFlatV1: 'türü belirtilmiş değerlerden oluşan düz bir liste (v1)',
	SignerNotStated: 'belirtilmemiş',
	ContentUtf8Text: 'UTF-8 metin',
	ContentBytesNotText: 'okunabilir metin olmayan baytlar, {bytes}',
	TupleUnsigned: 'yok: yetkilendirme henüz imzalanmadı',
	SignatureIsAnothers:
		'Yetkilendirmenin imzasından {who} adresi çıkıyor; bu, imzalaması istenen hesap değil: bu imza {who} adresinin hesabı için yetki devreder.',
	SignedAuthorizationDoes:
		'İmzalandığında bu yetkilendirme, elinde bulunduran herkesin, herhangi bir hesaptan gönderilen bir EIP-7702 işlemine (tür 4) ekleyebileceği bir izindir: protokol bu durumda imzalayanın hesap kodunu yetki devredilen adresin koduna ayarlar ve başka bir yetkilendirme onun yerini alana kadar bu kod, hesaptaki her şeyi kontrol eder.',
	WhatAcceptsSignature:
		'Bir mesaj imzasını, kendisine verildiği kod ya da hizmet kontrol eder; istek hangisi olduğunu söylemiyor, bu yüzden imzanın ne olarak kabul edileceği belirlenemedi.',
	WhereSignatureUsed:
		'Metninde açıkça belirtilmedikçe bir mesaj imzasını bir siteye, sözleşmeye ya da zincire bağlayan hiçbir şey yoktur; nerede kullanılacağı istekten belirlenemedi.',
	SubmittedNotStated: 'belirtilmemiş: kullanıcı işlemi tek başına yapıştırıldı',
	SubmittedToBundler: 'eth_sendUserOperation (bundler RPC’si)',
	SubmittedAsTypedData: 'kullanıcı işlemi üzerinde bir EIP-712 imzası',
	TreatedAsUserOperation:
		'{primary} birincil türü, ERC-4337 kullanıcı işlemleri için bilinen bir imza biçimi (EntryPoint v0.8+ ya da Safe 4337 modülü); bu yüzden kullanıcı işleminin ne yapacağına göre sınıflandırıldı. Bu yalnızca türün adına ve alanlarına dayanır.',
	DeploysAccountYes: 'evet (initCode / factory ayarlı)',
	DeploysAccountEip7702:
		'hayır: initCode, EIP-7702 işaretçisi (EntryPoint v0.8+); bu yüzden gönderen bir EIP-7702 hesabı',
	DeploysAccountNo: 'hayır',
	FactoryChoosesAccount:
		'EntryPoint, factory sözleşmesini çağırır ve onun tam olarak burada adı geçen gönderen hesabı oluşturmasını şart koşar; bunu yapıp yapmadığını factory sözleşmesinin kodu belirler ve aşağıdaki simülasyon bu kodu çalıştırır.',
	EntryPointCanonical:
		'Adres, standart EntryPoint sözleşmelerinden birinin adresiyle eşleşiyor. Bu zincirde bu adresteki sözleşmenin o sözleşme olduğu doğrulanmadı.',
	EntryPointUnrecognized:
		'{address} adresi standart EntryPoint sözleşmelerinden (v0.6–v0.9) biri değil. Kullanıcı işlemi, burada tanımlanmamış bir kodla doğrulanır.',
	EntryPointNotStated: 'İstek EntryPoint sözleşmesini belirtmiyor, bu yüzden sürümü bilinmiyor.',
	AccountCallInterpretedByCode:
		'callData’yı akıllı hesabın kodu yorumlar ve bu kod hesap uygulamasına göre değişir; aşağıda yalnızca ERC-7730 kaydı o hesabı tanımlıyorsa gösterilir.',
	BadChecksum:
		'{n|one:{addresses} adresi|other:{addresses} adresleri}, EIP-55 sağlama toplamına uymayan karışık büyük-küçük harflerle yazılmış: bir yazım hatası ya da elle yapılan bir düzenleme buna yol açabilir. Adres onaltılık rakamlarıyla okunur; kastedilen adres olup olmadığı bilinmiyor.',
	DuplicateKeys:
		'{n|one:{keys} anahtarı|other:{keys} anahtarları}, yapılandırılmış verinin JSON metnindeki bir nesnede iki kez geçiyor. Ayrıştırıcılar ikisinden birini tutar (çoğu, burada olduğu gibi, sonuncusunu); bu yüzden bir sayfanın gösterdiğiyle bir cüzdanın imzaladığı farklı olabilir.',
	HiddenCharacters:
		'Metninde şunlar var: {points}. Bunlar görünmeyen ya da metnin gösterim yönünü tersine çeviren karakterler; bu yüzden ekranın gösterdiği, imzalanandan farklı olabilir.',
	NoteParamsSwapped:
		'İmzalayan adres ve veri, yöntemin spesifikasyonuna göre yer değiştirmiş. Spesifikasyon onları ters sırada verse de cüzdanlar bu sırayı kabul eder.',
	NoteNoDomainSeparator:
		'eth_signTypedData v1, imzayı hiçbir uygulamaya, sözleşmeye ya da zincire bağlamaz: bu alanları kabul eden her şey bu imzayı da kabul eder.',
	NoteDomainWithoutChainId:
		'İmza tek bir zincire bağlı değil; başka zincirlerde yeniden kullanılabilir.',
	NoteLooksLikeHash:
		'İmzalanacak 32 bayt okunabilir değil. Bir hash ise, bir işlemin hash’i de dahil olmak üzere herhangi bir şeyin hash’i olabilir.',
	NoteBlindSigning:
		'eth_sign, isteğin anlamını gösteremediği 32 baytın imzalanmasını ister. JSON-RPC spesifikasyonu ve geth, imzalamadan önce başına "\\x19Ethereum Signed Message:\\n32" ekler; bazı cüzdanlar baytları olduğu gibi imzalar ve böyle imzalanan ham bir hash, bir işlemin hash’i olabilir. Bu cüzdanın ikisinden hangisini yaptığı da baytların neye yetki verdiği de istekten belirlenemedi.',
	NoteDelegatesAccount:
		'İşlem EIP-7702 yetkilendirmeleri taşıyor: protokolün uyguladığı her yetkilendirme, imzalayanının hesap kodunu listelenen sözleşmeye ayarlar ve bu sözleşme o hesaptaki her şeyi kontrol eder. Her birinin uygulanıp uygulanmayacağı yanında belirtilir.',
	AuthorizationNWouldBeSkipped:
		'Protokol {n}. yetkilendirmeyi atlar: {why}. Bundan bir yetki devri doğmaz.',
	AuthorizationWouldBeSkipped:
		'Protokol bu yetkilendirmeyi atlar: {why}. Bundan bir yetki devri doğmaz.',
	AuthorizationNUndetermined: 'Yetkilendirme {n}: {why}.',
	AuthorizationUndetermined: '{why}.',
	TupleParityNot01: 'y paritesi {parity}; 0 ya da 1 değil',
	TupleHighS: 's değeri eğri mertebesinin üst yarısında; EIP-7702 bunu reddeder (EIP-2)',
	TupleRsOutOfRange:
		'r ya da s değerlerinden biri geçerli aralıkta değil: sıfır, ya da eğri mertebesine eşit veya ondan büyük',
	TupleParityInvalid: 'y paritesi 0 ya da 1 değil',
	TupleNoKey: 'imzasından hiçbir anahtar çıkmıyor',
	TupleIncomplete: 'imzası eksik (r, s ve yParity değerlerinin hepsi gerekir)',
	TupleRsTooLong: 'r ya da s 32 bayta sığmıyor',
	TupleAddressInvalid: 'adresi geçerli bir adres değil',
	TupleNoNonce:
		'istek, imzanın kapsadığı nonce değerini belirtmiyor: imzalayanın kim olduğu çıkarılamaz',
	TupleNonceTooLarge: 'nonce değeri 64 bite sığmıyor',
	TupleNonceMax: 'nonce değeri 2^64 − 1; EIP-7702 bunu reddeder',
	TupleNoChainId:
		'istek, imzanın kapsadığı chainId değerini belirtmiyor: imzalayanın kim olduğu çıkarılamaz',
	TupleOtherChain: '{signed} kimlikli zincir için imzalanmış; işlem ise {tx} kimlikli zincir için',
	TupleChainUnnamed: '{signed} kimlikli zincir için imzalanmış; işlem ise bir zincir belirtmiyor',
	AuthorizationDelegateOnEvery: 'her zincirde (zincir kimliği 0) {address} adresine yetki devri',
	AuthorizationDelegateOnChain: '{id} kimlikli zincirde {address} adresine yetki devri',
	AuthorizationDelegateOnUnstated: 'belirtilmemiş bir zincirde {address} adresine yetki devri',
	AuthorizationClearOnEvery:
		'hesabın yetki devrinin kaldırılması (sıfır adresi), her zincirde (zincir kimliği 0)',
	AuthorizationClearOnChain:
		'hesabın yetki devrinin kaldırılması (sıfır adresi), {id} kimlikli zincirde',
	AuthorizationClearOnUnstated:
		'hesabın yetki devrinin kaldırılması (sıfır adresi), belirtilmemiş bir zincirde',
	TupleNonceNotCurrent:
		'{signed} nonce değeri için imzalanmış; hesabın {block} numaralı bloktaki nonce değeri ise {current}: {sender|true:bu işlemi hesabın kendisi gönderiyor, bu yüzden tuple {need} taşımalı|false:tuple {need} taşımalı}',
	SiweAccountNotSigner:
		'Mesaj giriş yapan hesap olarak {account} adresini belirtiyor, istek ise {signer} adresinden imza istiyor: imza {signer} adresine ait olur, başka bir hesabı belirten bir mesajın üzerine.',
	NoCodeSoNoGrant:
		'{block} numaralı blokta çağrılan adreste kod yok; bu yüzden çağrı orada hiçbir şey çalıştırmaz, hiçbir izin vermez ve hiçbir şey taşımaz. Verisinin belirttiği fonksiyona göre okunursa şöyle olurdu: {reading}'
} satisfies Partial<Record<MsgKey, Template>>;
