/**
 * Basit görünümün Türkçe sözcükleri: resmin çevresindeki etiketler, ağ seçici, hata ekranları ve
 * araçlar. Cümlelerin kendisi çekirdeğin özetinden gelir (src/lib/brief/words.tr.ts).
 *
 * Ek kuralı: bir değerin (sembol, adres, ağ adı, tarih, sayı) hemen ardına ek gelmez; ek bir Türkçe
 * baş isme gelir ("{name} ağında", "{d} tarihine kadar", "{o} adresindeki"), ya da değer bir
 * etiketin ardında durur ("Son kullanılan: {name}"). Sayıdan sonra isim tekil kalır ("3 öğe").
 */
import { sayIn } from '#lib/locale/text/say.ts';
import type { SimpleMessages } from './types.ts';

export const simpleTr: SimpleMessages = {
	code: 'tr',
	mode: { label: 'Görünüm', simple: 'Basit', pro: 'Ayrıntılı' },
	// Ağ seçilmediğinde sayıdan sonra gelen biçim: "1 yerel coin".
	native: (s) => (s ? `${s} (bu ağın yerel coin’i)` : 'yerel coin'),
	nativeAlone: 'yerel coin',
	/** An array argument by its length ("3 items"). */
	arrayItems: (n) => sayIn('tr', '{n} öğe', { n }),
	tokenPending: 'bir token (adı okunuyor)',
	kindPlain: {
		Transaction: 'İşlem',
		'Typed data (EIP-712)': 'İmzalanacak mesaj',
		'Message (personal_sign)': 'İmzalanacak mesaj',
		'Raw signature (eth_sign)': 'İmzalanacak mesaj',
		'ERC-4337 user operation': 'Akıllı hesap işlemi',
		'Batch of calls (EIP-5792)': 'Toplu çağrı',
		'EIP-7702 authorization': 'EIP-7702 yetkilendirmesi'
	},
	backToSimple: 'Basit görünüme dön',
	safeLater: {
		revoke:
			'İmzanın kendisi hiçbir şeyi değiştirmez; Safe bu işlemi yürüttüğünde izin geri alınır.',
		grant:
			'İmzanın kendisi hiçbir şeyi değiştirmez; izin, Safe bu işlemi yürüttüğünde yürürlüğe girer.',
		control:
			'İmzanın kendisi hiçbir şeyi değiştirmez; kontrol, Safe bu işlemi yürüttüğünde devredilir.',
		moves:
			'İmzanın kendisi hiçbir şeyi değiştirmez; varlıklar, Safe bu işlemi yürüttüğünde transfer edilir.'
	},
	safe: 'Safe ',
	standing: {
		expired: (d) =>
			`Bu imzanın süresi doldu${d ? ` (son geçerlilik zamanı: ${d})` : ''}: zincirin şu anki durumunda artık kullanılamaz.`,
		nonceUsed:
			'Bu imzanın nonce’u zaten kullanılmış durumda: zincirin şu anki durumunda artık kullanılamaz.',
		// Çekirdeğin nedeni tekniktir: sade hâli "Dikkate değer noktalar" altında söylenir.
		notYet: (why) =>
			why ? `Bu imza henüz yürürlüğe girmiyor: ${why}.` : 'Bu imza henüz yürürlüğe girmiyor.',
		ignored: () => 'Ağ bu yetki devrini yok sayar: devir yürürlüğe girmez (nedeni aşağıda).',
		reasons: {
			NoApprovalToPermit2:
				'imzalayanın bu token için Permit2 sözleşmesine verdiği bir harcama izni yok',
			NoApprovalToConduit:
				'verilen kalemler için Seaport sözleşmesine (ya da conduit’e) verilmiş bir harcama izni yok',
			NotOwner: 'imzalayan bu kalemlerin sahibi değil',
			EarlierNonce: 'nonce’u daha önce gelen bir imza henüz kullanılmadı'
		},
		was: ' İmzanın içeriği: ',
		ifEffective: ' Yürürlüğe girseydi: ',
		caption: {
			Expired: 'süresi doldu: artık kullanılamaz',
			NonceUsed: 'nonce kullanıldı: artık kullanılamaz',
			NotYetEffective: 'henüz yürürlüğe girmiyor',
			Ignored: 'ağ bunu yok sayar'
		}
	},
	skipped: (w) =>
		({
			simulated: 'Bu kez simülasyon çalıştırılmadı (nedeni Ayrıntılı görünümde).',
			read: 'Bu kez zincirden hiçbir şey okunmadı (nedeni Ayrıntılı görünümde).',
			checked: 'Bu kez sözleşme kontrol edilmedi (nedeni Ayrıntılı görünümde).',
			rendered: 'Bu kez ERC-7730 tanımlama dosyası kullanılmadı (nedeni Ayrıntılı görünümde).'
		})[w],
	moreItems: (n) => `Bu istekte ${n} madde daha var`,
	fewer: 'Daha az göster',
	watch: 'Dikkate değer noktalar',
	moreArgs: (n) => `${n} argüman daha`,
	watchMore: (n) => `${n} tane daha`,
	means: 'Bunun anlamı',
	unsure: (n) => `Elume ${n} noktadan emin değil`,
	checking: 'Kontrol sürüyor: bu sonuç değişebilir.',
	howKnown: 'Elume bunu nereden biliyor?',
	failsCaption: 'Gerçekleşmeyecek',
	unglossedUnknown: (n) =>
		n === 1
			? 'Bunlardan birinin henüz sade bir anlatımı yok: Ayrıntılı görünüme bakın'
			: `Bunlardan ${n} tanesinin henüz sade bir anlatımı yok: Ayrıntılı görünüme bakın`,
	signingMovesNothing: 'imzanın kendisi hiçbir varlığı aktarmaz',
	noBrief:
		'Bu kaydın sade bir anlatımı yok: kayıt yapıldığında Elume çekirdeği böyle bir anlatım üretmiyordu.',
	unglossed: (n) => `Henüz sade bir anlatımı olmayan ${n} bulgu daha`,
	raw: {
		raw: 'Ham istek',
		reading: 'Elume okuması',
		label: 'Göster',
		formatted: 'Yapıştırılan içerik, kolay okunsun diye biçimlendirildi',
		expand: 'Genişlet',
		collapse: 'Daralt',
		copy: 'İsteği kopyala',
		typed: 'Yapılandırılmış veri, açılmış hâli',
		typedNote:
			'Aynı mesaj, yalnızca okunsun diye yeniden girintilendi: params içindeki yapılandırılmış veri metni ayrıştırılıp yeniden yazıldı.',
		copyTyped: 'Yapılandırılmış veriyi kopyala'
	},
	legend: {
		solid: 'düz çizgi: işlem bloğa eklendiğinde gerçekleşir',
		dashed: 'kesikli çizgi: daha sonra gerçekleşebilir'
	},
	flow: {
		label: 'Kim ne alıyor',
		you: 'Siz',
		yourAccount: 'Hesabınız',
		yourAsset: (s) => `Hesabınızdaki ${s}`,
		// `o`: "Safe 0x…" ya da yalnızca "0x…": baş isim "adres" ikisinde de okunur.
		ownedAsset: (o, s) => `${o} adresindeki ${s}`,
		someone: 'Bir adres',
		anyone: 'Emri gerçekleştiren taraf',
		newContract: 'Yeni sözleşme',
		canUse: 'harcayabilir',
		unlimited: 'sınırsız',
		upTo: (a) => `en fazla ${a}`,
		forever: 'bitiş tarihi yok',
		until: (d) => `${d} tarihine kadar`,
		once: 'bir kez',
		control: 'kontrol',
		signIn: 'giriş',
		signature: 'imza',
		call: 'çağrı',
		deploy: 'oluşturur',
		revoke: 'izin geri alınır',
		about: 'yaklaşık',
		atLeast: 'en az',
		nothingMoves: 'İmzaladığınızda cüzdanınızdan hiçbir şey çıkmaz.',
		nothingMovesAccount: 'O hesap işlemi yürüttüğünde hesaptan hiçbir şey çıkmaz.',
		hookBefore: 'takastan önce',
		hookAfter: 'takastan sonra',
		runsCode: 'o kodu kendi koduymuş gibi çalıştırır',
		items: (n, k) => (k ? `${n} kalem (${k} koleksiyon)` : `${n} kalem`),
		knownCaption: {
			listed: 'kod, kayıttakiyle aynı',
			differs: 'kod, kayıttakinden farklı',
			source: 'ad, kaynak kodundan',
			unnamed: 'Elume bu adresi tanımıyor'
		}
	},
	network: {
		ask: 'Bu istek bir ağ belirtmiyor: simüle etmek için bir ağ seçin',
		anyChain:
			'Bu yetkilendirmenin zincir kimliği 0: hesabın nonce değerinin eşleştiği her ağda geçerlidir. Simülasyon için bir ağ seçin',
		more: 'Daha fazla',
		fewer: 'Daha az',
		other: 'Diğer',
		chainId: 'Zincir kimliği',
		rpc: 'RPC URL’si (isteğe bağlı)',
		run: 'Simüle et',
		last: (name) => `Son kullanılan: ${name}`,
		useLast: (name) => `${name} ağında simüle et`,
		change: 'Değiştir',
		chosen: (name) => `Seçtiğiniz ağ: ${name}`,
		linked: (name) => `Açtığınız bağlantının belirlediği ağ: ${name}`,
		recorded: (name) => `Kayıttaki ağ: ${name}`,
		badChain: 'Zincir kimliği yalnızca rakamlardan oluşmalı',
		search: 'Ağı adıyla ya da zincir kimliğiyle bulun',
		noMatch: 'Bu adda bir ağ yok; ağın zincir kimliğini aşağıya girin',
		notListed: 'Listede yok mu? Ağın zincir kimliğini girin (cüzdanınızın ağ ayarlarında görünür).',
		loading: 'Ağların tam listesi yükleniyor; Elume listesindeki ağlar şimdiden aranabilir.',
		unreachable:
			'Ağların tam listesi yüklenemedi, bu yüzden yalnızca Elume listesindeki ağlarda aranıyor. Başka bir ağ için zincir kimliğini aşağıya girin.',
		closest: 'Tam olarak bu adda bir ağ yok; en yakın olanlar:',
		testnet: 'test ağı',
		notRuled: (name) =>
			`Elume, ${name} ağı için ayrı kurallar tanımlamıyor: simülasyon Ethereum ağının güncel kurallarıyla çalışır ve sonuçta bunu belirtir.`
	},
	failure: {
		known: {
			'Not valid JSON': {
				title: 'Bu istek eksik ya da bozuk',
				body: 'Cüzdandan kopyalanmış bir istek gibi başlıyor, ancak sonuna kadar okunamıyor. İsteği yeniden ve eksiksiz kopyalayın.',
				whole: true
			},
			'Not a request': {
				title: 'Bu bir istek değil',
				body: 'Elume, bir cüzdandan kopyalanan tek bir işlemi ya da imza isteğini okur: "method" alanı (yöntemin adı) metin olan tek bir JSON nesnesi.',
				whole: true
			},
			'Not a signature request': {
				title: 'Bu yöntem imza istemiyor',
				body: 'Sizden hiçbir şey imzalamanızı ya da göndermenizi istemiyor. Elume işlemleri, yapılandırılmış veri imzalarını, mesajları ve kullanıcı işlemlerini okur.'
			},
			'Malformed parameters': {
				title: 'Parametreler okunamadı',
				body: 'Yöntem tanındı, ama parametreleri eksik ya da biçimleri yanlış.'
			},
			'Not a request Elume reads': {
				title: 'Elume bu nesneyi tanımıyor',
				body: 'Nesnede "method" yok; bir işleme, toplu çağrıya (wallet_sendCalls), EIP-712 yapılandırılmış verisine, kullanıcı işlemine ya da dışa aktarılmış bir Safe işlemine de benzemiyor.',
				whole: true
			},
			'This batch of calls cannot be read': {
				title: 'Bu toplu çağrı okunamıyor',
				body: 'Bir cüzdanın toplu çağrısına (wallet_sendCalls) benziyor, ama bir bölümü hatalı.',
				whole: true
			},
			'More than one way to read it': {
				title: 'Bu nesne birden fazla şekilde okunabilir',
				body: 'Nesne ne tür bir istek olduğunu söylemiyor ve birkaç biçime uyuyor; bu yüzden Elume tahminde bulunmaz. İsteğin tamamını, "method" alanıyla birlikte yapıştırın.'
			},
			'Calldata only': {
				title: 'Bu yalnızca çağrı verisi',
				body: 'Verinin gönderileceği sözleşme adresi eksik ("to" ve "data" alanları olan bir işlem nesnesi gerekir). Bu adresi eklerseniz Elume veriyi bir işlem olarak okur; simüle etmek için imzalayanı da ("from") ekleyin.',
				whole: true
			},
			'A raw transaction': {
				title: 'Bu, imzalanmış ham bir işlem',
				body: 'İmzalanmış ham işlemler henüz okunamıyor. Bunun yerine cüzdandan kopyalanan işlem verisini (JSON) yapıştırın.'
			}
		},
		original: 'Ayrıntılar: orijinal metin (İngilizce)',
		to: 'Gönderileceği adres (sözleşme adresi)',
		from: 'İmzalayan (isteğe bağlı, simülasyon için)',
		wrap: 'İşlem olarak oku',
		badAddress: 'Bir adres 0x ve 40 onaltılık basamaktan oluşur',
		example: 'Örnek göster',
		selector: (s) => `Veri ${s} fonksiyon numarasıyla başlıyor.`,
		arg: (n) => `${n}. argüman`,
		decoded: (sig, from) =>
			`Kaynak: ${from}. Buna göre veri ${sig} olarak okunuyor (gönderildiği sözleşme bilinmeden gerçekte ne yaptığı bilinemez):`,
		standing: {
			Reproduced: 'burada yeniden üretilen sözleşme kaynak kodu',
			Channel: 'sözleşmenin yayımlanmış arayüzü',
			Database:
				'bir fonksiyon imzası veritabanı (aynı numara başka bir fonksiyonu da gösterebilir)',
			ListedCode: 'Elume listesindeki protokol kodu'
		},
		notRequest: {
			address: {
				title: 'Bu bir adres, istek değil',
				body: 'Tek başına bir adreste imzalanacak bir şey yoktur; bu yüzden burada okunacak bir şey yok.'
			},
			key: {
				title: 'Bu bir özel anahtara benziyor',
				body: '0x olmadan 64 onaltılık basamaktan oluşuyor; özel anahtarlar bu biçimde gösterilir. Bu bir özel anahtarsa hiçbir yere, buraya da yapıştırmayın: anahtar kimdeyse hesabı o kontrol eder. Elume hiçbir zaman özel anahtar istemez ve bunu hiçbir yere göndermedi.',
				lookup: 'Bu bir işlem hash’i: sorgula'
			},
			oddHex: {
				title: 'Bu onaltılık değer eksik',
				body: 'Onaltılık basamak sayısı tek, oysa her bayt iki basamak tutar: bir kısmı eksik. Yeniden ve eksiksiz kopyalayın.'
			},
			text: {
				title: 'Bu bir metin; cüzdandan kopyalanmış bir istek değil',
				body: 'Bir site sizden bu metni mesaj olarak imzalamanızı istiyorsa Elume onu o mesaj olarak okuyabilir.',
				signer: 'İmzalaması istenen hesap (adresiniz)',
				signerNamed:
					'Metinde bu adres geçiyor; imzalaması istenen başka bir hesapsa adresi değiştirin.',
				inspect: 'İmzalanacak mesaj olarak incele',
				developers:
					'Geliştiriciler için: bu ne JSON ne onaltılık veri ne işlem hash’i ne de bir blok gezgini bağlantısı.'
			},
			reads:
				'Elume şunları okur: cüzdandan kopyalanmış bir istek, bir işlem hash’i (0x ve 64 onaltılık basamak) ya da bir blok gezginindeki bir işlemin bağlantısı.'
		}
	},
	glossary: { close: 'Kapat', terms: 'Buradaki terimler:' },
	copyJson: 'Rapor JSON verisini kopyala',
	block: (n) => `${n} numaralı bloktan sonraki durum`,
	blockBefore: (b, i, p) =>
		i === 0
			? `${b} numaralı bloğun ilk işleminden hemen önceki durum${p ? `; üst blok ${p}` : ''}`
			: `${b} numaralı bloktaki ${i + 1}. işlemden (dizin ${i}) hemen önceki durum${p ? `; üst blok ${p}` : ''}`,
	jsonCopied: 'Kopyalandı',
	jsonWhat: 'rapor JSON verisi'
};
