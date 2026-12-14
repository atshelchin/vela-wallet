/**
 * Basit görünümün Türkçesi: her cümle, açıklama ve koşul bir şablondur
 * (src/lib/locale/text/template.ts); `variants.ts` seçer ve doldurur. Bakış açısı seçicisi
 * (`{@who|signer:…|observer:…}`) cümleyi imzalamak üzere olana ya da gönderilmiş bir işlemi
 * okuyana söyler. Gözlemci cümleleri bloğa eklenmiş, başarısız olmuş ya da henüz eklenmemiş her
 * işlem için gösterilir: İngilizce gibi geniş zamanla yazılır ("Bu işlem … izin verir").
 *
 * Ek kuralı (suffix rule). Bir slota giren değerin (adres, sembol, ad, tutar, iç içe bir ifade)
 * son sesi bilinmez; değerin hemen ardına hiçbir ek gelmez. Bu yüzden:
 * - taraf slotları (`whom`, `to`, `spender`, `controller`, `code`…) bir Türkçe baş isimle biter ve
 *   ek o isme gelir: "{whom} adresine", "{to} adresini", "{code} adresindeki kod"; türüne göre seçilir
 *   (`you`: "size" / "hesabınız…", `phrase`: `noone` "bu satırın belirtmediği bir adres", ekiyle yazılır);
 * - hesap slotları (`owner`, `whose`, `account`): `phrase` burada `thisAccount` ("bu Safe",
 *   "bu hesap") demektir ve "bu hesaptan / bu hesabın …" olarak yazılır; `you` "hesabınız" demektir;
 * - varlık ve tutar ifadeleri yalın hâlde kalır: "{asset} için", "{asset} bakiyesinin tamamını",
 *   "en fazla {amount}", "{amount} tutarında"; `balanceAt` her zaman nesne konumunda olduğu için
 *   belirtme hâli eki ifadenin içindedir ("… bakiyenin tamamını");
 * - `controlSlot` / `controlEvent` sözcükleri "uygulama sözleşmesi", "yönetici adresi" gibi
 *   tamlamalardır: "{account} adresinin {slot}" yapısında da yalın hâlde de aynı biçimde okunur;
 * - Elume'den sonra ek gelmez: Elume özne ya da tamlamanın ilk ögesidir ("Elume listesi").
 */
import type { BriefTemplates } from './templates.ts';

export const BRIEF_TR = {
	w: {
		noone: 'bu satırın belirtmediği bir adres (bkz. Adım ①)',
		tokens: 'token',
		you: '{@who|signer:siz|observer:gönderen}',
		yourAccount: '{@who|signer:hesabınız|observer:gönderenin hesabı}',
		balanceAt:
			'{@who|signer:{at} adresindeki token için {owned|true:{owner|phrase:bu hesaptaki|other:{owner} adresindeki}|false:hesabınızdaki} {all|true:bakiyenin tamamını|false:bakiyeyi}|observer:{at} adresindeki token için {owned|true:{owner|phrase:bu hesaptaki|other:{owner} adresindeki}|false:gönderenin hesabındaki} {all|true:bakiyenin tamamını|false:bakiyeyi}}',
		assets: 'varlık',
		thisAccount: '{safe|true:bu Safe|false:bu hesap}',
		nativeNote: 'yerel coin: bu zincirin kendi coin’i (ağ seçilmedi)',
		prose: '{text} (İngilizce orijinal)',
		sep: ' · ',
		contains: 'İçerdikleri (hiçbiri gerçekleşmez):',
		notHappening: 'isteğin yapmaya çalıştığı şey; bu simülasyonda gerçekleşmiyor',
		customError: 'özel hata {name}',
		near: '{hasDiff|true:{near} ({diff})|false:{near}}',
		nearDiff: '{units} {wei|true:wei|false:en küçük birim} {less|true:daha az|false:daha fazla}',
		callIndex: '{n}. çağrı',
		verbatim: '{text} (Elume metni, İngilizce)',
		owned: '{owner|phrase:bu hesaptaki {asset}|other:{owner} adresindeki {asset}}',
		yours: '{@who|signer:hesabınızdaki {asset}|observer:gönderenin hesabındaki {asset}}',
		leg: '{amount}{hasAsset|true: {asset}|false:}',
		raw: '{digits} ham birim{hasAsset|true: ({asset})|false:}',
		unlimited: 'sınırsız',
		safe: 'Safe {address}',
		tokenPending: 'bir token (adı okunuyor)',
		tokenAt: '{address} adresindeki token',
		tokensAt: '{address} adresindeki token',
		describedBy:
			'{hasOwner|true:{owner} tarafından|false:adı belirtilmeyen bir yayıncı tarafından}{via|true: bu proxy’nin çalıştırdığı uygulama sözleşmesi için|false:} yayımlanan ERC-7730 tanımlama dosyasına göre · {attested|true:tasdikli|false:tasdik edilmemiş}',
		field: '{label}: {value}',
		unresolved: 'birimi belirlenemedi (ham değer {raw})',
		undisplayed: 'tanımlama dosyasının göstermediği argümanlar: {names}',
		notEffective: 'şu an yürürlüğe girmiyor',
		controlAny: 'kontrol ayarları',
		safeVersion: '{hasVersion|true:Safe {version}|false:Safe}',
		innerCall:
			'{how|delegate:{target} adresine DELEGATECALL{named|true:, {name}|false:}|named:{target} adresinde {name} fonksiyonu çağrısı|selector:{target} adresine çağrı, seçiciye göre {name} olarak okundu|other:{target} adresine çağrı}',
		payment: '{amount} (alıcı: {to})',
		payments: '{list}{hasMore|true:; {more} ödeme daha|false:}',
		giveMany: '{asset} ×{n}',
		gives: '{list}{more|=0:|one:, {more} grup daha|other:, {more} grup daha}',
		proceed: '{amount} (alıcı: {to}{hasShare|true:, {share}|false:})',
		itemsAbove: 'yukarıdaki kalemler',
		aSource: 'bir kaynak',
		explorerName: '{name} (bir blok gezgininin verdiği ad)',
		tagged: ' {tag}',
		sentence: '{x^}'
	},
	join: {
		writes: {
			sep: ', ',
			last: '{head} ve {last}'
		},
		changes: ', ',
		split: ', ',
		subjects: ', ',
		times: '; ',
		args: ', ',
		allowances: '; ',
		names: ', ',
		payments: '; ',
		gives: ', ',
		proceeds: '; ',
		lead: '; ',
		syms: ', ',
		each: ', '
	},
	allow: {
		unlimitedCapped:
			'{@who|signer:{whom|you:Kendi adresinize|phrase:Bu satırın belirtmediği bir adrese|other:{whom} adresine} {owned|true:{owner|phrase:bu hesaptan|other:{owner} adresinden}|false:hesabınızdan} fiilen sınırsız bir harcama izni veriyorsunuz: en fazla {amount}.|observer:Bu işlem, {owned|true:{owner|phrase:bu hesaptan|other:{owner} adresinden}|false:gönderenin hesabından} {whom|you:gönderenin kendi adresine|phrase:bu satırın belirtmediği bir adrese|other:{whom} adresine} fiilen sınırsız bir harcama izni verir: en fazla {amount}.}',
		upToCapped:
			'{@who|signer:{whom|you:Kendi adresinize|phrase:Bu satırın belirtmediği bir adrese|other:{whom} adresine} {owned|true:{owner|phrase:bu hesaptan|other:{owner} adresinden}|false:hesabınızdan} en fazla {amount} tutarında harcama izni veriyorsunuz.|observer:Bu işlem, {owned|true:{owner|phrase:bu hesaptan|other:{owner} adresinden}|false:gönderenin hesabından} {whom|you:gönderenin kendi adresine|phrase:bu satırın belirtmediği bir adrese|other:{whom} adresine} en fazla {amount} tutarında harcama izni verir.}',
		unlimitedAll:
			'{@who|signer:{whom|you:Kendi adresinize|phrase:Bu satırın belirtmediği bir adrese|other:{whom} adresine} {unnamed|true:{balance}|false:{asset} için tutar sınırı olmadan} harcama izni veriyorsunuz.|observer:Bu işlem, {unnamed|true:{whom|you:gönderenin kendi adresine|phrase:bu satırın belirtmediği bir adrese|other:{whom} adresine} {balance}|false:{asset} için {whom|you:gönderenin kendi adresine|phrase:bu satırın belirtmediği bir adrese|other:{whom} adresine} tutar sınırı olmadan} harcama izni verir.}',
		upToAll:
			'{@who|signer:{whom|you:Kendi adresinize|phrase:Bu satırın belirtmediği bir adrese|other:{whom} adresine} {unnamed|true:{balance}|false:{hasAmount|true:{asset} bakiyesinin tamamını|false:{asset} bakiyesinden}} harcama izni veriyorsunuz.|observer:Bu işlem, {whom|you:gönderenin kendi adresine|phrase:bu satırın belirtmediği bir adrese|other:{whom} adresine}, {unnamed|true:{balance}|false:{hasAmount|true:{asset} bakiyesinin tamamını|false:{asset} bakiyesinden}} harcama izni verir.}',
		allNote: 'tutar {amount}',
		all: '{@who|signer:{whom|you:Kendi adresinize|phrase:Bu satırın belirtmediği bir adrese|other:{whom} adresine} {unnamed|true:{balance}|false:{asset} bakiyesinin tamamını} aktarma izni veriyorsunuz.|observer:Bu işlem, {whom|you:gönderenin kendi adresine|phrase:bu satırın belirtmediği bir adrese|other:{whom} adresine}, {unnamed|true:{balance}|false:{asset} bakiyesinin tamamını} aktarma izni verir.}',
		onceAny:
			'{@who|signer:{whom|you:Kendi adresinize|phrase:Bu satırın belirtmediği bir adrese|other:{whom} adresine} {asset} için bir kez, tutar sınırı olmadan alma izni veriyorsunuz.|observer:Bu işlem, {asset} için {whom|you:gönderenin kendi adresine|phrase:bu satırın belirtmediği bir adrese|other:{whom} adresine} bir kez, tutar sınırı olmadan alma izni verir.}',
		onceUpTo:
			'{@who|signer:{whom|you:Kendi adresinize|phrase:Bu satırın belirtmediği bir adrese|other:{whom} adresine} {owned|true:{owner|phrase:bu hesaptan|other:{owner} adresinden}|false:hesabınızdan} bir kez, en fazla {amount} alma izni veriyorsunuz.|observer:Bu işlem, {owned|true:{owner|phrase:bu hesaptan|other:{owner} adresinden}|false:gönderenin hesabından} {whom|you:gönderenin kendi adresine|phrase:bu satırın belirtmediği bir adrese|other:{whom} adresine} bir kez, en fazla {amount} alma izni verir.}',
		once: '{@who|signer:{whom|you:Kendi adresinize|phrase:Bu satırın belirtmediği bir adrese|other:{whom} adresine} {asset} için tek seferlik alma izni veriyorsunuz.|observer:Bu işlem, {asset} için {whom|you:gönderenin kendi adresine|phrase:bu satırın belirtmediği bir adrese|other:{whom} adresine} tek seferlik alma izni verir.}',
		revokeNote: 'izin tutarı {amount} olarak ayarlanır',
		revoke:
			'{@who|signer:Bu istekle {asset} için {whom|you:kendi adresinize|phrase:bu satırın belirtmediği bir adrese|other:{whom} adresine} verilmiş harcama iznini geri alıyorsunuz.|observer:Bu işlem, {asset} için {whom|you:gönderenin kendi adresine|phrase:bu satırın belirtmediği bir adrese|other:{whom} adresine} verilmiş harcama iznini geri alır.}'
	},
	run: {
		unread: '{token} bakiyesi okunamadı',
		balances: 'bakiyeler: {list}',
		changesInAll: 'toplam {n} değişiklik',
		changesIn: 'değişikliklerin olduğu hesap: {owner}',
		controlAny: 'bir hesabın çalıştırdığı kodu ya da hesabı kimin yönettiğini değiştirir',
		grants: '{n} izin',
		grant:
			'Geçerli izin: {unlimited|true:{hasSymbol|true:{symbol} için sınırsız|false:sınırsız}|false:{hasAmount|true:{amount}|false:{hasSymbol|true:{symbol}|false:bir harcama izni}}}{hasSpender|true:; harcayan: {spender}|false:}',
		readBack: 'sonradan okunan izin tutarı: {amount}',
		revocations: 'toplam {n} izin geri alınıyor',
		revoked:
			'İzin geri alındı: {hasSpender|true:{spender}|false:harcayan adres} artık {hasSymbol|true:{symbol}|false:bu token} için harcama yapamaz',
		nonce:
			'imzalı transfer nonce’u {n}: {used|yes:zaten kullanıldı (bu imza kullanılamaz)|no:henüz kullanılmadı|other:kullanılıp kullanılmadığı belirlenemedi}'
	},
	order: {
		toYou: '{@who|signer:{n} kalem size|observer:{n} kalem gönderene}',
		toOthers: '{n} kalem başka adreslere',
		pays: 'emri gerçekleştiren {n} kalem öder{hasSplit|true:: {split}|false:}',
		paysSplit: 'emri gerçekleştirenin ödedikleri: {split}'
	},
	limits: {
		inlineReason: 40
	},
	line: {
		SendAsset:
			'{@who|signer:{owned|true:{owner^}, {to|you:kendi adresinize|phrase:bu satırın belirtmediği bir adrese|other:{to} adresine} {what} gönderir.|false:{to|you:Kendi adresinize|phrase:Bu satırın belirtmediği bir adrese|other:{to} adresine} {what} gönderiyorsunuz.}|observer:{owned|true:{owner^}, {to|you:gönderenin kendi adresine|phrase:bu satırın belirtmediği bir adrese|other:{to} adresine} {what} gönderir.|false:Bu işlemle {what} {to|you:gönderenin kendi adresine|phrase:bu satırın belirtmediği bir adrese|other:{to} adresine} gönderilir.}}',
		ReceiveAsset:
			'{@who|signer:{hasFrom|true:{from} adresinden hesabınıza|false:Hesabınıza} {what} geliyor.|observer:Bu işlemle gönderenin hesabına {hasFrom|true:{from} adresinden |false:}{what} gelir.}',
		SwapOther: 'başka bir token',
		SwapVia: 'aracı: {via}',
		Swap: '{@who|signer:Bir takas yapıyorsunuz: {give} veriyor, karşılığında {get} alıyorsunuz.|observer:Bu işlem bir takas yapar: {give} verilir, karşılığında {get} alınır.}',
		Order:
			'{@who|signer:Bir emir veriyorsunuz: {give} satılır{hasGet|true:, karşılığında {get} alınır|false:}.|observer:Bu işlem bir emir verir: {give} satılır{hasGet|true:, karşılığında {get} alınır|false:}.}',
		OrderManyItemsFrom: '{kinds} koleksiyondan {items} kalem',
		OrderManyItems: '{items} kalem',
		OrderManyAmong: 'aralarında {asset} var',
		OrderMany:
			'{@who|signer:Bir emir veriyorsunuz: {what} tek seferde satılır{hasGet|true:, karşılığında toplam {get} alınır|false:}.|observer:Bu işlem bir emir verir: {what} tek seferde satılır{hasGet|true:, karşılığında toplam {get} alınır|false:}.}',
		HandControl:
			'{@who|signer:{hasWhose|true:{whose|you:Hesabınızın|phrase:Bu hesabın|other:{whose} adresinin}|false:Bu hesabın} kontrolünü {to|you:kendi adresinize|phrase:bu satırın belirtmediği bir adrese|other:{to} adresine} devrediyorsunuz.|observer:Bu işlem, {hasWhose|true:{whose|you:gönderenin hesabının|phrase:bu hesabın|other:{whose} adresinin}|false:bu hesabın} kontrolünü {to|you:gönderenin kendi adresine|phrase:bu satırın belirtmediği bir adrese|other:{to} adresine} devreder.}',
		NameDelegate:
			'{@who|signer:{controller|phrase:Bu satırın belirtmediği bir adrese|other:{controller} adresine} {hasScope|true:{scope} sözleşmesinde|false:bir sözleşmede} {hasWhose|true:{whose|you:adınıza|phrase:bu hesap adına|other:{whose} adresi adına}|false:adınıza} işlem yapma yetkisi veriyorsunuz{hasAmount|true: (en fazla {amount})|false:}.|observer:Bu işlem, {controller|phrase:bu satırın belirtmediği bir adrese|other:{controller} adresine} {hasScope|true:{scope} sözleşmesinde|false:bir sözleşmede} {hasWhose|true:{whose|you:gönderen adına|phrase:bu hesap adına|other:{whose} adresi adına}|false:gönderen adına} işlem yapma yetkisi verir{hasAmount|true: (en fazla {amount})|false:}.}',
		DelegateAccountThis: 'bu hesap',
		DelegateAccount:
			'{@who|signer:{whose|you:Hesabınızın|phrase:Bu hesabın|other:{whose} adresinin} kontrolünü {hasBefore|true:hesabın şu an çalıştırdığı {before} adresindeki kod yerine |false:}{delegate|phrase:bu satırın belirtmediği bir adresteki koda|other:{delegate} adresindeki koda} devrediyorsunuz{hasN|true: ({n} yetkilendirmeyle)|false:}.|observer:Bu işlem, {whose|you:gönderenin hesabının|phrase:bu hesabın|other:{whose} adresinin} kontrolünü {hasBefore|true:hesabın şu an çalıştırdığı {before} adresindeki kod yerine |false:}{delegate|phrase:bu satırın belirtmediği bir adresteki koda|other:{delegate} adresindeki koda} devreder{hasN|true: ({n} yetkilendirmeyle)|false:}.}',
		AuthorizeTransfer:
			'{@who|signer:{hasOwner|true:{owner|you:Hesabınızdan|phrase:Bu hesaptan|other:{owner} adresinden} {to|you:kendi adresinize|phrase:bu satırın belirtmediği bir adrese|other:{to} adresine}|false:{to|you:Kendi adresinize|phrase:Bu satırın belirtmediği bir adrese|other:{to} adresine}} {hasGive|true:{give} |false:}gönderilmesi için imzalı transfer yetkisi veriyorsunuz (EIP-3009). Yetki tek bir kez kullanılabilir{ends|true: ve yalnızca {until} tarihinden önce geçerlidir|false: ve süresi dolmaz}{hasBy|true:; bu yetkiyi yalnızca {by} adresi kullanabilir|false:}.|observer:İmzalayan, {hasOwner|true:{owner|you:gönderenin hesabından|phrase:bu hesaptan|other:{owner} adresinden} |false:}{to|you:gönderenin kendi adresine|phrase:bu satırın belirtmediği bir adrese|other:{to} adresine} {hasGive|true:{give} |false:}gönderilmesi için imzalı transfer yetkisi verir (EIP-3009). Yetki tek bir kez kullanılabilir{ends|true: ve yalnızca {until} tarihinden önce geçerlidir|false: ve süresi dolmaz}{hasBy|true:; bu yetkiyi yalnızca {by} adresi kullanabilir|false:}.}',
		CancelAuthorization:
			'{@who|signer:Kullanılmamış bir imzalı transfer yetkisini iptal etmek için imza atıyorsunuz (EIP-3009): iptal edilen yetki artık kullanılamaz.|observer:İmzalayan, kullanılmamış bir imzalı transfer yetkisini iptal etmek için imza atar (EIP-3009): iptal edilen yetki artık kullanılamaz.}',
		SignForContract:
			'Bu, {hasVerifier|true:{verifier} sözleşmesi|false:bir sözleşme} için bir imza{hasType|true: (türü: {type})|false:}; sözleşmenin imzayı aldıktan sonra onunla ne yaptığı burada okunmuyor.',
		ApproveSafeMessage:
			'{named|true:Safe {safe}|false:Bu Safe}, bu {hasType|true:{type} mesajını|false:mesajı} imzalanmış sayacak{hasThreshold|true: (gerekli onay sayısı: {threshold}{hasOwners|true:, toplam {owners} sahip|false:})|false:}.',
		DescribedMessageUnread:
			'{@who|signer:{hasVerifier|true:{verifier} için {hasType|true:bir {type} mesajı|false:bir mesaj}|false:{hasType|true:Bir {type} mesajı|false:Bir mesaj}} imzalıyorsunuz. Elume, bu imzayı neyin kabul edeceğini ve sonra onunla ne yapacağını bilemez.|observer:İmzalayan, {hasVerifier|true:{verifier} için |false:}{hasType|true:bir {type} mesajı|false:bir mesaj} imzalar. Elume, bu imzayı neyin kabul ettiğini ve sonra onunla ne yaptığını bilemez.}',
		PrimaryTypeNote: 'ana tür: {type}',
		DescribedMessage:
			'Tanımlama dosyası bu imzayı “{title}” olarak okuyor{hasVerifier|true: ({verifier} için)|false:}.',
		ValueWord: 'yerel coin',
		ValueToPrecompile:
			'{@who|signer:Bir precompile adresine ({precompile}) {what} gönderiyorsunuz: bu adreste ağa yerleşik bir kod çalışır, burada sözleşme oluşturulamaz ve buraya gönderilen tutar geri alınamaz.|observer:Bu işlem bir precompile adresine ({precompile}) {what} gönderir: bu adreste ağa yerleşik bir kod çalışır, burada sözleşme oluşturulamaz ve buraya gönderilen tutar geri alınamaz.}',
		Precompile:
			'Karşı taraf bir precompile adresi ({precompile}): bu adreste ağa yerleşik bir kod çalışır, burada sözleşme oluşturulamaz ve buraya gönderilen değer geri alınamaz.',
		RunCodeAsWithNote: '',
		RunCodeAs:
			'{@who|signer:{hasWhose|true:{whose|you:Hesabınızın|phrase:Bu hesabın|other:{whose} adresinin}|false:Hesabınızın}, {code|phrase:bu satırın belirtmediği bir adresteki kodu|other:{code} adresindeki kodu} kendi kodu gibi çalıştırmasına izin veriyorsunuz{hasGive|true: ({give} ile birlikte)|false:}.|observer:Bu işlem, {hasWhose|true:{whose|you:gönderenin hesabının|phrase:bu hesabın|other:{whose} adresinin}|false:gönderenin hesabının}, {code|phrase:bu satırın belirtmediği bir adresteki kodu|other:{code} adresindeki kodu} kendi kodu gibi çalıştırmasına izin verir{hasGive|true: ({give} ile birlikte)|false:}.}',
		CallAs:
			'{@who|signer:{hasWhose|true:{whose|you:Hesabınız üzerinden|phrase:{whose^} üzerinden|other:{whose} adresi üzerinden} {to|phrase:bu satırın belirtmediği bir adresi|other:{to} adresini}|false:{to|phrase:Bu satırın belirtmediği bir adresi|other:{to} adresini}} çağırıyorsunuz{hasGive|true: ({give} ile birlikte)|false:}.|observer:Bu işlem, {hasWhose|true:{whose|you:gönderenin hesabı üzerinden|phrase:{whose} üzerinden|other:{whose} adresi üzerinden} |false:}{to|phrase:bu satırın belirtmediği bir adresi|other:{to} adresini} çağırır{hasGive|true: ({give} ile birlikte)|false:}.}',
		CallUnknown:
			'{@who|signer:{to|phrase:Bu satırın belirtmediği bir adresi|other:{to} adresini} çağırıyorsunuz; Elume bu çağrının ne yaptığını belirleyemedi.|observer:Bu işlem {to|phrase:bu satırın belirtmediği bir adresi|other:{to} adresini} çağırır; Elume bu çağrının ne yaptığını belirleyemedi.}',
		CallFunction:
			'{@who|signer:{hasFn|true:{to|phrase:Bu satırın belirtmediği bir adresteki|other:{to} adresindeki} {fn} fonksiyonunu çağırıyorsunuz.|false:{to|phrase:Bu satırın belirtmediği bir adresi|other:{to} adresini} çağırıyorsunuz.}|observer:{hasFn|true:Bu işlem {to|phrase:bu satırın belirtmediği bir adresteki|other:{to} adresindeki} {fn} fonksiyonunu çağırır.|false:Bu işlem {to|phrase:bu satırın belirtmediği bir adresi|other:{to} adresini} çağırır.}}',
		Deploy:
			'{@who|signer:Yeni bir sözleşme oluşturuyorsunuz{hasTarget|true:: {target}|false:}.|observer:Bu işlem yeni bir sözleşme oluşturur{hasTarget|true:: {target}|false:}.}',
		SignInSite: 'bir site',
		SignIn:
			'{@who|signer:{hasHost|true:{site^} için cüzdanla giriş yapıyorsunuz, ancak mesajın URI’si {host} alan adında: oturum {host} alan adına ait.|false:{site^} için cüzdanla giriş yapıyorsunuz.}|observer:{hasHost|true:İmzalayan, {site} için cüzdanla giriş yapar, ancak mesajın URI’si {host} alan adında: oturum {host} alan adına ait.|false:İmzalayan, {site} için cüzdanla giriş yapar.}}',
		SignMessageNote: 'Elume, bu imzayı kimin kabul edeceğini ve onunla ne yapacağını bilemez',
		SignMessage:
			'{@who|signer:{hasVerifier|true:{verifier} için bir mesaj|false:Bir mesaj} imzalıyorsunuz.|observer:İmzalayan, {hasVerifier|true:{verifier} için |false:}bir mesaj imzalar.}',
		SignRawHashNote:
			'bir işlemin ya da bir Safe işleminin hash’i olabilir: bunu imzalamak o işlemi onaylamak anlamına gelebilir',
		SignRawHash:
			'{@who|signer:32 baytlık ham bir hash imzalıyorsunuz.|observer:İmzalayan 32 baytlık ham bir hash imzalar.}',
		Hook: 'Emir gerçekleştiğinde {target|phrase:bu satırın belirtmediği bir adrese|other:{target} adresine} yapılan bir çağrı da çalışır.',
		NothingMoves:
			'{@who|signer:{hasAccount|true:{account|phrase:Bu hesaptan|other:{account} adresinden}|false:Cüzdanınızdan} hiçbir şey çıkmıyor.|observer:{hasAccount|true:{account|phrase:Bu hesaptan|other:{account} adresinden}|false:Gönderenin cüzdanından} hiçbir şey çıkmaz.}',
		RevertsCall: '{n}. çağrı başarısız oluyor',
		Reverts:
			'Zincirin şu anki durumunda simüle edildiğinde bu işlem başarısız oluyor{short|true:: {why}|false:}.',
		Refused: 'Zincirin şu anki durumunda EntryPoint bu kullanıcı işlemini reddediyor.',
		SkippedAuthorization:
			'Ağ, {hasBy|true:{by|you:{@who|signer:imzaladığınız |observer:gönderenin imzaladığı }|phrase:bu hesabın imzaladığı |other:{by} adresinin imzaladığı }|false:}bu yetkilendirmeyi atlıyor: yetkilendirme yürürlüğe girmiyor{hasReason|true: ({reason})|false:}.',
		ExpiredNote: 'süresi {time} tarihinde doldu',
		Expired: 'Bu imzanın süresi doldu; imza kullanılamaz.',
		DomainMismatch:
			'Bu token bu imzayı kabul etmez: tokenın domain ayırıcısı imzalanan değerle aynı değil.',
		NonceUsed: 'Bu imzanın nonce’u zaten kullanıldı: zincirin şu anki durumunda imza kullanılamaz.',
		NotYetEffective: 'Bu imza henüz yürürlüğe girmiyor{hasReason|true:: {reason}|false:}.',
		CanMoveOnlyAsNote: 'izin tutarı {amount}',
		CanMoveOnlyAs:
			'{@who|signer:{spender^}, {hasRole|true:{role}|false:varlıklarınızı kendiliğinden aktarmaz}.|observer:{spender^}, {hasRole|true:{role}|false:gönderenin varlıklarını kendiliğinden aktarmaz}.}',
		CanTakeAllUntilRevokedAt:
			'{spender^}, {sig|true:istediği zaman|false:izin geri alınana kadar istediği zaman} {balance} alabilir{sig|true:. İzni geri almak bu imzayı kullanılmadan önce geçersiz kılmaz; imza ancak süresi dolduğunda ya da nonce’u kullanıldığında kullanılamaz hâle gelir|false:}.',
		CanTakeAllUntilRevoked:
			'{@who|signer:{spender^}, {sig|true:istediği zaman|false:izin geri alınana kadar istediği zaman} {owned|true:{owner|phrase:bu hesaptaki|other:{owner} adresindeki}|false:hesabınızdaki} {symbol} bakiyesinin tamamını alabilir{sig|true:. İzni geri almak bu imzayı kullanılmadan önce geçersiz kılmaz; imza ancak süresi dolduğunda ya da nonce’u kullanıldığında kullanılamaz hâle gelir|false:}.|observer:{spender^}, {sig|true:istediği zaman|false:izin geri alınana kadar istediği zaman} {owned|true:{owner|phrase:bu hesaptaki|other:{owner} adresindeki}|false:gönderenin hesabındaki} {symbol} bakiyesinin tamamını alabilir{sig|true:. İzni geri almak bu imzayı kullanılmadan önce geçersiz kılmaz; imza ancak süresi dolduğunda ya da nonce’u kullanıldığında kullanılamaz hâle gelir|false:}.}',
		CanTakeUpToUntil:
			'{@who|signer:{spender^}, izin geçerli olduğu sürece {owned|true:{owner|phrase:bu hesaptan|other:{owner} adresinden}|false:hesabınızdan} en fazla {what} alabilir.|observer:{spender^}, izin geçerli olduğu sürece {owned|true:{owner|phrase:bu hesaptan|other:{owner} adresinden}|false:gönderenin hesabından} en fazla {what} alabilir.}',
		RevokedCannotMoveAt: 'İzin geri alındığında {whom} artık {balance} aktaramaz.',
		RevokedCannotMove:
			'{@who|signer:İzin geri alındığında {whom} artık {owned|true:{owner|phrase:bu hesaptaki|other:{owner} adresindeki}|false:hesabınızdaki} {symbol} bakiyesini aktaramaz.|observer:İzin geri alındığında {whom} artık {owned|true:{owner|phrase:bu hesaptaki|other:{owner} adresindeki}|false:gönderenin hesabındaki} {symbol} bakiyesini aktaramaz.}',
		CounterpartyUnnamed:
			'Elume {subject|phrase:bu satırın belirtmediği bir adresi|other:{subject} adresini} tanımıyor: bu adres için bildiği bir ad yok.',
		NoCodeNowMany:
			'{n} adresin bu blokta sözleşme kodu yok; bu adreslerde daha sonra sözleşme oluşturulabilir ve Elume o kodun ne olacağını bilemez.',
		NoCodeNow:
			'{subject|phrase:Bu satırın belirtmediği bir adresin|other:{subject} adresinin} bu blokta sözleşme kodu yok; bu adreste daha sonra bir sözleşme oluşturulabilir ve Elume o kodun ne olacağını bilemez.',
		FirstSeenAt: 'ilk görülme zamanı: {time}',
		BlockReadAt: 'bu blok: {time}',
		NewUnlistedSeen:
			'Karşı taraf ({subject}) kontrol edilen listelerin hiçbirinde yok; bu bloktan {blocks} blok önce{hasAbout|true: (yaklaşık {about} önce)|false:} ilk kez görüldü ve oluşturulma kaydı bulunamadı.',
		NewUnlisted:
			'Karşı taraf ({subject}) {age|unknown:bu bloktan kısa süre önce|zero:bu bloktan bir günden kısa süre önce|other:bu bloktan {days} gün önce} oluşturuldu ve kontrol edilen listelerin hiçbirinde yok.',
		DelegatedAccountOther: 'başka bir adres',
		DelegatedAccount:
			'{to|phrase:{subject^}, kodunu yetki devriyle başka bir adresten çalıştıran bir hesap.|other:{subject^}, kodunu yetki devriyle başka bir adresten çalıştıran bir hesap; yetki devredilen adres: {to}.}'
	},
	role: {
		'Amount.Give': 'verilen: {v}',
		'Amount.Get': 'alınan: {v}',
		'Amount.Permitted': 'izin tutarı: {v}',
		'Amount.Min': 'en az {v} (sözleşmenin “alınacak en az tutar” argümanı)',
		'Amount.Max': 'en fazla {v} ödenir',
		'Amount.Quoted': 'fiyat teklifi: {v}',
		'Amount.Total': 'toplam {v}',
		'Asset.Give': 'verilen: {v}',
		'Asset.Get': 'alınan: {v}',
		'Asset.Permitted': 'izin verilen token: {v}',
		'Party.Spender': 'harcayan: {v}',
		'Party.Recipient': 'alıcı: {v}',
		'Party.Sender': 'gönderen: {v}',
		'Party.Operator': 'operatör: {v}',
		'Party.Delegate': 'yetki devredilen adres: {v}',
		'Party.Controller': 'kontrolü alan: {v}',
		'Party.Target': 'çağrılan: {v}',
		'Party.Via': 'aracı: {v}',
		'Party.Verifier': 'doğrulayan: {v}',
		'Party.Site': 'site: {v}',
		'Party.Scope': 'kapsam: {v}',
		'Party.Subject': 'adres: {v}',
		'Party.PreviousDelegate': 'yerini aldığı yetki devri: {v}',
		'Account.Owner': 'hesap: {v}',
		'Account.Signer': 'imzalayan: {v}',
		'Time.Expires': 'bitiş: {v}',
		'Time.UsableUntil': 'imzanın kullanım bitişi: {v}',
		'Time.ReadAt': 'okunma zamanı: {v}',
		'Time.FirstSeen': 'ilk görülme zamanı: {v}',
		'Time.BlockRead': 'bu blok: {v}',
		'Count.Members': 'toplam {v}',
		'Count.Items': '{v} kalem',
		'Count.Collections': '{v} koleksiyon',
		'Text.Reason': 'neden: {v}',
		'Text.Title': '{v}',
		'Text.DelegatedTo': 'yetki devredilen adres: {v}',
		'Text.EventAmount': 'olayın kaydettiği tutar: {v}',
		'Count.CallIndex': '{v}. çağrı',
		Revert: '{v}',
		Skip: '{v}',
		NotYet: '{v}',
		Note: '{v}',
		Args: 'argümanlar: {v}',
		NotRun: 'simüle edilmedi: {v}',
		Source: '{v}',
		Declared: '{v}',
		Inferred: '{v}',
		'Count.Args': '{v} argüman',
		'Count.Changes': '{v} değişiklik',
		'Count.CodeRead': '{v} sözleşmenin kodu okundu',
		'Count.Calls': '{v} çağrı',
		'Count.Statements': '{v} madde',
		'Count.Descriptors': '{v} ERC-7730 tanımlama dosyası',
		'Count.Generic': 'her çalıştırmada geçerli {v} sınırlama',
		'Count.Others': '{v} başka eylem, aşağıdaki adımlarda',
		Proceeds: 'satış geliri: {v}',
		'Text.Function': 'fonksiyon: {v}',
		'Text.Change': 'değişiklik: {v}',
		'Text.Selector': 'seçici: {v}',
		Abi: '{v}',
		'Count.TokenClaims': '{v} token öz beyanı',
		'Count.Consideration': 'ödenmesi istenen {v} kalem',
		'Count.ConsiderationToOfferer':
			'{@who|signer:bunlardan {v} tanesi size|observer:bunlardan {v} tanesi gönderene}',
		'Count.ConsiderationToOthers': 'bunlardan {v} tanesi başkalarına',
		'Count.FirstSeenBlocks': '{v} blok önce ilk kez görüldü; oluşturulma kaydı bulunamadı',
		'Text.PrimaryType': 'ana tür: {v}',
		InnerCall: 'Safe işlemi: {v}',
		SafeVersion: '{v}',
		Balance: 'bakiye değişikliği: {v}',
		BalanceUnread: '{v} bakiyesi okunamadı',
		'Count.AgeDays': 'bu bloktan {v} gün önce oluşturuldu',
		Payments: 'ödemeler: {v}',
		Gives: 'verilen: {v}',
		Control: 'devredilen: {v}',
		ControlWrite: '{v}',
		Allowances: 'her biri: {v}',
		Described: 'tanımlama dosyasına göre: {v}',
		Fields: '{v}',
		Undisplayed: '{v}',
		Compared: '{v}',
		Outcome: '{v}',
		NoCode: '{v} adresinin bu blokta kodu yok',
		CurrentNonce: 'Safe’in şu anki nonce’u: {v}',
		AuthorizationNonce: 'imzalı transfer nonce’u: {v}',
		'Party.Caller': 'yalnızca {v} adresi kullanabilir',
		'Time.UsableFrom': '{v} tarihinden itibaren kullanılabilir',
		'Count.Contracts': '{v} sözleşme',
		Precompile: 'precompile: {v}',
		'Text.UriHost': 'URI’nin alan adı: {v}',
		'Count.Threshold': 'gerekli onay sayısı: {v}',
		'Count.Owners': '{v} sahip',
		'Count.Specific':
			'{v|=0:bu isteğe özgü bilinmeyen nokta yok|one:bu isteğe özgü {v} bilinmeyen nokta|other:bu isteğe özgü {v} bilinmeyen nokta}',
		'Count.Cited':
			'{v|=0:hiçbiri genel bakışta anılmıyor|one:bunlardan {v} tanesi genel bakışta anılıyor|other:bunlardan {v} tanesi genel bakışta anılıyor}'
	},
	notRun: {
		NoNetwork: 'ağ seçilmedi',
		Pending: 'hâlâ çalışıyor',
		Failed: 'yapılamadı (bir okuma başarısız oldu ya da bir kontrol yarıda bırakıldı)',
		NotRunnable: 'çalıştırılabilecek bir çağrı değil',
		Inconclusive: 'sonucu belirlenemedi'
	},
	namedBy: {
		ElumeTable: 'fonksiyon ve argümanlar Elume fonksiyon tablosuyla okundu',
		SignatureDatabase: 'fonksiyon adı, herkese açık bir imza veritabanından tahmin edildi',
		ChannelAbi: 'fonksiyon ve argümanlar, bir kaynak kodu sağlayıcısının sunduğu ABI ile okundu',
		ReproducedAbi: 'fonksiyon ve argümanlar, burada yeniden üretilen kaynak koduyla okundu',
		ListedCode: 'fonksiyon ve argümanlar, Elume listesindeki bir sözleşmeyle okundu'
	},
	validation: {
		InsufficientFunds: 'gönderenin bakiyesi bunu karşılamıyor',
		Nonce: 'nonce değeri uyuşmuyor',
		GasLimit: 'gaz limiti çok düşük',
		Other: 'ağ bunu çalıştırmadan önce reddediyor'
	},
	skip: {
		BadSignature: 'imzadan imzalayan adres çıkarılamıyor',
		WrongNonce: 'nonce değeri uyuşmuyor',
		WrongChain: 'zincir uyuşmuyor',
		NonceOrCode: 'nonce değeri uyuşmuyor ya da imzalayan hesapta zaten başka bir kod var',
		NotDetermined: 'nedeni belirlenemedi',
		Other: 'nedeni için Ayrıntılı görünüme bakın'
	},
	notYet: {
		NoApprovalToPermit2:
			'{@who|signer:bu token için henüz Permit2 sözleşmesine harcama izni vermediniz|observer:gönderen bu token için henüz Permit2 sözleşmesine harcama izni vermedi}',
		NoApprovalToConduit:
			'satılan varlık için Seaport sözleşmesine (ya da conduit’e) henüz harcama izni verilmedi',
		NotOwner: 'imzalayan adres bunların sahibi değil',
		EarlierNonce: 'nonce’u daha önce gelen bir imza henüz kullanılmadı'
	},
	outcome: {
		NonceUsed: 'nonce’u zaten kullanıldı',
		Expired: 'imzanın süresi doldu',
		Skipped: 'yetkilendirme atlanıyor',
		DomainMismatch: 'domain ayırıcısı imzalanan değerle aynı değil',
		NotYetEffective: 'henüz yürürlüğe girmiyor',
		Refused: 'EntryPoint bunu reddediyor',
		Reverts: 'başarısız oluyor'
	},
	control: {
		Implementation: 'çalıştırılan kod',
		Owner: 'sahiplik',
		Owners: 'sahipler',
		Threshold: 'imza eşiği',
		Module: 'modüller',
		Guard: 'guard',
		FallbackHandler: 'fallback handler',
		Delegate: 'vekil yetkileri',
		Admin: 'yönetici yetkileri',
		Role: 'bir rol',
		Assets: 'varlıklar',
		Settings: 'ayarlar'
	},
	controlSlot: {
		SafeImplementation: 'uygulama sözleşmesi',
		Eip1967Implementation: 'uygulama sözleşmesi',
		Eip1967Admin: 'yönetici adresi',
		Eip1967Beacon: 'beacon sözleşmesi'
	},
	controlEvent: {
		OwnershipTransferred: 'sahiplik hakkı',
		OwnershipTransferStarted: 'sahip adayı',
		AdminChanged: 'yönetici adresi',
		Upgraded: 'uygulama sözleşmesi',
		BeaconUpgraded: 'beacon sözleşmesi',
		RoleGranted: 'rol yetkisi',
		RoleRevoked: 'rol yetkisi',
		AddedOwner: 'sahip listesi',
		RemovedOwner: 'sahip listesi',
		ChangedThreshold: 'imza eşiği',
		ChangedMasterCopy: 'uygulama sözleşmesi',
		EnabledModule: 'modül listesi',
		DisabledModule: 'modül listesi',
		ChangedGuard: 'guard adresi',
		ChangedFallbackHandler: 'fallback handler adresi'
	},
	condition: {
		InThisSimulation: 'bu simülasyonda',
		NotOnThisState: 'zincirin şu anki durumunda gerçekleşmiyor',
		IfUnitIsReceivedToken:
			'en az tutar, alınan tokenın biriminde okundu: bu ancak sözleşmenin parametresi de o birimdeyse doğrudur',
		AssetsBelongTo:
			'{@who|signer:bu varlıklar size değil, {hasAccount|true:{account|phrase:bu hesaba|other:{account} adresine}|false:başka bir hesaba} ait|observer:bu varlıklar gönderene değil, {hasAccount|true:{account|phrase:bu hesaba|other:{account} adresine}|false:başka bir hesaba} ait}',
		OnlyOnceExecuted:
			'imzalamak tek başına hiçbir şeyi değiştirmez; {hasKind|true:{kind}|false:hesap} bunu yürüttüğünde yürürlüğe girer',
		AsOfBlock: '{block} numaralı blokta',
		NoCodeAtThisBlock: 'bu adreste daha sonra bir sözleşme oluşturulabilir',
		RawUnits: 'ham birim: tokenın ondalık basamakları uygulanmadı',
		PerElumeList: 'ad ve ondalık basamaklar Elume token listesinden; token henüz okunmadı',
		OnlyWithZoneApproval:
			'yalnızca emri veren ya da {hasZone|true:{zone} adresinin|false:zone sözleşmesinin} izin verdiği biri gerçekleştirebilir',
		NotStatedWhetherSent:
			'yapıştırılan veride bunun gönderilip gönderilmediği ya da yalnızca imzalanıp imzalanmadığı belirtilmiyor',
		UsableUntil:
			'{never|true:imzanın süresi dolmaz|false:imza {time} tarihine kadar kullanılabilir}',
		AmountsDiffer: 'çıkan tutar, istenen tutardan biraz farklı',
		OnlyIfItBecomesEffective:
			'yalnızca imza yürürlüğe girdiğinde{hasReason|true: (şu an: {reason})|false:}',
		AcceptsAnyAmount: 'kabul ettiği en az tutar sıfır: geri dönen her tutar kabul edilir',
		FeesAside: 'ücretler hariç',
		PerChannelAbi: '{hasChannel|true:{channel}|false:bir kaynak} tarafından sunulan ABI ile okundu',
		PerChainDirectory: 'ağın adı ve coin’i bir zincir dizininin beyanı',
		DelegationStays:
			'çağrı başarısız oluyor, ancak yetki devri yine de yürürlüğe girer: hesap bundan sonra {hasDelegate|true:{delegate} adresindeki|false:yetki devredilen adresteki} kodu çalıştırır',
		AlreadyExpired: 'bu iznin süresi zaten doldu{hasAt|true: ({at})|false:}: izin kullanılamaz',
		AmountIsWholeBalance:
			'{@who|signer:bu, {you|true:o andaki bakiyenizin|false:ödeyenin o andaki bakiyesinin} tamamı{hasBlock|true: ({block} numaralı blok)|false:}|observer:bu, {you|true:gönderenin|false:ödeyenin} o andaki bakiyesinin tamamı{hasBlock|true: ({block} numaralı blok)|false:}}',
		PerTokenEvent:
			'{hasToken|true:{token} tokenının|false:tokenın} kendi olayına göre, durumu okunarak değil',
		SignInNoExpiration:
			'mesaj bir son kullanma zamanı belirtmiyor: oturumun belirtilmiş bir sonu yok',
		SignInDomainNotChecked:
			'belirttiği site yalnızca mesajın iddiası: hangi sitenin istediğini yalnızca cüzdan görür',
		SignInAccountNotSigner:
			'{@who|signer:mesaj giriş yapan hesap olarak {account} adresini belirtiyor, sizi değil|observer:mesaj giriş yapan hesap olarak {account} adresini belirtiyor, göndereni değil}'
	},
	note: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:Permit2, birçok uygulamanın ortak kullandığı bir izin sözleşmesidir: hesabınızdaki {asset} bakiyesini bir uygulama için yalnızca o uygulamaya verdiğiniz harcama izninin ya da imzaladığınız permit’in (öncekiler dahil) sınırları içinde aktarır.|observer:Permit2, birçok uygulamanın ortak kullandığı bir izin sözleşmesidir: gönderenin hesabındaki {asset} bakiyesini bir uygulama için yalnızca gönderenin o uygulamaya verdiği harcama izninin ya da imzaladığı permit’in (öncekiler dahil) sınırları içinde aktarır.}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:Universal Router, Uniswap takas yönlendiricisidir: tokenlarınızı yalnızca sizin gönderdiğiniz bir takas içinde ve yalnızca o takasın istediği kadar harcayabilir.|observer:Universal Router, Uniswap takas yönlendiricisidir: gönderenin tokenlarını yalnızca gönderenin kendi gönderdiği bir takas içinde ve yalnızca o takasın istediği kadar harcayabilir.}',
		MultiSendCallOnlyCallsOnly:
			'MultiSendCallOnly, Safe toplu çağrı aracıdır: yalnızca bu çağrıları sırayla yapar, Safe adına başka hiçbir kod çalıştırmaz.',
		CowRelayerOnlyForSettlement:
			'{@who|signer:Bu, CoW Protocol vault relayer sözleşmesidir: hesabınızdaki {asset} bakiyesini yalnızca imzaladığınız bir emir CoW tarafından gerçekleştirildiğinde aktarır.|observer:Bu, CoW Protocol vault relayer sözleşmesidir: gönderenin hesabındaki {asset} bakiyesini yalnızca gönderenin imzaladığı bir emir CoW tarafından gerçekleştirildiğinde aktarır.}'
	},
	noteShort: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:hesabınızdaki {asset} bakiyesini kendiliğinden almaz: onu yalnızca Permit2 içinde ayrıca izin verdiğiniz bir uygulama için (harcama izni ya da imzalı permit ile) ve orada verdiğiniz izin kadar aktarır|observer:gönderenin hesabındaki {asset} bakiyesini kendiliğinden almaz: onu yalnızca gönderenin Permit2 içinde ayrıca izin verdiği bir uygulama için (harcama izni ya da imzalı permit ile) ve gönderenin orada verdiği izin kadar aktarır}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:tokenlarınızı yalnızca sizin gönderdiğiniz bir takas içinde ve yalnızca o takasın istediği kadar harcayabilir|observer:gönderenin tokenlarını yalnızca gönderenin kendi gönderdiği bir takas içinde ve yalnızca o takasın istediği kadar harcayabilir}',
		MultiSendCallOnlyCallsOnly:
			'yalnızca bu çağrıları sırayla yapar, Safe adına başka hiçbir kod çalıştırmaz',
		CowRelayerOnlyForSettlement:
			'{@who|signer:hesabınızdaki {asset} bakiyesini yalnızca imzaladığınız bir emir CoW tarafından gerçekleştirildiğinde aktarır|observer:gönderenin hesabındaki {asset} bakiyesini yalnızca gönderenin imzaladığı bir emir CoW tarafından gerçekleştirildiğinde aktarır}'
	},
	revertKind: {
		ErrorString: 'sözleşmenin belirttiği neden {t}',
		CustomError: 'sözleşme {t} özel hatasıyla başarısız oluyor',
		Panic: 'sözleşmede panic oluşuyor ({t})',
		Halt: 'yürütme duruyor ({t})',
		NoData: 'sözleşme bir neden belirtmeden başarısız oluyor',
		Validation: '{t}',
		Other: '{t}'
	},
	codeRead: {
		Verified: 'Kod kontrol edildi: bu protokolün yayımladığı kodla aynı.',
		Rpc: 'Kod zincirden okundu.',
		Claim: 'Kod bilgisi üçüncü bir tarafın beyanı.'
	},
	known: {
		matches: 'Karşı taraf: {name} · kod yayımlandığı gibi',
		differs:
			'Elume bu adresi {name} olarak listeliyor, ancak burada okunan kod kayıttakinden farklı.',
		notRead: 'Karşı taraf: Elume listesindeki {name} · kodu bu kez kontrol edilmedi',
		noHash: 'Karşı taraf: Elume listesindeki {name} · karşılaştırılacak kayıtlı kod yok',
		source:
			'Karşı taraf kendini {name} olarak tanıtıyor · ad kaynak kodundan ({reproduced|true:kod burada yeniden üretildi|false:Sourcify beyanına göre})',
		onList:
			'Karşı taraf: {name} · adı {lists|=0:bir listeden|one:{names} listesinden|other:{names} listelerinden}; {hasPubs|true:{pubs} beyanı|false:listeyi yayımlayanın beyanı}'
	},
	tag: {
		Listed: '{matches|true:[listedeki protokol]|false:[listede, kodu farklı]}',
		NamedBySource: '[ad kaynak kodundan]',
		OnList: '[ad bir listeden]',
		Unnamed: '[Elume tanımıyor]'
	},
	tagNote: {
		Listed:
			'{matches|true:karşı taraf: Elume listesindeki bir protokol|false:karşı taraf: listede, ancak kodu farklı}',
		NamedBySource: 'karşı taraf: ad kaynak kodundan',
		OnList:
			'karşı taraf: adı {hasLists|true:{lists} listesinden|false:bir listeden} (yayımlayanın beyanı)',
		Unnamed: 'karşı taraf: Elume tarafından tanınmayan bir adres'
	},
	namedByChannel: 'fonksiyon ve argümanlar, {channel} tarafından sunulan ABI ile okundu',
	source:
		'{standing|Reproduced:kaynak kodunu {channel} sunuyor; kod burada yeniden üretildi|ChannelSays:kaynak kodunu {channel} sunuyor|NotFound:kaynak kodu bulunamadı|other:kaynak kodu kontrol edilmedi}',
	allowance: {
		token: '{unnamed|true:{at} adresindeki token|false:{symbol}}',
		expired: 'süresi doldu ({time})',
		never: 'süresi dolmaz',
		until: '{time} tarihine kadar'
	},
	compared: {
		same: 'Çıkarım: çalıştırmada {received} alındı; {argument} argümanı bu tokenın birimindeyse istenen en az tutar {least}{scaled|true: ({argument} argümanındaki {rawLeast} değeri aynı sayıdır, yalnızca tokenın ham birimiyle yazılmıştır)|false:}{hasShort|true:, yani {short} eksik kalır|false:}',
		other:
			'çalıştırmada {received} alındı: isteğin talep ettiği en az tutardan ({least}) {hasShort|true:{short} eksik|false:daha az}{scaled|true: ({argument} argümanındaki {rawLeast} değeri aynı sayıdır, yalnızca tokenın ham birimiyle yazılmıştır)|false:}'
	},
	controlWrite: {
		lead: '{byEvent|true:sözleşmenin yaydığı olaya göre: |false:}',
		of: '{@who|signer:{yours|true:hesabınızın|false:{account|phrase:bu hesabın|other:{account} adresinin}} {slot}|observer:{yours|true:gönderenin hesabının|false:{account|phrase:bu hesabın|other:{account} adresinin}} {slot}}',
		add: '{lead}{of}: {hasV|true:{v} eklenir|false:yeni bir üye eklenir}',
		remove: '{lead}{of}: {hasV|true:{v} çıkarılır|false:bir üye çıkarılır}',
		transfer:
			'{lead}{of} {state|both:{before} adresinden {after} adresine geçer|after:{after} adresine geçer|before:artık {before} adresine ait değil|other:devredilir}',
		grant: '{lead}{account}{hasV|true:, {v} adresine|false:} şu rolü verir: {role}',
		revoke: '{lead}{account}{hasV|true:, {v} adresinden|false:} şu rolü geri alır: {role}',
		change:
			'{lead}{of} {state|both:{before} değerinden {after} değerine değişir|after:{after} olur|before:artık {before} değil|other:değişir}',
		role: '{hasRole|true:{role}|false:adı belirtilmeyen bir rol}'
	},
	declaration: {
		descriptorRegistry:
			'{attested|true:çağrıyı tasdikli bir ERC-7730 tanımlama dosyası açıklıyor|false:çağrıyı resmî kayıt deposundaki, tasdik edilmemiş bir ERC-7730 tanımlama dosyası açıklıyor}',
		descriptorTemplate: 'ERC-20 şablonu çağrıyı seçicisinden okuyor',
		descriptorListedToken: 'tokenın adı bir token listesinde var ve ERC-20 şablonu çağrıyı okuyor',
		descriptorNone: 'bunun için kayıtlı bir ERC-7730 tanımlama dosyası yok',
		descriptorNotRead: 'hiçbir ERC-7730 tanımlama dosyası okunmadı',
		descriptor: 'bir ERC-7730 tanımlama dosyası',
		sourceReproduced: 'kaynak kodunu {channel} sunuyor ve kod burada yeniden üretildi',
		sourceChannel: 'kaynak kodunu {channel} sunuyor',
		sourceNotFound: 'yayımlanmış bir kaynak kodu bulunamadı',
		sourceNotChecked: 'kaynak kodu kontrol edilmedi',
		source: 'kaynak kodu',
		name: {
			ContractName: 'kaynak kodu ona {name} adını veriyor',
			SelfDeclared: 'kendini {name} olarak tanıtıyor',
			Ens: 'ENS adı {name}',
			KnownProtocol: 'adı {name}',
			ExplorerName: 'bir blok gezgini ona {name} adını veriyor (gezginin beyanı, kontrol edilmedi)'
		},
		nameOther: 'adı {name}',
		listsBlocked:
			'{n|one:{names} kara listesinde yer alıyor|other:{names} kara listelerinde yer alıyor}',
		listsOn: '{n|one:{names} listesinde yer alıyor|other:{names} listelerinde yer alıyor}',
		coverage: {
			OnNoList: 'kontrol edilen listelerin hiçbirinde yok',
			NotOnLoadedLists: 'yüklenen listelerde yok',
			NoListEnabled: 'etkin bir liste yok',
			Listed: 'bir listede yer alıyor'
		},
		coverageOther: 'bir listede yer alıyor',
		tokensNameThemselves:
			'{n|one:bir tokenın adı yalnızca tokenın kendisinden geliyor|other:{n} tokenın adı yalnızca tokenların kendilerinden geliyor}',
		explorerProfiles: 'bir blok gezgininde {n|one:bir adresin|other:{n} adresin} profili var',
		claims: '{n|one:üçüncü bir taraftan bir beyan|other:üçüncü taraflardan {n} beyan}',
		other: 'üçüncü taraflar bununla ilgili beyanlarda bulunuyor',
		namedReproduced:
			'{channel} tarafından sunulan ve burada yeniden üretilen kaynak kodu ona {name} adını veriyor',
		namedChannel: '{channel} tarafından sunulan kaynak kodu ona {name} adını veriyor',
		namedOther: '{clause}; kaynak kodu ona {name} adını veriyor'
	},
	inference: {
		which: '{hasCall|true:{call}. çağrı|false:çağrı}',
		callNamed: {
			ElumeTable: '{which}, Elume fonksiyon tablosuyla {name} olarak okunuyor',
			SignatureDatabase:
				'{which} {name} olarak kabul ediliyor; bu, herkese açık bir imza veritabanından bir tahmin',
			ChannelAbi: '{which}, {channel} tarafından sunulan ABI ile {name} olarak okunuyor',
			ReproducedAbi: '{which}, burada yeniden üretilen kaynak koduyla {name} olarak okunuyor',
			ListedCode: '{which}, Elume listesindeki bir sözleşmenin ABI’siyle {name} olarak okunuyor'
		},
		callNamedOther: '{which} {name} olarak okunuyor',
		aChannel: 'bir kaynak kodu sağlayıcısı',
		selectorUnderDelegatecall:
			'seçici, {signature} fonksiyonunun seçicisiyle aynı; gerçekte çalışan kod hedef adresin kodu',
		readFromSelector: 'çağrının ne yaptığı 4 baytlık seçicisinden okunuyor',
		requestKind: 'isteğin türü alanlarından okunuyor',
		runReading: 'çalıştırmanın olayları ve değişiklikleri pratik kurallarla okunuyor',
		other: '{n} başka çıkarım',
		own: 'Elume isteği kendi kurallarıyla okuyor'
	},
	head: {
		CallsFunction:
			'{hasFn|true:{hasTo|true:{to} adresindeki |false:}{fn} fonksiyonunu çağırır|false:{to|phrase:Bu satırın belirtmediği bir adresi|other:{to} adresini} çağırır}',
		CallsUnnamed:
			'{hasTo|true:{to} adresindeki adı bilinmeyen bir fonksiyonu|false:Adı bilinmeyen bir fonksiyonu}{hasSel|true: ({sel})|false:} çağırır',
		SendsValue:
			'{to|phrase:Bu satırın belirtmediği bir adrese|other:{to} adresine} yerel coin gönderir',
		SignsTypedDataInner: '{what} · {inner}',
		SignsTypedData:
			'{@who|signer:{hasVerifier|true:{verifier} için yapılandırılmış|false:Yapılandırılmış} veri imzalıyorsunuz (EIP-712{hasType|true:, tür: {type}|false:}){hasInner|true:; Safe işlemi: {inner}|false:}|observer:İmzalayan, {hasVerifier|true:{verifier} için |false:}yapılandırılmış veri imzalar (EIP-712{hasType|true:, tür: {type}|false:}){hasInner|true:; Safe işlemi: {inner}|false:}}',
		SignsMessage: '{@who|signer:Bir mesaj imzalıyorsunuz|observer:İmzalayan bir mesaj imzalar}',
		SignsRawHash:
			'{@who|signer:32 baytlık ham bir hash imzalıyorsunuz|observer:İmzalayan 32 baytlık ham bir hash imzalar}',
		FactsOnly: 'İsteğin belirttiği, okunan ya da hesaplanan bilgiler',
		RunReverts: 'Başarısız{hasWhy|true:: {why}|false:}',
		RunSucceedsPays: '{n} başka tarafa ödeme yapar',
		RunSucceedsNone:
			'{power|true:Bu işlemin kendisi hiçbir varlığı hareket ettirmez; sonrasında neye izin verdiği kartta {@who|signer:“İmzadan sonra”|observer:“İşlemden sonra”} satırında yer alır|false:{@who|signer:Başarılı; {other|true:{owner|phrase:bu hesabın bakiyelerinde|other:{owner} adresinin bakiyelerinde}|false:bakiyelerinizde} değişiklik yok|observer:Başarılı; {other|true:{owner|phrase:bu hesabın bakiyelerinde|other:{owner} adresinin bakiyelerinde}|false:gönderenin bakiyelerinde} değişiklik yok}}',
		RunSucceedsOther: 'Başarılı; {owner}: {list}',
		RunSucceedsList: 'Başarılı: {list}',
		RunNotRun: '{stopped|true:Yarıda kaldı|false:Çalıştırılmadı}{hasWhy|true:: {why}|false:}',
		NoRunForSignature: 'İmza simüle edilmez',
		NotEffectiveNow: '{full|true:Şu an yürürlüğe girmiyor: {why}|false:{x^}}',
		DeclaredDefault: 'üçüncü taraflar bununla ilgili beyanlarda bulunuyor',
		NothingDeclared: 'Hiçbir üçüncü taraf bununla ilgili bir beyanda bulunmuyor',
		NothingInferred: 'Elume burada çıkarım yapmıyor',
		SpecificNote: 'bu isteğe özgü {n} nokta',
		GenericNote: 'her çalıştırmada geçerli {n} sınırlama',
		SpecificUnknowns: 'Bu isteğin yaptıklarının bir kısmı belirlenemedi',
		NothingSpecific: 'Bu isteğe özgü bilinmeyen bir şey yok',
		NothingUnknown: 'Bilinmeyen bir şey yok'
	},
	overview: {
		each: 'her biri: {list}',
		manyMore: '{first} ve {more} token daha',
		manyOf:
			'{@who|signer:{owned|true:{owner|phrase:bu hesaptaki|other:{owner} adresindeki}|false:hesabınızdaki} {at|true:{list} bakiyeleri|false:{hasList|true:{list}|false:tokenlar}}|observer:{owned|true:{owner|phrase:bu hesaptaki|other:{owner} adresindeki}|false:gönderenin hesabındaki} {at|true:{list} bakiyeleri|false:{hasList|true:{list}|false:tokenlar}}}',
		many: '{@who|signer:{whom|you:Kendi adresinize|phrase:Bu satırın belirtmediği bir adrese|other:{whom} adresine} {unlimited|true:{of} için tutar sınırı olmadan harcama izni veriyorsunuz.|false:{of} için harcama izni veriyorsunuz.}|observer:Bu işlem, {of} için {whom|you:gönderenin kendi adresine|phrase:bu satırın belirtmediği bir adrese|other:{whom} adresine} {unlimited|true:tutar sınırı olmadan harcama izni verir.|false:harcama izni verir.}}',
		changesInAll: 'toplam {n} değişiklik',
		SendManyPays: '{pays}',
		SendManyEach: 'her biri: {list}',
		SendMany:
			'{@who|signer:{hasTo|true:{to|phrase:Bu satırın belirtmediği bir adrese|other:{to} adresine} {hasN|true:{n} ödeme hâlinde |false:}{hasTotal|true:toplam {total}|false:{asset}}|false:{hasN|true:{n} ödeme hâlinde {hasTotal|true:toplam {total}|false:{asset}}|false:{hasTotal|true:Toplam {total}|false:{asset}}}} gönderiyorsunuz.|observer:Bu işlem {hasTo|true:{to|phrase:bu satırın belirtmediği bir adrese|other:{to} adresine} |false:}{hasN|true:{n} ödeme hâlinde |false:}{hasTotal|true:toplam {total}|false:{asset}} gönderir.}',
		HandControl:
			'{@who|signer:{by|none:|yours:{whose^} üzerinden |other:{whose|phrase:{whose^} üzerinden|other:{whose} adresi üzerinden} }{target} sözleşmesinin kontrolünü {to|phrase:bu satırın belirtmediği bir adrese|other:{to} adresine} devrediyorsunuz{hasControl|true: (devredilen: {control})|false:}.|observer:{by|none:Bu işlem, |yours:Gönderen, kendi hesabı üzerinden |other:Bu işlem, {whose|phrase:{whose} üzerinden|other:{whose} adresi üzerinden} }{target} sözleşmesinin kontrolünü {to|phrase:bu satırın belirtmediği bir adrese|other:{to} adresine} devreder{hasControl|true: (devredilen: {control})|false:}.}',
		RunEmitsApproval:
			'{@who|signer:Çalıştırmada {hasSymbol|true:{symbol} tokenının|false:tokenın} kendi olayı{hasTarget|true: ({target})|false:}, {spender|phrase:bu satırın belirtmediği bir adrese|other:{spender} adresine} verdiğiniz {size|unlimited:sınırsız |amount:{amount} tutarındaki |other:}harcama iznini kaydediyor.|observer:Çalıştırmada {hasSymbol|true:{symbol} tokenının|false:tokenın} kendi olayı{hasTarget|true: ({target})|false:}, gönderenin {spender|phrase:bu satırın belirtmediği bir adrese|other:{spender} adresine} verdiği {size|unlimited:sınırsız |amount:{amount} tutarındaki |other:}harcama iznini kaydediyor.}',
		Unclear: 'Bu istekte ne yaptığını belirten hiçbir şey yok.',
		Batch: '{hasN|true:{n} çağrı|false:Birkaç çağrı}, bu sırayla:',
		DescribedCall:
			'Tanımlama dosyası bunu “{title}” olarak okuyor{hasFn|true: ({fn})|false:}{hasTo|true:; {to} adresine bir çağrı|false:}.',
		RunSucceeds:
			'{@who|signer:{state|count:Cüzdanınız: {n} değişiklik|list:Cüzdanınız: {list}|power:Bu işlemin kendisi hiçbir varlığı hareket ettirmez; sonrasında neye izin verdiği “İmzadan sonra” satırında yer alır.|other:Başarılı; bakiyelerinizde değişiklik yok.}|observer:{state|count:Gönderenin cüzdanı: {n} değişiklik|list:Gönderenin cüzdanı: {list}|power:Bu işlemin kendisi hiçbir varlığı hareket ettirmez; sonrasında neye izin verdiği “İşlemden sonra” satırında yer alır.|other:Başarılı; gönderenin bakiyelerinde değişiklik yok.}}',
		WhenExecuted:
			'{state|count:Yürütüldüğünde: {n} değişiklik|list:Yürütüldüğünde: {list}|power:Yürütüldüğünde bu işlemin kendisi hiçbir varlığı hareket ettirmez; sonrasında neye izin verdiği {@who|signer:“İmzadan sonra”|observer:“İşlemden sonra”} satırında yer alır.|other:Yürütüldüğünde okunan bir bakiye değişikliği yok.}',
		Reverts: '{hasWhy|true:Başarısız: {why}|false:Başarısız: sözleşme çağrıyı reddediyor (revert)}',
		OffChainSignature:
			'{@who|signer:{hasSpender|true:İmza, imzaladığınız anda çalıştırılmaz ve zincire gönderilmez; {spender} imzayı sonrasında kullanabilir (bkz. {@who|signer:“İmzadan sonra”|observer:“İşlemden sonra”}).|false:İmza, imzaladığınız anda çalıştırılmaz ve zincire gönderilmez.}|observer:{hasSpender|true:İmza, imzalandığı anda çalıştırılmaz ve zincire gönderilmez; {spender} imzayı sonrasında kullanabilir (bkz. {@who|signer:“İmzadan sonra”|observer:“İşlemden sonra”}).|false:İmza, imzalandığı anda çalıştırılmaz ve zincire gönderilmez.}}',
		Sentence: '{x^}.',
		NotSimulated:
			'{state|Pending:Simüle ediliyor…|Inconclusive:Çalıştırma yarıda kaldı: {why}|other:Simüle edilmedi: {why}}',
		MaySpendAllAbove:
			'{@who|signer:{spender^}, {sig|true:istediği zaman|false:izin geri alınana kadar istediği zaman} yukarıdaki {above} tokenın her biri için {owned|true:{owner|phrase:bu hesaptaki|other:{owner} adresindeki}|false:hesabınızdaki} bakiyenin tamamını alabilir{sig|true:. İzni geri almak bu imzayı kullanılmadan önce geçersiz kılmaz; imza ancak süresi dolduğunda ya da nonce’u kullanıldığında kullanılamaz hâle gelir|false:}.|observer:{spender^}, {sig|true:istediği zaman|false:izin geri alınana kadar istediği zaman} yukarıdaki {above} tokenın her biri için {owned|true:{owner|phrase:bu hesaptaki|other:{owner} adresindeki}|false:gönderenin hesabındaki} bakiyenin tamamını alabilir{sig|true:. İzni geri almak bu imzayı kullanılmadan önce geçersiz kılmaz; imza ancak süresi dolduğunda ya da nonce’u kullanıldığında kullanılamaz hâle gelir|false:}.}',
		MaySpendAllMore: '{first} ve diğerleri (toplam {total} token)',
		MaySpendAllUntilRevoked:
			'{@who|signer:{spender^}, {sig|true:istediği zaman|false:izin geri alınana kadar istediği zaman} {owned|true:{owner|phrase:bu hesaptaki|other:{owner} adresindeki}|false:hesabınızdaki} {list} bakiyelerinin tamamını alabilir{sig|true:. İzni geri almak bu imzayı kullanılmadan önce geçersiz kılmaz; imza ancak süresi dolduğunda ya da nonce’u kullanıldığında kullanılamaz hâle gelir|false:}.|observer:{spender^}, {sig|true:istediği zaman|false:izin geri alınana kadar istediği zaman} {owned|true:{owner|phrase:bu hesaptaki|other:{owner} adresindeki}|false:gönderenin hesabındaki} {list} bakiyelerinin tamamını alabilir{sig|true:. İzni geri almak bu imzayı kullanılmadan önce geçersiz kılmaz; imza ancak süresi dolduğunda ya da nonce’u kullanıldığında kullanılamaz hâle gelir|false:}.}',
		MaySpendUpToAbove:
			'{@who|signer:{spender^}, {owned|true:{owner|phrase:bu hesaptan|other:{owner} adresinden}|false:hesabınızdan} yukarıdaki {above} tokenın her birinden, o tokenın izin tutarına kadar alabilir.|observer:{spender^}, {owned|true:{owner|phrase:bu hesaptan|other:{owner} adresinden}|false:gönderenin hesabından} yukarıdaki {above} tokenın her birinden, o tokenın izin tutarına kadar alabilir.}',
		MayControl:
			'{@who|signer:{hasOwner|true:{owner^} kontrolü devrettiğinde, {controller} o andan itibaren|false:{controller^} bundan sonra} {hasT|true:{t|you:hesabınızı|phrase:bu hesabı|other:{t} adresini}|false:hesabınızı} kontrol edebilir{hasControl|true: (devredilen: {control})|false:}.|observer:{hasOwner|true:{owner^} kontrolü devrettiğinde, {controller} o andan itibaren|false:{controller^} bundan sonra} {hasT|true:{t|you:gönderenin hesabını|phrase:bu hesabı|other:{t} adresini}|false:gönderenin hesabını} kontrol edebilir{hasControl|true: (devredilen: {control})|false:}.}',
		MayActAsDelegate:
			'{@who|signer:{controller^} bundan sonra {hasWhere|true:{where} sözleşmesinde |false:}{hasWhose|true:{whose|you:adınıza|phrase:bu hesap adına|other:{whose} adresi adına}|false:adınıza} işlem yapabilir.|observer:{controller^} bundan sonra {hasWhere|true:{where} sözleşmesinde |false:}{hasWhose|true:{whose|you:gönderen adına|phrase:bu hesap adına|other:{whose} adresi adına}|false:gönderen adına} işlem yapabilir.}',
		MayRunAsAccount:
			'{@who|signer:{called|true:Yürütüldüğünde {code|phrase:bu satırın belirtmediği bir adresteki|other:{code} adresindeki} kod {hasOwner|true:{owner}|false:hesabınız} olarak çalışır: o hesabın yapabildiği her şeyi yapabilir, hesaptaki her şeyi aktarmak da buna dahildir.|false:{code|phrase:Bu satırın belirtmediği bir adresteki|other:{code} adresindeki} kod {hasOwner|true:{owner}|false:hesabınız} olarak çalışabilir: o hesabın yapabildiği her şeyi yapabilir, hesaptaki her şeyi aktarmak da buna dahildir.}|observer:{called|true:Yürütüldüğünde {code|phrase:bu satırın belirtmediği bir adresteki|other:{code} adresindeki} kod {hasOwner|true:{owner}|false:gönderenin hesabı} olarak çalışır: o hesabın yapabildiği her şeyi yapabilir, hesaptaki her şeyi aktarmak da buna dahildir.|false:{code|phrase:Bu satırın belirtmediği bir adresteki|other:{code} adresindeki} kod {hasOwner|true:{owner}|false:gönderenin hesabı} olarak çalışabilir: o hesabın yapabildiği her şeyi yapabilir, hesaptaki her şeyi aktarmak da buna dahildir.}}',
		MayFill:
			'{hasUntil|true:{until} tarihine kadar geçerli: bu emir|false:Bu emir} {hasVia|true:{via} adresi üzerinden |false:}gerçekleştirilebilir{hasGives|true:; gerçekleştiğinde {gives} alınır|false:}.',
		MayUseSignature:
			'{@who|signer:{hasSigner|true:{signer|you:İmzanız|phrase:Bu hesabın imzası|other:{signer} adresinin imzası}|false:İmzanız} daha sonra kullanılabilir.|observer:{hasSigner|true:{signer|you:Gönderenin imzası|phrase:Bu hesabın imzası|other:{signer} adresinin imzası}|false:Gönderenin imzası} daha sonra kullanılabilir.}',
		MayMoveEveryToken:
			'{@who|signer:{operator^}, {hasOwner|true:{owner} adresinin|false:hesabınızın} tuttuğu her {collection} token’ını, sonradan alınanlar dahil, onay geri alınana kadar taşıyabilir.|observer:{operator^}, {hasOwner|true:{owner} adresinin|false:gönderenin hesabının} tuttuğu her {collection} token’ını, sonradan alınanlar dahil, onay geri alınana kadar taşıyabilir.}',
		MayTransferWithSignature:
			'{by|payee:Yalnızca alıcı ({caller}) bu imzayı sunarak|caller:Yalnızca {caller} adresi bu imzayı sunarak|other:Bu imzayı elinde bulunduran herkes} {hasFrom|true:{from} tarihinden sonra {never|true:|false:ve }|false:}{never|true:|false:{until} tarihinden önce }{hasOwner|true:{owner|you:{@who|signer:hesabınızdan|observer:gönderenin hesabından}|phrase:bu hesaptan|other:{owner} adresinden} |false:}{to|you:{@who|signer:kendi adresinize|observer:gönderenin kendi adresine}|phrase:bu satırın belirtmediği bir adrese|other:{to} adresine} {hasWhat|true:{what}|false:tokenları} bir kez aktarabilir{never|true: (süresi dolmaz)|false:}.'
	},
	listNames: {
		'OFAC sanctions': 'OFAC yaptırımları',
		'Safe deployments': 'Safe sözleşmeleri',
		'Uniswap deployments': 'Uniswap sözleşmeleri'
	}
} satisfies BriefTemplates;
