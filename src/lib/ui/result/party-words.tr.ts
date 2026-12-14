/**
 * Türkçe: adım ①’deki tarafların, çağrının üç okumasının ve adım ⑤’teki özetlerin sözleri
 * (`party-words.ts` her dil için aynı kodla cümleyi seçer). `listName` ve `answered` kod olarak
 * kalır (listelenen bir protokolün adı `identity/name.tr.ts` üzerinden gelir).
 *
 * Bir yuvadan sonra ek yok: liste "{list} listesinde", blok "{block} numaralı blok", gün
 * "{day} tarihinde", sembol "{symbol} sembolüne", adres "{via} uygulama sözleşmesi". GoPlus
 * işaretleri o tarafın beyanıdır ve onun sözü olarak yazılır ("kimlik avı faaliyetlerine
 * karışmış": -miş burada üçüncü tarafın beyanını taşır); hiçbiri Elume’nin hükmü değildir.
 */
import { readable } from '#lib/format/amount.ts';
import { answeredDay } from './party-day.ts';
import type { PartyText } from './party-words.ts';

export const PARTY_TR = {
	tag: {
		ListedProtocol: 'Elume tablosunda {name} adıyla kayıtlı{hasCode|true: · {code}|false:}',
		OnBlockList: '{list} listesinde',
		OnAllowList: '{list} listesinde {label} adıyla geçiyor',
		OnTokenList: '{list} token listesinde{sym|true:, {symbol} olarak|false:}',
		OnNoList:
			'{any|false:kontrol edilen hiçbir listede yok|true:kontrol edilen {n} listenin hiçbirinde yok: {lists}}',
		ProviderFlag: '{provider}{day}: {flag}',
		Contract: 'sözleşme',
		NoCodeAtBlock: 'blokta kod yok',
		DelegatedAccount: 'yetki devredilmiş hesap (EIP-7702)',
		DeployedDaysBefore:
			'{pinned|true:bu bloktan {days} gün önce oluşturuldu|false:{days} gün önce oluşturuldu}',
		SourceReproduced: 'kaynak kodu burada yeniden üretildi',
		SourceByChannel: 'kaynak kodu: {channel}',
		SourceNotFound: 'kaynak kodu bulunamadı'
	},
	cardTag: {
		ListedProtocol: 'Elume tablosunda kayıtlı{hasCode|true: · {code}|false:}',
		OnAllowList: '{list} listesinde adı geçiyor'
	},
	tagTitle: {
		OnBlockList:
			'{publisher} tarafından yayımlanan bir kara liste: olgu, adresin bu listede bulunması',
		DeployedDaysBefore: 'profilin okunduğu {block} numaralı bloktan önce',
		OnNoList: 'etkin listelerin hiçbirinde yok',
		ListedProtocol:
			'Elume tablosu bu adresi bu zincirde bu adla kaydeder; kod kontrolü de kodunu kayıtlı kodla karşılaştırır: bu, hangi sözleşme olduğunu söyler, imzaladığınız şeyle ne yapacağını değil.',
		OnAllowList:
			'Bir protokolün kendi sözleşmeleri için yayımladığı liste: hangi sözleşme olduğunu söyler, imzaladığınız şeyle ne yapacağını değil.'
	},
	code: {
		Matches: 'kod kayıttaki gibi',
		Differs: 'kod farklı',
		NotRead: 'kod okunmadı',
		NoHashOnFile: 'kayıtlı hash yok'
	},
	listName: (title) => title,
	listSep: ', ',
	flagRecorded: ' (kayıt sırasında yanıtlandı{dated|true:, {day}|false:})',
	flagAnswered: ' ({dated|true:{day} tarihinde yanıtlandı|false:bugün yanıtlandı})',
	atBlock: '{block} numaralı blokta okundu',
	claimBy:
		'{by|GoPlus:GoPlus beyanına göre ({hasHost|true:{host}, |false:}kapalı kaynaklı bir hizmet)|other:Blockscout beyanına göre{hasHost|true: ({host})|false:}}',
	bytes: '{n} bayt',
	days: '{pinned|true:bu bloktan {d} gün önce|false:{d} gün önce}',
	daysTitle: '{block} numaralı bloktan önce',
	block: 'blok {n}',
	nonce: 'nonce {n}',
	txs: '{more|true:{n} ya da daha fazla işlem|false:{n} işlem}',
	list: {
		BlockList: '{list} listesinde (yayıncı: {publisher})',
		AllowList: '{list} listesinde {hasLabel|true:{label} adıyla |false:}geçiyor',
		TokenList: '{list} token listesinde{hasLabel|true:, {label} olarak|false:}'
	},
	notLoaded: 'okunamadı: {titles}',
	goplusCreated: '{n} kötü amaçlı sözleşme oluşturmuş',
	from: {
		kind: {
			Descriptor: 'bir ERC-7730 tanımlama dosyası',
			TokenList: 'ERC-20 şablonuyla birlikte bir token listesi',
			SelectorTemplate: 'seçiciye göre ERC-20 şablonu',
			AbiReproduced: 'burada yeniden üretilen kaynak kodu{named|true: ({channel})|false:}',
			Reproduced: 'burada yeniden üretilen kaynak kodu{named|true: ({channel})|false:}',
			AbiByChannel:
				'{named|true:{channel}|false:bir kaynak kodu sağlayıcısı} tarafından sunulan ABI; burada derlenmedi',
			ChannelWord:
				'{named|true:{channel}|false:bir kaynak kodu sağlayıcısı} tarafından sunulan ABI; burada derlenmedi',
			ListedCode: 'Elume listesindeki bir sözleşmenin ABI’si',
			SignatureDatabase:
				'seçiciyle eşleşen herkese açık bir imza veritabanı: parametre adı yok ve başka bir fonksiyon da aynı seçiciyi kullanıyor olabilir'
		},
		none: 'hiçbir kaynak adını vermiyor',
		via: '; {via} uygulama sözleşmesi üzerinden'
	},
	answered: (a, intl, recorded) => {
		const d = answeredDay(a, intl, recorded);
		const when =
			d === 'recorded'
				? 'kayıt sırasında'
				: recorded
					? `kayıt sırasında (${d})`
					: d === 'today'
						? 'bugün'
						: `${d} tarihinde`;
		return `${when} yanıtlandı; ${readable(a.after, intl).full} numaralı bloktaki durum değil`;
	},
	unlisted: 'kontrol edilen listelerin hiçbirinde olmayan {n} token daha',
	likeListed:
		'{kind|Same:sembol {list} listesindeki {symbol} ile aynı, adres farklı|CaseDiffers:sembol {list} listesindeki {symbol} sembolünden yalnızca büyük/küçük harfte ayrılıyor, adres farklı|HiddenCharacters:görünmeyen karakterler çıkarılınca sembol {list} listesindeki {symbol} ile aynı, adres farklı|LookAlike:sembol {list} listesindeki {symbol} sembolüne benziyor, adres farklı|other:sembol {list} listesindeki {symbol} sembolüne yakın, adres farklı}',
	disagree: '{list} listesinde {field} değeri {listed}; Elume tablosunda {elume}',
	gapReasons: {
		NotAnsweredYet: 'henüz yanıt gelmedi',
		NoAnswer: 'sağlayıcı yanıt vermedi',
		ErrorStatus: 'hata durumu döndü',
		RpcNull: 'RPC boş yanıt döndürdü',
		NoRecord: 'sağlayıcıda bu adresle ilgili kayıt yok',
		ChainNotCovered: 'bu zincir sağlayıcının kapsamı dışında',
		SwitchedOff: 'ayarlarda kapalı',
		SkippedForBudget: 'istek sayısını düşük tutmak için atlandı',
		NotRead: 'okunmadı',
		IdentifiedByCodeHash: 'sorgulanmadı (kod hash’iyle tanımlandı)',
		SignersOwnAccount: 'sorgulanmadı (imzalayanın kendi hesabı)'
	},
	gapReason: ': {reason}',
	proxyNames: 'uygulama sözleşmesine göre adı: {impl} · proxy kendine {proxy} diyor',
	claimant: {
		Erc7730Descriptor: 'ERC-7730 tanımlama dosyası',
		Attestation: 'Tasdik (ERC-8176)',
		SourceChannel: 'Kaynak kodu sağlayıcısı',
		TheToken: 'Token sözleşmesinin kendisi',
		ExplorerProfile: 'Blok gezgini profili',
		ElumeList: 'Elume listeleri',
		ChainDirectory: 'Zincir dizini',
		CowApi: 'CoW API',
		ListPublisher: 'Liste yayıncısı',
		GoPlus: 'GoPlus',
		ElumeInference: 'Elume çıkarımı',
		Other: 'Diğer kaynaklar'
	},
	profile: 'Adres profili',
	deployerOf: 'Oluşturan adresin profili',
	label: {
		kind: 'Tür',
		age: 'Oluşturulma',
		deployer: 'Oluşturan adres',
		activity: 'Etkinlik',
		balance: 'Bakiye',
		holdings: 'Varlıklar',
		name: 'Blok gezginindeki ad',
		mark: 'Blok gezgini etiketi',
		goplus: 'GoPlus',
		lists: 'Listeler',
		differences: 'İki kaynak bunu farklı tanımlıyor'
	},
	word: {
		contract: 'sözleşme',
		noCode: 'kod yok (bir hesap)',
		noCodeAtBlock: 'o blokta kod yok',
		deployerSender: 'oluşturan adres (oluşturma işlemini gönderen)',
		creatorInTx: 'oluşturmayı çalıştıran adres (işlemin içinde)',
		deployerPerSourcify: 'Sourcify: oluşturan adres (oluşturma işlemini gönderen)',
		creatorPerBlockscout: 'Blockscout: oluşturmayı çalıştıran adres',
		delegatedTo: 'yetki devredilen adres',
		goplusOff: 'ayarlarda kapalı',
		goplusPending: 'sorgulanıyor…',
		goplusNoFlag: 'yanıtında hiçbir işareti yok (yalnızca kaydı olanları işaretler)',
		goplusNoData: 'bu zincirde veri yok',
		onNoList: 'etkin listelerin hiçbirinde yok',
		notOnLoaded: 'okunan listelerin hiçbirinde yok',
		noListEnabled: 'etkin liste yok',
		listsLoading: 'listeler yükleniyor…',
		moreTokens: 've daha fazlası',
		atLeast: 'ya da daha fazla'
	},
	noProfile: 'Adres profili yok',
	gap: 'belirlenemedi',
	firstSeen: 'ilk işlem',
	why: 'neden',
	copy: 'Kopyala',
	goplusSays: 'GoPlus beyanı: ',
	goplusFlag: {
		Cybercrime: 'siber suça karışmış',
		MoneyLaundering: 'kara para aklamaya karışmış',
		FinancialCrime: 'finansal suça karışmış',
		DarkwebTransactions: 'dark web işlemleri yapmış',
		PhishingActivities: 'kimlik avı faaliyetlerine karışmış',
		StealingAttack: 'hırsızlık saldırılarına karışmış',
		BlackmailActivities: 'şantaja karışmış',
		Sanctioned: 'yaptırım listesine alınmış',
		Mixer: 'bir mixer (karıştırma hizmeti)',
		FakeKyc: 'sahte KYC işlemlerine karışmış',
		FakeToken: 'sahte tokenlara karışmış',
		FakeStandardInterface: 'standart bir arayüzü taklit etmiş',
		HoneypotRelatedAddress: 'honeypot’larla (alınabilen ama satılamayan tokenlar) bağlantılı',
		MaliciousMiningActivities: 'kötü amaçlı madenciliğe karışmış',
		GasAbuse: 'gazı kötüye kullanmış',
		Reinit: 'sözleşmeyi aynı adreste yeniden oluşturmaya (reinit) karışmış',
		BlacklistDoubt: 'kötü niyetli davranış şüphesi var'
	},
	views: {
		label: 'Aynı çağrı verisinin üç okuması',
		key: { descriptor: 'Tanımlama dosyası', abi: 'ABI', raw: 'Ham' },
		absent: {
			descriptor: 'tanımlama dosyası yok',
			abi: 'çözümleme için ABI yok',
			raw: 'çağrı verisi yok'
		},
		noDescriptor: {
			NoneRegistered: 'bunun için kayıtlı bir tanımlama dosyası yok',
			NoCodeAtAddress: 'bu zincirde bu adreste kod yok: hiçbir tanımlama dosyası uygulanmaz'
		},
		provenance: 'Adların kaynağı: ',
		registry: 'ERC-7730 kayıt deposu (registry)',
		official: 'resmî kayıt deposu',
		attested: 'tasdikli',
		unattested: 'tasdik edilmemiş',
		template: 'bir seçici şablonuyla',
		listed: '{by} token listesi ve ERC-20 şablonuyla',
		selector: 'Seçici',
		length: 'Uzunluk',
		hex: 'Veri',
		digest: 'Çağrı verisi özeti',
		showAll: '{n} baytın tümünü göster'
	},
	compare: {
		title: 'Özetler',
		term: {
			calldata: 'Çağrı verisi özeti (Calldata Digest, ERC-8213)',
			eip712: 'EIP-712 özeti (EIP-712 Digest)',
			domain: 'Domain hash’i (Domain Hash)',
			message: 'Mesaj hash’i (Message Hash)',
			erc191: 'İmzalama özeti (EIP-191)',
			userOpHash: 'userOpHash',
			authorization: 'EIP-7702 yetkilendirme hash’i'
		},
		hint: {
			calldata:
				'ERC-8213 standardını destekleyen bir cüzdan ya da donanım cüzdanı, kör imzalamada çağrı verisinin bu özetini gösterir; birebir eşleşmesi gerekir',
			eip712: 'Gerçekten imzalanan hash; tek bir hash gösteren bir cüzdan bunu göstermeli',
			domain:
				'Yapılandırılmış veriyi kör imzalayan donanım cüzdanları bunu “Domain hash” olarak gösterir; eşleşmesi gerekir',
			message:
				'Yapılandırılmış veriyi kör imzalayan donanım cüzdanları bunu “Message hash” olarak gösterir; eşleşmesi gerekir',
			erc191: 'EIP-191 önekiyle gerçekten imzalanan hash; bir hash gösteren cüzdan bunu göstermeli',
			userOpHash:
				'EntryPoint sözleşmesinin bu kullanıcı işlemi için hesapladığı hash; userOpHash gösteren bir cüzdan ya da bundler bunu göstermeli',
			authorization:
				'Bu yetkilendirme için gerçekten imzalanan hash; yetkilendirme hash’i gösteren bir cüzdan ya da donanım cüzdanı bunu göstermeli'
		},
		call: 'çağrı {n}',
		notComputed: 'hesaplanmadı',
		bytes: '{n} bayt'
	},
	claimMark: 'kendi beyanı',
	claimTitle: 'token sözleşmesinin kendi sembolü (symbol() yanıtı), bir listeden değil',
	listsLink: 'Listeler ve kaynaklar'
} satisfies PartyText;
