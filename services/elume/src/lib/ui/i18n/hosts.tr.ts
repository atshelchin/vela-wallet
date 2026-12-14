/**
 * Sunucu listesi (#lib/hosts.ts) Türkçe: `id` başına bir kayıt; yalnızca dil değişir, olgular
 * değişmez. Neyin, kime, ne zaman gönderildiği İngilizcedeki gibi tek tek söylenir; tek kaynak
 * İngilizce listedir ve `/api/v1/config` onu sunmaya devam eder. Eksik ya da fazla bir kayıt tür
 * denetiminden geçmez.
 *
 * Sunucu adları, yollar ve yöntemler ters tırnak içindedir (sayfa bunları kod olarak gösterir).
 * `host` yalnızca İngilizce sunucu sütununda bir açıklama olan yerde verilir ("(this site)" gibi).
 * Ek kuralı: bir adın ardına ek gelmez; ek bir Türkçe baş isme gelir ("Elume ara sunucusu",
 * "zincir kimliği", "token adresi").
 */
import { ETHEREUM_DATA_REQUESTS as R, type HostId, type HostWords } from '#lib/hosts.ts';

/** İngilizcedeki `CHAIN_READS`: tekrarlanan satırlar aynı biçimde söylenir. */
const CHAIN_READS =
	'JSON-RPC okuma çağrıları: ilgili adreslerin kodu, depolama slotları, bakiyeleri ve nonce değerleri, bu adreslere yapılan salt okunur çağrılar (`eth_call`) ve blok başlıkları; hash’i ya da bağlantısıyla girilen bir işlem için (ya da bir işlemden hemen önceki durum için) işlemin kendisini, makbuzunu ve bloğunu okumak üzere o işlemin hash’i';

/** İngilizcedeki `BLOCK_TRACE`: yalnızca herkese açık RPC’lere sorulur, Elume ara sunucusuna hiçbir zaman (ara sunucu yürütme izi vermez). */
const BLOCK_TRACE =
	'bir işlemden hemen önceki durum için (hash’iyle girilen bir işlem ya da durum ayarında verilen bir işlem hash’i) bloğun yürütme izi (trace): bloğun hash’iyle `debug_traceBlockByHash`';

const NOTHING_ABOUT_YOU = 'sizinle ya da istekle ilgili hiçbir şey';
const ONCE_A_DAY = 'günde en fazla bir kez, liste bir günden eskiyse';
const AFTER_INSPECT = 'yalnızca tarayıcıdan ve yalnızca “İncele” düğmesine bastıktan sonra';
const FIVE_INSTANCES = '(Blockscout) yukarıdaki beş sunucu';

export const hostsTr = {
	'site-rpc-relay': {
		host: '(bu site) `/api/rpc`',
		use: 'Elume RPC ara sunucusu: zincir okumaları ve simülasyonun erişim listesi (access list) için',
		sends: `${CHAIN_READS}; simülasyon için işlemin tamamı (from, to, value, calldata) bir \`eth_createAccessList\` çağrısında; ağı belirtilmeden girilen bir işlem hash’i için, işlemi bulmak üzere bu hash, ara sunucunun hizmet verdiği her ağda (\`eth_getTransactionByHash\`)`,
		when: 'desteklenen bir ağdaki her incelemede; kendi RPC’niz yanıt verirse kullanılmaz'
	},
	'alchemy-relay-node': {
		use: 'Elume RPC ara sunucusunun arkasındaki düğüm (ara sunucu yalnızca okuma çağrılarını iletir)',
		sends: `ara sunucuya gönderilenlerin aynısı (${CHAIN_READS}); ayrıca \`eth_createAccessList\` içinde işlemin tamamı. Yürütme izi hiçbir zaman gönderilmez.`,
		when: 'Elume RPC ara sunucusu ya da sunucu tarafındaki bir inceleme zinciri her okuduğunda'
	},
	'own-rpc': {
		host: '(belirtirseniz kendi RPC’niz)',
		use: 'zincir okumaları ve erişim listesi; ilk olarak bu RPC’ye sorulur',
		sends: `${CHAIN_READS}; \`eth_createAccessList\` içinde işlemin tamamı; ${BLOCK_TRACE}`,
		when: 'bir RPC belirttiğinizde'
	},
	'ethereum-data-chain': {
		use: 'zincir verileri: zincirin herkese açık RPC listeleri, adı ve yerel coin’i (adı, sembolü, ondalık basamak sayısı); ERC-7730 tanımlama dosyaları için hiçbir zaman kullanılmaz',
		sends: `URL içinde zincir kimliği (\`${R.chain}\`)`,
		when: 'motorun herkese açık bir RPC’ye ihtiyacı olduğunda (Elume ara sunucusu kullanılamıyorsa ya da zincir başka bir zincirse) ve zincirin ve coin’inin adını göstermek için'
	},
	'ethereum-data-logos': {
		use: `ağ ve token logoları (\`${R.logos}\`)`,
		sends: `URL içinde zincir kimliği, token logosu için ayrıca token adresi; ${AFTER_INSPECT}`,
		when: 'içinde zincir ya da token adı geçen bir rapor gösterildiğinde'
	},
	'ethereum-data-tokens': {
		use: `token verileri: token adı, sembolü ve ondalık basamak sayısı (\`${R.token}\`)`,
		sends: `URL içinde zincir kimliği ve token adresi; ${AFTER_INSPECT}`,
		when: 'raporda bir token adı geçtiğinde'
	},
	'ethereum-data-chain-index': {
		use: `dizinde adı geçen tüm zincirlerin listesi (zincir kimliği, ad, kısa ad, coin sembolü): ağ seçicide bir ağı adıyla bulmak için (\`${R.index}\`)`,
		sends: `${NOTHING_ABOUT_YOU}: liste dosyasının tamamı; tarayıcınız bu dosyayı bir gün saklar (hizmetin kendi önbellek başlığına göre); ağ seçiciye yazdıklarınız sayfanın içinde aranır ve hiçbir zaman gönderilmez`,
		when: 'bir sayfada ağ seçicinin “Diğer” bölümündeki bir alana ilk kez odaklanıldığında; tarayıcınızdaki kopya bir günden yeniyken yanıt o kopyadan gelir'
	},
	'chain-data-public-rpcs': {
		host: '(zincir verilerindeki herkese açık RPC’ler)',
		use: 'yedek olarak zincir okumaları',
		sends: `${CHAIN_READS}; ${BLOCK_TRACE}. Elume ara sunucusu yürütme izi vermediği için bu istek yalnızca herkese açık RPC’lere gönderilir. İşlemin tamamı hiçbir zaman gönderilmez (herkese açık bir RPC’den erişim listesi istenmez).`,
		when: 'yalnızca ne kendi RPC’niz ne de Elume ara sunucusu yanıt verdiğinde ve bir bloğun yürütme izi için; raporda hangi RPC’nin yanıt verdiği yazılır'
	},
	'publicnode-fallback': {
		use: 'motorun yerleşik herkese açık RPC’leri (Ethereum, OP, BNB Chain, Gnosis, Unichain, Polygon, Soneium, Tempo, Robinhood Chain, Mantle, Arc, Base, Arbitrum, Celo, Avalanche, Sepolia), son yedek olarak',
		sends: `${CHAIN_READS}; ${BLOCK_TRACE} (çoğu bunu reddeder). İşlemin tamamı hiçbir zaman gönderilmez.`,
		when: 'yalnızca zincir verilerindeki herkese açık RPC’lerin hiçbiri yanıt vermediğinde'
	},
	'sourcify-sources': {
		use: 'doğrulanmış sözleşme kaynak kodu, ABI ve proxy çözümlemesi (Sourcify sunucusu)',
		sends: 'zincir kimliği ve her sözleşme adresi (`GET /server/v2/contract/<chain>/<address>`)',
		when: 'isteğin içerdiği her sözleşme için'
	},
	'blockscout-address': {
		use: 'raporun özetinde adı geçen her adres için (alıcılar dahil) o zincirin Blockscout sunucusundan bir adres profili (adresin kime ait olduğu, kodu olup olmadığı)',
		sends: 'bu adreslerin her biri (`GET /api/v2/addresses/<address>`)',
		when: 'Ethereum, OP Mainnet, Base, Arbitrum One ya da Sepolia ağındaki her incelemede'
	},
	'blockscout-profile': {
		host: `${FIVE_INSTANCES} ve ayrıca \`explorer.testnet.arc.io\`, \`api-explorer.linea.build\`, \`celo.blockscout.com\`, \`unichain.blockscout.com\`, \`soneium.blockscout.com\`, \`explorer.inkonchain.com\`, \`worldchain-mainnet.explorer.alchemy.com\``,
		use: 'adres profilinin geri kalanı: adresin ilk işlem sayfası (en eskiden başlayarak: ilk işlem ve işlem sayısı), ERC-20 varlıkları (isteğin adını verdiği bir adres için) ve sözleşmeyi oluşturan adresin kendisi ile işlemleri',
		sends:
			'profili çıkarılan her adres (`GET /api/v2/addresses/<address>`, `…/transactions?sort=block_number&order=asc`, `…/tokens?type=ERC-20`)',
		when: 'Elume tarafından bilinen bir Blockscout sunucusu olan zincirlerde, her incelemede: raporun özetinde adı geçen en fazla dört adres ve çağrılan sözleşmeyi oluşturan adres için'
	},
	'sourcify-deployment': {
		use: 'profil için bir sözleşmenin oluşturulma kaydı (oluşturma işlemi, blok, oluşturan adres)',
		sends:
			'zincir kimliği ve sözleşme adresi (`GET /server/v2/contract/<chain>/<address>?fields=deployment`)',
		when: 'profili çıkarılan ve kodu olan her adres için'
	},
	'goplus-address-security': {
		use: 'GoPlus adres sorgulama API’si (address_security): API anahtarı istemeden yanıt veren, kapalı kaynaklı bir hizmet; yanıtı GoPlus beyanı olarak gösterilir (varsayılan olarak açık; liste ayarlarından kapatılabilir)',
		sends:
			'profili çıkarılan her adres, zincir kimliğiyle birlikte (`GET /api/v1/address_security/<address>?chain_id=<id>`): raporun özetinde adı geçen adresler ve kısıtlı bir Seaport emrinin bölgesi (zone), inceleme başına en fazla dört adres. İmzalayanın kendi hesabı ve bir sözleşmeyi oluşturan adres hiçbir zaman gönderilmez.',
		when: 'bir zincir belirten her incelemede, ayar açık olduğu sürece'
	},
	'uniswap-token-list': {
		use: 'Uniswap Labs Default token listesi (Uniswap Token Lists biçimi) ve eklediğiniz her token listesi, kendi sunucusundan',
		sends: `${NOTHING_ABOUT_YOU}: liste dosyasının tamamı (\`GET /\`), bir gün önbellekte tutulur`,
		when: ONCE_A_DAY
	},
	'github-address-lists': {
		use: 'adres listeleri: beyaz liste olarak Safe ve Uniswap sözleşme adresi listeleri (deployments); kara liste olarak 0xB10C deposundaki OFAC yaptırım dosyaları ve ScamSniffer deposundaki bildirilen adresler dosyası',
		sends: `${NOTHING_ABOUT_YOU}: liste dosyalarının tamamı (\`safe-global/safe-deployments\`, \`Uniswap/contracts\` \`deployments/json/<chain>.json\`, \`0xB10C/ofac-sanctioned-digital-currency-addresses\`, \`scamsniffer/scam-database\`), bir gün önbellekte tutulur; Uniswap dosyasının adında zincir kimliği`,
		when: ONCE_A_DAY
	},
	'blockscout-sources': {
		host: FIVE_INSTANCES,
		use: 'Sourcify kaynak kodu vermediğinde doğrulanmış sözleşme kaynak kodu',
		sends: 'sözleşme adresi (`GET /api/v2/smart-contracts/<address>`)',
		when: 'bu zincirlerde, kaynak kodu Sourcify üzerinde bulunmayan bir sözleşme için'
	},
	'sourcify-4byte': {
		use: 'doğrulanmış hiçbir ABI’nin açıklamadığı seçiciler için fonksiyon imzası adları (4byte veritabanı)',
		sends: 'yalnızca 4 baytlık seçici (`GET …/lookup?function=<selector>`)',
		when: 'bir çağrının seçicisi doğrulanmış bir ABI içinde yoksa'
	},
	'github-erc7730-registry': {
		use: 'ERC-7730 açık imzalama (clear signing) tanımlama dosyaları (`ethereum/clear-signing-erc7730-registry`)',
		sends:
			'kayıt deposunun iki dizin dosyası, ardından dizinin, isteğin sözleşmesi ya da EIP-712 domain’i için gösterdiği tanımlama dosyaları (dosya adları hangi protokol olduğunu ortaya koyar)',
		when: 'bir sözleşme çağrısının ya da EIP-712 mesajının her incelemesinde'
	},
	'cow-app-data': {
		use: 'bir CoW emrinin app data belgesi',
		sends: 'yalnızca emrin appData hash’i (`GET /<network>/api/v1/app_data/<hash>`)',
		when: 'app data belgesini sizin vermediğiniz CoW emirleri için'
	},
	'solc-binaries': {
		use: 'bir sözleşmenin doğrulanmış kaynak kodunu tarayıcınızda yeniden derlemek için solc derleyicisi',
		sends:
			'derleyici sürümü (`GET list.json`, ardından o sürümün dosyası); kaynak kodu hiçbir zaman gönderilmez',
		when: 'kaynak kodu tarayıcıda derlendiğinde (sunucuda hiçbir zaman derlenmez)'
	},
	'explain-sources': {
		host: `\`sourcify.dev\`, ${FIVE_INSTANCES}`,
		use: 'açıklama için: çağrılan sözleşmenin tam kaynak dosyaları, raporun kaynak kodunu aldığı hizmetten; çağrılan fonksiyonun ne yaptığını okumak için (doğrulanmış bir okuma, fonksiyonun her sürümü için bir tane olmak üzere saklanır)',
		sends:
			'zincir kimliği ve çağrılan sözleşmenin adresi (`GET /server/v2/contract/<chain>/<address>?fields=sources,abi,compilation` ya da `/api/v2/smart-contracts/<address>`), Elume sunucusundan; isteğin kendisi hiçbir zaman gönderilmez',
		when: 'yalnızca bir açıklama istediğinizde, bir fonksiyon sürümü ilk kez okunurken'
	},
	'openrouter-explain': {
		use: 'yapay zekâ açıklaması (metni yazan bir model ve onu doğrulayan bir model)',
		sends:
			'raporun dayanak maddeleri (olguları ve bulguları, içinde adı geçen adresler ve tutarlarla birlikte metin olarak) ve dil',
		when: 'yalnızca bir açıklama istediğinizde'
	},
	'sub3-account': {
		use: 'giriş, plan ve ödemeler',
		sends:
			'cüzdan adresiniz ve imzalanmış giriş mesajı; ayrıca erişim haklarınızı ve siparişlerinizi okuyan istekler. İncelediğiniz istek hiçbir zaman gönderilmez.',
		when: 'yalnızca hesap, açıklama ve ücretli API için'
	},
	'analytics-page-views': {
		use: 'elume.dev sayfa görüntüleme istatistikleri (Rybbit; Elume sahibinin çalıştırdığı): izleme betiği, betiğin ayarları ve açtığınız her sayfa için bir sayfa görüntüleme',
		sends:
			'sayfanın, `#` işaretinden sonraki kısmı olmadan adresi (bu yüzden bir rapor bağlantısındaki istek hiçbir zaman gönderilmez), yalnızca `?lang=` gibi Elume parametreleri ve kampanya etiketleriyle (giriş durumunuz hiçbir zaman gönderilmez); sayfa başlığı, tarayıcınızın bildirdiği yönlendiren adres (başka bir Elume sayfasından geldiyseniz boş), diliniz ve ekran boyutunuz, ve sayfada hesaplanan bir bot skoru; her istekte olduğu gibi IP adresiniz ve kullanıcı aracısı (user agent) bilginiz. Yapıştırdığınız istek, adresleriniz ve rapor hiçbir zaman gönderilmez. İstekler: `GET /api/script.js`, `GET /api/site/tracking-config/<site>` (yalnızca sayfa görüntülemelerinin açık olduğunu kontrol etmek için önce Elume sorar), `POST /api/track`; betik bu tarayıcıda rastgele bir ziyaretçi kimliği tutar (localStorage `rybbit-visitor-id`), bu kimlik sayfa görüntülemeleriyle gönderilmez',
		when: 'elume.dev üzerindeki her sayfa yüklemesinde, henüz hiçbir şey yapıştırılmadan; `/embed` içinde ve başka bir kurulumda hiçbir zaman kullanılmaz; tarayıcınız Global Privacy Control ya da Do Not Track gönderiyorsa veya istatistiklerden çıktıysanız da kullanılmaz'
	},
	'client-sign-in-rpc': {
		host: '(sub3’ün ücretlendirdiği ağda Elume’un kendi düğümü varsa o; yoksa sub3’ün o ağ için verdiği RPC: sandbox’ta `rpc.testnet.arc.io`)',
		use: 'bir uygulamanın oturum açtığı imzayı sub3’ün ücretlendirdiği ağda doğrulamak (ERC-1271; henüz dağıtılmamış bir hesap için ERC-6492)',
		sends:
			'hiçbir şey dağıtmayan tek bir `eth_call`: imzalayan adres, oturum açma mesajının özeti, imza ve ERC-6492 doğrulayıcısının kodu; incelediğiniz istek asla gönderilmez',
		when: 'yalnızca bir uygulama istemci kimlik bilgisi için oturum açtığında (`POST /api/v1/clients`)'
	}
} satisfies Record<HostId, HostWords>;
