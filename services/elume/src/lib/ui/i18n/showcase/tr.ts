/**
 * Vitrinin Türkçe metinleri: giriş sayfası, /cases, /scan ve Lumen Code penceresi. Anahtarlar
 * en.ts ile aynıdır (showcase.spec.ts). Olayların bilgileri (ne olduğu, kayıp, ad) olay kaydının
 * (fixture) kendi metninin Türkçesidir: ekleme yok, değerlendirme yok; kimin neyi nerede
 * imzaladığı ve sonucunda ne olduğu söylenir.
 *
 * Ek kuralı: bir değerin (`${…}`, `{n}`) hemen ardına ek gelmez; ek bir Türkçe baş isme gelir
 * ("{hash} işlemi", "{block} numaralı blok") ya da değer bir etiketin ardında durur. Sayıdan
 * sonra isim tekil kalır ("{n} kalem", "40 NFT").
 */
import { localTime } from '../../../format/time.ts';
import type { ShowcaseMessages } from './en.ts';

const num = (n: number) => new Intl.NumberFormat('tr').format(n);
/** Sayfanın tamamında tek bir zaman biçimi (#lib/format/time.ts): okurun saat dilimi, UTC farkıyla. */
const dateTime = (iso: string) => localTime(Date.parse(iso) / 1000, 'tr');
const kib = (bytes: number) =>
	bytes < 1024
		? `${num(bytes)} bayt`
		: `${new Intl.NumberFormat('tr', { maximumFractionDigits: 1 }).format(bytes / 1024)} KiB`;

export const showcaseTr: ShowcaseMessages = {
	nav: { cases: 'Vakalar' },

	landing: {
		what: 'Cüzdanınızın imzalamanızı istediği şeyi sade bir dille görün.',
		scan: 'Tara',
		scanHint: 'Başka bir cihazın ekranında gösterilen bir isteği alın',
		privacy:
			'Cüzdan bağlantısı yok, anahtar yok; “İncele”, zinciri okumak için isteğin adreslerini gönderir',
		dataLink: 'Veriler nereye gidiyor',
		howTitle: 'Nasıl çalışır',
		steps: ['Cüzdanınızda kopyalayın', 'Yapıştırın ya da tarayın', 'Ne yaptığını görün'],
		principle:
			'Olgular, simülasyonlar, beyanlar ve çıkarımlar birbirinden ayrı tutulur; güvenlik hükmü verilmez.',
		examplesTitle: 'Örnekler',
		examples: [
			['send-usdc', 'USDC gönderimi'],
			['uniswap-swap', 'Uniswap üzerinde takas'],
			['bybit-2025', 'Bybit, 2025']
		] as [string, string][],
		allCases: 'Tüm vakalar',
		shelfIncidents: 'Geçmiş olaylar',
		shelfEveryday: 'Günlük işlemler'
	},

	cases: {
		metaTitle: 'Vakalar · Elume',
		description:
			'Bilinen imzalama olayları ve günlük işlemler: her birinde ham istek ve yanında, kaydedilmiş rapordan Elume okuması.',
		title: 'Vakalar',
		lede: 'Gerçek imza istekleri; her birinin yanında kaydedilmiş Elume okuması var. Kurgusal olanlar örnek olarak işaretlidir.',
		filters: 'Göster',
		filter: { everyday: 'Günlük', incident: 'Olaylar' },
		open: 'Aç',
		example: 'Örnek (kurgusal)',
		/** A card's accessible name: its title, the example badge, its line and its date, apart. */
		cardLabel: (title: string, example: string | null, line: string, when: string | null) =>
			`${title}${example ? ` (${example})` : ''}: ${line}${when ? ` ${when}.` : ''}`,
		back: 'Tüm vakalar'
	},

	case: {
		metaTitle: (title: string) => `${title} · Elume vakaları`,
		recordingTitle: 'Bu kayıt',
		rawTitle: 'İmzalandığı hâliyle istek',
		rawSub:
			'Cüzdandan imzalanması istenen içeriğin tam kendisi. Belirli bir cüzdanın bunu nasıl gösterdiği burada kayıtlı değil.',
		rawVerbatim: 'İmzalandığı gibi',
		rawUnfold: 'İsteğin tamamını göster',
		rawFold: 'Yeniden daralt',
		rawUnfolded: 'Yapılandırılmış veri, açılmış hâli',
		rawUnfoldedNote:
			'Aynı mesaj, yalnızca okunsun diye yeniden girintilendi: params[1] ayrıştırılıp yeniden yazıldı.',
		elumeTitle: 'Elume ne gösteriyor',
		elumeSub:
			'Anında açılsın diye kaydedildi; “Aynı blokta yeniden çalıştır” isteği zinciri canlı okuyarak şimdi yeniden çalıştırır.',
		mode: 'Görünüm',
		simple: 'Basit',
		pro: 'Ayrıntılı',
		sourcesTitle: 'Kaynaklar ve ayrıntılar',
		happenedTitle: 'Ne oldu',
		usedForTitle: 'Kullanım amacı:',
		/** After a bold label that ends in a colon (none after a full-width one). */
		labelGap: ' ',
		fields: {
			date: 'Tarih',
			who: 'Olay',
			chain: 'Zincir',
			loss: 'Kayıp',
			noLoss: 'Olay kaydında belirtilmiyor',
			sources: 'Kaynaklar',
			tx: 'İşlem',
			attribution: 'Olayla bağlantısının dayanağı'
		},
		attribution: {
			published: 'işlemi yayımlayan bir kaynak; işlem zincirde doğrulandı',
			matched: 'tarih, token ve tutar eşleşmesi; bu işlemi yayımlayan bir kaynak yok',
			weak: 'yalnızca ay, token, tür ve yaklaşık büyüklük eşleşmesi; bu işlemi yayımlayan bir kaynak yok'
		} as Record<string, string>,
		readingShows: 'Elume okumasında görünenler:',
		readingMissing: (titles: string[]) =>
			`Bu kayıtlı okumada yer almayanlar: ${titles.map((t) => `“${t}”`).join(', ')}.`,
		readingNote:
			'Bu satırlar olaydan sonra seçildi. Yeni bir saldırı başka bir şeye dayanabilir, sıradan istekler de aynı satırları gösterebilir: Elume betimler, hüküm vermez.',
		devTitle: 'Geliştiriciler için: bu istek nasıl yeniden oluşturuldu',
		rebuild: 'Yeniden oluşturma kontrolü',
		signerNote: 'İmzalayan',
		notKnowable: 'İsteğin tek başına söyleyemedikleri',
		sourceOf: 'Kaynak',
		/** The recording's source line, in these words (#lib/ui/showcase/source.ts). */
		source: {
			corpus: (name: string, entry: string | null) =>
				`Elume test derlemi (${name}${entry ? `, kayıt ${entry}` : ''})`,
			examples: (note: string | null) =>
				`Elume örnekleri${note ? ` (${note === 'constructed' ? 'kurgusal' : note.replace(/^adversarial /, 'zorlayıcı test örneği ')})` : ''}`,
			mined: (hash: string, block: number) =>
				`bloğa eklenmiş ${hash} işlemi (${num(block)} numaralı blok); gönderenin cüzdanının gönderdiği eth_sendTransaction isteği olarak yeniden oluşturuldu`,
			permit2: (hash: string, block: number) =>
				`${hash} Universal Router işlemindeki PERMIT2_PERMIT komutu (${num(block)} numaralı blok); sahibinin imzaladığı yapılandırılmış veri olarak yeniden oluşturuldu; taşıdığı imza burada yeniden doğrulanmadı`,
			filled: (hash: string, block: number, file: string) =>
				`${hash} işleminde gerçekleşti (${num(block)} numaralı blok); kaynak: ${file}`,
			join: (a: string, b: string) => `${a}; ${b}`
		},
		constructed: 'Derlemdeki kurgusal bir örnek; zincirde görülmüş bir istek değil.',
		recorded: (when: string) => `Kayıt zamanı: ${dateTime(when)}`,
		/** "About this recording", in plain words: when, at which block, and that it can be re-run on the same block. */
		recordingPlain: (when: string, block: number | null, tx: boolean) =>
			`Bu rapor ${dateTime(when)} tarihinde${block != null ? `, zincirin ${tx ? `${num(block)} numaralı blokta bu işlemden hemen önceki` : `${num(block)} numaralı bloktaki`} durumuna göre` : ''} kaydedildi. “Aynı blokta yeniden çalıştır” aynı isteği şimdi, aynı blokta yeniden kontrol eder.`,
		techTitle: 'Teknik ayrıntılar',
		engineWords: (version: string, deadline: string, requests: string) =>
			`elume-core ${version}, sunucuda çalıştığı gibi çalıştırıldı (kaynak kodu burada derlenmedi: kaynak kodu sağlayıcısının doğrulaması kullanıldı); süre sınırı ${deadline} sn, en fazla ${requests} istek`,
		stateTx: (block: number, index: number) =>
			`bu işlemden hemen önceki durum (${num(block)} numaralı bloktaki ${num(index)} numaralı işlem)`,
		stateBlock: (block: number, missing: number) =>
			missing
				? `${num(block)} numaralı bloğun başındaki durum; bu işlemden önceki ${num(missing)} işlem uygulanmadan`
				: `${num(block)} numaralı bloğun başındaki durum`,
		stateAfter: (block: number) => `${num(block)} numaralı bloktan sonraki durum`,
		stateNone: 'zincir durumu okunmadı',
		contractsNow:
			'Bu okumadaki sözleşme bilgileri (adlar, kaynak kodları, bir proxy sözleşmesinin hangi kodu çalıştırdığı) o blokta değil, zincirin bugünkü durumunda okundu.',
		notIncidentPosition: 'olayın kendi zincir durumu değil',
		aboutRecording: 'Bu kayıt hakkında',
		whyNoTx: (method: string, chain: string) =>
			`Elume tarafından sorgulanan düğüm, ${chain} ağında bu işlem için ${method} çağrısına null yanıtı verdi; bu yüzden işlemden hemen önceki durum okunamadı ve vaka, işlemin bloğunun başındaki durum üzerinde kaydedildi.`,
		whyPartial: (n: number, hosts: string[]) =>
			`Bu bloğun yürütme izi için sorgulanan düğümler${hosts.length ? ` (${hosts.join(', ')})` : ''} izi veremedi; bu yüzden bloktaki daha önceki ${num(n)} işlem bu duruma uygulanmadı.`,
		whyOther: 'Olayın kendi zincir durumu kullanılamadı; çekirdeğin belirttiği neden aşağıda.',
		original: 'Çekirdeğin orijinal metni (İngilizce)',
		engine: 'Motor',
		runLive: 'Aynı blokta yeniden çalıştır',
		runLiveHint:
			'Aynı isteği şimdi yeniden simüle eder: zinciri aynı blokta (aynı işlemden hemen önce) canlı okur, bu kayıttan değil.',
		showCode: 'Başka bir cihaza gönder',
		copyRequest: 'İsteği kopyala',
		copied: 'Kopyalandı',
		notRecorded: 'Bu vakanın henüz kaydedilmiş bir raporu yok.',
		failed: (why: string) => `Kaydedilmiş rapor okunamadı: ${why}`
	},

	scan: {
		metaTitle: 'İstek taraması · Elume',
		description:
			'Başka bir ekrandaki imza isteğini Lumen Code ile alın, ardından inceleyin. Kamera görüntüsü bu sayfadan hiç çıkmaz.',
		title: 'İstek taraması',
		back: 'Geri',
		lede: 'Kamerayı başka bir cihazın gösterdiği koda tutun. Görüntü yalnızca bu sayfada okunur ve hiçbir yere yüklenmez.',
		privacyTitle: 'Kamera açılmadan önce',
		privacy: [
			'Tarayıcınız kamera izni isteyecek. Elume kamerayı yalnızca diğer ekrandaki kodu okumak için kullanır.',
			'Her şey bu sayfanın içinde çözümlenir. Ne görüntü ne de isteğin tek bir baytı bir yere gönderilir.',
			'Alınan metin önce size gösterilir. Siz istemeden hiçbir şey incelenmez.'
		],
		start: 'Kamerayı aç',
		fromFile: 'Video dosyası kullan',
		fromFileHint: 'Bir Lumen Code’un ekran kaydı ya da telefonla çekilmiş videosu.',
		stop: 'Durdur',
		again: 'Yeniden tara',
		starting: 'Kamera açılıyor…',
		aim: 'Kamerayı koda tutun. Kodun tamamı görüntüde kalsın; eğik tutmaktansa yaklaştırmak daha iyi sonuç verir.',
		seen: 'Kod bulundu: alınıyor…',
		notSeen: 'Kod aranıyor…',
		progress: (got: number, need: number | null) =>
			need
				? `Yaklaşık ${num(need)} paketten ${num(got)} tanesi alındı`
				: `${num(got)} paket alındı, boyut bekleniyor`,
		percent: (p: number) => `%${p}`,
		restarted:
			'Dosya doğrulamadan geçmedi, bu yüzden aktarım kendiliğinden yeniden başladı (nadiren olur).',
		stats: (frames: number, ms: number) => `${num(frames)} kare okundu · kare başına ${ms} ms`,
		denied:
			'Kamera izni verilmedi. İzni tarayıcının site ayarlarından verebilir ya da kaydedilmiş bir video kullanabilirsiniz.',
		noCamera: 'Kamera bulunamadı. Bunun yerine kaydedilmiş bir video kullanabilirsiniz.',
		unsupported:
			'Bu tarayıcı burada kamera açamıyor (sayfanın https ya da localhost üzerinden açılması gerekir). Bunun yerine kaydedilmiş bir video kullanabilirsiniz.',
		failedCamera: (why: string) => `Kamera açılamadı: ${why}`,
		receivedTitle: 'Alınan içerik',
		receivedLede:
			'Gelen içerik tam olarak bu. Göndermek istediğiniz istek olduğunu kontrol edin, ardından inceleyin.',
		receivedMeta: (method: string, bytes: number, name: string) =>
			`${method} · ${kib(bytes)}${name ? ` · gönderilen ad: “${name}”` : ''}`,
		settings: (chain?: string, at?: string) =>
			[chain ? `zincir: ${chain}` : '', at ? `durum: ${at}` : ''].filter(Boolean).join(' · '),
		inspect: 'Bu isteği incele',
		refusedTitle: 'Bu bir imza isteği değil',
		problem: {
			empty: 'Hiçbir şey alınmadı.',
			'too-large': (bytes: number) =>
				`Gönderen tarafın bildirdiği boyut ${kib(bytes)}; bir istek en fazla 1 MiB olabileceği için alınmadı.`,
			'not-text': 'Gelen içerik UTF-8 metin değil; bu yüzden bir JSON-RPC isteği de değil.',
			'not-json': 'Gelen içerik metin, ama JSON değil.',
			'not-request': 'Gelen içerik JSON, ama bir JSON-RPC isteği değil ("method" yok).',
			method: (method: string) =>
				`“${method}”, Elume tarafından okunan imza yöntemlerinden biri değil (eth_sendTransaction, eth_signTypedData_v4, personal_sign, eth_sendUserOperation…).`,
			params: 'İstekte okunacak params yok.'
		},
		helpTitle: 'Buraya nasıl istek gönderilir',
		help: [
			'Başka bir cihazda Elume üzerinde bir vaka açın ve “Başka bir cihaza gönder” düğmesine basın.',
			'Ya da lumencode.link/send adresini açın, istek metnini yapıştırın ve kodunu gösterin.',
			'Masaüstünden telefona da aynı şekilde: kodu bilgisayarda gösterin, bu sayfayı telefonda açın.'
		],
		sendLink: 'lumencode.link/send',
		protocol: 'Lumen Code açık bir protokoldür (MIT); bu sayfa onun referans alıcısını kullanır.'
	},

	show: {
		title: 'Lumen Code olarak göster',
		lede: 'Lumen Code, verileri bir ekrandan bir kameraya, renkli hücrelerden oluşan hareketli bir ızgarayla aktarır. Başka bir cihazda elume.dev/scan adresini açın ve kamerasını buraya tutun: istek ağ bağlantısı ve hesap gerekmeden ulaşır.',
		close: 'Kapat',
		paused: 'Duraklatıldı',
		pause: 'Duraklat',
		resume: 'Sürdür',
		size: (bytes: number) => `${kib(bytes)} gönderiliyor`,
		reduced: 'Kod hareket eder: veriyi bu şekilde taşır. Yalnızca bu pencere açıkken çalışır.',
		failed: 'Bu istek, burada kod olarak gösterilemeyecek kadar büyük.'
	},

	items: {
		'bybit-2025': {
			title: 'Bybit soğuk cüzdanı',
			verb: 'Safe işlemi',
			asset: 'Safe’in kendisi',
			line: 'Başka bir sözleşmeye DELEGATECALL yapan bir Safe işlemi: o sözleşmenin kodu, bu çağrıda Safe’in kendisi olarak çalışır.',
			usedFor: null,
			happened:
				'İmzalayanlar ele geçirilmiş bir Safe{Wallet} arayüzünde sıradan bir transfer gördü ve saldırganın sözleşmesine DELEGATECALL yapan bir SafeTx imzaladı; bu sözleşmenin transfer() fonksiyonu Safe’in uygulama sözleşmesini değiştirdi ve cüzdan boşaltıldı.',
			loss: 'yaklaşık 1,4–1,5 milyar ABD doları',
			name: 'Bybit soğuk cüzdanı',
			cardTitle: 'Bir Safe’in kodu değiştirildi · Bybit 2025',
			cardLine:
				'İmzalayanlar sıradan bir transferi onayladıklarını sandı; imza ise başka bir kodun çoklu imza cüzdanının tamamını ele geçirmesini sağladı.'
		},
		'curve-dns-approve-2022': {
			title: 'Curve ön yüzünün ele geçirilmesi',
			verb: 'Harcama izni',
			asset: 'USDC',
			line: 'Projenin ele geçirilmiş web sitesinin istediği sınırsız bir USDC harcama izni.',
			usedFor: null,
			happened: 'Saldırganın sözleşmesine verilen sınırsız bir USDC harcama izni.',
			loss: 'yaklaşık 570.000 ABD doları',
			name: 'Curve ön yüzünün ele geçirilmesi (sınırsız harcama izni)',
			cardTitle: 'Yabancı bir adrese sınırsız USDC erişimi · Curve 2022',
			cardLine: 'Ele geçirilmiş bir web sitesi sınırsız bir harcama izni istedi.'
		},
		'pepe-permit2-batch-2024': {
			title: 'Permit2 toplu imzası (PEPE, APU)',
			verb: 'Permit imzası',
			asset: 'PEPE, APU',
			line: 'Zincir dışı tek bir imza: iki token için süresi dolmayan, sınırsız Permit2 harcama izinleri.',
			usedFor: null,
			happened:
				'En yüksek tutarlarla ve en geç son geçerlilik zamanlarıyla saldırganın adresine verilen bir Permit2 PermitBatch imzası. Bu adresin 20957741 numaralı bloktan (olay işleminin bloğu) önce kodu yoktu, bu bloktan sonra ise orada bir sözleşme var: rapor bir önceki blokta (üst blok) “kod yok” sonucunu okur ve bu, o andaki durum için doğrudur.',
			loss: 'yaklaşık 1,39 milyon ABD doları',
			name: 'Permit2 PermitBatch kimlik avı (PEPE, APU)',
			cardTitle: 'Tek imza, iki token için bitiş tarihi olmayan izin · PEPE 2024',
			cardLine:
				'Zincir dışı bir imza, başka bir adrese her iki token bakiyesinin tamamını bitiş tarihi olmadan aktarma izni verir.'
		},
		'kevin-rose-seaport-2023': {
			title: 'Kevin Rose Seaport emri',
			verb: 'Emir imzası',
			asset: '{n} kalem',
			line: '{n} kalemi neredeyse karşılıksız veren tek bir Seaport emri.',
			usedFor: null,
			happened: 'Toplamda 0,001 ETH karşılığında 40 NFT ve WETH sunan tek bir Seaport 1.1 emri.',
			loss: 'yaklaşık 1,1–2 milyon ABD doları değerinde NFT',
			name: 'Kevin Rose Seaport emri',
			cardTitle: 'Neredeyse karşılıksız {n} kalem · Kevin Rose 2023',
			cardLine: 'Bir pazar yeri emri, kalemleri neredeyse hiçbir karşılık almadan verir.'
		},
		'bayc-instagram-transfer-2022': {
			title: 'Bored Ape Instagram kimlik avı',
			verb: 'Gönderim',
			asset: 'bir NFT',
			line: 'Projenin Instagram hesabından paylaşılan bir kimlik avı bağlantısında imzalanan sıradan bir NFT transferi.',
			usedFor: null,
			happened: 'Mağdurlar NFT’lerini saldırgana kendileri gönderdi (safeTransferFrom).',
			loss: 'yaklaşık 2,8 milyon ABD doları',
			name: 'Bored Ape Instagram kimlik avı',
			cardTitle: 'Doğrudan yabancı bir adrese gönderilen NFT · BAYC 2022',
			cardLine: 'Kimlik avı bağlantısında imzalanan sıradan bir transfer.'
		},
		'eip7702-batch-approve-2025': {
			title: 'EIP-7702 toplu harcama izni',
			verb: 'Harcama izni ×{n}',
			asset: '{n} token',
			line: 'İmzalayanın yetki devredilmiş kendi hesabına giden ve {n} sınırsız harcama izni veren tek bir işlem.',
			usedFor: null,
			happened:
				'Mağdurun EIP-7702 ile yetki devredilmiş kendi hesabına (MetaMask delegator sözleşmesi) giden tek bir işlem, saldırgana toplu olarak 10 sınırsız harcama izni verdi (dokuz approve ve bir increaseAllowance çağrısı, her biri başka bir token için).',
			loss: 'yaklaşık 146.000 ABD doları',
			name: 'EIP-7702 toplu harcama izni kimlik avı',
			cardTitle: 'Tek seferde {n} sınırsız harcama izni · 2025',
			cardLine:
				'İmzalayanın kendi hesabına giden tek bir işlem, yabancı bir adrese {n} token için aktarma izni verir.'
		},
		'radiant-2024-arbitrum': {
			title: 'Radiant Capital (Arbitrum)',
			verb: 'Safe işlemi',
			asset: 'bir protokol sözleşmesi',
			line: 'Borç verme havuzunun addresses provider sözleşmesinin sahipliğini devreden bir Safe işlemi.',
			usedFor: null,
			happened:
				'Kötü amaçlı yazılım imzalayanların ekranında sıradan bir işlem gösterdi; donanım cüzdanları ise borç verme havuzunun addresses provider sözleşmesinin sahipliğini saldırganın sözleşmesine devreden bir SafeTx imzaladı. Bu sözleşme ardından havuzu yükseltti.',
			loss: 'yaklaşık 50 milyon ABD doları (BNB Chain dahil)',
			name: 'Radiant Capital (Arbitrum)',
			cardTitle: 'Bir protokolün sahipliği devredildi · Radiant 2024',
			cardLine:
				'Sıradan bir Safe işlemi olarak imzalanan bu işlem, bir sözleşmeyi yeni bir sahibe devreder.'
		},
		'venus-update-delegate-2025': {
			title: 'Venus kullanıcısı (updateDelegate)',
			verb: 'Vekil ataması',
			asset: 'bir borç pozisyonu',
			line: 'Başka bir adresin, imzalayanın borç pozisyonu üzerinde işlem yapmasına izin veren tek bir çağrı.',
			usedFor: null,
			happened:
				'Ele geçirilmiş bir istemci, bir redeem çağrısını updateDelegate(attacker, true) çağrısıyla değiştirdi; böylece saldırgan bu pozisyonu teminat göstererek borç alabildi ve pozisyonu boşalttı.',
			loss: 'yaklaşık 13,5 milyon ABD doları',
			name: 'Venus kullanıcısı (updateDelegate)',
			cardTitle: 'Yabancı bir adres borcunuz üzerinde işlem yapabilir · Venus 2025',
			cardLine:
				'Tek bir çağrı, başka bir adresin bir borç verme protokolünde sizin adınıza işlem yapmasına izin verir.'
		},
		'send-usdc': {
			title: 'USDC gönderimi',
			verb: 'Gönderim',
			asset: 'USDC',
			line: 'Başka bir adrese stablecoin transferi.',
			usedFor:
				'birine ödeme yapmak ya da stablecoinleri bir borsaya veya başka bir cüzdana aktarmak.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'send-eth': {
			title: 'ETH gönderimi',
			verb: 'Gönderim',
			asset: 'ETH',
			line: 'Hiçbir sözleşmenin dahil olmadığı sıradan bir ETH transferi.',
			usedFor: 'birine ETH ile ödeme yapmak ya da başka bir cüzdana bakiye yüklemek.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'approve-permit2': {
			title: 'Uniswap için USDT harcama izni',
			verb: 'Harcama izni',
			asset: 'USDT',
			line: 'Uniswap izin sözleşmesinin, hesabınızdaki USDT tokenlarını daha sonra aktarabilmesini sağlar.',
			usedFor:
				'Uniswap ve benzeri uygulamalarda bir token ilk kez takas edilmeden önce, o token için bir kez harcama izni vermek.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswap-swap': {
			title: 'Uniswap üzerinde takas',
			verb: 'Takas',
			asset: 'USDC → USDT',
			line: 'Uniswap üzerinde iki stablecoin arasında bir takas.',
			usedFor: 'piyasa fiyatından, bir token karşılığında başka bir token almak.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'lido-stake': {
			title: 'Lido ile ETH stake edilmesi',
			verb: 'Stake edilmesi',
			asset: 'ETH → stETH',
			line: 'Lido protokolüne ETH verir ve karşılığında stETH alır.',
			usedFor:
				'Lido ile ETH stake etmek ve karşılığında, stake edilen miktarı temsil eden stETH almak. Elume bu çağrıyı kendisi modellemiyor: kart başlığını Lido DAO tarafından yayımlanan ERC-7730 tanımlama dosyasından alır, bunu belirtir ve simülasyonu yanında gösterir.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'aave-borrow': {
			title: 'Aave üzerinden USDT borç alınması',
			verb: 'Borç alımı',
			asset: 'USDT',
			line: 'Aave protokolünden USDT borç alır ve ne kadar borçlu olduğunuzu kaydeder.',
			usedFor:
				'Aave protokolüne yatırılmış varlıkları teminat göstererek token borç almak. Elume bu çağrıyı kendisi modellemiyor: kart başlığını Aave DAO tarafından yayımlanan ERC-7730 tanımlama dosyasından alır, bunu belirtir ve simülasyonu yanında gösterir.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'okx-swap-fails': {
			title: 'Başarısız olacak bir takas (OKX yönlendiricisi)',
			verb: 'Takas',
			asset: 'tokenlar',
			line: 'Takasın getireceği tutar, belirlediğiniz en az tutarın altında kalıyor; bu yüzden çağrının tamamı başarısız olur (revert).',
			usedFor:
				'bir takas sözleşmesi aracılığıyla bir token karşılığında başka bir token almak. Simülasyon, işlemin neden başarısız olduğunu gösterir: çalıştırmada gelen tutar, çağrının istediği en az tutardan az.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'utb-swap-fails': {
			title: 'Başarısız olacak bir takas (UTB sözleşmesi)',
			verb: 'Takas',
			asset: 'tokenlar',
			line: 'Token çağrılarından biri başarısız oluyor; bu yüzden çağrının tamamı başarısız olur (revert).',
			usedFor:
				'bir takas sözleşmesi aracılığıyla bir token karşılığında başka bir token almak. Çalıştırma bir token transferinde başarısız olur; kart bu transferin hatasını aynen aktarır ve Elume transferin neden başarısız olduğunu belirlemez.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'permit2-signature': {
			title: 'Uniswap için imzalı harcama izni',
			verb: 'Permit imzası',
			asset: 'bir token',
			line: 'Uniswap uygulamasının bir takastan önce istediği zincir dışı imza.',
			usedFor:
				'ayrı bir harcama izni işlemi göndermeden, Uniswap uygulamasının bu takas için bir token harcayabilmesini sağlamak.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswapx-order': {
			title: 'UniswapX emri',
			verb: 'Emir imzası',
			asset: 'USDT → WETH',
			line: 'Sizin yerinize başka birinin gerçekleştirdiği imzalı bir emir.',
			usedFor:
				'ağ ücretini kendiniz ödemeden takas yapmak: emri gerçekleştirmek için başkaları yarışır.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-multisend': {
			title: 'Safe ile toplu ödeme',
			verb: 'Safe işlemi',
			asset: 'ETH',
			line: 'Ortak bir Safe hesabından yapılacak toplu ödemelere sahiplerden birinin verdiği imza.',
			usedFor:
				'ekiplerin ve DAO’ların yaptığı gibi, ortak bir hesaptan birkaç kişiye aynı anda ödeme yapmak.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		siwe: {
			title: 'Ethereum ile giriş',
			verb: 'Cüzdanla giriş',
			asset: 'bir web sitesi',
			line: 'Bir giriş mesajı: işlem yok, token yok.',
			usedFor: 'parola yerine cüzdanınızla bir web sitesine giriş yapmak.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-revoke': {
			title: 'Token harcama izninin geri alınması',
			verb: 'İznin geri alınması',
			asset: 'LBTC',
			line: 'Bir Safe hesabı, bir uygulamaya verdiği token harcama iznini sıfırlar.',
			usedFor: 'artık kullanmadığınız bir uygulamanın tokenlarınızı aktarma iznini geri almak.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		userop: {
			title: 'Akıllı hesapla ödeme',
			verb: 'Gönderim',
			asset: 'USDC',
			line: 'Akıllı hesaptan USDC ile yapılan bir ödeme.',
			usedFor:
				'akıllı bir hesaptan gönderim yapmak (geçiş anahtarı, sponsorlu gaz): böyle bir hesap, sıradan bir işlem yerine bir kullanıcı işlemi gönderir.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		}
	}
};
