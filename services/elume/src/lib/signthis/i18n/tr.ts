/** SignThis panelinin metinleri, Türkçe (yapı için en.ts’ye bakın). */
import type { SignThisStrings } from './en.ts';

export const signthisTr = {
	title: 'Bir SignThis imza isteği',
	lede: 'Elume bu isteği, SignThis imza sayfasının okuduğu gibi, o sayfanın kendi koduyla bu tarayıcıda okudu.',
	method: {
		get: 'Var olan bir geçiş anahtarıyla (passkey) imzalar',
		create: 'Yeni bir geçiş anahtarı (passkey) oluşturur'
	},
	challenge: {
		label: 'Elume’nin istekten hesapladığı challenge değeri',
		compare: 'İmza sayfasının gösterdiği parmak iziyle karşılaştırın. İkisi aynı olmalıdır.',
		equal: 'İsteği gönderenin kendi hesapladığı challenge değeriyle (expect) aynıdır.',
		differs:
			'İsteği gönderenin kendi hesapladığı challenge değeriyle (expect) aynı değildir. O değer:',
		differsMeans:
			'İmza sayfası bu isteğe “mismatch” yanıtını verir ve hiçbir şey imzalamaz. Aşağıdaki okuma, tarifte yazanlardır.',
		how: 'SignThis’in kendi kodu tarafından burada istekten hesaplandı',
		copy: 'Challenge değerini kopyala',
		fingerprint: 'Parmak izi',
		fingerprintSha256: 'Parmak izi, bu sınamanın SHA-256 özetinin başıdır.'
	},
	stopped: {
		malformed: 'İmza sayfası bu isteği okuyamaz: yanıtı “malformed” olur.',
		unsupported: 'İmza sayfası bu isteği desteklemez: yanıtı “unsupported” olur.',
		refused: 'İmza sayfası bu isteği imzalamaz: yanıtı “refused” olur.',
		reason: 'SignThis kodunun verdiği neden',
		rule: 'Bu, SignThis’in kendi kuralıdır ve kendi kodu tarafından uygulanır. Hiçbir şey imzalanmadığı için Elume’nin karşılaştıracağı bir challenge değeri ve açıklayacağı bir şey yoktur.',
		why: {
			hash_of_signed_message:
				'0x19 ile başlayan verinin özeti, olduğu gibi gösterilmesi için bir EIP-712 ya da EIP-191 adımı olarak yazılmalıdır.',
			bad_operation: 'Bir yürütmenin operation değeri ne 0 (call) ne de 1 (delegatecall).',
			delegatecall_target:
				'SignThis listesinde (MultiSend, MultiSendCallOnly) olmayan bir adrese delegatecall: hesabı o adresteki koda teslim eder.',
			delegatecall_data:
				'Verisi düzgün biçimli bir multiSend olmayan delegatecall: sayfa her girdiyi okuyabilmelidir.',
			delegatecall_in_batch: 'Kendisi de bir delegatecall olan bir toplu işlem girdisi.',
			no_expiry: 'validUntil değeri 0 olan bir SafeOp: imzası sonsuza dek geçerli olur.',
			too_large: 'İstek 1 MiB’tan büyük; imza sayfasının okuduğu en büyük boyut bu.'
		} as Record<string, string>
	},
	rp: {
		label: 'İsteği gönderenin beklediği rpId',
		note: 'Bunu yalnızca imza sayfası denetleyebilir; Elume denetlemez.'
	},
	facts: {
		amount: 'Miktar, tokenin kendi biriminde',
		noLimit: '(sınırsız)',
		tokenHow:
			'SignThis kodu tarafından imzalanan ağ ve token adresinden, SignThis’in yerleşik token tablosuyla çıkarıldı (Elume’nin token listesi değil; aşağıdaki rapor onu kullanır)',
		coinHow: 'ağın kendi coininde; adı SignThis’in yerleşik tablosundan',
		networkHow: 'imzalanan chain id’den SignThis’in yerleşik ağ tablosuyla adlandırıldı'
	},
	differ: {
		says: (said: string, signed: string) =>
			`İsteği gönderen ${said} diyor. İmzalanan ise ${signed}.`,
		title: 'İmzalanandan farklı',
		how: 'SignThis’in kendi kodu buldu; yalnızca açık bir farkı gösterir, bir iddianın doğru olduğunu asla söylemez'
	},
	read: {
		title: 'İmzalanan içerik',
		forAccount: (kind: string) => `Hesap için imzalanır, biçimi: ${kind}`,
		chain: 'Ağ',
		module: 'Safe 4337 modülü (doğrulayan sözleşme)',
		entryPoint: 'EntryPoint',
		multisig: 'İşlemi onaylanan çoklu imza hesabı',
		calls: 'Hesabın yürüttükleri',
		message: 'Mesaj',
		messageHex: 'Bayt olarak mesaj (yazdırılabilir metin değil)',
		typed: (type: string) => `Türlendirilmiş veri: ${type}`,
		text: 'Challenge değeri bu metnin kendisidir ve olduğu gibi imzalanır',
		values: 'SignThis bu tarifte hiçbir yapı tanımadı: tüm değerler “Tüm değerler” altındadır.',
		send: (value: string) => `Gönderilen: ${value} wei`,
		to: 'Alıcı',
		token: 'Token sözleşmesi',
		value: 'Değer (wei)',
		unread: (bytes: number) => `SignThis’in okuyamadığı ${bytes} bayt veri içeren bir çağrı`,
		opaque: 'opak: içerik gizliyor olabilir',
		batch: (n: number) => `${n} çağrılık toplu işlem`,
		delegate: (name: string) => `${name} sözleşmesine delegatecall ile yürütülür`,
		executes: 'Bu hesap şunu yürütür:',
		controls: 'Hesabı kimin denetlediğini değiştirir',
		refund: 'Gas iadesi öder (gasPrice 0’dan büyük)',
		fee: 'En yüksek ağ ücreti (wei)',
		feeNote:
			'İmzalanan gas limitleri ve maxFeePerGas’tan hesaplanır: (verificationGasLimit + callGasLimit + preVerificationGas) × maxFeePerGas.',
		paymaster: 'Bir paymaster belirtilmiş (paymasterAndData boş değil): ücreti o ödeyebilir.',
		validUntil: 'Geçerlilik bitişi',
		validAfter: 'Geçerlilik başlangıcı',
		deploys: (bytes: number) => `initCode boş değil (${bytes} bayt): bu işlem önce hesabı dağıtır.`,
		byDelegatecall: 'delegatecall ile',
		found: 'SignThis bunları özeti alınan değerlerin içinde buldu.',
		sender: 'Gönderen (hesap)',
		entryPointVersion: (v: string) => `EntryPoint (v${v})`,
		creation: {
			title: 'Önce hesabı oluşturur',
			factory: 'Fabrika',
			singleton: 'Uygulama (singleton)',
			owners: 'Sahipler',
			threshold: 'Eşik',
			fallbackHandler: 'Yedek işleyici',
			setup: 'ardından setup, delegatecall ile şunu çalıştırır:',
			payment: 'Oluşturma için ödeme'
		},
		claims: 'İsteği gönderenin söyledikleri (imzalanmaz)',
		name: 'Yeni geçiş anahtarının adı',
		all: (values: number, opaque: number) =>
			opaque === 0 ? `Tüm değerler (${values})` : `Tüm değerler (${values}, ${opaque} opak)`
	},
	source: {
		signed: 'imzalanan',
		signedMeans:
			'imzalanan içeriğin parçası: değişen bir ad ya da değer, sözleşmenin reddettiği bir imza verir',
		page: 'çıkarılan',
		pageMeans: 'SignThis kodu tarafından imzalanan baytlardan çıkarıldı',
		requester: 'gönderenin beyanı',
		requesterMeans: 'yalnızca isteği gönderen böyle söylüyor: imzalanmaz ve denetlenemez'
	},
	derived: {
		title: 'Elume’nin aşağıda açıkladığı',
		'safe-op': (n: number) =>
			n === 1
				? 'Bu işlem yürütüldüğünde Safe’in yaptığı çağrı; Safe’in adresinden, kendi ağında gönderilir.'
				: `Bu işlem yürütüldüğünde Safe’in sırayla yaptığı ${n} çağrı; Safe’in adresinden, kendi ağında bölünmez tek bir toplu işlem olarak gönderilir.`,
		'safe-op-whole':
			'İşlemin tamamı: motor SafeOp’u bu hesabın bir ERC-4337 kullanıcı işlemi olarak okur.',
		'user-op': (n: number) =>
			n === 1
				? 'Bu kullanıcı işlemi yürütüldüğünde hesabın yaptığı çağrı; hesabın adresinden, kendi ağında gönderilir.'
				: `Bu kullanıcı işlemi yürütüldüğünde hesabın sırayla yaptığı ${n} çağrı; hesabın adresinden, kendi ağında bölünmez tek bir toplu işlem olarak gönderilir.`,
		'user-op-whole':
			'Kullanıcı işleminin tamamı: motor onu bu hesabın bir ERC-4337 kullanıcı işlemi olarak okur.',
		creation: 'Bu sahipler, eşik, fabrika ve setup, imzalanan initCode’un kodladıklarıdır.',
		creationAddress:
			'Fabrikanın hesabı SafeOp’taki Safe adresinde oluşturup oluşturmadığı burada denetlenmedi.',
		creationSetup:
			'setup’ın delegatecall’ının yeni hesaba ne yaptığı burada çalıştırılmadı ve açıklanmadı.',
		attributed: (v: string) =>
			`Gönderen ve ağ, özeti alınan değerlerden EntryPoint v${v} sürümünün bir kullanıcı işleminde onları koyduğu yerlerdeki değerlerdir; isteğin başka hiçbir yeri onları belirtmez.`,
		executesAccount:
			'Hesabın bu çağrıları yapması, yaygın uygulamalarda (Coinbase Smart Wallet, ERC-7579 hesapları) execute işlevinin yaptığına dayanır; hesabın kodu burada denetlenmedi.',
		atomicAccount:
			'Hesabın toplu işlem işlevinin, biri başarısız olursa tüm çağrıları geri aldığı varsayılır; motora bölünmez tek bir toplu işlem olarak verilir. Hesabın kodu burada denetlenmedi.',
		runAccount:
			'Rapor, çağrıları hesap doğrudan göndermiş gibi çalıştırır. EntryPoint’i ya da hesabın doğrulamasını (geçiş anahtarı imzası, nonce) çalıştırmaz; bu yüzden işlemin kabul edilip edilmeyeceğini söylemez.',
		'safe-tx':
			'Safe işleminin kendisi: motor onu Safe’in kendi execTransaction işleviyle çalıştırır.',
		message: 'Safe’in imzaladığı mesaj; Safe’in bir personal_sign isteği olarak okunur.',
		'typed-data':
			'Safe’in imzaladığı türlendirilmiş veri; Safe’in bir eth_signTypedData_v4 isteği olarak okunur.',
		approval:
			'Bu imzanın onayladığı çoklu imza işlemi; üye hesabın bir eth_signTypedData_v4 isteği olarak okunur.',
		checks:
			'Motora verilen içerikten istek yeniden kurulduğunda aynı challenge değeri çıkar: motor tam olarak imzalananı okur.',
		checksFailed:
			'Motora verilecek içerikten istek yeniden kurulduğunda aynı challenge değeri çıkmıyor; bu yüzden Elume onu açıklamaz.',
		checksHow: 'challenge değeri motorun isteğinden yeniden hesaplandı',
		executes:
			'Safe’in bu çağrıları yapması Safe4337Module’ün koduna dayanır: executeUserOp Safe’e çağrıyı yürüttürür, MultiSend’e delegatecall ise her girdiyi Safe’ten bir çağrı olarak çalıştırır. Doğrulayan sözleşmedeki modül burada denetlenmedi.',
		erc1271:
			'Bunun Safe’in kendi imzası (ERC-1271) sayılması, Safe’in yedek işleyicisine (CompatibilityFallbackHandler) dayanır; burada denetlenmedi.',
		approves:
			'Bunun üyenin onayı sayılması, çoklu imza hesabının bu işlemin verisi üzerinde üyenin isValidSignature işleviyle sözleşme imzasını denetlemesine dayanır; burada denetlenmedi.',
		signer:
			'İstek hangi sahibin imzaladığını söylemiyor: motora imzalayan olarak Safe’in kendi adresi verilir, bu yüzden çalıştırmanın gerektirdiği onaylar varsayılır (rapor hangileri olduğunu söyler).',
		atomic:
			'MultiSend girdileri sırayla çalıştırır ve biri başarısız olursa hepsini geri alır; motora bölünmez tek bir toplu işlem olarak verilir.',
		limitsTitle: 'Aşağıdaki raporun söyleyemedikleri',
		run: 'Rapor, çağrıları Safe doğrudan göndermiş gibi çalıştırır. EntryPoint’i, modülü ya da hesabın doğrulamasını (geçiş anahtarı imzası, nonce) çalıştırmaz; bu yüzden işlemin kabul edilip edilmeyeceğini söylemez.',
		gas: 'Paymaster belirtilmemiş: ERC-4337’ye göre ağ ücretini hesap öder, en fazla yukarıdaki en yüksek ücret kadar. Raporun çalıştırması bu ücreti düşmez.',
		gasPaymaster:
			'Bir paymaster belirtilmiş: ağ ücretini hesap yerine o ödeyebilir. Elume onu okumaz ve denetlemez.',
		window:
			'EntryPoint işlemi yalnızca imzalanan geçerlilik aralığında kabul eder; raporun çalıştırması bu aralığı uygulamaz.',
		undeployed:
			'Hesap önce initCode ile dağıtılır. Raporun çalıştırması onu dağıtmaz: çağrılar, adresin ağdaki şu anki durumundan gönderilir.',
		userOp: 'SafeOp’u bir kullanıcı işlemi olarak açıkla',
		calls: 'Safe’in yaptığı çağrıları açıkla',
		userOpAccount: 'Bunu bir kullanıcı işlemi olarak açıkla',
		callsAccount: 'Hesabın yaptığı çağrıları açıkla',
		request: 'Motora verilen istek',
		below:
			'Aşağıdaki, Elume’nin bu istek için olağan raporudur. İfadelerinin her biri kendi etiketini taşır.'
	},
	none: {
		text: 'Bu challenge değeri bir metindir; örneğin giriş ya da kanıt için bir nonce. Elume neyin imzalandığını gösterebilir, ancak bir sitenin ya da sözleşmenin onunla ne yaptığını söyleyemez.',
		create:
			'Yeni bir geçiş anahtarı. Kimlik doğrulayıcı anahtarı tasdik ederken bu challenge değerini kaydeder; hiçbir işleme yetki vermez. Elume’nin motorunun açıklayacağı bir şey yoktur.',
		unattributed:
			'SignThis özeti alınan içeriğin içinde çağrılar buldu, ancak istekte bunları hangi hesabın, hangi ağda yaptığını kesin olarak söyleyen bir şey yok. Elume imzalananı gösterir ve bu çağrıları hiçbir hesaba bağlamaz.',
		other:
			'Elume neyin imzalandığını gösterebilir, ancak bir sözleşmenin onunla ne yaptığını söyleyemez: SignThis bu tarifte bir işlem, mesaj ya da türlendirilmiş veri tanımadı.'
	},
	privacy:
		'Bu isteği okumak ve challenge değerini hesaplamak bu sayfada yapılır: istek Elume’nin sunucusuna gönderilmez (bağlantı onu # işaretinden sonra taşır; tarayıcı adresin bu kısmını hiç göndermez). Ne yaptığını açıklamak için zincir her istekte olduğu gibi okunur: çağrı ve içindeki adresler bir RPC düğümüne (varsayılan olarak Elume’nin aktarıcısı) ve herkese açık kayıtlara gider.',
	privacyLink: 'Ne, nereye gönderilir'
} satisfies SignThisStrings;
