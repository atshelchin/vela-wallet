/**
 * Çekirdek mesajları, simulation: her id'nin Türkçe şablonu. `TR` (`../tr.ts`) içine yayılır;
 * oradaki `satisfies Templates` her id'nin yazılmış olmasını sağlar. Bu dosya yalnızca Türkçe
 * yazarındır (docs/locales.md).
 *
 * Ek kuralı: bir slottan sonra hiçbir ek gelmez. Hâl eki bir Türkçe baş isme eklenir
 * ("{block} numaralı blok", "{tx} işlemi", "{spender} adresi", "{token} için"), ya da değer
 * bir etiketin ya da okun ardından durur ("bitiş: {until}", "{from} → {to}"). Sıra sayısı
 * noktayla yazılır ("{n}. çağrı"); `nth` slotu sayıyı noktasıyla getirir ("168.").
 * Başka bir mesajın içine giren nedenler (`why`, `reason`) yüklemle biten tam yan cümlelerdir.
 * revert: "başarısız oluyor (revert)", hiçbir zaman "geri alma".
 */
import type { MsgKey, Template } from '../types.ts';

export const TR_SIMULATION = {
	RunOutcomeReverts: 'başarısız oluyor (revert): {reason}',
	RunOutcomeHalts: 'tüm gazını harcayarak duruyor ({reason})',
	RunOutcomeRefused: 'çalışmadan önce reddediliyor: {reason}',
	RunOutcomeApproximated: '{outcome} (yaklaşık çalıştırmada)',
	ThroughEntryPointSucceeds:
		'handleOps bunu çalıştırıyor: doğrulama geçiyor (hesabın ve varsa paymaster doğrulaması, işlemin kendi imzalarıyla) ve hesabın çağrısı başarılı oluyor',
	ThroughEntryPointReverts:
		'handleOps bunu çalıştırıyor: doğrulama geçiyor, ama hesabın çağrısı başarısız oluyor (revert)',
	ThroughEntryPointRevertsBecause:
		'handleOps bunu çalıştırıyor: doğrulama geçiyor, ama hesabın çağrısı başarısız oluyor (revert): {reason}',
	OperationCallFails:
		'EntryPoint işlemi doğruluyor; bu yüzden işlem bloğa eklenir ve ücretlerini öder, ama hesabın çağrısı başarısız oluyor (revert): çağrının etkileri ortadan kalkar.',
	OperationCallFailsBecause:
		'EntryPoint işlemi doğruluyor; bu yüzden işlem bloğa eklenir ve ücretlerini öder, ama hesabın çağrısı başarısız oluyor (revert; {reason}): çağrının etkileri ortadan kalkar.',
	ValidationFailsHere:
		'burada geçmiyor: {why}. Aşağıdaki hesap çağrısı doğrulama olmadan, yaklaşık olarak çalıştırılıyor (bir doğrulama, normalde bundler’ın sağladığı paymaster, fon ya da aggregator gibi şeyler burada olmadığı için başarısız olabilir)',
	CallArgs: '{signature}: {args}',
	ArgIs: '{name} = {value}',
	ArgArrayItems: '{n|=0:boş|one:{n} öğe|other:{n} öğe}',
	SimBlockUnread: '{block} numaralı blok okunamadı: {why}',
	SimLatestBlockUnread: 'son blok okunamadı: {why}',
	SimTheBlockUnread: 'blok okunamadı: {why}',
	SimParentBlockUnread: 'üst blok (parent) okunamadı: {why}',
	SimNotRun: 'çalıştırılmadı',
	SimTooManyRounds:
		'simülasyon {n} tur okumadan sonra hâlâ daha fazla durum verisine ihtiyaç duyuyordu, bu yüzden eksik kaldı; çağrılar, burada simüle edilemeyecek kadar çok duruma erişiyor',
	SimTooManyReads:
		'simülasyon {n} durum okumasından fazlasına ihtiyaç duyuyor, bu yüzden eksik; çağrılar burada simüle edilemeyecek kadar büyük',
	RpcAnsweredNotJson: '{method} çağrısı JSON olmayan bir yanıt döndürdü',
	RpcAnsweredNull: '{method} çağrısı null döndürdü: düğümde bu veri yok',
	FieldNotHexQuantity: '{what} onaltılık (hex) bir sayı değil',
	FieldTooLarge: '{what} çok büyük',
	FieldNotNBytes: '{what} {n} bayt değil',
	SimCodeNotHex: 'kod onaltılık (hex) değil',
	SimStorageWordTooLong: 'bir depolama değeri (word) 32 bayttan uzun',
	SimBlockHashOutOfRange:
		'{block} numaralı blok, BLOCKHASH işlem kodunun okuyabildiği son 256 bloğun dışında',
	SimAncestorNotChained: 'önceki bir blok, sabitlenen bloğa zincirlenmiyor',
	TraceNotAddress: 'yürütme izindeki {key} bir adres değil',
	TraceNotHex: 'yürütme izindeki {v} onaltılık (hex) değil',
	TraceLongerThanWord: 'yürütme izindeki {v} bir word (32 bayt) değerinden uzun',
	TraceNonceNotCount: 'yürütme izindeki bir nonce değeri sayı değil',
	TraceCodeNotHex: 'yürütme izindeki kod onaltılık (hex) değil',
	TraceStorageNotString: 'yürütme izindeki bir depolama değeri metin (string) değil',
	TraceTxIndex: 'sıra numarası {k} olan işlem',
	TraceTxIndexHash: 'sıra numarası {k} olan işlem ({hash})',
	TraceTxNotTraced: 'düğüm {tx} için yürütme izi çıkaramadı: {err}',
	TraceNotPrestateDiff: '{tx} için yürütme izi bir prestate diff değil',
	TraceInconsistentAccount:
		'yürütme izi tutarlı değil: {tx}, {key} hesabını önceki işlemlerin bıraktığından farklı bir durumdan başlatıyor',
	TraceInconsistentSlot:
		'yürütme izi tutarlı değil: {tx}, {key} adresinin {slot} slotunu önceki işlemlerin bıraktığından farklı bir değerden başlatıyor',
	TraceNodeDidNotTrace: 'düğüm bloğun yürütme izini çıkarmadı ({why})',
	TraceNotList: 'bloğun yürütme izi bir liste değil',
	TraceIndexTooLarge: 'sıra numarası çok büyük',
	TraceTooShort: 'bloğun yürütme izinde {n} işlem var; {index} sıra numarasında bir işlem yok',
	TraceOtherTxAtIndex:
		'bloğun yürütme izinde {index} sıra numarasında bu işlem değil, {hash} işlemi var',
	PosTxOnOtherChain:
		'{hash} işlemi zincir kimliği {asked} olan ağda değil, zincir kimliği {chain} olan ağda',
	PosTxUnread: '{hash} işlemi, zincir kimliği {chain} olan ağda okunamadı: {why}',
	PosTxBlockHashNot32: 'işlemin blok hash’i 32 bayt değil',
	PosTxNotInBlockYet: '{hash} işlemi henüz bloğa eklenmedi',
	PosTxBlockUnread: 'işlemin bloğu okunamadı: {why}',
	PosTxBlockNotRead: 'işlemin bloğu, okunan blok değil',
	PosTxBlockNumberMismatch: 'işlemin blok numarası, bloğunun numarasıyla uyuşmuyor',
	PositionJustBefore:
		'{tx} işleminden hemen önce, yani {block} numaralı bloğun {nth} işleminden (sıra numarası {index}) önce: {parent} numaralı bloktan sonraki durum, bloğun önceki işlemleri uygulanmış olarak',
	PositionJustBeforeOnChain:
		'{tx} işleminden hemen önce, yani zincir kimliği {chain} olan ağda {block} numaralı bloğun {nth} işleminden (sıra numarası {index}) önce: {parent} numaralı bloktan sonraki durum, bloğun önceki işlemleri uygulanmış olarak',
	PositionBlockStart:
		'{parent} numaralı bloktan sonraki durum; {tx} işleminden hemen önceki durum değil ({block} numaralı bloğun {nth} işlemi, sıra numarası {index}): o blokta kendisinden önceki {index} işlem uygulanmadan',
	PositionBlockStartOnChain:
		'zincir kimliği {chain} olan ağda {parent} numaralı bloktan sonraki durum; {tx} işleminden hemen önceki durum değil ({block} numaralı bloğun {nth} işlemi, sıra numarası {index}): o blokta kendisinden önceki {index} işlem uygulanmadan',
	StateReadAtPosition:
		'{heading}; {block} numaralı bloğun durumu (hash {hash}), {rpc} tarafından döndürüldüğü şekliyle (kanıtlanmadı); her okuma bu hash’e bağlı',
	StateReadAtBlock:
		'{block} numaralı blok (hash {hash}), {rpc} tarafından döndürüldüğü şekliyle (kanıtlanmadı); her okuma bu hash’e bağlı',
	EarlierApplied:
		'kendisinden önceki {n} işlemin yaptığı değişiklikler ({accounts} hesap, {slots} depolama slotu) bu duruma eklendi; değişiklikler, düğümün {block} numaralı blok için çıkardığı yürütme izinden alındı (debug_traceBlockByHash, prestateTracer); her işlemin başlangıç durumu, öncekilerin bıraktığı durumla karşılaştırıldı; bu işlemler burada çalıştırılmadı',
	RoundsPlain: '{n} tur okumadan sonra ({reads} durum öğesi)',
	RoundsListed:
		'{n} tur okumadan sonra ({reads} durum öğesi; bunların {listed} tanesi, çağrılar için hazırlanan bir erişim listesinde (access list) adları geçtiği için önce okundu; bu listeyi hazırlamak için çağrılar yalnızca şuraya gönderildi: {by}; herkese açık bir RPC’ye hiç gönderilmedi)',
	RoundsHinted:
		'{n} tur okumadan sonra ({reads} durum öğesi; bunların {hinted} tanesi istekte adları geçtiği için önceden okundu)',
	RoundsListedHinted:
		'{n} tur okumadan sonra ({reads} durum öğesi; bunların {listed} tanesi, çağrılar için hazırlanan bir erişim listesinde (access list) adları geçtiği için önce okundu; bu listeyi hazırlamak için çağrılar yalnızca şuraya gönderildi: {by}; herkese açık bir RPC’ye hiç gönderilmedi; {hinted} tanesi de istekte adları geçtiği için önceden okundu)',
	YourRpcOrElumes: 'RPC’niz ya da Elume RPC hizmeti',
	RunInBlock:
		'{run} numaralı blok, {state} numaralı bloktan sonraki durum üzerinde ({time}), {rounds}',
	RunInBlockHeader:
		'{run} numaralı blok, kendi başlığıyla (zaman, gaz limiti, ücret alıcısı); durum: {state}; {rounds}',
	TimeSameSecond: 'zamanı, o bloğun zamanıyla aynı saniye varsayıldı',
	TimeSecondsAfter: 'zamanı, o bloktan {n} saniye sonrası varsayıldı',
	StateEarlierApplied: 'bloğun önceki işlemleri uygulanmış durum',
	StateEarlierNotApplied:
		'{block} numaralı bloktan sonraki durum, bloğun önceki işlemleri uygulanmadan',
	AnRpc: 'bir RPC',
	ChainNotRead: '{reason^}. Kısmi bir yanıt yerine hiçbir şey gösterilmiyor.',
	InconclusiveNoEffects:
		'{reason^}. Ne başarı ne de başarısızlık gösterilebiliyor; bu yüzden hiçbir etki gösterilmiyor.',
	InconclusiveUserOpCallFails:
		'hesabın çağrısı bu yaklaşık çalıştırmada başarısız oluyor, ama doğrulaması (validateUserOp) çalıştırılmadı ve bir hesap, doğrulamasının ayarladığı duruma bağlı olabilir: örneklenen ana ağ işlemlerinde bu tür hesaplar burada başarısız oldu, oysa gerçek işlemleri başarılı olmuştu',
	InconclusiveFactoryCallFails:
		'fabrika sözleşmesinin (factory) çağrısı bu yaklaşık çalıştırmada başarısız oluyor (gerçek bir EntryPoint işlemi reddederdi, AA13), ama çağrı işlemin doğrulama gaz limiti olmadan ve herhangi bir doğrulamadan önce çalıştı; bu yüzden bu, işlemin başarısız olduğunu göstermez',
	FactoryReturnedNoAddress:
		'fabrika sözleşmesi hiçbir adres döndürmedi; EntryPoint ise gönderen olarak {sender} adresini bekliyor (fabrika zincirde de aynı davranırsa zincirde AA13 ya da AA14)',
	FactoryReturnedOther:
		'fabrika sözleşmesi gönderen {sender} adresini değil, {returned} değerini döndürdü: fabrika zincirde de aynı davranırsa gerçek bir EntryPoint bunu reddeder (AA14)',
	FactoryCreatedNone:
		'fabrika sözleşmesi bu çalıştırmada gönderen {sender} adresinde bir hesap oluşturmadı: hesap zaten var olabilir (o zaman gerçek bir EntryPoint işlemi reddeder, AA10) ya da fabrika onu başka bir yolla oluşturuyor olabilir',
	FactoryCreatedNoCode:
		'fabrika sözleşmesi gönderen {sender} adresini kodsuz oluşturdu: gerçek bir EntryPoint bunu reddeder (AA15)',
	NonceNotCurrent:
		'isteğin nonce değeri {n}, gönderenin güncel nonce değeri değil (RPC’nin bildirdiğine göre): işlem ya gönderenin önceki işlemlerinden sonra çalışabilir ya da nonce {n} zaten kullanıldıysa hiç çalışamaz; bu yüzden işlem, zincirde karşılaşacağı durum üzerinde çalıştırılmadı',
	AtSenderCurrentNonce: '{address} (gönderenin güncel nonce değerinde)',
	CallDoesNotSucceed: '{n}. çağrı başarılı olmuyor (olgulara bakın).',
	RequestDoesNotSucceed: 'İstek başarılı olmuyor (olgulara bakın).',
	BatchAtomicRevertsWhole:
		'toplu çağrı atomik, bu yüzden bütün olarak başarısız oluyor (revert): çağrılarının hiçbiri yürürlüğe girmiyor',
	BatchTakenAsAtomic:
		'atomik kabul edildi, bu yüzden hiçbir şey yürürlüğe girmiş gibi gösterilmiyor (istek bunu belirtmiyor)',
	BatchAtomicityNotStatedRun:
		'İstek, toplu çağrının atomik olması gerekip gerekmediğini belirtmiyor. Atomik olmadan çalıştırılırsa başarısız olandan önceki çağrılar yürürlüğe girer, sonrakiler de yine gönderilebilir.',
	BatchNotAtomicCallsAfter:
		'Toplu çağrı atomik değil: {n}. çağrıdan önceki çağrılar yürürlüğe girer (gösteriliyor); sonrakilerin gönderilip gönderilmeyeceği cüzdana bağlı ve bunlar simüle edilmedi.',
	SafeExecutionRevertsWhole:
		'safeTxGas ve gasPrice 0 olduğu için Safe’in yürütmesi bütün olarak başarısız oluyor (revert; Safe 1.3.0 ve 1.4.1 kuralı: GS013; daha eski Safe sürümleri farklı olabilir): hiçbir şey olmaz ve nonce değeri kullanılmadan kalır',
	SafeMarksFailed:
		'Safe işlemi başarısız olarak işaretliyor (ExecutionFailure): çağrının etkileri ortadan kalkar, ama nonce değeri kullanılmış olur ve varsa gaz iadesi yine ödenir',
	SimulationCannotPromise:
		'İstek bloğa eklenmeden önce zincir değişebilir (bakiyeler, fiyatlar, harcama izinleri, önce gelen başka işlemler); bu yüzden yukarıdaki her sayı, çalıştırıldığı durum için tam doğru olsa bile sonuç farklı olabilir.',
	EventsAreTokensOwn:
		'Token olayları, token sözleşmelerinin yaymayı seçtiği olaylardır; balanceOf, symbol() ve decimals() da onların kendi kodudur: bir sözleşme her olayı yayabilir, her yanıtı verebilir. Yerel coin değişiklikleri ise doğrudan simüle edilen durumdan gelir.',
	BalancesUnchanged:
		'{account} için değişiklik yok: bu çalıştırmada ne yerel coin bakiyesi ne de okunan herhangi bir token bakiyesi (çalıştırmadaki bir olayın adını verdiği her token) değişiyor',
	EventsDifferByRounding:
		'{token}: olaylar {holder} adresi için {reported} bildiriyor, balanceOf değeri ise {read} değişiyor (fark {diff}, yani {units} ham birim): bakiyeleri pay (share) olarak tutan bir tokenın yuvarlaması.',
	EventsDisagreeWithBalance:
		'{token}: olaylar {holder} adresi için {reported} bildiriyor, balanceOf değeri ise {read} değişiyor. Transferde ücret kesen ve rebase yapan tokenlar böyle davranır; yaydığı olaylara uymayan bir sözleşme de böyle davranır. Gözlenen değişikliklerde balanceOf değeri kullanılıyor.',
	BalanceOfUnanswered:
		'{token} için balanceOf, {holder} adresi için tek bir word değeri döndürmüyor; bu yüzden tokenın olayları bakiye durumuyla karşılaştırılamıyor ve bu token için yalnızca olaylar gösteriliyor.',
	KnownByAllowanceRead: 'çağrılardan sonra okunan allowance()',
	KnownByApprovalEventOnly: 'yalnızca Approval olayı: allowance() yanıt vermedi',
	KnownByOperatorRead: 'çağrılardan sonra okunan isApprovedForAll()',
	KnownByOperatorEventOnly: 'yalnızca ApprovalForAll olayı',
	KnownByPermit2Read: 'çağrılardan sonra okunan Permit2 allowance()',
	KnownByPermit2EventOnly: 'yalnızca Permit2 olayı: Permit2 allowance() yanıt vermedi',
	MayTransferNft:
		'{approved} adresi, {token} sözleşmesinin #{id} numaralı tokenını aktarabilir (Approval olayı).',
	MoveAmount: '{amount}',
	MoveUnlimitedUint256: 'sınırsız (en büyük uint256)',
	MoveUnlimitedUint160: 'sınırsız (en büyük uint160)',
	MoveUnlimitedInEffect: '{amount}: fiilen sınırsız (2^128 ham birim ya da daha fazla)',
	MoveNftToken: 'token #{id}',
	MoveMultiOf: '{n} adet #{id}',
	MovePermit2Until: '{amount}{until|TimeNeverLargest:; bitiş: {until}|other:, bitiş: {until}}',
	MoveAllGranted: 'tüm tokenlar: izin verildi',
	MoveAllRevoked: 'tüm tokenlar: izin geri alındı',
	MoveAssetSymbol: '{symbol}',
	MoveAssetTokensOf: '{token} sözleşmesinin tokenları',
	MoveAssetNftOf: '{token} koleksiyonundaki NFT',
	RowObserved: '{account} {change} {token}',
	RowObservedNative: '{account} {change}',
	RowStorage: '{before} → {after}',
	RowControlEvent: '{emitter} adresinin yaydığı {event} olayı',
	RowControlEventBefore: '{emitter} adresinin yaydığı {event} olayı; önce: {before}',
	RowControlEventAfter: '{emitter} adresinin yaydığı {event} olayı; sonra: {after}',
	RowControlEventBeforeAfter:
		'{emitter} adresinin yaydığı {event} olayı; önce: {before}, sonra: {after}',
	RowMovement: '{asset} {from} → {to} {amount}',
	StateOfBlockReturned: '{rpc} tarafından döndürülen, {block} numaralı bloğun durumu ({hash})',
	StateOfBlockAsReturned: '{rpc} tarafından döndürülen {block} numaralı blok durumu ({hash})',
	StateJustBeforeFirst:
		'{block} numaralı bloğun ilk işlemi olan {tx} işleminden hemen önceki durum: {base}',
	StateJustBeforeApplied:
		'{block} numaralı blokta {tx} işleminden hemen önceki durum: {base}; buna, kendisinden önceki {n} işlemin değiştirdikleri eklendi (düğümün blok için çıkardığı yürütme izinden)',
	StateAtBlockStart:
		'{block} numaralı bloğun başındaki durum, {tx} işleminden hemen önceki durum değil: {base}; kendisinden önceki {n} işlem uygulanmadan',
	SafeHashDiffers:
		'Safe bu işlem için {computed} değerini hesaplıyor; imzalanan değer ise {signed}. Bu değer üzerine atılan bir imza, bu Safe’te bu işlemi yetkilendirmez (domain, zincir ya da sürüm farklı).',
	SafeNonceUsed:
		'Safe’in nonce değeri {nonce}; bu işlemin nonce değeri ({tx_nonce}) zaten kullanıldı, bu yüzden işlem hiçbir zaman yürütülemez.',
	SafeTooFewOwners: 'Safe {threshold} onay gerektiriyor, ama {owners} sahibi var.',
	OwnersThreshold: '{owners} sahibin {threshold} tanesinin onaylaması gerekir: {list}',
	OwnersThresholdVersion:
		'{owners} sahibin {threshold} tanesinin onaylaması gerekir (Safe {version}): {list}',
	ExecutorIsOwner:
		'{executor} (imzalayan), işlemi yürüten taraf olarak varsayılıyor; Safe sahiplerinden biri olduğu için işlemi göndermesi kendi onayı sayılır',
	ExecutorNotOwner:
		'{executor} (imzalayan), işlemi yürüten taraf olarak varsayılıyor; bu Safe’in sahiplerinden biri değil',
	SignerNotAnOwner:
		'{executor} adresi Safe sahipleri arasında değil; bu yüzden ondan gelen bir imza eşiğe sayılmaz. Aşağıdaki çalıştırma bunun yerine {n} sahibin onay verdiğini varsayıyor.',
	NoOtherApprovalNeeded:
		'başka bir onay gerekmiyor: gerekli onay sayısı (eşik) 1 ve imzalayan bir sahip',
	ApprovalsAssumed:
		'Bu çalıştırma, şu sahiplerin tam olarak bu işlemi (hash’ini, yani imzalanan özeti) onayladığını varsayıyor: {owners}. Bunun için onaylar Safe’in approvedHashes kaydına yazıldı; Safe’le ilgili başka hiçbir şey değiştirilmedi (bir onayı kullanırken silen bir Safe burada da siler; bu kayıtlar değişiklik olarak gösterilmiyor). Yeterli onay olmadan Safe işlemi hiç yürütmez. Hangi sahiplerin onay verdiği, bir guard onların kim olduğunu kontrol etmedikçe işlemin ne yaptığını değiştirmez.',
	SafeNonceNext: '{nonce}, Safe’in sıradaki değeri: işlem şimdi yürütülebilir',
	EarlierSafeTxsAssumed:
		'Safe’in nonce değeri {nonce}; bu işleminki {n} ileride, bu yüzden kendisinden önce sıraya alınmış {n} işlemin önce yürütülmesi gerekir. Bu çalıştırma, Safe’in nonce değerini bu işleminkine ayarlar ve başka hiçbir şey varsaymaz: o işlemlerin değiştirdikleri simüle edilmedi.',
	GuardNoneByVersion: 'yok: bu Safe sürümünde guard yok',
	GuardRuns: '{guard}: çağrıdan önceki ve sonraki kontrolleri bu simülasyonda çalışır',
	GuardNoneSet: 'ayarlı bir guard yok',
	GuardNotRead:
		'okunmadı (getStorageAt yanıt vermedi); varsa bir guard bu simülasyonda yine çalışır',
	SafeExecutesCallFails:
		'Safe işlemi başarısız olarak işaretliyor (ExecutionFailure): çağrının etkileri ortadan kalkar, ama nonce değeri kullanılmış olur ve varsa gaz iadesi yine ödenir (aşağıda gösteriliyor).',
	SafeRevertMeaning: '{revert}: {meaning}',
	SafeRevertNotOwnError:
		'{revert} (Safe’in kendi hatalarından biri değil: işlemi Safe’in guard sözleşmesi ya da çağrının kendisi reddetmiş olabilir)',
	SafeWouldNotExecute:
		'execTransaction başarısız oluyor (revert): {why}. Hiçbir şey olmaz ve nonce değeri kullanılmadan kalır; hiçbir etki gösterilmiyor.',
	SafeExecutionFailsHere:
		'execTransaction burada çalıştırıldığı hâliyle başarısız oluyor (revert): {why}. Burada işlem imzalayan tarafından, yanında ETH gönderilmeden (execTransaction payable’dır; yürütenin gönderdiği ETH çağrı için Safe’e ait olur) ve bu durum üzerinde yürütüldü. Başka bir yürüten, yanında gönderilen ETH, daha fazla gaz ya da daha sonraki bir durum işlemi başarılı kılabilir; hiçbir şey olmuş gibi gösterilmiyor.',
	SafeRefusedNothingSimulated: '{why} Hiçbir şey simüle edilmedi ve hiçbir etki gösterilmiyor.',
	NothingSimulated: ' Hiçbir şey simüle edilmedi ve hiçbir etki gösterilmiyor.',
	RevocationAssumed:
		'İstekte imzalı bir yetkilendirme yok; bu yüzden çalıştırma, gönderenin bunu bu zincir için hesabın sıradaki nonce değeriyle imzaladığını varsayıyor: sıfır adresine verilen bir yetkilendirme hesabın yetki devrini temizler ve hesap bundan sonra hiçbir kod çalıştırmaz. Yanlış bir nonce ya da zincir, yetki devrini olduğu gibi bırakır.',
	SafeRefundAtZeroGasPrice:
		'Bu işlem bir gaz fiyatı belirliyor; bu yüzden Safe bir gaz iadesi öder ve bunun için gereken kod burada da çalışıyor. Ama bu simülasyonda GASPRICE 0 okunuyor: ETH olarak yapılan bir iade (imzalanan gaz fiyatı ile işlemin gaz fiyatından düşük olanıyla ödenir) burada hiçbir şey ödemez ve olduğundan düşük gösterilir; bir gaz tokenıyla yapılan iade ise zincirdeki gibi ödenir.',
	DelegatecallEmulated:
		'Hedefin kodu, yalnızca bu tek çağrı için Safe’in kendi kodunun yerine konuyor ve Safe çağrılıyor; böylece kod Safe olarak (Safe’in adresi, depolaması ve bakiyesiyle) çalışıyor. Gerçek yürütmeden farkları: kodun gördüğü çağıran, işlemi yürüten taraf olarak varsayılan imzalayandır; çağrının içinden okunan Safe kodu (Safe’in kendi adresi için EXTCODESIZE, EXTCODECOPY değerleri) burada hedefin kodu, zincirde ise Safe proxy sözleşmesinin kodudur; Safe’in çağrıdan önce ve sonra yaptığı kontroller, guard sözleşmesi ve gaz iadesi çalıştırılmıyor.',
	SafeRefundNotSimulated:
		'Bu işlem bir gaz fiyatı belirliyor; bu yüzden yürütülmesi Safe’in bir gaz iadesi ödemesine de yol açar (en düşük tutarı ve alıcısı yukarıdaki imza bölümünde); bu ödeme burada gösterilen değişiklikler arasında değil.',
	AccountDeploymentApproximated:
		'{caller} adresi fabrika sözleşmesini verisiyle çağırıyor; bu adresin EntryPoint’in SenderCreator sözleşmesi olduğu kabul ediliyor (ilk sözleşmesi; standart EntryPoint’ler için Ethereum ana ağında kontrol edildi, diğer zincirlerde değil), bu yüzden tx.origin bu sözleşmedir ve hiçbir doğrulama gaz limiti uygulanmaz. EntryPoint’in kendi kontrolleri sonuca uygulanıyor (gönderenin henüz var olmaması, fabrikanın onu oluşturup adresini döndürmesi gerekir); bunlardan birini ihlal eden bir çalıştırma başarısızlık değil, sonuçsuz sayılır.',
	AccountDeploymentApproximatedUnnamed:
		'Fabrika sözleşmesi verisiyle bir sözleşme tarafından çağrılıyor; bu sözleşmenin EntryPoint’in SenderCreator sözleşmesi olduğu kabul ediliyor (ilk sözleşmesi; standart EntryPoint’ler için Ethereum ana ağında kontrol edildi, diğer zincirlerde değil), bu yüzden tx.origin bu sözleşmedir ve hiçbir doğrulama gaz limiti uygulanmaz. EntryPoint’in kendi kontrolleri sonuca uygulanıyor (gönderenin henüz var olmaması, fabrikanın onu oluşturup adresini döndürmesi gerekir); bunlardan birini ihlal eden bir çalıştırma başarısızlık değil, sonuçsuz sayılır.',
	ExecuteUserOpCalled:
		'callData executeUserOp ile başlıyor; bu yüzden hesap, işlemin tamamı ve burada EntryPoint’in yaptığı gibi hesaplanan hash’iyle çağrılıyor; imza alanı istekteki değerdir (henüz imzalanacak bir işlem için boş).',
	ValidationNotRun:
		'Hesabın validateUserOp fonksiyonu (imza, nonce) ve EntryPoint’e ön ödemesi çalıştırılmıyor, herhangi bir paymaster da çalıştırılmıyor: ön ödeme, gösterilmeyen bir bakiye değişikliğidir; doğrulamada başarısız olan bir işlem ise hiç yürütülmez.',
	BalancesTruncated:
		'Bakiyesi değişen token sahibi sayısı, bir simülasyonun yapabildiği {n} balanceOf okumasını aşıyor; geri kalanlar yalnızca olaylarıyla gösteriliyor.',
	AddressPublishedOf: '{address} ({name} için yayımlanmış adres)',
	OwnersAdded: 'eklenenler: {owners}',
	OwnersRemoved: 'çıkarılanlar: {owners}',
	OwnersCountChanges: 'sahip sayısı: {from} → {to}',
	ThresholdChanges: 'gerekli sahip onayı sayısı: {from} → {to}',
	ModulesEnabled:
		'etkinleştirilenler: {modules}; bir modül, sahiplerin onayı olmadan Safe adına herhangi bir işlem yürütebilir',
	ModulesDisabled: 'devre dışı bırakılanlar: {modules}',
	ModulesDuringRun:
		'etkinleştirilip işlem bitmeden yeniden devre dışı bırakılanlar: {modules} (Safe’in EnabledModule ve DisabledModule olayları): bu işlem çalışırken {n|one:bu modül|other:bu modüller} sahiplerin onayı olmadan Safe adına işlem yapabilir; sonrasında yapamaz',
	GuardChanges:
		'{from} → {to}: guard, sahiplerin yürüttüğü her işlemi çalışmadan önce ve sonra kontrol eder ve reddedebilir',
	FallbackHandlerChanges:
		'{from} → {to}: Safe’in kendisinin uygulamadığı çağrıları yanıtlayan sözleşme (EIP-1271 imza kontrolleri de bunlar arasında)',
	SingletonAtPublished: '{address} ({name}, yayımlanmış adresinde)',
	SafeImplementationToSingleton:
		'{from} → {to}: kodu, hash’ine göre {name} kodu. Bundan sonra Safe, Safe kodunun bu sürümünü çalıştırır; sahipleri, eşiği ve modülleri depolamasında kayıtlı olduğu gibi kalır.',
	SafeImplementationChanges:
		'Bir Safe proxy sözleşmesinin uygulama adresini tuttuğu slot 0 değişiyor: {from} → {to}. Bundan sonra Safe o adresin kodunu çalıştırır; Safe’i kimin kontrol ettiğine ve neler tuttuğuna da bu kod karar verir. {what}',
	NewCodeNotSingleton:
		'Kodu {name} kodu ve bu bir Safe singleton sözleşmesi değil: Safe artık bir Safe olarak çalışmaz.',
	NewCodeNone:
		'O adreste kod yok: Safe bundan sonra hiçbir şey çalıştırmaz ve ona yapılan çağrılar hiçbir şey yapmaz.',
	NewCodeUnknown:
		'Kodu ({bytes} bayt), Safe’in yayımladığı singleton sözleşmelerinin hiçbiri değil (safe-deployments, kod hash’ine göre).',
	NewCodeUnread: 'Kodu okunamadı ({why}).',
	NewCodeNotRead: 'Kodu okunmadı.',
	SafeStateUnread:
		'Safe’in durumu okunamadı, bu yüzden kendi execTransaction fonksiyonu çalıştırılmadı: {reason}. Bunun yerine çağrı emüle edildi (aşağıya bakın): Safe’in kontrolleri buna dahil değil.',
	NotRunAsSafe:
		'{account} adresi bir Safe olarak çalıştırılmadı: bu hesap {check|SafeCheckOwners:sahiplerini bir Safe gibi döndürmüyor (getOwners)|SafeCheckThreshold:bir Safe gibi eşik değeri döndürmüyor (getThreshold)|SafeCheckNonce:bir Safe gibi nonce değeri döndürmüyor (nonce)|SafeCheckHash:bir Safe gibi işlem hash’i hesaplamıyor (getTransactionHash)}. Bunun yerine çağrı emüle edildi (aşağıya bakın).',
	AccountNotASafe:
		'{account} adresi {check|SafeCheckOwners:sahiplerini bir Safe gibi döndürmüyor (getOwners)|SafeCheckThreshold:bir Safe gibi eşik değeri döndürmüyor (getThreshold)|SafeCheckNonce:bir Safe gibi nonce değeri döndürmüyor (nonce)|SafeCheckHash:bir Safe gibi işlem hash’i hesaplamıyor (getTransactionHash)}. Bu hesap için imzalanan bir Safe işlemi, ancak hesap bir Safe ise ya da bir Safe gibi çalışıyorsa yürütülür: aşağıdaki etkiler, çağrının bir Safe tarafından yapılıyormuş gibi emüle edilmesiyle elde edildi; gerçekleştiği gösterilmiyor.',
	SimulationIncomplete: '{reason^}. Kısmi bir sonuç yerine hiçbir şey gösterilmiyor.',
	EarlierNotApplied:
		'uygulanmadı: {block} numaralı blokta kendisinden önceki {n} işlem bu durumda eksik ({reason}); onların değiştirdiği hiçbir şey burada görünmüyor',
	HandleOpsRunIncomplete: 'bu çalıştırma tamamlanmadı ({why})',
	HandleOpsNoUserOperationEvent: 'handleOps bu işlem için bir UserOperationEvent olayı yaymadı',
	EntryPointRefuses: 'EntryPoint işlemi reddediyor: {reason}',
	EntryPointRefusesWithRevert: 'EntryPoint işlemi reddediyor: {reason} ({inner})',
	EntryPointRefusesBundlerNotAllowed:
		'EntryPoint işlemi reddediyor: {reason} (BundlerNotAllowed: paymaster yalnızca izin verdiği bundler’lardan işlem kabul ediyor ve buradaki yedek bundler onlardan biri değil)',
	HandleOpsReverts: 'handleOps başarısız oluyor (revert; {reason})',
	HandleOpsDidNotComplete: 'handleOps tamamlanmadı ({outcome})',
	HandleOpsDidNotRun: 'handleOps çalışmadı',
	RevertDecodedChannel:
		'başarısız oluyor (revert): özel hata {signature} ({selector}; bir kaynak kodu sağlayıcısının {contract} için sunduğu ABI’deki tanıma göre)',
	RevertDecodedChannelArgs:
		'başarısız oluyor (revert): özel hata {signature} ({selector}; bir kaynak kodu sağlayıcısının {contract} için sunduğu ABI’deki tanıma göre): {args}',
	RevertDecodedReproduced:
		'başarısız oluyor (revert): özel hata {signature} ({selector}; {contract} için yeniden üretilen kaynak kodunun ABI’sindeki tanıma göre)',
	RevertDecodedReproducedArgs:
		'başarısız oluyor (revert): özel hata {signature} ({selector}; {contract} için yeniden üretilen kaynak kodunun ABI’sindeki tanıma göre): {args}',
	DecodedCustomError:
		'{signature}: {contract} sözleşmesinin bir özel hatası, ABI’sindeki tanıma göre',
	DecodedCustomErrorArgs:
		'{signature} ({args}): {contract} sözleşmesinin bir özel hatası, ABI’sindeki tanıma göre',
	RevertedIn: '{address}, çağrı derinliği {depth} (1: çağrılan sözleşmenin kendisi)',
	RevertedInRunning:
		'{address}, {code} adresinin kodunu çalıştırırken; çağrı derinliği {depth} (1: çağrılan sözleşmenin kendisi)',
	RevertNoReason: 'neden belirtilmedi',
	RevertErrorString: 'Error("{text}")',
	RevertErrorStringCut: 'Error("{text}…")',
	RevertPanic: 'Panic({code}): {what}',
	RevertKnownCustom: 'özel hata {error} ({selector}; tanımlayan: {whose}), {bytes} bayt',
	RevertCustom: 'özel hata {selector} ({bytes} bayt)',
	RevertNotAnError: 'hata olmayan {bytes} bayt',
	CreatedNoCode: 'oluşturuldu, kodsuz',
	CreatedWithCode: 'oluşturuldu: {bytes} bayt kod',
	CreatedThenDestroyed:
		'yok edildi: oluşturuldu, ardından aynı işlemde kendi SELFDESTRUCT çağrısıyla kaldırıldı',
	CreatedThenUndone:
		'ortadan kalktı: oluşturuldu, ama onu çağıranlardan biri başarısız olduğu için (revert) oluşturma etkisiz kaldı',
	NotCreatedReverts: 'oluşturulmadı: başlatma kodu (init code) başarısız oluyor (revert)',
	NotCreatedHalts: 'oluşturulmadı: başlatma kodu duruyor ({reason})',
	NotCreatedCollision: 'oluşturulmadı: adreste zaten kod ya da nonce var (çakışma)',
	NotCreatedNeverRuns: 'oluşturulmadı: hiç çalışmıyor ({reason})',
	NotEveryCreationListed:
		'Çağrılar {n} kez sözleşme oluşturmayı deniyor; ilk {max} tanesi listeleniyor.',
	AccountCreatedWithImplementation:
		'hesap bu çalıştırmada oluşturuluyor ve EIP-1967 uygulama slotu {implementation} olarak ayarlanıyor (slot önceden boştu: bu bir ilk kurulum, kontrol değişikliği değil)',
	AccountImplementationChanges:
		'EIP-1967 uygulama slotu değişiyor: {from} → {to}. Bundan sonra hesap o adresin kodunu çalıştırır; hesabı kimin kontrol ettiğine ve neler tuttuğuna bu kod karar verir.',
	ModuleBecomesValidator:
		'{module} bir doğrulayıcı (validator) oluyor (ERC-7579): sahibinin anahtarı gibi, hesap adına işlemleri yetkilendirebilir.',
	ModuleBecomesExecutor:
		'{module} yürüten bir modül (executor) oluyor (ERC-7579): hesap sahibinin katılımı olmadan hesaba herhangi bir çağrı yaptırabilir.',
	ModuleInstalledFallback:
		'{module}, bir fallback handler (ERC-7579): hesabın uygulamadığı çağrıları yanıtlar',
	ModuleInstalledHook:
		'{module}, bir hook (ERC-7579): hesabın çağrılarından önce ve sonra çalışır ve onları reddedebilir',
	ModuleInstalledOther:
		'{module}, bir modül (ERC-7579): neler yapabileceğini türü belirler ve bu tür ERC-7579 standardının tanımladığı türlerden biri değil',
	ModuleRemovedValidator: '{module}, bir doğrulayıcı (validator, ERC-7579)',
	ModuleRemovedExecutor: '{module}, yürüten bir modül (executor, ERC-7579)',
	ModuleRemovedFallback: '{module}, bir fallback handler (ERC-7579)',
	ModuleRemovedHook: '{module}, bir hook (ERC-7579)',
	ModuleRemovedOther: '{module}, bir modül (ERC-7579)',
	AccountOwnerChanges:
		'Hesap, sahibinin {from} adresinden {to} adresine değiştiğini bildiriyor (OwnershipTransferred): hesabı yeni sahip kontrol eder.',
	AuthorizationAppliedCleared:
		'uygulandı: {who} adresinin yetki devri temizleniyor (bloktaki nonce değeri ve kodu buna izin veriyordu)',
	AuthorizationApplied:
		'uygulandı: {who} adresi bundan sonra {to} adresinin kodunu çalıştırır (bloktaki nonce değeri ve kodu buna izin veriyordu)',
	AuthorizationNonceSender:
		'nonce değeri {nonce}; {who} adresinin (gönderen) bu bloktaki nonce değeri {n} ve yetkilendirmeler uygulanmadan önce kendi işlemiyle {next} oluyor; bu yüzden yalnızca nonce {next} kabul edilir',
	AuthorizationNonceOther: 'nonce değeri {nonce}; {who} adresinin bu bloktaki nonce değeri {n}',
	AuthorizationNonceUnread:
		'nonce değeri ({nonce}), {who} adresinin bu bloktaki nonce değeri değil ya da {who} adresinde yetki devrinden başka bir kod var (bu çalıştırma uygulanmış bir yetki devri göstermiyor; o hesabın nonce değeri burada okunmuyor)',
	AuthorizationSkipped:
		'{who} adresinin imzaladığı, {to} adresine verilen yetkilendirme bu çalıştırmada protokol tarafından atlanıyor: {why}. Bu yetkilendirme hesap için bir yetki devri oluşturmuyor ve çalıştırma da bunu böyle gösteriyor.',
	MaySpend:
		'{spender} adresi bundan sonra, {whose|AccountYours:siz izni geri alana kadar|AccountTheSenders:gönderen izni geri alana kadar|other:Safe izni geri alana kadar}, {whose|AccountYours:hesabınızdaki|AccountTheSenders:gönderenin hesabındaki|other:Safe’teki} {token|MoveAssetTokensOf:{token} arasından|other:{token} tokenlarından} {unlimited|true:{largest|true:tutar sınırı olmadan (en büyük uint{bits})|false:fiilen tutar sınırı olmadan (en fazla {amount}: 2^128 ham birim ya da daha fazla)}|false:en fazla {amount}} her an harcayabilir ({known}).',
	BecomesOperator:
		'{operator} adresi, {token} koleksiyonunda {whose|AccountYours:şu an tuttuğunuz ya da ileride tutacağınız|AccountTheSenders:gönderenin şu an tuttuğu ya da ileride tutacağı|other:Safe’in şu an tuttuğu ya da ileride tutacağı} her tokenın operatörü oluyor ({known}).',
	MayMoveThroughPermit2:
		'{spender} adresi bundan sonra Permit2 üzerinden, {until|TimeNeverLargest:{whose|AccountYours:siz izni geri alana kadar|AccountTheSenders:gönderen izni geri alana kadar|other:Safe izni geri alana kadar} (bitiş: {until})|other:son geçerlilik zamanına ({until}) ya da {whose|AccountYours:siz izni geri alana|AccountTheSenders:gönderen izni geri alana|other:Safe izni geri alana} kadar}, {whose|AccountYours:hesabınızdaki|AccountTheSenders:gönderenin hesabındaki|other:Safe’teki} {token|MoveAssetTokensOf:{token} arasından|other:{token} tokenlarından} {unlimited|true:{largest|true:tutar sınırı olmadan (en büyük uint{bits})|false:fiilen tutar sınırı olmadan (en fazla {amount}: 2^128 ham birim ya da daha fazla)}|false:en fazla {amount}} aktarabilir ({known}). Permit2 yalnızca {whose|AccountYours:hesabınızın|AccountTheSenders:gönderenin hesabının|other:Safe’in} Permit2 sözleşmesine harcama izni verdiği tokenları aktarır.',
	StorageSafeSingleton:
		'Safe proxy sözleşmesinin uygulama adresi (masterCopy), yayımlanmış kaynak kodundaki ilk depolama değişkeni',
	StorageSafeNonce: 'Safe’in nonce değeri (Safe 1.1.1–1.4.1 bunu 5 numaralı slotta tutar)'
} satisfies Partial<Record<MsgKey, Template>>;
